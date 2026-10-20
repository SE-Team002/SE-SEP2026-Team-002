# MentorLink – Student Mentoring & Career Support Platform
**IITM Online BS Degree Program • Indian Institute of Technology Madras**

**Course:** Software Engineering Project (Sept 2026)  
**Team Name:** Tech Titans  
**Team Code:** SE-SEP2026-Team-002  
**Component:** Frontend Web Application (React 18 + TypeScript + Vite + Tailwind CSS)

---

## 👥 Team Members

| Name | Roll Number | Role |
|------|-------------|------|
| **KARTHIKEYAN K** | 21f3000837 | Product Manager |
| **VISHAL PARAJI AUTADE** | 23f2005206 | Backend Developer |
| **SAMRIDDHI KASHYAP** | 23f1001623 | Frontend Developer |
| **AMAN SAGAR** | 23f3001369 | Scrum Master / Tester |
| **VIVEK** | 22f3002306 | Full Stack / Tester |

---

## 📌 Project Overview

MentorLink is a dedicated career mentoring platform connecting graduating students of the **IITM Online BS Degree in Data Science & Applications** with alumni mentors.

### Core Frontend Workflows & Features
- **1 Mentee : 1 Mentor Policy:** Dedicated 1:1 guidance with zero mentor browsing; allotment is blind and autonomous based on technical goals.
- **Student Mentorship Hub:** Session tracking, mutual meeting verification, and formal reason-based reallotment request modal (in case of mentor absence or pathway pivot).
- **Mentor Portal:** Active mentee dashboard, session logs, availability toggle, and alumni categorization (BS Alumni ~75%, B.Tech, MS Research, CSR Sponsors).
- **Admin & Tertiary Oversight:** Ecosystem monitor, connection health verification, reallotment review queue, and one-click institutional report generator (PDF/CSV).
- **Minimalist Monochrome UI:** High-contrast pure white background with black text, zero extraneous colors, and sleek pill buttons.
- **Built-in Interactive Demo Auth:** 1-click role switcher on the login page for instant access across Student, Mentor, and Admin interfaces without requiring a live backend.

---

## 📂 Repository Structure

```
SE-SEP2026-Team-002/
├── frontend/                 # React 18 + TypeScript + Vite + Tailwind CSS
│   ├── public/               # Favicon and static assets
│   ├── src/
│   │   ├── components/       # Role-based layouts (Student, Mentor, Admin)
│   │   ├── context/          # Auth & state management (with 1-click demo portals)
│   │   ├── pages/
│   │   │   ├── student/      # Dashboard, 1:1 Mentorship, Messages, Profile
│   │   │   ├── mentor/       # Dashboard, Mentees, Requests, Profile, Chat
│   │   │   └── admin/        # Ecosystem Monitor, Connections, Requests, Reports
│   │   ├── types/            # TypeScript interfaces & domain models
│   │   ├── utils/            # Formatting and class utilities
│   │   ├── App.tsx           # Route configuration & role guards
│   │   ├── index.css         # Clean white & black monochrome design system
│   │   └── main.tsx          # Application entry point
│   ├── package.json          # Dependencies & build scripts
│   ├── tailwind.config.js    # Monochrome Tailwind configuration
│   └── vite.config.ts        # Vite build configuration
├── docs/                     # Milestone deliverables & technical documentation
│   ├── Milestone-1-Deliverables.md
│   ├── MoM-2026-10-27-Tech-Stack.md
│   └── Milestone-2-Deliverables.md
└── README.md                 # Project documentation
```

---

## 🚀 Quick Start

```bash
cd frontend
npm install
npm run dev
```

The application runs locally at `http://localhost:5173`.
To build for production:
```bash
npm run build
```
