# Changelog

All notable changes to **PEAK** are documented here.

---

## [v2.5.4] — 2026-12-19
### Security & Performance
- Added 600ms debounced Firestore sync for marks input with guaranteed flush on drawer close to prevent redundant writes.
- Hardened per-UID Firestore Security Rules (strict owner isolation, blocked collection scraping, prevented client-side role edits, and enforced schema/size checks).
- Locked Firebase Auth Authorized Domains to production and local dev origins.

---

## [v2.5.3] — 2026-12-19
### Added
- Replaced native browser dropdowns in Timetable with custom Liquid Glass Subject and 12-hour Time pickers.
- Added `All / Theory / Lab` quick filters inside the Subject picker sheet.

---

## [v2.5.1] — 2026-12-18
### Added & Changed
- Replaced native calendar input with a custom Liquid Glass Calendar modal featuring attendance status dots.
- Switched all timetable and attendance timings to 12-hour AM/PM format with VIT slot presets (`8:00 AM`, `9:00 AM`, `11:15 AM`, `1:45 PM`, `3:45 PM`).
- Updated weekly schedule and streak protection to Mon–Fri (weekends treated as off).
- Changed the Attendance hero card to track per-subject 75% safety.
### Fixed
- Automatically purge orphaned attendance logs when a timetable slot is deleted, and added a **Reset Logs** option in Term Settings.

---

## [v2.5.0] — 2026-12-18
### Added
- Redesigned Attendance tab with a tappable week strip, 1-tap **All Attended**, and Pending/Marked splits.
- Added Attendance Streak tracking (safe on weekends, holidays, and cancelled days).
- Added Term Settings with Semester Start Date filtering and **Lectures Over (ESE Lock)** mode.
- Upgraded per-subject attendance cards with 75% cutoff progress bars and timetable chips.

---

## [v2.4.3] — 2026-12-18
### Fixed
- Switched SGPI calculation to the credit-weighted VIT ERP formula.
- Fixed Skill Lab 1 (Sem 3) to ISA-only (`50` max) and hid ESE fields for ISA-only subjects.

---

## [v2.4.2] — 2026-12-17
### Fixed
- Fixed bottom navigation dip, horizontal swipe shift misalignment, and accidental double-tap zoom.
- Added elastic top/bottom scroll resistance without displacing the floating nav bar.

---

## [v2.4.1] — 2026-12-17
### Added & Fixed
- Fixed bottom navigation bar and progressive top/bottom blur detaching due to root transform containment.
- Added horizontal swipe gestures across all 5 tabs (`Home`, `Marks`, `Attendance`, `Stats`, `Profile`).
- Added squash-and-stretch physics to the bottom nav capsule pill and icons.

---

## [v2.4.0] — 2026-12-16
### Added & Changed
- Removed MDM selection across onboarding and templates for a faster setup.
- Added tactile micro-interaction suite: Toggle Squash, Hold-to-Confirm on Sign Out & Delete, Magnetic CTAs, Tap Pill Glide, Skeleton Handoff, Origin-Aware Semester menu, 3D Velocity Tilt on Student ID, and Liquid Heart on the Creator card.

---

## [v2.3.0] — 2026-12-16
### Added
- Preloaded Semester 1–8 core subjects and labs for `EXTC`, `CMPN`, `INFT`, `EXCS`, and `BIOM`.
- Added post-signup previous semester SGPA prompt for students starting above Semester 1.

---

## [v2.2.0] — 2026-12-16
### Added
- Added dedicated **Stats & CGPA** tab with isolated per-semester storage (Sem 1–8), an 8-semester SGPA curve graph, and a 1-tap Semester Switcher.

---

## [v2.0.0 – v2.1.3] — 2026-12-16
### Added
- Dark & Light Liquid Glass theme toggle, Settings sheet, native hardware back navigation, JSON Backup Export, and Release History.
- 5-stage progressive top and bottom scroll blur, two-stage shrink-and-fade scroll header, Sign-Out confirmation sheet, and in-app Bug Report sheet.

---

## [v1.0.0 – v1.4.1] — 2026-12-13 → 2026-12-16
### Foundation
- Built PEAK core on React, Vite, Tailwind CSS, GSAP, and Firebase (Google Auth + Cloud Firestore).
- Implemented VIT SGPI engine with live 9-pointer (`A`) and 10-pointer (`O`) ESE Target Radar.
- Added Weekly Timetable builder, 75% Attendance Radar, Liquid Glass floating capsule navigation, 3D 180° flip Student ID card, permanent account deletion, and GitHub Pages live deployment.