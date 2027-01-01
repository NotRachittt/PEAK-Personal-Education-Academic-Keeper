export const APP_VERSION = "v3.0.1";
export const APP_RELEASE_DATE = "2027-01-01";

export const VERSION_HISTORY = [
  {
    version: "v3.0.1",
    date: "2027-01-01",
    changes: [
      "Fixed branch switching leaving old-branch subjects in previously saved semesters while keeping manual SGPAs and existing logs intact",
      "Synced Saturday timetable & streak support across HomeTab to match Mon–Sat Attendance",
      "Aligned Admin Console attendance math with exact 75% floor rounding and college holiday exclusions, and isolated holiday/notice writes",
      "Added page-hide mark sync flushing so rapid edits never drop on quick app close, and cleaned up Quick SGPA editing for marks-graded semesters",
    ],
  },
  {
    version: "v3.0.0",
    date: "2026-12-26",
    changes: [
      "Launched full-screen installable PWA with custom titanium app icon, offline Service Worker caching, and persistent Firestore offline support",
      "Added an Install-First mobile gate with 1-tap Android Chrome install, automatic Chrome/Safari handoff for in-app browsers, and a 3-tap iOS Safari guide",
      "Added post-install browser lock ('Check your Home Screen') with a one-tap reinstall recovery option, while keeping Desktop/Laptop web access seamless",
      "Polished safe-area bottom nav spacing for modern Android/iPhone gesture bars and optimized usage-time batching to protect Firebase quota",
    ],
  },

  {
    version: "v2.9.0",
    date: "2026-12-25",
    changes: [
      "Added an interactive 2.5D Hoodie Cat companion room on Home (PeakBuddy) with a 1-point perspective desk, window, nightstand, rug, and sofa",
      "Built continuous prop & jump physics (desk coffee, laptop grind, sofa nap, headphones vibe, paper plane, moonwalk, pushups, and window gaze)",
      "Added tap-to-switch-task and spam-tap dizzy/fainting animations with zero UI text clutter",
    ],
  },
  {
    version: "v2.8.1",
    date: "2026-12-25",
    changes: [
      "Added collective and per-student active app usage time tracking in Admin Console",
    ],
  },
  {
    version: "v2.8.0",
    date: "2026-12-24",
    changes: [
      "Launched the role-gated Admin Console (hidden from standard student accounts)",
      "Added live Student Directory with search, branch filters, SGPA/CGPA & attendance metrics, and inline account management",
      "Added an in-app Bug Reports inbox with Resolve/Reopen and Delete actions",
      "Added Broadcast controls for live Home notice banners and college-wide holidays",
    ],
  },

  {
    version: "v2.7.4",
    date: "2026-12-24",
    changes: [
      "Added a quick privacy note bottom sheet after new account setup and fresh sign-ins",
      "Re-enabled instant Gmail alerts for in-app bug reports alongside Firestore storage",
    ],
  },

  {
    version: "v2.7.3",
    date: "2026-12-24",
    changes: [
      "Added word-by-word kinetic masked blur-rise typography across page headers, live Home lectures, and Subject Drawers",
      "Upgraded bottom nav taps to auto-directional screen transitions with layered card choreography",
      "Added directional sub-tab slides and staggered list cascades when switching Marks filters, Attendance views, and weekday schedules",
    ],
  },
  {
    version: "v2.7.2",
    date: "2026-12-24",
    changes: [
      "Replaced muddy yellow/amber tones on Home with a crisp Electric Indigo & Ice Cyan palette",
      "Added 4 distinct GPU-composited live motion backgrounds matched to each tab's hero color theory: Orbital Radar (Home), Liquid Prism Ribbon (Marks), Breathing Pulse (Attendance), and Aurora Horizon (Stats)",
    ],
  },
  {
    version: "v2.7.1",
    date: "2026-12-24",
    changes: [
      "Simplified the 11-Assignment tracker to 1-tap Submitted / Not Submitted toggles with automatic Best-10 ISA sync",
      "Removed the ESE input from Internal Marks Entry; added an on-demand 'Got ESE result?' toggle inside ESE Target Radar that switches to Final Grade once entered",
      "Unified PEAK's dark-glass color theory across Marks and Home with a Sem Marks overview card, semantic progress bars, silky hero sheen, and amber streak consistency",
    ],
  },
  {
    version: "v2.7.0",
    date: "2026-12-24",
    changes: [
      "Added an 11-Assignment (Best 10) tracker inside every Theory and Lab subject drawer",
      "Automatically drops the lowest score once all 11 assignments are submitted and scales Best 10 directly into ISA marks",
      "Added Not Given / Given / Submitted status tracking, 1-tap Next Submit, and quick Home Reminders sync for assigned work",
    ],
  },
  {
    version: "v2.6.1",
    date: "2026-12-24",
    changes: [
      "Upgraded typography app-wide to Sora (headers) and Plus Jakarta Sans with tabular numerals, replacing JetBrains Mono across UI badges",
      "Decluttered the Home Live Lecture card by removing the progress bar, nested boxes, and neon pills",
      "Redesigned T-Minus into a unified editorial Reminders list with calendar date stamps, monochrome countdowns, visible check rings, and auto-collapse past 4 items",
    ],
  },
  {
    version: "v2.6.0",
    date: "2026-12-22",
    changes: [
      "Rebuilt Home into a zero-duplicate living dashboard with a real-time Live Lecture Monitor",
      "Added mood-shifting ambient aurora, live lecture progress track, per-subject bunk verdict, and tap-to-peek day timeline",
      "Added T-Minus deadlines tracker for submissions, exams, and vivas with live day countdowns and a Liquid Glass calendar sheet",
    ],
  },
  {
    version: "v2.5.5",
    date: "2026-12-21",
    changes: [
      "Migrated in-app bug reports to a protected Firestore collection and removed exposed personal email/FormSubmit tokens",
      "Enabled and enforced Firebase App Check with Google Cloud Fraud Defense (reCAPTCHA Enterprise) for Firestore",
      "Added debounced mark writes to protect Firebase quota during rapid edits",
    ],
  },
  {
    version: "v2.5.3",
    date: "2026-12-19",
    changes: [
      "Replaced native browser dropdowns in Timetable with custom Liquid Glass Subject & 12-hour Time pickers",
      "Added All / Theory / Lab quick filters inside the Subject picker sheet",
    ],
  },
  {
    version: "v2.5.2",
    date: "2026-12-18",
    changes: [
      "Auto-purged attendance logs when a timetable slot is deleted so ghost counts never linger",
      "Added a 2-tap Reset Logs option inside Term settings to clear semester attendance logs",
    ],
  },
  {
    version: "v2.5.1",
    date: "2026-12-18",
    changes: [
      "Replaced native white calendar with a custom Liquid Glass Calendar modal with attendance status dots",
      "Switched all attendance & timetable timings to 12-hour AM/PM format with VIT slot chips (8:00 AM, 9:00 AM, 11:15 AM, 1:45 PM, 3:45 PM)",
      "Updated weekly schedule and streak protection to Mon–Fri (Saturday & Sunday treated as weekend off)",
      "Changed hero card to track per-subject 75% safety instead of combined overall target",
    ],
  },
  {
    version: "v2.5.0",
    date: "2026-12-18",
    changes: [
      "Redesigned Attendance with a tappable Mon–Sat week strip, 1-tap All Attended, and Pending/Marked split with green & red cards",
      "Added Attendance Streak tracking (min 1 lecture attended per day, safe on Sundays, holidays & cancelled days)",
      "Added Term Settings with Sem Start Date filtering and Lectures Over (ESE Lock) mode",
      "Upgraded Subjects attendance cards with 75% cutoff progress bars and quick timetable time chips",
    ],
  },
  {
    version: "v2.4.3",
    date: "2026-12-18",
    changes: [
      "Switched SGPI calculation to credit-weighted VIT ERP formula",
      "Fixed Skill Lab 1 (Sem 3) marking pattern to ISA 50 only and hid ESE fields for ISA-only subjects",
    ],
  },
  {
    version: "v2.4.2",
    date: "2026-12-17",
    changes: [
      "Fixed bottom navigation bar vertical dip when switching between tabs",
      "Fixed screen staying shifted horizontally after combining swipe gestures with bottom nav taps",
      "Locked mobile viewport and touch handling to prevent accidental double-tap screen zoom",
      "Added iOS-style elastic rubber-band overscroll resistance at both the top and bottom edges",
    ],
  },
  {
    version: "v2.4.1",
    date: "2026-12-17",
    changes: [
      "Fixed bottom navigation bar and top/bottom progressive blur detaching from the viewport due to root transform containment",
      "Restored crisp top & bottom progressive blur and dark edge fade while scrolling",
      "Added horizontal swipe gestures to switch smoothly between Home, Marks, Attendance, Stats, and Profile",
      "Added rubbery squash-and-stretch motion to the bottom navigation capsule pill and icons",
    ],
  },
  {
    version: "v2.4.0",
    date: "2026-12-16",
    changes: [
      "Removed MDM selection across onboarding, account details, and templates for a cleaner, faster setup",
      "Added tactile micro-interactions: Toggle Squash, Hold-to-Confirm on Sign Out & Delete, Magnetic CTAs, Tap Pill Glide, and Pulse-to-Confirm",
      "Added Skeleton Handoff loading state, Origin-Aware Semester menu, Search Expand, Button-to-Progress bug submit, and Stage-the-Focus backdrop scaling",
      "Added 3D Velocity Tilt on the Student ID Card, Crossfade Icons with Blur, Smooth Inline Card Expand, Masked Number Reveals, and a Liquid Heart on the Creator card",
    ],
  },
  {
    version: "v2.3.0",
    date: "2026-12-16",
    changes: [
      "Preloaded core Semester 1–8 subjects and labs for EXTC, CMPN, INFT, EXCS, and BIOM",
      "Added a post-signup prompt for students starting above Semester 1 to quickly fill previous semester SGPA",
      "Removed course codes, credits, marking pattern selectors, and cleaned up input placeholders app-wide",
    ],
  },
  {
    version: "v2.2.0",
    date: "2026-12-16",
    changes: [
      "Added a dedicated 4th Stats & CGPA tab between Attendance and Profile inside the 5-icon Liquid Glass capsule nav",
      "Built isolated per-semester storage (Sem 1 to Sem 8) with an 8-semester SGPA curve graph and 1-tap Semester Switcher",
    ],
  },
  {
    version: "v2.1.3",
    date: "2026-12-16",
    changes: [
      "Upgraded scroll header to a two-stage animation: shrinks smoothly on initial scroll, then glides upward and fades out cleanly",
    ],
  },
  {
    version: "v2.1.0",
    date: "2026-12-16",
    changes: [
      "Added an in-app Report a Bug sheet, livelier Creator aurora, native high-FPS GPU compositing, and locked default settings",
    ],
  },
  {
    version: "v2.0.0",
    date: "2026-12-16",
    changes: [
      "Introduced Settings with Dark & Light Liquid Glass theme toggle, native back navigation, JSON Backup Export, and Release History",
    ],
  },
  {
    version: "v1.4.0",
    date: "2026-12-16",
    changes: [
      "Full Liquid Glass theme, floating swiping capsule bottom nav, 1-second 3D ID Card flip, and Account Details with permanent deletion",
    ],
  },
  {
    version: "v1.0.0",
    date: "2026-12-13",
    changes: [
      "Core PEAK foundation: React, Vite, Tailwind CSS, Firebase sync, SGPI calculator, and Attendance Engine",
    ],
  },
];