export const APP_VERSION = "v2.1.0";
export const APP_RELEASE_DATE = "2026-12-16";

export const VERSION_HISTORY = [
  {
    version: "v2.1.0",
    date: "2026-12-16",
    changes: [
      "Fixed sticky collapsing header and scroll tracking by switching root overflow to clip so progressive blur and header morph run at full speed",
      "Rebuilt top and reverse bottom progressive blur with GPU-composited multi-stage layers so scrolling content visibly softens toward both edges",
      "Tuned the About the Creator card live aurora and silk wave loop to a noticeably smoother, livelier pace",
      "Added an in-app Report a Bug sheet in Profile that delivers issue reports directly to the developer's inbox with instant confirmation",
      "Enabled native high-refresh-rate GPU compositing (60Hz / 90Hz / 120Hz) across GSAP animations and scroll motion",
      "Locked clean default preferences (Dark mode, Reduced Motion off, Home start screen, Touch Haptics on, Home 9-Pointer Hints on) with a Reset to Defaults option",
    ],
  },
  {
    version: "v2.0.2",
    date: "2026-12-16",
    changes: [
      "Refreshed the login screen copy and browser title with a sharper, student-first vibe",
      "Added a subtle ambient glow and live version pulse to the sign-in card",
    ],
  },
  {
    version: "v2.0.1",
    date: "2026-12-16",
    changes: [
      "Added a confirmation bottom sheet before signing out to prevent accidental logouts",
      "Added top and reverse bottom progressive blur behind the status bar and bottom navigation capsule",
      "Updated the About the Creator card with NotRachittt branding and a chill open-source bio",
      "Audited all screens, sheets, and prompts to keep the entire app in clean English",
    ],
  },
  {
    version: "v2.0.0",
    date: "2026-12-16",
    changes: [
      "Introduced a dedicated Settings screen with Dark & Light Liquid Glass theme toggle and live mode indicator",
      "Added systematic scroll-driven collapsing headers across all tabs and Settings",
      "Built native history-synced back navigation with smooth reverse transitions",
      "Added JSON Backup Export and an in-app Release History sheet",
    ],
  },
  {
    version: "v1.4.2",
    date: "2026-12-16",
    changes: [
      "Cleaned up the version badge in Profile to show only the version number",
      "Added creator links to the GitHub repository and Instagram (@not.rachittt)",
      "Upgraded the Student ID Card right strip into a seamless vertical live broadcast ticker",
      "Added periodic glass sheen sweep, pulsing SYNCED badge, and animated barcode scan line",
    ],
  },
  {
    version: "v1.4.1",
    date: "2026-12-16",
    changes: [
      "Removed the floating timetable bar above the bottom navigation capsule",
      "Softened card, input, sheet, and capsule borders to eliminate harsh contrast",
      "Redesigned Account Details and Onboarding with clean vertical spacing",
    ],
  },
  {
    version: "v1.4.0",
    date: "2026-12-16",
    changes: [
      "Full Liquid Glass theme with frosted blur cards and floating swiping capsule bottom nav",
      "Upgraded typography (Outfit, Inter, JetBrains Mono) and 1-second 3D 180-degree ID Card flip",
      "Account Details sheet with permanent Account Deletion in the Danger Zone",
    ],
  },
  {
    version: "v1.3.0",
    date: "2026-12-16",
    changes: [
      "Pure pitch-black OLED layout with matte charcoal rounded cards and 4 icon-only tabs",
      "Interactive Student ID Card, live search pill in Marks, and bottom sheets",
    ],
  },
  {
    version: "v1.2.0",
    date: "2026-12-15",
    changes: [
      "Clean scannable subject list view with GSAP edit drawer",
      "Post-Google Auth onboarding for Name, Semester, Roll No., Branch, Target Pointer, and Optional MDM",
    ],
  },
  {
    version: "v1.1.0",
    date: "2026-12-14",
    changes: [
      "Weekly Timetable builder (Mon–Sat), daily Check-In, 75% Attendance Radar, and Holiday toggle",
    ],
  },
  {
    version: "v1.0.0",
    date: "2026-12-13",
    changes: [
      "React, Vite, Tailwind CSS, and Firebase (Auth & Firestore) cloud sync foundation",
      "VIT EXTC Sem 4 templates, live SGPI calculator, and 9/10-pointer ESE targets",
    ],
  },
];