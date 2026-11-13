# MentorLink API

This is the backend for MentorLink. It is a small FastAPI app with a SQLite file, written to match the calls in the frontend (`/api/...` on port 8000).

A student registers, writes a profile, and can request a mentor. The mentor accepts or declines. Nothing is active until an admin approves. Chat is only for those two people.

## Run it

From this folder:

```bash
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
python -m uvicorn app.main:app --reload --port 8000
```

On macOS or Linux, activate with `source venv/bin/activate` and copy the env file with `cp`.

Then http://127.0.0.1:8000/api/health should say `{"status":"ok"}`. The Vite app proxies `/api` here when `VITE_API_URL` is `http://localhost:8000/api`.

`JWT_SECRET` in `.env` is for local use. Change it if anyone else can reach the machine. `DATABASE_PATH` is the SQLite file. It is gitignored.

To have an admin without registering one by hand, set these before you start the server. They are read once, the first time that email is missing:

```bash
ADMIN_EMAIL=admin@mentorlink.test
ADMIN_PASSWORD=choose-a-long-password
ADMIN_NAME=MentorLink admin
```

## What the routes do

`POST /api/auth/register` and `POST /api/auth/login` return `{ token, user }`. Send the token as `Authorization: Bearer ...`. `GET /api/auth/me` checks it.

Students read and update `/api/students/{id}/profile`. Mentors do the same under `/api/mentors/{id}/profile`. You can only open your own record. `GET /api/mentors` is the list, with `industry`, `skill`, and `available` filters.

`GET /api/students/{id}/suggested-mentors` ranks a few open mentors from the student's skills and career goal. It does not assign anyone.

`POST /api/students/{id}/requests` creates a pending request. `POST /api/requests/{id}/mentor-respond` with `accept` or `reject` is the mentor's answer. Accept moves it to `mentor_accepted`. `POST /api/admin/requests/{id}/approve` is what opens the mentorship and takes one of the mentor's slots.

Messages are `GET` and `POST /api/relationships/{id}/messages`. A 403 from there means you are not one of the two people on an active match. Admins do not get a copy.

Meetings are created with `POST /api/relationships/{id}/meetings`, then confirmed by each side. A session note is `POST /api/meetings/{id}/log`. `POST /api/mentorship/reallot` records that the student asked for a different mentor. It does not end the current match.

Admin also has `/api/admin/stats`, `/api/admin/users`, `/api/admin/mentors`, and `/api/admin/reports`. Ending a match is `POST /api/admin/relationships/{id}/terminate`.

## Tests

```bash
pytest
```

`tests/test_flow.py` walks through a request, the mentor's yes, the admin's approval, and a message that a third person cannot read.
