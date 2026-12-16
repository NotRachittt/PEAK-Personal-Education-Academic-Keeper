import { useEffect, useMemo, useRef, useState } from "react";
import {
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  deleteUser,
  reauthenticateWithPopup,
} from "firebase/auth";
import { doc, getDoc, setDoc, deleteDoc } from "firebase/firestore";
import gsap from "gsap";
import { auth, googleProvider, db } from "./firebase";
import { buildSem4Subjects, calcSubjectStats } from "./data/vitTemplates";
import { APP_VERSION, VERSION_HISTORY } from "./version";
import SubjectDrawer from "./components/SubjectDrawer";
import AttendanceTab from "./components/AttendanceTab";
import StatsTab from "./components/StatsTab";
import {
  Home,
  BookOpen,
  CalendarCheck,
  TrendingUp,
  User,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  ArrowUpRight,
  Pencil,
  Search,
  Shield,
  LogOut,
  UserCog,
  Trash2,
  AlertTriangle,
  Settings,
  Sun,
  Moon,
  Download,
  Sparkles,
  Smartphone,
  Eye,
  Compass,
  SlidersHorizontal,
  Bug,
  Send,
  CheckCircle2,
  RotateCcw,
  Plus,
} from "lucide-react";

// Match native display refresh rate (60Hz / 90Hz / 120Hz+) with GPU 3D compositing
gsap.config({ force3D: true, nullTargetWarn: false });
gsap.ticker.lagSmoothing(500, 33);

const MDM_LIST = [
  { code: "MDMIN01", name: "Innovation" },
  { code: "MDMBI02", name: "Bioinformatics" },
  { code: "MDMBD03", name: "Business Development" },
  { code: "MDMRB04", name: "Robotics" },
  { code: "MDMCL05", name: "CLDS" },
];

const BRANCH_LIST = ["EXTC", "CMPN", "IT", "ECS", "BIOM"];
const SEM_LIST = [1, 2, 3, 4, 5, 6, 7, 8];
const POINTER_PRESETS = [8.0, 8.5, 9.0, 9.5, 10];
const BUG_CATEGORIES = ["Bug / Glitch", "UI Issue", "Marks / Calc", "Idea"];

// Standard VIT Mumbai marking presets for adding subjects to any semester
const SUBJECT_PATTERNS = [
  {
    id: "theory2",
    label: "2-Cr Theory",
    mode: "Theory",
    credits: 2,
    isaMax: 15,
    mseMax: 20,
    eseMax: 40,
  },
  {
    id: "theory3",
    label: "3-Cr Theory",
    mode: "Theory",
    credits: 3,
    isaMax: 20,
    mseMax: 30,
    eseMax: 50,
  },
  {
    id: "lab1",
    label: "1-Cr Lab",
    mode: "Lab",
    credits: 1,
    isaMax: 25,
    mseMax: 0,
    eseMax: 25,
  },
  {
    id: "mdm4",
    label: "4-Cr MDM",
    mode: "MDM",
    credits: 4,
    isaMax: 45,
    mseMax: 30,
    eseMax: 50,
  },
  {
    id: "proj2",
    label: "2-Cr Project",
    mode: "Project",
    credits: 2,
    isaMax: 25,
    mseMax: 0,
    eseMax: 25,
  },
  {
    id: "custom",
    label: "Custom",
    mode: "Theory",
    credits: 3,
    isaMax: 20,
    mseMax: 30,
    eseMax: 50,
  },
];

// 5-Icon Liquid Glass Bottom Navigation
const NAV_ITEMS = [
  { id: "home", icon: Home, label: "Home" },
  { id: "marks", icon: BookOpen, label: "Marks" },
  { id: "attendance", icon: CalendarCheck, label: "Attendance" },
  { id: "stats", icon: TrendingUp, label: "Stats" },
  { id: "profile", icon: User, label: "Profile" },
];

const CREATOR_GITHUB_URL =
  "https://github.com/NotRachittt/PEAK-Personal-Education-Academic-Keeper";
const CREATOR_INSTAGRAM_URL = "https://instagram.com/not.rachittt";
const DEV_SUPPORT_EMAIL = "shriramerachit@gmail.com";
const FORMSUBMIT_TOKEN = "3ab5357dd5cdc125befd145a0e3bb3ff";
const BUG_REPORT_AJAX_URL = `https://formsubmit.co/ajax/${FORMSUBMIT_TOKEN}`;
const BUG_REPORT_FORM_URL = `https://formsubmit.co/${FORMSUBMIT_TOKEN}`;

const DEFAULT_PREFS = {
  theme: "dark",
  reducedMotion: false,
  haptics: true,
  showHomeTargets: true,
  defaultTab: "home",
};

const PREFS_STORAGE_KEY = "peak_prefs_v2";

function loadPrefs() {
  try {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PREFS };
    const parsed = JSON.parse(raw);
    return {
      theme: parsed.theme === "light" ? "light" : "dark",
      reducedMotion:
        typeof parsed.reducedMotion === "boolean"
          ? parsed.reducedMotion
          : DEFAULT_PREFS.reducedMotion,
      haptics:
        typeof parsed.haptics === "boolean" ? parsed.haptics : DEFAULT_PREFS.haptics,
      showHomeTargets:
        typeof parsed.showHomeTargets === "boolean"
          ? parsed.showHomeTargets
          : DEFAULT_PREFS.showHomeTargets,
      defaultTab: ["home", "marks", "attendance", "stats"].includes(parsed.defaultTab)
        ? parsed.defaultTab
        : DEFAULT_PREFS.defaultTab,
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

function emptySemBucket(mdm = "") {
  return {
    subjects: [],
    timetable: {},
    attendanceLogs: {},
    mdm,
    manualSgpi: "",
    manualCredits: "",
  };
}

// Safely migrates older single-semester profiles into isolated per-semester buckets
function normalizeProfile(raw) {
  if (!raw) return null;
  const curSem = Number(raw.currentSem) || 4;
  const curKey = String(curSem);
  const existingSemesters = raw.semesters ? { ...raw.semesters } : {};

  if (!existingSemesters[curKey]) {
    existingSemesters[curKey] = {
      subjects: Array.isArray(raw.subjects) ? raw.subjects : [],
      timetable: raw.timetable || {},
      attendanceLogs: raw.attendanceLogs || {},
      mdm: raw.mdm || "",
      manualSgpi: "",
      manualCredits: "",
    };
  }

  return {
    ...raw,
    currentSem: curSem,
    semesters: existingSemesters,
  };
}

function buildUserSubjects(selectedMdm, semNum = 4) {
  // Only Sem 4 EXTC has a prebuilt template; all other semesters start clean/empty
  if (Number(semNum) !== 4) return [];

  const coreSubjects = buildSem4Subjects().filter(
    (s) => s.mode !== "MDM" && !s.isMdm
  );
  if (!selectedMdm) return coreSubjects;

  const found = MDM_LIST.find(
    (m) => m.name === selectedMdm || m.code === selectedMdm
  );
  return [
    ...coreSubjects,
    {
      code: found?.code || "MDM401",
      name: found?.name || selectedMdm,
      credits: 4,
      mode: "MDM",
      isMdm: true,
      isaMax: 45,
      mseMax: 30,
      eseMax: 50,
      totalMax: 125,
      mse1: "",
      mse2: "",
      isaDirect: "",
      ese: "",
    },
  ];
}

function computeSemSummary(semNum, bucket) {
  const subs = bucket?.subjects || [];
  const graded = subs
    .map((s) => ({ credits: Number(s.credits) || 0, ...calcSubjectStats(s) }))
    .filter((s) => s.points !== null);

  const gradedCredits = graded.reduce((a, b) => a + b.credits, 0);
  const marksSgpi =
    gradedCredits > 0
      ? graded.reduce((a, b) => a + b.credits * b.points, 0) / gradedCredits
      : null;

  const rawManual = bucket?.manualSgpi;
  const parsedManual =
    rawManual !== "" && rawManual !== undefined && !isNaN(Number(rawManual))
      ? Number(rawManual)
      : null;
  const validManual =
    parsedManual !== null && parsedManual > 0 && parsedManual <= 10
      ? parsedManual
      : null;

  const rawManualCr = bucket?.manualCredits;
  const manualCredits =
    rawManualCr !== "" && rawManualCr !== undefined && !isNaN(Number(rawManualCr))
      ? Number(rawManualCr)
      : 0;

  if (marksSgpi !== null) {
    return {
      sem: semNum,
      effectiveSgpi: marksSgpi,
      credits: gradedCredits,
      source: "marks",
      subjectCount: subs.length,
      gradedSubjects: graded.length,
      manualSgpi: bucket?.manualSgpi ?? "",
      manualCredits: bucket?.manualCredits ?? "",
    };
  }

  if (validManual !== null) {
    return {
      sem: semNum,
      effectiveSgpi: validManual,
      credits: manualCredits,
      source: "quick",
      subjectCount: subs.length,
      gradedSubjects: 0,
      manualSgpi: bucket?.manualSgpi ?? "",
      manualCredits: bucket?.manualCredits ?? "",
    };
  }

  return {
    sem: semNum,
    effectiveSgpi: null,
    credits: 0,
    source: "empty",
    subjectCount: subs.length,
    gradedSubjects: 0,
    manualSgpi: bucket?.manualSgpi ?? "",
    manualCredits: bucket?.manualCredits ?? "",
  };
}

function submitViaHiddenIframe(fields) {
  return new Promise((resolve) => {
    const frameName = `peak_bug_sink_${Date.now()}`;
    const iframe = document.createElement("iframe");
    iframe.name = frameName;
    iframe.style.display = "none";

    const form = document.createElement("form");
    form.method = "POST";
    form.action = BUG_REPORT_FORM_URL;
    form.target = frameName;
    form.style.display = "none";

    Object.entries(fields).forEach(([key, value]) => {
      const input = document.createElement("input");
      input.type = "hidden";
      input.name = key;
      input.value = String(value ?? "");
      form.appendChild(input);
    });

    let done = false;
    const cleanup = () => {
      if (done) return;
      done = true;
      setTimeout(() => {
        iframe.remove();
        form.remove();
      }, 300);
      resolve();
    };

    iframe.onload = cleanup;
    setTimeout(cleanup, 3500);

    document.body.appendChild(iframe);
    document.body.appendChild(form);
    form.submit();
  });
}

function GithubIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current shrink-0" aria-hidden="true">
      <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.1.79-.25.79-.56 0-.28-.01-1.02-.02-2-3.2.7-3.87-1.54-3.87-1.54-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.23-1.28-5.23-5.68 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11.05 11.05 0 0 1 5.78 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.83 1.19 3.09 0 4.41-2.69 5.39-5.25 5.67.41.36.78 1.07.78 2.15 0 1.55-.01 2.8-.01 3.18 0 .31.21.67.8.56A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5z" />
    </svg>
  );
}

function InstagramIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="w-4 h-4 stroke-current fill-none shrink-0"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="2.5" y="2.5" width="19" height="19" rx="5" />
      <circle cx="12" cy="12" r="4.2" />
      <circle cx="17.5" cy="6.5" r="0.9" className="fill-current stroke-none" />
    </svg>
  );
}

function PeakToggle({ checked, onChange, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
      className={`peak-switch cursor-pointer ${checked ? "is-on" : ""}`}
    >
      <span className="peak-switch-thumb" />
    </button>
  );
}

function formatPointer(val) {
  const n = Number(val);
  if (isNaN(n) || n <= 0) return "0.0";
  return Math.abs(n * 10 - Math.round(n * 10)) < 1e-6 ? n.toFixed(1) : n.toFixed(2);
}

export default function App() {
  const [prefs, setPrefs] = useState(loadPrefs);
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [viewingSem, setViewingSem] = useState(4);
  const [loading, setLoading] = useState(true);

  const [tab, setTab] = useState("home");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [changelogOpen, setChangelogOpen] = useState(false);
  const [signOutOpen, setSignOutOpen] = useState(false);
  const [bugOpen, setBugOpen] = useState(false);
  const [semSwitcherOpen, setSemSwitcherOpen] = useState(false);
  const [addSubOpen, setAddSubOpen] = useState(false);
  const [navMotion, setNavMotion] = useState("fade");

  const [filter, setFilter] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCode, setActiveCode] = useState(null);
  const [idFlipped, setIdFlipped] = useState(false);
  const [exportToast, setExportToast] = useState("");
  const [prefsResetToast, setPrefsResetToast] = useState(false);

  // Add Subject form
  const [newSubPattern, setNewSubPattern] = useState("theory2");
  const [newSubName, setNewSubName] = useState("");
  const [newSubCode, setNewSubCode] = useState("");
  const [newSubCredits, setNewSubCredits] = useState("2");
  const [newSubIsaMax, setNewSubIsaMax] = useState("15");
  const [newSubMseMax, setNewSubMseMax] = useState("20");
  const [newSubEseMax, setNewSubEseMax] = useState("40");

  // Bug Report state
  const [bugCategory, setBugCategory] = useState("Bug / Glitch");
  const [bugMessage, setBugMessage] = useState("");
  const [bugSending, setBugSending] = useState(false);
  const [bugSent, setBugSent] = useState(false);
  const [bugError, setBugError] = useState("");

  // Onboarding
  const [fullName, setFullName] = useState("");
  const [sem, setSem] = useState(4);
  const [rollNo, setRollNo] = useState("");
  const [branch, setBranch] = useState("EXTC");
  const [targetPointer, setTargetPointer] = useState("9.0");
  const [customPointer, setCustomPointer] = useState("");
  const [mdm, setMdm] = useState("");

  // Account Details & Permanent Delete Sheet
  const [accountOpen, setAccountOpen] = useState(false);
  const [editForm, setEditForm] = useState({
    name: "",
    rollNo: "",
    branch: "EXTC",
    currentSem: 4,
    mdm: "",
    targetPointer: "9.0",
    resetSubjects: false,
  });
  const [editCustomPointer, setEditCustomPointer] = useState("");
  const [deleteStep, setDeleteStep] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const appShellRef = useRef(null);
  const headerBarRef = useRef(null);
  const viewRef = useRef(null);
  const navPillRef = useRef(null);
  const navMountedRef = useRef(false);
  const accountBackdropRef = useRef(null);
  const accountSheetRef = useRef(null);
  const changelogBackdropRef = useRef(null);
  const changelogSheetRef = useRef(null);
  const signOutBackdropRef = useRef(null);
  const signOutSheetRef = useRef(null);
  const bugBackdropRef = useRef(null);
  const bugSheetRef = useRef(null);
  const semBackdropRef = useRef(null);
  const semSheetRef = useRef(null);
  const addSubBackdropRef = useRef(null);
  const addSubSheetRef = useRef(null);

  const historyReadyRef = useRef(false);
  const pendingTabAfterBackRef = useRef(null);

  const vibrateTap = () => {
    if (prefs.haptics && typeof navigator !== "undefined" && navigator.vibrate) {
      navigator.vibrate(8);
    }
  };

  const updatePref = (key, value) => {
    vibrateTap();
    setPrefs((prev) => {
      const next = { ...prev, [key]: value };
      try {
        localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage quota
      }
      return next;
    });
  };

  const resetPrefsToDefault = () => {
    vibrateTap();
    setPrefs({ ...DEFAULT_PREFS });
    try {
      localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(DEFAULT_PREFS));
    } catch {
      // ignore storage quota
    }
    setPrefsResetToast(true);
    setTimeout(() => setPrefsResetToast(false), 2200);
  };

  // Apply Dark / Light Theme + Reduced Motion + Mobile Status Bar theme-color
  useEffect(() => {
    const isLight = prefs.theme === "light";
    document.documentElement.classList.toggle("light", isLight);
    document.documentElement.classList.toggle("dark", !isLight);
    document.documentElement.classList.toggle("reduced-motion", prefs.reducedMotion);

    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute("content", isLight ? "#f2f4f8" : "#040406");
    }
  }, [prefs.theme, prefs.reducedMotion]);

  // Auth & Profile Listener (with safe multi-semester migration)
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (u) {
        setFullName(u.displayName?.split(" ")[0] || "");
        const snap = await getDoc(doc(db, "users", u.uid));
        if (snap.exists()) {
          const normalized = normalizeProfile(snap.data());
          setProfile(normalized);
          setViewingSem(normalized.currentSem);
        } else {
          setProfile(null);
        }
      } else {
        setProfile(null);
        setSignOutOpen(false);
        setSettingsOpen(false);
        setAccountOpen(false);
        setChangelogOpen(false);
        setBugOpen(false);
        setSemSwitcherOpen(false);
        setAddSubOpen(false);
        historyReadyRef.current = false;
      }
      setLoading(false);
    });
    return () => unsub();
  }, []);

  // Active Semester Bucket (isolated per semester 1–8)
  const activeSemBucket = useMemo(() => {
    if (!profile) return emptySemBucket();
    return profile.semesters?.[String(viewingSem)] || emptySemBucket();
  }, [profile, viewingSem]);

  const subjects = activeSemBucket.subjects || [];

  // All 8 Semesters Summaries + Overall CGPA
  const semSummaries = useMemo(() => {
    if (!profile) return [];
    return SEM_LIST.map((s) =>
      computeSemSummary(s, profile.semesters?.[String(s)])
    );
  }, [profile]);

  const cgpaStats = useMemo(() => {
    const tracked = semSummaries.filter((s) => s.effectiveSgpi !== null);
    if (tracked.length === 0) {
      return { cgpa: null, cgpaStr: null, isWeighted: false, count: 0 };
    }
    const allHaveCredits = tracked.every((s) => s.credits > 0);
    if (allHaveCredits) {
      const totalCr = tracked.reduce((a, b) => a + b.credits, 0);
      const val =
        tracked.reduce((a, b) => a + b.effectiveSgpi * b.credits, 0) / totalCr;
      return {
        cgpa: val,
        cgpaStr: val.toFixed(2),
        isWeighted: true,
        count: tracked.length,
      };
    }
    const val =
      tracked.reduce((a, b) => a + b.effectiveSgpi, 0) / tracked.length;
    return {
      cgpa: val,
      cgpaStr: val.toFixed(2),
      isWeighted: false,
      count: tracked.length,
    };
  }, [semSummaries]);

  const activeSemSummary = semSummaries.find((s) => s.sem === viewingSem) || null;
  const sgpiStr =
    activeSemSummary?.effectiveSgpi !== null &&
    activeSemSummary?.effectiveSgpi !== undefined
      ? activeSemSummary.effectiveSgpi.toFixed(2)
      : null;

  // Save changes to a specific semester's isolated bucket
  const saveSemPatch = async (semNum, patch) => {
    if (!profile || !user) return;
    const key = String(semNum);
    const currentBucket = profile.semesters?.[key] || emptySemBucket();
    const updatedBucket = { ...currentBucket, ...patch };
    const nextSemesters = { ...(profile.semesters || {}), [key]: updatedBucket };

    const cloudPatch = { semesters: nextSemesters };
    // Keep root fields mirrored for currentSem for backwards safety
    if (Number(semNum) === Number(profile.currentSem)) {
      if (patch.subjects !== undefined) cloudPatch.subjects = patch.subjects;
      if (patch.timetable !== undefined) cloudPatch.timetable = patch.timetable;
      if (patch.attendanceLogs !== undefined) {
        cloudPatch.attendanceLogs = patch.attendanceLogs;
      }
    }

    setProfile((prev) => ({ ...prev, ...cloudPatch }));
    await setDoc(doc(db, "users", user.uid), cloudPatch, { merge: true });
  };

  // Clean History Stack
  useEffect(() => {
    if (!profile || historyReadyRef.current) return;
    historyReadyRef.current = true;

    const startTab = prefs.defaultTab || "home";
    window.history.replaceState(
      { peak: true, depth: 0, tab: "home", settings: false, overlay: null },
      ""
    );

    if (startTab !== "home") {
      window.history.pushState(
        { peak: true, depth: 1, tab: startTab, settings: false, overlay: null },
        ""
      );
      setTab(startTab);
    } else {
      setTab("home");
    }
  }, [profile]);

  // Native Hardware / Gesture Back Handler
  useEffect(() => {
    const handlePopState = (e) => {
      const st = e.state;
      if (!st || !st.peak) return;

      if (pendingTabAfterBackRef.current) {
        const targetTab = pendingTabAfterBackRef.current;
        pendingTabAfterBackRef.current = null;
        window.history.replaceState(
          { peak: true, depth: 1, tab: targetTab, settings: false, overlay: null },
          ""
        );
        setNavMotion("fade");
        setSettingsOpen(false);
        setAccountOpen(false);
        setChangelogOpen(false);
        setSignOutOpen(false);
        setBugOpen(false);
        setSemSwitcherOpen(false);
        setAddSubOpen(false);
        setActiveCode(null);
        setTab(targetTab);
        return;
      }

      setNavMotion("back");
      setTab(st.tab || "home");
      setSettingsOpen(Boolean(st.settings));
      setActiveCode(st.overlay === "subject" ? st.subjectCode || null : null);
      setAccountOpen(st.overlay === "account");
      setChangelogOpen(st.overlay === "changelog");
      setSignOutOpen(st.overlay === "signout");
      setBugOpen(st.overlay === "bug");
      setSemSwitcherOpen(st.overlay === "sems");
      setAddSubOpen(st.overlay === "addsub");

      if (st.overlay !== "account") {
        setDeleteStep(false);
        setDeleteConfirmText("");
        setDeleteError("");
      }
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  // Two-Stage Scroll Header (Shrinks -> Glides Up & Fades Out) + Progressive Top Blur
  useEffect(() => {
    if (!profile) return;
    let rafId = 0;

    const syncScroll = () => {
      rafId = 0;
      const scrollTop =
        window.scrollY ||
        document.documentElement.scrollTop ||
        document.body.scrollTop ||
        0;
      const p = Math.min(1, Math.max(0, scrollTop / 64));
      const exitP = Math.min(1, Math.max(0, (scrollTop - 44) / 60));
      const blurOpacity = Math.min(1, Math.max(0, scrollTop / 36));
      if (appShellRef.current) {
        appShellRef.current.style.setProperty("--scroll-p", p.toFixed(4));
        appShellRef.current.style.setProperty("--exit-p", exitP.toFixed(4));
        appShellRef.current.style.setProperty("--top-blur-o", blurOpacity.toFixed(4));
      }
      if (headerBarRef.current) {
        headerBarRef.current.style.pointerEvents =
          !settingsOpen && exitP > 0.85 ? "none" : "auto";
      }
    };

    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(syncScroll);
    };

    window.scrollTo({ top: 0, behavior: "instant" });
    syncScroll();

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [tab, settingsOpen, viewingSem, profile]);

  // Smooth Directional Screen Transitions
  useEffect(() => {
    if (!viewRef.current || !profile) return;
    if (prefs.reducedMotion) return;

    const ctx = gsap.context(() => {
      if (navMotion === "forward") {
        gsap.fromTo(
          ".screen-stage",
          { opacity: 0, x: 26, scale: 0.99 },
          {
            opacity: 1,
            x: 0,
            scale: 1,
            duration: 0.42,
            ease: "power3.out",
            clearProps: "transform",
          }
        );
      } else if (navMotion === "back") {
        gsap.fromTo(
          ".screen-stage",
          { opacity: 0, x: -24, scale: 0.99 },
          {
            opacity: 1,
            x: 0,
            scale: 1,
            duration: 0.38,
            ease: "power3.out",
            clearProps: "transform",
          }
        );
      } else {
        gsap.fromTo(
          ".soothe-enter",
          { opacity: 0, y: 12 },
          {
            opacity: 1,
            y: 0,
            duration: 0.4,
            stagger: 0.045,
            ease: "power3.out",
            clearProps: "transform",
          }
        );
      }
    }, viewRef);

    return () => ctx.revert();
  }, [tab, settingsOpen, viewingSem, profile, navMotion, prefs.reducedMotion]);

  // Liquid Glass Swiping Capsule Indicator Animation (5 tabs)
  const activeNavIndex = NAV_ITEMS.findIndex((n) => n.id === tab);
  useEffect(() => {
    if (!navPillRef.current || !profile) return;
    if (!navMountedRef.current) {
      gsap.set(navPillRef.current, { xPercent: activeNavIndex * 100 });
      navMountedRef.current = true;
      return;
    }

    gsap.killTweensOf(navPillRef.current);
    gsap.to(navPillRef.current, {
      xPercent: activeNavIndex * 100,
      duration: prefs.reducedMotion ? 0.18 : 0.52,
      ease: "power3.out",
    });

    if (!prefs.reducedMotion) {
      gsap.fromTo(
        navPillRef.current,
        { scaleX: 1.18, scaleY: 0.9 },
        { scaleX: 1, scaleY: 1, duration: 0.58, ease: "elastic.out(1, 0.72)" }
      );
    }
  }, [activeNavIndex, profile, prefs.reducedMotion]);

  // Sheet GSAP Entrances
  const animateSheetIn = (backdrop, sheet) => {
    if (backdrop) {
      gsap.fromTo(backdrop, { opacity: 0 }, { opacity: 1, duration: 0.26, ease: "power2.out" });
    }
    if (sheet) {
      gsap.fromTo(
        sheet,
        { y: "100%", opacity: 0.9 },
        { y: "0%", opacity: 1, duration: 0.42, ease: "expo.out" }
      );
    }
  };

  useEffect(() => {
    if (accountOpen) animateSheetIn(accountBackdropRef.current, accountSheetRef.current);
  }, [accountOpen]);

  useEffect(() => {
    if (changelogOpen) {
      animateSheetIn(changelogBackdropRef.current, changelogSheetRef.current);
    }
  }, [changelogOpen]);

  useEffect(() => {
    if (signOutOpen) animateSheetIn(signOutBackdropRef.current, signOutSheetRef.current);
  }, [signOutOpen]);

  useEffect(() => {
    if (bugOpen) animateSheetIn(bugBackdropRef.current, bugSheetRef.current);
  }, [bugOpen]);

  useEffect(() => {
    if (semSwitcherOpen) animateSheetIn(semBackdropRef.current, semSheetRef.current);
  }, [semSwitcherOpen]);

  useEffect(() => {
    if (addSubOpen) animateSheetIn(addSubBackdropRef.current, addSubSheetRef.current);
  }, [addSubOpen]);

  // --- HISTORY-SYNCED NAVIGATION ACTIONS ---
  const navigateToTab = (nextTab) => {
    vibrateTap();

    if (tab === nextTab && !settingsOpen) {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    if (settingsOpen) {
      if (nextTab === "home") {
        window.history.go(-2);
      } else if (nextTab === "profile") {
        window.history.back();
      } else {
        pendingTabAfterBackRef.current = nextTab;
        window.history.back();
      }
      return;
    }

    if (tab === "home" && nextTab !== "home") {
      window.history.pushState(
        { peak: true, depth: 1, tab: nextTab, settings: false, overlay: null },
        ""
      );
      setNavMotion("fade");
      setTab(nextTab);
    } else if (tab !== "home" && nextTab === "home") {
      window.history.back();
    } else {
      window.history.replaceState(
        { peak: true, depth: 1, tab: nextTab, settings: false, overlay: null },
        ""
      );
      setNavMotion("fade");
      setTab(nextTab);
    }
  };

  const pushOverlay = (overlayName, extra = {}) => {
    const curDepth = window.history.state?.depth ?? (settingsOpen ? 2 : tab === "home" ? 0 : 1);
    window.history.pushState(
      {
        peak: true,
        depth: curDepth + 1,
        tab,
        settings: settingsOpen,
        overlay: overlayName,
        ...extra,
      },
      ""
    );
  };

  const closeAnimatedOverlay = (overlayName, backdropEl, sheetEl, fallbackClose) => {
    const finish = () => {
      if (window.history.state?.overlay === overlayName) {
        window.history.back();
      } else {
        fallbackClose();
      }
    };
    if (!sheetEl) {
      finish();
      return;
    }
    gsap.to(backdropEl, { opacity: 0, duration: 0.2 });
    gsap.to(sheetEl, {
      y: "100%",
      duration: 0.28,
      ease: "power3.in",
      onComplete: finish,
    });
  };

  const openSettings = () => {
    vibrateTap();
    window.history.pushState(
      { peak: true, depth: 2, tab: "profile", settings: true, overlay: null },
      ""
    );
    setNavMotion("forward");
    setSettingsOpen(true);
  };

  const closeSettings = () => {
    vibrateTap();
    if (window.history.state?.settings) {
      window.history.back();
    } else {
      setNavMotion("back");
      setSettingsOpen(false);
    }
  };

  const openSubjectSheet = (code) => {
    vibrateTap();
    pushOverlay("subject", { subjectCode: code });
    setActiveCode(code);
  };

  const closeSubjectSheet = () => {
    if (window.history.state?.overlay === "subject") {
      window.history.back();
    } else {
      setActiveCode(null);
    }
  };

  const openSemSwitcher = () => {
    vibrateTap();
    pushOverlay("sems");
    setSemSwitcherOpen(true);
  };

  const closeSemSwitcher = () => {
    closeAnimatedOverlay("sems", semBackdropRef.current, semSheetRef.current, () =>
      setSemSwitcherOpen(false)
    );
  };

  const selectViewingSem = (semNum, jumpToMarks = false) => {
    vibrateTap();
    setViewingSem(semNum);
    setActiveCode(null);
    setSearchQuery("");
    setFilter("All");
    if (semSwitcherOpen) closeSemSwitcher();
    if (jumpToMarks && tab !== "marks") {
      navigateToTab("marks");
    }
  };

  const openAddSubject = () => {
    vibrateTap();
    const def = SUBJECT_PATTERNS[0];
    setNewSubPattern(def.id);
    setNewSubName("");
    setNewSubCode("");
    setNewSubCredits(String(def.credits));
    setNewSubIsaMax(String(def.isaMax));
    setNewSubMseMax(String(def.mseMax));
    setNewSubEseMax(String(def.eseMax));
    pushOverlay("addsub");
    setAddSubOpen(true);
  };

  const closeAddSubject = () => {
    closeAnimatedOverlay("addsub", addSubBackdropRef.current, addSubSheetRef.current, () =>
      setAddSubOpen(false)
    );
  };

  const pickPattern = (pattern) => {
    vibrateTap();
    setNewSubPattern(pattern.id);
    if (pattern.id !== "custom") {
      setNewSubCredits(String(pattern.credits));
      setNewSubIsaMax(String(pattern.isaMax));
      setNewSubMseMax(String(pattern.mseMax));
      setNewSubEseMax(String(pattern.eseMax));
    }
  };

  const handleCreateSubject = async (e) => {
    e.preventDefault();
    const cleanName = newSubName.trim();
    if (!cleanName) return;

    const patternObj =
      SUBJECT_PATTERNS.find((p) => p.id === newSubPattern) || SUBJECT_PATTERNS[0];
    const autoCode = `S${viewingSem}C${String(subjects.length + 1).padStart(2, "0")}`;
    let finalCode = (newSubCode.trim().toUpperCase() || autoCode).replace(/\s+/g, "");
    if (subjects.some((s) => s.code === finalCode)) {
      finalCode = `${finalCode}_${Date.now().toString().slice(-3)}`;
    }

    const isaMax = Math.max(0, Number(newSubIsaMax) || 0);
    const mseMax = Math.max(0, Number(newSubMseMax) || 0);
    const eseMax = Math.max(0, Number(newSubEseMax) || 0);
    const credits = Math.max(1, Number(newSubCredits) || 1);

    const newSub = {
      code: finalCode,
      name: cleanName,
      credits,
      mode: patternObj.mode,
      isMdm: patternObj.mode === "MDM",
      isaMax,
      mseMax,
      eseMax,
      totalMax: isaMax + mseMax + eseMax,
      mse1: "",
      mse2: "",
      isaDirect: "",
      ese: "",
    };

    await saveSemPatch(viewingSem, { subjects: [...subjects, newSub] });
    closeAddSubject();
  };

  const handleLoadSem4Template = async () => {
    vibrateTap();
    const template = buildUserSubjects(profile.mdm || "", 4);
    await saveSemPatch(4, { subjects: template });
  };

  const openAccountDetails = () => {
    vibrateTap();
    const savedTarget = Number(profile.targetPointer ?? 9.0);
    const matchesPreset = POINTER_PRESETS.some((p) => p === savedTarget);

    setEditCustomPointer(matchesPreset ? "" : String(savedTarget));
    setEditForm({
      name: profile.name || "",
      rollNo: profile.rollNo || "",
      branch: profile.branch || "EXTC",
      currentSem: profile.currentSem || 4,
      mdm: profile.mdm || "",
      targetPointer: String(savedTarget),
      resetSubjects: false,
    });
    setDeleteStep(false);
    setDeleteConfirmText("");
    setDeleteError("");
    pushOverlay("account");
    setAccountOpen(true);
  };

  const closeAccountSheet = () => {
    closeAnimatedOverlay("account", accountBackdropRef.current, accountSheetRef.current, () => {
      setAccountOpen(false);
      setDeleteStep(false);
      setDeleteConfirmText("");
      setDeleteError("");
    });
  };

  const openChangelog = () => {
    vibrateTap();
    pushOverlay("changelog");
    setChangelogOpen(true);
  };

  const closeChangelog = () => {
    closeAnimatedOverlay(
      "changelog",
      changelogBackdropRef.current,
      changelogSheetRef.current,
      () => setChangelogOpen(false)
    );
  };

  const openSignOutConfirm = () => {
    vibrateTap();
    pushOverlay("signout");
    setSignOutOpen(true);
  };

  const closeSignOutConfirm = () => {
    closeAnimatedOverlay(
      "signout",
      signOutBackdropRef.current,
      signOutSheetRef.current,
      () => setSignOutOpen(false)
    );
  };

  const openBugReport = () => {
    vibrateTap();
    setBugCategory("Bug / Glitch");
    setBugMessage("");
    setBugSent(false);
    setBugError("");
    pushOverlay("bug");
    setBugOpen(true);
  };

  const closeBugReport = () => {
    closeAnimatedOverlay("bug", bugBackdropRef.current, bugSheetRef.current, () =>
      setBugOpen(false)
    );
  };

  const handleSubmitBugReport = async (e) => {
    e.preventDefault();
    const trimmed = bugMessage.trim();
    if (!trimmed) return;

    if (!navigator.onLine) {
      setBugError("You appear to be offline. Please check your internet and retry.");
      return;
    }

    vibrateTap();
    setBugSending(true);
    setBugError("");

    const fields = {
      _subject: `[PEAK ${APP_VERSION}] ${bugCategory} from ${profile.name}`,
      _template: "table",
      _captcha: "false",
      Category: bugCategory,
      Message: trimmed,
      Student: `${profile.name} (${profile.rollNo})`,
      Email: profile.email || user.email || "Unknown",
      Academic: `${profile.branch} · Sem ${profile.currentSem}`,
      AppVersion: APP_VERSION,
      Theme: prefs.theme,
      Device: `${window.innerWidth}x${window.innerHeight} · ${navigator.userAgent}`,
    };

    const formData = new FormData();
    Object.entries(fields).forEach(([k, v]) => formData.append(k, v));

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 22000);

    try {
      const res = await fetch(BUG_REPORT_AJAX_URL, {
        method: "POST",
        signal: controller.signal,
        headers: { Accept: "application/json" },
        body: formData,
      });

      const data = await res.json().catch(() => ({}));
      const ok = res.ok && (data.success === "true" || data.success === true);

      if (ok) {
        setBugSent(true);
        setBugMessage("");
        return;
      }

      await submitViaHiddenIframe(fields);
      setBugSent(true);
      setBugMessage("");
    } catch {
      try {
        await submitViaHiddenIframe(fields);
        setBugSent(true);
        setBugMessage("");
      } catch {
        setBugError(
          "Couldn't send right now. Retry or send directly via your email app below."
        );
      }
    } finally {
      clearTimeout(timer);
      setBugSending(false);
    }
  };

  const handleConfirmSignOut = async () => {
    vibrateTap();
    setSignOutOpen(false);
    await signOut(auth);
  };

  const handleExportBackup = () => {
    vibrateTap();
    const payload = {
      exportedAt: new Date().toISOString(),
      appVersion: APP_VERSION,
      profile,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `PEAK-backup-${new Date().toISOString().split("T")[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setExportToast("Backup downloaded");
    setTimeout(() => setExportToast(""), 2400);
  };

  const handleLogin = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      alert("Sign-in failed: " + err.message);
    }
  };

  const handleSaveOnboarding = async (e) => {
    e.preventDefault();
    const chosenSem = Number(sem) || 4;
    const initialSubjects = buildUserSubjects(mdm, chosenSem);
    const initialSemesters = {
      [String(chosenSem)]: {
        ...emptySemBucket(mdm || ""),
        subjects: initialSubjects,
      },
    };
    const newProfile = {
      uid: user.uid,
      name: fullName.trim() || user.displayName || "Student",
      email: user.email,
      photoURL: user.photoURL,
      rollNo: rollNo.trim(),
      branch,
      currentSem: chosenSem,
      mdm: mdm || "",
      targetPointer: Number(targetPointer) || 9.0,
      role: "student",
      subjects: initialSubjects,
      semesters: initialSemesters,
    };
    await setDoc(doc(db, "users", user.uid), newProfile);
    setProfile(newProfile);
    setViewingSem(chosenSem);
  };

  // Updating Current Semester preserves all old semesters and starts a new sem cleanly
  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    const nextSem = Number(editForm.currentSem) || 4;
    const nextKey = String(nextSem);
    const nextSemesters = { ...(profile.semesters || {}) };

    if (!nextSemesters[nextKey]) {
      // Brand new semester starts empty (except Sem 4 which has the built-in template)
      nextSemesters[nextKey] = {
        ...emptySemBucket(editForm.mdm || ""),
        subjects: buildUserSubjects(editForm.mdm || "", nextSem),
      };
    } else if (editForm.resetSubjects) {
      nextSemesters[nextKey] = {
        ...nextSemesters[nextKey],
        mdm: editForm.mdm || "",
        subjects: buildUserSubjects(editForm.mdm || "", nextSem),
      };
    }

    const patch = {
      name: editForm.name.trim() || profile.name,
      rollNo: editForm.rollNo.trim(),
      branch: editForm.branch,
      currentSem: nextSem,
      mdm: editForm.mdm || "",
      targetPointer: Number(editForm.targetPointer) || 9.0,
      semesters: nextSemesters,
      subjects: nextSemesters[nextKey].subjects || [],
    };

    await setDoc(doc(db, "users", user.uid), patch, { merge: true });
    setProfile((prev) => ({ ...prev, ...patch }));
    setViewingSem(nextSem);
    closeAccountSheet();
  };

  const handlePermanentDelete = async () => {
    if (deleteConfirmText.trim().toUpperCase() !== "DELETE") return;
    setDeletingAccount(true);
    setDeleteError("");
    try {
      const currentUser = auth.currentUser;
      if (!currentUser) return;
      const uid = currentUser.uid;

      const lastSignInMs = currentUser.metadata?.lastSignInTime
        ? new Date(currentUser.metadata.lastSignInTime).getTime()
        : 0;
      if (Date.now() - lastSignInMs > 4 * 60 * 1000) {
        await reauthenticateWithPopup(currentUser, googleProvider);
      }

      await deleteDoc(doc(db, "users", uid));
      try {
        await deleteUser(currentUser);
      } catch (err) {
        if (err.code === "auth/requires-recent-login") {
          await reauthenticateWithPopup(currentUser, googleProvider);
          await deleteUser(currentUser);
        } else {
          throw err;
        }
      }

      setAccountOpen(false);
      setSettingsOpen(false);
      setDeleteStep(false);
      setDeleteConfirmText("");
      setProfile(null);
      setUser(null);
    } catch (err) {
      setDeleteError(
        err.code === "auth/popup-closed-by-user"
          ? "Google verification was cancelled. Please verify your account to confirm deletion."
          : err.message || "Could not delete account. Please try again."
      );
    } finally {
      setDeletingAccount(false);
    }
  };

  const updateMark = async (code, field, value) => {
    const updated = subjects.map((s) =>
      s.code === code ? { ...s, [field]: value } : s
    );
    await saveSemPatch(viewingSem, { subjects: updated });
  };

  const deleteSubject = async (code) => {
    const updated = subjects.filter((s) => s.code !== code);
    closeSubjectSheet();
    await saveSemPatch(viewingSem, { subjects: updated });
  };

  const filteredSubjects = subjects.filter((s) => {
    const matchesSearch =
      s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.code.toLowerCase().includes(searchQuery.toLowerCase());
    if (!matchesSearch) return false;
    if (filter === "All") return true;
    if (filter === "Theory") return s.mode === "Theory" || s.mode === "MDM";
    if (filter === "Labs") return s.mode === "Lab";
    if (filter === "Projects") return s.mode === "Project";
    return true;
  });

  const activeSubject = subjects.find((s) => s.code === activeCode) || null;
  const isDark = prefs.theme !== "light";

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center relative">
        <div className="liquid-ambient" />
        <span className="relative z-10 text-xs font-mono text-theme-sub">
          Loading PEAK {APP_VERSION}...
        </span>
      </div>
    );
  }

  // 1. Login Screen
  if (!user) {
    return (
      <div className="min-h-screen relative flex items-center justify-center p-6">
        <div className="liquid-ambient" />
        <div className="relative z-10 w-full max-w-sm glass-card rounded-[32px] p-8 overflow-hidden">
          <div className="card-orb-1 pointer-events-none absolute -top-12 -right-10 w-36 h-36 rounded-full bg-white/[0.06] blur-2xl" />

          <div className="relative z-10">
            <div className="inline-flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.2em] text-theme-sub">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              <span>{APP_VERSION}</span>
            </div>

            <h1 className="font-display text-4xl font-bold tracking-tight text-theme mt-3.5">
              Hit your PEAK.
            </h1>

            <p className="text-sm text-theme-sub mt-2.5 leading-relaxed">
              Skip smart, lock in that 9+, and keep your semester on autopilot.
            </p>

            <button
              onClick={handleLogin}
              className="mt-8 w-full btn-primary font-semibold py-3.5 px-4 rounded-full text-sm flex items-center justify-center gap-2 active:scale-[0.98] transition cursor-pointer"
            >
              Continue with Google <ArrowUpRight size={16} />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 2. Onboarding Screen
  if (!profile) {
    return (
      <div className="min-h-screen relative flex items-center justify-center p-4 py-10">
        <div className="liquid-ambient" />
        <form
          onSubmit={handleSaveOnboarding}
          className="relative z-10 w-full max-w-md glass-card rounded-[32px] p-6 sm:p-7 space-y-5"
        >
          <div>
            <p className="text-[11px] font-mono text-theme-sub uppercase tracking-wider">
              Setup · {APP_VERSION}
            </p>
            <h2 className="font-display text-2xl font-bold text-theme mt-1">
              Set Up Your Profile
            </h2>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs text-theme-sub">Your Name</label>
            <input
              required
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g. Rachit"
              className="w-full glass-input rounded-2xl px-4 py-3 text-sm text-theme outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs text-theme-sub">Roll Number</label>
            <input
              required
              type="text"
              value={rollNo}
              onChange={(e) => setRollNo(e.target.value)}
              placeholder="e.g. 25104B0018"
              className="w-full glass-input rounded-2xl px-4 py-3 text-sm text-theme outline-none"
            />
          </div>

          <div className="space-y-2">
            <label className="text-xs text-theme-sub">Branch</label>
            <div className="grid grid-cols-5 gap-1.5">
              {BRANCH_LIST.map((b) => (
                <button
                  key={b}
                  type="button"
                  onClick={() => setBranch(b)}
                  className={`py-2.5 rounded-xl text-xs font-mono font-semibold transition-all duration-200 cursor-pointer ${
                    branch === b ? "btn-primary" : "glass-input text-theme-sub"
                  }`}
                >
                  {b}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs text-theme-sub">Semester</label>
            <div className="grid grid-cols-8 gap-1.5">
              {SEM_LIST.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSem(s)}
                  className={`py-2.5 rounded-xl text-xs font-mono font-semibold transition-all duration-200 cursor-pointer ${
                    sem === s ? "btn-primary" : "glass-input text-theme-sub"
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-theme-sub">Target Pointer</span>
              <span className="font-mono text-emerald-500">
                {formatPointer(targetPointer)} SGPI
              </span>
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {POINTER_PRESETS.map((p) => {
                const isSelected = customPointer === "" && Number(targetPointer) === p;
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => {
                      setTargetPointer(String(p));
                      setCustomPointer("");
                    }}
                    className={`py-2.5 rounded-xl text-xs font-mono font-semibold transition-all duration-200 cursor-pointer ${
                      isSelected ? "btn-primary" : "glass-input text-theme-sub"
                    }`}
                  >
                    {p}
                  </button>
                );
              })}
            </div>
            <div className="glass-input rounded-2xl px-4 py-2.5 flex items-center justify-between gap-3">
              <span className="text-[11px] text-theme-sub shrink-0">Custom SGPI</span>
              <input
                type="text"
                inputMode="decimal"
                value={customPointer}
                onChange={(e) => {
                  const val = e.target.value;
                  setCustomPointer(val);
                  if (val.trim() !== "" && !isNaN(Number(val))) {
                    setTargetPointer(val);
                  }
                }}
                placeholder="e.g. 9.25"
                className="w-full text-right bg-transparent text-xs font-mono text-theme placeholder:opacity-40 outline-none"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs text-theme-sub">
              MDM Elective <span className="text-theme-muted">(Optional)</span>
            </label>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setMdm("")}
                className={`px-3.5 py-2 rounded-full text-xs font-semibold transition-all duration-200 cursor-pointer ${
                  mdm === "" ? "btn-primary" : "glass-input text-theme-sub"
                }`}
              >
                No MDM
              </button>
              {MDM_LIST.map((opt) => (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => setMdm(opt.name)}
                  className={`px-3.5 py-2 rounded-full text-xs font-semibold transition-all duration-200 cursor-pointer ${
                    mdm === opt.name ? "btn-primary" : "glass-input text-theme-sub"
                  }`}
                >
                  {opt.name}
                </button>
              ))}
            </div>
          </div>

          <button
            type="submit"
            className="w-full btn-primary font-semibold py-3.5 rounded-full text-sm cursor-pointer active:scale-[0.98] transition"
          >
            Open Dashboard
          </button>
        </form>
      </div>
    );
  }

  const firstName = (profile.name || "Student").trim().split(/\s+/)[0];
  const shortUid = (profile.uid || "00000000").slice(0, 10).toUpperCase();
  const tickerLabel = `${firstName.toUpperCase()}'S CARD`;
  const isViewingArchive = Number(viewingSem) !== Number(profile.currentSem);

  const headerTitle = settingsOpen
    ? "Settings"
    : tab === "home"
    ? "Home"
    : tab === "marks"
    ? "Marks"
    : tab === "attendance"
    ? "Attendance"
    : tab === "stats"
    ? "CGPA & Stats"
    : `Hello, ${firstName}`;

  const headerSubtitle = settingsOpen
    ? "Appearance, preferences & backup"
    : tab === "home"
    ? `Hello again, ${firstName} · Sem ${viewingSem}`
    : tab === "marks"
    ? `Semester ${viewingSem} · ${subjects.length} courses`
    : tab === "attendance"
    ? `Semester ${viewingSem} · Daily check-in & 75% radar`
    : tab === "stats"
    ? "All 8 semesters · CGPA curve & comparison"
    : "Your live academic pass & account";

  const mailtoFallbackHref = `mailto:${DEV_SUPPORT_EMAIL}?subject=${encodeURIComponent(
    `[PEAK ${APP_VERSION}] ${bugCategory}`
  )}&body=${encodeURIComponent(
    `${bugMessage}\n\n---\nStudent: ${profile.name} (${profile.rollNo})\nBranch/Sem: ${profile.branch} Sem ${profile.currentSem}\nVersion: ${APP_VERSION}`
  )}`;

  // 3. Main Liquid Glass App Shell
  return (
    <div ref={appShellRef} className="peak-app-shell min-h-screen text-theme pb-36 relative">
      <div className="liquid-ambient" />

      {/* Progressive Top Blur */}
      <div className="top-progressive-blur" aria-hidden="true">
        <div className="prog-blur-band top-band-1" />
        <div className="prog-blur-band top-band-2" />
        <div className="prog-blur-band top-band-3" />
        <div className="prog-blur-band top-band-4" />
        <div className="prog-blur-band top-band-5" />
        <div className="prog-blur-band top-band-6" />
        <div className="top-blur-tint" />
      </div>

      {/* Reverse Bottom Blur */}
      <div className="bottom-progressive-blur" aria-hidden="true">
        <div className="prog-blur-band bottom-band-1" />
        <div className="prog-blur-band bottom-band-2" />
        <div className="prog-blur-band bottom-band-3" />
        <div className="prog-blur-band bottom-band-4" />
        <div className="prog-blur-band bottom-band-5" />
        <div className="prog-blur-band bottom-band-6" />
        <div className="bottom-blur-tint" />
      </div>

      {/* Two-Stage Collapsing Header (Shrinks -> Glides Up & Fades Out) */}
      <div
        ref={headerBarRef}
        className="collapsing-header-shell sticky top-0 z-30 max-w-md mx-auto px-4"
      >
        <div className="relative h-12 flex items-center justify-between">
          {settingsOpen ? (
            <button
              onClick={closeSettings}
              aria-label="Go back"
              className="relative z-20 w-9 h-9 rounded-full glass-card flex items-center justify-center text-theme active:scale-90 transition cursor-pointer"
            >
              <ChevronLeft size={19} />
            </button>
          ) : (
            <button
              onClick={openSemSwitcher}
              className="collapsing-top-pill relative z-20 glass-card rounded-full px-3.5 py-1.5 text-xs font-medium text-theme tracking-wide inline-flex items-center gap-1.5 cursor-pointer active:scale-[0.97]"
            >
              <span>
                {profile.branch} <span className="text-theme-muted mx-0.5">·</span> Sem{" "}
                {viewingSem}
              </span>
              {isViewingArchive && (
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
              )}
              <ChevronDown size={13} className="text-theme-muted" />
            </button>
          )}

          <h1
            className={`pointer-events-none absolute left-0 top-2 z-10 font-display text-[32px] leading-none font-bold tracking-tight text-theme whitespace-nowrap ${
              settingsOpen ? "collapsing-title-settings" : "collapsing-title-main"
            }`}
          >
            {headerTitle}
          </h1>

          {settingsOpen ? (
            <button
              onClick={() => updatePref("theme", isDark ? "light" : "dark")}
              aria-label="Quick toggle theme"
              className="relative z-20 w-9 h-9 rounded-full glass-card flex items-center justify-center text-theme active:scale-90 transition cursor-pointer"
            >
              {isDark ? <Moon size={16} /> : <Sun size={16} />}
            </button>
          ) : tab === "profile" ? (
            <div className="collapsing-top-right relative z-20 glass-card rounded-full px-2.5 py-1 flex items-center gap-1.5">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
              </span>
              <span className="text-[10px] font-mono text-theme-sub tracking-wider">
                SYNCED
              </span>
            </div>
          ) : (
            <button
              onClick={() => navigateToTab("profile")}
              className="collapsing-top-right relative z-20 w-9 h-9 rounded-full overflow-hidden glass-card flex items-center justify-center text-xs font-bold cursor-pointer active:scale-95 transition"
            >
              {profile.photoURL ? (
                <img
                  src={profile.photoURL}
                  alt=""
                  className="w-full h-full object-cover"
                />
              ) : (
                firstName[0]
              )}
            </button>
          )}
        </div>
      </div>

      {/* Main Content Stage */}
      <main ref={viewRef} className="relative z-10 max-w-md mx-auto px-4 pt-[46px]">
        <div className="screen-stage space-y-5">
          <p className="collapsing-subtitle text-xs text-theme-sub">
            {headerSubtitle}
          </p>

          {/* Subtle Archive Banner when viewing a different semester */}
          {!settingsOpen &&
            isViewingArchive &&
            (tab === "home" || tab === "marks" || tab === "attendance") && (
              <div className="soothe-enter glass-card rounded-2xl px-4 py-2.5 flex items-center justify-between gap-2">
                <span className="text-xs text-theme-sub">
                  Viewing <strong className="text-theme">Sem {viewingSem}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => selectViewingSem(profile.currentSem)}
                  className="text-xs font-semibold text-emerald-500 cursor-pointer"
                >
                  Back to Current (S{profile.currentSem})
                </button>
              </div>
            )}

          {/* =================================================
              SETTINGS SCREEN
              ================================================= */}
          {settingsOpen && (
            <div className="space-y-5 pb-4">
              <div className="soothe-enter space-y-2">
                <p className="text-xs font-medium text-theme-sub px-1">Appearance</p>

                <div className="glass-card rounded-[24px] divide-y divide-[var(--divider)] overflow-hidden">
                  <div className="px-4 py-4 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-full glass-input flex items-center justify-center shrink-0 text-theme">
                        {isDark ? <Moon size={16} /> : <Sun size={16} />}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-theme">Theme</span>
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded-full glass-input text-theme-sub">
                            {isDark ? "Dark Mode" : "Light Mode"}
                          </span>
                        </div>
                        <p className="text-[11px] text-theme-sub mt-0.5">
                          {isDark
                            ? "Current theme: Dark mode is active"
                            : "Current theme: Light mode is active"}
                        </p>
                      </div>
                    </div>

                    <PeakToggle
                      checked={!isDark}
                      onChange={() => updatePref("theme", isDark ? "light" : "dark")}
                      label="Toggle light and dark theme"
                    />
                  </div>

                  <div className="px-4 py-4 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-full glass-input flex items-center justify-center shrink-0 text-theme">
                        <SlidersHorizontal size={16} />
                      </div>
                      <div className="min-w-0">
                        <span className="text-sm font-semibold text-theme block">
                          Reduced Motion
                        </span>
                        <p className="text-[11px] text-theme-sub mt-0.5">
                          {prefs.reducedMotion
                            ? "Minimal animations for battery & speed"
                            : "Full fluid high-FPS motion active"}
                        </p>
                      </div>
                    </div>

                    <PeakToggle
                      checked={prefs.reducedMotion}
                      onChange={() => updatePref("reducedMotion", !prefs.reducedMotion)}
                      label="Toggle reduced motion"
                    />
                  </div>
                </div>
              </div>

              <div className="soothe-enter space-y-2">
                <p className="text-xs font-medium text-theme-sub px-1">App Behaviour</p>

                <div className="glass-card rounded-[24px] divide-y divide-[var(--divider)] overflow-hidden">
                  <div className="px-4 py-4 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-full glass-input flex items-center justify-center shrink-0 text-theme">
                        <Eye size={16} />
                      </div>
                      <div className="min-w-0">
                        <span className="text-sm font-semibold text-theme block">
                          Home 9-Pointer Hints
                        </span>
                        <p className="text-[11px] text-theme-sub mt-0.5">
                          Show needed ESE marks right on Home cards
                        </p>
                      </div>
                    </div>

                    <PeakToggle
                      checked={prefs.showHomeTargets}
                      onChange={() =>
                        updatePref("showHomeTargets", !prefs.showHomeTargets)
                      }
                      label="Toggle 9-pointer hints on Home"
                    />
                  </div>

                  <div className="px-4 py-4 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-full glass-input flex items-center justify-center shrink-0 text-theme">
                        <Smartphone size={16} />
                      </div>
                      <div className="min-w-0">
                        <span className="text-sm font-semibold text-theme block">
                          Touch Haptics
                        </span>
                        <p className="text-[11px] text-theme-sub mt-0.5">
                          Subtle tap vibration on supported phones
                        </p>
                      </div>
                    </div>

                    <PeakToggle
                      checked={prefs.haptics}
                      onChange={() => updatePref("haptics", !prefs.haptics)}
                      label="Toggle touch haptics"
                    />
                  </div>

                  <div className="px-4 py-4 space-y-2.5">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full glass-input flex items-center justify-center shrink-0 text-theme">
                        <Compass size={16} />
                      </div>
                      <div>
                        <span className="text-sm font-semibold text-theme block">
                          Start Screen
                        </span>
                        <p className="text-[11px] text-theme-sub mt-0.5">
                          Tab shown when PEAK opens
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-4 gap-1.5 pt-0.5">
                      {[
                        { id: "home", label: "Home" },
                        { id: "marks", label: "Marks" },
                        { id: "attendance", label: "Attend" },
                        { id: "stats", label: "Stats" },
                      ].map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => updatePref("defaultTab", opt.id)}
                          className={`py-2 rounded-xl text-xs font-semibold cursor-pointer transition-all ${
                            prefs.defaultTab === opt.id
                              ? "btn-primary"
                              : "glass-input text-theme-sub"
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              <div className="soothe-enter space-y-2">
                <p className="text-xs font-medium text-theme-sub px-1">
                  Account, Support & Data
                </p>

                <div className="glass-card rounded-[24px] divide-y divide-[var(--divider)] overflow-hidden">
                  <button
                    onClick={openAccountDetails}
                    className="w-full px-4 py-4 flex items-center justify-between gap-3 glass-card-interactive transition cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-full glass-input flex items-center justify-center shrink-0 text-theme">
                        <UserCog size={16} />
                      </div>
                      <div className="text-left min-w-0">
                        <span className="text-sm font-semibold text-theme block">
                          Account Details
                        </span>
                        <span className="text-[11px] text-theme-sub">
                          Edit profile, semester, MDM or delete account
                        </span>
                      </div>
                    </div>
                    <ChevronRight size={16} className="text-theme-muted shrink-0" />
                  </button>

                  <button
                    onClick={openBugReport}
                    className="w-full px-4 py-4 flex items-center justify-between gap-3 glass-card-interactive transition cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-full glass-input flex items-center justify-center shrink-0 text-theme">
                        <Bug size={16} />
                      </div>
                      <div className="text-left min-w-0">
                        <span className="text-sm font-semibold text-theme block">
                          Report a Bug
                        </span>
                        <span className="text-[11px] text-theme-sub">
                          Found a glitch? Send it straight to the dev
                        </span>
                      </div>
                    </div>
                    <ChevronRight size={16} className="text-theme-muted shrink-0" />
                  </button>

                  <button
                    onClick={handleExportBackup}
                    className="w-full px-4 py-4 flex items-center justify-between gap-3 glass-card-interactive transition cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-full glass-input flex items-center justify-center shrink-0 text-theme">
                        <Download size={16} />
                      </div>
                      <div className="text-left min-w-0">
                        <span className="text-sm font-semibold text-theme block">
                          Export User Data
                        </span>
                        <span className="text-[11px] text-theme-sub">
                          {exportToast || "Download all semesters as JSON"}
                        </span>
                      </div>
                    </div>
                    <ChevronRight size={16} className="text-theme-muted shrink-0" />
                  </button>

                  <button
                    onClick={openChangelog}
                    className="w-full px-4 py-4 flex items-center justify-between gap-3 glass-card-interactive transition cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-full glass-input flex items-center justify-center shrink-0 text-theme">
                        <Sparkles size={16} />
                      </div>
                      <div className="text-left min-w-0">
                        <span className="text-sm font-semibold text-theme block">
                          What's New in {APP_VERSION}
                        </span>
                        <span className="text-[11px] text-theme-sub">
                          View release history & updates
                        </span>
                      </div>
                    </div>
                    <ChevronRight size={16} className="text-theme-muted shrink-0" />
                  </button>

                  <button
                    onClick={resetPrefsToDefault}
                    className="w-full px-4 py-4 flex items-center justify-between gap-3 glass-card-interactive transition cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-full glass-input flex items-center justify-center shrink-0 text-theme-sub">
                        <RotateCcw size={15} />
                      </div>
                      <div className="text-left min-w-0">
                        <span className="text-sm font-semibold text-theme block">
                          Reset Settings to Default
                        </span>
                        <span className="text-[11px] text-theme-sub">
                          {prefsResetToast
                            ? "Default settings restored"
                            : "Dark mode, full motion, haptics & Home start"}
                        </span>
                      </div>
                    </div>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* =================================================
              TAB 1: HOME (SGPI + CGPA Dual Overview)
              ================================================= */}
          {!settingsOpen && tab === "home" && (
            <div className="space-y-4">
              <div
                onClick={() => navigateToTab("stats")}
                className="soothe-enter glass-card glass-card-interactive rounded-[26px] p-5 space-y-3 cursor-pointer active:scale-[0.99]"
              >
                <div className="grid grid-cols-2 divide-x divide-[var(--divider)]">
                  <div className="pr-4">
                    <p className="text-[11px] text-theme-sub">Sem {viewingSem} SGPI</p>
                    <div className="flex items-baseline gap-0.5 mt-1">
                      <span className="font-display text-4xl font-bold tabular-nums tracking-tight text-theme">
                        {sgpiStr ? sgpiStr.split(".")[0] : "--"}
                      </span>
                      {sgpiStr && (
                        <span className="font-display text-xl font-bold text-theme-sub">
                          .{sgpiStr.split(".")[1]}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="pl-4">
                    <p className="text-[11px] text-theme-sub">Overall CGPA</p>
                    <div className="flex items-baseline gap-0.5 mt-1">
                      <span className="font-display text-4xl font-bold tabular-nums tracking-tight text-theme">
                        {cgpaStats.cgpaStr ? cgpaStats.cgpaStr.split(".")[0] : "--"}
                      </span>
                      {cgpaStats.cgpaStr && (
                        <span className="font-display text-xl font-bold text-theme-sub">
                          .{cgpaStats.cgpaStr.split(".")[1]}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="pt-2.5 border-t border-theme flex items-center justify-between text-xs">
                  <span className="text-theme-sub">
                    View CGPA Curve & Sem Comparison
                  </span>
                  <span className="font-mono text-emerald-500 inline-flex items-center gap-1">
                    Goal {formatPointer(profile.targetPointer)}
                    <ChevronRight size={14} className="text-theme-muted" />
                  </span>
                </div>
              </div>

              <div className="soothe-enter space-y-2.5 pt-1">
                <div className="flex items-center justify-between px-1">
                  <h2 className="font-display text-base font-semibold text-theme">
                    Sem {viewingSem} Courses
                  </h2>
                  <button
                    onClick={() => navigateToTab("marks")}
                    className="text-xs text-theme-sub hover:text-theme flex items-center gap-0.5 cursor-pointer transition"
                  >
                    See all <ChevronRight size={14} />
                  </button>
                </div>

                {subjects.length === 0 ? (
                  <div className="glass-card rounded-[24px] p-6 text-center space-y-3">
                    <p className="text-sm font-semibold text-theme">
                      Semester {viewingSem} is clean & empty
                    </p>
                    <p className="text-xs text-theme-sub leading-relaxed">
                      Add your Sem {viewingSem} courses to track full marks, or log a
                      quick SGPA in the Stats tab.
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={openAddSubject}
                        className="px-4 py-2.5 rounded-full btn-primary text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Plus size={14} /> Add Subject
                      </button>
                      {Number(viewingSem) === 4 && (
                        <button
                          type="button"
                          onClick={handleLoadSem4Template}
                          className="px-4 py-2.5 rounded-full glass-input text-xs font-semibold text-theme cursor-pointer"
                        >
                          Load Sem 4 Template
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {subjects.map((sub) => {
                      const st = calcSubjectStats(sub);
                      const hasInt =
                        sub.isaDirect !== "" || sub.mse1 !== "" || sub.mse2 !== "";

                      return (
                        <button
                          key={sub.code}
                          onClick={() => openSubjectSheet(sub.code)}
                          className="w-full text-left glass-card glass-card-interactive active:scale-[0.985] rounded-2xl px-4 py-3.5 flex items-center justify-between gap-3 cursor-pointer"
                        >
                          <div className="min-w-0">
                            <p className="text-[11px] font-mono text-theme-sub">
                              {sub.code} · {sub.credits} Cr
                            </p>
                            <p className="text-sm font-semibold text-theme truncate mt-0.5">
                              {sub.name}
                            </p>
                          </div>

                          <div className="text-right shrink-0">
                            {st.grade !== "-" ? (
                              <span
                                className={`text-xs font-mono font-semibold px-2.5 py-1 rounded-full ${
                                  st.grade === "O"
                                    ? "bg-emerald-500/15 text-emerald-500 border border-emerald-500/20"
                                    : st.grade === "A"
                                    ? "bg-sky-500/15 text-sky-500 border border-sky-500/20"
                                    : "glass-input text-theme-sub"
                                }`}
                              >
                                {st.grade} · {st.pct}%
                              </span>
                            ) : prefs.showHomeTargets &&
                              hasInt &&
                              st.needForA !== null ? (
                              <span className="text-[11px] font-mono text-theme-sub">
                                Need {st.needForA}/{sub.eseMax}
                              </span>
                            ) : (
                              <ChevronRight size={16} className="text-theme-muted" />
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* =================================================
              TAB 2: MARKS (With + Add Subject for Any Semester)
              ================================================= */}
          {!settingsOpen && tab === "marks" && (
            <div className="space-y-4">
              <div className="soothe-enter flex items-center gap-2">
                <div className="flex-1 glass-card rounded-full px-4 py-2.5 flex items-center gap-2.5">
                  <Search size={16} className="text-theme-sub shrink-0" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search subjects or code..."
                    className="w-full bg-transparent text-xs text-theme placeholder:text-theme-muted outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={openAddSubject}
                  aria-label="Add subject"
                  className="h-10 px-3.5 rounded-full btn-primary text-xs font-semibold inline-flex items-center gap-1 shrink-0 active:scale-95 transition cursor-pointer"
                >
                  <Plus size={15} /> Add
                </button>
              </div>

              <div className="soothe-enter flex gap-1.5 overflow-x-auto">
                {["All", "Theory", "Labs", "Projects"].map((f) => (
                  <button
                    key={f}
                    onClick={() => {
                      vibrateTap();
                      setFilter(f);
                    }}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition-all duration-300 shrink-0 ${
                      filter === f
                        ? "btn-primary"
                        : "glass-card text-theme-sub hover:text-theme"
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>

              {filteredSubjects.length === 0 ? (
                <div className="soothe-enter glass-card rounded-[24px] p-7 text-center space-y-3">
                  <p className="text-sm font-semibold text-theme">
                    {subjects.length === 0
                      ? `No courses in Semester ${viewingSem} yet`
                      : "No matching subjects"}
                  </p>
                  <p className="text-xs text-theme-sub">
                    {subjects.length === 0
                      ? "Tap Add to set up subjects and track full ISA, MSE, and ESE marks."
                      : "Try clearing your search or filter."}
                  </p>
                  {subjects.length === 0 && (
                    <div className="flex flex-wrap justify-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={openAddSubject}
                        className="px-4 py-2.5 rounded-full btn-primary text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Plus size={14} /> Add Subject
                      </button>
                      {Number(viewingSem) === 4 && (
                        <button
                          type="button"
                          onClick={handleLoadSem4Template}
                          className="px-4 py-2.5 rounded-full glass-input text-xs font-semibold text-theme cursor-pointer"
                        >
                          Load Sem 4 Template
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <div className="soothe-enter space-y-2">
                  {filteredSubjects.map((sub) => {
                    const st = calcSubjectStats(sub);
                    const hasInt =
                      sub.isaDirect !== "" || sub.mse1 !== "" || sub.mse2 !== "";

                    return (
                      <button
                        key={sub.code}
                        onClick={() => openSubjectSheet(sub.code)}
                        className="w-full text-left glass-card glass-card-interactive active:scale-[0.985] rounded-2xl p-4 flex items-center justify-between gap-3 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <p className="text-[11px] font-mono text-theme-sub">
                            {sub.code} · {sub.credits} Cr · {sub.mode}
                          </p>
                          <p className="text-sm font-semibold text-theme truncate mt-0.5">
                            {sub.name}
                          </p>
                          <p className="text-[11px] font-mono text-theme-sub mt-1">
                            {hasInt
                              ? `Int: ${st.internalTotal}/${sub.isaMax + sub.mseMax}${
                                  st.needForA !== null
                                    ? ` · 9-Pt ESE: ${st.needForA}/${sub.eseMax}`
                                    : ""
                                }`
                              : "Tap to add marks"}
                          </p>
                        </div>

                        <div className="shrink-0">
                          <span
                            className={`text-xs font-mono font-semibold px-3 py-1.5 rounded-full ${
                              st.grade === "O"
                                ? "bg-emerald-500/15 text-emerald-500"
                                : st.grade === "A"
                                ? "bg-sky-500/15 text-sky-500"
                                : st.grade === "-"
                                ? "glass-input text-theme-sub"
                                : "bg-amber-500/15 text-amber-500"
                            }`}
                          >
                            {st.grade === "-" ? "Edit" : `${st.grade} · ${st.pct}%`}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* =================================================
              TAB 3: ATTENDANCE (Semester-Scoped)
              ================================================= */}
          {!settingsOpen && tab === "attendance" && (
            <div className="soothe-enter">
              <AttendanceTab
                subjects={subjects}
                timetable={activeSemBucket.timetable}
                attendanceLogs={activeSemBucket.attendanceLogs}
                viewingSem={viewingSem}
                onSaveSemPatch={(patch) => saveSemPatch(viewingSem, patch)}
                onOpenAddSubject={openAddSubject}
              />
            </div>
          )}

          {/* =================================================
              TAB 4: STATS & CGPA (8-Sem Graph + Comparison)
              ================================================= */}
          {!settingsOpen && tab === "stats" && (
            <StatsTab
              semSummaries={semSummaries}
              cgpaStats={cgpaStats}
              targetPointer={profile.targetPointer}
              currentSem={profile.currentSem}
              viewingSem={viewingSem}
              onOpenSemester={(semNum) => selectViewingSem(semNum, true)}
              onSaveQuickSgpi={(semNum, patch) => saveSemPatch(semNum, patch)}
            />
          )}

          {/* =================================================
              TAB 5: PROFILE
              ================================================= */}
          {!settingsOpen && tab === "profile" && (
            <div className="space-y-4">
              {/* 3D 180-Degree Flip Card */}
              <div
                onClick={() => {
                  vibrateTap();
                  setIdFlipped((f) => !f);
                }}
                className="soothe-enter flip-scene cursor-pointer select-none"
              >
                <div className={`flip-card ${idFlipped ? "is-flipped" : ""}`}>
                  {/* FRONT FACE */}
                  <div className="flip-face id-card-live relative rounded-[26px] overflow-hidden flex min-h-[196px]">
                    <div className="card-orb-1 pointer-events-none absolute -top-12 -left-10 w-36 h-36 rounded-full bg-white/[0.06] blur-2xl" />
                    <div className="card-orb-2 pointer-events-none absolute -bottom-14 right-10 w-36 h-36 rounded-full bg-sky-400/[0.08] blur-2xl" />
                    <div className="card-sheen" />

                    <div className="relative z-10 flex-1 p-5 flex flex-col justify-between min-w-0">
                      <div className="flex items-center justify-between gap-2 text-[10px] font-mono text-theme-sub">
                        <span className="flex items-center gap-2 truncate">
                          <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.8)]" />
                          USR#{shortUid}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openAccountDetails();
                          }}
                          className="p-1.5 -mr-1 rounded-full text-theme-sub hover:text-theme glass-card-interactive transition cursor-pointer"
                          title="Account Details"
                        >
                          <Pencil size={12} />
                        </button>
                      </div>

                      <div className="flex items-center gap-4 my-3">
                        <div className="relative shrink-0">
                          <div className="w-16 h-16 rounded-full glass-input overflow-hidden flex items-center justify-center text-xl font-bold">
                            {profile.photoURL ? (
                              <img
                                src={profile.photoURL}
                                alt=""
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              firstName[0]
                            )}
                          </div>
                          <span
                            className="absolute bottom-0.5 right-0.5 w-3.5 h-3.5 rounded-full flex items-center justify-center"
                            style={{ backgroundColor: "var(--bg-app)" }}
                          >
                            <span className="w-2 h-2 rounded-full bg-emerald-500" />
                          </span>
                        </div>

                        <div className="min-w-0">
                          <p className="text-[10px] font-mono uppercase tracking-[0.18em] text-theme-sub">
                            STUDENT PASS
                          </p>
                          <h2 className="font-display text-xl font-bold text-theme truncate mt-0.5">
                            {profile.name}
                          </h2>
                          <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                            <span className="text-[10px] font-mono px-2 py-0.5 rounded-full glass-input text-theme">
                              {profile.rollNo}
                            </span>
                            <span className="text-[10px] font-mono px-2 py-0.5 rounded-full glass-input text-theme-sub">
                              {profile.branch} · S{profile.currentSem}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-[10px] font-mono text-theme-muted">
                        <span>
                          {cgpaStats.cgpaStr
                            ? `CGPA ${cgpaStats.cgpaStr}`
                            : `TARGET ${formatPointer(profile.targetPointer)}`}
                        </span>
                        <span className="text-theme-sub">Tap to flip ↻</span>
                      </div>
                    </div>

                    {/* Right Vertical Live Broadcast Strip */}
                    <div
                      className="relative z-10 w-9 shrink-0 border-l border-dashed border-theme overflow-hidden"
                      style={{ background: "var(--id-strip-bg)" }}
                    >
                      <div className="absolute inset-0 flex justify-center overflow-hidden">
                        <div className="vertical-ticker-track">
                          {[0, 1].map((dup) => (
                            <div key={dup} className="flex flex-col items-center">
                              {[0, 1, 2, 3].map((idx) => (
                                <span
                                  key={`${dup}-${idx}`}
                                  className="vertical-card-text text-[10px] font-mono tracking-[0.2em] text-theme-sub whitespace-nowrap py-3"
                                >
                                  {tickerLabel} <span className="opacity-40">•</span>
                                </span>
                              ))}
                            </div>
                          ))}
                        </div>
                      </div>
                      <div
                        className="pointer-events-none absolute top-0 inset-x-0 h-5"
                        style={{
                          background:
                            "linear-gradient(to bottom, var(--id-strip-fade), transparent)",
                        }}
                      />
                      <div
                        className="pointer-events-none absolute bottom-0 inset-x-0 h-5"
                        style={{
                          background:
                            "linear-gradient(to top, var(--id-strip-fade), transparent)",
                        }}
                      />
                    </div>
                  </div>

                  {/* BACK FACE */}
                  <div className="flip-face flip-back absolute inset-0 id-card-live rounded-[26px] overflow-hidden flex">
                    <div className="card-orb-2 pointer-events-none absolute -top-10 -right-10 w-36 h-36 rounded-full bg-emerald-400/[0.08] blur-2xl" />

                    <div className="relative z-10 flex-1 p-5 flex flex-col justify-between items-center text-center">
                      <div className="w-full flex items-center justify-between text-[10px] font-mono text-theme-sub">
                        <span>PEAK PASS</span>
                        <span className="flex items-center gap-1.5 text-emerald-500">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                          VERIFIED
                        </span>
                      </div>

                      <div
                        className="relative px-4 py-3.5 rounded-2xl border border-theme w-full flex flex-col items-center overflow-hidden"
                        style={{ background: "var(--barcode-box-bg)" }}
                      >
                        <div className="barcode-scan-line top-2.5" />

                        <div className="flex items-center gap-[3px] h-11">
                          {[3, 1, 2, 4, 1, 2, 3, 1, 4, 2, 1, 3, 2, 1, 4, 2, 3, 1, 2].map(
                            (w, idx) => (
                              <span
                                key={idx}
                                className="h-full rounded-[1px]"
                                style={{
                                  width: `${w}px`,
                                  backgroundColor: "var(--barcode-bar)",
                                }}
                              />
                            )
                          )}
                        </div>
                        <span className="text-[10px] font-mono tracking-[0.22em] text-theme-sub mt-2">
                          {profile.rollNo || "VIT-PEAK"}
                        </span>
                      </div>

                      <div className="w-full flex items-center justify-between text-[10px] font-mono text-theme-sub">
                        <span>TARGET {formatPointer(profile.targetPointer)}</span>
                        <span>{profile.mdm || "NO MDM"}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Settings & Account Section */}
              <div className="soothe-enter space-y-2 pt-1">
                <p className="text-xs text-theme-sub px-1">Settings & Account</p>

                <button
                  onClick={openSettings}
                  className="w-full glass-card glass-card-interactive active:scale-[0.99] rounded-2xl px-4 py-4 flex items-center justify-between cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <Settings size={18} className="text-theme" />
                    <div className="text-left">
                      <span className="text-sm font-semibold text-theme block">
                        Open Settings
                      </span>
                      <span className="text-[11px] text-theme-sub">
                        {isDark ? "Dark mode" : "Light mode"} · Preferences & backup
                      </span>
                    </div>
                  </div>
                  <ChevronRight size={16} className="text-theme-muted" />
                </button>

                <button
                  onClick={openAccountDetails}
                  className="w-full glass-card glass-card-interactive active:scale-[0.99] rounded-2xl px-4 py-4 flex items-center justify-between cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <UserCog size={18} className="text-theme" />
                    <div className="text-left">
                      <span className="text-sm font-semibold text-theme block">
                        Account Details
                      </span>
                      <span className="text-[11px] text-theme-sub">
                        Edit info, branch, MDM or delete account
                      </span>
                    </div>
                  </div>
                  <ChevronRight size={16} className="text-theme-muted" />
                </button>

                <button
                  onClick={openBugReport}
                  className="w-full glass-card glass-card-interactive active:scale-[0.99] rounded-2xl px-4 py-4 flex items-center justify-between cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <Bug size={18} className="text-theme" />
                    <div className="text-left">
                      <span className="text-sm font-semibold text-theme block">
                        Report a Bug
                      </span>
                      <span className="text-[11px] text-theme-sub">
                        Spotted a glitch? Send it straight to the dev
                      </span>
                    </div>
                  </div>
                  <ChevronRight size={16} className="text-theme-muted" />
                </button>

                <div className="w-full glass-card rounded-2xl px-4 py-4 flex items-center justify-between opacity-65">
                  <div className="flex items-center gap-3">
                    <Shield size={18} className="text-theme-sub" />
                    <span className="text-sm font-semibold text-theme">
                      Admin Console
                    </span>
                  </div>
                  <span className="text-[10px] font-mono px-2.5 py-0.5 rounded-full glass-input text-theme-sub">
                    NEXT
                  </span>
                </div>

                <button
                  onClick={openSignOutConfirm}
                  className="w-full glass-card hover:bg-rose-500/15 active:scale-[0.99] rounded-2xl px-4 py-4 flex items-center justify-between cursor-pointer text-rose-500"
                >
                  <div className="flex items-center gap-3">
                    <LogOut size={18} />
                    <span className="text-sm font-semibold">Sign Out</span>
                  </div>
                  <ChevronRight size={16} className="opacity-60" />
                </button>
              </div>

              {/* About the Creator */}
              <div className="soothe-enter space-y-2 pt-1">
                <p className="text-xs text-theme-sub px-1">About the Creator</p>

                <div className="relative overflow-hidden glass-card rounded-[26px] p-5 space-y-4">
                  <div className="creator-silk-wave" aria-hidden="true" />
                  <div className="creator-aurora-blob creator-blob-a" aria-hidden="true" />
                  <div className="creator-aurora-blob creator-blob-b" aria-hidden="true" />
                  <div className="creator-aurora-blob creator-blob-c" aria-hidden="true" />

                  <div className="relative z-10 space-y-1.5">
                    <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-theme-sub">
                      BUILT BY
                    </p>
                    <h3 className="font-display text-xl font-bold text-theme tracking-tight">
                      NotRachittt
                    </h3>
                    <p className="text-xs text-theme-sub leading-relaxed">
                      Just a chill open-source side quest built so my fellow homies stop
                      stressing over pointers and that 75% attendance cliff. Free forever,
                      zero corporate energy.
                    </p>
                  </div>

                  <div className="relative z-10 grid grid-cols-2 gap-2.5">
                    <a
                      href={CREATOR_GITHUB_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="glass-input backdrop-blur-md hover:opacity-90 active:scale-[0.98] rounded-2xl px-3.5 py-3 flex items-center justify-between gap-2 transition-all duration-200 text-theme"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <GithubIcon />
                        <div className="min-w-0">
                          <span className="text-xs font-semibold block truncate">
                            GitHub Repo
                          </span>
                          <span className="text-[10px] font-mono text-theme-sub block truncate">
                            Peep the code
                          </span>
                        </div>
                      </div>
                      <ArrowUpRight size={14} className="text-theme-muted shrink-0" />
                    </a>

                    <a
                      href={CREATOR_INSTAGRAM_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="glass-input backdrop-blur-md hover:opacity-90 active:scale-[0.98] rounded-2xl px-3.5 py-3 flex items-center justify-between gap-2 transition-all duration-200 text-theme"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <InstagramIcon />
                        <div className="min-w-0">
                          <span className="text-xs font-semibold block truncate">
                            Hit me up
                          </span>
                          <span className="text-[10px] font-mono text-theme-sub block truncate">
                            @not.rachittt
                          </span>
                        </div>
                      </div>
                      <ArrowUpRight size={14} className="text-theme-muted shrink-0" />
                    </a>
                  </div>
                </div>

                {/* Clean Version Badge */}
                <div className="pt-3 text-center">
                  <button
                    type="button"
                    onClick={openChangelog}
                    className="inline-block text-[11px] font-mono text-theme-muted hover:text-theme px-3.5 py-1 rounded-full glass-input cursor-pointer transition"
                  >
                    PEAK {APP_VERSION}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* 5-Icon Floating Frosted Liquid Glass Capsule Bottom Nav */}
      <div className="fixed bottom-5 inset-x-0 z-30 px-4 pointer-events-none">
        <nav className="max-w-[356px] mx-auto pointer-events-auto glass-capsule backdrop-blur-xl rounded-full p-1.5">
          <div className="relative grid grid-cols-5 items-center">
            <div
              ref={navPillRef}
              className="pointer-events-none absolute top-0 bottom-0 left-0 w-1/5 rounded-full glass-active-pill"
              style={{ willChange: "transform" }}
            />

            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => navigateToTab(item.id)}
                  aria-label={item.label}
                  className={`relative z-10 h-12 rounded-full flex items-center justify-center transition-colors duration-300 cursor-pointer ${
                    active ? "text-theme" : "text-theme-muted hover:text-theme-sub"
                  }`}
                >
                  <Icon
                    size={19}
                    strokeWidth={active ? 2.3 : 1.85}
                    className={`transition-transform duration-300 ${
                      active ? "scale-105" : "scale-100"
                    }`}
                  />
                </button>
              );
            })}
          </div>
        </nav>
      </div>

      {/* Semester Switcher Bottom Sheet (1-Tap Switch Between Sem 1–8) */}
      {semSwitcherOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center">
          <div
            ref={semBackdropRef}
            onClick={closeSemSwitcher}
            className="fixed inset-0 backdrop-blur-md"
            style={{ background: "var(--backdrop-scrim)" }}
          />
          <div
            ref={semSheetRef}
            className="glass-sheet relative z-10 w-full max-w-md rounded-t-[32px] p-6 pb-8 space-y-5"
          >
            <div className="flex justify-center">
              <div className="w-11 h-1 rounded-full bg-current opacity-20" />
            </div>

            <div className="text-center">
              <h3 className="font-display text-xl font-bold text-theme">
                Switch Semester
              </h3>
              <p className="text-xs text-theme-sub mt-0.5">
                Every semester keeps its own marks, timetable & attendance
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {semSummaries.map((s) => {
                const isViewing = s.sem === viewingSem;
                const isCurrent = s.sem === profile.currentSem;
                return (
                  <button
                    key={s.sem}
                    type="button"
                    onClick={() => selectViewingSem(s.sem)}
                    className={`rounded-2xl px-3.5 py-3 text-left transition-all cursor-pointer active:scale-[0.98] ${
                      isViewing ? "btn-primary" : "glass-input text-theme"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-display text-sm font-bold">
                        Sem {s.sem}
                      </span>
                      <span
                        className={`font-mono text-xs font-bold ${
                          isViewing ? "opacity-90" : "text-theme-sub"
                        }`}
                      >
                        {s.effectiveSgpi !== null ? s.effectiveSgpi.toFixed(2) : "--"}
                      </span>
                    </div>
                    <p
                      className={`text-[10px] font-mono mt-1 ${
                        isViewing ? "opacity-75" : "text-theme-muted"
                      }`}
                    >
                      {isCurrent
                        ? "Current Sem"
                        : s.subjectCount > 0
                        ? `${s.subjectCount} courses`
                        : s.source === "quick"
                        ? "Quick SGPA"
                        : "Empty"}
                    </p>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={closeSemSwitcher}
              className="w-full py-3.5 rounded-full glass-input text-theme text-sm font-semibold cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* + Add Subject Sheet (For Any Semester) */}
      {addSubOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center">
          <div
            ref={addSubBackdropRef}
            onClick={closeAddSubject}
            className="fixed inset-0 backdrop-blur-md"
            style={{ background: "var(--backdrop-scrim)" }}
          />
          <div
            ref={addSubSheetRef}
            className="glass-sheet relative z-10 w-full max-w-md max-h-[88vh] overflow-y-auto rounded-t-[32px] p-6 pb-8 space-y-5"
          >
            <div className="flex justify-center">
              <div className="w-11 h-1 rounded-full bg-current opacity-20" />
            </div>

            <div className="text-center">
              <h3 className="font-display text-xl font-bold text-theme">
                Add Course to Sem {viewingSem}
              </h3>
              <p className="text-xs text-theme-sub mt-0.5">
                Pick a marking preset or set custom max marks
              </p>
            </div>

            <form onSubmit={handleCreateSubject} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs text-theme-sub">Course Name</label>
                <input
                  required
                  type="text"
                  value={newSubName}
                  onChange={(e) => setNewSubName(e.target.value)}
                  placeholder="e.g. Digital Signal Processing"
                  className="w-full glass-input rounded-2xl px-4 py-3 text-sm text-theme outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs text-theme-sub">
                  Course Code <span className="text-theme-muted">(Optional)</span>
                </label>
                <input
                  type="text"
                  value={newSubCode}
                  onChange={(e) => setNewSubCode(e.target.value)}
                  placeholder={`e.g. S${viewingSem}C0${subjects.length + 1}`}
                  className="w-full glass-input rounded-2xl px-4 py-3 text-sm font-mono text-theme outline-none"
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs text-theme-sub">Marking Pattern</label>
                <div className="flex flex-wrap gap-1.5">
                  {SUBJECT_PATTERNS.map((pat) => (
                    <button
                      key={pat.id}
                      type="button"
                      onClick={() => pickPattern(pat)}
                      className={`px-3 py-2 rounded-full text-xs font-semibold cursor-pointer transition-all ${
                        newSubPattern === pat.id
                          ? "btn-primary"
                          : "glass-input text-theme-sub"
                      }`}
                    >
                      {pat.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-4 gap-2">
                <label className="glass-input rounded-xl px-2.5 py-2 block">
                  <span className="text-[10px] font-mono text-theme-sub block">Credits</span>
                  <input
                    type="number"
                    min="1"
                    max="10"
                    value={newSubCredits}
                    onChange={(e) => setNewSubCredits(e.target.value)}
                    className="w-full bg-transparent text-sm font-mono font-bold text-theme outline-none mt-0.5"
                  />
                </label>
                <label className="glass-input rounded-xl px-2.5 py-2 block">
                  <span className="text-[10px] font-mono text-theme-sub block">ISA Max</span>
                  <input
                    type="number"
                    min="0"
                    value={newSubIsaMax}
                    onChange={(e) => setNewSubIsaMax(e.target.value)}
                    className="w-full bg-transparent text-sm font-mono font-bold text-theme outline-none mt-0.5"
                  />
                </label>
                <label className="glass-input rounded-xl px-2.5 py-2 block">
                  <span className="text-[10px] font-mono text-theme-sub block">MSE Max</span>
                  <input
                    type="number"
                    min="0"
                    value={newSubMseMax}
                    onChange={(e) => setNewSubMseMax(e.target.value)}
                    className="w-full bg-transparent text-sm font-mono font-bold text-theme outline-none mt-0.5"
                  />
                </label>
                <label className="glass-input rounded-xl px-2.5 py-2 block">
                  <span className="text-[10px] font-mono text-theme-sub block">ESE Max</span>
                  <input
                    type="number"
                    min="0"
                    value={newSubEseMax}
                    onChange={(e) => setNewSubEseMax(e.target.value)}
                    className="w-full bg-transparent text-sm font-mono font-bold text-theme outline-none mt-0.5"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={closeAddSubject}
                  className="py-3.5 rounded-full glass-input text-theme-sub text-sm font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="py-3.5 rounded-full btn-primary text-sm font-semibold cursor-pointer active:scale-[0.98] transition"
                >
                  Add Course
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Report a Bug Sheet */}
      {bugOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center">
          <div
            ref={bugBackdropRef}
            onClick={closeBugReport}
            className="fixed inset-0 backdrop-blur-md"
            style={{ background: "var(--backdrop-scrim)" }}
          />

          <div
            ref={bugSheetRef}
            className="glass-sheet relative z-10 w-full max-w-md max-h-[88vh] overflow-y-auto rounded-t-[32px] p-6 pb-8 space-y-5"
          >
            <div className="flex justify-center">
              <div className="w-11 h-1 rounded-full bg-current opacity-20" />
            </div>

            {bugSent ? (
              <div className="py-5 text-center space-y-3">
                <div className="w-14 h-14 rounded-full bg-emerald-500/15 border border-emerald-500/25 text-emerald-500 flex items-center justify-center mx-auto">
                  <CheckCircle2 size={26} />
                </div>
                <h3 className="font-display text-xl font-bold text-theme pt-1">
                  Report sent — thank you!
                </h3>
                <p className="text-xs text-theme-sub leading-relaxed max-w-xs mx-auto">
                  Got it loud and clear. Don't stress about it anymore — it's our
                  problem now and we'll get it fixed soon.
                </p>
                <div className="pt-3">
                  <button
                    type="button"
                    onClick={closeBugReport}
                    className="w-full py-3.5 rounded-full btn-primary text-sm font-semibold cursor-pointer active:scale-[0.98] transition"
                  >
                    Done
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="text-center">
                  <h3 className="font-display text-xl font-bold text-theme">
                    Report a Bug
                  </h3>
                  <p className="text-xs text-theme-sub mt-1">
                    Something acting weird? Drop it here and it goes straight to the dev.
                  </p>
                </div>

                <form onSubmit={handleSubmitBugReport} className="space-y-4">
                  <div className="flex flex-wrap gap-1.5">
                    {BUG_CATEGORIES.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => {
                          vibrateTap();
                          setBugCategory(cat);
                        }}
                        className={`px-3.5 py-2 rounded-full text-xs font-semibold cursor-pointer transition-all ${
                          bugCategory === cat
                            ? "btn-primary"
                            : "glass-input text-theme-sub"
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>

                  <textarea
                    required
                    rows={4}
                    value={bugMessage}
                    onChange={(e) => setBugMessage(e.target.value)}
                    placeholder="Describe what went wrong..."
                    className="w-full glass-input rounded-2xl px-4 py-3 text-sm text-theme placeholder:text-theme-muted outline-none resize-none"
                  />

                  {bugError && (
                    <div className="p-3 rounded-2xl bg-rose-500/10 border border-rose-500/20 space-y-2">
                      <p className="text-[11px] text-rose-400">{bugError}</p>
                      <a
                        href={mailtoFallbackHref}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-theme underline"
                      >
                        Open in Mail app <ArrowUpRight size={13} />
                      </a>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={closeBugReport}
                      className="py-3.5 rounded-full glass-input text-theme-sub text-sm font-semibold cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={bugSending || !bugMessage.trim()}
                      className="py-3.5 rounded-full btn-primary disabled:opacity-45 text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition"
                    >
                      <Send size={14} />
                      <span>{bugSending ? "Sending..." : "Send Report"}</span>
                    </button>
                  </div>
                </form>
              </>
            )}
          </div>
        </div>
      )}

      {/* Sign Out Confirmation Bottom Sheet */}
      {signOutOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center">
          <div
            ref={signOutBackdropRef}
            onClick={closeSignOutConfirm}
            className="fixed inset-0 backdrop-blur-md"
            style={{ background: "var(--backdrop-scrim)" }}
          />

          <div
            ref={signOutSheetRef}
            className="glass-sheet relative z-10 w-full max-w-md rounded-t-[32px] p-6 pb-8 space-y-5"
          >
            <div className="flex justify-center">
              <div className="w-11 h-1 rounded-full bg-current opacity-20" />
            </div>

            <div className="text-center space-y-2">
              <div className="w-12 h-12 rounded-full bg-rose-500/12 border border-rose-500/20 text-rose-500 flex items-center justify-center mx-auto">
                <LogOut size={20} />
              </div>
              <h3 className="font-display text-xl font-bold text-theme pt-1">
                Sign out of PEAK?
              </h3>
              <p className="text-xs text-theme-sub leading-relaxed max-w-xs mx-auto">
                Your marks, attendance, and timetable stay safely synced to your Google
                account. You can hop back in anytime.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={closeSignOutConfirm}
                className="py-3.5 rounded-full glass-input text-theme text-sm font-semibold cursor-pointer active:scale-[0.98] transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmSignOut}
                className="py-3.5 rounded-full bg-rose-500 text-white text-sm font-semibold cursor-pointer active:scale-[0.98] transition shadow-[0_8px_22px_rgba(244,63,94,0.28)]"
              >
                Yes, Sign Out
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Account Details & Permanent Delete Sheet */}
      {accountOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center">
          <div
            ref={accountBackdropRef}
            onClick={closeAccountSheet}
            className="fixed inset-0 backdrop-blur-md"
            style={{ background: "var(--backdrop-scrim)" }}
          />

          <div
            ref={accountSheetRef}
            className="glass-sheet relative z-10 w-full max-w-md max-h-[88vh] overflow-y-auto rounded-t-[32px] p-6 pb-8 space-y-6"
          >
            <div className="flex justify-center">
              <div className="w-11 h-1 rounded-full bg-current opacity-20" />
            </div>

            <div className="text-center">
              <h3 className="font-display text-xl font-bold text-theme">
                Account Details
              </h3>
              <p className="text-[11px] font-mono text-theme-sub mt-0.5">
                {profile.email}
              </p>
            </div>

            <form onSubmit={handleUpdateProfile} className="space-y-5">
              <div className="space-y-1.5">
                <label className="text-xs text-theme-sub">Name</label>
                <input
                  required
                  type="text"
                  value={editForm.name}
                  onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                  className="w-full glass-input rounded-2xl px-4 py-3 text-sm text-theme outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs text-theme-sub">Roll Number</label>
                <input
                  required
                  type="text"
                  value={editForm.rollNo}
                  onChange={(e) => setEditForm({ ...editForm, rollNo: e.target.value })}
                  className="w-full glass-input rounded-2xl px-4 py-3 text-sm text-theme outline-none"
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs text-theme-sub">Branch</label>
                <div className="grid grid-cols-5 gap-1.5">
                  {BRANCH_LIST.map((b) => (
                    <button
                      key={b}
                      type="button"
                      onClick={() => setEditForm({ ...editForm, branch: b })}
                      className={`py-2.5 rounded-xl text-xs font-mono font-semibold cursor-pointer transition-all ${
                        editForm.branch === b
                          ? "btn-primary"
                          : "glass-input text-theme-sub"
                      }`}
                    >
                      {b}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs text-theme-sub">Current Semester</label>
                <div className="grid grid-cols-8 gap-1.5">
                  {SEM_LIST.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setEditForm({ ...editForm, currentSem: s })}
                      className={`py-2.5 rounded-xl text-xs font-mono font-semibold cursor-pointer transition-all ${
                        editForm.currentSem === s
                          ? "btn-primary"
                          : "glass-input text-theme-sub"
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
                <p className="text-[11px] text-theme-muted">
                  Switching to a new semester keeps all previous semesters saved.
                </p>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-theme-sub">Target Pointer</span>
                  <span className="font-mono text-emerald-500">
                    {formatPointer(editForm.targetPointer)} SGPI
                  </span>
                </div>

                <div className="grid grid-cols-5 gap-1.5">
                  {POINTER_PRESETS.map((p) => {
                    const isSelected =
                      editCustomPointer === "" && Number(editForm.targetPointer) === p;
                    return (
                      <button
                        key={p}
                        type="button"
                        onClick={() => {
                          setEditForm({ ...editForm, targetPointer: String(p) });
                          setEditCustomPointer("");
                        }}
                        className={`py-2.5 rounded-xl text-xs font-mono font-semibold cursor-pointer transition-all ${
                          isSelected ? "btn-primary" : "glass-input text-theme-sub"
                        }`}
                      >
                        {p}
                      </button>
                    );
                  })}
                </div>

                <div className="glass-input rounded-2xl px-4 py-2.5 flex items-center justify-between gap-3">
                  <span className="text-[11px] text-theme-sub shrink-0">
                    Custom SGPI
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={editCustomPointer}
                    onChange={(e) => {
                      const val = e.target.value;
                      setEditCustomPointer(val);
                      if (val.trim() !== "" && !isNaN(Number(val))) {
                        setEditForm((prev) => ({ ...prev, targetPointer: val }));
                      }
                    }}
                    placeholder="e.g. 9.25"
                    className="w-full text-right bg-transparent text-xs font-mono text-theme placeholder:opacity-40 outline-none"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs text-theme-sub">
                  MDM Elective <span className="text-theme-muted">(Optional)</span>
                </label>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setEditForm({ ...editForm, mdm: "" })}
                    className={`px-3.5 py-2 rounded-full text-xs font-semibold cursor-pointer transition ${
                      editForm.mdm === "" ? "btn-primary" : "glass-input text-theme-sub"
                    }`}
                  >
                    No MDM
                  </button>
                  {MDM_LIST.map((opt) => (
                    <button
                      key={opt.code}
                      type="button"
                      onClick={() => setEditForm({ ...editForm, mdm: opt.name })}
                      className={`px-3.5 py-2 rounded-full text-xs font-semibold cursor-pointer transition ${
                        editForm.mdm === opt.name
                          ? "btn-primary"
                          : "glass-input text-theme-sub"
                      }`}
                    >
                      {opt.name}
                    </button>
                  ))}
                </div>
              </div>

              {Number(editForm.currentSem) === 4 && (
                <label className="flex items-start gap-2.5 text-xs text-theme-sub cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={editForm.resetSubjects}
                    onChange={(e) =>
                      setEditForm({ ...editForm, resetSubjects: e.target.checked })
                    }
                    className="mt-0.5"
                  />
                  <span>Reload Sem 4 subjects for selected MDM (clears Sem 4 marks)</span>
                </label>
              )}

              <div className="grid grid-cols-2 gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={closeAccountSheet}
                  className="py-3.5 rounded-full glass-input text-theme-sub text-sm font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="py-3.5 rounded-full btn-primary text-sm font-semibold cursor-pointer active:scale-[0.98] transition"
                >
                  Save Changes
                </button>
              </div>
            </form>

            {/* Danger Zone */}
            <div className="pt-5 border-t border-theme space-y-3">
              <div className="flex items-center gap-2 text-rose-500 text-xs font-semibold">
                <AlertTriangle size={14} />
                <span>Danger Zone</span>
              </div>

              {!deleteStep ? (
                <button
                  type="button"
                  onClick={() => setDeleteStep(true)}
                  className="w-full py-3 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-500 text-xs font-semibold flex items-center justify-center gap-2 hover:bg-rose-500/15 transition cursor-pointer"
                >
                  <Trash2 size={14} />
                  Delete Account Permanently
                </button>
              ) : (
                <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/25 space-y-3">
                  <p className="text-xs text-theme-sub leading-relaxed">
                    This action cannot be undone and will{" "}
                    <strong className="text-theme">permanently erase all your data</strong>{" "}
                    — including your profile, marks, timetable, and attendance. Please
                    think carefully before proceeding. Type{" "}
                    <strong className="font-mono text-theme">DELETE</strong> below to
                    confirm:
                  </p>
                  <input
                    type="text"
                    value={deleteConfirmText}
                    onChange={(e) => setDeleteConfirmText(e.target.value)}
                    placeholder="Type DELETE to confirm"
                    className="w-full glass-input rounded-xl px-3.5 py-2.5 text-xs font-mono text-theme outline-none"
                  />
                  {deleteError && (
                    <p className="text-[11px] text-rose-500">{deleteError}</p>
                  )}
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setDeleteStep(false);
                        setDeleteConfirmText("");
                        setDeleteError("");
                      }}
                      className="py-2.5 rounded-full glass-input text-xs text-theme-sub font-semibold cursor-pointer"
                    >
                      Keep Account
                    </button>
                    <button
                      type="button"
                      disabled={
                        deletingAccount ||
                        deleteConfirmText.trim().toUpperCase() !== "DELETE"
                      }
                      onClick={handlePermanentDelete}
                      className="py-2.5 rounded-full bg-rose-500 disabled:opacity-40 text-white text-xs font-semibold cursor-pointer transition"
                    >
                      {deletingAccount ? "Deleting..." : "Confirm Delete"}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Release History / Changelog Sheet */}
      {changelogOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center">
          <div
            ref={changelogBackdropRef}
            onClick={closeChangelog}
            className="fixed inset-0 backdrop-blur-md"
            style={{ background: "var(--backdrop-scrim)" }}
          />
          <div
            ref={changelogSheetRef}
            className="glass-sheet relative z-10 w-full max-w-md max-h-[82vh] flex flex-col rounded-t-[32px] overflow-hidden"
          >
            <div className="flex justify-center pt-3.5 pb-2">
              <div className="w-11 h-1 rounded-full bg-current opacity-20" />
            </div>

            <div className="px-6 pb-4 text-center">
              <h3 className="font-display text-xl font-bold text-theme">
                Release History
              </h3>
              <p className="text-[11px] font-mono text-theme-sub mt-0.5">
                PEAK {APP_VERSION}
              </p>
            </div>

            <div className="px-5 pb-4 space-y-3 overflow-y-auto flex-1">
              {VERSION_HISTORY.map((rel) => (
                <div key={rel.version} className="glass-card rounded-2xl p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-theme">
                      {rel.version}
                    </span>
                    <span className="font-mono text-[10px] text-theme-muted">
                      {rel.date}
                    </span>
                  </div>
                  <ul className="space-y-1.5 text-xs text-theme-sub list-disc pl-4">
                    {rel.changes.map((c, idx) => (
                      <li key={idx} className="leading-relaxed">
                        {c}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

            <div className="p-4 pt-2">
              <button
                onClick={closeChangelog}
                className="w-full py-3.5 rounded-full btn-primary font-semibold text-sm cursor-pointer active:scale-[0.98] transition"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Subject Marks Bottom Sheet */}
      <SubjectDrawer
        subject={activeSubject}
        onClose={closeSubjectSheet}
        onUpdate={updateMark}
        onDelete={deleteSubject}
      />
    </div>
  );
}
