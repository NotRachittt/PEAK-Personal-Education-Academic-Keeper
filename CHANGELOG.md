# Changelog

All notable changes to **PEAK** are documented here.

Markdown
## [v3.0.1] — 2027-01-01
### Fixed
- Rebuilt subjects across all saved semesters when switching branches without losing manual SGPAs, deadlines, usage stats, or old-branch logs.
- Added Saturday (`Sat`) support to Home Live Lecture Monitor and weekend detection to match `AttendanceTab`.
- Aligned Admin Console attendance calculations with exact floor rounding (`74.6%` no longer rounds to `75%`) and official college holiday exclusions.
- Isolated Broadcast Notice and College Holiday Firestore writes so saving one never pushes unsaved edits from the other.
- Flushed debounced mark writes on `visibilitychange` and `pagehide` to prevent data loss on sudden tab close.
- Replaced the no-op Quick SGPA form on marks-graded semesters in `StatsTab` with a direct **Open Marks** action.

---

## [v3.0.0] — 2026-12-26
### Added
- Converted PEAK into an installable full-screen PWA (`manifest.webmanifest`, custom titanium icons, and custom Service Worker with offline caching).
- Built an Install-First mobile flow (`InstallGate`) with early `beforeinstallprompt` capture, 1-tap Android Chrome install, in-app browser handoff (`Open in Chrome` / `Open in Safari`), and a 3-tap iOS Safari guide.
- Added post-install browser lock screen with reinstall reset, while preserving direct web access on Desktop/Laptop.
### Improved
- Added `env(safe-area-inset-bottom)` padding to the floating bottom navigation capsule.
- Reduced Firestore write frequency for Admin usage tracking to 3-minute batches.

---

## [v2.9.0] — 2026-12-25
### Added
- Added an interactive 2.5D Hoodie Cat companion room on Home (`PeakBuddy`) with a 1-point perspective desk, window, nightstand, rug, and sofa.
- Built continuous prop and jump physics (desk coffee, laptop grind, sofa nap, headphones vibe, paper plane, moonwalk, pushups, and window gaze).
- Added tap-to-switch-task and spam-tap dizzy/fainting reactions with zero UI text clutter.

---

## [v2.8.1] — 2026-12-25
### Added
- Added collective and per-student active app usage time tracking in Admin Console.

---

## [v2.8.0] — 2026-12-24
### Added
- Launched the role-gated Admin Console (hidden from standard student accounts).
- Added live Student Directory and read-only S1–S8 student inspector covering marks, attendance, timetables, reminders, and usage telemetry.
- Added an in-app Bug Reports inbox with Resolve/Reopen and Delete actions.
- Added Broadcast controls with a slow-scrolling live marquee notice strip on Home and college-wide holidays.

---

## [v2.7.4] — 2026-12-24
### Added
- Added a quick privacy note bottom sheet after new account setup and fresh sign-ins.
- Re-enabled instant Gmail alerts for in-app bug reports alongside Firestore storage.

---

## [v2.7.3] — 2026-12-24
### Added
- Added word-by-word kinetic masked blur-rise typography across page headers, live Home lectures, and Subject Drawers.
- Upgraded bottom nav taps to auto-directional screen transitions with layered card choreography, directional sub-tab slides, and staggered list cascades.

---

## [v2.7.2] — 2026-12-24
### Changed
- Replaced amber tones on Home with an Electric Indigo & Ice Cyan palette.
- Added 4 GPU-composited live motion backgrounds: Orbital Radar (Home), Liquid Prism Ribbon (Marks), Breathing Pulse (Attendance), and Aurora Horizon (Stats).

---

## [v2.7.0 – v2.7.1] — 2026-12-24
### Added & Changed
- Added an 11-Assignment (Best 10) tracker inside every Theory and Lab subject drawer with 1-tap Submitted toggles and automatic ISA sync.
- Moved ESE entry to an on-demand "Got ESE result?" toggle inside ESE Target Radar.
- Unified dark-glass color theory across Marks and Home with a Sem Marks overview card and semantic progress bars.

---

## [v2.6.0 – v2.6.1] — 2026-12-22 → 2026-12-24
### Added & Changed
- Rebuilt Home into a living dashboard with a real-time Live Lecture Monitor and T-Minus Reminders with a Liquid Glass calendar sheet.
- Upgraded typography app-wide to Sora (headers) and Plus Jakarta Sans with tabular numerals.

---

## [v2.5.5] — 2026-12-21
### Security & Performance
- Migrated in-app bug reports to a protected Firestore collection and removed exposed email/FormSubmit tokens.
- Enabled Firebase App Check with Google Cloud Fraud Defense (reCAPTCHA Enterprise) for Firestore.
- Added debounced mark writes to protect Firebase quota during rapid edits.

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