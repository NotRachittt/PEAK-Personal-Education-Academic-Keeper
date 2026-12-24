import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import gsap from "gsap";
import {
  collection,
  getDocs,
  doc,
  updateDoc,
  deleteDoc,
  setDoc,
  getDoc,
} from "firebase/firestore";
import { db } from "../firebase";
import {
  BRANCH_LIST,
  calcSubjectStats,
  getSubjectCredits,
} from "../data/vitTemplates";
import KineticText from "./KineticText";
import {
  ChevronLeft,
  RefreshCw,
  Users,
  Bug,
  Megaphone,
  Search,
  Shield,
  Trash2,
  Check,
  X,
  ChevronDown,
  Calendar,
  Plus,
  CheckCircle2,
  RotateCcw,
  AlertTriangle,
  Info,
  Sparkles,
} from "lucide-react";

const ADMIN_TABS = [
  { id: "users", label: "Students", icon: Users },
  { id: "bugs", label: "Bugs", icon: Bug },
  { id: "broadcast", label: "Broadcast", icon: Megaphone },
];

const NOTICE_TONES = [
  { id: "info", label: "Info", icon: Info },
  { id: "warn", label: "Alert", icon: AlertTriangle },
  { id: "emerald", label: "Update", icon: Sparkles },
];

const SEM_NUMS = [1, 2, 3, 4, 5, 6, 7, 8];

function formatShortDate(iso) {
  if (!iso || !iso.includes("-")) return iso || "";
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatRelTime(ts) {
  if (!ts) return "Just now";
  const ms = typeof ts?.toMillis === "function" ? ts.toMillis() : Number(ts);
  if (!ms || Number.isNaN(ms)) return "";
  const diffMin = Math.max(0, Math.floor((Date.now() - ms) / 60000));
  if (diffMin < 1) return "Just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return new Date(ms).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
  });
}

function computeSemSgpi(subs = []) {
  let num = 0;
  let den = 0;
  let graded = 0;
  subs.forEach((s) => {
    const st = calcSubjectStats(s);
    if (st.points !== null) {
      const cr = getSubjectCredits(s) || 1;
      num += cr * st.points;
      den += cr;
      graded += 1;
    }
  });
  return {
    sgpi: den > 0 ? num / den : null,
    graded,
    total: subs.length,
  };
}

function computeStudentMetrics(u) {
  const curSem = Number(u.currentSem) || 1;
  const semesters = u.semesters || {};
  const curBucket = semesters[String(curSem)] || {};
  const curSubs = Array.isArray(curBucket.subjects)
    ? curBucket.subjects
    : Array.isArray(u.subjects)
      ? u.subjects
      : [];

  const curRes = computeSemSgpi(curSubs);

  const semVals = [];
  SEM_NUMS.forEach((s) => {
    const b = semesters[String(s)];
    if (!b) return;
    const res = computeSemSgpi(b.subjects || []);
    if (res.sgpi !== null) {
      semVals.push(res.sgpi);
    } else if (b.manualSgpi !== "" && b.manualSgpi !== undefined) {
      const n = Number(b.manualSgpi);
      if (!Number.isNaN(n) && n > 0 && n <= 10) semVals.push(n);
    }
  });
  if (semVals.length === 0 && curRes.sgpi !== null) {
    semVals.push(curRes.sgpi);
  }

  const cgpa =
    semVals.length > 0
      ? semVals.reduce((a, b) => a + b, 0) / semVals.length
      : null;

  // Attendance calculation for current sem
  const logs = curBucket.attendanceLogs || u.attendanceLogs || {};
  const startDate = curBucket.attendanceMeta?.startDate || "";
  const tt = curBucket.timetable || u.timetable || {};
  const activeSlotIds = new Set();
  Object.values(tt).forEach((arr) => {
    if (Array.isArray(arr)) arr.forEach((slot) => slot?.id && activeSlotIds.add(slot.id));
  });

  let attended = 0;
  let conducted = 0;
  Object.entries(logs).forEach(([dateKey, dLog]) => {
    if (!dLog || dLog.__holiday) return;
    if (startDate && dateKey < startDate) return;
    Object.entries(dLog).forEach(([k, v]) => {
      if (k === "__holiday" || !v?.status) return;
      if (activeSlotIds.size > 0 && !activeSlotIds.has(k)) return;
      if (v.status === "present" || v.status === "absent") {
        conducted += 1;
        if (v.status === "present") attended += 1;
      }
    });
  });

  return {
    curSgpi: curRes.sgpi,
    graded: curRes.graded,
    subjectCount: curRes.total,
    cgpa,
    trackedSems: semVals.length,
    attended,
    conducted,
    attPct: conducted > 0 ? Math.round((attended / conducted) * 100) : null,
  };
}

export default function AdminConsole({
  open,
  currentUid,
  globalConfig,
  onGlobalConfigChange,
  onClose,
  onVibrate,
}) {
  const [subTab, setSubTab] = useState("users");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");

  // Data
  const [users, setUsers] = useState([]);
  const [bugs, setBugs] = useState([]);

  // Users tab state
  const [userSearch, setUserSearch] = useState("");
  const [branchFilter, setBranchFilter] = useState("All");
  const [expandedUid, setExpandedUid] = useState(null);
  const [editUserForm, setEditUserForm] = useState(null);
  const [savingUser, setSavingUser] = useState(false);
  const [confirmDeleteUid, setConfirmDeleteUid] = useState(null);

  // Bugs tab state
  const [bugFilter, setBugFilter] = useState("open");

  // Broadcast tab state
  const [noticeActive, setNoticeActive] = useState(false);
  const [noticeTone, setNoticeTone] = useState("info");
  const [noticeTitle, setNoticeTitle] = useState("");
  const [noticeMessage, setNoticeMessage] = useState("");
  const [holidays, setHolidays] = useState([]);
  const [holidayDate, setHolidayDate] = useState("");
  const [holidayTitle, setHolidayTitle] = useState("");
  const [savingBroadcast, setSavingBroadcast] = useState(false);

  const shellRef = useRef(null);
  const panelRef = useRef(null);
  const prevSubIdxRef = useRef(0);
  const toastTimerRef = useRef(null);

  const showToast = (msg) => {
    setToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(""), 2400);
  };

  const fetchAll = async () => {
    setLoading(true);
    setError("");
    try {
      const [usersSnap, bugsSnap, globalSnap] = await Promise.all([
        getDocs(collection(db, "users")),
        getDocs(collection(db, "bugReports")),
        getDoc(doc(db, "settings", "global")),
      ]);

      const userList = usersSnap.docs.map((d) => {
        const raw = { id: d.id, ...d.data() };
        return { ...raw, metrics: computeStudentMetrics(raw) };
      });
      userList.sort((a, b) => {
        if (a.role === "admin" && b.role !== "admin") return -1;
        if (b.role === "admin" && a.role !== "admin") return 1;
        return String(a.name || "").localeCompare(String(b.name || ""));
      });
      setUsers(userList);

      const bugList = bugsSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
      bugList.sort((a, b) => {
        const ta = a.createdAt?.toMillis?.() || 0;
        const tb = b.createdAt?.toMillis?.() || 0;
        return tb - ta;
      });
      setBugs(bugList);

      const gData = globalSnap.exists() ? globalSnap.data() : globalConfig || {};
      const n = gData.notice || {};
      setNoticeActive(Boolean(n.active));
      setNoticeTone(n.tone || "info");
      setNoticeTitle(n.title || "");
      setNoticeMessage(n.message || "");
      setHolidays(Array.isArray(gData.holidays) ? gData.holidays : []);
      onGlobalConfigChange?.({
        notice: n.active ? n : null,
        holidays: Array.isArray(gData.holidays) ? gData.holidays : [],
      });
    } catch (err) {
      setError(
        err?.code === "permission-denied"
          ? "Permission denied by Firestore rules. Verify your admin email in Firebase Console Rules."
          : err?.message || "Failed to load admin data."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    fetchAll();
    if (shellRef.current) {
      gsap.fromTo(
        shellRef.current,
        { opacity: 0, x: 24 },
        { opacity: 1, x: 0, duration: 0.34, ease: "power3.out", clearProps: "transform" }
      );
    }
  }, [open]);

  useEffect(() => {
    if (!open || !panelRef.current) return;
    const nextIdx = ADMIN_TABS.findIndex((t) => t.id === subTab);
    const dir = nextIdx >= prevSubIdxRef.current ? 1 : -1;
    prevSubIdxRef.current = nextIdx;
    gsap.killTweensOf(panelRef.current);
    gsap.fromTo(
      panelRef.current,
      { opacity: 0, x: dir * 20, filter: "blur(3px)" },
      {
        opacity: 1,
        x: 0,
        filter: "blur(0px)",
        duration: 0.32,
        ease: "power3.out",
        clearProps: "transform,filter",
      }
    );
  }, [subTab, open]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const openBugsCount = useMemo(
    () => bugs.filter((b) => !b.resolved).length,
    [bugs]
  );

  const avgCgpa = useMemo(() => {
    const vals = users
      .map((u) => u.metrics?.cgpa)
      .filter((v) => v !== null && v !== undefined);
    if (vals.length === 0) return "--";
    return (vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(2);
  }, [users]);

  const branchCounts = useMemo(() => {
    const counts = { All: users.length };
    BRANCH_LIST.forEach((b) => {
      counts[b] = users.filter((u) => u.branch === b).length;
    });
    return counts;
  }, [users]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return users.filter((u) => {
      if (branchFilter !== "All" && u.branch !== branchFilter) return false;
      if (!q) return true;
      return (
        String(u.name || "").toLowerCase().includes(q) ||
        String(u.rollNo || "").toLowerCase().includes(q) ||
        String(u.email || "").toLowerCase().includes(q)
      );
    });
  }, [users, userSearch, branchFilter]);

  const filteredBugs = useMemo(() => {
    if (bugFilter === "open") return bugs.filter((b) => !b.resolved);
    if (bugFilter === "resolved") return bugs.filter((b) => Boolean(b.resolved));
    return bugs;
  }, [bugs, bugFilter]);

  const toggleExpandUser = (u) => {
    onVibrate?.();
    setConfirmDeleteUid(null);
    if (expandedUid === u.id) {
      setExpandedUid(null);
      setEditUserForm(null);
      return;
    }
    setExpandedUid(u.id);
    setEditUserForm({
      name: u.name || "",
      rollNo: u.rollNo || "",
      branch: u.branch || "EXTC",
      currentSem: Number(u.currentSem) || 1,
      role: u.role === "admin" ? "admin" : "student",
    });
  };

  const handleSaveUserEdit = async (e, targetUid) => {
    e.preventDefault();
    if (!editUserForm) return;
    onVibrate?.();
    setSavingUser(true);
    try {
      const patch = {
        name: editUserForm.name.trim() || "Student",
        rollNo: editUserForm.rollNo.trim(),
        branch: editUserForm.branch,
        currentSem: Number(editUserForm.currentSem) || 1,
        role: targetUid === currentUid ? "admin" : editUserForm.role,
      };
      await updateDoc(doc(db, "users", targetUid), patch);
      setUsers((prev) =>
        prev.map((u) => (u.id === targetUid ? { ...u, ...patch } : u))
      );
      showToast("Student updated");
      setExpandedUid(null);
      setEditUserForm(null);
    } catch (err) {
      showToast(err?.message || "Update failed");
    } finally {
      setSavingUser(false);
    }
  };

  const handleDeleteUserDoc = async (targetUid) => {
    if (targetUid === currentUid) return;
    onVibrate?.();
    if (confirmDeleteUid !== targetUid) {
      setConfirmDeleteUid(targetUid);
      return;
    }
    try {
      await deleteDoc(doc(db, "users", targetUid));
      setUsers((prev) => prev.filter((u) => u.id !== targetUid));
      setExpandedUid(null);
      setConfirmDeleteUid(null);
      showToast("User profile removed");
    } catch (err) {
      showToast(err?.message || "Delete failed");
    }
  };

  const toggleBugResolved = async (bug) => {
    onVibrate?.();
    const nextVal = !bug.resolved;
    try {
      await updateDoc(doc(db, "bugReports", bug.id), { resolved: nextVal });
      setBugs((prev) =>
        prev.map((b) => (b.id === bug.id ? { ...b, resolved: nextVal } : b))
      );
      showToast(nextVal ? "Marked resolved" : "Reopened");
    } catch (err) {
      showToast(err?.message || "Failed to update bug");
    }
  };

  const handleDeleteBug = async (bugId) => {
    onVibrate?.();
    try {
      await deleteDoc(doc(db, "bugReports", bugId));
      setBugs((prev) => prev.filter((b) => b.id !== bugId));
      showToast("Bug deleted");
    } catch (err) {
      showToast(err?.message || "Delete failed");
    }
  };

  const persistGlobalSettings = async (nextNotice, nextHolidays, msg) => {
    setSavingBroadcast(true);
    try {
      const payload = {
        notice: nextNotice,
        holidays: nextHolidays,
        updatedAt: Date.now(),
      };
      await setDoc(doc(db, "settings", "global"), payload, { merge: true });
      onGlobalConfigChange?.({
        notice: nextNotice?.active ? nextNotice : null,
        holidays: nextHolidays,
      });
      showToast(msg);
    } catch (err) {
      showToast(err?.message || "Save failed");
    } finally {
      setSavingBroadcast(false);
    }
  };

  const handleSaveNotice = async (e) => {
    e.preventDefault();
    onVibrate?.();
    const nextNotice = {
      id: `n_${Date.now()}`,
      active: noticeActive && Boolean(noticeTitle.trim() || noticeMessage.trim()),
      tone: noticeTone,
      title: noticeTitle.trim().slice(0, 70),
      message: noticeMessage.trim().slice(0, 260),
      updatedAt: Date.now(),
    };
    setNoticeActive(nextNotice.active);
    await persistGlobalSettings(
      nextNotice,
      holidays,
      nextNotice.active ? "Notice published live" : "Notice turned off"
    );
  };

  const handleAddHoliday = async (e) => {
    e.preventDefault();
    if (!holidayDate || !holidayTitle.trim()) return;
    onVibrate?.();
    const nextHolidays = [
      ...holidays.filter((h) => h.date !== holidayDate),
      { date: holidayDate, title: holidayTitle.trim().slice(0, 60) },
    ].sort((a, b) => a.date.localeCompare(b.date));
    setHolidays(nextHolidays);
    setHolidayDate("");
    setHolidayTitle("");
    await persistGlobalSettings(
      {
        id: globalConfig?.notice?.id || `n_${Date.now()}`,
        active: noticeActive,
        tone: noticeTone,
        title: noticeTitle.trim(),
        message: noticeMessage.trim(),
        updatedAt: Date.now(),
      },
      nextHolidays,
      "Holiday pushed to all students"
    );
  };

  const handleRemoveHoliday = async (dateIso) => {
    onVibrate?.();
    const nextHolidays = holidays.filter((h) => h.date !== dateIso);
    setHolidays(nextHolidays);
    await persistGlobalSettings(
      {
        id: globalConfig?.notice?.id || `n_${Date.now()}`,
        active: noticeActive,
        tone: noticeTone,
        title: noticeTitle.trim(),
        message: noticeMessage.trim(),
        updatedAt: Date.now(),
      },
      nextHolidays,
      "Holiday removed"
    );
  };

  if (!open || typeof document === "undefined") return null;

  const activeSubIdx = ADMIN_TABS.findIndex((t) => t.id === subTab);

  return createPortal(
    <div
      ref={shellRef}
      className="fixed inset-0 z-50 overflow-y-auto text-theme"
      style={{ backgroundColor: "var(--bg-app)" }}
    >
      <div className="liquid-ambient" />

      {/* Top Sticky Bar */}
      <div
        className="sticky top-0 z-30 max-w-md mx-auto px-4 pt-4 pb-3 backdrop-blur-xl"
        style={{ backgroundColor: "color-mix(in srgb, var(--bg-app) 82%, transparent)" }}
      >
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              onVibrate?.();
              onClose();
            }}
            aria-label="Back to profile"
            className="w-10 h-10 rounded-full glass-card flex items-center justify-center text-theme active:scale-90 transition cursor-pointer"
          >
            <ChevronLeft size={19} />
          </button>

          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-500/15 border border-indigo-500/25 text-[10px] font-mono font-semibold text-indigo-400">
            <Shield size={11} />
            <span>ADMIN ONLY</span>
          </div>

          <button
            type="button"
            onClick={() => {
              onVibrate?.();
              fetchAll();
            }}
            disabled={loading}
            aria-label="Refresh data"
            className="w-10 h-10 rounded-full glass-card flex items-center justify-center text-theme active:scale-90 transition cursor-pointer disabled:opacity-50"
          >
            <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
          </button>
        </div>

        <div className="mt-3.5 px-0.5">
          <h1 className="font-display text-[28px] leading-none font-bold tracking-tight text-theme">
            <KineticText text="Admin Console" triggerKey={`admin-${open}`} nowrap />
          </h1>
          <p className="text-xs text-theme-sub mt-1.5">
            Students, live bug inbox & college broadcasts
          </p>
        </div>
      </div>

      {/* Main Content */}
      <main className="relative z-10 max-w-md mx-auto px-4 pb-16 pt-2 space-y-4">
        {/* Live Toast */}
        {toast && (
          <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full btn-primary text-xs font-semibold shadow-lg">
            {toast}
          </div>
        )}

        {/* Admin Live Hero Overview Card */}
        <div
          style={{
            borderColor: "rgba(129, 140, 248, 0.28)",
            "--home-c1": "rgba(129, 140, 248, 0.28)",
            "--home-c2": "rgba(56, 189, 248, 0.18)",
          }}
          className="glass-card hero-live-surface rounded-[26px] p-5"
        >
          <div className="hero-home-sweep" aria-hidden="true" />
          <div className="relative z-10 grid grid-cols-3 gap-2 text-center">
            <div className="glass-input rounded-2xl py-3 px-2">
              <p className="font-display text-2xl font-bold tabular-nums text-theme">
                {users.length}
              </p>
              <p className="text-[10px] font-mono text-theme-sub mt-0.5">Students</p>
            </div>
            <div className="glass-input rounded-2xl py-3 px-2">
              <p className="font-display text-2xl font-bold tabular-nums text-emerald-500">
                {avgCgpa}
              </p>
              <p className="text-[10px] font-mono text-theme-sub mt-0.5">Avg CGPA</p>
            </div>
            <div className="glass-input rounded-2xl py-3 px-2">
              <p
                className={`font-display text-2xl font-bold tabular-nums ${
                  openBugsCount > 0 ? "text-rose-500" : "text-theme"
                }`}
              >
                {openBugsCount}
              </p>
              <p className="text-[10px] font-mono text-theme-sub mt-0.5">Open Bugs</p>
            </div>
          </div>
        </div>

        {error && (
          <div className="glass-card rounded-2xl p-4 border border-rose-500/30 bg-rose-500/10 text-xs text-rose-400 leading-relaxed">
            {error}
          </div>
        )}

        {/* Glide Segmented Sub-Tabs */}
        <div className="glass-card glide-pill-track grid-cols-3">
          <div
            className="glide-pill-thumb"
            style={{
              width: "calc((100% - 8px) / 3)",
              transform: `translate3d(${activeSubIdx * 100}%, 0, 0)`,
            }}
          />
          {ADMIN_TABS.map((t) => {
            const Icon = t.icon;
            const active = subTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  onVibrate?.();
                  setSubTab(t.id);
                }}
                className="relative z-10 h-10 rounded-full text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                style={{
                  color: active ? "var(--btn-primary-text)" : "var(--text-secondary)",
                }}
              >
                <Icon size={13} />
                <span>{t.label}</span>
                {t.id === "bugs" && openBugsCount > 0 && (
                  <span className="px-1.5 py-0.2 rounded-full bg-rose-500 text-white text-[9px] font-mono">
                    {openBugsCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div ref={panelRef}>
          {/* =====================================================
              1. STUDENTS TAB
              ===================================================== */}
          {subTab === "users" && (
            <div className="space-y-3">
              {/* Search Pill */}
              <div className="search-expand-pill glass-input rounded-2xl px-3.5 h-11 flex items-center gap-2.5">
                <Search size={14} className="text-theme-muted shrink-0" />
                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Search name, roll no, or email..."
                  className="w-full bg-transparent text-xs text-theme placeholder:text-theme-muted outline-none"
                />
                {userSearch && (
                  <button
                    type="button"
                    onClick={() => setUserSearch("")}
                    className="text-theme-muted hover:text-theme cursor-pointer"
                  >
                    <X size={13} />
                  </button>
                )}
              </div>

              {/* Branch Pills */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                {["All", ...BRANCH_LIST].map((b) => (
                  <button
                    key={b}
                    type="button"
                    onClick={() => {
                      onVibrate?.();
                      setBranchFilter(b);
                    }}
                    className={`px-3 h-8 rounded-full text-[11px] font-semibold shrink-0 cursor-pointer transition ${
                      branchFilter === b
                        ? "btn-primary"
                        : "glass-card text-theme-sub"
                    }`}
                  >
                    {b} · {branchCounts[b] || 0}
                  </button>
                ))}
              </div>

              {/* Users List */}
              {loading && users.length === 0 ? (
                <div className="glass-card rounded-2xl p-8 text-center text-xs text-theme-sub">
                  Loading students...
                </div>
              ) : filteredUsers.length === 0 ? (
                <div className="glass-card rounded-2xl p-8 text-center text-xs text-theme-sub">
                  No students match this filter.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {filteredUsers.map((u, idx) => {
                    const isOpen = expandedUid === u.id;
                    const isSelf = u.id === currentUid;
                    const m = u.metrics;

                    return (
                      <div
                        key={u.id}
                        style={{ "--k-i": Math.min(idx, 8) }}
                        className="kinetic-list-item glass-card rounded-2xl p-3.5"
                      >
                        <button
                          type="button"
                          onClick={() => toggleExpandUser(u)}
                          className="w-full flex items-center justify-between gap-3 text-left cursor-pointer"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-10 h-10 rounded-full overflow-hidden glass-input flex items-center justify-center text-xs font-bold text-theme shrink-0">
                              {u.photoURL ? (
                                <img
                                  src={u.photoURL}
                                  alt=""
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                (u.name || "S")[0].toUpperCase()
                              )}
                            </div>

                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <p className="text-sm font-semibold text-theme truncate">
                                  {u.name || "Unnamed"}
                                </p>
                                {u.role === "admin" && (
                                  <span className="text-[9px] font-mono uppercase px-1.5 py-0.5 rounded-full bg-indigo-500/15 text-indigo-400 shrink-0">
                                    Admin
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] font-mono text-theme-sub truncate mt-0.5">
                                {u.rollNo || "No Roll"} · {u.branch || "?"} S
                                {u.currentSem || "?"}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <div className="text-right">
                              <p className="text-xs font-mono font-bold tabular-nums text-theme">
                                {m.cgpa !== null ? `${m.cgpa.toFixed(2)} CG` : "--"}
                              </p>
                              <p
                                className={`text-[10px] font-mono tabular-nums ${
                                  m.attPct === null
                                    ? "text-theme-muted"
                                    : m.attPct >= 75
                                      ? "text-emerald-500"
                                      : "text-rose-500"
                                }`}
                              >
                                {m.attPct === null ? "No att" : `${m.attPct}% att`}
                              </p>
                            </div>
                            <ChevronDown
                              size={14}
                              className={`text-theme-muted transition-transform duration-200 ${
                                isOpen ? "rotate-180" : ""
                              }`}
                            />
                          </div>
                        </button>

                        {/* Expanded Inspect + Edit Panel */}
                        <div className={`inline-expand-wrap ${isOpen ? "is-open" : ""}`}>
                          <div className="inline-expand-inner">
                            {isOpen && editUserForm && (
                              <form
                                onSubmit={(e) => handleSaveUserEdit(e, u.id)}
                                className="mt-3 pt-3 border-t border-theme space-y-3"
                              >
                                <div className="grid grid-cols-3 gap-1.5 text-center">
                                  <div className="glass-input rounded-xl py-2 px-1.5">
                                    <p className="text-[10px] font-mono text-theme-muted">
                                      Sem SGPA
                                    </p>
                                    <p className="text-xs font-mono font-bold text-theme mt-0.5">
                                      {m.curSgpi !== null ? m.curSgpi.toFixed(2) : "--"}
                                    </p>
                                  </div>
                                  <div className="glass-input rounded-xl py-2 px-1.5">
                                    <p className="text-[10px] font-mono text-theme-muted">
                                      Graded
                                    </p>
                                    <p className="text-xs font-mono font-bold text-theme mt-0.5">
                                      {m.graded}/{m.subjectCount}
                                    </p>
                                  </div>
                                  <div className="glass-input rounded-xl py-2 px-1.5">
                                    <p className="text-[10px] font-mono text-theme-muted">
                                      Classes
                                    </p>
                                    <p className="text-xs font-mono font-bold text-theme mt-0.5">
                                      {m.attended}/{m.conducted}
                                    </p>
                                  </div>
                                </div>

                                <p className="text-[11px] font-mono text-theme-muted truncate px-0.5">
                                  {u.email || "No email"} · Target {u.targetPointer ?? "--"}
                                </p>

                                <div className="grid grid-cols-2 gap-2">
                                  <label className="glass-input rounded-xl px-3 py-2 block">
                                    <span className="text-[10px] text-theme-sub block">
                                      Name
                                    </span>
                                    <input
                                      type="text"
                                      value={editUserForm.name}
                                      onChange={(e) =>
                                        setEditUserForm((f) => ({
                                          ...f,
                                          name: e.target.value,
                                        }))
                                      }
                                      className="w-full bg-transparent text-xs font-semibold text-theme outline-none mt-0.5"
                                    />
                                  </label>

                                  <label className="glass-input rounded-xl px-3 py-2 block">
                                    <span className="text-[10px] text-theme-sub block">
                                      Roll No
                                    </span>
                                    <input
                                      type="text"
                                      value={editUserForm.rollNo}
                                      onChange={(e) =>
                                        setEditUserForm((f) => ({
                                          ...f,
                                          rollNo: e.target.value,
                                        }))
                                      }
                                      className="w-full bg-transparent text-xs font-mono font-semibold text-theme outline-none mt-0.5"
                                    />
                                  </label>
                                </div>

                                <div className="grid grid-cols-3 gap-2">
                                  <label className="glass-input rounded-xl px-2.5 py-2 block">
                                    <span className="text-[10px] text-theme-sub block">
                                      Branch
                                    </span>
                                    <select
                                      value={editUserForm.branch}
                                      onChange={(e) =>
                                        setEditUserForm((f) => ({
                                          ...f,
                                          branch: e.target.value,
                                        }))
                                      }
                                      className="w-full bg-transparent text-xs font-semibold text-theme outline-none mt-0.5"
                                    >
                                      {BRANCH_LIST.map((b) => (
                                        <option key={b} value={b} className="bg-zinc-900">
                                          {b}
                                        </option>
                                      ))}
                                    </select>
                                  </label>

                                  <label className="glass-input rounded-xl px-2.5 py-2 block">
                                    <span className="text-[10px] text-theme-sub block">
                                      Sem
                                    </span>
                                    <select
                                      value={editUserForm.currentSem}
                                      onChange={(e) =>
                                        setEditUserForm((f) => ({
                                          ...f,
                                          currentSem: Number(e.target.value),
                                        }))
                                      }
                                      className="w-full bg-transparent text-xs font-semibold text-theme outline-none mt-0.5"
                                    >
                                      {SEM_NUMS.map((s) => (
                                        <option key={s} value={s} className="bg-zinc-900">
                                          Sem {s}
                                        </option>
                                      ))}
                                    </select>
                                  </label>

                                  <label className="glass-input rounded-xl px-2.5 py-2 block">
                                    <span className="text-[10px] text-theme-sub block">
                                      Role
                                    </span>
                                    <select
                                      disabled={isSelf}
                                      value={editUserForm.role}
                                      onChange={(e) =>
                                        setEditUserForm((f) => ({
                                          ...f,
                                          role: e.target.value,
                                        }))
                                      }
                                      className="w-full bg-transparent text-xs font-semibold text-theme outline-none mt-0.5 disabled:opacity-50"
                                    >
                                      <option value="student" className="bg-zinc-900">
                                        Student
                                      </option>
                                      <option value="admin" className="bg-zinc-900">
                                        Admin
                                      </option>
                                    </select>
                                  </label>
                                </div>

                                <div className="flex items-center justify-between gap-2 pt-1">
                                  {!isSelf ? (
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteUserDoc(u.id)}
                                      className={`px-3 h-9 rounded-full text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition ${
                                        confirmDeleteUid === u.id
                                          ? "bg-rose-500 text-white"
                                          : "bg-rose-500/12 border border-rose-500/25 text-rose-500"
                                      }`}
                                    >
                                      <Trash2 size={12} />
                                      <span>
                                        {confirmDeleteUid === u.id
                                          ? "Tap to Delete"
                                          : "Delete"}
                                      </span>
                                    </button>
                                  ) : (
                                    <span className="text-[10px] font-mono text-theme-muted">
                                      Your account
                                    </span>
                                  )}

                                  <button
                                    type="submit"
                                    disabled={savingUser}
                                    className="px-4 h-9 rounded-full btn-primary text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                                  >
                                    <Check size={13} />
                                    <span>{savingUser ? "Saving..." : "Save"}</span>
                                  </button>
                                </div>
                              </form>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* =====================================================
              2. BUG REPORTS INBOX TAB
              ===================================================== */}
          {subTab === "bugs" && (
            <div className="space-y-3">
              <div className="flex items-center gap-1.5">
                {[
                  { id: "open", label: `Open (${openBugsCount})` },
                  {
                    id: "resolved",
                    label: `Resolved (${bugs.length - openBugsCount})`,
                  },
                  { id: "all", label: `All (${bugs.length})` },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => {
                      onVibrate?.();
                      setBugFilter(f.id);
                    }}
                    className={`px-3 h-8 rounded-full text-[11px] font-semibold cursor-pointer transition ${
                      bugFilter === f.id ? "btn-primary" : "glass-card text-theme-sub"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              {filteredBugs.length === 0 ? (
                <div className="glass-card rounded-2xl p-8 text-center space-y-1">
                  <p className="text-sm font-semibold text-theme">Inbox clear</p>
                  <p className="text-xs text-theme-sub">
                    No {bugFilter === "all" ? "" : bugFilter} bug reports right now.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {filteredBugs.map((bug, idx) => (
                    <div
                      key={bug.id}
                      style={{ "--k-i": Math.min(idx, 8) }}
                      className={`kinetic-list-item glass-card rounded-2xl p-4 space-y-2.5 ${
                        bug.resolved ? "opacity-65" : ""
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-400">
                            {bug.category || "Bug"}
                          </span>
                          {bug.appVersion && (
                            <span className="text-[10px] font-mono px-2 py-0.5 rounded-full glass-input text-theme-sub">
                              {bug.appVersion}
                            </span>
                          )}
                          {bug.resolved && (
                            <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500">
                              Resolved
                            </span>
                          )}
                        </div>
                        <span className="text-[10px] font-mono text-theme-muted shrink-0">
                          {formatRelTime(bug.createdAt)}
                        </span>
                      </div>

                      <p className="text-xs text-theme leading-relaxed whitespace-pre-wrap">
                        {bug.message}
                      </p>

                      <div className="pt-2 border-t border-theme flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-[11px] font-semibold text-theme-sub truncate">
                            {bug.student || "Student"}
                          </p>
                          <p className="text-[10px] font-mono text-theme-muted truncate">
                            {bug.academic || ""} · {bug.theme || ""}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => toggleBugResolved(bug)}
                            className={`px-3 h-8 rounded-full text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition ${
                              bug.resolved
                                ? "glass-input text-theme-sub"
                                : "bg-emerald-500/15 border border-emerald-500/25 text-emerald-500"
                            }`}
                          >
                            {bug.resolved ? (
                              <>
                                <RotateCcw size={11} /> Reopen
                              </>
                            ) : (
                              <>
                                <CheckCircle2 size={11} /> Resolve
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDeleteBug(bug.id)}
                            aria-label="Delete report"
                            className="w-8 h-8 rounded-full glass-input text-theme-muted hover:text-rose-500 flex items-center justify-center cursor-pointer transition"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* =====================================================
              3. BROADCAST TAB (LIVE NOTICE + COLLEGE HOLIDAYS)
              ===================================================== */}
          {subTab === "broadcast" && (
            <div className="space-y-4">
              {/* Global Notice Editor */}
              <form
                onSubmit={handleSaveNotice}
                className="glass-card rounded-[24px] p-4 space-y-3.5"
              >
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-sm font-semibold text-theme">
                      Home Notice Banner
                    </h2>
                    <p className="text-[11px] text-theme-sub">
                      Shows a live banner on every student's Home tab
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={noticeActive}
                    onClick={() => {
                      onVibrate?.();
                      setNoticeActive((a) => !a);
                    }}
                    className={`peak-switch cursor-pointer ${
                      noticeActive ? "is-on" : ""
                    }`}
                  >
                    <span className="peak-switch-thumb" />
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-1.5">
                  {NOTICE_TONES.map((t) => {
                    const Icon = t.icon;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          onVibrate?.();
                          setNoticeTone(t.id);
                        }}
                        className={`h-9 rounded-xl text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition ${
                          noticeTone === t.id
                            ? "btn-primary"
                            : "glass-input text-theme-sub"
                        }`}
                      >
                        <Icon size={12} />
                        <span>{t.label}</span>
                      </button>
                    );
                  })}
                </div>

                <input
                  type="text"
                  value={noticeTitle}
                  onChange={(e) => setNoticeTitle(e.target.value)}
                  placeholder="Headline (e.g. MSE-1 Schedule Out)"
                  className="w-full glass-input rounded-2xl px-3.5 h-11 text-xs text-theme placeholder:text-theme-muted outline-none"
                />

                <textarea
                  rows={2}
                  value={noticeMessage}
                  onChange={(e) => setNoticeMessage(e.target.value)}
                  placeholder="Short message for students..."
                  className="w-full glass-input rounded-2xl px-3.5 py-2.5 text-xs text-theme placeholder:text-theme-muted outline-none resize-none"
                />

                <button
                  type="submit"
                  disabled={savingBroadcast}
                  className="w-full h-11 rounded-full btn-primary text-xs font-semibold cursor-pointer active:scale-[0.98] transition disabled:opacity-50"
                >
                  {savingBroadcast
                    ? "Publishing..."
                    : noticeActive
                      ? "Publish Live Notice"
                      : "Save (Hidden)"}
                </button>
              </form>

              {/* College-Wide Holidays */}
              <div className="glass-card rounded-[24px] p-4 space-y-3.5">
                <div>
                  <h2 className="font-display text-sm font-semibold text-theme">
                    College Holidays
                  </h2>
                  <p className="text-[11px] text-theme-sub">
                    Broadcast official holidays across PEAK
                  </p>
                </div>

                <form onSubmit={handleAddHoliday} className="space-y-2">
                  <div className="grid grid-cols-5 gap-2">
                    <input
                      required
                      type="date"
                      value={holidayDate}
                      onChange={(e) => setHolidayDate(e.target.value)}
                      className="col-span-2 glass-input rounded-xl px-2.5 h-10 text-[11px] font-mono text-theme outline-none"
                    />
                    <input
                      required
                      type="text"
                      value={holidayTitle}
                      onChange={(e) => setHolidayTitle(e.target.value)}
                      placeholder="Holiday name"
                      className="col-span-3 glass-input rounded-xl px-3 h-10 text-xs text-theme placeholder:text-theme-muted outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={savingBroadcast || !holidayDate || !holidayTitle.trim()}
                    className="w-full h-10 rounded-full glass-input hover:opacity-90 text-xs font-semibold text-theme inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-45"
                  >
                    <Plus size={13} />
                    <span>Add College Holiday</span>
                  </button>
                </form>

                {holidays.length === 0 ? (
                  <p className="text-xs text-theme-muted text-center py-3">
                    No college holidays broadcast yet.
                  </p>
                ) : (
                  <div className="divide-y divide-[var(--divider)]">
                    {holidays.map((h) => (
                      <div
                        key={h.date}
                        className="py-2.5 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Calendar size={13} className="text-indigo-400 shrink-0" />
                          <div className="min-w-0">
                            <p className="font-semibold text-theme truncate">
                              {h.title}
                            </p>
                            <p className="text-[10px] font-mono text-theme-muted">
                              {formatShortDate(h.date)}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveHoliday(h.date)}
                          aria-label="Remove holiday"
                          className="w-8 h-8 rounded-full glass-input text-theme-muted hover:text-rose-500 flex items-center justify-center cursor-pointer shrink-0"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </main>
    </div>,
    document.body
  );
}
