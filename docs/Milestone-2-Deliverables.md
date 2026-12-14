# Software Engineering Project Sept-2026
## Milestone 2 Deliverables for MentorLink

**Submitted by:**  
**Team Name:** Tech Titans  
**Team Code:** SE-SEP2026-Team-002  
**Institution:** IITM Online BS Degree Program, Indian Institute of Technology Madras, Chennai, Tamil Nadu, India, 600036  

---

### Project Information
- **Software Name:** MentorLink
- **Department Context:** Student-Career-Development-Department / Industry Interaction Cell (IIC)
- **System Type:** Student Mentoring & Career Support Platform
- **Submission Date:** October 31, 2026
- **Design Philosophy:** Minimalist Monochrome (White Background, Black Text), Crisp Rounded Pill Geometry, Executive Focus

---

### Team Details

| Name | Roll Number | Role |
|------|-------------|------|
| **KARTHIKEYAN K** | 21f3000837 | Product Manager |
| **VISHAL PARAJI AUTADE** | 23f2005206 | Backend Developer |
| **SAMRIDDHI KASHYAP** | 23f1001623 | Frontend Developer |
| **AMAN SAGAR** | 23f3001369 | Scrum Master / Tester |
| **VIVEK** | 22f3002306 | Backend Dev / Frontend Dev / Tester |

---

## 1. Executive Summary & Matchmaking Architecture Refinement

MentorLink connects graduating IITM BS students with experienced mentors. Following user requirement analysis:

1. **Strict 1:1 Mentorship Invariant:**
   - One mentee can only get **one mentor**. At any given time, a person can only have one active mentor.
   - The student interacts exclusively within their single 1:1 dedicated mentorship workspace.
2. **Blind Allotment & Strict Mentor Privacy from Mentees:**
   - Mentees **cannot see other mentors** in the system.
   - Mentees **cannot see the number of mentors available** in the pool, nor can they view other mentors' qualifications or browse profiles.
   - The mentee only sees the details, qualifications, and profile of the **single mentor who got allotted to them**.
   - Allotments are executed **blindly** by the platform algorithm based on academic progression, skills, and declared career goals (skill-first match with fallback default allotment ensuring 100% allotment).
3. **Admin-Mediated Reallotment Protocol (Citing Reasons):**
   - For a new allotment or change of mentor, students cannot browse or reallot independently.
   - Students must submit a formal **Reallotment Request to the Program Administration via the portal citing their specific reasons** (e.g. mentor absence $>2$ weeks, inadequate guidance cadence, or domain pivot).
   - The administrator reviews the request and cited justification in the Administrative Reallotment Queue.
   - Upon administrative approval, the system executes a **new autonomous blind allotment**, closing the prior connection.
4. **Voluntary Mentorship Policy (Zero Evaluative Ratings):**
   - Alumni mentors volunteer their personal time and expertise freely to support students.
   - In recognition of this voluntary commitment, **all numerical star rating or grading systems are strictly excluded**.
   - Post-meeting interactions capture session topic verification and mutual attendance confirmations, preventing transactional evaluations of alumni volunteers.
5. **Tertiary User Scope (Administrative Oversight & Reporting):**
   - Program Administrators and the IIC operate strictly as **tertiary users**.
   - Their role is focused on:
     - **Ecosystem Monitoring:** Tracking that mentor-mentee pairings have successfully initiated contact, verifying meeting occurrences, and reviewing reallotment requests.
     - **Report Generation:** One-click generation of institutional reports (participation rates, connection health, domain breakdowns).
   - **Privacy Firewall:** Chat logs and private async messages remain confidential between student and mentor.

---

## 2. Mentor Origin Composition & Category Hierarchy

Mentors in MentorLink are categorized into 4 tiers, reflecting their authentic institutional relationship:

| Mentor Category | Representation | Description & Scope |
|-----------------|----------------|---------------------|
| **IITM BS Program Alumni** (`bs_alumni`) | **~75% (Majority Pool)** | Recent graduates of the IITM Online BS Degree in Data Science & Applications or Electronic Systems. They understand the curriculum checkpoints, diploma exits, remote pedagogy, and career transitions firsthand. |
| **IIT Madras B.Tech Alumni** (`btech_alumni`) | **~12–15%** | On-campus undergraduate engineering alumni offering guidance in core software engineering, systems programming, and tech interview strategy. |
| **IIT Madras MS / Research Alumni** (`ms_alumni`) | **~7–10%** | Research scholars (MS by Research, M.Tech, Ph.D.) providing academic pathways, research methodologies, and higher education guidance. |
| **IIC Partners & CSR Corporate Sponsors** (`iic_csr_sponsor`) | **~5%** | Industry sponsors (e.g. TCS Foundation, L&T CSR) that support BS Degree scholarships and offer corporate enterprise mentorship. |

---

## 3. Database Schema Updates for Mentor Categorization & Blind Allotment

```sql
-- Mentor Category Enum
CREATE TYPE mentor_category_enum AS ENUM (
    'bs_alumni', 
    'btech_alumni', 
    'ms_alumni', 
    'iic_csr_sponsor'
);

-- Mentor Profile Table
CREATE TABLE mentor_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    category mentor_category_enum NOT NULL DEFAULT 'bs_alumni',
    degree_track VARCHAR(150),          -- e.g. 'BS in Data Science & Applications'
    graduation_year INT,                -- e.g. 2021
    csr_partner_org VARCHAR(255),       -- e.g. 'TCS Foundation' (if iic_csr_sponsor)
    current_role VARCHAR(150) NOT NULL,
    company VARCHAR(150) NOT NULL,
    industry VARCHAR(100) NOT NULL,
    years_experience INT DEFAULT 0,
    specializations TEXT[] DEFAULT '{}',
    skills TEXT[] DEFAULT '{}',
    bio TEXT,
    linkedin_url VARCHAR(255),
    is_available BOOLEAN DEFAULT TRUE,
    max_mentees INT DEFAULT 1,
    active_mentee_count INT DEFAULT 0,
    preferred_communication VARCHAR(50) DEFAULT 'async_messaging',
    is_verified BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Reallotment Requests Table (Admin Review)
CREATE TABLE reallotment_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID REFERENCES users(id) ON DELETE CASCADE,
    current_mentor_id UUID REFERENCES users(id) ON DELETE CASCADE,
    reason_category VARCHAR(100) NOT NULL,  -- e.g. 'mentor_unresponsive', 'infrequent_guidance', 'goal_pivot'
    detailed_justification TEXT NOT NULL,   -- Citing specific student reasons
    status VARCHAR(50) DEFAULT 'pending_review', -- 'pending_review', 'approved_reallotted', 'declined'
    admin_notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    resolved_at TIMESTAMP WITH TIME ZONE
);
```

---

## 4. System Architecture & High-Level Design

```mermaid
flowchart TD
    subgraph ClientLayer["Frontend Client (React 18 + Vite + Tailwind CSS)"]
        UI_Student["Student 1:1 Portal<br/>(Blind Allotment, Sole Mentor Workspace & Reallotment Request)"]
        UI_Mentor["Mentor Portal<br/>(Assigned 1:1 Mentee & Session Confirmation)"]
        UI_Admin["Tertiary Admin Portal<br/>(Ecosystem Health, Reallotment Review & Report Generator)"]
    end

    subgraph CoreEngine["System Matchmaking & API Engine (FastAPI)"]
        AuthMid["JWT Auth & Role Guard"]
        MatchEngine["Autonomous Blind Allotment Engine<br/>1. Skill Overlap (all-MiniLM-L6-v2)<br/>2. Default Fallback Allotment"]
        Tracker["Connection & Interaction Verification Service"]
        ReallotService["Administrative Reallotment Review Service"]
        ReportGen["Tertiary Report Generation Service"]
    end

    subgraph DataLayer["Persistence Layer (PostgreSQL)"]
        DB[(PostgreSQL Database)]
    end

    UI_Student -->|"1:1 Mentorship / Reallotment Request"| MatchEngine
    UI_Student -->|"Admin Reallotment Request"| ReallotService
    UI_Mentor -->|"HTTPS / REST"| Tracker
    UI_Admin -->|"Reallotment Decision"| ReallotService
    UI_Admin -->|"HTTPS / REST"| ReportGen

    MatchEngine --> DB
    Tracker --> DB
    ReallotService --> DB
    ReportGen --> DB
```

---

## 5. Automated Mentorship Lifecycle & Reallotment State Machine

```mermaid
stateDiagram-v2
    [*] --> StudentProfileCreated : Student declares academic details & skills
    StudentProfileCreated --> AutonomousBlindAllotment : System initiates blind matching

    state AutonomousBlindAllotment {
        [*] --> SkillEvaluation
        SkillEvaluation --> SkillMatched : High Skill Overlap Found
        SkillEvaluation --> DefaultAllotted : Fallback / Capacity Routing
    }

    SkillMatched --> Active1on1Mentorship : Blind Allotment (Sole Mentor Revealed)
    DefaultAllotted --> Active1on1Mentorship : Blind Default Allotment

    state Active1on1Mentorship {
        [*] --> PrivateInteractionInitiated
        PrivateInteractionInitiated --> MeetingConducted
        MeetingConducted --> BothConfirmed : Mentor & Student Confirm Session
        BothConfirmed --> SessionLogged : Topics & Milestones Recorded (No Ratings)
    }

    Active1on1Mentorship --> StudentReallotmentRequest : Inactivity / Cadence issue (>2 weeks)
    
    state StudentReallotmentRequest {
        [*] --> CiteReasons : Student enters detailed reasons
        CiteReasons --> AdminReviewQueue : Submitted to Program Admin
        AdminReviewQueue --> ApprovedByAdmin : Admin verifies justification
        AdminReviewQueue --> DeclinedByAdmin : Existing connection maintained
    }

    ApprovedByAdmin --> AutonomousBlindAllotment : System triggers new blind allotment
    DeclinedByAdmin --> Active1on1Mentorship : Resumes existing mentorship

    Active1on1Mentorship --> Concluded : Cohort Milestone Achieved
    Concluded --> [*]
```

---

## 6. Visual & UI Design System

- **Palette:** Rich Dark Emerald (`#021a12`, `#062c21`, `#064e3b`), Forest Green (`#10b981`), Warm Saffron (`#f59e0b`, `#ff9933`), Crimson Red (`#dc2626`), and Chrome Yellow/Gold (`#fbbf24`, `#facc15`).
- **Surface Material:** Translucent frosted glassmorphism with high-blur backdrops (`backdrop-blur: 24px`) and luminous emerald/saffron ambient glow.
- **Geometry:** Zero sharp edges; all cards use soft `rounded-2xl` / `rounded-3xl` radii; all buttons and badges use smooth pill (`rounded-full`) contours.
- **Experience:** Uplifting, fast, and frictionless. Students receive their mentor allotments instantly.

---

## 7. Summary of Deliverable Documents

- Technical Specification & Architecture: [`docs/Milestone-2-Deliverables.md`](file:///home/felicia/Projects/MentorLink/docs/Milestone-2-Deliverables.md)
- Minutes of Meeting: [`docs/MoM-2026-10-27-Tech-Stack.md`](file:///home/felicia/Projects/MentorLink/docs/MoM-2026-10-27-Tech-Stack.md)
- React Frontend Source: [`frontend/src/`](file:///home/felicia/Projects/MentorLink/frontend/src/)
- FastAPI Backend Skeleton: [`backend/`](file:///home/felicia/Projects/MentorLink/backend/)
