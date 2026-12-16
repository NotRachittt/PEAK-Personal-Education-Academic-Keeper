import { useEffect, useRef, useState } from "react";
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
import { APP_VERSION } from "./version";
import SubjectDrawer from "./components/SubjectDrawer";
import AttendanceTab from "./components/AttendanceTab";
import {
  Home,
  BookOpen,
  CalendarCheck,
  User,
  ChevronRight,
  ArrowUpRight,
  Pencil,
  Search,
  Shield,
  LogOut,
  UserCog,
  QrCode,
  Trash2,
  AlertTriangle,
} from "lucide-react";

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

const NAV_ITEMS = [
  { id: "home", icon: Home, label: "Home" },
  { id: "marks", icon: BookOpen, label: "Marks" },
  { id: "attendance", icon: CalendarCheck, label: "Attendance" },
  { id: "profile", icon: User, label: "Profile" },
];

const CREATOR_GITHUB_URL =
  "https://github.com/NotRachittt/PEAK-Personal-Education-Academic-Keeper";
const CREATOR_INSTAGRAM_URL = "https://instagram.com/not.rachittt";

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

function formatPointer(val) {
  const n = Number(val);
  if (isNaN(n) || n <= 0) return "0.0";
  return Math.abs(n * 10 - Math.round(n * 10)) < 1e-6 ? n.toFixed(1) : n.toFixed(2);
}

function buildUserSubjects(selectedMdm) {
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

export default function App() {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("home");
  const [filter, setFilter] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCode, setActiveCode] = useState(null);
  const [idFlipped, setIdFlipped] = useState(false);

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

  const viewRef = useRef(null);
  const navPillRef = useRef(null);
  const navMountedRef = useRef(false);
  const accountBackdropRef = useRef(null);
  const accountSheetRef = useRef(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (u) {
        setFullName(u.displayName?.split(" ")[0] || "");
        const snap = await getDoc(doc(db, "users", u.uid));
        if (snap.exists()) {
          const data = snap.data();
          setProfile(data);
          setSubjects(data.subjects || []);
        } else {
          setProfile(null);
        }
      } else {
        setProfile(null);
        setSubjects([]);
      }
      setLoading(false);
    });
    return () => unsub();
  }, []);

  // Soothing GSAP Page Transition on Tab Switch
  useEffect(() => {
    if (!viewRef.current || !profile) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        ".soothe-enter",
        { opacity: 0, y: 14, scale: 0.99 },
        {
          opacity: 1,
          y: 0,
          scale: 1,
          duration: 0.48,
          stagger: 0.055,
          ease: "power3.out",
          clearProps: "transform",
        }
      );
    }, viewRef);
    return () => ctx.revert();
  }, [tab, profile]);

  // Liquid Glass Swiping Capsule Indicator Animation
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
      duration: 0.55,
      ease: "power3.out",
    });
    gsap.fromTo(
      navPillRef.current,
      { scaleX: 1.18, scaleY: 0.9 },
      { scaleX: 1, scaleY: 1, duration: 0.62, ease: "elastic.out(1, 0.72)" }
    );
  }, [activeNavIndex, profile]);

  // Soothing GSAP entrance for Account Details Sheet
  useEffect(() => {
    if (!accountOpen) return;
    if (accountBackdropRef.current) {
      gsap.fromTo(
        accountBackdropRef.current,
        { opacity: 0 },
        { opacity: 1, duration: 0.3, ease: "power2.out" }
      );
    }
    if (accountSheetRef.current) {
      gsap.fromTo(
        accountSheetRef.current,
        { y: "100%", opacity: 0.85 },
        { y: "0%", opacity: 1, duration: 0.48, ease: "expo.out" }
      );
    }
  }, [accountOpen]);

  const closeAccountSheet = () => {
    if (!accountSheetRef.current) {
      setAccountOpen(false);
      return;
    }
    gsap.to(accountBackdropRef.current, { opacity: 0, duration: 0.24 });
    gsap.to(accountSheetRef.current, {
      y: "100%",
      duration: 0.32,
      ease: "power3.in",
      onComplete: () => {
        setAccountOpen(false);
        setDeleteStep(false);
        setDeleteConfirmText("");
        setDeleteError("");
      },
    });
  };

  const handleLogin = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      alert("Login failed: " + err.message);
    }
  };

  const handleSaveOnboarding = async (e) => {
    e.preventDefault();
    const initialSubjects = buildUserSubjects(mdm);
    const newProfile = {
      uid: user.uid,
      name: fullName.trim() || user.displayName || "Student",
      email: user.email,
      photoURL: user.photoURL,
      rollNo: rollNo.trim(),
      branch,
      currentSem: Number(sem),
      mdm: mdm || "",
      targetPointer: Number(targetPointer) || 9.0,
      role: "student",
      subjects: initialSubjects,
    };
    await setDoc(doc(db, "users", user.uid), newProfile);
    setProfile(newProfile);
    setSubjects(initialSubjects);
  };

  const openAccountDetails = () => {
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
    setAccountOpen(true);
  };

  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    const nextSubjects = editForm.resetSubjects
      ? buildUserSubjects(editForm.mdm)
      : subjects;

    const patch = {
      name: editForm.name.trim() || profile.name,
      rollNo: editForm.rollNo.trim(),
      branch: editForm.branch,
      currentSem: Number(editForm.currentSem),
      mdm: editForm.mdm || "",
      targetPointer: Number(editForm.targetPointer) || 9.0,
      subjects: nextSubjects,
    };

    await setDoc(doc(db, "users", user.uid), patch, { merge: true });
    setProfile((prev) => ({ ...prev, ...patch }));
    setSubjects(nextSubjects);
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
      setDeleteStep(false);
      setDeleteConfirmText("");
      setProfile(null);
      setSubjects([]);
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
    setSubjects(updated);
    await setDoc(doc(db, "users", user.uid), { subjects: updated }, { merge: true });
  };

  // SGPI Math
  const graded = subjects
    .map((s) => ({ credits: s.credits, ...calcSubjectStats(s) }))
    .filter((s) => s.points !== null);
  const gradedCredits = graded.reduce((a, b) => a + b.credits, 0);
  const sgpiNum =
    gradedCredits > 0
      ? graded.reduce((a, b) => a + b.credits * b.points, 0) / gradedCredits
      : null;
  const sgpiStr = sgpiNum !== null ? sgpiNum.toFixed(2) : null;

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

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center relative">
        <div className="liquid-ambient" />
        <span className="relative z-10 text-xs font-mono text-zinc-400">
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
        <div className="relative z-10 w-full max-w-sm glass-card rounded-[32px] p-8">
          <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-zinc-400">
            PEAK · {APP_VERSION}
          </p>
          <h1 className="font-display text-4xl font-bold tracking-tight text-white mt-3">
            Academic Keeper
          </h1>
          <p className="text-sm text-zinc-400 mt-2.5 leading-relaxed">
            Marks, 9-pointer radar & daily attendance — clean and fluid.
          </p>
          <button
            onClick={handleLogin}
            className="mt-8 w-full bg-white text-black font-semibold py-3.5 px-4 rounded-full text-sm flex items-center justify-center gap-2 active:scale-[0.98] transition cursor-pointer shadow-[0_8px_28px_rgba(255,255,255,0.16)]"
          >
            Continue with Google <ArrowUpRight size={16} />
          </button>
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
            <p className="text-[11px] font-mono text-zinc-400 uppercase tracking-wider">
              Setup · {APP_VERSION}
            </p>
            <h2 className="font-display text-2xl font-bold text-white mt-1">
              Set Up Your Profile
            </h2>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs text-zinc-400">Your Name</label>
            <input
              required
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g. Rachit"
              className="w-full glass-input rounded-2xl px-4 py-3 text-sm text-white outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs text-zinc-400">Roll Number</label>
            <input
              required
              type="text"
              value={rollNo}
              onChange={(e) => setRollNo(e.target.value)}
              placeholder="e.g. 25104B0018"
              className="w-full glass-input rounded-2xl px-4 py-3 text-sm text-white outline-none"
            />
          </div>

          <div className="space-y-2">
            <label className="text-xs text-zinc-400">Branch</label>
            <div className="grid grid-cols-5 gap-1.5">
              {BRANCH_LIST.map((b) => (
                <button
                  key={b}
                  type="button"
                  onClick={() => setBranch(b)}
                  className={`py-2.5 rounded-xl text-xs font-mono font-semibold transition-all duration-200 cursor-pointer ${
                    branch === b ? "bg-white text-black" : "glass-input text-zinc-400"
                  }`}
                >
                  {b}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs text-zinc-400">Semester</label>
            <div className="grid grid-cols-8 gap-1.5">
              {SEM_LIST.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSem(s)}
                  className={`py-2.5 rounded-xl text-xs font-mono font-semibold transition-all duration-200 cursor-pointer ${
                    sem === s ? "bg-white text-black" : "glass-input text-zinc-400"
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-zinc-400">Target Pointer</span>
              <span className="font-mono text-emerald-400">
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
                      isSelected ? "bg-white text-black" : "glass-input text-zinc-400"
                    }`}
                  >
                    {p}
                  </button>
                );
              })}
            </div>
            <div className="glass-input rounded-2xl px-4 py-2.5 flex items-center justify-between gap-3">
              <span className="text-[11px] text-zinc-400 shrink-0">Custom SGPI</span>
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
                className="w-full text-right bg-transparent text-xs font-mono text-white placeholder:text-zinc-600 outline-none"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs text-zinc-400">
              MDM Elective <span className="text-zinc-500">(Optional)</span>
            </label>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setMdm("")}
                className={`px-3.5 py-2 rounded-full text-xs font-semibold transition-all duration-200 cursor-pointer ${
                  mdm === "" ? "bg-white text-black" : "glass-input text-zinc-400"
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
                    mdm === opt.name
                      ? "bg-white text-black"
                      : "glass-input text-zinc-400"
                  }`}
                >
                  {opt.name}
                </button>
              ))}
            </div>
          </div>

          <button
            type="submit"
            className="w-full bg-white text-black font-semibold py-3.5 rounded-full text-sm cursor-pointer active:scale-[0.98] transition shadow-[0_8px_24px_rgba(255,255,255,0.14)]"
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

  // 3. Main Liquid Glass App Shell
  return (
    <div className="min-h-screen text-white pb-28 relative">
      <div className="liquid-ambient" />

      <main ref={viewRef} className="relative z-10 max-w-md mx-auto px-4 pt-5 space-y-5">
        {/* Minimal Top Header */}
        <header className="flex items-center justify-between py-1">
          <button
            onClick={() => setTab("home")}
            className="glass-card rounded-full px-3.5 py-1.5 text-xs font-medium text-zinc-200 tracking-wide cursor-pointer active:scale-[0.97] transition"
          >
            {profile.branch} <span className="text-zinc-500 mx-1">·</span> Sem{" "}
            {profile.currentSem}
          </button>

          <button
            onClick={() => setTab("profile")}
            className="w-9 h-9 rounded-full overflow-hidden glass-card flex items-center justify-center text-xs font-bold cursor-pointer active:scale-95 transition"
          >
            {profile.photoURL ? (
              <img src={profile.photoURL} alt="" className="w-full h-full object-cover" />
            ) : (
              firstName[0]
            )}
          </button>
        </header>

        {/* TAB 1: HOME */}
        {tab === "home" && (
          <div className="space-y-4">
            <div className="soothe-enter pt-1">
              <h1 className="font-display text-3xl font-bold tracking-tight">Home</h1>
              <p className="text-xs text-zinc-400 mt-0.5">
                Hello again, {firstName}
              </p>
            </div>

            <div
              onClick={() => setTab("marks")}
              className="soothe-enter glass-card rounded-[26px] p-5 space-y-3 cursor-pointer active:scale-[0.99] transition-transform duration-300"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-baseline gap-1">
                  <span className="font-display text-5xl font-bold tabular-nums tracking-tight">
                    {sgpiStr ? sgpiStr.split(".")[0] : "--"}
                  </span>
                  {sgpiStr && (
                    <span className="font-display text-2xl font-bold text-zinc-400">
                      .{sgpiStr.split(".")[1]}
                    </span>
                  )}
                </div>

                <div className="text-right">
                  <p className="text-xs text-zinc-400 leading-tight">
                    Current
                    <br />
                    SGPI
                  </p>
                  <p className="text-[11px] font-mono text-emerald-400 mt-1">
                    Target {formatPointer(profile.targetPointer)}
                  </p>
                </div>
              </div>

              <div className="pt-2.5 border-t border-white/[0.06] flex items-center justify-between text-xs text-zinc-300">
                <span>View Marks & 9-Pointer Radar</span>
                <ChevronRight size={15} className="text-zinc-400" />
              </div>
            </div>

            <div className="soothe-enter space-y-2.5 pt-1">
              <div className="flex items-center justify-between px-1">
                <h2 className="font-display text-base font-semibold">Your Courses</h2>
                <button
                  onClick={() => setTab("marks")}
                  className="text-xs text-zinc-400 hover:text-white flex items-center gap-0.5 cursor-pointer transition"
                >
                  See all <ChevronRight size={14} />
                </button>
              </div>

              <div className="space-y-2">
                {subjects.map((sub) => {
                  const st = calcSubjectStats(sub);
                  const hasInt =
                    sub.isaDirect !== "" || sub.mse1 !== "" || sub.mse2 !== "";

                  return (
                    <button
                      key={sub.code}
                      onClick={() => setActiveCode(sub.code)}
                      className="w-full text-left glass-card hover:bg-white/[0.075] active:scale-[0.985] rounded-2xl px-4 py-3.5 transition-all duration-300 flex items-center justify-between gap-3 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="text-[11px] font-mono text-zinc-400">
                          {sub.code} · {sub.credits} Cr
                        </p>
                        <p className="text-sm font-semibold text-white truncate mt-0.5">
                          {sub.name}
                        </p>
                      </div>

                      <div className="text-right shrink-0">
                        {st.grade !== "-" ? (
                          <span
                            className={`text-xs font-mono font-semibold px-2.5 py-1 rounded-full ${
                              st.grade === "O"
                                ? "bg-emerald-400/15 text-emerald-300 border border-emerald-400/20"
                                : st.grade === "A"
                                ? "bg-sky-400/15 text-sky-300 border border-sky-400/20"
                                : "bg-white/10 text-zinc-200"
                            }`}
                          >
                            {st.grade} · {st.pct}%
                          </span>
                        ) : hasInt && st.needForA !== null ? (
                          <span className="text-[11px] font-mono text-zinc-400">
                            Need {st.needForA}/{sub.eseMax}
                          </span>
                        ) : (
                          <ChevronRight size={16} className="text-zinc-500" />
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: MARKS */}
        {tab === "marks" && (
          <div className="space-y-4">
            <div className="soothe-enter">
              <h1 className="font-display text-3xl font-bold tracking-tight">Marks</h1>
            </div>

            <div className="soothe-enter glass-card rounded-full px-4 py-2.5 flex items-center gap-2.5">
              <Search size={16} className="text-zinc-400 shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search subjects or course code..."
                className="w-full bg-transparent text-xs text-white placeholder:text-zinc-500 outline-none"
              />
            </div>

            <div className="soothe-enter flex gap-1.5 overflow-x-auto">
              {["All", "Theory", "Labs", "Projects"].map((f) => (
                <button
                  key={f}
                  onClick={() => setFilter(f)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition-all duration-300 shrink-0 ${
                    filter === f
                      ? "bg-white text-black shadow-[0_4px_14px_rgba(255,255,255,0.16)]"
                      : "glass-card text-zinc-400 hover:text-white"
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>

            <div className="soothe-enter space-y-2">
              {filteredSubjects.map((sub) => {
                const st = calcSubjectStats(sub);
                const hasInt =
                  sub.isaDirect !== "" || sub.mse1 !== "" || sub.mse2 !== "";

                return (
                  <button
                    key={sub.code}
                    onClick={() => setActiveCode(sub.code)}
                    className="w-full text-left glass-card hover:bg-white/[0.075] active:scale-[0.985] rounded-2xl p-4 transition-all duration-300 flex items-center justify-between gap-3 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-[11px] font-mono text-zinc-400">
                        {sub.code} · {sub.credits} Cr · {sub.mode}
                      </p>
                      <p className="text-sm font-semibold text-white truncate mt-0.5">
                        {sub.name}
                      </p>
                      <p className="text-[11px] font-mono text-zinc-400 mt-1">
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
                            ? "bg-emerald-400/15 text-emerald-300"
                            : st.grade === "A"
                            ? "bg-sky-400/15 text-sky-300"
                            : st.grade === "-"
                            ? "glass-input text-zinc-400"
                            : "bg-amber-400/15 text-amber-300"
                        }`}
                      >
                        {st.grade === "-" ? "Edit" : `${st.grade} · ${st.pct}%`}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 3: ATTENDANCE */}
        {tab === "attendance" && (
          <div className="space-y-4">
            <div className="soothe-enter">
              <h1 className="font-display text-3xl font-bold tracking-tight">
                Attendance
              </h1>
            </div>
            <div className="soothe-enter">
              <AttendanceTab
                uid={user.uid}
                subjects={subjects}
                profile={profile}
                onProfilePatch={(patch) => setProfile((prev) => ({ ...prev, ...patch }))}
              />
            </div>
          </div>
        )}

        {/* TAB 4: PROFILE (LIVE ID CARD + VERTICAL BROADCAST + CREATOR SECTION) */}
        {tab === "profile" && (
          <div className="space-y-4">
            <div className="soothe-enter pt-1 flex items-center justify-between">
              <div>
                <h1 className="font-display text-2xl font-bold tracking-tight">
                  Hello again, {firstName}
                </h1>
                <p className="text-[11px] text-zinc-500 mt-0.5">
                  Your live academic pass & account
                </p>
              </div>
              <div className="glass-input rounded-full px-2.5 py-1 flex items-center gap-1.5">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400" />
                </span>
                <span className="text-[10px] font-mono text-zinc-300 tracking-wider">
                  SYNCED
                </span>
              </div>
            </div>

            {/* 3D 180-Degree Flip Card with Live Sheen, Drifting Orbs & Vertical Broadcast Strip */}
            <div
              onClick={() => setIdFlipped((f) => !f)}
              className="soothe-enter flip-scene cursor-pointer select-none"
            >
              <div className={`flip-card ${idFlipped ? "is-flipped" : ""}`}>
                {/* FRONT FACE */}
                <div className="flip-face id-card-live relative rounded-[26px] overflow-hidden flex min-h-[196px]">
                  {/* Drifting Soft Ambient Glows */}
                  <div className="card-orb-1 pointer-events-none absolute -top-12 -left-10 w-36 h-36 rounded-full bg-white/[0.06] blur-2xl" />
                  <div className="card-orb-2 pointer-events-none absolute -bottom-14 right-10 w-36 h-36 rounded-full bg-sky-300/[0.07] blur-2xl" />
                  {/* Periodic Liquid-Glass Shimmer */}
                  <div className="card-sheen" />

                  <div className="relative z-10 flex-1 p-5 flex flex-col justify-between min-w-0">
                    <div className="flex items-center justify-between gap-2 text-[10px] font-mono text-zinc-400">
                      <span className="flex items-center gap-2 truncate">
                        <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.85)]" />
                        USR#{shortUid}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openAccountDetails();
                        }}
                        className="p-1.5 -mr-1 rounded-full text-zinc-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
                        title="Account Details"
                      >
                        <Pencil size={12} />
                      </button>
                    </div>

                    <div className="flex items-center gap-4 my-3">
                      <div className="relative shrink-0">
                        <div className="w-16 h-16 rounded-full bg-white/10 overflow-hidden ring-2 ring-white/15 flex items-center justify-center text-xl font-bold shadow-[0_0_24px_rgba(255,255,255,0.08)]">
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
                        <span className="absolute bottom-0.5 right-0.5 w-3.5 h-3.5 rounded-full bg-[#09090d] flex items-center justify-center">
                          <span className="w-2 h-2 rounded-full bg-emerald-400" />
                        </span>
                      </div>

                      <div className="min-w-0">
                        <p className="text-[10px] font-mono uppercase tracking-[0.18em] text-zinc-400">
                          STUDENT PASS
                        </p>
                        <h2 className="font-display text-xl font-bold text-white truncate mt-0.5">
                          {profile.name}
                        </h2>
                        <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-white/[0.06] text-zinc-200 border border-white/[0.06]">
                            {profile.rollNo}
                          </span>
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-white/[0.06] text-zinc-300 border border-white/[0.06]">
                            {profile.branch} · S{profile.currentSem}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-[10px] font-mono text-zinc-500">
                      <span>TARGET {formatPointer(profile.targetPointer)} SGPI</span>
                      <span className="text-zinc-400">Tap to flip ↻</span>
                    </div>
                  </div>

                  {/* Right Vertical Live Broadcast Strip (Seamless Loop — Single "{Name}'s CARD") */}
                  <div className="relative z-10 w-9 shrink-0 border-l border-dashed border-white/[0.1] bg-black/25 overflow-hidden">
                    <div className="absolute inset-0 flex justify-center overflow-hidden">
                      <div className="vertical-ticker-track">
                        {[0, 1].map((dup) => (
                          <div key={dup} className="flex flex-col items-center">
                            {[0, 1, 2, 3].map((idx) => (
                              <span
                                key={`${dup}-${idx}`}
                                className="vertical-card-text text-[10px] font-mono tracking-[0.2em] text-zinc-300/80 whitespace-nowrap py-3"
                              >
                                {tickerLabel} <span className="text-zinc-600">•</span>
                              </span>
                            ))}
                          </div>
                        ))}
                      </div>
                    </div>
                    {/* Subtle Top & Bottom Fade Masks inside Strip */}
                    <div className="pointer-events-none absolute top-0 inset-x-0 h-5 bg-gradient-to-b from-[#0d0d12] to-transparent" />
                    <div className="pointer-events-none absolute bottom-0 inset-x-0 h-5 bg-gradient-to-t from-[#0d0d12] to-transparent" />
                  </div>
                </div>

                {/* BACK FACE (Live Scanning Barcode Pass) */}
                <div className="flip-face flip-back absolute inset-0 id-card-live rounded-[26px] overflow-hidden flex">
                  <div className="card-orb-2 pointer-events-none absolute -top-10 -right-10 w-36 h-36 rounded-full bg-emerald-400/[0.06] blur-2xl" />

                  <div className="relative z-10 flex-1 p-5 flex flex-col justify-between items-center text-center">
                    <div className="w-full flex items-center justify-between text-[10px] font-mono text-zinc-400">
                      <span>PEAK PASS</span>
                      <span className="flex items-center gap-1.5 text-emerald-400">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                        VERIFIED
                      </span>
                    </div>

                    <div className="relative px-4 py-3.5 rounded-2xl bg-black/45 border border-white/[0.07] w-full flex flex-col items-center overflow-hidden">
                      {/* Animated Live Laser Scan Line */}
                      <div className="barcode-scan-line top-2.5" />

                      <div className="flex items-center gap-[3px] h-11">
                        {[3, 1, 2, 4, 1, 2, 3, 1, 4, 2, 1, 3, 2, 1, 4, 2, 3, 1, 2].map(
                          (w, idx) => (
                            <span
                              key={idx}
                              className="bg-white/95 h-full rounded-[1px]"
                              style={{ width: `${w}px` }}
                            />
                          )
                        )}
                      </div>
                      <span className="text-[10px] font-mono tracking-[0.22em] text-zinc-300 mt-2">
                        {profile.rollNo || "VIT-PEAK"}
                      </span>
                    </div>

                    <div className="w-full flex items-center justify-between text-[10px] font-mono text-zinc-400">
                      <span>TARGET {formatPointer(profile.targetPointer)}</span>
                      <span>{profile.mdm || "NO MDM"}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Account & Preferences */}
            <div className="soothe-enter space-y-2 pt-1">
              <p className="text-xs text-zinc-400 px-1">Account & Preferences</p>

              <button
                onClick={openAccountDetails}
                className="w-full glass-card hover:bg-white/[0.075] active:scale-[0.99] rounded-2xl px-4 py-4 flex items-center justify-between transition-all duration-300 cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <UserCog size={18} className="text-zinc-200" />
                  <div className="text-left">
                    <span className="text-sm font-semibold block">Account Details</span>
                    <span className="text-[11px] text-zinc-400">
                      Edit info, branch, MDM or delete account
                    </span>
                  </div>
                </div>
                <ChevronRight size={16} className="text-zinc-400" />
              </button>

              <button
                onClick={() => setIdFlipped((f) => !f)}
                className="w-full glass-card hover:bg-white/[0.075] active:scale-[0.99] rounded-2xl px-4 py-4 flex items-center justify-between transition-all duration-300 cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <QrCode size={18} className="text-zinc-200" />
                  <span className="text-sm font-semibold">Flip Student ID Card</span>
                </div>
                <ChevronRight size={16} className="text-zinc-400" />
              </button>

              <div className="w-full glass-card rounded-2xl px-4 py-4 flex items-center justify-between opacity-65">
                <div className="flex items-center gap-3">
                  <Shield size={18} className="text-zinc-400" />
                  <span className="text-sm font-semibold">Admin Console</span>
                </div>
                <span className="text-[10px] font-mono px-2.5 py-0.5 rounded-full bg-white/10 text-zinc-300">
                  NEXT
                </span>
              </div>

              <button
                onClick={() => signOut(auth)}
                className="w-full glass-card hover:bg-rose-500/15 active:scale-[0.99] rounded-2xl px-4 py-4 flex items-center justify-between transition-all duration-300 cursor-pointer text-rose-400"
              >
                <div className="flex items-center gap-3">
                  <LogOut size={18} />
                  <span className="text-sm font-semibold">Sign Out</span>
                </div>
              </button>
            </div>

            {/* Creator / About Section */}
            <div className="soothe-enter space-y-2 pt-1">
              <p className="text-xs text-zinc-400 px-1">About the Creator</p>

              <div className="relative overflow-hidden glass-card rounded-[24px] p-4 space-y-3.5">
                <div className="card-orb-1 pointer-events-none absolute -top-10 -right-10 w-28 h-28 rounded-full bg-white/[0.05] blur-2xl" />

                <div className="relative z-10 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[10px] font-mono uppercase tracking-[0.18em] text-zinc-400">
                      CRAFTED BY
                    </p>
                    <h3 className="font-display text-base font-bold text-white mt-0.5">
                      Rachit
                    </h3>
                    <p className="text-[11px] text-zinc-400 mt-0.5">
                      Open-source academic tracker built for students.
                    </p>
                  </div>
                  <span className="text-[10px] font-mono px-2.5 py-1 rounded-full glass-input text-zinc-300 shrink-0">
                    @NotRachittt
                  </span>
                </div>

                <div className="relative z-10 grid grid-cols-2 gap-2">
                  <a
                    href={CREATOR_GITHUB_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="glass-input hover:bg-white/[0.08] active:scale-[0.98] rounded-2xl px-3.5 py-3 flex items-center justify-between gap-2 transition-all duration-200"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <GithubIcon />
                      <div className="min-w-0">
                        <span className="text-xs font-semibold text-white block truncate">
                          GitHub Repo
                        </span>
                        <span className="text-[10px] font-mono text-zinc-400 block truncate">
                          Source code
                        </span>
                      </div>
                    </div>
                    <ArrowUpRight size={14} className="text-zinc-400 shrink-0" />
                  </a>

                  <a
                    href={CREATOR_INSTAGRAM_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="glass-input hover:bg-white/[0.08] active:scale-[0.98] rounded-2xl px-3.5 py-3 flex items-center justify-between gap-2 transition-all duration-200"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <InstagramIcon />
                      <div className="min-w-0">
                        <span className="text-xs font-semibold text-white block truncate">
                          Instagram
                        </span>
                        <span className="text-[10px] font-mono text-zinc-400 block truncate">
                          @not.rachittt
                        </span>
                      </div>
                    </div>
                    <ArrowUpRight size={14} className="text-zinc-400 shrink-0" />
                  </a>
                </div>
              </div>

              {/* Clean Version Badge (No build subtitle) */}
              <div className="pt-3 text-center">
                <span className="inline-block text-[11px] font-mono text-zinc-500 px-3.5 py-1 rounded-full glass-input">
                  PEAK {APP_VERSION}
                </span>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Floating Frosted Liquid Glass Capsule Bottom Nav */}
      <div className="fixed bottom-5 inset-x-0 z-30 px-5 pointer-events-none">
        <nav className="max-w-[330px] mx-auto pointer-events-auto glass-capsule backdrop-blur-xl rounded-full p-1.5">
          <div className="relative grid grid-cols-4 items-center">
            <div
              ref={navPillRef}
              className="pointer-events-none absolute top-0 bottom-0 left-0 w-1/4 rounded-full glass-active-pill"
              style={{ willChange: "transform" }}
            />

            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setTab(item.id)}
                  aria-label={item.label}
                  className={`relative z-10 h-12 rounded-full flex items-center justify-center transition-colors duration-300 cursor-pointer ${
                    active ? "text-white" : "text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  <Icon
                    size={20}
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

      {/* Account Details & Permanent Delete Sheet */}
      {accountOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center">
          <div
            ref={accountBackdropRef}
            onClick={closeAccountSheet}
            className="fixed inset-0 bg-black/65 backdrop-blur-md"
          />

          <div
            ref={accountSheetRef}
            className="glass-sheet relative z-10 w-full max-w-md max-h-[88vh] overflow-y-auto rounded-t-[32px] p-6 pb-8 space-y-6"
          >
            <div className="flex justify-center">
              <div className="w-11 h-1 rounded-full bg-white/15" />
            </div>

            <div className="text-center">
              <h3 className="font-display text-xl font-bold">Account Details</h3>
              <p className="text-[11px] font-mono text-zinc-400 mt-0.5">
                {profile.email}
              </p>
            </div>

            <form onSubmit={handleUpdateProfile} className="space-y-5">
              <div className="space-y-1.5">
                <label className="text-xs text-zinc-400">Name</label>
                <input
                  required
                  type="text"
                  value={editForm.name}
                  onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                  className="w-full glass-input rounded-2xl px-4 py-3 text-sm text-white outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs text-zinc-400">Roll Number</label>
                <input
                  required
                  type="text"
                  value={editForm.rollNo}
                  onChange={(e) => setEditForm({ ...editForm, rollNo: e.target.value })}
                  className="w-full glass-input rounded-2xl px-4 py-3 text-sm text-white outline-none"
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs text-zinc-400">Branch</label>
                <div className="grid grid-cols-5 gap-1.5">
                  {BRANCH_LIST.map((b) => (
                    <button
                      key={b}
                      type="button"
                      onClick={() => setEditForm({ ...editForm, branch: b })}
                      className={`py-2.5 rounded-xl text-xs font-mono font-semibold cursor-pointer transition-all ${
                        editForm.branch === b
                          ? "bg-white text-black"
                          : "glass-input text-zinc-400"
                      }`}
                    >
                      {b}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs text-zinc-400">Semester</label>
                <div className="grid grid-cols-8 gap-1.5">
                  {SEM_LIST.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setEditForm({ ...editForm, currentSem: s })}
                      className={`py-2.5 rounded-xl text-xs font-mono font-semibold cursor-pointer transition-all ${
                        editForm.currentSem === s
                          ? "bg-white text-black"
                          : "glass-input text-zinc-400"
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-zinc-400">Target Pointer</span>
                  <span className="font-mono text-emerald-400">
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
                          isSelected
                            ? "bg-white text-black"
                            : "glass-input text-zinc-400"
                        }`}
                      >
                        {p}
                      </button>
                    );
                  })}
                </div>

                <div className="glass-input rounded-2xl px-4 py-2.5 flex items-center justify-between gap-3">
                  <span className="text-[11px] text-zinc-400 shrink-0">Custom SGPI</span>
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
                    className="w-full text-right bg-transparent text-xs font-mono text-white placeholder:text-zinc-600 outline-none"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs text-zinc-400">
                  MDM Elective <span className="text-zinc-500">(Optional)</span>
                </label>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setEditForm({ ...editForm, mdm: "" })}
                    className={`px-3.5 py-2 rounded-full text-xs font-semibold cursor-pointer transition ${
                      editForm.mdm === ""
                        ? "bg-white text-black"
                        : "glass-input text-zinc-400"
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
                          ? "bg-white text-black"
                          : "glass-input text-zinc-400"
                      }`}
                    >
                      {opt.name}
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex items-start gap-2.5 text-xs text-zinc-400 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={editForm.resetSubjects}
                  onChange={(e) =>
                    setEditForm({ ...editForm, resetSubjects: e.target.checked })
                  }
                  className="mt-0.5"
                />
                <span>Reload subjects for selected MDM (clears entered marks)</span>
              </label>

              <div className="grid grid-cols-2 gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={closeAccountSheet}
                  className="py-3.5 rounded-full glass-input text-zinc-300 text-sm font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="py-3.5 rounded-full bg-white text-black text-sm font-semibold cursor-pointer active:scale-[0.98] transition"
                >
                  Save Changes
                </button>
              </div>
            </form>

            {/* Danger Zone */}
            <div className="pt-5 border-t border-white/[0.06] space-y-3">
              <div className="flex items-center gap-2 text-rose-400 text-xs font-semibold">
                <AlertTriangle size={14} />
                <span>Danger Zone</span>
              </div>

              {!deleteStep ? (
                <button
                  type="button"
                  onClick={() => setDeleteStep(true)}
                  className="w-full py-3 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs font-semibold flex items-center justify-center gap-2 hover:bg-rose-500/15 transition cursor-pointer"
                >
                  <Trash2 size={14} />
                  Delete Account Permanently
                </button>
              ) : (
                <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/25 space-y-3">
                  <p className="text-xs text-rose-200/90 leading-relaxed">
                    This action cannot be undone and will{" "}
                    <strong className="text-white">permanently erase all your data</strong>{" "}
                    — including your profile, marks, timetable, and attendance. Please
                    think carefully before proceeding. Type{" "}
                    <strong className="font-mono text-white">DELETE</strong> below to
                    confirm:
                  </p>
                  <input
                    type="text"
                    value={deleteConfirmText}
                    onChange={(e) => setDeleteConfirmText(e.target.value)}
                    placeholder="Type DELETE to confirm"
                    className="w-full glass-input rounded-xl px-3.5 py-2.5 text-xs font-mono text-white outline-none"
                  />
                  {deleteError && (
                    <p className="text-[11px] text-rose-300">{deleteError}</p>
                  )}
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setDeleteStep(false);
                        setDeleteConfirmText("");
                        setDeleteError("");
                      }}
                      className="py-2.5 rounded-full glass-input text-xs text-zinc-300 font-semibold cursor-pointer"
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

      {/* Subject Marks Bottom Sheet */}
      <SubjectDrawer
        subject={activeSubject}
        onClose={() => setActiveCode(null)}
        onUpdate={updateMark}
      />
    </div>
  );
}