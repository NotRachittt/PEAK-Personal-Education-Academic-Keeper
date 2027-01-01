import { useEffect, useMemo, useRef, useState } from "react";
import {
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  deleteUser,
  reauthenticateWithPopup,
} from "firebase/auth";
import { doc, getDoc, onSnapshot, setDoc, deleteDoc, collection, addDoc, serverTimestamp, increment } from "firebase/firestore";
import gsap from "gsap";
import { auth, googleProvider, db } from "./firebase";
import {
  BRANCH_LIST,
  normalizeBranch,
  buildBranchSemSubjects,
  calcSubjectStats,
  calcAssignmentStats,
  getSubjectCredits,
} from "./data/vitTemplates";
import { APP_VERSION, VERSION_HISTORY } from "./version";
import SubjectDrawer from "./components/SubjectDrawer";
import AttendanceTab from "./components/AttendanceTab";
import StatsTab from "./components/StatsTab";
import HomeTab from "./components/HomeTab";
import KineticText from "./components/KineticText";
import AdminConsole from "./components/AdminConsole";
import {
  enablePushForUser,
  disablePushForUser,
} from "./utils/pushNotifications";
import InstallGate from "./components/InstallGate";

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
  Heart,
  X,
  Share2,
  Bell,
} from "lucide-react";

gsap.config({ force3D: true, nullTargetWarn: false });
gsap.ticker.lagSmoothing(500, 33);

const SEM_LIST = [1, 2, 3, 4, 5, 6, 7, 8];
const POINTER_PRESETS = [8.0, 8.5, 9.0, 9.5, 10];
const FILTER_OPTIONS = ["All", "Theory", "Labs", "Projects"];
const BUG_CATEGORIES = ["Bug / Glitch", "UI Issue", "Marks / Calc", "Idea"];

const NAV_ITEMS = [
  { id: "home", icon: Home, label: "Home" },
  { id: "marks", icon: BookOpen, label: "Marks" },
  { id: "attendance", icon: CalendarCheck, label: "Attendance" },
  { id: "stats", icon: TrendingUp, label: "Stats" },
  { id: "profile", icon: User, label: "Profile" },
];

const FORMSUBMIT_TOKEN = "3ab5357dd5cdc125befd145a0e3bb3ff";
const BUG_REPORT_AJAX_URL = `https://formsubmit.co/ajax/${FORMSUBMIT_TOKEN}`;
const BUG_REPORT_FORM_URL = `https://formsubmit.co/${FORMSUBMIT_TOKEN}`;
const CREATOR_GITHUB_URL =
  "https://github.com/NotRachittt/PEAK-Personal-Education-Academic-Keeper";
const APP_SHARE_URL =
  "https://notrachittt.github.io/PEAK-Personal-Education-Academic-Keeper/";

const DEFAULT_PREFS = {
  theme: "dark",
  reducedMotion: false,
  haptics: true,
  showHomeTargets: true,
  defaultTab: "home",
};

const PREFS_STORAGE_KEY = "peak_prefs_v2";
const HEART_STORAGE_KEY = "peak_creator_heart_v1";
const PRIVACY_AFTER_SIGNIN_KEY = "peak_privacy_after_signin_v1";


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

function loadHeartState() {
  try {
    return localStorage.getItem(HEART_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

function emptySemBucket(branch, semNum) {
  return {
    subjects: buildBranchSemSubjects(branch, semNum),
    timetable: {},
    attendanceLogs: {},
    manualSgpi: "",
  };
}

function stripLegacyMdm(subs) {
  return (subs || [])
    .filter((s) => s.mode !== "MDM" && !s.isMdm)
    .map((s) =>
      s.code === "et3_sbl1"
        ? { ...s, isaMax: 50, mseMax: 0, eseMax: 0, totalMax: 50, ese: "" }
        : s
    );
}

function normalizeProfile(raw) {
  if (!raw) return null;
  const branch = normalizeBranch(raw.branch);
  const curSem = Number(raw.currentSem) || 4;
  const curKey = String(curSem);
  const existingSemesters = {};

  if (raw.semesters) {
    Object.entries(raw.semesters).forEach(([k, bucket]) => {
      existingSemesters[k] = {
        ...bucket,
        subjects: stripLegacyMdm(bucket?.subjects),
      };
    });
  }

  if (!existingSemesters[curKey]) {
    const legacySubs = stripLegacyMdm(raw.subjects);
    existingSemesters[curKey] = {
      subjects:
        legacySubs.length > 0 ? legacySubs : buildBranchSemSubjects(branch, curSem),
      timetable: raw.timetable || {},
      attendanceLogs: raw.attendanceLogs || {},
      manualSgpi: "",
    };
  }

  return {
    ...raw,
    branch,
    currentSem: curSem,
    semesters: existingSemesters,
  };
}

function computeSemSummary(branch, semNum, bucket) {
  const subs =
    bucket?.subjects && bucket.subjects.length > 0
      ? bucket.subjects
      : buildBranchSemSubjects(branch, semNum);

  const graded = subs
    .map((s) => ({ ...calcSubjectStats(s), weight: getSubjectCredits(s) }))
    .filter((s) => s.points !== null);

  const totalWeight = graded.reduce((a, b) => a + b.weight, 0);
  const marksSgpi =
    totalWeight > 0
      ? graded.reduce((a, b) => a + b.points * b.weight, 0) / totalWeight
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

  if (marksSgpi !== null) {
    return {
      sem: semNum,
      effectiveSgpi: marksSgpi,
      source: "marks",
      subjectCount: subs.length,
      gradedSubjects: graded.length,
      manualSgpi: bucket?.manualSgpi ?? "",
    };
  }

  if (validManual !== null) {
    return {
      sem: semNum,
      effectiveSgpi: validManual,
      source: "quick",
      subjectCount: subs.length,
      gradedSubjects: 0,
      manualSgpi: bucket?.manualSgpi ?? "",
    };
  }

  return {
    sem: semNum,
    effectiveSgpi: null,
    source: "empty",
    subjectCount: subs.length,
    gradedSubjects: 0,
    manualSgpi: bucket?.manualSgpi ?? "",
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

function attachMagnetic(el, e) {
  const rect = el.getBoundingClientRect();
  const x = (e.clientX - rect.left - rect.width / 2) * 0.18;
  const y = (e.clientY - rect.top - rect.height / 2) * 0.24;
  el.classList.add("is-attracted");
  el.style.setProperty("--mx", `${x.toFixed(1)}px`);
  el.style.setProperty("--my", `${y.toFixed(1)}px`);
}

function resetMagnetic(el) {
  el.classList.remove("is-attracted");
  el.style.setProperty("--mx", "0px");
  el.style.setProperty("--my", "0px");
}

function formatPointer(val) {
  const n = Number(val);
  if (isNaN(n) || n <= 0) return "0.0";
  return Math.abs(n * 10 - Math.round(n * 10)) < 1e-6 ? n.toFixed(1) : n.toFixed(2);
}

function GithubIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current shrink-0" aria-hidden="true">
      <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.1.79-.25.79-.56 0-.28-.01-1.02-.02-2-3.2.7-3.87-1.54-3.87-1.54-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.23-1.28-5.23-5.68 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11.05 11.05 0 0 1 5.78 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.83 1.19 3.09 0 4.41-2.69 5.39-5.25 5.67.41.36.78 1.07.78 2.15 0 1.55-.01 2.8-.01 3.18 0 .31.21.67.8.56A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5z" />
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

// Hold-to-Confirm tactile button (1.2s smooth fill bar)
function HoldToConfirmButton({
  onConfirm,
  disabled = false,
  duration = 1200,
  idleLabel = "Hold to confirm",
  holdingLabel = "Keep holding...",
  className = "",
  onVibrate,
}) {
  const [holding, setHolding] = useState(false);
  const [progress, setProgress] = useState(0);
  const rafRef = useRef(0);
  const startRef = useRef(0);
  const firedRef = useRef(false);

  const stopHold = () => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = 0;
    setHolding(false);
    setProgress(0);
  };

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const startHold = (e) => {
    if (disabled) return;
    e.preventDefault();
    onVibrate?.();
    firedRef.current = false;
    setHolding(true);
    startRef.current = performance.now();

    const step = (now) => {
      const pct = Math.min(1, (now - startRef.current) / duration);
      setProgress(pct);
      if (pct >= 1) {
        if (!firedRef.current) {
          firedRef.current = true;
          onVibrate?.();
          stopHold();
          onConfirm?.();
        }
        return;
      }
      rafRef.current = requestAnimationFrame(step);
    };

    rafRef.current = requestAnimationFrame(step);
  };

  return (
    <button
      type="button"
      disabled={disabled}
      onPointerDown={startHold}
      onPointerUp={stopHold}
      onPointerLeave={stopHold}
      onPointerCancel={stopHold}
      onContextMenu={(e) => e.preventDefault()}
      className={`hold-confirm-btn ${holding ? "is-holding" : ""} ${className}`}
    >
      <span
        className="hold-confirm-fill"
        style={{ transform: `scaleX(${progress})` }}
      />
      <span className="relative z-10">
        {holding ? holdingLabel : idleLabel}
      </span>
    </button>
  );
}

// Skeleton Handoff Screen (Matches Home Layout)
function SkeletonLoader() {
  return (
    <div className="min-h-screen text-theme relative">
      <div className="liquid-ambient" />
      <div className="relative z-10 max-w-md mx-auto px-4 pt-5 space-y-5">
        <div className="flex items-center justify-between py-1">
          <div className="skeleton-block h-8 w-28 rounded-full" />
          <div className="skeleton-block h-9 w-9 rounded-full" />
        </div>
        <div className="space-y-2 pt-2">
          <div className="skeleton-block h-8 w-32 rounded-xl" />
          <div className="skeleton-block h-3.5 w-44 rounded-lg" />
        </div>
        <div className="glass-card rounded-[26px] p-5 space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <div className="skeleton-block h-3 w-20 rounded-md" />
              <div className="skeleton-block h-10 w-24 rounded-xl" />
            </div>
            <div className="space-y-2">
              <div className="skeleton-block h-3 w-20 rounded-md" />
              <div className="skeleton-block h-10 w-24 rounded-xl" />
            </div>
          </div>
          <div className="skeleton-block h-3 w-full rounded-md" />
        </div>
        <div className="space-y-2.5 pt-1">
          <div className="skeleton-block h-4 w-32 rounded-md" />
          {[0, 1, 2, 3].map((idx) => (
            <div key={idx} className="glass-card rounded-2xl px-4 py-4 flex justify-between items-center">
              <div className="space-y-2">
                <div className="skeleton-block h-4 w-40 rounded-md" />
                <div className="skeleton-block h-3 w-16 rounded-md" />
              </div>
              <div className="skeleton-block h-6 w-14 rounded-full" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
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
  const [semMenuOpen, setSemMenuOpen] = useState(false);
  const [prevSemPromptOpen, setPrevSemPromptOpen] = useState(false);
  const [prevSemValues, setPrevSemValues] = useState({});
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [globalConfig, setGlobalConfig] = useState({ notice: null, holidays: [] });
  const [dismissedNoticeId, setDismissedNoticeId] = useState("");

  const [navMotion, setNavMotion] = useState("fade");

  const [filter, setFilter] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCode, setActiveCode] = useState(null);
  const [idFlipped, setIdFlipped] = useState(false);
  const [exportToast, setExportToast] = useState("");
  const [shareToast, setShareToast] = useState("");
  const [pushBusy, setPushBusy] = useState(false);
  const [pushStatus, setPushStatus] = useState({ text: "", error: false });

  const isPushEnabled =
    Boolean(profile?.fcmToken) &&
    typeof Notification !== "undefined" &&
    Notification.permission === "granted";

  const handleTogglePush = async () => {
    if (pushBusy || !user) return;
    vibrateTap();
    setPushBusy(true);
    setPushStatus({ text: "", error: false });
    try {
      if (isPushEnabled) {
        await disablePushForUser(user.uid);
        setProfile((prev) => (prev ? { ...prev, fcmToken: "" } : prev));
        setPushStatus({ text: "Push alerts turned off", error: false });
      } else {
        const token = await enablePushForUser(user.uid);
        setProfile((prev) => (prev ? { ...prev, fcmToken: token } : prev));
        setPushStatus({ text: "Push alerts enabled!", error: false });
      }
    } catch (err) {
      setPushStatus({
        text: err?.message || "Could not update notifications",
        error: true,
      });
    } finally {
      setPushBusy(false);
      setTimeout(() => setPushStatus({ text: "", error: false }), 3500);
    }
  };
  const [syncError, setSyncError] = useState("");
  const [profileLoadError, setProfileLoadError] = useState("");
  const syncErrorTimerRef = useRef(null);
  const profileRef = useRef(null);
  profileRef.current = profile;

  const handleSyncError = () => {
    setSyncError("Couldn't sync changes. Check your connection.");
    if (syncErrorTimerRef.current) clearTimeout(syncErrorTimerRef.current);
    syncErrorTimerRef.current = setTimeout(() => setSyncError(""), 3500);
  };
  const [installPrompt, setInstallPrompt] = useState(() =>
    typeof window !== "undefined" ? window.__peakInstallPrompt || null : null
  );
  const [isInstalledApp] = useState(() => {
    if (typeof window === "undefined") return false;
    return (
      window.matchMedia?.("(display-mode: standalone)").matches ||
      window.matchMedia?.("(display-mode: fullscreen)").matches ||
      window.navigator?.standalone === true
    );
  });
  const [installedInBrowser, setInstalledInBrowser] = useState(() => {
    try {
      return localStorage.getItem("peak_pwa_installed_v1") === "1";
    } catch {
      return false;
    }
  });
  const [isMobileDevice] = useState(() => {
    if (typeof window === "undefined") return false;
    const ua = navigator.userAgent || "";
    const isIOS =
      /iPad|iPhone|iPod/i.test(ua) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    return isIOS || /Android|Mobile|IEMobile|Opera Mini/i.test(ua);
  });

  useEffect(() => {
    const onBeforeInstall = (e) => {
      e.preventDefault();
      window.__peakInstallPrompt = e;
      setInstallPrompt(e);
    };
    const onAppInstalled = () => {
      window.__peakInstallPrompt = null;
      setInstalledInBrowser(true);
      setInstallPrompt(null);

      try {
        localStorage.setItem("peak_pwa_installed_v1", "1");
      } catch {
        // ignore
      }
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onAppInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onAppInstalled);
    };
  }, []);
  const [prefsResetToast, setPrefsResetToast] = useState(false);
  const [creatorLiked, setCreatorLiked] = useState(loadHeartState);
  const [heartBurstKey, setHeartBurstKey] = useState(0);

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

  // Account Details & Permanent Delete Sheet
  const [accountOpen, setAccountOpen] = useState(false);
  const [editForm, setEditForm] = useState({
    name: "",
    rollNo: "",
    branch: "EXTC",
    currentSem: 4,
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
  const navCapsuleRef = useRef(null);
  const prevNavIdxRef = useRef(0);
  const squashTimerRef = useRef(null);
  const tabSwipeRef = useRef({
    startX: 0,
    startY: 0,
    startTime: 0,
    dx: 0,
    locked: null,
    active: false,
  });
  const [squashingTab, setSquashingTab] = useState("");
  const elasticStateRef = useRef({
    active: false,
    edge: null,
    anchorY: 0,
    pull: 0,
    wheelPull: 0,
    wheelTimer: null,
  });
  const idTiltRef = useRef(null);
  const lastPointerRef = useRef({ x: 0, y: 0, t: 0 });
  const sheetDragRef = useRef({ startY: 0, dy: 0, active: false });

  const accountBackdropRef = useRef(null);
  const accountSheetRef = useRef(null);
  const changelogBackdropRef = useRef(null);
  const changelogSheetRef = useRef(null);
  const signOutBackdropRef = useRef(null);
  const signOutSheetRef = useRef(null);
  const bugBackdropRef = useRef(null);
  const bugSheetRef = useRef(null);
  const prevSemBackdropRef = useRef(null);
  const prevSemSheetRef = useRef(null);
  const privacyBackdropRef = useRef(null);
  const privacySheetRef = useRef(null);
  const pendingPrivacyAfterPrevSemRef = useRef(false);


  const historyReadyRef = useRef(false);
  const pendingTabAfterBackRef = useRef(null);
  const markSaveTimerRef = useRef(null);
  const pendingMarkPatchRef = useRef(null);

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

  const toggleCreatorHeart = () => {
    vibrateTap();
    setCreatorLiked((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(HEART_STORAGE_KEY, next ? "1" : "0");
      } catch {
        // ignore storage quota
      }
      if (next) setHeartBurstKey((k) => k + 1);
      return next;
    });
  };

  // Velocity Tilt handlers for Student ID Card
  const handleIdPointerMove = (e) => {
    if (prefs.reducedMotion || !idTiltRef.current) return;
    const rect = idTiltRef.current.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;

    const now = performance.now();
    const dt = Math.max(16, now - lastPointerRef.current.t);
    const vx = (e.clientX - lastPointerRef.current.x) / dt;
    const vy = (e.clientY - lastPointerRef.current.y) / dt;
    lastPointerRef.current = { x: e.clientX, y: e.clientY, t: now };

    const rx = Math.max(-10, Math.min(10, -ny * 10 - vy * 2.2));
    const ry = Math.max(-12, Math.min(12, nx * 12 + vx * 2.4));

    idTiltRef.current.classList.add("is-tilting");
    idTiltRef.current.style.setProperty("--tilt-x", `${rx.toFixed(2)}deg`);
    idTiltRef.current.style.setProperty("--tilt-y", `${ry.toFixed(2)}deg`);
  };

  const handleIdPointerLeave = () => {
    if (!idTiltRef.current) return;
    idTiltRef.current.classList.remove("is-tilting");
    idTiltRef.current.style.setProperty("--tilt-x", "0deg");
    idTiltRef.current.style.setProperty("--tilt-y", "0deg");
  };

  // Rubber-Band Pull-Down Drag Handler for Bottom Sheet Handles
  const createSheetDragProps = (sheetRef, onDismiss) => ({
    onPointerDown: (e) => {
      sheetDragRef.current = { startY: e.clientY, dy: 0, active: true };
      e.currentTarget.setPointerCapture?.(e.pointerId);
    },
    onPointerMove: (e) => {
      if (!sheetDragRef.current.active || !sheetRef.current) return;
      const rawDy = e.clientY - sheetDragRef.current.startY;
      sheetDragRef.current.dy = rawDy;
      // Rubber-band resistance when pulling upward past the top edge
      const offset =
        rawDy < 0 ? -Math.sqrt(Math.abs(rawDy)) * 2.8 : rawDy * 0.85;
      gsap.set(sheetRef.current, { y: offset });
    },
    onPointerUp: () => {
      if (!sheetDragRef.current.active || !sheetRef.current) return;
      const finalDy = sheetDragRef.current.dy;
      sheetDragRef.current.active = false;
      if (finalDy > 90) {
        onDismiss();
      } else {
        gsap.to(sheetRef.current, {
          y: 0,
          duration: 0.44,
          ease: "elastic.out(1, 0.72)",
        });
      }
    },
    onPointerCancel: () => {
      if (!sheetDragRef.current.active || !sheetRef.current) return;
      sheetDragRef.current.active = false;
      gsap.to(sheetRef.current, { y: 0, duration: 0.35, ease: "power3.out" });
    },
  });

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


  // Auth & Live Profile Listener (Offline-safe + Real-time multi-device sync)
  useEffect(() => {
    let unsubProfile = null;
    let initialSemSet = false;

    const unsubAuth = onAuthStateChanged(auth, (u) => {
      if (unsubProfile) {
        unsubProfile();
        unsubProfile = null;
      }
      initialSemSet = false;
      setProfileLoadError("");
      setUser(u);

      if (u) {
        setFullName(u.displayName?.split(" ")[0] || "");

        getDoc(doc(db, "settings", "global"))
          .then((gSnap) => {
            if (!gSnap.exists()) return;
            const g = gSnap.data() || {};
            setGlobalConfig({
              notice: g.notice?.active ? g.notice : null,
              holidays: Array.isArray(g.holidays) ? g.holidays : [],
            });
          })
          .catch(() => { });

        unsubProfile = onSnapshot(
          doc(db, "users", u.uid),
          (snap) => {
            // CRITICAL: Offline + empty local cache -> NEVER fall back to onboarding
            if (!snap.exists() && snap.metadata.fromCache) {
              if (!profileRef.current) {
                setProfileLoadError("offline");
                setLoading(false);
              }
              return;
            }

            setProfileLoadError("");

            if (snap.exists()) {
              let normalized = normalizeProfile(snap.data());

              // Keep local in-flight mark edits while still merging other remote updates
              const pending = pendingMarkPatchRef.current;
              if (initialSemSet && pending?.semKey && pending?.subjects) {
                const existingBucket =
                  normalized.semesters?.[pending.semKey] ||
                  emptySemBucket(normalized.branch, Number(pending.semKey));
                normalized = {
                  ...normalized,
                  semesters: {
                    ...normalized.semesters,
                    [pending.semKey]: {
                      ...existingBucket,
                      subjects: pending.subjects,
                    },
                  },
                  ...(pending.isCurrent ? { subjects: pending.subjects } : {}),
                };
              }

              profileRef.current = normalized;
              setProfile(normalized);

              if (!initialSemSet) {
                initialSemSet = true;
                setViewingSem(normalized.currentSem);
                try {
                  if (localStorage.getItem(PRIVACY_AFTER_SIGNIN_KEY) === "1") {
                    localStorage.removeItem(PRIVACY_AFTER_SIGNIN_KEY);
                    setPrivacyOpen(true);
                  }
                } catch {
                  // ignore
                }
              }
            } else {
              profileRef.current = null;
              setProfile(null);
            }
            setLoading(false);
          },
          () => {
            if (!profileRef.current) {
              setProfileLoadError("error");
            }
            setLoading(false);
          }
        );
      } else {
        profileRef.current = null;
        setProfile(null);
        setProfileLoadError("");
        setSignOutOpen(false);
        setSettingsOpen(false);
        setAccountOpen(false);
        setChangelogOpen(false);
        setBugOpen(false);
        setSemMenuOpen(false);
        setPrevSemPromptOpen(false);
        setPrivacyOpen(false);
        setAdminOpen(false);
        pendingPrivacyAfterPrevSemRef.current = false;
        historyReadyRef.current = false;
        setLoading(false);
      }
    });

    return () => {
      if (unsubProfile) unsubProfile();
      unsubAuth();
    };
  }, []);

  // Silent Foreground Usage + Live Presence Tracker (quota-safe, mergeFields only)
  const hasProfile = Boolean(profile);
  useEffect(() => {
    if (!user?.uid || !hasProfile) return;
    let pendingMs = 0;
    let lastTick = Date.now();
    let lastPingAt = 0;

    const collect = () => {
      if (document.visibilityState === "visible") {
        const now = Date.now();
        pendingMs += Math.max(0, Math.min(now - lastTick, 65000));
        lastTick = now;
      }
    };

    const syncPresenceAndUsage = (onlineFlag, forcePing = false) => {
      collect();
      const now = Date.now();
      const sec = Math.floor(pendingMs / 1000);
      const shouldFlushTime = sec >= 15;
      const shouldPing = forcePing || now - lastPingAt >= 120000;

      if (!shouldFlushTime && !shouldPing) return;

      const payload = {
        lastSeen: now,
        isOnline: onlineFlag,
      };
      if (shouldFlushTime) {
        pendingMs -= sec * 1000;
        payload.usageSeconds = increment(sec);
      }
      lastPingAt = now;

      setDoc(doc(db, "users", user.uid), payload, {
        mergeFields: Object.keys(payload),
      }).catch(() => {});
    };

    if (document.visibilityState === "visible") {
      syncPresenceAndUsage(true, true);
    }

    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        syncPresenceAndUsage(false, true);
      } else {
        lastTick = Date.now();
        syncPresenceAndUsage(true, true);
      }
    };

    const onPageHide = () => syncPresenceAndUsage(false, true);

    const timer = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      collect();
      if (pendingMs >= 180000 || Date.now() - lastPingAt >= 120000) {
        syncPresenceAndUsage(true, false);
      }
    }, 15000);

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", onPageHide);
      syncPresenceAndUsage(false, true);
    };
  }, [user?.uid, hasProfile]);


  // Active Semester Bucket
  const activeSemBucket = useMemo(() => {
    if (!profile) return { subjects: [], timetable: {}, attendanceLogs: {}, manualSgpi: "" };
    const stored = profile.semesters?.[String(viewingSem)];
    if (stored && Array.isArray(stored.subjects) && stored.subjects.length > 0) {
      return stored;
    }
    return {
      ...emptySemBucket(profile.branch, viewingSem),
      ...(stored || {}),
      subjects: buildBranchSemSubjects(profile.branch, viewingSem),
    };
  }, [profile, viewingSem]);

  const subjects = activeSemBucket.subjects || [];

  const activeSubject = subjects.find((s) => s.code === activeCode) || null;
  const isDark = prefs.theme !== "light";
  const anySheetOpen = Boolean(
    adminOpen ||
    accountOpen ||
    changelogOpen ||
    signOutOpen ||
    bugOpen ||
    prevSemPromptOpen ||
    privacyOpen ||
    activeSubject
  );
  const isAdmin = profile?.role === "admin";


  // All 8 Semesters Summaries + Pure Average CGPA
  const semSummaries = useMemo(() => {
    if (!profile) return [];
    return SEM_LIST.map((s) =>
      computeSemSummary(profile.branch, s, profile.semesters?.[String(s)])
    );
  }, [profile]);

  const cgpaStats = useMemo(() => {
    const tracked = semSummaries.filter((s) => s.effectiveSgpi !== null);
    if (tracked.length === 0) {
      return { cgpa: null, cgpaStr: null, count: 0 };
    }
    const val = tracked.reduce((a, b) => a + b.effectiveSgpi, 0) / tracked.length;
    return { cgpa: val, cgpaStr: val.toFixed(2), count: tracked.length };
  }, [semSummaries]);

  const activeSemSummary = semSummaries.find((s) => s.sem === viewingSem) || null;
  const sgpiStr =
    activeSemSummary?.effectiveSgpi !== null &&
      activeSemSummary?.effectiveSgpi !== undefined
      ? activeSemSummary.effectiveSgpi.toFixed(2)
      : null;

  // Save changes to a specific semester's isolated bucket
  // Save changes to a specific semester's isolated bucket
  const saveSemPatch = (semNum, patch) => {
    const cur = profileRef.current;
    if (!cur || !user) return;
    const key = String(semNum);
    const existing = cur.semesters?.[key];
    const baseBucket =
      existing && Array.isArray(existing.subjects) && existing.subjects.length > 0
        ? existing
        : {
          ...emptySemBucket(cur.branch, semNum),
          ...(existing || {}),
          subjects: buildBranchSemSubjects(cur.branch, semNum),
        };

    const updatedBucket = { ...baseBucket, ...patch };
    const nextProfile = {
      ...cur,
      semesters: { ...(cur.semesters || {}), [key]: updatedBucket },
    };

    const mergeFields = Object.keys(patch).map((f) => `semesters.${key}.${f}`);
    const cloudPatch = { semesters: { [key]: patch } };

    if (Number(semNum) === Number(cur.currentSem)) {
      if (patch.subjects !== undefined) {
        nextProfile.subjects = patch.subjects;
        cloudPatch.subjects = patch.subjects;
        mergeFields.push("subjects");
      }
      if (patch.timetable !== undefined) {
        nextProfile.timetable = patch.timetable;
        cloudPatch.timetable = patch.timetable;
        mergeFields.push("timetable");
      }
      if (patch.attendanceLogs !== undefined) {
        nextProfile.attendanceLogs = patch.attendanceLogs;
        cloudPatch.attendanceLogs = patch.attendanceLogs;
        mergeFields.push("attendanceLogs");
      }
    }

    profileRef.current = nextProfile;
    setProfile(nextProfile);
    setDoc(doc(db, "users", user.uid), cloudPatch, { mergeFields }).catch(
      handleSyncError
    );
  };

  const flushPendingMarks = () => {
    if (markSaveTimerRef.current) {
      clearTimeout(markSaveTimerRef.current);
      markSaveTimerRef.current = null;
    }
    const pending = pendingMarkPatchRef.current;
    if (!pending || !user) return;
    pendingMarkPatchRef.current = null;

    setDoc(doc(db, "users", user.uid), pending.cloudPatch, {
      mergeFields: pending.mergeFields,
    }).catch(handleSyncError);
  };
  useEffect(() => {
    const flushOnLeave = () => flushPendingMarks();
    const onVis = () => {
      if (document.visibilityState === "hidden") flushPendingMarks();
    };
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("pagehide", flushOnLeave);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("pagehide", flushOnLeave);
    };
  }, [user?.uid]);
  
  const flushMarksRef = useRef(null);
  flushMarksRef.current = flushPendingMarks;

  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === "hidden") flushMarksRef.current?.();
    };
    const onPageHide = () => flushMarksRef.current?.();
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", onPageHide);
    };
  }, []);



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
        setAdminOpen(false);
        setNavMotion("fade");
        setSettingsOpen(false);
        setAccountOpen(false);
        setChangelogOpen(false);
        setSignOutOpen(false);
        setBugOpen(false);
        setSemMenuOpen(false);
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
      setAdminOpen(st.overlay === "admin");
      setSemMenuOpen(st.overlay === "sems");

      if (st.overlay !== "account") {
        setDeleteStep(false);
        setDeleteConfirmText("");
        setDeleteError("");
      }
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  // Two-Stage Scroll Header + Progressive Top Blur
  useEffect(() => {
    if (!profile) return;
    let rafId = 0;
    let lastKey = "";

    const syncScroll = () => {
      rafId = 0;
      const scrollTop =
        window.scrollY ||
        document.documentElement.scrollTop ||
        document.body.scrollTop ||
        0;
      const p = Math.min(1, Math.max(0, scrollTop / 64));
      const exitP = Math.min(1, Math.max(0, (scrollTop - 44) / 60));
      const blurOpacity = Math.min(1, Math.max(0, scrollTop / 20));
      const key = `${p.toFixed(3)}|${exitP.toFixed(3)}|${blurOpacity.toFixed(3)}`;
      if (key === lastKey) return;
      lastKey = key;

      if (appShellRef.current) {
        appShellRef.current.style.setProperty("--scroll-p", p.toFixed(3));
        appShellRef.current.style.setProperty("--exit-p", exitP.toFixed(3));
        appShellRef.current.style.setProperty("--top-blur-o", blurOpacity.toFixed(3));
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

  // Smooth Directional Screen Transitions (Always clears stale X/Y transforms)
  useEffect(() => {
    if (!viewRef.current || !profile) return;

    const stageEl = viewRef.current.querySelector(".screen-stage");
    gsap.killTweensOf(viewRef.current);
    gsap.set(viewRef.current, { y: 0, clearProps: "transform" });
    if (stageEl) {
      gsap.killTweensOf(stageEl);
      gsap.set(stageEl, { x: 0, clearProps: "transform" });
    }

    if (prefs.reducedMotion) return;

    const ctx = gsap.context(() => {
      const fromX = navMotion === "forward" ? 26 : navMotion === "back" ? -26 : 0;

      if (fromX !== 0) {
        gsap.fromTo(
          ".screen-stage",
          { opacity: 0, x: fromX },
          {
            opacity: 1,
            x: 0,
            duration: 0.34,
            ease: "power3.out",
            clearProps: "transform",
          }
        );
      }

      gsap.fromTo(
        ".soothe-enter",
        { opacity: 0, y: 12 },
        {
          opacity: 1,
          y: 0,
          duration: 0.28,
          stagger: 0.025,
          ease: "power3.out",
          clearProps: "transform",
        }
      );
    }, viewRef);

    return () => ctx.revert();
  }, [tab, settingsOpen, viewingSem, profile, navMotion, prefs.reducedMotion]);

  // Elastic Top & Bottom Scroll Resistance (Touch + Wheel) + iOS Pinch Zoom Lock
  // Lock iOS Pinch Zoom (keeps native 90Hz/120Hz browser scroll unblocked)
  useEffect(() => {
    const preventGesture = (e) => e.preventDefault();
    document.addEventListener("gesturestart", preventGesture, { passive: false });
    return () => document.removeEventListener("gesturestart", preventGesture);
  }, []);

  // Liquid Glass Swiping Capsule Indicator Animation (5 tabs + Squashy Motion)
  const activeNavIndex = NAV_ITEMS.findIndex((n) => n.id === tab);
  useEffect(() => {
    if (!navPillRef.current || !profile) return;
    if (!navMountedRef.current) {
      gsap.set(navPillRef.current, { xPercent: activeNavIndex * 100 });
      prevNavIdxRef.current = activeNavIndex;
      navMountedRef.current = true;
      return;
    }

    const prevIdx = prevNavIdxRef.current;
    const dir = activeNavIndex === prevIdx ? 0 : activeNavIndex > prevIdx ? 1 : -1;
    const dist = Math.max(1, Math.abs(activeNavIndex - prevIdx));
    prevNavIdxRef.current = activeNavIndex;

    gsap.killTweensOf(navPillRef.current);
    gsap.to(navPillRef.current, {
      xPercent: activeNavIndex * 100,
      duration: prefs.reducedMotion ? 0.18 : 0.48,
      ease: "power3.out",
    });

    if (!prefs.reducedMotion) {
      const stretchX = Math.min(1.42, 1.24 + dist * 0.05);
      gsap
        .timeline()
        .to(navPillRef.current, {
          scaleX: stretchX,
          scaleY: 0.78,
          duration: 0.14,
          ease: "power2.out",
        })
        .to(navPillRef.current, {
          scaleX: 0.91,
          scaleY: 1.1,
          duration: 0.14,
          ease: "power2.inOut",
        })
        .to(navPillRef.current, {
          scaleX: 1,
          scaleY: 1,
          duration: 0.42,
          ease: "elastic.out(1, 0.55)",
        });

      if (navCapsuleRef.current && dir !== 0) {
        gsap.killTweensOf(navCapsuleRef.current);
        gsap
          .timeline()
          .to(navCapsuleRef.current, {
            x: dir * 3,
            duration: 0.12,
            ease: "power2.out",
          })
          .to(navCapsuleRef.current, {
            x: 0,
            duration: 0.42,
            ease: "elastic.out(1, 0.62)",
          });
      }

      setSquashingTab(tab);
      if (squashTimerRef.current) clearTimeout(squashTimerRef.current);
      squashTimerRef.current = setTimeout(() => setSquashingTab(""), 480);
    }
  }, [activeNavIndex, profile, prefs.reducedMotion]);

  // Sheet GSAP Entrances
  const animateSheetIn = (backdrop, sheet) => {
    if (backdrop) {
      gsap.fromTo(backdrop, { opacity: 0 }, { opacity: 1, duration: 0.25, ease: "power2.out" });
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
    if (prevSemPromptOpen) {
      animateSheetIn(prevSemBackdropRef.current, prevSemSheetRef.current);
    }
  }, [prevSemPromptOpen]);

  useEffect(() => {
    if (privacyOpen) {
      animateSheetIn(privacyBackdropRef.current, privacySheetRef.current);
    }
  }, [privacyOpen]);


  const navigateToTab = (nextTab, motionOverride = null) => {
    vibrateTap();

    if (tab === nextTab && !settingsOpen) {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    const curIdx = NAV_ITEMS.findIndex((n) => n.id === tab);
    const nextIdx = NAV_ITEMS.findIndex((n) => n.id === nextTab);
    const dirMotion =
      motionOverride ||
      (nextIdx > curIdx ? "forward" : nextIdx < curIdx ? "back" : "fade");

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
      setNavMotion(dirMotion);
      setTab(nextTab);
    } else if (tab !== "home" && nextTab === "home") {
      setNavMotion("back");
      window.history.back();
    } else {
      window.history.replaceState(
        { peak: true, depth: 1, tab: nextTab, settings: false, overlay: null },
        ""
      );
      setNavMotion(dirMotion);
      setTab(nextTab);
    }
  };

  // Horizontal Tab Swipe Gesture Handlers (Switch Nav Tabs + Rubber-Band Edge)
  const handleStageTouchStart = (e) => {
    if (settingsOpen || anySheetOpen || semMenuOpen) return;
    if (e.touches.length !== 1) return;
    if (e.target.closest("input, textarea, select, .overflow-x-auto, [data-no-swipe]")) {
      return;
    }
    const t = e.touches[0];
    tabSwipeRef.current = {
      startX: t.clientX,
      startY: t.clientY,
      startTime: performance.now(),
      dx: 0,
      locked: null,
      active: true,
    };
  };

  const handleStageTouchMove = (e) => {
    const sw = tabSwipeRef.current;
    if (!sw.active || e.touches.length !== 1) return;

    const t = e.touches[0];
    const dx = t.clientX - sw.startX;
    const dy = t.clientY - sw.startY;
    sw.dx = dx;

    if (sw.locked === null && Math.hypot(dx, dy) > 8) {
      sw.locked = Math.abs(dx) > Math.abs(dy) * 1.35 ? "x" : "y";
    }

    if (sw.locked === "x") {
      const stageEl = viewRef.current?.querySelector(".screen-stage");
      if (!stageEl) return;
      const atEdge =
        (activeNavIndex === 0 && dx > 0) ||
        (activeNavIndex === NAV_ITEMS.length - 1 && dx < 0);
      const damped = atEdge
        ? Math.sign(dx) * Math.min(20, Math.sqrt(Math.abs(dx)) * 1.9)
        : Math.max(-52, Math.min(52, dx * 0.24));
      gsap.set(stageEl, { x: damped });
    }
  };

  const handleStageTouchEnd = () => {
    const sw = tabSwipeRef.current;
    if (!sw.active) return;
    sw.active = false;

    if (sw.locked !== "x") return;

    const stageEl = viewRef.current?.querySelector(".screen-stage");
    const dt = performance.now() - sw.startTime;
    const dx = sw.dx;
    const shouldSwitch = Math.abs(dx) > 54 || (Math.abs(dx) > 30 && dt < 220);

    if (shouldSwitch && dx < 0 && activeNavIndex < NAV_ITEMS.length - 1) {
      if (stageEl) {
        gsap.killTweensOf(stageEl);
        gsap.set(stageEl, { x: 0, clearProps: "transform" });
      }
      navigateToTab(NAV_ITEMS[activeNavIndex + 1].id, "forward");
      return;
    }
    if (shouldSwitch && dx > 0 && activeNavIndex > 0) {
      if (stageEl) {
        gsap.killTweensOf(stageEl);
        gsap.set(stageEl, { x: 0, clearProps: "transform" });
      }
      navigateToTab(NAV_ITEMS[activeNavIndex - 1].id, "back");
      return;
    }

    if (stageEl) {
      gsap.to(stageEl, {
        x: 0,
        duration: 0.44,
        ease: "elastic.out(1, 0.7)",
        clearProps: "transform",
      });
    }
  };

  const pushOverlay = (overlayName, extra = {}) => {
    const curDepth =
      window.history.state?.depth ?? (settingsOpen ? 2 : tab === "home" ? 0 : 1);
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
    flushPendingMarks();
    if (window.history.state?.overlay === "subject") {
      window.history.back();
    } else {
      setActiveCode(null);
    }
  };

  const openSemMenu = () => {
    vibrateTap();
    if (semMenuOpen) {
      closeSemMenu();
      return;
    }
    pushOverlay("sems");
    setSemMenuOpen(true);
  };

  const closeSemMenu = () => {
    if (window.history.state?.overlay === "sems") {
      window.history.back();
    } else {
      setSemMenuOpen(false);
    }
  };

  const selectViewingSem = (semNum, jumpToMarks = false) => {
    flushPendingMarks();
    vibrateTap();
    setViewingSem(semNum);
    setActiveCode(null);
    setSearchQuery("");
    setFilter("All");
    if (semMenuOpen) closeSemMenu();
    if (jumpToMarks && tab !== "marks") {
      navigateToTab("marks");
    }
  };

  const openAccountDetails = () => {
    vibrateTap();
    const savedTarget = Number(profile.targetPointer ?? 9.0);
    const matchesPreset = POINTER_PRESETS.some((p) => p === savedTarget);

    setEditCustomPointer(matchesPreset ? "" : String(savedTarget));
    setEditForm({
      name: profile.name || "",
      rollNo: profile.rollNo || "",
      branch: normalizeBranch(profile.branch),
      currentSem: profile.currentSem || 4,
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
    closeAnimatedOverlay(
      "account",
      accountBackdropRef.current,
      accountSheetRef.current,
      () => {
        setAccountOpen(false);
        setDeleteStep(false);
        setDeleteConfirmText("");
        setDeleteError("");
      }
    );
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

  const openAdminConsole = () => {
    if (profile?.role !== "admin") return;
    vibrateTap();
    pushOverlay("admin");
    setAdminOpen(true);
  };

  const closeAdminConsole = () => {
    if (window.history.state?.overlay === "admin") {
      window.history.back();
    } else {
      setAdminOpen(false);
    }
  };


  const closePrevSemPrompt = () => {
    const finish = () => {
      setPrevSemPromptOpen(false);
      if (pendingPrivacyAfterPrevSemRef.current) {
        pendingPrivacyAfterPrevSemRef.current = false;
        setTimeout(() => setPrivacyOpen(true), 120);
      }
    };
    if (!prevSemSheetRef.current) {
      finish();
      return;
    }
    gsap.to(prevSemBackdropRef.current, { opacity: 0, duration: 0.2 });
    gsap.to(prevSemSheetRef.current, {
      y: "100%",
      duration: 0.28,
      ease: "power3.in",
      onComplete: finish,
    });
  };

  const closePrivacySheet = () => {
    vibrateTap();
    if (!privacySheetRef.current) {
      setPrivacyOpen(false);
      return;
    }
    gsap.to(privacyBackdropRef.current, { opacity: 0, duration: 0.2 });
    gsap.to(privacySheetRef.current, {
      y: "100%",
      duration: 0.28,
      ease: "power3.in",
      onComplete: () => setPrivacyOpen(false),
    });
  };


  const handleSavePrevSemSgpas = async (e) => {
    e.preventDefault();
    if (!profile || !user) return;
    vibrateTap();

    const nextSemesters = { ...(profile.semesters || {}) };
    Object.entries(prevSemValues).forEach(([semKey, rawVal]) => {
      const cleaned = String(rawVal || "").trim();
      if (!cleaned) return;
      const num = Number(cleaned);
      if (isNaN(num) || num <= 0) return;
      const clamped = Math.min(10, Math.max(0, num));
      const sNum = Number(semKey);
      const existing =
        nextSemesters[semKey] || emptySemBucket(profile.branch, sNum);
      nextSemesters[semKey] = { ...existing, manualSgpi: String(clamped) };
    });

    setProfile((prev) => ({ ...prev, semesters: nextSemesters }));
    closePrevSemPrompt();
    setDoc(
      doc(db, "users", user.uid),
      { semesters: nextSemesters },
      { mergeFields: ["semesters"] }
    ).catch(handleSyncError);
  };

  const handleSubmitBugReport = async (e) => {
    e.preventDefault();
    const trimmed = bugMessage.trim();
    if (trimmed.length < 3) {
      setBugError("Please write a short description (at least 3 characters).");
      return;
    }
    if (!navigator.onLine) {
      setBugError("You appear to be offline. Please check your internet and retry.");
      return;
    }

    const lastTs = Number(localStorage.getItem("peak_last_bug_ts") || 0);
    if (Date.now() - lastTs < 60000) {
      setBugError("Please wait a minute before sending another report.");
      return;
    }

    vibrateTap();
    setBugSending(true);
    setBugError("");

    const studentLabel = `${profile.name || "Student"} (${profile.rollNo || "N/A"})`.slice(0, 120);
    const academicLabel = `${profile.branch} · Sem ${profile.currentSem}`.slice(0, 40);
    const deviceLabel = `${window.innerWidth}x${window.innerHeight} · ${navigator.userAgent}`.slice(0, 280);

    try {
      // 1. Save in protected Firestore bugReports collection
      await addDoc(collection(db, "bugReports"), {
        uid: user.uid,
        category: String(bugCategory).slice(0, 40),
        message: trimmed.slice(0, 1000),
        student: studentLabel,
        academic: academicLabel,
        appVersion: String(APP_VERSION).slice(0, 20),
        theme: String(prefs.theme).slice(0, 16),
        device: deviceLabel,
        createdAt: serverTimestamp(),
      });

      // 2. Send Email Alert via activated FormSubmit token (no personal Gmail in code)
      const mailFields = {
        _subject: `[PEAK ${APP_VERSION}] ${bugCategory} from ${profile.name || "Student"}`,
        _template: "table",
        _captcha: "false",
        Category: bugCategory,
        Message: trimmed,
        Student: studentLabel,
        Email: profile.email || user.email || "Unknown",
        Academic: academicLabel,
        AppVersion: APP_VERSION,
        Theme: prefs.theme,
        Device: deviceLabel,
      };

      const formData = new FormData();
      Object.entries(mailFields).forEach(([k, v]) => formData.append(k, v));

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 10000);

      try {
        const res = await fetch(BUG_REPORT_AJAX_URL, {
          method: "POST",
          signal: controller.signal,
          headers: { Accept: "application/json" },
          body: formData,
        });
        const data = await res.json().catch(() => ({}));
        const ok = res.ok && (data.success === "true" || data.success === true);
        if (!ok) throw new Error("ajax_failed");
      } catch {
        // Silent fallback if AJAX fails or times out
        const frameName = `peak_mail_${Date.now()}`;
        const iframe = document.createElement("iframe");
        iframe.name = frameName;
        iframe.style.display = "none";

        const form = document.createElement("form");
        form.method = "POST";
        form.action = BUG_REPORT_FORM_URL;
        form.target = frameName;
        form.style.display = "none";

        Object.entries(mailFields).forEach(([key, value]) => {
          const input = document.createElement("input");
          input.type = "hidden";
          input.name = key;
          input.value = String(value ?? "");
          form.appendChild(input);
        });

        document.body.appendChild(iframe);
        document.body.appendChild(form);
        form.submit();
        setTimeout(() => {
          iframe.remove();
          form.remove();
        }, 4000);
      } finally {
        clearTimeout(timer);
      }

      localStorage.setItem("peak_last_bug_ts", String(Date.now()));
      setBugSent(true);
      setBugMessage("");
    } catch {
      setBugError("Couldn't send right now. Retry or open an issue on GitHub below.");
    } finally {
      setBugSending(false);
    }
  };

  const handleConfirmSignOut = async () => {
    vibrateTap();
    setSignOutOpen(false);
    try {
      localStorage.setItem(PRIVACY_AFTER_SIGNIN_KEY, "1");
    } catch {
      // ignore storage quota
    }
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

  const handleShareApp = async () => {
    vibrateTap();
    const shareData = {
      title: "PEAK — VIT Academic Tracker",
      text: "Track marks, 9-pointer targets & 75% attendance on PEAK (Tip: Add to Home Screen for full-screen app):",
      url: APP_SHARE_URL,
    };



    if (navigator.share) {
      try {
        await navigator.share(shareData);
        return;
      } catch (err) {
        if (err?.name === "AbortError") return;
      }
    }

    try {
      await navigator.clipboard.writeText(APP_SHARE_URL);
      setShareToast("Link copied to clipboard!");
      setTimeout(() => setShareToast(""), 2400);
    } catch {
      window.open(APP_SHARE_URL, "_blank", "noopener,noreferrer");
    }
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
    const chosenSem = Number(sem) || 1;
    const chosenBranch = normalizeBranch(branch);
    const initialSubjects = buildBranchSemSubjects(chosenBranch, chosenSem);

    const initialSemesters = {
      [String(chosenSem)]: {
        ...emptySemBucket(chosenBranch, chosenSem),
        subjects: initialSubjects,
      },
    };

    const newProfile = {
      uid: user.uid,
      name: fullName.trim() || user.displayName || "Student",
      email: user.email,
      photoURL: user.photoURL,
      rollNo: rollNo.trim(),
      branch: chosenBranch,
      currentSem: chosenSem,
      targetPointer: Number(targetPointer) || 9.0,
      role: "student",
      subjects: initialSubjects,
      semesters: initialSemesters,
    };

    await setDoc(doc(db, "users", user.uid), newProfile);
    setProfile(newProfile);
    setViewingSem(chosenSem);

    try {
      localStorage.removeItem(PRIVACY_AFTER_SIGNIN_KEY);
    } catch {
      // ignore
    }

    if (chosenSem > 1) {
      const blankMap = {};
      for (let i = 1; i < chosenSem; i += 1) blankMap[String(i)] = "";
      setPrevSemValues(blankMap);
      pendingPrivacyAfterPrevSemRef.current = true;
      setPrevSemPromptOpen(true);
    } else {
      setPrivacyOpen(true);
    }
  };

  const handleUpdateProfile = (e) => {
    e.preventDefault();
    const cur = profileRef.current;
    if (!cur || !user) return;
    const nextSem = Number(editForm.currentSem) || 1;
    const nextBranch = normalizeBranch(editForm.branch);
    const nextKey = String(nextSem);
    const nextSemesters = { ...(cur.semesters || {}) };
    const branchChanged = nextBranch !== normalizeBranch(cur.branch);
    const semNeedsInit = !nextSemesters[nextKey] || editForm.resetSubjects;

    if (branchChanged) {
      Object.keys(nextSemesters).forEach((k) => {
        const sNum = Number(k);
        if (!Number.isFinite(sNum) || sNum < 1 || sNum > 8) return;
        nextSemesters[k] = {
          ...(nextSemesters[k] || emptySemBucket(nextBranch, sNum)),
          subjects: buildBranchSemSubjects(nextBranch, sNum),
        };
      });
    }

    if (semNeedsInit) {
      nextSemesters[nextKey] = {
        ...(nextSemesters[nextKey] || emptySemBucket(nextBranch, nextSem)),
        subjects: buildBranchSemSubjects(nextBranch, nextSem),
      };
    }

    const baseFields = {
      name: editForm.name.trim() || cur.name,
      rollNo: editForm.rollNo.trim(),
      branch: nextBranch,
      currentSem: nextSem,
      targetPointer: Number(editForm.targetPointer) || 9.0,
      subjects: nextSemesters[nextKey].subjects || [],
    };

    const nextProfile = { ...cur, ...baseFields, semesters: nextSemesters };
    const cloudPatch = branchChanged
      ? { ...baseFields, semesters: nextSemesters }
      : semNeedsInit
        ? { ...baseFields, semesters: { [nextKey]: nextSemesters[nextKey] } }
        : baseFields;
    const mergeFields = branchChanged
      ? [...Object.keys(baseFields), "semesters"]
      : semNeedsInit
        ? [...Object.keys(baseFields), `semesters.${nextKey}`]
        : Object.keys(baseFields);

    profileRef.current = nextProfile;
    setProfile(nextProfile);
    setViewingSem(nextSem);
    closeAccountSheet();

    setDoc(doc(db, "users", user.uid), cloudPatch, { mergeFields }).catch(
      handleSyncError
    );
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

  const updateMark = (code, fieldOrPatch, value) => {
    const cur = profileRef.current;
    if (!cur || !user) return;
    const key = String(viewingSem);
    const existing = cur.semesters?.[key];
    const currentSubs =
      existing && Array.isArray(existing.subjects) && existing.subjects.length > 0
        ? existing.subjects
        : buildBranchSemSubjects(cur.branch, viewingSem);

    const patch =
      typeof fieldOrPatch === "object" && fieldOrPatch !== null
        ? fieldOrPatch
        : { [fieldOrPatch]: value };

    const updated = currentSubs.map((s) =>
      s.code === code ? { ...s, ...patch } : s
    );

    const baseBucket = {
      ...emptySemBucket(cur.branch, viewingSem),
      ...(existing || {}),
      subjects: updated,
    };

    const isCurrent = Number(viewingSem) === Number(cur.currentSem);
    const nextProfile = {
      ...cur,
      semesters: { ...(cur.semesters || {}), [key]: baseBucket },
      ...(isCurrent ? { subjects: updated } : {}),
    };

    const cloudPatch = {
      semesters: { [key]: { subjects: updated } },
      ...(isCurrent ? { subjects: updated } : {}),
    };
    const mergeFields = isCurrent
      ? [`semesters.${key}.subjects`, "subjects"]
      : [`semesters.${key}.subjects`];

    profileRef.current = nextProfile;
    setProfile(nextProfile);
    pendingMarkPatchRef.current = {
      semKey: key,
      subjects: updated,
      isCurrent,
      cloudPatch,
      mergeFields,
    };
    if (markSaveTimerRef.current) clearTimeout(markSaveTimerRef.current);
    markSaveTimerRef.current = setTimeout(() => {
      flushPendingMarks();
    }, 600);
  };

  const addQuickReminder = async (item) => {
    const existing = Array.isArray(activeSemBucket.deadlines)
      ? activeSemBucket.deadlines
      : [];
    await saveSemPatch(viewingSem, { deadlines: [...existing, item] });
  };

  const filteredSubjects = subjects.filter((s) => {
    const matchesSearch = s.name.toLowerCase().includes(searchQuery.toLowerCase());
    if (!matchesSearch) return false;
    if (filter === "All") return true;
    if (filter === "Theory") return s.mode === "Theory";
    if (filter === "Labs") return s.mode === "Lab";
    if (filter === "Projects") return s.mode === "Project";
    return true;
  });




  // ====== END OF PART 1 — PASTE PART 2 RIGHT BELOW THIS LINE ======

  if (isMobileDevice && !isInstalledApp) {
    return (
      <InstallGate
        installPrompt={installPrompt}
        installedInBrowser={installedInBrowser}
        onInstallAccepted={() => {
          window.__peakInstallPrompt = null;
          setInstalledInBrowser(true);
          setInstallPrompt(null);
          try {
            localStorage.setItem("peak_pwa_installed_v1", "1");
          } catch {
            // ignore
          }
        }}
        onResetInstalled={() => {
          try {
            localStorage.removeItem("peak_pwa_installed_v1");
          } catch {
            // ignore
          }
          setInstalledInBrowser(false);
          window.location.reload();
        }}
      />
    );
  }

  if (loading) {
    return <SkeletonLoader />;
  }

  // 1. Login Screen
  if (!user) {
    return (
      <div className="min-h-screen relative flex items-center justify-center p-6 handoff-reveal">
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
              onMouseMove={(e) => attachMagnetic(e.currentTarget, e)}
              onMouseLeave={(e) => resetMagnetic(e.currentTarget)}
              onClick={handleLogin}
              className="magnetic-btn mt-8 w-full btn-primary font-semibold h-12 px-4 rounded-full text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              Continue with Google <ArrowUpRight size={16} />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 2. Onboarding Screen (MDM Removed — Hick's Law Clean Setup)
  // 1.5 Offline / Connection Error Guard (Prevents accidental onboarding overwrite)
  if (!profile && profileLoadError) {
    return (
      <div className="min-h-screen relative flex items-center justify-center p-6 handoff-reveal">
        <div className="liquid-ambient" />
        <div className="relative z-10 w-full max-w-sm glass-card rounded-[32px] p-7 text-center space-y-5">
          <div className="space-y-2">
            <h1 className="font-display text-2xl font-bold text-theme">
              {profileLoadError === "offline"
                ? "You're offline"
                : "Couldn't load profile"}
            </h1>
            <p className="text-xs text-theme-sub leading-relaxed">
              {profileLoadError === "offline"
                ? "Connect to the internet once so PEAK can sync your saved data to this device."
                : "Something went wrong while fetching your academic data. Retry in a moment."}
            </p>
          </div>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="w-full btn-primary font-semibold h-12 rounded-full text-sm cursor-pointer active:scale-[0.98] transition"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="min-h-screen relative flex items-center justify-center p-4 py-10 handoff-reveal">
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
              placeholder="Full name"
              className="w-full glass-input rounded-2xl px-4 py-3 text-sm text-theme placeholder:text-theme-muted outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs text-theme-sub">Roll Number</label>
            <input
              required
              type="text"
              value={rollNo}
              onChange={(e) => setRollNo(e.target.value)}
              placeholder="Roll number"
              className="w-full glass-input rounded-2xl px-4 py-3 text-sm text-theme placeholder:text-theme-muted outline-none"
            />
          </div>

          <div className="space-y-2">
            <label className="text-xs text-theme-sub">Branch</label>
            <div className="grid grid-cols-5 gap-1.5">
              {BRANCH_LIST.map((b) => (
                <button
                  key={b}
                  type="button"
                  onClick={() => {
                    vibrateTap();
                    setBranch(b);
                  }}
                  className={`h-11 rounded-xl text-xs font-mono font-semibold transition-all duration-200 cursor-pointer ${branch === b ? "btn-primary" : "glass-input text-theme-sub"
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
                  onClick={() => {
                    vibrateTap();
                    setSem(s);
                  }}
                  className={`h-11 rounded-xl text-xs font-mono font-semibold transition-all duration-200 cursor-pointer ${sem === s ? "btn-primary" : "glass-input text-theme-sub"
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
                {formatPointer(targetPointer)} SGPA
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
                      vibrateTap();
                      setTargetPointer(String(p));
                      setCustomPointer("");
                    }}
                    className={`h-11 rounded-xl text-xs font-mono font-semibold transition-all duration-200 cursor-pointer ${isSelected ? "btn-primary" : "glass-input text-theme-sub"
                      }`}
                  >
                    {p}
                  </button>
                );
              })}
            </div>
            <div className="glass-input rounded-2xl px-4 py-2.5 flex items-center justify-between gap-3">
              <span className="text-[11px] text-theme-sub shrink-0">Custom Target</span>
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
                placeholder="Enter SGPA"
                className="w-full text-right bg-transparent text-xs font-mono text-theme placeholder:opacity-40 outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            onMouseMove={(e) => attachMagnetic(e.currentTarget, e)}
            onMouseLeave={(e) => resetMagnetic(e.currentTarget)}
            className="magnetic-btn w-full btn-primary font-semibold h-12 rounded-full text-sm cursor-pointer"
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
  const activeFilterIdx = FILTER_OPTIONS.indexOf(filter);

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
        ? `Semester ${viewingSem} · ${subjects.length} subjects`
        : tab === "attendance"
          ? `Semester ${viewingSem} · Daily check-in & 75% radar`
          : tab === "stats"
            ? "All 8 semesters · CGPA curve & comparison"
            : "Your live academic pass & account";

  const mailtoFallbackHref = `${CREATOR_GITHUB_URL}/issues/new?template=bug_report.md&title=${encodeURIComponent(
    `[Bug] ${bugCategory}: `
  )}`;

  // 3. Main Liquid Glass App Shell (Skeleton Handoff + Stage the Focus)
  return (
    <div
      ref={appShellRef}
      className="peak-app-shell min-h-screen text-theme pb-36 relative"
    >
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

      {/* Backdrop for Origin-Aware Semester Menu */}
      {semMenuOpen && (
        <div
          onClick={closeSemMenu}
          className="fixed inset-0 z-30"
          aria-hidden="true"
        />
      )}

      {/* Stage-the-Focus Wrapper */}
      <div className={`stage-focus-content ${anySheetOpen ? "is-staged" : ""}`}>
        {/* Two-Stage Collapsing Header */}
        <div
          ref={headerBarRef}
          className="collapsing-header-shell sticky top-0 z-40 max-w-md mx-auto px-4"
        >
          <div className="relative h-12 flex items-center justify-between">
            {settingsOpen ? (
              <button
                onClick={closeSettings}
                aria-label="Go back"
                className="relative z-20 w-10 h-10 rounded-full glass-card flex items-center justify-center text-theme active:scale-90 transition cursor-pointer"
              >
                <ChevronLeft size={19} />
              </button>
            ) : (
              <div className="relative z-30">
                <button
                  onClick={openSemMenu}
                  className="collapsing-top-pill glass-card rounded-full px-3.5 h-9 text-xs font-medium text-theme tracking-wide inline-flex items-center gap-1.5 cursor-pointer active:scale-[0.97]"
                >
                  <span>
                    {profile.branch} <span className="text-theme-muted mx-0.5">·</span>{" "}
                    Sem {viewingSem}
                  </span>
                  {isViewingArchive && (
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                  )}
                  <ChevronDown
                    size={13}
                    className={`text-theme-muted transition-transform duration-300 ${semMenuOpen ? "rotate-180" : ""
                      }`}
                  />
                </button>

                {/* Origin-Aware Semester Switcher Menu (Pops directly from Top-Left Pill) */}
                {semMenuOpen && (
                  <div className="origin-menu-panel absolute left-0 top-11 w-[268px] glass-sheet rounded-[24px] p-3 border border-[var(--sheet-border)] shadow-2xl">
                    <div className="flex items-center justify-between px-1.5 pb-2">
                      <span className="text-[11px] font-mono uppercase tracking-wider text-theme-sub">
                        Switch Semester
                      </span>
                      <span className="text-[10px] font-mono text-theme-muted">
                        S1 – S8
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5">
                      {semSummaries.map((s) => {
                        const isViewing = s.sem === viewingSem;
                        const isCurrent = s.sem === profile.currentSem;
                        return (
                          <button
                            key={s.sem}
                            type="button"
                            onClick={() => selectViewingSem(s.sem)}
                            className={`rounded-2xl px-3 py-2.5 text-left transition-all cursor-pointer active:scale-[0.96] ${isViewing ? "btn-primary" : "glass-input text-theme"
                              }`}
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-display text-xs font-bold">
                                Sem {s.sem}
                              </span>
                              <span
                                className={`font-mono text-[11px] font-bold ${isViewing ? "opacity-90" : "text-theme-sub"
                                  }`}
                              >
                                {s.effectiveSgpi !== null
                                  ? s.effectiveSgpi.toFixed(2)
                                  : "--"}
                              </span>
                            </div>
                            <p
                              className={`text-[9px] font-mono mt-0.5 truncate ${isViewing ? "opacity-75" : "text-theme-muted"
                                }`}
                            >
                              {isCurrent
                                ? "Current"
                                : s.source === "marks"
                                  ? `${s.gradedSubjects}/${s.subjectCount} graded`
                                  : s.source === "quick"
                                    ? "Quick SGPA"
                                    : `${s.subjectCount} subjects`}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            <h1
              className={`pointer-events-none absolute left-0 top-2 z-10 font-display text-[32px] leading-none font-bold tracking-tight text-theme whitespace-nowrap ${settingsOpen ? "collapsing-title-settings" : "collapsing-title-main"
                }`}
            >
              <KineticText
                text={headerTitle}
                triggerKey={`ht-${settingsOpen ? "settings" : tab}-${viewingSem}`}
                nowrap
              />
            </h1>

            {settingsOpen ? (
              <button
                onClick={() => updatePref("theme", isDark ? "light" : "dark")}
                aria-label="Quick toggle theme"
                className="relative z-20 w-10 h-10 rounded-full glass-card flex items-center justify-center text-theme active:scale-90 transition cursor-pointer"
              >
                <span className="icon-blur-swap w-4 h-4">
                  <span
                    className={`icon-blur-layer ${isDark ? "is-active" : "is-inactive"}`}
                  >
                    <Moon size={16} />
                  </span>
                  <span
                    className={`icon-blur-layer ${!isDark ? "is-active" : "is-inactive"}`}
                  >
                    <Sun size={16} />
                  </span>
                </span>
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
                className="collapsing-top-right relative z-20 w-10 h-10 rounded-full overflow-hidden glass-card flex items-center justify-center text-xs font-bold cursor-pointer active:scale-95 transition"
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
        <main
          ref={viewRef}
          onTouchStart={handleStageTouchStart}
          onTouchMove={handleStageTouchMove}
          onTouchEnd={handleStageTouchEnd}
          onTouchCancel={handleStageTouchEnd}
          className="swipe-tab-stage elastic-scroll-stage relative z-10 max-w-md mx-auto px-4 pt-[46px]"
        >
          <div className="screen-stage space-y-5">
            <p className="collapsing-subtitle text-xs text-theme-sub">
              <span
                key={`hs-${settingsOpen ? "settings" : tab}-${viewingSem}`}
                className="kinetic-sub-enter"
              >
                {headerSubtitle}
              </span>
            </p>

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
                        <div className="w-10 h-10 rounded-full glass-input flex items-center justify-center shrink-0 text-theme">
                          <span className="icon-blur-swap w-4 h-4">
                            <span
                              className={`icon-blur-layer ${isDark ? "is-active" : "is-inactive"
                                }`}
                            >
                              <Moon size={16} />
                            </span>
                            <span
                              className={`icon-blur-layer ${!isDark ? "is-active" : "is-inactive"
                                }`}
                            >
                              <Sun size={16} />
                            </span>
                          </span>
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
                        <div className="w-10 h-10 rounded-full glass-input flex items-center justify-center shrink-0 text-theme">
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
                        <div className="w-10 h-10 rounded-full glass-input flex items-center justify-center shrink-0 text-theme">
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
                        <div className="w-10 h-10 rounded-full glass-input flex items-center justify-center shrink-0 text-theme">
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
                        <div className="w-10 h-10 rounded-full glass-input flex items-center justify-center shrink-0 text-theme">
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
                            className={`h-10 rounded-xl text-xs font-semibold cursor-pointer transition-all ${prefs.defaultTab === opt.id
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
                        <div className="w-10 h-10 rounded-full glass-input flex items-center justify-center shrink-0 text-theme">
                          <UserCog size={16} />
                        </div>
                        <div className="text-left min-w-0">
                          <span className="text-sm font-semibold text-theme block">
                            Account Details
                          </span>
                          <span className="text-[11px] text-theme-sub">
                            Edit profile, branch, semester or delete account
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
                        <div className="w-10 h-10 rounded-full glass-input flex items-center justify-center shrink-0 text-theme">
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
                      type="button"
                      onClick={handleShareApp}
                      className="w-full px-4 py-4 flex items-center justify-between gap-3 glass-card-interactive transition cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-full glass-input flex items-center justify-center shrink-0 text-emerald-500">
                          <Share2 size={16} />
                        </div>
                        <div className="text-left min-w-0">
                          <span className="text-sm font-semibold text-theme block">
                            Share PEAK
                          </span>
                          <span
                            className={`text-[11px] ${shareToast
                              ? "text-emerald-500 font-medium"
                              : "text-theme-sub"
                              }`}
                          >
                            {shareToast || "Send app link to your friends"}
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
                        <div className="w-10 h-10 rounded-full glass-input flex items-center justify-center shrink-0 text-theme">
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
                        <div className="w-10 h-10 rounded-full glass-input flex items-center justify-center shrink-0 text-theme">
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
                        <div className="w-10 h-10 rounded-full glass-input flex items-center justify-center shrink-0 text-theme-sub">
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
                TAB 1: HOME (Live Lecture Monitor + T-Minus)
                ================================================= */}
            {!settingsOpen &&
              tab === "home" &&
              globalConfig.notice?.active &&
              dismissedNoticeId !== globalConfig.notice.id &&
              (() => {
                const tone = globalConfig.notice.tone || "info";
                const noticeText = [
                  globalConfig.notice.title,
                  globalConfig.notice.message,
                ]
                  .filter(Boolean)
                  .join(" — ");
                const durationSec = Math.max(
                  16,
                  Math.min(36, Math.round(noticeText.length * 0.34))
                );

                const toneStyle =
                  tone === "warn"
                    ? {
                      bar: "border-rose-500/30 bg-rose-500/10",
                      dot: "bg-rose-500",
                      tag: "text-rose-400",
                      label: "ALERT",
                    }
                    : tone === "emerald"
                      ? {
                        bar: "border-emerald-500/30 bg-emerald-500/10",
                        dot: "bg-emerald-500",
                        tag: "text-emerald-400",
                        label: "UPDATE",
                      }
                      : {
                        bar: "border-indigo-500/30 bg-indigo-500/10",
                        dot: "bg-indigo-400",
                        tag: "text-indigo-400",
                        label: "NOTICE",
                      };

                return (
                  <div
                    className={`soothe-enter broadcast-ticker-bar glass-card rounded-full h-9 pl-3 pr-1.5 flex items-center gap-2 border overflow-hidden ${toneStyle.bar}`}
                  >
                    {/* Left Pulsing Tag */}
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="relative flex h-1.5 w-1.5">
                        <span
                          className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${toneStyle.dot}`}
                        />
                        <span
                          className={`relative inline-flex rounded-full h-1.5 w-1.5 ${toneStyle.dot}`}
                        />
                      </span>
                      <span
                        className={`text-[9px] font-mono font-bold tracking-wider ${toneStyle.tag}`}
                      >
                        {toneStyle.label}
                      </span>
                    </div>

                    {/* Seamless Slow-Scrolling Strip */}
                    <div className="flex-1 min-w-0 overflow-hidden broadcast-ticker-mask">
                      <div
                        className="broadcast-ticker-track"
                        style={{ animationDuration: `${durationSec}s` }}
                      >
                        {[0, 1].map((half) => (
                          <div key={half} className="flex items-center shrink-0">
                            {[0, 1, 2].map((rep) => (
                              <span
                                key={`${half}-${rep}`}
                                className="inline-flex items-center text-[11px] font-medium text-theme whitespace-nowrap"
                              >
                                <span>{noticeText}</span>
                                <span className="mx-4 opacity-35 font-mono">•</span>
                              </span>
                            ))}
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Compact Dismiss Button */}
                    <button
                      type="button"
                      onClick={() => {
                        vibrateTap();
                        setDismissedNoticeId(globalConfig.notice.id);
                      }}
                      aria-label="Dismiss notice"
                      className="w-6 h-6 rounded-full flex items-center justify-center text-theme-muted hover:text-theme shrink-0 cursor-pointer transition"
                    >
                      <X size={12} />
                    </button>
                  </div>
                );
              })()}

            {!settingsOpen && tab === "home" && (
              <HomeTab
                viewingSem={viewingSem}
                subjects={subjects}
                timetable={activeSemBucket.timetable}
                attendanceLogs={activeSemBucket.attendanceLogs}
                attendanceMeta={activeSemBucket.attendanceMeta}
                deadlines={activeSemBucket.deadlines}
                collegeHolidays={globalConfig?.holidays || []}
                onNavigateTab={navigateToTab}
                onSaveSemPatch={(patch) => saveSemPatch(viewingSem, patch)}
                onVibrate={vibrateTap}
              />
            )}

            {/* =================================================
                TAB 2: MARKS (Color-Alive Cards + Sem Overview)
                ================================================= */}
            {!settingsOpen && tab === "marks" && (() => {
              let gradedTotal = 0;
              let internalsEntered = 0;
              let totalAssgDone = 0;
              let totalAssgSlots = 0;

              subjects.forEach((s) => {
                const st = calcSubjectStats(s);
                if (st.grade !== "-") gradedTotal += 1;
                if (s.isaDirect !== "" || s.mse1 !== "" || s.mse2 !== "") {
                  internalsEntered += 1;
                }
                if (s.mode !== "Project" && Number(s.isaMax) > 0) {
                  totalAssgSlots += 11;
                  totalAssgDone += calcAssignmentStats(s.assignments, s.isaMax).doneCount;
                }
              });

              const trackPct =
                subjects.length > 0
                  ? Math.round((internalsEntered / subjects.length) * 100)
                  : 0;

              return (
                <div className="space-y-4">
                  {/* Sem Marks Overview Card (Matches Stats & Attendance Visual Energy) */}
                  <div
                    style={{ borderColor: "rgba(56, 189, 248, 0.22)" }}
                    className="soothe-enter glass-card hero-live-surface rounded-[26px] p-5 space-y-3"
                  >
                    <div className="hero-marks-ribbon" aria-hidden="true" />
                    <div className="hero-marks-glow" aria-hidden="true" />

                    <div className="relative z-10 space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-[11px] text-theme-sub">
                            {sgpiStr ? `Sem ${viewingSem} SGPA` : `Sem ${viewingSem} Progress`}
                          </p>
                          <div className="reveal-mask mt-0.5">
                            <div
                              key={`marks-hero-${viewingSem}-${sgpiStr ?? internalsEntered}`}
                              className="reveal-mask-inner items-baseline gap-1"
                            >
                              {sgpiStr ? (
                                <>
                                  <span className="font-display text-4xl font-bold tabular-nums text-theme">
                                    {sgpiStr.split(".")[0]}
                                  </span>
                                  <span className="font-display text-xl font-bold text-theme-sub">
                                    .{sgpiStr.split(".")[1]}
                                  </span>
                                </>
                              ) : (
                                <>
                                  <span className="font-display text-4xl font-bold tabular-nums text-theme">
                                    {internalsEntered}
                                  </span>
                                  <span className="font-display text-xl font-bold text-theme-sub">
                                    /{subjects.length}
                                  </span>
                                  <span className="text-xs text-theme-sub ml-1">
                                    tracked
                                  </span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-col items-end gap-1.5 shrink-0">
                          <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/25 text-emerald-500 tabular-nums">
                            Goal {formatPointer(profile.targetPointer)}
                          </span>
                          {totalAssgDone > 0 && (
                            <span className="text-[11px] text-theme-sub tabular-nums">
                              {totalAssgDone}/{totalAssgSlots} assignments
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="h-1.5 w-full rounded-full overflow-hidden glass-input">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${gradedTotal > 0 ? Math.round((gradedTotal / subjects.length) * 100) : trackPct}%`,
                            background: "linear-gradient(90deg, #38bdf8, #10b981)",
                          }}
                        />
                      </div>

                      <div className="flex items-center justify-between text-[11px] tabular-nums">
                        <span className="text-sky-400 font-medium">
                          {gradedTotal > 0
                            ? `${gradedTotal}/${subjects.length} final graded`
                            : internalsEntered > 0
                              ? `${internalsEntered} ${internalsEntered === 1 ? "subject" : "subjects"} with internals`
                              : "Tap any subject to log internals"}
                        </span>
                        <span className="text-theme-muted">VIT Scale</span>
                      </div>
                    </div>
                  </div>

                  {/* Search Expand Bar */}
                  <div className="soothe-enter glass-card search-expand-pill rounded-full px-4 h-11 flex items-center gap-2.5">
                    <Search size={16} className="text-theme-sub shrink-0" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search subjects"
                      className="w-full bg-transparent text-xs text-theme placeholder:text-theme-muted outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        vibrateTap();
                        setSearchQuery("");
                      }}
                      aria-label="Clear search"
                      className={`w-7 h-7 rounded-full glass-input flex items-center justify-center text-theme-sub shrink-0 cursor-pointer transition-all duration-200 ${searchQuery
                        ? "opacity-100 scale-100 blur-0"
                        : "opacity-0 scale-75 blur-[3px] pointer-events-none"
                        }`}
                    >
                      <X size={13} />
                    </button>
                  </div>

                  {/* Tap Pill Glide Filter Control */}
                  <div className="soothe-enter glass-card glide-pill-track grid-cols-4">
                    <div
                      className="glide-pill-thumb"
                      style={{
                        width: "calc((100% - 8px) / 4)",
                        transform: `translate3d(${activeFilterIdx * 100}%, 0, 0)`,
                      }}
                    />
                    {FILTER_OPTIONS.map((f) => {
                      const isActive = filter === f;
                      return (
                        <button
                          key={f}
                          type="button"
                          onClick={() => {
                            vibrateTap();
                            setFilter(f);
                          }}
                          className="relative z-10 h-9 rounded-full text-xs font-semibold cursor-pointer transition-colors duration-200"
                          style={{
                            color: isActive
                              ? "var(--btn-primary-text)"
                              : "var(--text-secondary)",
                          }}
                        >
                          {f}
                        </button>
                      );
                    })}
                  </div>

                  {filteredSubjects.length === 0 ? (
                    <div className="soothe-enter glass-card rounded-[24px] p-7 text-center space-y-1.5">
                      <p className="text-sm font-semibold text-theme">
                        No matching subjects
                      </p>
                      <p className="text-xs text-theme-sub">
                        Try clearing your search or filter.
                      </p>
                    </div>
                  ) : (
                    <div className="soothe-enter space-y-2">
                      {filteredSubjects.map((sub, idx) => {
                        const st = calcSubjectStats(sub);
                        const assg = calcAssignmentStats(sub.assignments, sub.isaMax);
                        const hasInt =
                          sub.isaDirect !== "" || sub.mse1 !== "" || sub.mse2 !== "";
                        const intMax = sub.isaMax + sub.mseMax;
                        const fillPct =
                          st.grade !== "-"
                            ? Math.min(100, st.pct)
                            : hasInt && intMax > 0
                              ? Math.min(100, Math.round((st.internalTotal / intMax) * 100))
                              : 0;

                        const cardTint =
                          st.grade === "O"
                            ? {
                              background: "rgba(16, 185, 129, 0.08)",
                              borderColor: "rgba(16, 185, 129, 0.24)",
                            }
                            : st.grade === "A"
                              ? {
                                background: "rgba(56, 189, 248, 0.08)",
                                borderColor: "rgba(56, 189, 248, 0.24)",
                              }
                              : hasInt
                                ? { borderColor: "rgba(56, 189, 248, 0.16)" }
                                : undefined;

                        const barColor =
                          st.grade === "O"
                            ? "#10b981"
                            : st.grade === "A"
                              ? "#38bdf8"
                              : st.grade !== "-"
                                ? "#f59e0b"
                                : "#38bdf8";

                        return (
                          <button
                            key={`${filter}-${sub.code}`}
                            onClick={() => openSubjectSheet(sub.code)}
                            style={{ ...cardTint, "--k-i": Math.min(idx, 8) }}
                            className="kinetic-list-item w-full text-left glass-card glass-card-interactive active:scale-[0.985] rounded-2xl p-4 space-y-2.5 cursor-pointer"
                          >
                            <div className="flex items-center justify-between gap-3">
                              <div className="min-w-0">
                                <p className="text-sm font-semibold text-theme truncate">
                                  {sub.name}
                                </p>
                                <div className="flex items-center flex-wrap gap-1.5 mt-1 text-[11px] tabular-nums text-theme-sub">
                                  <span>{sub.mode}</span>
                                  {assg.doneCount > 0 && (
                                    <span className="text-emerald-500 font-medium">
                                      · A {assg.doneCount}/11
                                    </span>
                                  )}
                                  {hasInt ? (
                                    <span>
                                      · Int {st.internalTotal}/{intMax}
                                    </span>
                                  ) : (
                                    assg.doneCount === 0 && (
                                      <span className="text-theme-muted">
                                        · Tap to log
                                      </span>
                                    )
                                  )}
                                </div>
                              </div>

                              <div className="shrink-0">
                                {st.grade !== "-" ? (
                                  <span
                                    className={`text-xs font-semibold tabular-nums px-3 py-1.5 rounded-full ${st.grade === "O"
                                      ? "bg-emerald-500/15 text-emerald-500"
                                      : st.grade === "A"
                                        ? "bg-sky-500/15 text-sky-400"
                                        : "bg-amber-500/15 text-amber-500"
                                      }`}
                                  >
                                    {st.grade} · {st.pct}%
                                  </span>
                                ) : hasInt && st.needForA !== null ? (
                                  <span className="text-[11px] font-semibold tabular-nums px-2.5 py-1 rounded-full bg-sky-500/15 text-sky-400">
                                    9-Pt: {st.needForA}/{sub.eseMax}
                                  </span>
                                ) : (
                                  <span className="text-xs font-medium px-3 py-1 rounded-full glass-input text-theme-sub">
                                    Add
                                  </span>
                                )}
                              </div>
                            </div>

                            {fillPct > 0 && (
                              <div
                                className="h-1 w-full rounded-full overflow-hidden"
                                style={{ backgroundColor: "var(--divider)" }}
                              >
                                <div
                                  className="h-full rounded-full transition-all duration-500"
                                  style={{
                                    width: `${fillPct}%`,
                                    backgroundColor: barColor,
                                  }}
                                />
                              </div>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })()}

            {/* =================================================
                TAB 3: ATTENDANCE
                ================================================= */}
            {!settingsOpen && tab === "attendance" && (
              <div className="soothe-enter">
                <AttendanceTab
                  subjects={subjects}
                  timetable={activeSemBucket.timetable}
                  attendanceLogs={activeSemBucket.attendanceLogs}
                  attendanceMeta={activeSemBucket.attendanceMeta}
                  collegeHolidays={globalConfig?.holidays || []}
                  viewingSem={viewingSem}
                  onSaveSemPatch={(patch) => saveSemPatch(viewingSem, patch)}
                  onVibrate={vibrateTap}
                />
              </div>
            )}

            {/* =================================================
                TAB 4: STATS & CGPA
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
                onVibrate={vibrateTap}
              />
            )}

            {/* =================================================
                TAB 5: PROFILE (Velocity Tilt ID Card + Liquid Heart)
                ================================================= */}
            {!settingsOpen && tab === "profile" && (
              <div className="space-y-4">
                {/* 3D Velocity Tilt + 180-Degree Flip Student ID Card */}
                <div
                  ref={idTiltRef}
                  onPointerMove={handleIdPointerMove}
                  onPointerLeave={handleIdPointerLeave}
                  onPointerCancel={handleIdPointerLeave}
                  onClick={() => {
                    vibrateTap();
                    setIdFlipped((f) => !f);
                  }}
                  className="soothe-enter velocity-tilt-wrap flip-scene cursor-pointer select-none"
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
                            {[
                              3, 1, 2, 4, 1, 2, 3, 1, 4, 2, 1, 3, 2, 1, 4, 2, 3, 1, 2,
                            ].map((w, idx) => (
                              <span
                                key={idx}
                                className="h-full rounded-[1px]"
                                style={{
                                  width: `${w}px`,
                                  backgroundColor: "var(--barcode-bar)",
                                }}
                              />
                            ))}
                          </div>
                          <span className="text-[10px] font-mono tracking-[0.22em] text-theme-sub mt-2">
                            {profile.rollNo || "VIT-PEAK"}
                          </span>
                        </div>

                        <div className="w-full flex items-center justify-between text-[10px] font-mono text-theme-sub">
                          <span>TARGET {formatPointer(profile.targetPointer)}</span>
                          <span>
                            {profile.branch} · SEM {profile.currentSem}
                          </span>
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
                      <div className="w-9 h-9 rounded-full bg-sky-500/15 border border-sky-500/25 text-sky-500 flex items-center justify-center shrink-0">
                        <Settings size={16} />
                      </div>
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
                      <div className="w-9 h-9 rounded-full bg-violet-500/15 border border-violet-500/25 text-violet-500 flex items-center justify-center shrink-0">
                        <UserCog size={16} />
                      </div>
                      <div className="text-left">
                        <span className="text-sm font-semibold text-theme block">
                          Account Details
                        </span>
                        <span className="text-[11px] text-theme-sub">
                          Edit info, branch, semester or delete account
                        </span>
                      </div>
                    </div>
                    <ChevronRight size={16} className="text-theme-muted" />
                  </button>

                  <div className="w-full glass-card rounded-2xl px-4 py-4 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 border transition-colors ${isPushEnabled
                            ? "bg-teal-500/15 border-teal-500/25 text-teal-400"
                            : "glass-input text-theme-sub"
                          }`}
                      >
                        <Bell size={16} />
                      </div>
                      <div className="text-left min-w-0">
                        <span className="text-sm font-semibold text-theme block">
                          Push Notifications
                        </span>
                        <span
                          className={`text-[11px] block leading-snug ${pushStatus.text
                            ? pushStatus.error
                              ? "text-rose-400 font-medium"
                              : "text-emerald-500 font-medium"
                            : "text-theme-sub"
                            }`}
                        >
                          {pushStatus.text ||
                            (pushBusy
                              ? "Updating alerts..."
                              : isPushEnabled
                                ? "Active on this device"
                                : "Get college holidays & instant updates")}
                        </span>
                      </div>
                    </div>
                    <PeakToggle
                      checked={isPushEnabled}
                      onChange={handleTogglePush}
                      label="Toggle push notifications"
                    />
                  </div>


                  <button
                    onClick={openBugReport}
                    className="w-full glass-card glass-card-interactive active:scale-[0.99] rounded-2xl px-4 py-4 flex items-center justify-between cursor-pointer"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full bg-amber-500/15 border border-amber-500/25 text-amber-500 flex items-center justify-center shrink-0">
                        <Bug size={16} />
                      </div>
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

                  <button
                    type="button"
                    onClick={handleShareApp}
                    className="w-full glass-card glass-card-interactive active:scale-[0.99] rounded-2xl px-4 py-4 flex items-center justify-between cursor-pointer"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full bg-emerald-500/15 border border-emerald-500/25 text-emerald-500 flex items-center justify-center shrink-0">
                        <Share2 size={16} />
                      </div>
                      <div className="text-left">
                        <span className="text-sm font-semibold text-theme block">
                          Share PEAK
                        </span>
                        <span
                          className={`text-[11px] ${shareToast
                            ? "text-emerald-500 font-medium"
                            : "text-theme-sub"
                            }`}
                        >
                          {shareToast || "Send app link to your friends"}
                        </span>
                      </div>
                    </div>
                    <ChevronRight size={16} className="text-theme-muted" />
                  </button>

                  {isAdmin && (
                    <button
                      type="button"
                      onClick={openAdminConsole}
                      className="w-full glass-card glass-card-interactive active:scale-[0.99] rounded-2xl px-4 py-4 flex items-center justify-between gap-3 text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-full bg-indigo-500/15 border border-indigo-500/25 text-indigo-400 flex items-center justify-center shrink-0">
                          <Shield size={16} />
                        </div>
                        <div className="min-w-0">
                          <span className="text-sm font-semibold text-theme block">
                            Admin Console
                          </span>
                          <span className="text-[11px] text-theme-sub truncate block">
                            Users, bug inbox & broadcasts
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="text-[9px] font-mono uppercase px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-400">
                          LIVE
                        </span>
                        <ChevronRight size={16} className="text-theme-muted" />
                      </div>
                    </button>
                  )}

                  <button
                    onClick={openSignOutConfirm}
                    className="w-full glass-card hover:bg-rose-500/15 active:scale-[0.99] rounded-2xl px-4 py-4 flex items-center justify-between cursor-pointer text-rose-500"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full bg-rose-500/15 border border-rose-500/25 text-rose-500 flex items-center justify-center shrink-0">
                        <LogOut size={16} />
                      </div>
                      <span className="text-sm font-semibold">Sign Out</span>
                    </div>
                    <ChevronRight size={16} className="opacity-60" />
                  </button>
                </div>

                {/* About the Creator (With Interactive Liquid Heart) */}
                <div className="soothe-enter space-y-2 pt-1">
                  <p className="text-xs text-theme-sub px-1">About the Creator</p>

                  <div className="relative overflow-hidden glass-card rounded-[26px] p-5 space-y-4">
                    <div className="creator-silk-wave" aria-hidden="true" />
                    <div className="creator-aurora-blob creator-blob-a" aria-hidden="true" />
                    <div className="creator-aurora-blob creator-blob-b" aria-hidden="true" />
                    <div className="creator-aurora-blob creator-blob-c" aria-hidden="true" />

                    <div className="relative z-10 flex items-start justify-between gap-3">
                      <div className="space-y-1">
                        <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-theme-sub">
                          BUILT BY
                        </p>
                        <h3 className="font-display text-xl font-bold text-theme tracking-tight">
                          NotRachittt
                        </h3>
                      </div>

                      {/* Liquid Heart Button */}
                      <button
                        type="button"
                        onClick={toggleCreatorHeart}
                        aria-label="Send love to creator"
                        className={`liquid-heart-btn w-11 h-11 rounded-full flex items-center justify-center shrink-0 cursor-pointer ${creatorLiked
                          ? "is-liked bg-rose-500/20 border border-rose-500/35 text-rose-500"
                          : "glass-input text-theme-sub hover:text-rose-400"
                          }`}
                      >
                        {heartBurstKey > 0 && creatorLiked && (
                          <span key={heartBurstKey} className="liquid-heart-ring" />
                        )}
                        <Heart
                          size={18}
                          className={creatorLiked ? "fill-current" : ""}
                        />
                      </button>
                    </div>

                    <p className="relative z-10 text-xs text-theme-sub leading-relaxed">
                      Just a chill open-source side quest built so my fellow homies stop
                      stressing over pointers and that 75% attendance cliff. Free forever,
                      zero corporate energy.
                    </p>

                    <a
                      href={CREATOR_GITHUB_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="relative z-10 w-full glass-input backdrop-blur-md hover:opacity-90 active:scale-[0.98] rounded-2xl px-4 py-3 flex items-center justify-between gap-2 transition-all duration-200 text-theme"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <GithubIcon />
                        <div className="min-w-0">
                          <span className="text-xs font-semibold block truncate">
                            GitHub Repo
                          </span>
                          <span className="text-[10px] font-mono text-theme-sub block truncate">
                            {"Give a star to repo <3"}
                          </span>
                        </div>
                      </div>
                      <ArrowUpRight size={14} className="text-theme-muted shrink-0" />
                    </a>
                  </div>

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
      </div>

      {/* 5-Icon Floating Frosted Liquid Glass Capsule Bottom Nav */}
      <div
        className="fixed inset-x-0 z-40 px-4 pointer-events-none"
        style={{ bottom: "calc(16px + env(safe-area-inset-bottom, 0px))" }}
      >
        <nav
          ref={navCapsuleRef}
          className="nav-capsule-squash max-w-[356px] mx-auto pointer-events-auto glass-capsule rounded-full p-1.5"
        >
          <div className="relative grid grid-cols-5 items-center">
            <div
              ref={navPillRef}
              className="nav-pill-squash pointer-events-none absolute top-0 bottom-0 left-0 w-1/5 rounded-full glass-active-pill"
            />

            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              const isSquashing = squashingTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => navigateToTab(item.id)}
                  aria-label={item.label}
                  className={`nav-icon-btn relative z-10 h-12 rounded-full flex items-center justify-center cursor-pointer ${isSquashing ? "is-squashing" : ""
                    } ${active ? "text-theme" : "text-theme-muted hover:text-theme-sub"
                    }`}
                >
                  <Icon
                    size={19}
                    strokeWidth={active ? 2.3 : 1.85}
                    className={`transition-transform duration-300 ${active ? "scale-105" : "scale-100"
                      }`}
                  />
                </button>
              );
            })}
          </div>
        </nav>
      </div>

      {/* Previous Semester SGPA Popup (Shown ONLY right after new signup when Sem > 1) */}
      {prevSemPromptOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center">
          <div
            ref={prevSemBackdropRef}
            onClick={closePrevSemPrompt}
            className="fixed inset-0 backdrop-blur-md"
            style={{ background: "var(--backdrop-scrim)" }}
          />
          <div
            ref={prevSemSheetRef}
            className="glass-sheet relative z-10 w-full max-w-md max-h-[86vh] overflow-y-auto rounded-t-[32px] px-6 pb-8 space-y-5"
          >
            <div
              {...createSheetDragProps(prevSemSheetRef, closePrevSemPrompt)}
              className="flex justify-center pt-4 pb-1 cursor-grab active:cursor-grabbing touch-none"
            >
              <div className="w-11 h-1 rounded-full bg-current opacity-20" />
            </div>

            <div className="text-center space-y-1.5">
              <h3 className="font-display text-xl font-bold text-theme">
                Add Previous Semester SGPA
              </h3>
              <p className="text-xs text-theme-sub leading-relaxed max-w-xs mx-auto">
                Please fill in your previous semester SGPA so you can track your CGPA
                and progress right away.
              </p>
            </div>

            <form onSubmit={handleSavePrevSemSgpas} className="space-y-3">
              <div className="grid grid-cols-2 gap-2.5">
                {Object.keys(prevSemValues)
                  .sort((a, b) => Number(a) - Number(b))
                  .map((semKey) => (
                    <label
                      key={semKey}
                      className="glass-input rounded-2xl px-3.5 py-2.5 block"
                    >
                      <span className="text-[11px] font-mono text-theme-sub block">
                        Semester {semKey}
                      </span>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={prevSemValues[semKey]}
                        onChange={(e) =>
                          setPrevSemValues((prev) => ({
                            ...prev,
                            [semKey]: e.target.value,
                          }))
                        }
                        placeholder="Enter SGPA"
                        className="w-full bg-transparent text-base font-mono font-bold text-theme placeholder:opacity-35 outline-none mt-0.5"
                      />
                    </label>
                  ))}
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={closePrevSemPrompt}
                  className="h-12 rounded-full glass-input text-theme-sub text-sm font-semibold cursor-pointer"
                >
                  Skip for now
                </button>
                <button
                  type="submit"
                  onMouseMove={(e) => attachMagnetic(e.currentTarget, e)}
                  onMouseLeave={(e) => resetMagnetic(e.currentTarget)}
                  className="magnetic-btn h-12 rounded-full btn-primary text-sm font-semibold cursor-pointer"
                >
                  Save & Continue
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Report a Bug Sheet (Button to Progress + Rubber Band Drag Handle) */}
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
            className="glass-sheet relative z-10 w-full max-w-md max-h-[88vh] overflow-y-auto rounded-t-[32px] px-6 pb-8 space-y-5"
          >
            <div
              {...createSheetDragProps(bugSheetRef, closeBugReport)}
              className="flex justify-center pt-4 pb-1 cursor-grab active:cursor-grabbing touch-none"
            >
              <div className="w-11 h-1 rounded-full bg-current opacity-20" />
            </div>

            {bugSent ? (
              <div className="py-5 text-center space-y-3 handoff-reveal">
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
                    onMouseMove={(e) => attachMagnetic(e.currentTarget, e)}
                    onMouseLeave={(e) => resetMagnetic(e.currentTarget)}
                    onClick={closeBugReport}
                    className="magnetic-btn w-full h-12 rounded-full btn-primary text-sm font-semibold cursor-pointer"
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
                        className={`px-3.5 h-9 rounded-full text-xs font-semibold cursor-pointer transition-all ${bugCategory === cat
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
                    placeholder="Describe the issue"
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
                      className="h-12 rounded-full glass-input text-theme-sub text-sm font-semibold cursor-pointer"
                    >
                      Cancel
                    </button>
                    {/* Button to Progress Morph */}
                    <button
                      type="submit"
                      disabled={bugSending || !bugMessage.trim()}
                      onMouseMove={(e) => attachMagnetic(e.currentTarget, e)}
                      onMouseLeave={(e) => resetMagnetic(e.currentTarget)}
                      className="magnetic-btn relative overflow-hidden h-12 rounded-full btn-primary disabled:opacity-65 text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
                    >
                      {bugSending && <span className="btn-progress-fill" />}
                      <span className="relative z-10 inline-flex items-center gap-2">
                        <Send size={14} className={bugSending ? "animate-pulse" : ""} />
                        <span>{bugSending ? "Sending..." : "Send Report"}</span>
                      </span>
                    </button>
                  </div>
                </form>
              </>
            )}
          </div>
        </div>
      )}

      {/* Sign Out Confirmation Sheet (Hold to Confirm + Rubber Band Handle) */}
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
            className="glass-sheet relative z-10 w-full max-w-md rounded-t-[32px] px-6 pb-8 space-y-5"
          >
            <div
              {...createSheetDragProps(signOutSheetRef, closeSignOutConfirm)}
              className="flex justify-center pt-4 pb-1 cursor-grab active:cursor-grabbing touch-none"
            >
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
                account. Press and hold below to sign out.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={closeSignOutConfirm}
                className="h-12 rounded-full glass-input text-theme text-sm font-semibold cursor-pointer active:scale-[0.98] transition"
              >
                Cancel
              </button>
              <HoldToConfirmButton
                onConfirm={handleConfirmSignOut}
                onVibrate={vibrateTap}
                idleLabel="Hold to Sign Out"
                holdingLabel="Signing out..."
                className="h-12 rounded-full bg-rose-500 text-white text-sm font-semibold cursor-pointer shadow-[0_8px_22px_rgba(244,63,94,0.28)]"
              />
            </div>
          </div>
        </div>
      )}

      {/* Account Details & Permanent Delete Sheet (MDM Removed + Hold to Confirm Delete) */}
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
            className="glass-sheet relative z-10 w-full max-w-md max-h-[88vh] overflow-y-auto rounded-t-[32px] px-6 pb-8 space-y-6"
          >
            <div
              {...createSheetDragProps(accountSheetRef, closeAccountSheet)}
              className="flex justify-center pt-4 pb-1 cursor-grab active:cursor-grabbing touch-none"
            >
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
                  placeholder="Full name"
                  className="w-full glass-input rounded-2xl px-4 py-3 text-sm text-theme placeholder:text-theme-muted outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs text-theme-sub">Roll Number</label>
                <input
                  required
                  type="text"
                  value={editForm.rollNo}
                  onChange={(e) => setEditForm({ ...editForm, rollNo: e.target.value })}
                  placeholder="Roll number"
                  className="w-full glass-input rounded-2xl px-4 py-3 text-sm text-theme placeholder:text-theme-muted outline-none"
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs text-theme-sub">Branch</label>
                <div className="grid grid-cols-5 gap-1.5">
                  {BRANCH_LIST.map((b) => (
                    <button
                      key={b}
                      type="button"
                      onClick={() => {
                        vibrateTap();
                        setEditForm({ ...editForm, branch: b });
                      }}
                      className={`h-11 rounded-xl text-xs font-mono font-semibold cursor-pointer transition-all ${editForm.branch === b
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
                      onClick={() => {
                        vibrateTap();
                        setEditForm({ ...editForm, currentSem: s });
                      }}
                      className={`h-11 rounded-xl text-xs font-mono font-semibold cursor-pointer transition-all ${editForm.currentSem === s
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
                    {formatPointer(editForm.targetPointer)} SGPA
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
                          vibrateTap();
                          setEditForm({ ...editForm, targetPointer: String(p) });
                          setEditCustomPointer("");
                        }}
                        className={`h-11 rounded-xl text-xs font-mono font-semibold cursor-pointer transition-all ${isSelected ? "btn-primary" : "glass-input text-theme-sub"
                          }`}
                      >
                        {p}
                      </button>
                    );
                  })}
                </div>

                <div className="glass-input rounded-2xl px-4 py-2.5 flex items-center justify-between gap-3">
                  <span className="text-[11px] text-theme-sub shrink-0">
                    Custom Target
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
                    placeholder="Enter SGPA"
                    className="w-full text-right bg-transparent text-xs font-mono text-theme placeholder:opacity-40 outline-none"
                  />
                </div>
              </div>

              <label className="flex items-start gap-2.5 text-xs text-theme-sub cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={editForm.resetSubjects}
                  onChange={(e) =>
                    setEditForm({ ...editForm, resetSubjects: e.target.checked })
                  }
                  className="mt-0.5"
                />
                <span>
                  Reload Sem {editForm.currentSem} subjects (clears entered marks for
                  this sem)
                </span>
              </label>

              <div className="grid grid-cols-2 gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={closeAccountSheet}
                  className="h-12 rounded-full glass-input text-theme-sub text-sm font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  onMouseMove={(e) => attachMagnetic(e.currentTarget, e)}
                  onMouseLeave={(e) => resetMagnetic(e.currentTarget)}
                  className="magnetic-btn h-12 rounded-full btn-primary text-sm font-semibold cursor-pointer"
                >
                  Save Changes
                </button>
              </div>
            </form>

            {/* Danger Zone (Hold to Confirm Permanent Deletion) */}
            <div className="pt-5 border-t border-theme space-y-3">
              <div className="flex items-center gap-2 text-rose-500 text-xs font-semibold">
                <AlertTriangle size={14} />
                <span>Danger Zone</span>
              </div>

              {!deleteStep ? (
                <button
                  type="button"
                  onClick={() => {
                    vibrateTap();
                    setDeleteStep(true);
                  }}
                  className="w-full h-11 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-500 text-xs font-semibold flex items-center justify-center gap-2 hover:bg-rose-500/15 transition cursor-pointer"
                >
                  <Trash2 size={14} />
                  Delete Account Permanently
                </button>
              ) : (
                <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/25 space-y-3">
                  <p className="text-xs text-theme-sub leading-relaxed">
                    This action cannot be undone and will{" "}
                    <strong className="text-theme">permanently erase all your data</strong>{" "}
                    — including your profile, marks, timetable, and attendance. Type{" "}
                    <strong className="font-mono text-theme">DELETE</strong> below, then
                    press and hold to confirm:
                  </p>
                  <input
                    type="text"
                    value={deleteConfirmText}
                    onChange={(e) => setDeleteConfirmText(e.target.value)}
                    placeholder="Type DELETE"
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
                      className="h-11 rounded-full glass-input text-xs text-theme-sub font-semibold cursor-pointer"
                    >
                      Keep Account
                    </button>
                    <HoldToConfirmButton
                      disabled={
                        deletingAccount ||
                        deleteConfirmText.trim().toUpperCase() !== "DELETE"
                      }
                      onConfirm={handlePermanentDelete}
                      onVibrate={vibrateTap}
                      idleLabel={deletingAccount ? "Deleting..." : "Hold to Delete"}
                      holdingLabel="Erasing..."
                      className="h-11 rounded-full bg-rose-500 disabled:opacity-40 text-white text-xs font-semibold cursor-pointer"
                    />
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
            <div
              {...createSheetDragProps(changelogSheetRef, closeChangelog)}
              className="flex justify-center pt-4 pb-2 cursor-grab active:cursor-grabbing touch-none"
            >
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
                onMouseMove={(e) => attachMagnetic(e.currentTarget, e)}
                onMouseLeave={(e) => resetMagnetic(e.currentTarget)}
                onClick={closeChangelog}
                className="magnetic-btn w-full h-12 rounded-full btn-primary font-semibold text-sm cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quick Privacy Note Sheet (New Account / Post Sign-In Only) */}
      {privacyOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center">
          <div
            ref={privacyBackdropRef}
            onClick={closePrivacySheet}
            className="fixed inset-0 backdrop-blur-md"
            style={{ background: "var(--backdrop-scrim)" }}
          />
          <div
            ref={privacySheetRef}
            className="glass-sheet relative z-10 w-full max-w-md rounded-t-[32px] px-6 pb-8 pt-3 space-y-5"
          >
            <div
              {...createSheetDragProps(privacySheetRef, closePrivacySheet)}
              className="flex justify-center pt-1 pb-2 cursor-grab active:cursor-grabbing touch-none"
            >
              <div className="w-11 h-1 rounded-full bg-current opacity-20" />
            </div>

            <div className="flex items-start gap-3.5">
              <div className="w-11 h-11 rounded-2xl bg-emerald-500/15 border border-emerald-500/25 text-emerald-500 flex items-center justify-center shrink-0">
                <Shield size={20} />
              </div>
              <div className="space-y-1.5">
                <h3 className="font-display text-lg font-bold text-theme leading-snug">
                  Real quick — your data stays safe.
                </h3>
                <p className="text-xs text-theme-sub leading-relaxed">
                  Zero ads, zero weird tracking, and nothing ever gets shared with
                  college or third parties. Everything stays synced privately to
                  your account purely to keep your semesters in one place.
                </p>
              </div>
            </div>

            <button
              type="button"
              onMouseMove={(e) => attachMagnetic(e.currentTarget, e)}
              onMouseLeave={(e) => resetMagnetic(e.currentTarget)}
              onClick={closePrivacySheet}
              className="magnetic-btn w-full h-12 rounded-full btn-primary font-semibold text-sm active:scale-[0.98] transition cursor-pointer"
            >
              Got it, let's roll
            </button>
          </div>
        </div>
      )}

      {/* Admin-Only Full-Screen Console */}
      {isAdmin && (
        <AdminConsole
          open={adminOpen}
          currentUid={user?.uid}
          globalConfig={globalConfig}
          onGlobalConfigChange={setGlobalConfig}
          onClose={closeAdminConsole}
          onVibrate={vibrateTap}
        />
      )}


      {/* Subject Marks Bottom Sheet */}
      <SubjectDrawer
        subject={activeSubject}
        onClose={closeSubjectSheet}
        onUpdate={updateMark}
        onVibrate={vibrateTap}
      />
      {syncError && (
        <div className="fixed top-4 inset-x-0 z-[70] flex justify-center px-4 pointer-events-none">
          <div className="glass-card rounded-full px-4 py-2 text-xs font-medium text-rose-400 border border-rose-500/30 shadow-xl">
            {syncError}
          </div>
        </div>
      )}
    </div>
  );
}
