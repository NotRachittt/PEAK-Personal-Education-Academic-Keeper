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
import { APP_VERSION, APP_BUILD_NAME } from "./version";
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
  Check,
  X,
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
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const NAV_ITEMS = [
  { id: "home", icon: Home, label: "Home" },
  { id: "marks", icon: BookOpen, label: "Marks" },
  { id: "attendance", icon: CalendarCheck, label: "Attendance" },
  { id: "profile", icon: User, label: "Profile" },
];

function getTodayInfo() {
  const d = new Date();
  const off = d.getTimezoneOffset();
  const iso = new Date(d.getTime() - off * 60000).toISOString().split("T")[0];
  const idx = d.getDay();
  const dayKey = idx === 0 ? "Sun" : DAYS[idx - 1];
  return { iso, dayKey };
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
    setEditForm({
      name: profile.name || "",
      rollNo: profile.rollNo || "",
      branch: profile.branch || "EXTC",
      currentSem: profile.currentSem || 4,
      mdm: profile.mdm || "",
      targetPointer: String(profile.targetPointer ?? "9.0"),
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

      // Re-authenticate safely if login is older than 4 mins so Firestore + Auth delete stay atomic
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
          ? "Google verification cancel ho gaya. Delete karne ke liye verify karo."
          : err.message || "Delete failed. Dobara try karo."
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

  // Floating Today's Lecture Bar
  const { iso: todayISO, dayKey: todayKey } = getTodayInfo();
  const todaysSlots = profile?.timetable?.[todayKey] || [];
  const todayLogs = profile?.attendanceLogs?.[todayISO] || {};
  const nextUnmarkedSlot = !todayLogs.__holiday
    ? todaysSlots.find((s) => !todayLogs[s.id]?.status) || todaysSlots[0]
    : null;
  const courseMap = Object.fromEntries(subjects.map((s) => [s.code, s.name]));

  const quickMarkSlot = async (slot, status) => {
    if (!slot) return;
    const prev = todayLogs[slot.id]?.status;
    const nextDayLog = { ...todayLogs };
    if (prev === status) delete nextDayLog[slot.id];
    else nextDayLog[slot.id] = { status, courseCode: slot.courseCode };
    const nextLogs = { ...(profile.attendanceLogs || {}), [todayISO]: nextDayLog };
    setProfile((p) => ({ ...p, attendanceLogs: nextLogs }));
    await setDoc(doc(db, "users", user.uid), { attendanceLogs: nextLogs }, { merge: true });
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
            Marks, 9-pointer radar aur daily attendance — clean & fluid.
          </p>
          <button
            onClick={handleLogin}
            className="mt-8 w-full bg-white text-black font-semibold py-3.5 px-4 rounded-full text-sm flex items-center justify-center gap-2 active:scale-[0.98] transition cursor-pointer shadow-[0_8px_28px_rgba(255,255,255,0.2)]"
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
      <div className="min-h-screen relative flex items-center justify-center p-4 py-8">
        <div className="liquid-ambient" />
        <form
          onSubmit={handleSaveOnboarding}
          className="relative z-10 w-full max-w-md glass-card rounded-[32px] p-6 space-y-5"
        >
          <div>
            <p className="text-[11px] font-mono text-zinc-400 uppercase tracking-wider">
              Setup · {APP_VERSION}
            </p>
            <h2 className="font-display text-2xl font-bold text-white mt-1">
              Apni Details Set Karo
            </h2>
          </div>

          <div>
            <label className="text-xs text-zinc-400">Tumhara Naam kya hai?</label>
            <input
              required
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g. Rachit"
              className="mt-1.5 w-full glass-input rounded-2xl px-4 py-3 text-sm text-white outline-none"
            />
          </div>

          <div>
            <label className="text-xs text-zinc-400">Semester</label>
            <div className="mt-1.5 grid grid-cols-8 gap-1.5">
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-zinc-400">Roll Number</label>
              <input
                required
                type="text"
                value={rollNo}
                onChange={(e) => setRollNo(e.target.value)}
                placeholder="25104B0018"
                className="mt-1.5 w-full glass-input rounded-2xl px-4 py-3 text-sm text-white outline-none"
              />
            </div>

            <div>
              <label className="text-xs text-zinc-400">Branch</label>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {BRANCH_LIST.map((b) => (
                  <button
                    key={b}
                    type="button"
                    onClick={() => setBranch(b)}
                    className={`px-2.5 py-2 rounded-xl text-xs font-mono font-semibold transition-all duration-200 cursor-pointer ${
                      branch === b ? "bg-white text-black" : "glass-input text-zinc-400"
                    }`}
                  >
                    {b}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <div className="flex justify-between text-xs">
              <span className="text-zinc-400">Target Pointer</span>
              <span className="font-mono text-emerald-400">
                {Number(targetPointer || 0).toFixed(1)}
              </span>
            </div>
            <div className="mt-1.5 flex items-center gap-1.5">
              {POINTER_PRESETS.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setTargetPointer(String(p))}
                  className={`flex-1 py-2.5 rounded-xl text-xs font-mono font-semibold transition-all duration-200 cursor-pointer ${
                    Number(targetPointer) === p
                      ? "bg-white text-black"
                      : "glass-input text-zinc-400"
                  }`}
                >
                  {p}
                </button>
              ))}
              <input
                type="text"
                inputMode="decimal"
                value={targetPointer}
                onChange={(e) => setTargetPointer(e.target.value)}
                className="w-14 text-center glass-input rounded-xl py-2.5 text-xs font-mono text-white outline-none"
              />
            </div>
          </div>

          <div>
            <label className="text-xs text-zinc-400">
              MDM Elective <span className="text-zinc-500">(Optional)</span>
            </label>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setMdm("")}
                className={`px-3 py-2 rounded-full text-xs font-semibold transition-all duration-200 cursor-pointer ${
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
                  className={`px-3 py-2 rounded-full text-xs font-semibold transition-all duration-200 cursor-pointer ${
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
            className="w-full bg-white text-black font-semibold py-3.5 rounded-full text-sm cursor-pointer active:scale-[0.98] transition shadow-[0_8px_24px_rgba(255,255,255,0.16)]"
          >
            Open Dashboard
          </button>
        </form>
      </div>
    );
  }

  const firstName = (profile.name || "Student").trim().split(/\s+/)[0];
  const shortUid = (profile.uid || "00000000").slice(0, 10).toUpperCase();

  // 3. Main Liquid Glass App Shell
  return (
    <div className="min-h-screen text-white pb-44 relative">
      <div className="liquid-ambient" />

      <main ref={viewRef} className="relative z-10 max-w-md mx-auto px-4 pt-5 space-y-5">
        {/* Minimal Top Header (No [P] logo — clean Branch & Sem + Avatar) */}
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

            {/* Liquid Glass Big SGPI Card */}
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
                    Target {Number(profile.targetPointer).toFixed(1)}
                  </p>
                </div>
              </div>

              <div className="pt-2.5 border-t border-white/[0.08] flex items-center justify-between text-xs text-zinc-300">
                <span>View Marks & 9-Pointer Radar</span>
                <ChevronRight size={15} className="text-zinc-400" />
              </div>
            </div>

            {/* Courses List */}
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
                      className="w-full text-left glass-card hover:bg-white/[0.09] active:scale-[0.985] rounded-2xl px-4 py-3.5 transition-all duration-300 flex items-center justify-between gap-3 cursor-pointer"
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
                                ? "bg-emerald-400/15 text-emerald-300 border border-emerald-400/25"
                                : st.grade === "A"
                                ? "bg-sky-400/15 text-sky-300 border border-sky-400/25"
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
                      ? "bg-white text-black shadow-[0_4px_14px_rgba(255,255,255,0.2)]"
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
                    className="w-full text-left glass-card hover:bg-white/[0.09] active:scale-[0.985] rounded-2xl p-4 transition-all duration-300 flex items-center justify-between gap-3 cursor-pointer"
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

        {/* TAB 4: PROFILE + 1-SECOND 3D 180° FLIP ID CARD + ACCOUNT DETAILS */}
        {tab === "profile" && (
          <div className="space-y-4">
            <div className="soothe-enter pt-1">
              <h1 className="font-display text-2xl font-bold tracking-tight">
                Hello again, {firstName}
              </h1>
            </div>

            {/* True 3D 180-Degree Flip Card (Takes 1 full second) */}
            <div
              onClick={() => setIdFlipped((f) => !f)}
              className="soothe-enter flip-scene cursor-pointer select-none"
            >
              <div className={`flip-card ${idFlipped ? "is-flipped" : ""}`}>
                {/* FRONT FACE */}
                <div className="flip-face glass-card rounded-[26px] overflow-hidden flex min-h-[184px]">
                  <div className="flex-1 p-5 flex flex-col justify-between">
                    <div className="flex items-center justify-between text-[10px] font-mono text-zinc-400">
                      <span>STUDENT USR#{shortUid}</span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openAccountDetails();
                        }}
                        className="p-1 text-zinc-400 hover:text-white cursor-pointer"
                        title="Account Details"
                      >
                        <Pencil size={12} />
                      </button>
                    </div>

                    <div className="flex items-center gap-4 my-3">
                      <div className="w-16 h-16 rounded-full bg-white/10 overflow-hidden shrink-0 ring-1 ring-white/20 flex items-center justify-center text-xl font-bold">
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

                      <div className="min-w-0">
                        <p className="text-[10px] font-mono uppercase tracking-wider text-zinc-400">
                          ID CARD OF
                        </p>
                        <h2 className="font-display text-xl font-bold text-white truncate mt-0.5">
                          {profile.name}
                        </h2>
                        <p className="text-[11px] font-mono text-zinc-300 mt-1">
                          {profile.rollNo} · {profile.branch} Sem {profile.currentSem}
                        </p>
                      </div>
                    </div>

                    <p className="text-[10px] font-mono text-zinc-500">
                      Tap card to flip 180°
                    </p>
                  </div>

                  {/* Right Vertical Dashed Strip */}
                  <div className="w-9 border-l border-dashed border-white/15 flex items-center justify-center py-3 bg-white/[0.02]">
                    <span className="vertical-card-text text-[10px] font-mono tracking-widest text-zinc-400 whitespace-nowrap">
                      {firstName}'s CARD · {firstName}
                    </span>
                  </div>
                </div>

                {/* BACK FACE (180° rotated) */}
                <div className="flip-face flip-back absolute inset-0 glass-card rounded-[26px] overflow-hidden flex">
                  <div className="flex-1 p-5 flex flex-col justify-between items-center text-center">
                    <div className="w-full flex items-center justify-between text-[10px] font-mono text-zinc-400">
                      <span>PEAK PASS</span>
                      <span className="text-emerald-400">VERIFIED</span>
                    </div>

                    <div className="px-4 py-3 rounded-2xl bg-black/45 border border-white/15 w-full flex flex-col items-center">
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
                      <span>TARGET {Number(profile.targetPointer).toFixed(1)}</span>
                      <span>{profile.mdm || "NO MDM"}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Settings & Account Section */}
            <div className="soothe-enter space-y-2 pt-1">
              <p className="text-xs text-zinc-400 px-1">Account & Preferences</p>

              <button
                onClick={openAccountDetails}
                className="w-full glass-card hover:bg-white/[0.09] active:scale-[0.99] rounded-2xl px-4 py-4 flex items-center justify-between transition-all duration-300 cursor-pointer"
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
                className="w-full glass-card hover:bg-white/[0.09] active:scale-[0.99] rounded-2xl px-4 py-4 flex items-center justify-between transition-all duration-300 cursor-pointer"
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

              {/* App Version Footer */}
              <div className="pt-4 text-center">
                <span className="inline-block text-[11px] font-mono text-zinc-500 px-3 py-1 rounded-full glass-input">
                  PEAK {APP_VERSION} · {APP_BUILD_NAME}
                </span>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Floating Today's Lecture Bar (Above Floating Capsule Nav) */}
      <div className="fixed bottom-[94px] inset-x-0 z-30 px-4 pointer-events-none">
        <div className="max-w-md mx-auto pointer-events-auto glass-capsule rounded-full px-4 py-2.5 flex items-center justify-between gap-3">
          {nextUnmarkedSlot ? (
            <>
              <div
                onClick={() => setTab("attendance")}
                className="min-w-0 flex-1 cursor-pointer pl-1"
              >
                <p className="text-xs font-semibold text-white truncate">
                  {courseMap[nextUnmarkedSlot.courseCode] || nextUnmarkedSlot.courseCode}
                </p>
                <p className="text-[10px] font-mono text-zinc-400 truncate">
                  Today {nextUnmarkedSlot.time} · {nextUnmarkedSlot.courseCode}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  onClick={() => quickMarkSlot(nextUnmarkedSlot, "present")}
                  className={`w-8 h-8 rounded-full flex items-center justify-center cursor-pointer transition-all duration-200 ${
                    todayLogs[nextUnmarkedSlot.id]?.status === "present"
                      ? "bg-emerald-400 text-black"
                      : "bg-white/10 text-white hover:bg-emerald-400 hover:text-black"
                  }`}
                  title="Mark Present"
                >
                  <Check size={14} />
                </button>
                <button
                  onClick={() => quickMarkSlot(nextUnmarkedSlot, "absent")}
                  className={`w-8 h-8 rounded-full flex items-center justify-center cursor-pointer transition-all duration-200 ${
                    todayLogs[nextUnmarkedSlot.id]?.status === "absent"
                      ? "bg-rose-500 text-white"
                      : "bg-white/10 text-zinc-300 hover:bg-rose-500 hover:text-white"
                  }`}
                  title="Mark Absent"
                >
                  <X size={14} />
                </button>
              </div>
            </>
          ) : (
            <div
              onClick={() => setTab("attendance")}
              className="flex items-center justify-between w-full cursor-pointer px-1 py-0.5"
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold text-white truncate">
                  {todayLogs.__holiday
                    ? "Holiday Today"
                    : `${profile.branch} Sem ${profile.currentSem} Timetable`}
                </p>
                <p className="text-[10px] font-mono text-zinc-400 truncate">
                  {todayLogs.__holiday
                    ? "No lectures counted today"
                    : "Tap to add today's lectures"}
                </p>
              </div>
              <ChevronRight size={15} className="text-zinc-400 shrink-0" />
            </div>
          )}
        </div>
      </div>

      {/* Floating Liquid Glass Capsule Bottom Nav (Detached from Bottom Edge + Swiping Curve) */}
      <div className="fixed bottom-5 inset-x-0 z-30 px-5 pointer-events-none">
        <nav className="max-w-[330px] mx-auto pointer-events-auto glass-capsule rounded-full p-1.5">
          <div className="relative grid grid-cols-4 items-center">
            {/* Animated Swiping Liquid Glass Curve Capsule */}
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

      {/* Account Details & Permanent Delete Sheet (Liquid Glass) */}
      {accountOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center">
          <div
            ref={accountBackdropRef}
            onClick={closeAccountSheet}
            className="fixed inset-0 bg-black/65 backdrop-blur-md"
          />

          <div
            ref={accountSheetRef}
            className="glass-sheet relative z-10 w-full max-w-md max-h-[90vh] overflow-y-auto rounded-t-[32px] p-6 space-y-5"
          >
            <div className="flex justify-center">
              <div className="w-11 h-1 rounded-full bg-white/25" />
            </div>

            <div className="text-center">
              <h3 className="font-display text-xl font-bold">Account Details</h3>
              <p className="text-[11px] font-mono text-zinc-400 mt-0.5">
                {profile.email}
              </p>
            </div>

            <form onSubmit={handleUpdateProfile} className="space-y-4">
              <div>
                <label className="text-xs text-zinc-400">Name</label>
                <input
                  required
                  type="text"
                  value={editForm.name}
                  onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                  className="mt-1 w-full glass-input rounded-2xl px-4 py-3 text-sm text-white outline-none"
                />
              </div>

              <div>
                <label className="text-xs text-zinc-400">Semester</label>
                <div className="mt-1.5 grid grid-cols-8 gap-1.5">
                  {SEM_LIST.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setEditForm({ ...editForm, currentSem: s })}
                      className={`py-2 rounded-xl text-xs font-mono font-semibold cursor-pointer transition-all ${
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

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-zinc-400">Roll Number</label>
                  <input
                    required
                    type="text"
                    value={editForm.rollNo}
                    onChange={(e) => setEditForm({ ...editForm, rollNo: e.target.value })}
                    className="mt-1 w-full glass-input rounded-2xl px-3.5 py-2.5 text-sm text-white outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs text-zinc-400">Branch</label>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {BRANCH_LIST.map((b) => (
                      <button
                        key={b}
                        type="button"
                        onClick={() => setEditForm({ ...editForm, branch: b })}
                        className={`px-2 py-1.5 rounded-lg text-[11px] font-mono font-semibold cursor-pointer transition ${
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
              </div>

              <div>
                <label className="text-xs text-zinc-400">Target Pointer</label>
                <div className="mt-1.5 flex items-center gap-1.5">
                  {POINTER_PRESETS.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() =>
                        setEditForm({ ...editForm, targetPointer: String(p) })
                      }
                      className={`flex-1 py-2 rounded-xl text-xs font-mono font-semibold cursor-pointer transition ${
                        Number(editForm.targetPointer) === p
                          ? "bg-white text-black"
                          : "glass-input text-zinc-400"
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                  <input
                    type="text"
                    inputMode="decimal"
                    value={editForm.targetPointer}
                    onChange={(e) =>
                      setEditForm({ ...editForm, targetPointer: e.target.value })
                    }
                    className="w-14 text-center glass-input rounded-xl py-2 text-xs font-mono text-white outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs text-zinc-400">MDM Elective (Optional)</label>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setEditForm({ ...editForm, mdm: "" })}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition ${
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
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition ${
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

              <label className="flex items-center gap-2 text-xs text-zinc-400 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={editForm.resetSubjects}
                  onChange={(e) =>
                    setEditForm({ ...editForm, resetSubjects: e.target.checked })
                  }
                />
                Reload subjects for selected MDM (clears entered marks)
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

            {/* Danger Zone: Permanent Delete Account */}
            <div className="pt-4 border-t border-white/10 space-y-3">
              <div className="flex items-center gap-2 text-rose-400 text-xs font-semibold">
                <AlertTriangle size={14} />
                <span>Danger Zone</span>
              </div>

              {!deleteStep ? (
                <button
                  type="button"
                  onClick={() => setDeleteStep(true)}
                  className="w-full py-3 rounded-2xl bg-rose-500/10 border border-rose-500/25 text-rose-400 text-xs font-semibold flex items-center justify-center gap-2 hover:bg-rose-500/20 transition cursor-pointer"
                >
                  <Trash2 size={14} />
                  Delete Account Permanently
                </button>
              ) : (
                <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 space-y-3">
                  <p className="text-xs text-rose-200 leading-relaxed">
                    Isse aapka poora profile, marks, timetable aur attendance{" "}
                    <strong>permanently delete</strong> ho jayega. Confirm karne ke liye
                    neeche <strong className="font-mono text-white">DELETE</strong> likho:
                  </p>
                  <input
                    type="text"
                    value={deleteConfirmText}
                    onChange={(e) => setDeleteConfirmText(e.target.value)}
                    placeholder="Type DELETE"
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