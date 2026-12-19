# Deploying MentorLink on Google Cloud Run

The whole app (React site, API, live chat, sentence-transformers matching) runs
as **one Cloud Run service** built from the root `Dockerfile`. PostgreSQL lives
outside it (Neon or Cloud SQL), and chat attachments go to a Cloud Storage
bucket mounted as a folder.

```
Browser ──► Cloud Run (Flask + React build + model) ──► PostgreSQL (Neon / Cloud SQL)
                         └──► /mnt/uploads  (Cloud Storage bucket)
```

Every push to `main` rebuilds and redeploys automatically. Database migrations
run on each start (`flask db upgrade` in the Dockerfile), so a deploy that adds
a migration needs no manual step. If a migration fails the new revision does
not start and the previous one keeps serving.

---

## 1. Google Cloud project

1. Create a project at <https://console.cloud.google.com> and attach a billing
   account (a card is required even for the free tier).
2. Enable these APIs (APIs & Services → Enable APIs): **Cloud Run Admin**,
   **Cloud Build**, **Artifact Registry**, **Secret Manager**, and
   **Cloud SQL Admin** (only if you use Cloud SQL).
3. Use region **asia-south1 (Mumbai)** for everything below.

## 2. Database

Pick one.

**A. Neon (free)**
1. Create a project at <https://neon.tech> (closest region: Singapore).
2. Copy the *pooled* connection string. Use it as `DATABASE_URL`; it must end
   with `?sslmode=require`, e.g.
   `postgresql+psycopg2://USER:PASSWORD@ep-xxx-pooler.ap-southeast-1.aws.neon.tech/neondb?sslmode=require`

**B. Cloud SQL for PostgreSQL (from the free-trial credit)**
1. SQL → Create instance → PostgreSQL 16, edition *Enterprise*, preset
   *Sandbox*, smallest shared-core machine, region asia-south1.
2. In the instance: Databases → create `mentorlink_db`; Users → create
   `mentorlink` with a strong password.
3. Copy the **connection name** (`PROJECT:asia-south1:INSTANCE`).
4. `DATABASE_URL` is
   `postgresql+psycopg2://mentorlink:PASSWORD@/mentorlink_db?host=/cloudsql/PROJECT:asia-south1:INSTANCE`
   (keep `+psycopg2`: plain `postgresql://` makes SQLAlchemy look for psycopg 3,
   which is not installed)

## 3. Uploads bucket

Cloud Storage → Create bucket, e.g. `mentorlink-uploads-<something-unique>`,
location type *Region*, asia-south1, default settings (not public).

## 4. Secrets

Security → Secret Manager → Create secret, one each:

| Secret | Value |
|---|---|
| `SECRET_KEY` | output of `python -c "import secrets; print(secrets.token_urlsafe(48))"` |
| `JWT_SECRET_KEY` | another value from the same command |
| `DATABASE_URL` | the connection string from step 2 |
| `SMTP_PASSWORD` | Gmail app password (only if emails are on) |
| `ANTHROPIC_API_KEY` | Spark / AI drafts key (optional) |

Then IAM → find the **Compute Engine default service account** (used by Cloud
Run) → add the role **Secret Manager Secret Accessor**. For Cloud SQL also add
**Cloud SQL Client**; for the bucket add **Storage Object Admin**.

## 5. Cloud Run service

Cloud Run → **Deploy container** → **Service** → *Continuously deploy from a
repository (source or function)* → **Set up with Cloud Build**:

- Repository provider GitHub → authorise → pick the MentorLink repo.
- Branch `^main$`, Build type **Dockerfile**, source location `/Dockerfile`.

Service settings:

| Setting | Value |
|---|---|
| Service name | `mentorlink` |
| Region | asia-south1 |
| Authentication | **Allow public access** |
| Billing | *Instance-based* if you want 1-hour reminders; *Request-based* for the free tier |
| Minimum instances | `1` (always ready, reminders work) or `0` (free, ~30–40 s first load after idle) |
| Maximum instances | **1** (live chat, reminders and rate limits assume one instance) |
| Container port | 8080 |
| Memory | **2 GiB** (the sentence-transformers model needs it) |
| CPU | 1 |
| Request timeout | **3600** seconds (keeps chat connections open) |
| Session affinity | **On** |

**Variables & Secrets** tab, environment variables:

```
FLASK_ENV=production
UPLOAD_FOLDER=/mnt/uploads
JWT_COOKIE_SECURE=true
FRONTEND_URL=https://<your-service-url>
CORS_ORIGINS=https://<your-service-url>
SOCKETIO_CORS_ORIGINS=https://<your-service-url>
```

Add `MAIL_SEND_ASYNC=false` when billing is *request-based* (min instances 0),
so emails are sent before the response instead of on a paused background thread.

Emails (optional): `MAIL_ENABLED=true`, `SMTP_HOST=smtp.gmail.com`,
`SMTP_PORT=587`, `SMTP_USERNAME=<team gmail>`, `MAIL_FROM_EMAIL=<team gmail>`.
Google sign-in (optional): `GOOGLE_CLIENT_ID=...`, and `ADMIN_EMAILS=<team gmail>`
so that account signs in with Google as admin. Students must use a
`GOOGLE_ALLOWED_DOMAIN` account (default `iitm.ac.in`); mentors may use any
Google account.

Reference the secrets from step 4 as environment variables with the same names
(*Reference a secret* → latest version).

**Volumes** tab → Add volume → *Cloud Storage bucket* → the bucket from step 3.
Then in the container's **Volume mounts** → mount it at `/mnt/uploads`.

Cloud SQL only: **Cloud SQL connections** → add your instance.

Click **Create**. The first build takes about 15 minutes (it downloads PyTorch
and the model); later builds take 5–8 minutes.

The service URL (`https://mentorlink-xxxx.asia-south1.run.app`) is shown at the
top. If you guessed it wrong above, edit the service and fix `FRONTEND_URL`,
`CORS_ORIGINS` and `SOCKETIO_CORS_ORIGINS`, then deploy a new revision.

## 6. Demo data (once)

Migrations already created the tables. To load the demo accounts, run the seed
script once against the same database from your PC:

```powershell
cd backend
$env:DATABASE_URL = "<the production DATABASE_URL>"   # Neon string, or Cloud SQL via the Auth Proxy
python seed_demo.py
Remove-Item Env:DATABASE_URL
```

For Cloud SQL from your PC, start the
[Cloud SQL Auth Proxy](https://cloud.google.com/sql/docs/postgres/connect-auth-proxy)
first and use
`postgresql+psycopg2://mentorlink:PASSWORD@127.0.0.1:5432/mentorlink_db` as the URL.

## 7. Google sign-in

In APIs & Services → Credentials → your OAuth client, add the service URL to
**Authorized JavaScript origins**. Otherwise only email login works.

## 8. Smoke test

Open the service URL and check: landing page, sign in, reload an inner page
(stays signed in, no 404), Discover shows match percentages, send a chat
message and an attachment, schedule a session, admin pages load.

Health checks: `<url>/api/health` and `<url>/api/health/db`.

## Notes

- Logs: Cloud Run → service → **Logs**.
- Roll back: Cloud Run → **Revisions** → pick an older one → *Manage traffic* → 100 %.
- Only `main` deploys. Other branches do nothing.
- Migrations run automatically, so review any migration that drops or renames
  data before merging it.
