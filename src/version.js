export const APP_VERSION = "v2.0.2";
export const APP_RELEASE_DATE = "2026-12-16";

export const VERSION_HISTORY = [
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
      "Upgraded top status-bar progressive blur to a smoother 5-stage blur ramp with lighter scrim so scrolling blur is clearly visible",
      "Added matching reverse progressive blur behind the bottom navigation capsule (strongest at the bottom edge, fading softly upward)",
      "Updated the About the Creator card with the NotRachittt name, removed the handle badge, added a chill open-source bio, and introduced a calm looping liquid-aurora background",
      "Audited all screens, sheets, and prompts to keep the entire app in clean English",
    ],
  },
  {
    version: "v2.0.0",
    date: "2026-12-16",
    changes: [
      "Introduced a dedicated Settings screen with Dark & Light Liquid Glass theme toggle (Dark default) and live mode indicator",
      "Added systematic scroll-driven collapsing headers across all tabs and Settings that glide smoothly on scroll down and reverse on scroll up",
      "Added a progressive multi-layer top status-bar blur and fade so scrolling content softens cleanly beneath the phone status bar",
      "Built native history-synced back navigation with smooth reverse transitions: back from any tab returns to Home, and back from Home minimises immediately without prompts",
      "Removed the redundant Flip Student ID Card button from Profile and added Preferences, JSON Backup Export, and an in-app What's New changelog sheet",
    ],
  },
  {
    version: "v1.4.2",
    date: "2026-12-16",
    changes: [
      "Cleaned up the version badge in Profile to show only the version number",
      "Added a creator section with direct links to the GitHub repository and Instagram (@not.rachittt)",
      "Upgraded the Student ID Card right strip into a seamless vertical live broadcast ticker",
      "Added live motion to the Profile tab: periodic glass sheen sweep, drifting ambient card aura, pulsing SYNCED badge, and an animated barcode scan line",
    ],
  },
  {
    version: "v1.4.1",
    date: "2026-12-16",
    changes: [
      "Removed the floating timetable bar above the bottom navigation capsule",
      "Refined bottom navigation capsule frosting for visible liquid-glass blur while scrolling",
      "Softened card, input, sheet, and capsule borders to eliminate harsh high-contrast edges",
      "Updated the Danger Zone permanent account deletion warning and confirmation to clear English",
      "Redesigned Account Details and Onboarding with clean vertical spacing and fixed duplicate Target Pointer display",
    ],
  },
  {
    version: "v1.4.0",
    date: "2026-12-16",
    changes: [
      "Full Liquid Glass theme with frosted blur cards, specular borders, and subtle ambient refraction",
      "Detached floating capsule bottom navigation bar with an elastic swiping indicator on tab switch",
      "Upgraded typography: Outfit for headings, Inter for UI, and JetBrains Mono for codes and scores",
      "Removed the [P] badge from the top header, leaving a clean Branch · Sem glass pill",
      "1-second 3D 180-degree flip animation for the Student ID Card",
      "Account Details sheet with permanent Account Deletion (Firestore + Firebase Auth)",
    ],
  },
  {
    version: "v1.3.0",
    date: "2026-12-16",
    changes: [
      "Pure pitch-black OLED layout with matte charcoal rounded cards",
      "4 icon-only bottom navigation tabs (Home, Marks, Attendance, Profile)",
      "Interactive Student ID Card with vertical dashed strip and barcode pass",
      "Live search pill in Marks and bottom sheets with sticky Done button",
    ],
  },
  {
    version: "v1.2.0",
    date: "2026-12-15",
    changes: [
      "Replaced heavy subject cards with a clean scannable list view and GSAP edit drawer",
      "Post-Google Auth onboarding for Name, Semester, Roll No., Branch, Target Pointer, and Optional MDM",
      "Updated MDM elective list: Innovation, Bioinformatics, Business Development, Robotics, and CLDS",
      "Hidden right scrollbar and removed native number input spinner arrows",
    ],
  },
  {
    version: "v1.1.0",
    date: "2026-12-14",
    changes: [
      "Weekly Timetable builder (Mon–Sat) with daily Present / Absent / Cancelled check-in",
      "75% Attendance Radar with live safe-to-skip and classes-needed calculations",
      "Mark Day as Holiday toggle and live GitHub Pages HTTPS deployment",
    ],
  },
  {
    version: "v1.0.0",
    date: "2026-12-13",
    changes: [
      "React, Vite, Tailwind CSS, and Firebase (Auth & Firestore) cloud sync foundation",
      "VIT EXTC Sem 4 subjects, credits, live SGPI calculator, and 9/10-pointer ESE targets",
    ],
  },
];