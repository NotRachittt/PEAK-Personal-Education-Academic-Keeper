<div align="center">

# PEAK

**Personal Education & Academic Keeper**  
*Liquid Glass academic tracker for VIT Mumbai — marks, 9+ pointer radar & 75% attendance. made with <3*

<p>
  <a href="https://notrachittt.github.io/PEAK-Personal-Education-Academic-Keeper/">
    <img src="https://img.shields.io/badge/LIVE_APP-Open_PEAK-10b981?style=for-the-badge&logo=googlechrome&logoColor=white" alt="Live App" />
  </a>
  <img src="https://img.shields.io/badge/VERSION-v2.5.4-18181b?style=for-the-badge" alt="Version" />
  <img src="https://img.shields.io/badge/REACT_+_VITE-18181b?style=for-the-badge&logo=react&logoColor=61dafb" alt="React" />
  <img src="https://img.shields.io/badge/FIREBASE-18181b?style=for-the-badge&logo=firebase&logoColor=ffca28" alt="Firebase" />
</p>

</div>

---

## Previews

<!-- Add 4 mobile screenshots in assets/ and uncomment this block -->
<!--
<p align="center">
  <img src="assets/home.png" width="23%" alt="Home" />
  <img src="assets/marks.png" width="23%" alt="Marks" />
  <img src="assets/attendance.png" width="23%" alt="Attendance" />
  <img src="assets/stats.png" width="23%" alt="Stats" />
</p>
-->

> Screenshots coming soon — preview the live build at [notrachittt.github.io/PEAK](https://notrachittt.github.io/PEAK-Personal-Education-Academic-Keeper/).

---

## Features

- **Liquid Glass UI:** Dark & Light frosted glass theme with GSAP micro-interactions, subtle haptics, progressive blur, and a detached floating capsule nav.
- **Credit-Weighted SGPI & CGPA:** Tailored to VIT Mumbai's marking scheme (ISA, MSE, ESE, Labs & Projects) with live **9-pointer (A)** and **10-pointer (O)** ESE target radar.
- **Smart Attendance Engine:** Mon–Fri 12-hour VIT timetable slots, 1-tap **All Attended**, pending/marked split, custom Liquid Glass Calendar, per-subject 75% compliance bars, streak tracking, and ESE Lock mode.
- **Interactive Student ID & Stats:** 3D flip Student ID pass, semester-wise performance breakdown, and one-tap JSON backup export.
- **Secure Cloud Sync:** Google Sign-In with strict per-UID Firestore security rules and debounced cloud writes.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React, Vite, Tailwind CSS, GSAP, Lucide Icons |
| **Typography** | Outfit, Inter, JetBrains Mono |
| **Backend** | Firebase Auth (Google) & Cloud Firestore |
| **Deployment** | GitHub Pages |

---

## Run Locally

```bash
git clone [https://github.com/NotRachittt/PEAK-Personal-Education-Academic-Keeper.git](https://github.com/NotRachittt/PEAK-Personal-Education-Academic-Keeper.git)
cd PEAK-Personal-Education-Academic-Keeper
npm install
npm run dev
```

---

## Roadmap

- [x] Credit-weighted VIT SGPI & CGPA calculator
- [x] Full Attendance module with Liquid Glass pickers, streak & ESE Lock
- [x] Hardened per-UID Firestore security rules & debounced saves
- [ ] Home Command Center with 1-tap Today's Classes check-in
- [ ] Marks tab polish (elective rename & Best-10-of-11 ISA helper)
- [ ] Admin Console & Android APK / PWA reminders

---

<div align="center">
  <sub>Built by <a href="https://github.com/NotRachittt">Rachit Shrirame</a> · <a href="./ROADMAP.md">Roadmap</a> · <a href="./CONTRIBUTING.md">Contributing</a> · <a href="./LICENSE">MIT License</a></sub>
</div>