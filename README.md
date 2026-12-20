<div align="center">

<a href="https://notrachittt.github.io/PEAK-Personal-Education-Academic-Keeper/">
  <img src="./assets/banner.svg" width="100%" alt="PEAK — Personal Education & Academic Keeper" />
</a>

<br />

<sub>Built for fun so my friends and I can stop doing mental math for 9-pointers and attendance %. Tracks our MSEs, labs, assignments, and timetables in one spot — free, open source, and locked to your own account.</sub>

<br /><br />

<p align="center">
  <a href="https://notrachittt.github.io/PEAK-Personal-Education-Academic-Keeper/">
    <img src="https://shieldcn.dev/badge/Web%20App-Open%20PEAK-10b981.svg?mode=dark&radius=999&font=geist&split=true&height=28&fontSize=13&labelColor=1e1e2e&labelTextColor=ffffff&color=313244&valueColor=94e2d5&logo=googlechrome&logoColor=94e2d5" alt="Open PEAK" />
  </a>
  <a href="https://github.com/NotRachittt/PEAK-Personal-Education-Academic-Keeper/releases/latest">
    <img src="https://shieldcn.dev/github/release/NotRachittt/PEAK-Personal-Education-Academic-Keeper.svg?mode=dark&radius=999&font=geist&split=true&height=28&fontSize=13&labelColor=1e1e2e&labelTextColor=ffffff&color=313244&valueColor=ffffff&logoColor=cba6f7" alt="Release" />
  </a>
  <a href="https://github.com/NotRachittt/PEAK-Personal-Education-Academic-Keeper/stargazers">
    <img src="https://shieldcn.dev/github/stars/NotRachittt/PEAK-Personal-Education-Academic-Keeper.svg?mode=dark&radius=999&font=geist&split=true&height=28&fontSize=13&labelColor=1e1e2e&labelTextColor=ffffff&color=313244&valueColor=ffffff&logoColor=f9e2af" alt="Stars" />
  </a>
  <a href="https://github.com/NotRachittt/PEAK-Personal-Education-Academic-Keeper/network/members">
    <img src="https://shieldcn.dev/github/forks/NotRachittt/PEAK-Personal-Education-Academic-Keeper.svg?mode=dark&radius=999&font=geist&split=true&height=28&fontSize=13&labelColor=1e1e2e&labelTextColor=ffffff&color=313244&valueColor=ffffff&logoColor=89b4fa" alt="Forks" />
  </a>
  <a href="./ROADMAP.md">
    <img src="https://shieldcn.dev/badge/Roadmap-View-313244.svg?mode=dark&radius=999&font=geist&split=true&height=28&fontSize=13&labelColor=1e1e2e&labelTextColor=ffffff&color=313244&valueColor=ffffff&logoColor=b4befe" alt="Roadmap" />
  </a>
  <a href="./LICENSE">
    <img src="https://shieldcn.dev/badge/License-MIT-313244.svg?mode=dark&radius=999&font=geist&split=true&height=28&fontSize=13&labelColor=1e1e2e&labelTextColor=ffffff&color=313244&valueColor=ffffff&logoColor=fab387" alt="MIT License" />
  </a>
</p>

</div>

> [!NOTE]
> PEAK is actively being built alongside our own semesters at VIT Mumbai. Expect rapid updates, new tabs, and the occasional edge-case bug — reporting them on [Issues](https://github.com/NotRachittt/PEAK-Personal-Education-Academic-Keeper/issues) helps a ton.

> [!TIP]
> Only use the official link at [**notrachittt.github.io/PEAK**](https://notrachittt.github.io/PEAK-Personal-Education-Academic-Keeper/). For the best feel on phone, tap **Share / Menu → Add to Home Screen** so it opens full-screen like a native app.

---

## How to use it

No downloads, no setup pain. Takes about 30 seconds:

1. Open [**PEAK**](https://notrachittt.github.io/PEAK-Personal-Education-Academic-Keeper/) on your phone or laptop.
2. Sign in with Google — this only creates your private cloud save slot so your marks and attendance sync across devices.
3. Pick your **Branch** (`EXTC`, `CMPN`, `INFT`, `EXCS`, or `BIOM`) and **Current Semester** (`1–8`). Your exact VIT subjects and credit weights load automatically.
4. Set your Mon–Fri timetable slots once, then tap **All Attended** or mark individual lectures daily.

| Mode | Best for |
| :--- | :--- |
| **Marks & Radar** | Plugging in ISA, MSE 1/2, and seeing the exact End-Sem marks needed for an `A` (9) or `O` (10). |
| **Attendance** | Checking how many lectures you can safely bunk — or how many you need in a row to get back above 75%. |
| **Stats & Student ID** | Tracking SGPI → CGPA across all 8 semesters, flipping your 3D ID pass, and exporting a JSON backup. |

---

## Some Previews

<!-- Drop wide showcase frames or 4 mobile screenshots inside assets/ and uncomment below -->
<!--
<div align="center">
  <table>
    <tr>
      <td align="center"><img src="assets/home.png" width="210" alt="Home Dashboard" /><br /><sub><b>Home</b></sub></td>
      <td align="center"><img src="assets/marks.png" width="210" alt="Marks & Radar" /><br /><sub><b>Marks & Radar</b></sub></td>
      <td align="center"><img src="assets/attendance.png" width="210" alt="Attendance" /><br /><sub><b>Attendance</b></sub></td>
      <td align="center"><img src="assets/stats.png" width="210" alt="Stats & ID" /><br /><sub><b>Stats & 3D ID</b></sub></td>
    </tr>
  </table>
</div>
-->

> Showcase screenshots are being updated for the upcoming Home Command Center & Marks overhaul — check the live build [here](https://notrachittt.github.io/PEAK-Personal-Education-Academic-Keeper/) in the meantime.

---

## Under the hood (the actual math)

No black-box estimates. Everything runs deterministically on your device:

```text
MSE_Final     = (MSE_1 + MSE_2) / 2               # falls back cleanly if only 1 MSE is entered
Internal      = ISA + MSE_Final
Need_For_A    = ceil(0.75 × Total_Max − Internal)  # 9-pointer target in End-Sem
Need_For_O    = ceil(0.80 × Total_Max − Internal)  # 10-pointer target in End-Sem
SGPI          = Σ(Grade_Points × Credits) / Σ(Credits)

If Attendance >= 75%:   Safe_To_Skip   = floor((Attended / 0.75) − Conducted)
If Attendance <  75%:   Classes_Needed = ceil(3 × Conducted − 4 × Attended)
```

*(Holidays and cancelled slots are excluded from the denominator. Deleting a timetable slot automatically cleans up its orphaned logs.)*

<details>
<summary><b>VIT Mumbai Grading Scale & Supported Branches (5 Branches × 8 Semesters)</b></summary>

<br />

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

| Code | Branch | Pre-mapped Semesters |
| :--- | :--- | :---: |
| `EXTC` | Electronics & Telecommunication Engineering | Sem 1 – 8 |
| `CMPN` | Computer Engineering | Sem 1 – 8 |
| `INFT` | Information Technology | Sem 1 – 8 |
| `EXCS` | Electronics & Computer Science | Sem 1 – 8 |
| `BIOM` | Biomedical Engineering | Sem 1 – 8 |

</details>

<details>
<summary><b>System Architecture & Cloud Security</b></summary>

<br />

```mermaid
flowchart LR
    U[Student Device] -->|Google OAuth| A[Firebase Auth\nAuthorized Domains Only]
    U -->|Instant Local State| R[React + Vite + GSAP]
    R -->|Marks Typing| D[600ms Debounce Buffer\nFlush on Drawer Close]
    R -->|Attendance / Profile| F[(Cloud Firestore\nusers/uid)]
    D -->|Batched Merge Write| F
    F -.->|Per-UID Isolation\n& Role Lock| S[Firestore Security Rules]
```

- **Strict per-UID isolation:** `request.auth.uid == userId` enforced at the database layer; users cannot list or read other accounts.
- **Role protection:** Client writes cannot alter `role`, `uid`, or `email`.
- **Quota-safe sync:** Marks edits debounce over `600ms` (with guaranteed flush on close) to keep Firestore writes low on result days.

</details>

---

# FAQ

**Q: Is it actually safe to sign in with Google?**

A: Yes. Here is exactly what happens when you click Sign In:
- Authentication goes straight through Google's official OAuth popup (`Firebase Auth`). PEAK **never** sees or stores your Google password.
- Your marks, timetable, and attendance live in your own isolated Firestore document (`users/{your_uid}`). Strict database security rules block anyone else from reading or writing to your record.
- You can export your entire data as JSON anytime, or hit **Delete Account** inside the app to permanently wipe both your Firestore record and Auth account.
- The repo is open source under MIT, so you don't have to take my word for it — read `src/firebase.js` and the rest of the codebase yourself.

**Q: Are my branch subjects and credits 100% accurate?**

A: All 5 branches across Sem 1–8 are mapped from VIT Mumbai's syllabus structure, but electives and minor scheme tweaks happen every year. If a subject name, credit weight, or max marks looks off for your batch, open an [issue](https://github.com/NotRachittt/PEAK-Personal-Education-Academic-Keeper/issues) and I'll patch it.

**Q: Does it work for colleges other than VIT Mumbai?**

A: The attendance engine and timetable work for anyone. The marks templates are built around VIT Mumbai's ISA / MSE / ESE split, though custom subject editing is on the roadmap.

**Q: Will there be an Android APK / Play Store app?**

A: A proper installable PWA + Android APK with lecture reminders is planned on the [Roadmap](./ROADMAP.md) once the core tabs are finalized.

**Q: My animations feel heavy on an older phone — how do I fix it?**

A: Turning on **Reduce Motion** in your phone's system accessibility settings automatically dials back GSAP transitions inside PEAK.

**Q: Can I contribute?**

A: Ofc! Check [Contributing](#contributing) below.

**Q: I'd rather just use a spreadsheet / calculator.**

A: Totally fair — nobody is forcing you to use this.

---

## How to run it yourself

You only need this if you want to tinker with the code, fix a branch template, or host your own instance.

### What you need

- Node.js (`v18+`) and `npm`
- A free [Firebase](https://console.firebase.google.com/) project with **Google Auth** and **Cloud Firestore** enabled

### Steps

```bash
git clone [https://github.com/NotRachittt/PEAK-Personal-Education-Academic-Keeper.git](https://github.com/NotRachittt/PEAK-Personal-Education-Academic-Keeper.git)
cd PEAK-Personal-Education-Academic-Keeper
npm install
```

1. Put your Firebase web app config inside `src/firebase.js`.
2. Deploy per-UID Firestore security rules and add `localhost` to Firebase Auth → Authorized Domains.
3. Start the dev server:
   ```bash
   npm run dev
   ```
4. Open on your phone over local Wi-Fi or Chrome DevTools (`390×844` viewport) to test mobile gestures properly.

| Command | What it does |
| :--- | :--- |
| `npm run dev` | Starts local Vite dev server with hot reload |
| `npm run build` | Creates optimized production bundle in `dist/` |
| `npm run deploy` | Builds and deploys to GitHub Pages |

---

## Contributing

Want to add a feature, fix a credit mapping, or squash a bug? Read [`CONTRIBUTING.md`](./CONTRIBUTING.md) first. The short version:

1. Fork the repo, create a clean branch (`feat/...` or `fix/...`), and keep one change per PR.
2. Test on a mobile viewport (`360×800` or a real phone) — PEAK is mobile-first.
3. Include before/after screenshots if you touch the UI.

> [!NOTE]
> AI-assisted code is totally fine; blind AI slop is not. Read it, run it, and make sure it doesn't break mobile layouts before opening a PR.

---

## Disclaimer

PEAK is an independent student-built project made for personal use.

- It is **not affiliated with, endorsed by, or officially connected to** Vidyalankar Institute of Technology (VIT Mumbai) or Mumbai University.
- Always cross-check official attendance records and exam marks on your college portal before making high-stakes bunking decisions.
- Completely free and open source under the [MIT License](./LICENSE) — no ads, no tracking, no paywalls.

---

## Built With

- **[React](https://react.dev/)** + **[Vite](https://vite.dev/)** — fast client-side core
- **[Tailwind CSS](https://tailwindcss.com/)** — styling & theme tokens
- **[GSAP](https://gsap.com/)** — physics-driven transitions & swipe interactions
- **[Lucide Icons](https://lucide.dev/)** — crisp UI iconography
- **[Firebase](https://firebase.google.com/)** — Google Auth & Cloud Firestore sync

---

## Star History

<a href="https://www.star-history.com/?repos=NotRachittt%2FPEAK-Personal-Education-Academic-Keeper&type=date&legend=top-left">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/chart?repos=NotRachittt/PEAK-Personal-Education-Academic-Keeper&type=date&theme=dark&legend=top-left" />
    <source media="(prefers-color-scheme: light)" srcset="https://api.star-history.com/chart?repos=NotRachittt/PEAK-Personal-Education-Academic-Keeper&type=date&legend=top-left" />
    <img alt="Star History Chart" src="https://api.star-history.com/chart?repos=NotRachittt/PEAK-Personal-Education-Academic-Keeper&type=date&legend=top-left" />
  </picture>
</a>

<div align="center">
  <sub>If PEAK saved you from 2 AM bunk math, drop a star — appreciate it!</sub>
</div>