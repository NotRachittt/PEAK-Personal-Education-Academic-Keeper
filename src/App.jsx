import { useEffect, useRef, useState } from "react";
import { signInWithPopup, signOut, onAuthStateChanged } from "firebase/auth";
import { doc, getDoc, setDoc } from "firebase/firestore";
import gsap from "gsap";
import { auth, googleProvider, db } from "./firebase";
import { buildSem4Subjects, calcSubjectStats, MDM_SEM4_OPTIONS } from "./data/vitTemplates";
import {
  AuroraBackdrop,
  SpotlightCard,
  AnimatedNumber,
  SgpiRing,
} from "./components/MotionPrimitives";
import {
  LogOut,
  GraduationCap,
  BookOpen,
  CalendarCheck,
  Shield,
  Target,
  Layers,
  ArrowUpRight,
  Sparkles,
  CheckCircle2,
  Flame,
} from "lucide-react";

const GRADE_GLOW = {
  O: "bg-emerald-500/15 text-emerald-300 border-emerald-400/40 shadow-[0_0_16px_rgba(16,185,129,0.22)]",
  A: "bg-cyan-500/15 text-cyan-300 border-cyan-400/40 shadow-[0_0_16px_rgba(34,211,238,0.2)]",
  B: "bg-blue-500/15 text-blue-300 border-blue-400/40",
  C: "bg-amber-500/15 text-amber-300 border-amber-400/40",
  D: "bg-orange-500/15 text-orange-300 border-orange-400/40",
  E: "bg-rose-500/15 text-rose-300 border-rose-400/40",
  P: "bg-rose-500/15 text-rose-300 border-rose-400/40",
  F: "bg-red-500/20 text-red-400 border-red-500/50",
  "-": "bg-zinc-900 text-zinc-500 border-zinc-800",
};

export default function App() {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("marks");
  const [filter, setFilter] = useState("All");

  // Onboarding
  const [rollNo, setRollNo] = useState("");
  const [branch, setBranch] = useState("EXTC");
  const [sem, setSem] = useState(4);
  const [mdm, setMdm] = useState("MDMCS02");
  const [targetPointer, setTargetPointer] = useState(9.0);

  const gridRef = useRef(null);
  const heroRef = useRef(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (u) {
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

  // GSAP Hero entrance
  useEffect(() => {
    if (!profile || !heroRef.current) return;
    const ctx = gsap.context(() => {
      gsap.from(".hero-stagger", {
        y: 22,
        opacity: 0,
        duration: 0.7,
        stagger: 0.08,
        ease: "power3.out",
        clearProps: "transform",
      });
    }, heroRef);
    return () => ctx.revert();
  }, [profile]);

  // GSAP Subject cards stagger on filter / tab switch
  useEffect(() => {
    if (!profile || tab !== "marks" || !gridRef.current) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        ".subject-card",
        { y: 20, opacity: 0, scale: 0.98 },
        {
          y: 0,
          opacity: 1,
          scale: 1,
          duration: 0.55,
          stagger: 0.05,
          ease: "power3.out",
          clearProps: "transform",
        }
      );
    }, gridRef);
    return () => ctx.revert();
  }, [filter, tab, profile]);

  const handleLogin = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      alert("Login failed: " + err.message);
    }
  };

  const handleSaveOnboarding = async (e) => {
    e.preventDefault();
    const initialSubjects = buildSem4Subjects(mdm);
    const newProfile = {
      uid: user.uid,
      name: user.displayName,
      email: user.email,
      photoURL: user.photoURL,
      rollNo,
      branch,
      currentSem: Number(sem),
      mdm,
      targetPointer: Number(targetPointer),
      role: "student",
      subjects: initialSubjects,
    };
    await setDoc(doc(db, "users", user.uid), newProfile);
    setProfile(newProfile);
    setSubjects(initialSubjects);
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

  const filteredSubjects = subjects.filter((s) => {
    if (filter === "All") return true;
    if (filter === "Theory") return s.mode === "Theory" || s.mode === "MDM";
    if (filter === "Labs") return s.mode === "Lab";
    if (filter === "Projects") return s.mode === "Project";
    return true;
  });

  if (loading) {
    return (
      <div className="min-h-screen bg-[#050507] flex items-center justify-center relative">
        <AuroraBackdrop />
        <div className="relative z-10 flex items-center gap-3 text-zinc-300 text-sm font-mono">
          <span className="w-2.5 h-2.5 rounded-full bg-violet-400 animate-ping" />
          INITIALIZING PEAK...
        </div>
      </div>
    );
  }

  // 1. Login Screen
  if (!user) {
    return (
      <div className="min-h-screen relative flex items-center justify-center p-6">
        <AuroraBackdrop />
        <SpotlightCard borderBeam className="max-w-sm w-full relative z-10">
          <div className="p-8 text-center">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-violet-500 via-fuchsia-500 to-cyan-400 flex items-center justify-center mx-auto mb-5 shadow-xl shadow-violet-500/30">
              <GraduationCap size={28} className="text-white" />
            </div>
            <p className="text-[11px] font-mono uppercase tracking-[0.22em] text-shiny">
              Personal Education & Academic Keeper
            </p>
            <h1 className="text-4xl font-extrabold tracking-tight text-white mt-2">PEAK</h1>
            <p className="text-zinc-400 text-sm mt-3 leading-relaxed">
              Track MSEs, labs, 9-pointer targets & timetable attendance across laptop and phone.
            </p>
            <button
              onClick={handleLogin}
              className="mt-7 w-full bg-white hover:bg-zinc-200 active:scale-[0.97] transition-all text-zinc-950 font-bold py-3.5 px-4 rounded-xl cursor-pointer flex items-center justify-center gap-2 text-sm shadow-[0_0_24px_rgba(255,255,255,0.18)]"
            >
              Continue with Google <ArrowUpRight size={17} />
            </button>
          </div>
        </SpotlightCard>
      </div>
    );
  }

  // 2. Onboarding Screen
  if (!profile) {
    return (
      <div className="min-h-screen relative flex items-center justify-center p-4">
        <AuroraBackdrop />
        <SpotlightCard borderBeam className="max-w-md w-full relative z-10">
          <form onSubmit={handleSaveOnboarding} className="p-7 space-y-4">
            <div>
              <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-violet-400">
                Workspace Setup
              </p>
              <h2 className="text-2xl font-extrabold text-white mt-1">
                Welcome, {user.displayName?.split(" ")[0]}
              </h2>
              <p className="text-zinc-400 text-sm mt-1">
                Configure your semester once — courses & credits auto-load.
              </p>
            </div>

            <div>
              <label className="text-xs font-medium text-zinc-400">Roll Number</label>
              <input
                required
                value={rollNo}
                onChange={(e) => setRollNo(e.target.value)}
                placeholder="e.g. 25104B0018"
                className="mt-1.5 w-full bg-zinc-950/90 border border-zinc-800 focus:border-violet-500 outline-none rounded-xl px-3.5 py-2.5 text-sm text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-zinc-400">Branch</label>
                <select
                  value={branch}
                  onChange={(e) => setBranch(e.target.value)}
                  className="mt-1.5 w-full bg-zinc-950/90 border border-zinc-800 focus:border-violet-500 outline-none rounded-xl px-3 py-2.5 text-sm text-white"
                >
                  <option value="EXTC">EXTC</option>
                  <option value="CMPN">CMPN</option>
                  <option value="INFT">IT</option>
                  <option value="ECS">ECS</option>
                  <option value="BIOM">BIOM</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-zinc-400">Semester</label>
                <input
                  type="number"
                  min="1"
                  max="8"
                  value={sem}
                  onChange={(e) => setSem(e.target.value)}
                  className="mt-1.5 w-full bg-zinc-950/90 border border-zinc-800 focus:border-violet-500 outline-none rounded-xl px-3.5 py-2.5 text-sm text-white"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-medium text-zinc-400">MDM Elective (4 Credits)</label>
              <select
                value={mdm}
                onChange={(e) => setMdm(e.target.value)}
                className="mt-1.5 w-full bg-zinc-950/90 border border-zinc-800 focus:border-violet-500 outline-none rounded-xl px-3 py-2.5 text-sm text-white"
              >
                {MDM_SEM4_OPTIONS.map((opt) => (
                  <option key={opt.code} value={opt.code}>
                    {opt.code} — {opt.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-medium text-zinc-400">Target Pointer (SGPI)</label>
              <input
                type="number"
                step="0.1"
                min="4"
                max="10"
                value={targetPointer}
                onChange={(e) => setTargetPointer(e.target.value)}
                className="mt-1.5 w-full bg-zinc-950/90 border border-zinc-800 focus:border-violet-500 outline-none rounded-xl px-3.5 py-2.5 text-sm text-white"
              />
            </div>

            <button
              type="submit"
              className="w-full bg-white hover:bg-zinc-200 active:scale-[0.98] transition text-zinc-950 font-bold py-3 rounded-xl cursor-pointer text-sm"
            >
              Launch PEAK
            </button>
          </form>
        </SpotlightCard>
      </div>
    );
  }

  const navItems = [
    { id: "marks", label: "Marks & SGPI", short: "Marks", icon: BookOpen },
    { id: "attendance", label: "Attendance", short: "Attend", icon: CalendarCheck },
    { id: "admin", label: "Admin Panel", short: "Admin", icon: Shield },
  ];

  // 3. Main Dashboard
  return (
    <div className="min-h-screen text-zinc-100 flex relative">
      <AuroraBackdrop />

      {/* Desktop Glass Sidebar */}
      <aside className="hidden lg:flex flex-col justify-between w-64 shrink-0 border-r border-white/[0.06] bg-[#07070a]/75 backdrop-blur-2xl p-5 sticky top-0 h-screen z-20">
        <div>
          <div className="flex items-center gap-3 px-2 mb-9">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-500 via-fuchsia-500 to-cyan-400 flex items-center justify-center shadow-lg shadow-violet-500/25">
              <GraduationCap size={19} className="text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-lg tracking-tight text-white">PEAK</span>
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-violet-500/15 text-violet-300 border border-violet-500/30">
                  PRO
                </span>
              </div>
              <p className="text-[10px] font-mono text-zinc-500">VIT • R-2025</p>
            </div>
          </div>

          <nav className="space-y-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setTab(item.id)}
                  className={`relative w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all cursor-pointer ${
                    active
                      ? "bg-white/[0.08] text-white border border-white/[0.1] shadow-[0_0_20px_rgba(139,92,246,0.12)]"
                      : "text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.03] border border-transparent"
                  }`}
                >
                  {active && (
                    <span className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-5 rounded-r-full bg-gradient-to-b from-violet-400 to-cyan-400" />
                  )}
                  <Icon size={17} className={active ? "text-violet-400" : ""} />
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Profile Footer */}
        <div className="border-t border-white/[0.07] pt-4 flex items-center gap-3">
          {profile.photoURL ? (
            <img
              src={profile.photoURL}
              alt=""
              className="w-9 h-9 rounded-full ring-2 ring-violet-500/40"
            />
          ) : (
            <div className="w-9 h-9 rounded-full bg-zinc-800 flex items-center justify-center text-xs font-bold">
              {profile.name?.[0]}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold text-white truncate">{profile.name}</p>
            <p className="text-[11px] font-mono text-zinc-500 truncate">
              {profile.branch} • Sem {profile.currentSem}
            </p>
          </div>
          <button
            onClick={() => signOut(auth)}
            className="p-2 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 transition cursor-pointer"
            title="Logout"
          >
            <LogOut size={16} />
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 relative z-10 pb-28 lg:pb-14">
        {/* Mobile Header */}
        <header className="lg:hidden sticky top-0 z-20 bg-[#050507]/80 backdrop-blur-2xl border-b border-white/[0.06] px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-violet-500 to-cyan-400 flex items-center justify-center shadow-md shadow-violet-500/25">
              <GraduationCap size={16} className="text-white" />
            </div>
            <div>
              <h1 className="font-extrabold text-sm tracking-tight text-white leading-none">PEAK</h1>
              <p className="text-[11px] font-mono text-zinc-400 mt-0.5">
                {profile.branch} S{profile.currentSem} • {profile.rollNo}
              </p>
            </div>
          </div>
          <button
            onClick={() => signOut(auth)}
            className="p-2 rounded-xl bg-white/[0.04] border border-white/[0.08] text-zinc-400 hover:text-white cursor-pointer"
          >
            <LogOut size={15} />
          </button>
        </header>

        <main ref={heroRef} className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-9 pt-7 space-y-7">
          {/* Editorial Header */}
          <div className="hero-stagger flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/[0.04] border border-white/[0.08] text-[11px] font-mono text-zinc-300 mb-2">
                <Sparkles size={12} className="text-violet-400" />
                <span>
                  {profile.branch} • SEMESTER {profile.currentSem}
                </span>
              </div>
              <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
                {tab === "marks" && "Academic Command"}
                {tab === "attendance" && "Attendance Radar"}
                {tab === "admin" && "Admin Console"}
              </h2>
            </div>

            <div className="flex items-center gap-2 text-xs font-mono bg-white/[0.03] border border-white/[0.07] px-3.5 py-2 rounded-xl self-start sm:self-auto">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span className="text-zinc-400">SYNCED</span>
              <span className="text-zinc-600">|</span>
              <span className="text-zinc-200">{profile.rollNo}</span>
            </div>
          </div>

          {/* Bento Hero Row */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Hero Card 1: Border-Beam SGPI */}
            <SpotlightCard borderBeam className="hero-stagger">
              <div className="p-5 flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-medium text-zinc-400">Live SGPI</p>
                  <div className="mt-2 flex items-baseline gap-1.5">
                    <AnimatedNumber
                      value={sgpiNum}
                      decimals={2}
                      fallback="--"
                      className="text-4xl font-extrabold tracking-tight text-white"
                    />
                    <span className="text-xs font-mono text-zinc-500">/ 10</span>
                  </div>
                  <p className="text-[11px] font-mono text-zinc-500 mt-2">
                    {gradedCredits}/{totalCredits} credits graded
                  </p>
                </div>
                <SgpiRing value={sgpiNum} />
              </div>
            </SpotlightCard>

            {/* Hero Card 2: Target Pointer */}
            <SpotlightCard
              spotlightColor="rgba(16, 185, 129, 0.16)"
              className="hero-stagger"
            >
              <div className="p-5 flex flex-col justify-between h-full">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-zinc-400">Target Pointer</span>
                  <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center">
                    <Target size={15} className="text-emerald-400" />
                  </div>
                </div>
                <div className="mt-3 flex items-center gap-3">
                  <AnimatedNumber
                    value={profile.targetPointer}
                    decimals={1}
                    className="text-4xl font-extrabold tracking-tight text-emerald-400"
                  />
                  {sgpiNum !== null && (
                    <span
                      className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-full border ${
                        sgpiNum >= profile.targetPointer
                          ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                          : "bg-amber-500/15 text-amber-300 border-amber-500/30"
                      }`}
                    >
                      {sgpiNum >= profile.targetPointer ? (
                        <>
                          <CheckCircle2 size={12} /> Crushing it
                        </>
                      ) : (
                        <>
                          <Flame size={12} /> Push ESE
                        </>
                      )}
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-zinc-500 mt-2">
                  Need ≥75% for A (9) • ≥80% for O (10)
                </p>
              </div>
            </SpotlightCard>

            {/* Hero Card 3: Credits */}
            <SpotlightCard
              spotlightColor="rgba(34, 211, 238, 0.16)"
              className="hero-stagger"
            >
              <div className="p-5 flex flex-col justify-between h-full">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-zinc-400">Semester Load</span>
                  <div className="w-8 h-8 rounded-lg bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center">
                    <Layers size={15} className="text-cyan-400" />
                  </div>
                </div>
                <div className="mt-3 flex items-baseline gap-2">
                  <AnimatedNumber
                    value={totalCredits}
                    decimals={0}
                    className="text-4xl font-extrabold tracking-tight text-white"
                  />
                  <span className="text-xs font-mono text-zinc-500">CREDITS</span>
                </div>
                <p className="text-[11px] text-zinc-500 mt-2">
                  {subjects.length} courses • MDM: <span className="text-zinc-300">{profile.mdm}</span>
                </p>
              </div>
            </SpotlightCard>
          </div>

          {/* MARKS TAB */}
          {tab === "marks" && (
            <div className="space-y-5">
              {/* Filter Bar */}
              <div className="hero-stagger flex items-center justify-between gap-3 flex-wrap">
                <div className="inline-flex p-1 rounded-full bg-white/[0.04] border border-white/[0.08]">
                  {["All", "Theory", "Labs", "Projects"].map((f) => (
                    <button
                      key={f}
                      onClick={() => setFilter(f)}
                      className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                        filter === f
                          ? "bg-white text-zinc-950 shadow-sm"
                          : "text-zinc-400 hover:text-white"
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
                <span className="text-xs font-mono text-zinc-500">
                  Showing {filteredSubjects.length} of {subjects.length} courses
                </span>
              </div>

              {/* Spotlight Bento Grid */}
              <div ref={gridRef} className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                {filteredSubjects.map((sub) => {
                  const st = calcSubjectStats(sub);
                  const hasInternal =
                    sub.isaDirect !== "" || sub.mse1 !== "" || sub.mse2 !== "";
                  const barWidth = Math.min(100, Math.max(0, st.pct));

                  return (
                    <SpotlightCard
                      key={sub.code}
                      className="subject-card"
                      spotlightColor={
                        st.grade === "O"
                          ? "rgba(16, 185, 129, 0.16)"
                          : st.grade === "A"
                          ? "rgba(34, 211, 238, 0.16)"
                          : "rgba(139, 92, 246, 0.15)"
                      }
                    >
                      <div className="p-5 flex flex-col justify-between gap-4 h-full">
                        {/* Header */}
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-[11px] font-mono font-semibold text-violet-300 bg-violet-500/15 border border-violet-500/25 px-2 py-0.5 rounded-md">
                                {sub.code}
                              </span>
                              <span className="text-[11px] font-mono text-zinc-500">
                                {sub.credits} CR • {sub.mode.toUpperCase()}
                              </span>
                            </div>
                            <h3 className="font-bold text-base text-white mt-2 truncate">
                              {sub.name}
                            </h3>
                          </div>

                          <div
                            className={`shrink-0 px-3 py-1 rounded-xl border text-xs font-mono font-bold transition-all ${
                              GRADE_GLOW[st.grade] || GRADE_GLOW["-"]
                            }`}
                          >
                            {st.grade === "-" ? "PENDING" : `${st.grade} • ${st.pct}%`}
                          </div>
                        </div>

                        {/* Score Inputs */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                          {sub.mseMax > 0 && (
                            <>
                              <ScoreBox
                                label="MSE 1"
                                max={sub.mseMax}
                                value={sub.mse1}
                                onChange={(v) => updateMark(sub.code, "mse1", v)}
                              />
                              <ScoreBox
                                label="MSE 2"
                                max={sub.mseMax}
                                value={sub.mse2}
                                onChange={(v) => updateMark(sub.code, "mse2", v)}
                              />
                            </>
                          )}
                          <ScoreBox
                            label="ISA"
                            max={sub.isaMax}
                            value={sub.isaDirect}
                            onChange={(v) => updateMark(sub.code, "isaDirect", v)}
                          />
                          <ScoreBox
                            label="ESE"
                            max={sub.eseMax}
                            value={sub.ese}
                            accent="emerald"
                            onChange={(v) => updateMark(sub.code, "ese", v)}
                          />
                        </div>

                        {/* Progress + 9-Pointer Radar */}
                        <div className="space-y-2.5 pt-1">
                          <div className="h-1.5 w-full bg-white/[0.06] rounded-full overflow-hidden">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-violet-500 via-cyan-400 to-emerald-400 transition-all duration-500"
                              style={{ width: `${barWidth}%` }}
                            />
                          </div>

                          <div className="flex items-center justify-between text-[11px] font-mono flex-wrap gap-2">
                            <span className="text-zinc-500">
                              INT{" "}
                              <strong className="text-zinc-200">
                                {st.internalTotal}/{sub.isaMax + sub.mseMax}
                              </strong>
                            </span>

                            {!hasInternal ? (
                              <span className="text-zinc-600">Enter internals for ESE target</span>
                            ) : (
                              <div className="flex items-center gap-3">
                                <span className="text-cyan-400">
                                  9-PT:{" "}
                                  <strong>
                                    {st.needForA === null ? "—" : `${st.needForA}/${sub.eseMax}`}
                                  </strong>
                                </span>
                                <span className="text-emerald-400">
                                  10-PT:{" "}
                                  <strong>
                                    {st.needForO === null ? "—" : `${st.needForO}/${sub.eseMax}`}
                                  </strong>
                                </span>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </SpotlightCard>
                  );
                })}
              </div>
            </div>
          )}

          {tab === "attendance" && (
            <SpotlightCard>
              <div className="p-12 text-center">
                <CalendarCheck size={34} className="mx-auto text-violet-400 mb-3" />
                <h3 className="font-bold text-lg text-white">Attendance & Timetable</h3>
                <p className="text-zinc-400 text-sm mt-1">
                  Next step: weekly timetable builder + 1-tap Present / Absent / Holiday tracker.
                </p>
              </div>
            </SpotlightCard>
          )}

          {tab === "admin" && (
            <SpotlightCard>
              <div className="p-12 text-center">
                <Shield size={34} className="mx-auto text-violet-400 mb-3" />
                <h3 className="font-bold text-lg text-white">Admin Console</h3>
                <p className="text-zinc-400 text-sm mt-1">
                  Friends' profiles, live stats, branch templates & college holiday broadcasts.
                </p>
              </div>
            </SpotlightCard>
          )}
        </main>
      </div>

      {/* Mobile Floating Glass Dock */}
      <nav className="lg:hidden fixed bottom-5 left-1/2 -translate-x-1/2 z-30 bg-[#0b0b10]/85 backdrop-blur-2xl border border-white/[0.1] rounded-full p-1.5 flex items-center gap-1 shadow-[0_12px_40px_rgba(0,0,0,0.7)]">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-full text-xs font-bold transition-all duration-300 cursor-pointer ${
                active
                  ? "bg-white text-zinc-950 shadow-md scale-105"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              <Icon size={16} />
              {active && <span>{item.short}</span>}
            </button>
          );
        })}
      </nav>
    </div>
  );
}

function ScoreBox({ label, max, value, onChange, accent = "violet" }) {
  const focusRing =
    accent === "emerald"
      ? "focus-within:border-emerald-400/70 focus-within:shadow-[0_0_16px_rgba(16,185,129,0.15)]"
      : "focus-within:border-violet-400/70 focus-within:shadow-[0_0_16px_rgba(139,92,246,0.15)]";

  return (
    <div
      className={`bg-black/50 border border-white/[0.07] rounded-xl px-3 py-2 transition-all ${focusRing}`}
    >
      <div className="flex justify-between text-[10px] font-mono text-zinc-500">
        <span>{label}</span>
        <span>/{max}</span>
      </div>
      <input
        type="number"
        placeholder="—"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full bg-transparent text-sm font-bold tabular-nums text-white outline-none mt-0.5 placeholder:text-zinc-700"
      />
    </div>
  );
}

