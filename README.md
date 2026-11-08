# MentorLink

Course project for Software Engineering, September 2026. IIT Madras Online BS.

Team name is Tech Titans. Team code is SE-SEP2026-Team-002. This repository is the frontend.

MentorLink is for BS Data Science students who want a mentor, and for alumni who take them on. A student writes what they need help with, sends a request, the mentor accepts or declines, and an admin has to approve the match before it is active. Chat between a student and a mentor stays private.

## Team

| Name | Roll number | What they do |
| --- | --- | --- |
| Karthikeyan K | 21f3000837 | Product manager |
| Vishal Paraji Autade | 23f2005206 | Backend |
| Samriddhi Kashyap | 23f1001623 | Frontend |
| Aman Sagar | 23f3001369 | Scrum master, testing |
| Vivek | 22f3002306 | Full stack, testing |

## Run it

From this folder:

```bash
cd frontend
npm install
npm run dev
```

Then open http://localhost:5173. On the login page, the Student, Mentor, and Admin buttons sign you in without a backend, which is what we use for demos.

`npm run build` makes the production build.

If a backend is running on port 8000, Vite forwards `/api` to it. If it is not, most screens still work off the mock data in `frontend/src/mock`.

## What is actually on the screens

Students get a dashboard, a profile, mentor discovery, requests, the active mentorship, and messages. Discovery ranks a few alumni from the goal you type. That ranking happens in the browser. There is also a Guide chat on the student side that uses the same ranking. It does not assign a mentor.

Mentors see their mentees, incoming requests, and messages. Admins see connections, match approvals, the mentor list, users, and reports.

The UI has a light theme and a dark theme. The green bars follow whichever one is on.

## 📂 Repository Structure

Same folders and files as this repo. `frontend/node_modules` is left out, since that only shows up after `npm install`.

```text
SE-SEP2026-Team-002-frontend/
├── docs/
│   ├── class_diagram.png
│   ├── illustration.jpg
│   └── Signin.jpg
├── frontend/
│   ├── public/
│   │   ├── favicon.svg
│   │   ├── illustration.jpg
│   │   ├── logo.png
│   │   └── signin.jpg
│   ├── src/
│   │   ├── api/
│   │   │   ├── admin.ts
│   │   │   ├── auth.ts
│   │   │   ├── client.ts
│   │   │   ├── feedback.ts
│   │   │   ├── mentors.ts
│   │   │   ├── messages.ts
│   │   │   └── students.ts
│   │   ├── components/
│   │   │   ├── ai/
│   │   │   │   └── MentorAssistant.tsx
│   │   │   ├── common/
│   │   │   │   ├── BrandMark.tsx
│   │   │   │   └── ThemeToggle.tsx
│   │   │   ├── layout/
│   │   │   │   ├── AdminLayout.tsx
│   │   │   │   ├── MentorLayout.tsx
│   │   │   │   ├── NotificationDropdown.tsx
│   │   │   │   ├── StudentLayout.tsx
│   │   │   │   └── TopHeader.tsx
│   │   │   └── mentor/
│   │   │       └── IncomingRequestsPanel.tsx
│   │   ├── context/
│   │   │   ├── AuthContext.tsx
│   │   │   └── ThemeContext.tsx
│   │   ├── mock/
│   │   │   ├── mentorData.ts
│   │   │   ├── mentorSettings.ts
│   │   │   ├── mentorshipFlow.ts
│   │   │   └── studentProfile.ts
│   │   ├── pages/
│   │   │   ├── admin/
│   │   │   │   ├── AdminConnections.tsx
│   │   │   │   ├── AdminDashboard.tsx
│   │   │   │   ├── AdminMatchApprovals.tsx
│   │   │   │   ├── AdminMentors.tsx
│   │   │   │   ├── AdminProfile.tsx
│   │   │   │   ├── AdminReports.tsx
│   │   │   │   ├── AdminRequests.tsx
│   │   │   │   └── AdminUsers.tsx
│   │   │   ├── mentor/
│   │   │   │   ├── MentorDashboard.tsx
│   │   │   │   ├── MentorMentees.tsx
│   │   │   │   ├── MentorMessages.tsx
│   │   │   │   ├── MentorProfilePage.tsx
│   │   │   │   └── MentorRequests.tsx
│   │   │   ├── student/
│   │   │   │   ├── MentorDiscovery.tsx
│   │   │   │   ├── StudentDashboard.tsx
│   │   │   │   ├── StudentMentorship.tsx
│   │   │   │   ├── StudentMessages.tsx
│   │   │   │   ├── StudentProfile.tsx
│   │   │   │   └── StudentRequests.tsx
│   │   │   ├── LoginPage.tsx
│   │   │   ├── OnboardingPage.tsx
│   │   │   └── RegisterPage.tsx
│   │   ├── types/
│   │   │   └── index.ts
│   │   ├── utils/
│   │   │   ├── cn.ts
│   │   │   ├── format.ts
│   │   │   ├── mentorAssistant.ts
│   │   │   ├── mentorMatch.ts
│   │   │   └── routes.ts
│   │   ├── App.tsx
│   │   ├── index.css
│   │   ├── main.tsx
│   │   └── vite-env.d.ts
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   ├── package-lock.json
│   ├── postcss.config.js
│   ├── README.md
│   ├── tailwind.config.js
│   ├── tsconfig.json
│   ├── tsconfig.node.json
│   └── vite.config.ts
├── .gitignore
└── README.md
```
