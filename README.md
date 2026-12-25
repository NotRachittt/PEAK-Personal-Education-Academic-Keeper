<div align="center">

<br />

<a href="https://notrachittt.github.io/PEAK-Personal-Education-Academic-Keeper/">
  <img src="./assets/banner.svg" width="100%" alt="PEAK — Personal Education & Academic Keeper" />
</a>

### **Personal Education & Academic Keeper**

*Built for fun so my friends and I can stop doing mental math for 9-pointers and attendance %. Tracks our MSEs, labs, assignments, and timetables in one spot.*

<br />

<p>
  <a href="https://notrachittt.github.io/PEAK-Personal-Education-Academic-Keeper/">
    <img src="https://img.shields.io/badge/LAUNCH_APP-OPEN_PEAK-10b981?style=for-the-badge&logo=googlechrome&logoColor=white" alt="Launch PEAK" />
  </a>
  <a href="https://github.com/NotRachittt/PEAK-Personal-Education-Academic-Keeper/releases">
    <img src="https://img.shields.io/badge/RELEASE-v2.9.0-18181b?style=for-the-badge" alt="Version v2.9.0" />
  </a>
  <a href="https://github.com/NotRachittt/PEAK-Personal-Education-Academic-Keeper/stargazers">
    <img src="https://img.shields.io/github/stars/NotRachittt/PEAK-Personal-Education-Academic-Keeper?style=for-the-badge&color=18181b&labelColor=09090b" alt="GitHub Stars" />
  </a>
  <a href="./LICENSE">
    <img src="https://img.shields.io/badge/LICENSE-MIT-18181b?style=for-the-badge" alt="MIT License" />
  </a>
</p>

<p>
  <img src="https://img.shields.io/badge/React-18181b?style=flat-square&logo=react&logoColor=61dafb" alt="React" />
  <img src="https://img.shields.io/badge/Vite-18181b?style=flat-square&logo=vite&logoColor=bd34fe" alt="Vite" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-18181b?style=flat-square&logo=tailwindcss&logoColor=38bdf8" alt="Tailwind CSS" />
  <img src="https://img.shields.io/badge/GSAP-18181b?style=flat-square&logo=greensock&logoColor=88ce02" alt="GSAP" />
  <img src="https://img.shields.io/badge/Firebase-18181b?style=flat-square&logo=firebase&logoColor=ffca28" alt="Firebase" />
</p>

<br />

<p>
  <a href="#interface-preview">Preview</a> ·
  <a href="#core-capabilities">Features</a> ·
  <a href="#under-the-hood-the-math">Math Engine</a> ·
  <a href="#system-architecture">Architecture</a> ·
  <a href="#security--performance">Security</a> ·
  <a href="#run-locally">Setup</a> ·
  <a href="./ROADMAP.md">Roadmap</a>
</p>

</div>

---

## Why PEAK?

Every engineering semester turns into the same three spreadsheets and half-baked calculator apps:
1. *"How much do I need in End-Sem to lock an `A` or `O` grade?"*
2. *"If I bunk tomorrow's 9 AM lecture, do I drop below 75%?"*
3. *"What happens to my overall CGPA across 8 semesters?"*

**PEAK** replaces all of that with a single, fast, mobile-first workspace tailored to **VIT Mumbai's curriculum** — synced across devices, locked to your Google account, and built with native-feeling motion instead of clunky forms.

---

## Interface Preview

<div align="center">
  <table>
    <tr>
      <td align="center"><img src="./assets/home.png" width="210" alt="Home Dashboard" /><br /><sub><b>Dashboard & PeakBuddy</b></sub></td>
      <td align="center"><img src="./assets/marks.png" width="210" alt="Marks & Radar" /><br /><sub><b>Marks & ESE Radar</b></sub></td>
      <td align="center"><img src="./assets/attendance.png" width="210" alt="Attendance Check-In" /><br /><sub><b>Attendance Engine</b></sub></td>
      <td align="center"><img src="./assets/stats.png" width="210" alt="Stats & Student ID" /><br /><sub><b>Stats & 3D ID Pass</b></sub></td>
    </tr>
  </table>
</div>

> **Live Build:** Experience the full mobile-first interface directly at [**notrachittt.github.io/PEAK**](https://notrachittt.github.io/PEAK-Personal-Education-Academic-Keeper/) *(best experienced on mobile or a `360×800` viewport)*.

---

## Core Capabilities

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>9+ Pointer, SGPI & Assignments</h3>
      <p>Credit-weighted SGPI and multi-semester CGPA engine built around VIT's exact ISA, MSE (auto-averaged), ESE, Lab, and Project weightages.</p>
      <ul>
        <li>1-tap <b>11-Assignment (Best 10)</b> tracker with automatic ISA sync</li>
        <li>Live <b>ESE Target Radar</b> — exact End-Sem marks needed for <b>A (9 Pt)</b> & <b>O (10 Pt)</b></li>
        <li>Pre-mapped curriculum for <b>5 branches × 8 semesters</b></li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>75% Smart Attendance Radar</h3>
      <p>Zero-friction daily attendance tracking built around real college timetables and sudden cancellations.</p>
      <ul>
        <li>Mon–Fri 12-hour timetable builder with custom frosted pickers & calendar</li>
        <li>1-tap <b>All Attended</b>, Holiday toggles & <b>ESE Lock</b> mode</li>
        <li>Per-subject 75% compliance bars, live streak & auto log cleanup on slot deletion</li>
      </ul>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>Living Home & PeakBuddy</h3>
      <p>A zero-duplicate daily command center with native-grade motion and an interactive 2.5D study companion.</p>
      <ul>
        <li>Real-time <b>Live Lecture Monitor</b> & <b>T-Minus Reminders</b></li>
        <li>Interactive <b>PeakBuddy</b> room with prop/jump physics & tap reactions</li>
        <li>4 GPU-composited live tab backgrounds, kinetic GSAP transitions & <b>3D flip Student ID</b></li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>Admin Console & Privacy</h3>
      <p>Role-gated management tools for admins while keeping every student's academic data strictly isolated.</p>
      <ul>
        <li>Role-gated <b>Admin Console</b>: S1–S8 inspector, usage telemetry, Bug Inbox & Broadcasts</li>
        <li>Strict per-UID Firestore rules & <b>Firebase App Check</b> protection</li>
        <li>One-tap <b>JSON data export</b> & permanent account deletion</li>
      </ul>
    </td>
  </tr>
</table>

---

## Under the Hood: The Math

PEAK computes every metric deterministically in real time — no server round-trips required.

### 1. Credit-Weighted SGPI & ESE Target Radar
```text
MSE_Final     = (MSE_1 + MSE_2) / 2               (single MSE falls back cleanly)
Internal      = ISA + MSE_Final
Need_For_A    = ceil(0.75 × Total_Max − Internal)  → 9-Pointer threshold
Need_For_O    = ceil(0.80 × Total_Max − Internal)  → 10-Pointer threshold
SGPI          = Σ(Grade_Points × Subject_Credits) / Σ(Subject_Credits)
```

### 2. 75% Attendance Safe-Skip & Recovery Math
```text
If Attendance >= 75%:   Safe_To_Skip   = floor((Attended / 0.75) − Conducted)
If Attendance <  75%:   Classes_Needed = ceil(3 × Conducted − 4 × Attended)
```
*(Holidays and cancelled lectures are strictly excluded from the denominator.)*

<details>
<summary><b>View VIT Mumbai Grading Scale & Supported Branch Templates (5 Branches × 8 Semesters)</b></summary>

<br />

#### Grade Scale
| Grade | Pointer | Minimum % |
| :---: | :---: | :---: |
| **O** | `10` | `>= 80%` |
| **A** | `9` | `>= 75%` |
| **B** | `8` | `>= 70%` |
| **C** | `7` | `>= 60%` |
| **D** | `6` | `>= 50%` |
| **E** | `5` | `>= 45%` |
| **P** | `4` | `>= 40%` |
| **F** | `0` | `< 40%` |

#### Supported Branches (Semesters 1 – 8 Pre-Mapped)
| Code | Branch | Templates |
| :--- | :--- | :---: |
| `EXTC` | Electronics & Telecommunication Engineering | Sem 1 – 8 |
| `CMPN` | Computer Engineering | Sem 1 – 8 |
| `INFT` | Information Technology | Sem 1 – 8 |
| `EXCS` | Electronics & Computer Science | Sem 1 – 8 |
| `BIOM` | Biomedical Engineering | Sem 1 – 8 |

</details>

---

## System Architecture

```mermaid
flowchart LR
    U[Student Device\nMobile / Desktop] -->|Google OAuth + App Check| A[Firebase Auth\nAuthorized Domains Lock]
    U -->|Instant UI State| R[React + Vite + GSAP\nClient Engine]
    R -->|Marks Input| D[600ms Debounce Buffer\nFlush on Sheet Close]
    R -->|Attendance / Profile| F[(Cloud Firestore\nusers/uid)]
    D -->|Batched Merge Write| F
    F -.->|Per-UID Validation\n& Role Lock| S[Firestore Security Rules]
```

### Data Model (`users/{uid}`)
Every student owns a single isolated document with semester-scoped buckets — keeping read counts minimal (`1 read` on session boot):
```text
users/{uid}
 ├── profile          (name, rollNo, branch, currentSem, targetPointer, role, usageSeconds)
 └── semesters
      └── "{1..8}"
           ├── subjects[]        (ISA, 11-assignments, MSE 1/2, ESE, max limits, credits)
           ├── timetable         (Mon–Fri 12-hr slot mappings)
           ├── attendanceLogs    (YYYY-MM-DD → slot status | __holiday)
           ├── reminders[]       (T-Minus deadlines, exams & vivas)
           └── manualSgpi        (optional override for prior semesters)
```

---

## Security & Performance

Designed to comfortably serve an entire college cohort (`500+` active students) on Firebase's free tier without hitting quota spikes or leaking data:

| Safeguard | Implementation |
| :--- | :--- |
| **Strict Per-UID Isolation** | `request.auth.uid == userId` enforced at the Firestore rule layer; collection listing (`allow list`) blocked for non-admins. |
| **Firebase App Check** | Enforced with Google Cloud Fraud Defense (reCAPTCHA Enterprise) to block unauthorized API abuse. |
| **Privilege Escalation Lock** | Students cannot self-modify `role`, `uid`, or `email` via DevTools; admin privileges are pinned to a verified admin account. |
| **600ms Debounced Sync** | Rapid marks typing updates local state instantaneously while coalescing Firestore writes with guaranteed flush on drawer close. |
| **Domain Locking** | Firebase Auth OAuth redirects restricted strictly to authorized production and local dev origins. |

---

## Project Structure

```text
PEAK-Personal-Education-Academic-Keeper/
├── assets/                     # Repo banner & showcase screenshots
├── public/                     # Static icons & manifest assets
├── src/
│   ├── components/
│   │   ├── HomeTab.jsx         # Live Lecture Monitor, T-Minus Reminders & Marquee Notice
│   │   ├── PeakBuddy.jsx       # Interactive 2.5D Hoodie Cat Canvas companion
│   │   ├── AttendanceTab.jsx   # Timetable, 1-tap check-in, custom calendar & compliance bars
│   │   ├── StatsTab.jsx        # Multi-semester analytics & CGPA breakdown
│   │   ├── SubjectDrawer.jsx   # Marks editor, Best-10/11 assignments & ESE Target Radar
│   │   └── AdminConsole.jsx    # Role-gated student inspector, usage telemetry, bugs & broadcasts
│   ├── data/
│   │   └── vitTemplates.js     # 5-branch × 8-semester curriculum & SGPI math engine
│   ├── App.jsx                 # Shell, GSAP transitions, history stack & cloud sync
│   ├── firebase.js             # Firebase Auth, App Check & Firestore client initialization
│   ├── index.css               # Design tokens, frosted glass surfaces & live motion backgrounds
│   └── version.js              # Version metadata & structured changelog
├── CHANGELOG.md
├── CONTRIBUTING.md
├── LICENSE
├── ROADMAP.md
├── SECURITY.md
└── vite.config.js
```

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Core UI** | React, Vite, Tailwind CSS |
| **Motion & Icons** | GSAP (force3D, elastic physics), Canvas 2D, Lucide React |
| **Typography** | `Sora` (Headers), `Plus Jakarta Sans` (UI & Tabular Numerals) |
| **Backend & Security** | Firebase Auth (Google), Cloud Firestore, Firebase App Check |
| **Deployment** | GitHub Pages (`gh-pages`) |

---

## Run Locally

```bash
# 1. Clone the repository
git clone [https://github.com/NotRachittt/PEAK-Personal-Education-Academic-Keeper.git](https://github.com/NotRachittt/PEAK-Personal-Education-Academic-Keeper.git)
cd PEAK-Personal-Education-Academic-Keeper

# 2. Install dependencies
npm install

# 3. Configure Firebase
# Add your Firebase web app config inside src/firebase.js
# Enable Google Sign-In in Firebase Auth & deploy Firestore Security Rules

# 4. Start the dev server
npm run dev
```

<details>
<summary><b>Build & Deploy to GitHub Pages</b></summary>

```bash
npm run build
npm run deploy
```

</details>

---

## Roadmap Snapshot

- [x] Credit-weighted VIT SGPI & CGPA engine (`5` branches × `8` semesters)
- [x] Living Home Dashboard, 1-tap Best-10/11 Assignments & PeakBuddy
- [x] Full Attendance module with custom calendar/pickers, streaks & ESE Lock
- [x] Role-gated Admin Console, usage telemetry, Bug Inbox & Broadcasts
- [x] Hardened per-UID Firestore rules, App Check & 600ms debounced sync
- [ ] **College Holidays Auto-Apply** — auto-exclude Broadcast holidays in student Attendance & Home
- [ ] **Marks Extras** — elective renaming & custom subject addition
- [ ] **Android APK & Notifications** — Capacitor `.apk` build with pre-lecture reminders

> See full details in [`ROADMAP.md`](./ROADMAP.md).

---

<div align="center">

**If PEAK saved you from doing 2 AM attendance or pointer math, drop a star.**

<br />

Built by **[Rachit Shrirame](https://github.com/NotRachittt)** · [Live App](https://notrachittt.github.io/PEAK-Personal-Education-Academic-Keeper/) · [Roadmap](./ROADMAP.md) · [Contributing](./CONTRIBUTING.md) · [MIT License](./LICENSE)

</div>
