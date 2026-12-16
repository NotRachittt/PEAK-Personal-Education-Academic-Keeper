export const APP_VERSION = "v1.4.2";
export const APP_RELEASE_DATE = "2026-12-16";

export const VERSION_HISTORY = [
  {
    version: "v1.4.2",
    date: "2026-12-16",
    changes: [
      "Cleaned up the version badge in Profile to show only PEAK v1.4.2 without build subtitles",
      "Added a Built by Rachit creator section with direct links to the GitHub repository and Instagram (@not.rachittt)",
      "Upgraded the Student ID Card right strip into a seamless vertical live broadcast ticker showing only {Name}'s CARD",
      "Added live motion to the Profile tab: periodic glass sheen sweep, drifting ambient card aura, pulsing ACTIVE indicator, and an animated barcode scan line on the flipped pass",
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
      "Redesigned Account Details and Onboarding with clean vertical spacing (full-width Roll No. and single-row Branch selector)",
      "Fixed duplicate Target Pointer display by separating preset pills from a clearly labeled custom SGPI field",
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
      "Account Details sheet with permanent Account Deletion (Firestore + Firebase Auth) in the Danger Zone",
      "Soothing GSAP page transitions and bottom-sheet animations",
    ],
  },
  {
    version: "v1.3.0",
    date: "2026-12-16",
    changes: [
      "Pure pitch-black OLED layout with matte charcoal rounded cards",
      "4 icon-only bottom navigation tabs (Home, Marks, Attendance, Profile)",
      "Floating Today's Lecture bar for direct 1-tap Present / Absent check-in",
      "Interactive Student ID Card with a vertical dashed strip and barcode pass",
      "Live search pill in the Marks tab and bottom sheets with a sticky white Done button",
    ],
  },
  {
    version: "v1.2.0",
    date: "2026-12-15",
    changes: [
      "Replaced heavy subject cards with a clean, scannable list view and a GSAP edit drawer",
      "Post-Google Auth onboarding for Name, Semester (1–8 pills), Roll No., Branch, Target Pointer, and Optional MDM",
      "Updated MDM elective list: Innovation, Bioinformatics, Business Development, Robotics, and CLDS",
      "Personalized greeting on the Home screen and an Edit Details modal",
      "Set Dark theme as default, hid the right-side scrollbar, and removed native number input spinner arrows",
    ],
  },
  {
    version: "v1.1.0",
    date: "2026-12-14",
    changes: [
      "Weekly Timetable builder (Mon–Sat) with daily Present / Absent / Cancelled check-in",
      "75% Attendance Radar with live safe-to-skip and classes-needed calculations",
      "Mark Day as Holiday toggle excluding holidays and cancelled classes from totals",
      "GitHub repository version control and live HTTPS deployment on GitHub Pages",
      "Locked Firestore security rules per authenticated user UID",
    ],
  },
  {
    version: "v1.0.0",
    date: "2026-12-13",
    changes: [
      "React, Vite, Tailwind CSS, and Firebase (Auth & Firestore) cloud sync setup",
      "Google Sign-In authentication",
      "VIT EXTC Sem 4 subjects, credits, and marking pattern templates",
      "Live credit-weighted SGPI calculator with 9-pointer (A) and 10-pointer (O) ESE targets",
    ],
  },
];