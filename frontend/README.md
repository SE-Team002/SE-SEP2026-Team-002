# MentorLink frontend

The web app for MentorLink. React, TypeScript, Vite, and Tailwind.

## Run

The backend must be on port 8000. This app has no mock data.

```bash
npm install
npm run dev
```

http://localhost:5173

Vite proxies `/api` and the chat WebSocket to the backend. After `seed_demo.py`, the Student, Mentor, and Admin buttons on the login page sign in with the demo accounts.

`npm run build` typechecks and builds. `npm run preview` serves that build. `npm run lint` and `npm run test` run ESLint and Vitest.

## Routes

Students use `/dashboard/student`. Mentors use `/dashboard/mentor`. Admins use `/dashboard/admin`. The shorter `/student`, `/mentor`, and `/admin` paths still work.

- Students: Dashboard, Discover, Mentorship, Messages, plus profile from the header.
- Mentors: Dashboard, Mentees, Allotments, Messages.
- Admins: Ecosystem, Allotments, Reallotments, Mentors Pool, Users Directory, Executive Reports.

When a mentor accepts a request, the mentorship starts immediately. Messages stay between the student and the mentor. The student skill radar is hidden until the mentor turns on **Show on dashboard**. Spark sits on the student and mentor dashboards and talks to the backend helper.
