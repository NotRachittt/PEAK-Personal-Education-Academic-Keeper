export const APP_VERSION = "v2.3.0";
export const APP_RELEASE_DATE = "2026-12-16";

export const VERSION_HISTORY = [
  {
    version: "v2.3.0",
    date: "2026-12-16",
    changes: [
      "Preloaded core Semester 1–8 subjects and labs for EXTC, CMPN, INFT, EXCS, and BIOM (excluding filler electives)",
      "Added a post-signup prompt for students starting above Semester 1 to quickly fill previous semester SGPA",
      "Removed course codes, credits, marking pattern selectors, and manual Add Subject clutter across the entire app",
      "Cleaned up all input placeholders app-wide and scoped MDM selection strictly to Semesters 3 and 4",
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
    version: "v2.1.2",
    date: "2026-12-16",
    changes: [
      "Restored smooth scroll-driven collapsing header animation across all tabs and Settings",
      "Fixed Bug Report delivery using preflight-free FormData with an automatic CORS-safe fallback",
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
