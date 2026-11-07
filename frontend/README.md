# MentorLink frontend

The web app for MentorLink. React, TypeScript, Vite, and Tailwind.

## Run

```bash
npm install
npm run dev
```

http://localhost:5173

The login page has three buttons, Student, Mentor, and Admin, so you can open each portal without the API. When a backend is on port 8000, requests to `/api` are proxied there. Until then the pages read mock data.

`npm run build` typechecks and builds. `npm run preview` serves that build.

## Routes

Students use `/dashboard/student`. Mentors use `/dashboard/mentor`. Admins use `/dashboard/admin`. The shorter `/student`, `/mentor`, and `/admin` paths still work.

A match is not active until an admin approves it. Messages are meant to stay between the student and the mentor.

The student Guide ranks alumni on the device from the goal text and the profile skills. It only suggests names.
