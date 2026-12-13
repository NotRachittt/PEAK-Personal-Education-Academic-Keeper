import { useEffect, useRef, useState } from "react";
import { signInWithPopup, signOut, onAuthStateChanged } from "firebase/auth";
import { doc, getDoc, setDoc } from "firebase/firestore";
import gsap from "gsap";
import { auth, googleProvider, db } from "./firebase";
import { buildSem4Subjects, calcSubjectStats, MDM_SEM4_OPTIONS } from "./data/vitTemplates";
import SubjectDrawer from "./components/SubjectDrawer";
import AttendanceTab from "./components/AttendanceTab";
import {
  LogOut,
  BookOpen,
  CalendarCheck,
  Shield,
  ChevronRight,
  Sun,
  Moon,
  ArrowUpRight,
  UserCog,
  X,
} from "lucide-react";

export default function App() {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("marks");
  const [filter, setFilter] = useState("All");
  const [activeCode, setActiveCode] = useState(null);
  const [darkMode, setDarkMode] = useState(false);

  // Onboarding state
  const [fullName, setFullName] = useState("");
  const [rollNo, setRollNo] = useState("");
  const [branch, setBranch] = useState("EXTC");
  const [sem, setSem] = useState(4);
  const [mdm, setMdm] = useState("MDMCS02");
  const [targetPointer, setTargetPointer] = useState(9.0);

  // Edit Profile Modal state
  const [editOpen, setEditOpen] = useState(false);
  const [editForm, setEditForm] = useState({
    name: "",
    rollNo: "",
    branch: "EXTC",
    currentSem: 4,
    mdm: "MDMCS02",
    targetPointer: 9.0,
    resetSubjects: false,
  });

  const listRef = useRef(null);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", darkMode);
  }, [darkMode]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (u) {
        setFullName(u.displayName || "");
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

  useEffect(() => {
    if (!listRef.current || tab !== "marks") return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        ".sub-row",
        { opacity: 0, y: 8 },
        { opacity: 1, y: 0, duration: 0.28, stagger: 0.025, ease: "power2.out" }
      );
    }, listRef);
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
      name: fullName.trim() || user.displayName || "Student",
      email: user.email,
      photoURL: user.photoURL,
      rollNo: rollNo.trim(),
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

  const openEditProfile = () => {
    setEditForm({
      name: profile.name || "",
      rollNo: profile.rollNo || "",
      branch: profile.branch || "EXTC",
      currentSem: profile.currentSem || 4,
      mdm: profile.mdm || "MDMCS02",
      targetPointer: profile.targetPointer || 9.0,
      resetSubjects: false,
    });
    setEditOpen(true);
  };

  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    const nextSubjects = editForm.resetSubjects
      ? buildSem4Subjects(editForm.mdm)
      : subjects;

    const patch = {
      name: editForm.name.trim() || profile.name,
      rollNo: editForm.rollNo.trim(),
      branch: editForm.branch,
      currentSem: Number(editForm.currentSem),
      mdm: editForm.mdm,
      targetPointer: Number(editForm.targetPointer),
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
  const sgpi =
    gradedCredits > 0
      ? (graded.reduce((a, b) => a + b.credits * b.points, 0) / gradedCredits).toFixed(2)
      : "--";

  const filteredSubjects = subjects.filter((s) => {
    if (filter === "All") return true;
    if (filter === "Theory") return s.mode === "Theory" || s.mode === "MDM";
    if (filter === "Labs") return s.mode === "Lab";
    if (filter === "Projects") return s.mode === "Project";
    return true;
  });

  const activeSubject = subjects.find((s) => s.code === activeCode) || null;

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-neutral-500">
        Loading PEAK...
      </div>
    );
  }

  // 1. Minimal Login
  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="w-full max-w-sm bg-white dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 rounded-2xl p-8 shadow-sm">
          <p className="text-xs font-mono uppercase tracking-widest text-neutral-400">
            VIT • Academic Tracker
          </p>
          <h1 className="text-3xl font-bold tracking-tight mt-2">PEAK</h1>
          <p className="text-sm text-neutral-500 mt-2 leading-relaxed">
            Simple marks, 9-pointer calculator aur daily attendance — ek jagah pe.
          </p>
          <button
            onClick={handleLogin}
            className="mt-7 w-full bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 font-semibold py-3 px-4 rounded-xl text-sm flex items-center justify-center gap-2 hover:opacity-90 active:scale-[0.99] transition cursor-pointer"
          >
            Continue with Google <ArrowUpRight size={16} />
          </button>
        </div>
      </div>
    );
  }

  // 2. Onboarding Form
  if (!profile) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <form
          onSubmit={handleSaveOnboarding}
          className="w-full max-w-md bg-white dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 rounded-2xl p-7 space-y-4 shadow-sm"
        >
          <div>
            <p className="text-xs font-mono text-neutral-400 uppercase">First-Time Setup</p>
            <h2 className="text-xl font-bold mt-1">Apni Details Set Karo</h2>
          </div>

          <div>
            <label className="text-xs font-medium text-neutral-500">Full Name</label>
            <input
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Apna naam likho"
              className="mt-1 w-full bg-neutral-50 dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-neutral-900 dark:focus:border-white"
            />
          </div>

          <div>
            <label className="text-xs font-medium text-neutral-500">Roll Number</label>
            <input
              required
              value={rollNo}
              onChange={(e) => setRollNo(e.target.value)}
              placeholder="e.g. 25104B0018"
              className="mt-1 w-full bg-neutral-50 dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-neutral-900 dark:focus:border-white"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-neutral-500">Branch</label>
              <select
                value={branch}
                onChange={(e) => setBranch(e.target.value)}
                className="mt-1 w-full bg-neutral-50 dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 rounded-xl px-3 py-2.5 text-sm"
              >
                <option value="EXTC">EXTC</option>
                <option value="CMPN">CMPN</option>
                <option value="INFT">IT</option>
                <option value="ECS">ECS</option>
                <option value="BIOM">BIOM</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-medium text-neutral-500">Semester</label>
              <input
                type="number"
                min="1"
                max="8"
                value={sem}
                onChange={(e) => setSem(e.target.value)}
                className="mt-1 w-full bg-neutral-50 dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 rounded-xl px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-medium text-neutral-500">MDM Elective</label>
            <select
              value={mdm}
              onChange={(e) => setMdm(e.target.value)}
              className="mt-1 w-full bg-neutral-50 dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 rounded-xl px-3 py-2.5 text-sm"
            >
              {MDM_SEM4_OPTIONS.map((opt) => (
                <option key={opt.code} value={opt.code}>
                  {opt.code} — {opt.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-xs font-medium text-neutral-500">Target SGPI</label>
            <input
              type="number"
              step="0.1"
              min="4"
              max="10"
              value={targetPointer}
              onChange={(e) => setTargetPointer(e.target.value)}
              className="mt-1 w-full bg-neutral-50 dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 rounded-xl px-3.5 py-2.5 text-sm"
            />
          </div>

          <button
            type="submit"
            className="w-full bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 font-semibold py-3 rounded-xl text-sm cursor-pointer hover:opacity-90 transition"
          >
            Open Dashboard
          </button>
        </form>
      </div>
    );
  }

  const navItems = [
    { id: "marks", label: "Marks", icon: BookOpen },
    { id: "attendance", label: "Attendance", icon: CalendarCheck },
    { id: "admin", label: "Admin", icon: Shield },
  ];

  // 3. Main Dashboard
  return (
    <div className="min-h-screen pb-24 sm:pb-12">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 bg-[#f7f7f5]/90 dark:bg-[#0e0e0e]/90 backdrop-blur-md border-b border-neutral-200 dark:border-neutral-800">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <span className="font-bold text-base tracking-tight">PEAK</span>
            <span className="text-xs font-mono text-neutral-400">
              / {profile.branch} Sem {profile.currentSem}
            </span>
          </div>

          {/* Desktop Center Nav */}
          <nav className="hidden sm:flex items-center gap-1 bg-neutral-200/70 dark:bg-neutral-900 p-1 rounded-xl">
            {navItems.map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setTab(item.id)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    active
                      ? "bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white shadow-xs"
                      : "text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-200"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Right Actions */}
          <div className="flex items-center gap-1">
            <button
              onClick={openEditProfile}
              className="p-2 rounded-lg text-neutral-500 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-200/70 dark:hover:bg-neutral-800 transition cursor-pointer"
              title="Edit Profile & Branch"
            >
              <UserCog size={16} />
            </button>
            <button
              onClick={() => setDarkMode((d) => !d)}
              className="p-2 rounded-lg text-neutral-500 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-200/70 dark:hover:bg-neutral-800 transition cursor-pointer"
              title="Toggle theme"
            >
              {darkMode ? <Sun size={16} /> : <Moon size={16} />}
            </button>
            <button
              onClick={() => signOut(auth)}
              className="p-2 rounded-lg text-neutral-500 hover:text-rose-600 hover:bg-neutral-200/70 dark:hover:bg-neutral-800 transition cursor-pointer"
              title="Logout"
            >
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 pt-7 space-y-6">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">
              {tab === "marks" && "Semester Marks"}
              {tab === "attendance" && "Attendance"}
              {tab === "admin" && "Admin Panel"}
            </h1>
            <p className="text-xs text-neutral-500 mt-0.5">
              {profile.name} • {profile.rollNo}
            </p>
          </div>
          <button
            onClick={openEditProfile}
            className="text-xs font-medium px-3 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#141414] hover:bg-neutral-100 dark:hover:bg-neutral-900 cursor-pointer transition"
          >
            Edit Details
          </button>
        </div>

        {/* KPI Bar */}
        {tab === "marks" && (
          <div className="bg-white dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 rounded-2xl grid grid-cols-3 divide-x divide-neutral-200 dark:divide-neutral-800">
            <div className="p-4 sm:px-6">
              <p className="text-[11px] font-medium text-neutral-500">Current SGPI</p>
              <p className="text-2xl sm:text-3xl font-bold tabular-nums mt-1">{sgpi}</p>
            </div>
            <div className="p-4 sm:px-6">
              <p className="text-[11px] font-medium text-neutral-500">Target</p>
              <p className="text-2xl sm:text-3xl font-bold tabular-nums mt-1 text-emerald-600 dark:text-emerald-400">
                {Number(profile.targetPointer).toFixed(1)}
              </p>
            </div>
            <div className="p-4 sm:px-6">
              <p className="text-[11px] font-medium text-neutral-500">Graded</p>
              <p className="text-2xl sm:text-3xl font-bold tabular-nums mt-1">
                {gradedCredits}
                <span className="text-sm font-normal text-neutral-400">/{totalCredits} cr</span>
              </p>
            </div>
          </div>
        )}

        {/* MARKS TAB */}
        {tab === "marks" && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 overflow-x-auto">
                {["All", "Theory", "Labs", "Projects"].map((f) => (
                  <button
                    key={f}
                    onClick={() => setFilter(f)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                      filter === f
                        ? "bg-neutral-900 dark:bg-white text-white dark:text-neutral-900"
                        : "text-neutral-500 hover:bg-neutral-200/70 dark:hover:bg-neutral-800"
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
              <span className="text-xs text-neutral-400 hidden sm:inline">
                Tap any subject to enter marks
              </span>
            </div>

            <div
              ref={listRef}
              className="bg-white dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 rounded-2xl divide-y divide-neutral-200/80 dark:divide-neutral-800/80 overflow-hidden"
            >
              {filteredSubjects.map((sub) => {
                const st = calcSubjectStats(sub);
                const hasInternal =
                  sub.isaDirect !== "" || sub.mse1 !== "" || sub.mse2 !== "";

                return (
                  <button
                    key={sub.code}
                    onClick={() => setActiveCode(sub.code)}
                    className="sub-row w-full text-left px-4 sm:px-5 py-3.5 hover:bg-neutral-50 dark:hover:bg-neutral-900/70 active:bg-neutral-100 dark:active:bg-neutral-900 transition flex items-center justify-between gap-4 cursor-pointer group"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-neutral-900 dark:text-neutral-100 truncate">
                        {sub.name}
                      </p>
                      <p className="text-xs font-mono text-neutral-400 mt-0.5">
                        {sub.code} · {sub.credits} Cr · {sub.mode}
                      </p>
                    </div>

                    <div className="hidden sm:flex items-center gap-6 text-xs font-mono shrink-0">
                      <div className="text-right">
                        <span className="text-neutral-400 block text-[10px]">INTERNAL</span>
                        <span className="font-medium text-neutral-700 dark:text-neutral-300">
                          {hasInternal ? `${st.internalTotal}/${sub.isaMax + sub.mseMax}` : "—"}
                        </span>
                      </div>
                      <div className="text-right w-24">
                        <span className="text-neutral-400 block text-[10px]">FOR 9-PT (A)</span>
                        <span className="font-medium text-neutral-700 dark:text-neutral-300">
                          {!hasInternal
                            ? "—"
                            : st.needForA === null
                            ? "Impossible"
                            : `${st.needForA}/${sub.eseMax} ESE`}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      <span
                        className={`text-xs font-mono font-semibold px-2.5 py-1 rounded-md border ${
                          st.grade === "O"
                            ? "bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-500/30"
                            : st.grade === "A"
                            ? "bg-blue-50 dark:bg-blue-500/10 text-blue-700 dark:text-blue-400 border-blue-200 dark:border-blue-500/30"
                            : st.grade === "-"
                            ? "bg-neutral-100 dark:bg-neutral-800 text-neutral-400 border-transparent"
                            : "bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-500/30"
                        }`}
                      >
                        {st.grade === "-" ? "Edit" : `${st.grade} · ${st.pct}%`}
                      </span>
                      <ChevronRight
                        size={16}
                        className="text-neutral-400 group-hover:translate-x-0.5 transition-transform"
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* ATTENDANCE TAB */}
        {tab === "attendance" && (
          <AttendanceTab
            uid={user.uid}
            subjects={subjects}
            profile={profile}
            onProfilePatch={(patch) => setProfile((prev) => ({ ...prev, ...patch }))}
          />
        )}

        {/* ADMIN TAB */}
        {tab === "admin" && (
          <div className="bg-white dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 rounded-2xl p-10 text-center">
            <p className="text-sm font-semibold">Admin Console</p>
            <p className="text-xs text-neutral-500 mt-1">
              Friends&apos; stats, templates & holiday broadcast — next step mein yahan banayenge.
            </p>
          </div>
        )}
      </main>

      {/* Edit Profile Modal */}
      {editOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-[2px]">
          <form
            onSubmit={handleUpdateProfile}
            className="w-full max-w-md bg-white dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 rounded-2xl p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">Edit Student Details</h3>
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className="p-1 text-neutral-400 hover:text-neutral-900 dark:hover:text-white cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div>
              <label className="text-xs font-medium text-neutral-500">Full Name</label>
              <input
                required
                value={editForm.name}
                onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                className="mt-1 w-full bg-neutral-50 dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 rounded-xl px-3.5 py-2 text-sm"
              />
            </div>

            <div>
              <label className="text-xs font-medium text-neutral-500">Roll Number</label>
              <input
                required
                value={editForm.rollNo}
                onChange={(e) => setEditForm({ ...editForm, rollNo: e.target.value })}
                className="mt-1 w-full bg-neutral-50 dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 rounded-xl px-3.5 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-neutral-500">Branch</label>
                <select
                  value={editForm.branch}
                  onChange={(e) => setEditForm({ ...editForm, branch: e.target.value })}
                  className="mt-1 w-full bg-neutral-50 dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 rounded-xl px-3 py-2 text-sm"
                >
                  <option value="EXTC">EXTC</option>
                  <option value="CMPN">CMPN</option>
                  <option value="INFT">IT</option>
                  <option value="ECS">ECS</option>
                  <option value="BIOM">BIOM</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-neutral-500">Semester</label>
                <input
                  type="number"
                  min="1"
                  max="8"
                  value={editForm.currentSem}
                  onChange={(e) => setEditForm({ ...editForm, currentSem: e.target.value })}
                  className="mt-1 w-full bg-neutral-50 dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 rounded-xl px-3.5 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-medium text-neutral-500">MDM Elective</label>
              <select
                value={editForm.mdm}
                onChange={(e) => setEditForm({ ...editForm, mdm: e.target.value })}
                className="mt-1 w-full bg-neutral-50 dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 rounded-xl px-3 py-2 text-sm"
              >
                {MDM_SEM4_OPTIONS.map((opt) => (
                  <option key={opt.code} value={opt.code}>
                    {opt.code} — {opt.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-medium text-neutral-500">Target SGPI</label>
              <input
                type="number"
                step="0.1"
                min="4"
                max="10"
                value={editForm.targetPointer}
                onChange={(e) => setEditForm({ ...editForm, targetPointer: e.target.value })}
                className="mt-1 w-full bg-neutral-50 dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 rounded-xl px-3.5 py-2 text-sm"
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-neutral-500 cursor-pointer">
              <input
                type="checkbox"
                checked={editForm.resetSubjects}
                onChange={(e) => setEditForm({ ...editForm, resetSubjects: e.target.checked })}
              />
              Reload subject list for selected MDM (clears entered marks)
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-medium border border-neutral-200 dark:border-neutral-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 cursor-pointer"
              >
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Subject Slide-Over Drawer */}
      <SubjectDrawer
        subject={activeSubject}
        onClose={() => setActiveCode(null)}
        onUpdate={updateMark}
      />

      {/* Mobile Bottom Bar */}
      <nav className="sm:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-[#141414]/95 backdrop-blur-md border-t border-neutral-200 dark:border-neutral-800 flex justify-around py-2">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className={`flex flex-col items-center gap-0.5 px-4 py-1 text-[11px] font-medium cursor-pointer ${
                active ? "text-neutral-900 dark:text-white" : "text-neutral-400"
              }`}
            >
              <Icon size={18} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}