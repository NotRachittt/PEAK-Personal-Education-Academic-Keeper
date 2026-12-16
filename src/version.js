export const APP_VERSION = "v2.2.0";
export const APP_RELEASE_DATE = "2026-12-16";

export const VERSION_HISTORY = [
  {
    version: "v2.2.0",
    date: "2026-12-16",
    changes: [
      "Added a dedicated 4th Stats & CGPA tab between Attendance and Profile inside the 5-icon Liquid Glass capsule nav",
      "Built isolated per-semester storage (Sem 1 to Sem 8) so moving to a new semester starts clean while keeping every past semester's full marks, timetable, and attendance intact",
      "Added an interactive 8-semester SGPA curve graph with a target line, Previous vs Current comparison, Best Semester, and Next-Sem Target CGPA radar",
      "Turned the top Branch · Sem pill into a 1-tap Semester Switcher with live Archive indicator",
      "Added + Add Subject (with standard marking presets) and subject deletion so any semester can track full marks from scratch",
      "Supported Quick SGPA entry alongside full subject-wise marks for older semesters",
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
    version: "v2.1.1",
    date: "2026-12-16",
    changes: [
      "Replaced masked blur layers with stacked native backdrop-filter bands for reliable top and bottom progressive blur",
      "Switched Bug Report submission to the activated FormSubmit token and cleaned up the report sheet",
    ],
  },
  {
    version: "v2.1.0",
    date: "2026-12-16",
    changes: [
      "Tuned the About the Creator card live aurora and silk wave loop to a livelier pace",
      "Added an in-app Report a Bug sheet with instant confirmation",
      "Enabled native high-refresh-rate GPU compositing (60Hz / 90Hz / 120Hz)",
      "Locked clean default preferences with a Reset to Defaults option",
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
