# MentorLink Frontend

React + TypeScript + Tailwind CSS frontend for the **MentorLink** – IITM BS Student Mentoring & Career Support Platform.

## Tech Stack

| Tool | Purpose |
|------|---------|
| React 18 | UI library |
| TypeScript | Type safety |
| Vite | Build tool & dev server |
| Tailwind CSS 3 | Utility-first styling |
| React Router v6 | Client-side routing |
| Axios | HTTP client with JWT interceptor |
| React Hook Form | Form state management |
| Lucide React | Icon library |
| date-fns | Date formatting |

## Project Structure

```
src/
├── api/              # Axios API clients (auth, students, mentors, admin, messages, feedback)
├── components/
│   ├── layout/       # StudentLayout, MentorLayout, AdminLayout (sidebar + outlet)
│   └── common/       # Reusable UI components
├── context/
│   └── AuthContext   # Global auth state via useReducer + JWT
├── hooks/            # Custom hooks
├── pages/
│   ├── LoginPage     # Shared login
│   ├── RegisterPage  # Student/Mentor registration
│   ├── student/      # Dashboard, Profile, MentorDiscovery, Requests, Mentorship, Messages
│   ├── mentor/       # Dashboard, Profile, Requests, Mentees, Messages
│   └── admin/        # Dashboard, Requests (match approvals), Mentors DB, Users, Reports
├── types/            # Shared TypeScript interfaces
└── utils/            # cn(), format helpers
```

## Roles & Portals

| Role | Portal | Route prefix |
|------|--------|-------------|
| Student | Blue theme | `/student/*` |
| Mentor (Alumni) | Green theme | `/mentor/*` |
| Admin / IIC | Purple theme | `/admin/*` |

## Getting Started

```bash
# Install dependencies
pnpm install

# Copy env file
cp .env.example .env

# Start dev server
pnpm dev
```

The app will be available at `http://localhost:5173`.
The API proxy forwards `/api/*` to `http://localhost:8000`.

## Key Workflows Implemented

1. **Student flow**: Register → build profile → discover mentors → send request → track status → active mentorship → confirm meetings → submit feedback
2. **Mentor flow**: Login → set profile/availability → review requests → accept/decline → manage mentees → confirm meetings → submit progress reports
3. **Admin flow**: Dashboard overview → review pending match requests → approve/reject → manage mentor database → add external mentors → view reports

## Notes

- All chat messages are private (stored separately, not accessible to admins — enforced at API layer)
- Every mentor–student match requires **mandatory admin approval** before activation
- Mock data is used throughout until the backend API is connected; replace the `mock*` variables in each page with real `useQuery`/`useEffect` calls to the `src/api/` modules
