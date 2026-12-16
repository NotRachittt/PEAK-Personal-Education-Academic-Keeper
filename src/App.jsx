import { useEffect, useRef, useState } from "react";
import { signInWithPopup, signOut, onAuthStateChanged } from "firebase/auth";
import { doc, getDoc, setDoc } from "firebase/firestore";
import gsap from "gsap";
import { auth, googleProvider, db } from "./firebase";
import { buildSem4Subjects, calcSubjectStats } from "./data/vitTemplates";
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
  const [tab, setTab] = useState("home"); // "home" | "marks" | "attendance" | "profile"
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

  // Edit Profile Sheet
  const [editOpen, setEditOpen] = useState(false);
  const [editForm, setEditForm] = useState({
    name: "",
    rollNo: "",
    branch: "EXTC",
    currentSem: 4,
    mdm: "",
    targetPointer: "9.0",
    resetSubjects: false,
  });

  const viewRef = useRef(null);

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

  // Smooth GSAP tab fade-slide
  useEffect(() => {
    if (!viewRef.current || !profile) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        ".mochy-enter",
        { opacity: 0, y: 10 },
        { opacity: 1, y: 0, duration: 0.28, stagger: 0.04, ease: "power2.out" }
      );
    }, viewRef);
    return () => ctx.revert();
  }, [tab, profile]);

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

  const openEditProfile = () => {
    setEditForm({
      name: profile.name || "",
      rollNo: profile.rollNo || "",
      branch: profile.branch || "EXTC",
      currentSem: profile.currentSem || 4,
      mdm: profile.mdm || "",
      targetPointer: String(profile.targetPointer ?? "9.0"),
      resetSubjects: false,
    });
    setEditOpen(true);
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
    setEditOpen(false);
  };

  const updateMark = async (code, field, value) => {
    const updated = subjects.map((s) => (s.code === code ? { ...s, [field]: value } : s));
    setSubjects(updated);
    await setDoc(doc(db, "users", user.uid), { subjects: updated }, { merge: true });
  };

  // SGPI Math
  const graded = subjects
    .map((s) => ({ credits: s.credits, ...calcSubjectStats(s) }))
    .filter((s) => s.points !== null);
  const totalCredits = subjects.reduce((a, b) => a + b.credits, 0);
  const gradedCredits = graded.reduce((a, b) => a + b.credits, 0);
  const sgpiNum =
    gradedCredits > 0
      ? graded.reduce((a, b) => a + b.credits * b.points, 0) / gradedCredits
      : null;
  const sgpiStr = sgpiNum !== null ? sgpiNum.toFixed(2) : null;

  // Today's floating lecture pill logic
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
      <div className="min-h-screen bg-black flex items-center justify-center text-xs font-mono text-zinc-500">
        Loading PEAK...
      </div>
    );
  }

  // 1. Login Screen
  if (!user) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center p-6">
        <div className="w-full max-w-sm bg-[#161618] rounded-[28px] p-8">
          <div className="w-11 h-11 rounded-2xl bg-white text-black flex items-center justify-center font-extrabold text-lg">
            P
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-white mt-5">
            PEAK
          </h1>
          <p className="text-sm text-zinc-400 mt-2 leading-relaxed">
            Marks, 9-pointer radar aur daily attendance — clean & fast.
          </p>
          <button
            onClick={handleLogin}
            className="mt-8 w-full bg-white text-black font-bold py-3.5 px-4 rounded-full text-sm flex items-center justify-center gap-2 active:scale-[0.98] transition cursor-pointer"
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
      <div className="min-h-screen bg-black flex items-center justify-center p-4 py-8">
        <form
          onSubmit={handleSaveOnboarding}
          className="w-full max-w-md bg-[#161618] rounded-[28px] p-6 space-y-5"
        >
          <div>
            <p className="text-[11px] font-mono text-zinc-500 uppercase">Setup</p>
            <h2 className="text-2xl font-bold text-white mt-1">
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
              className="mt-1.5 w-full bg-[#0c0c0e] rounded-2xl px-4 py-3 text-sm text-white outline-none focus:ring-1 focus:ring-white/30"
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
                  className={`py-2.5 rounded-xl text-xs font-mono font-bold transition cursor-pointer ${
                    sem === s ? "bg-white text-black" : "bg-[#0c0c0e] text-zinc-500"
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
                className="mt-1.5 w-full bg-[#0c0c0e] rounded-2xl px-4 py-3 text-sm text-white outline-none"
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
                    className={`px-2.5 py-2 rounded-xl text-xs font-mono font-semibold transition cursor-pointer ${
                      branch === b ? "bg-white text-black" : "bg-[#0c0c0e] text-zinc-500"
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
                  className={`flex-1 py-2.5 rounded-xl text-xs font-mono font-bold transition cursor-pointer ${
                    Number(targetPointer) === p
                      ? "bg-white text-black"
                      : "bg-[#0c0c0e] text-zinc-500"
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
                className="w-14 text-center bg-[#0c0c0e] rounded-xl py-2.5 text-xs font-mono text-white outline-none"
              />
            </div>
          </div>

          <div>
            <label className="text-xs text-zinc-400">
              MDM Elective <span className="text-zinc-600">(Optional)</span>
            </label>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setMdm("")}
                className={`px-3 py-2 rounded-full text-xs font-semibold transition cursor-pointer ${
                  mdm === "" ? "bg-white text-black" : "bg-[#0c0c0e] text-zinc-500"
                }`}
              >
                No MDM
              </button>
              {MDM_LIST.map((opt) => (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => setMdm(opt.name)}
                  className={`px-3 py-2 rounded-full text-xs font-semibold transition cursor-pointer ${
                    mdm === opt.name ? "bg-white text-black" : "bg-[#0c0c0e] text-zinc-500"
                  }`}
                >
                  {opt.name}
                </button>
              ))}
            </div>
          </div>

          <button
            type="submit"
            className="w-full bg-white text-black font-bold py-3.5 rounded-full text-sm cursor-pointer active:scale-[0.98] transition"
          >
            Open Dashboard
          </button>
        </form>
      </div>
    );
  }

  const firstName = (profile.name || "Student").trim().split(/\s+/)[0];
  const shortUid = (profile.uid || "00000000").slice(0, 10).toUpperCase();

  const navItems = [
    { id: "home", icon: Home },
    { id: "marks", icon: BookOpen },
    { id: "attendance", icon: CalendarCheck },
    { id: "profile", icon: User },
  ];

  // 3. Mochy OLED App Shell
  return (
    <div className="min-h-screen bg-black text-white pb-36">
      <main ref={viewRef} className="max-w-md mx-auto px-4 pt-4 space-y-5">
        {/* Top App Bar (Exact Mochy layout: Brand mark left, Avatar right) */}
        <header className="flex items-center justify-between py-1">
          <button
            onClick={() => setTab("home")}
            className="flex items-center gap-2 cursor-pointer"
          >
            <div className="w-8 h-8 rounded-xl bg-[#161618] flex items-center justify-center font-extrabold text-sm text-white">
              P
            </div>
            <span className="font-bold text-sm tracking-tight text-zinc-300">
              {profile.branch} · S{profile.currentSem}
            </span>
          </button>

          <button
            onClick={() => setTab("profile")}
            className="w-8 h-8 rounded-full overflow-hidden bg-[#161618] flex items-center justify-center text-xs font-bold cursor-pointer ring-1 ring-white/10"
          >
            {profile.photoURL ? (
              <img src={profile.photoURL} alt="" className="w-full h-full object-cover" />
            ) : (
              firstName[0]
            )}
          </button>
        </header>

        {/* TAB 1: HOME (Mochy Home + Recap Cards) */}
        {tab === "home" && (
          <div className="space-y-4">
            <div className="mochy-enter pt-1">
              <h1 className="text-3xl font-bold tracking-tight">Home</h1>
              <p className="text-xs text-zinc-500 mt-0.5">
                Hello again, {firstName}!
              </p>
            </div>

            {/* Big SGPI Card (Mochy 0h 1m style) */}
            <div
              onClick={() => setTab("marks")}
              className="mochy-enter bg-[#161618] rounded-[22px] p-5 space-y-3 cursor-pointer active:scale-[0.99] transition"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-baseline gap-1">
                  <span className="text-5xl font-bold tabular-nums tracking-tight">
                    {sgpiStr ? sgpiStr.split(".")[0] : "--"}
                  </span>
                  {sgpiStr && (
                    <span className="text-2xl font-bold text-zinc-400">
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

              <div className="pt-2.5 border-t border-white/[0.06] flex items-center justify-between text-xs text-zinc-400">
                <span>View Marks & 9-Pointer Radar</span>
                <ChevronRight size={15} />
              </div>
            </div>

            {/* Section Header + Subjects List */}
            <div className="mochy-enter space-y-2.5 pt-1">
              <div className="flex items-center justify-between px-0.5">
                <h2 className="text-base font-bold">Your Courses</h2>
                <button
                  onClick={() => setTab("marks")}
                  className="text-xs text-zinc-400 hover:text-white flex items-center gap-0.5 cursor-pointer"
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
                      className="w-full text-left bg-[#161618] hover:bg-[#1c1c1f] active:scale-[0.99] rounded-2xl px-4 py-3.5 transition flex items-center justify-between gap-3 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="text-[11px] font-mono text-zinc-500">
                          {sub.code} · {sub.credits} Cr
                        </p>
                        <p className="text-sm font-semibold text-white truncate mt-0.5">
                          {sub.name}
                        </p>
                      </div>

                      <div className="text-right shrink-0">
                        {st.grade !== "-" ? (
                          <span
                            className={`text-xs font-mono font-bold px-2.5 py-1 rounded-full ${
                              st.grade === "O"
                                ? "bg-emerald-500/15 text-emerald-400"
                                : st.grade === "A"
                                ? "bg-sky-500/15 text-sky-400"
                                : "bg-zinc-800 text-zinc-300"
                            }`}
                          >
                            {st.grade} · {st.pct}%
                          </span>
                        ) : hasInt && st.needForA !== null ? (
                          <span className="text-[11px] font-mono text-zinc-400">
                            Need {st.needForA}/{sub.eseMax}
                          </span>
                        ) : (
                          <ChevronRight size={16} className="text-zinc-600" />
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: MARKS (Mochy Search + Filter Pills + Cards) */}
        {tab === "marks" && (
          <div className="space-y-4">
            <div className="mochy-enter">
              <h1 className="text-3xl font-bold tracking-tight">Marks</h1>
            </div>

            {/* Mochy Search Pill */}
            <div className="mochy-enter bg-[#161618] rounded-full px-4 py-2.5 flex items-center gap-2.5">
              <Search size={16} className="text-zinc-500 shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search subjects or course code..."
                className="w-full bg-transparent text-xs text-white placeholder:text-zinc-500 outline-none"
              />
            </div>

            {/* Filter Pills */}
            <div className="mochy-enter flex gap-1.5 overflow-x-auto">
              {["All", "Theory", "Labs", "Projects"].map((f) => (
                <button
                  key={f}
                  onClick={() => setFilter(f)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition shrink-0 ${
                    filter === f
                      ? "bg-white text-black"
                      : "bg-[#161618] text-zinc-400 hover:text-white"
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>

            {/* Subject Cards */}
            <div className="mochy-enter space-y-2">
              {filteredSubjects.map((sub) => {
                const st = calcSubjectStats(sub);
                const hasInt =
                  sub.isaDirect !== "" || sub.mse1 !== "" || sub.mse2 !== "";

                return (
                  <button
                    key={sub.code}
                    onClick={() => setActiveCode(sub.code)}
                    className="w-full text-left bg-[#161618] hover:bg-[#1c1c1f] active:scale-[0.99] rounded-2xl p-4 transition flex items-center justify-between gap-3 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-[11px] font-mono text-zinc-500">
                        {sub.code} · {sub.credits} Cr · {sub.mode}
                      </p>
                      <p className="text-sm font-bold text-white truncate mt-0.5">
                        {sub.name}
                      </p>
                      <p className="text-[11px] font-mono text-zinc-400 mt-1">
                        {hasInt
                          ? `Int: ${st.internalTotal}/${sub.isaMax + sub.mseMax}${
                              st.needForA !== null ? ` · 9-Pt ESE: ${st.needForA}/${sub.eseMax}` : ""
                            }`
                          : "Tap to add marks"}
                      </p>
                    </div>

                    <div className="shrink-0">
                      <span
                        className={`text-xs font-mono font-bold px-3 py-1.5 rounded-full ${
                          st.grade === "O"
                            ? "bg-emerald-500/15 text-emerald-400"
                            : st.grade === "A"
                            ? "bg-sky-500/15 text-sky-400"
                            : st.grade === "-"
                            ? "bg-[#0c0c0e] text-zinc-400"
                            : "bg-amber-500/15 text-amber-400"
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
            <div className="mochy-enter">
              <h1 className="text-3xl font-bold tracking-tight">Attendance</h1>
            </div>
            <div className="mochy-enter">
              <AttendanceTab
                uid={user.uid}
                subjects={subjects}
                profile={profile}
                onProfilePatch={(patch) => setProfile((prev) => ({ ...prev, ...patch }))}
              />
            </div>
          </div>
        )}

        {/* TAB 4: PROFILE & MOCHY STUDENT ID CARD */}
        {tab === "profile" && (
          <div className="space-y-4">
            <div className="mochy-enter pt-1">
              <h1 className="text-2xl font-bold tracking-tight">
                Hello again, {firstName}!
              </h1>
            </div>

            {/* Mochy Signature Interactive Student ID Card */}
            <div
              onClick={() => setIdFlipped((f) => !f)}
              className="mochy-enter id-card-bg rounded-[24px] border border-white/[0.06] overflow-hidden flex cursor-pointer active:scale-[0.99] transition select-none"
            >
              {/* Left Main Card Body */}
              <div className="flex-1 p-5 flex flex-col justify-between min-h-[168px]">
                {!idFlipped ? (
                  <>
                    <div className="flex items-center justify-between text-[10px] font-mono text-zinc-500">
                      <span>STUDENT USR#{shortUid}</span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openEditProfile();
                        }}
                        className="p-1 text-zinc-400 hover:text-white cursor-pointer"
                      >
                        <Pencil size={12} />
                      </button>
                    </div>

                    <div className="flex items-center gap-4 my-3">
                      <div className="w-16 h-16 rounded-full bg-zinc-800 overflow-hidden shrink-0 ring-2 ring-white/10 flex items-center justify-center text-xl font-bold">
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
                        <p className="text-[10px] font-mono uppercase tracking-wider text-zinc-500">
                          ID CARD OF
                        </p>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <h2 className="text-xl font-bold text-white truncate">
                            {firstName}
                          </h2>
                          <Pencil size={13} className="text-zinc-500 shrink-0" />
                        </div>
                        <p className="text-[11px] font-mono text-zinc-400 mt-1">
                          {profile.rollNo} · {profile.branch} Sem {profile.currentSem}
                        </p>
                      </div>
                    </div>

                    <p className="text-[10px] font-mono text-zinc-600">
                      Tap card for barcode pass
                    </p>
                  </>
                ) : (
                  /* Back of ID Card (Mochy Barcode Pass view) */
                  <div className="flex flex-col items-center justify-center py-3 text-center space-y-2.5">
                    <div className="px-4 py-2.5 rounded-xl bg-[#0c0c0e] border border-emerald-500/30 w-full flex flex-col items-center">
                      {/* Barcode bars */}
                      <div className="flex items-center gap-[3px] h-10">
                        {[3, 1, 2, 4, 1, 2, 3, 1, 4, 2, 1, 3, 2, 1, 4, 2, 3, 1, 2].map(
                          (w, idx) => (
                            <span
                              key={idx}
                              className="bg-white h-full rounded-[1px]"
                              style={{ width: `${w}px` }}
                            />
                          )
                        )}
                      </div>
                      <span className="text-[10px] font-mono tracking-[0.22em] text-zinc-400 mt-2">
                        {profile.rollNo || "VIT-PEAK-2026"}
                      </span>
                    </div>
                    <p className="text-[11px] font-mono text-emerald-400">
                      TARGET {Number(profile.targetPointer).toFixed(1)} SGPI ·{" "}
                      {profile.mdm || "CORE"}
                    </p>
                  </div>
                )}
              </div>

              {/* Right Vertical Dashed Strip (Exact Mochy detail) */}
              <div className="w-9 border-l border-dashed border-white/15 flex items-center justify-center py-3 bg-black/20">
                <span className="vertical-card-text text-[10px] font-mono tracking-widest text-zinc-400 whitespace-nowrap">
                  {firstName}'s CARD · {firstName}
                </span>
              </div>
            </div>

            {/* Mochy Settings Pill Rows */}
            <div className="mochy-enter space-y-2 pt-1">
              <p className="text-xs text-zinc-500 px-1">Settings</p>

              <button
                onClick={openEditProfile}
                className="w-full bg-[#161618] hover:bg-[#1c1c1f] rounded-2xl px-4 py-4 flex items-center justify-between transition cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <UserCog size={18} className="text-zinc-300" />
                  <span className="text-sm font-semibold">
                    Edit Profile, Sem & MDM
                  </span>
                </div>
                <ChevronRight size={16} className="text-zinc-500" />
              </button>

              <button
                onClick={() => setIdFlipped((f) => !f)}
                className="w-full bg-[#161618] hover:bg-[#1c1c1f] rounded-2xl px-4 py-4 flex items-center justify-between transition cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <QrCode size={18} className="text-zinc-300" />
                  <span className="text-sm font-semibold">Flip Student ID Pass</span>
                </div>
                <ChevronRight size={16} className="text-zinc-500" />
              </button>

              <div className="w-full bg-[#161618] rounded-2xl px-4 py-4 flex items-center justify-between opacity-70">
                <div className="flex items-center gap-3">
                  <Shield size={18} className="text-zinc-400" />
                  <span className="text-sm font-semibold">
                    Admin Console (Coming Next)
                  </span>
                </div>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-400">
                  SOON
                </span>
              </div>

              <button
                onClick={() => signOut(auth)}
                className="w-full bg-[#161618] hover:bg-rose-500/10 rounded-2xl px-4 py-4 flex items-center justify-between transition cursor-pointer text-rose-400"
              >
                <div className="flex items-center gap-3">
                  <LogOut size={18} />
                  <span className="text-sm font-semibold">Sign Out</span>
                </div>
              </button>
            </div>
          </div>
        )}
      </main>

      {/* Mochy Floating Bar Above Bottom Nav (Today's Lecture 1-Tap Check-In) */}
      <div className="fixed bottom-[68px] inset-x-0 z-30 px-3 pointer-events-none">
        <div className="max-w-md mx-auto pointer-events-auto bg-[#1c1c1f]/95 backdrop-blur-xl border border-white/[0.08] rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-3 shadow-2xl">
          {nextUnmarkedSlot ? (
            <>
              <div
                onClick={() => setTab("attendance")}
                className="min-w-0 flex-1 cursor-pointer"
              >
                <p className="text-xs font-bold text-white truncate">
                  {courseMap[nextUnmarkedSlot.courseCode] || nextUnmarkedSlot.courseCode}
                </p>
                <p className="text-[11px] font-mono text-zinc-400 truncate">
                  Today {nextUnmarkedSlot.time} · {nextUnmarkedSlot.courseCode}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  onClick={() => quickMarkSlot(nextUnmarkedSlot, "present")}
                  className={`w-8 h-8 rounded-full flex items-center justify-center cursor-pointer transition ${
                    todayLogs[nextUnmarkedSlot.id]?.status === "present"
                      ? "bg-emerald-500 text-black"
                      : "bg-[#2a2a2e] text-white hover:bg-emerald-500 hover:text-black"
                  }`}
                  title="Mark Present"
                >
                  <Check size={14} />
                </button>
                <button
                  onClick={() => quickMarkSlot(nextUnmarkedSlot, "absent")}
                  className={`w-8 h-8 rounded-full flex items-center justify-center cursor-pointer transition ${
                    todayLogs[nextUnmarkedSlot.id]?.status === "absent"
                      ? "bg-rose-500 text-white"
                      : "bg-[#2a2a2e] text-zinc-300 hover:bg-rose-500 hover:text-white"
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
              className="flex items-center justify-between w-full cursor-pointer py-0.5"
            >
              <div className="min-w-0">
                <p className="text-xs font-bold text-white truncate">
                  {todayLogs.__holiday
                    ? "Holiday Today"
                    : `PEAK · ${profile.branch} Sem ${profile.currentSem}`}
                </p>
                <p className="text-[11px] font-mono text-zinc-400 truncate">
                  {todayLogs.__holiday
                    ? "No lectures counted today"
                    : "Tap to setup today's timetable"}
                </p>
              </div>
              <ChevronRight size={16} className="text-zinc-400 shrink-0" />
            </div>
          )}
        </div>
      </div>

      {/* Mochy 4-Icon Bottom Navigation Bar */}
      <nav className="fixed bottom-0 inset-x-0 z-30 bg-black/95 backdrop-blur-md border-t border-white/[0.05]">
        <div className="max-w-md mx-auto h-16 px-4 flex items-center justify-around">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`w-14 h-10 rounded-2xl flex items-center justify-center transition-all cursor-pointer ${
                  active
                    ? "bg-[#242428] text-white"
                    : "text-zinc-500 hover:text-zinc-300"
                }`}
              >
                <Icon size={20} strokeWidth={active ? 2.3 : 1.9} />
              </button>
            );
          })}
        </div>
      </nav>

      {/* Edit Profile Bottom Sheet (Mochy Style) */}
      {editOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-[2px]">
          <form
            onSubmit={handleUpdateProfile}
            className="w-full max-w-md max-h-[90vh] overflow-y-auto bg-[#161618] border-t border-white/[0.08] rounded-t-[28px] p-6 space-y-4"
          >
            <div className="flex justify-center pb-1">
              <div className="w-10 h-1 rounded-full bg-zinc-700" />
            </div>
            <h3 className="text-lg font-bold text-center">Edit Details</h3>

            <div>
              <label className="text-xs text-zinc-400">Name</label>
              <input
                required
                type="text"
                value={editForm.name}
                onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                className="mt-1 w-full bg-[#0c0c0e] rounded-2xl px-4 py-3 text-sm text-white outline-none"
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
                    className={`py-2 rounded-xl text-xs font-mono font-bold cursor-pointer ${
                      editForm.currentSem === s
                        ? "bg-white text-black"
                        : "bg-[#0c0c0e] text-zinc-500"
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
                  className="mt-1 w-full bg-[#0c0c0e] rounded-2xl px-3.5 py-2.5 text-sm text-white outline-none"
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
                      className={`px-2 py-1.5 rounded-lg text-[11px] font-mono font-semibold cursor-pointer ${
                        editForm.branch === b
                          ? "bg-white text-black"
                          : "bg-[#0c0c0e] text-zinc-500"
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
                    onClick={() => setEditForm({ ...editForm, targetPointer: String(p) })}
                    className={`flex-1 py-2 rounded-xl text-xs font-mono font-bold cursor-pointer ${
                      Number(editForm.targetPointer) === p
                        ? "bg-white text-black"
                        : "bg-[#0c0c0e] text-zinc-500"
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
                  className="w-14 text-center bg-[#0c0c0e] rounded-xl py-2 text-xs font-mono text-white outline-none"
                />
              </div>
            </div>

            <div>
              <label className="text-xs text-zinc-400">MDM Elective (Optional)</label>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setEditForm({ ...editForm, mdm: "" })}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                    editForm.mdm === "" ? "bg-white text-black" : "bg-[#0c0c0e] text-zinc-500"
                  }`}
                >
                  No MDM
                </button>
                {MDM_LIST.map((opt) => (
                  <button
                    key={opt.code}
                    type="button"
                    onClick={() => setEditForm({ ...editForm, mdm: opt.name })}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                      editForm.mdm === opt.name
                        ? "bg-white text-black"
                        : "bg-[#0c0c0e] text-zinc-500"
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
                onClick={() => setEditOpen(false)}
                className="py-3.5 rounded-full bg-[#0c0c0e] text-zinc-300 text-sm font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="py-3.5 rounded-full bg-white text-black text-sm font-bold cursor-pointer"
              >
                Done
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Mochy Subject Bottom Sheet */}
      <SubjectDrawer
        subject={activeSubject}
        onClose={() => setActiveCode(null)}
        onUpdate={updateMark}
      />
    </div>
  );
}