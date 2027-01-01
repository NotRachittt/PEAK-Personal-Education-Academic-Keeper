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
  calcAssignmentStats,
  getSubjectCredits,
} from "../data/vitTemplates";
import KineticText from "./KineticText";
import { sendAdminPush } from "../utils/pushNotifications";
import {
  ChevronLeft,
  RefreshCw,
  Users,
  Bug,
  Megaphone,
  Search,
  Shield,
  Trash2,
  X,
  ChevronDown,
  Calendar,
  Plus,
  CheckCircle2,
  RotateCcw,
  AlertTriangle,
  Info,
  Sparkles,
  Bell,
  Send,
  BookOpen,
  CalendarCheck,
  Clock,
  Eye,
} from "lucide-react";

const ADMIN_TABS = [
  { id: "users", label: "Students", icon: Users },
  { id: "bugs", label: "Bugs", icon: Bug },
  { id: "broadcast", label: "Broadcast", icon: Megaphone },
];

const INSPECT_SECTIONS = [
  { id: "marks", label: "Marks", icon: BookOpen },
  { id: "attendance", label: "Attendance", icon: CalendarCheck },
  { id: "schedule", label: "Schedule", icon: Clock },
];

const NOTICE_TONES = [
  { id: "info", label: "Info", icon: Info },
  { id: "warn", label: "Alert", icon: AlertTriangle },
  { id: "emerald", label: "Update", icon: Sparkles },
];

const SEM_NUMS = [1, 2, 3, 4, 5, 6, 7, 8];
const WEEK_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function formatShortDate(iso) {
  if (!iso || !iso.includes("-")) return iso || "";
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatTime12h(hhmm) {
  if (!hhmm || !String(hhmm).includes(":")) return hhmm || "";
  const [hStr, mStr] = String(hhmm).split(":");
  const h = Number(hStr);
  if (Number.isNaN(h)) return hhmm;
  const suffix = h >= 12 ? "PM" : "AM";
  const hr12 = h % 12 || 12;
  return `${hr12}:${mStr || "00"} ${suffix}`;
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

function formatUsageTime(sec) {
  const s = Math.max(0, Math.floor(Number(sec) || 0));
  if (s < 60) return s > 0 ? `${s}s` : "0m";
  const totalMin = Math.floor(s / 60);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

const ONLINE_WINDOW_MS = 3.5 * 60 * 1000;

function isUserOnline(u, nowMs = Date.now()) {
  const ts = Number(u?.lastSeen);
  if (!ts || Number.isNaN(ts)) return false;
  if (u?.isOnline === false) return false;
  return nowMs - ts <= ONLINE_WINDOW_MS;
}

function formatLastSeen(u, nowMs = Date.now()) {
  const ts = Number(u?.lastSeen);
  if (!ts || Number.isNaN(ts)) return "";
  const diffMin = Math.max(0, Math.floor((nowMs - ts) / 60000));
  if (diffMin < 1) return "Active just now";
  if (diffMin < 60) return `Active ${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `Active ${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `Active ${diffDay}d ago`;
  return `Active ${new Date(ts).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
  })}`;
}

function getSemBucket(u, semNum) {
  const stored = u.semesters?.[String(semNum)];
  if (stored) return stored;
  if (Number(semNum) === Number(u.currentSem)) {
    return {
      subjects: Array.isArray(u.subjects) ? u.subjects : [],
      timetable: u.timetable || {},
      attendanceLogs: u.attendanceLogs || {},
      manualSgpi: "",
      deadlines: [],
    };
  }
  return null;
}

function computeSemSgpi(subs = []) {
  let num = 0;
  let den = 0;
  let graded = 0;
  let internalsEntered = 0;

  subs.forEach((s) => {
    const st = calcSubjectStats(s);
    const hasInt =
      s.isaDirect !== "" && s.isaDirect !== undefined
        ? true
        : (s.mse1 !== "" && s.mse1 !== undefined) ||
        (s.mse2 !== "" && s.mse2 !== undefined);
    if (hasInt) internalsEntered += 1;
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
    internalsEntered,
    total: subs.length,
  };
}

function computeBucketAttendance(bucket, holidayMap = {}) {
  if (!bucket) {
    return {
      attended: 0,
      conducted: 0,
      attPct: null,
      holidaysCount: 0,
      startDate: "",
      slotCount: 0,
      perSubject: [],
    };
  }

  const logs = bucket.attendanceLogs || {};
  const startDate = bucket.attendanceMeta?.startDate || "";
  const tt = bucket.timetable || {};
  const subs = Array.isArray(bucket.subjects) ? bucket.subjects : [];
  const subNameMap = Object.fromEntries(subs.map((s) => [s.code, s.name]));

  const activeSlotIds = new Set();
  let slotCount = 0;
  Object.values(tt).forEach((arr) => {
    if (Array.isArray(arr)) {
      arr.forEach((slot) => {
        if (!slot?.id) return;
        if (subs.length > 0 && !subNameMap[slot.courseCode]) return;
        slotCount += 1;
        activeSlotIds.add(slot.id);
      });
    }
  });

  const subMap = {};
  let attended = 0;
  let conducted = 0;
  let holidaysCount = 0;

  Object.entries(logs).forEach(([dateKey, dLog]) => {
    if (!dLog) return;
    if (startDate && dateKey < startDate) return;
    if (dLog.__holiday || holidayMap[dateKey]) {
      holidaysCount += 1;
      return;
    }
    Object.entries(dLog).forEach(([k, v]) => {
      if (k === "__holiday" || !v?.status) return;
      if (activeSlotIds.size > 0 && !activeSlotIds.has(k)) return;
      if (v.status === "present" || v.status === "absent") {
        conducted += 1;
        if (v.status === "present") attended += 1;
        const code = v.courseCode || "unknown";
        if (!subMap[code]) {
          subMap[code] = {
            code,
            name: subNameMap[code] || code,
            attended: 0,
            conducted: 0,
          };
        }
        subMap[code].conducted += 1;
        if (v.status === "present") subMap[code].attended += 1;
      }
    });
  });

  const perSubject = Object.values(subMap)
    .map((item) => ({
      ...item,
      pct:
        item.conducted > 0
          ? Math.floor((item.attended / item.conducted) * 1000) / 10
          : 0,
    }))
    .sort((a, b) => a.pct - b.pct);

  return {
    attended,
    conducted,
    attPct:
      conducted > 0 ? Math.floor((attended / conducted) * 1000) / 10 : null,
    holidaysCount,
    startDate,
    slotCount,
    perSubject,
  };
}

function computeStudentMetrics(u, holidayMap = {}) {
  const curSem = Number(u.currentSem) || 1;
  const semList = SEM_NUMS.map((semNum) => {
    const bucket = getSemBucket(u, semNum);
    const subs = Array.isArray(bucket?.subjects) ? bucket.subjects : [];
    const res = computeSemSgpi(subs);
    const rawManual = bucket?.manualSgpi;
    const parsedManual =
      rawManual !== "" && rawManual !== undefined && !Number.isNaN(Number(rawManual))
        ? Number(rawManual)
        : null;
    const validManual =
      parsedManual !== null && parsedManual > 0 && parsedManual <= 10
        ? parsedManual
        : null;

    const effectiveSgpi = res.sgpi !== null ? res.sgpi : validManual;
    const source =
      res.sgpi !== null ? "marks" : validManual !== null ? "quick" : "empty";
    const att = computeBucketAttendance(bucket, holidayMap);
    const remindersCount = Array.isArray(bucket?.deadlines)
      ? bucket.deadlines.length
      : 0;
    const hasAnyData =
      effectiveSgpi !== null ||
      res.internalsEntered > 0 ||
      att.conducted > 0 ||
      att.slotCount > 0 ||
      remindersCount > 0;

    return {
      sem: semNum,
      bucket,
      subjects: subs,
      sgpi: effectiveSgpi,
      source,
      graded: res.graded,
      internalsEntered: res.internalsEntered,
      subjectCount: subs.length,
      att,
      remindersCount,
      hasAnyData,
    };
  });

  const tracked = semList.filter((s) => s.sgpi !== null);
  const cgpa =
    tracked.length > 0
      ? tracked.reduce((a, b) => a + b.sgpi, 0) / tracked.length
      : null;

  const curSemData = semList.find((s) => s.sem === curSem) || semList[0];
  const hasTimetable = semList.some((s) => s.att.slotCount > 0);
  const isActive = semList.some((s) => s.hasAnyData);

  return {
    semList,
    curSemData,
    cgpa,
    trackedSems: tracked.length,
    attPct: curSemData?.att?.attPct ?? null,
    attended: curSemData?.att?.attended ?? 0,
    conducted: curSemData?.att?.conducted ?? 0,
    hasTimetable,
    isActive,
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
  const [nowTick, setNowTick] = useState(() => Date.now());
  useEffect(() => {
    if (!open) return;
    setNowTick(Date.now());
    const id = setInterval(() => setNowTick(Date.now()), 30000);
    return () => clearInterval(id);
  }, [open]);

  // Data
  const [users, setUsers] = useState([]);
  const [bugs, setBugs] = useState([]);

  // Users tab state (100% Read-Only Inspector)
  const [userSearch, setUserSearch] = useState("");
  const [branchFilter, setBranchFilter] = useState("All");
  const [expandedUid, setExpandedUid] = useState(null);
  const [inspectSem, setInspectSem] = useState(4);
  const [inspectSection, setInspectSection] = useState("marks");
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
  const [pushTitle, setPushTitle] = useState("");
  const [pushBody, setPushBody] = useState("");
  const [sendingPush, setSendingPush] = useState(false);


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

      const gData = globalSnap.exists() ? globalSnap.data() : globalConfig || {};
      const holidayList = Array.isArray(gData.holidays) ? gData.holidays : [];
      const holidayMap = {};
      holidayList.forEach((h) => {
        if (h?.date) holidayMap[h.date] = h.title || "College Holiday";
      });

      const userList = usersSnap.docs.map((d) => {
        const raw = { id: d.id, ...d.data() };
        return { ...raw, metrics: computeStudentMetrics(raw, holidayMap) };
      });
      const nowMs = Date.now();
      setNowTick(nowMs);
      userList.sort((a, b) => {
        const aOn = isUserOnline(a, nowMs) ? 1 : 0;
        const bOn = isUserOnline(b, nowMs) ? 1 : 0;
        if (aOn !== bOn) return bOn - aOn;
        if (a.role === "admin" && b.role !== "admin") return -1;
        if (b.role === "admin" && a.role !== "admin") return 1;
        const aSeen = Number(a.lastSeen) || 0;
        const bSeen = Number(b.lastSeen) || 0;
        if (aSeen !== bSeen) return bSeen - aSeen;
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

      const n = gData.notice || {};
      setNoticeActive(Boolean(n.active));
      setNoticeTone(n.tone || "info");
      setNoticeTitle(n.title || "");
      setNoticeMessage(n.message || "");
      setHolidays(holidayList);
      onGlobalConfigChange?.({
        notice: n.active ? n : null,
        holidays: holidayList,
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

  // Actionable Overview Telemetry (Replaces useless Avg CGPA)
  const overviewStats = useMemo(() => {
    let activeUsers = 0;
    let onlineUsers = 0;
    let atRiskAtt = 0;
    let withTimetable = 0;
    let totalUsageSec = 0;
    const branchSet = new Set();

    users.forEach((u) => {
      if (u.branch) branchSet.add(u.branch);
      if (u.metrics?.isActive) activeUsers += 1;
      if (isUserOnline(u, nowTick)) onlineUsers += 1;
      if (u.metrics?.hasTimetable) withTimetable += 1;
      if (u.metrics?.attPct !== null && u.metrics.attPct < 75) {
        atRiskAtt += 1;
      }
      totalUsageSec += Number(u.usageSeconds) || 0;
    });

    return {
      activeUsers,
      onlineUsers,
      atRiskAtt,
      withTimetable,
      totalUsageSec,
      branchesActive: branchSet.size,
    };
  }, [users, nowTick]);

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
      return;
    }
    setExpandedUid(u.id);
    setInspectSem(Number(u.currentSem) || 1);
    setInspectSection("marks");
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
      showToast("Spam profile removed");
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

  const persistGlobalPatch = async (patch, nextLocalConfig, msg) => {
    setSavingBroadcast(true);
    try {
      const payload = { ...patch, updatedAt: Date.now() };
      await setDoc(doc(db, "settings", "global"), payload, {
        mergeFields: Object.keys(payload),
      });
      onGlobalConfigChange?.(nextLocalConfig);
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
    await persistGlobalPatch(
      { notice: nextNotice },
      { notice: nextNotice.active ? nextNotice : null, holidays },
      nextNotice.active ? "Notice published live" : "Notice turned off"
    );
  };

  const pushSubscribedUsers = useMemo(
    () =>
      users.filter(
        (u) => typeof u.fcmToken === "string" && u.fcmToken.length > 20
      ),
    [users]
  );

  const myPushToken = useMemo(() => {
    const me = users.find((u) => u.id === currentUid);
    return typeof me?.fcmToken === "string" && me.fcmToken.length > 20
      ? me.fcmToken
      : "";
  }, [users, currentUid]);

  const handleSendPush = async (testOnly = false) => {
    if (sendingPush) return;
    const cleanTitle = pushTitle.trim();
    const cleanBody = pushBody.trim();
    if (!cleanTitle && !cleanBody) {
      showToast("Enter a title or message first");
      return;
    }
    const targetTokens = testOnly
      ? myPushToken
        ? [myPushToken]
        : []
      : pushSubscribedUsers.map((u) => u.fcmToken);

    if (targetTokens.length === 0) {
      showToast(
        testOnly
          ? "Turn on Push Notifications in your Profile first"
          : "No students have enabled push notifications yet"
      );
      return;
    }

    onVibrate?.();
    setSendingPush(true);
    try {
      const res = await sendAdminPush({
        title: cleanTitle || "PEAK",
        body: cleanBody,
        tokens: targetTokens,
      });

      if (res.invalidTokens?.length) {
        const invalidSet = new Set(res.invalidTokens);
        const staleUsers = users.filter((u) => invalidSet.has(u.fcmToken));
        await Promise.allSettled(
          staleUsers.map((u) =>
            updateDoc(doc(db, "users", u.id), { fcmToken: "" })
          )
        );
        setUsers((prev) =>
          prev.map((u) =>
            invalidSet.has(u.fcmToken) ? { ...u, fcmToken: "" } : u
          )
        );
      }

      if (testOnly) {
        showToast(
          res.sent > 0
            ? "Test notification sent to your device!"
            : "Test push failed"
        );
      } else {
        showToast(
          `Notification sent to ${res.sent} device${res.sent === 1 ? "" : "s"}`
        );
        setPushTitle("");
        setPushBody("");
      }
    } catch (err) {
      showToast(err?.message || "Failed to send push");
    } finally {
      setSendingPush(false);
    }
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
    await persistGlobalPatch(
      { holidays: nextHolidays },
      { notice: globalConfig?.notice || null, holidays: nextHolidays },
      "Holiday pushed to all students"
    );
  };

  const handleRemoveHoliday = async (dateIso) => {
    onVibrate?.();
    const nextHolidays = holidays.filter((h) => h.date !== dateIso);
    setHolidays(nextHolidays);
    await persistGlobalPatch(
      { holidays: nextHolidays },
      { notice: globalConfig?.notice || null, holidays: nextHolidays },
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
        style={{
          backgroundColor: "color-mix(in srgb, var(--bg-app) 82%, transparent)",
        }}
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
            Read-only student stats, bug inbox & college broadcasts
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

        {/* Admin Live Hero Overview Card (Actionable Usage Telemetry) */}
        <div
          style={{
            borderColor: "rgba(129, 140, 248, 0.28)",
            "--home-c1": "rgba(129, 140, 248, 0.28)",
            "--home-c2": "rgba(56, 189, 248, 0.18)",
          }}
          className="glass-card hero-live-surface rounded-[26px] p-5"
        >
          <div className="hero-home-sweep" aria-hidden="true" />
          <div className="relative z-10 space-y-3">
            <div className="grid grid-cols-2 gap-2 text-center">
              <div className="glass-input rounded-2xl py-3 px-2">
                <p className="font-display text-2xl font-bold tabular-nums text-theme">
                  {users.length}
                </p>
                <p className="text-[10px] font-mono text-theme-sub mt-0.5">
                  Students
                </p>
              </div>
              <div className="glass-input rounded-2xl py-3 px-2">
                <div className="inline-flex items-center justify-center gap-1.5">
                  {overviewStats.onlineUsers > 0 && (
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  )}
                  <p className="font-display text-2xl font-bold tabular-nums text-emerald-500">
                    {overviewStats.onlineUsers}
                  </p>
                </div>
                <p className="text-[10px] font-mono text-theme-sub mt-0.5">
                  Online
                </p>
              </div>
              <div className="glass-input rounded-2xl py-3 px-2">
                <p className="font-display text-2xl font-bold tabular-nums text-sky-400">
                  {formatUsageTime(overviewStats.totalUsageSec)}
                </p>
                <p className="text-[10px] font-mono text-theme-sub mt-0.5">
                  Total Time
                </p>
              </div>
              <div className="glass-input rounded-2xl py-3 px-2">
                <p
                  className={`font-display text-2xl font-bold tabular-nums ${openBugsCount > 0 ? "text-rose-500" : "text-theme"
                    }`}
                >
                  {openBugsCount}
                </p>
                <p className="text-[10px] font-mono text-theme-sub mt-0.5">
                  Open Bugs
                </p>
              </div>
            </div>

            <div className="pt-2.5 border-t border-theme flex items-center justify-between text-[11px] font-mono">
              <span
                className={
                  overviewStats.atRiskAtt > 0
                    ? "text-rose-400 font-semibold"
                    : "text-theme-sub"
                }
              >
                {overviewStats.atRiskAtt} below 75%
              </span>
              <span className="text-theme-sub">
                {overviewStats.withTimetable} timetables
              </span>
              <span className="text-sky-400">
                {overviewStats.branchesActive}/{BRANCH_LIST.length} branches
              </span>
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
                  <span className="px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[9px] font-mono leading-none">
                    {openBugsCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div ref={panelRef}>
          {/* =====================================================
              1. STUDENTS TAB (100% READ-ONLY INSPECTOR)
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
                    className={`px-3 h-8 rounded-full text-[11px] font-semibold shrink-0 cursor-pointer transition ${branchFilter === b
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
                    const online = isUserOnline(u, nowTick);
                    const lastSeenText = !online ? formatLastSeen(u, nowTick) : "";
                    const activeSemInfo =
                      m.semList.find((s) => s.sem === inspectSem) || m.curSemData;

                    return (
                      <div
                        key={u.id}
                        style={{ "--k-i": Math.min(idx, 8) }}
                        className="kinetic-list-item glass-card rounded-2xl p-3.5"
                      >
                        {/* Student Header Row */}
                        <button
                          type="button"
                          onClick={() => toggleExpandUser(u)}
                          className="w-full flex items-center justify-between gap-3 text-left cursor-pointer"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="relative shrink-0">
                              <div className="w-10 h-10 rounded-full overflow-hidden glass-input flex items-center justify-center text-xs font-bold text-theme">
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
                              {online && (
                                <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-emerald-500 border-2 border-[var(--bg-app)]" />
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
                                {online && (
                                  <span className="inline-flex items-center gap-1 text-[9px] font-mono uppercase px-1.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/25 shrink-0">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                                    Online
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] font-mono text-theme-sub truncate mt-0.5">
                                {u.rollNo || "No Roll"} · {u.branch || "?"} S
                                {u.currentSem || "?"} · {formatUsageTime(u.usageSeconds)}
                                {lastSeenText ? ` · ${lastSeenText}` : ""}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <div className="text-right">
                              <p className="text-xs font-mono font-bold tabular-nums text-theme">
                                {m.cgpa !== null ? `${m.cgpa.toFixed(2)} CG` : "--"}
                              </p>
                              <p
                                className={`text-[10px] font-mono tabular-nums ${m.attPct === null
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
                              className={`text-theme-muted transition-transform duration-200 ${isOpen ? "rotate-180" : ""
                                }`}
                            />
                          </div>
                        </button>

                        {/* Expanded 100% Read-Only Full Inspector */}
                        <div className={`inline-expand-wrap ${isOpen ? "is-open" : ""}`}>
                          <div className="inline-expand-inner">
                            {isOpen && activeSemInfo && (
                              <div className="mt-3 pt-3 border-t border-theme space-y-3">
                                {/* Meta + Read-Only Badge */}
                                <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                                  <span className="text-theme-muted truncate">
                                    {u.email || "No email"}
                                  </span>
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full glass-input text-theme-sub shrink-0">
                                    <Eye size={10} />
                                    <span>View Only</span>
                                  </span>
                                </div>

                                <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-theme-sub">
                                  <span>
                                    Target:{" "}
                                    <strong className="text-emerald-500">
                                      {u.targetPointer ?? "--"}
                                    </strong>
                                  </span>
                                  <span>
                                    Time:{" "}
                                    <strong className="text-sky-400">
                                      {formatUsageTime(u.usageSeconds)}
                                    </strong>
                                  </span>
                                  <span>
                                    CGPA:{" "}
                                    <strong className="text-theme">
                                      {m.cgpa !== null ? m.cgpa.toFixed(2) : "--"}
                                    </strong>
                                  </span>
                                </div>

                                {/* All 8 Semesters Selector (View-Only, Never Modifies User) */}
                                <div className="space-y-1.5">
                                  <p className="text-[10px] font-mono uppercase tracking-wider text-theme-muted">
                                    Inspect Semester (S1 – S8)
                                  </p>
                                  <div className="grid grid-cols-4 gap-1.5">
                                    {m.semList.map((s) => {
                                      const selected = inspectSem === s.sem;
                                      const isCur = s.sem === Number(u.currentSem);
                                      return (
                                        <button
                                          key={s.sem}
                                          type="button"
                                          onClick={() => {
                                            onVibrate?.();
                                            setInspectSem(s.sem);
                                          }}
                                          className={`rounded-xl px-2 py-1.5 text-center transition cursor-pointer ${selected
                                            ? "btn-primary"
                                            : s.hasAnyData
                                              ? "glass-input text-theme"
                                              : "glass-input text-theme-muted opacity-55"
                                            }`}
                                        >
                                          <div className="flex items-center justify-center gap-1">
                                            <span className="text-[10px] font-mono font-bold">
                                              S{s.sem}
                                            </span>
                                            {isCur && (
                                              <span
                                                className={`w-1.5 h-1.5 rounded-full ${selected
                                                  ? "bg-current"
                                                  : "bg-emerald-500"
                                                  }`}
                                              />
                                            )}
                                          </div>
                                          <p className="text-[10px] font-mono tabular-nums opacity-85 mt-0.5">
                                            {s.sgpi !== null ? s.sgpi.toFixed(2) : "--"}
                                          </p>
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>

                                {/* Selected Sem Summary Strip */}
                                <div className="grid grid-cols-3 gap-1.5 text-center">
                                  <div className="glass-input rounded-xl py-2 px-1.5">
                                    <p className="text-[10px] font-mono text-theme-muted">
                                      S{inspectSem} SGPA
                                    </p>
                                    <p className="text-xs font-mono font-bold text-theme mt-0.5">
                                      {activeSemInfo.sgpi !== null
                                        ? activeSemInfo.sgpi.toFixed(2)
                                        : "--"}
                                    </p>
                                    <p className="text-[9px] font-mono text-theme-muted">
                                      {activeSemInfo.source === "marks"
                                        ? "from marks"
                                        : activeSemInfo.source === "quick"
                                          ? "quick entry"
                                          : "ungraded"}
                                    </p>
                                  </div>

                                  <div className="glass-input rounded-xl py-2 px-1.5">
                                    <p className="text-[10px] font-mono text-theme-muted">
                                      Graded
                                    </p>
                                    <p className="text-xs font-mono font-bold text-theme mt-0.5">
                                      {activeSemInfo.graded}/{activeSemInfo.subjectCount}
                                    </p>
                                    <p className="text-[9px] font-mono text-theme-muted">
                                      {activeSemInfo.internalsEntered} internals
                                    </p>
                                  </div>

                                  <div className="glass-input rounded-xl py-2 px-1.5">
                                    <p className="text-[10px] font-mono text-theme-muted">
                                      Attendance
                                    </p>
                                    <p
                                      className={`text-xs font-mono font-bold mt-0.5 ${activeSemInfo.att.attPct === null
                                        ? "text-theme"
                                        : activeSemInfo.att.attPct >= 75
                                          ? "text-emerald-500"
                                          : "text-rose-500"
                                        }`}
                                    >
                                      {activeSemInfo.att.attPct !== null
                                        ? `${activeSemInfo.att.attPct}%`
                                        : "--"}
                                    </p>
                                    <p className="text-[9px] font-mono text-theme-muted">
                                      {activeSemInfo.att.attended}/
                                      {activeSemInfo.att.conducted}
                                    </p>
                                  </div>
                                </div>

                                {/* Section Switcher: Marks · Attendance · Schedule */}
                                <div className="grid grid-cols-3 gap-1.5">
                                  {INSPECT_SECTIONS.map((sec) => {
                                    const Icon = sec.icon;
                                    const active = inspectSection === sec.id;
                                    return (
                                      <button
                                        key={sec.id}
                                        type="button"
                                        onClick={() => {
                                          onVibrate?.();
                                          setInspectSection(sec.id);
                                        }}
                                        className={`h-8 rounded-xl text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer transition ${active
                                          ? "btn-primary"
                                          : "glass-input text-theme-sub"
                                          }`}
                                      >
                                        <Icon size={11} />
                                        <span>{sec.label}</span>
                                      </button>
                                    );
                                  })}
                                </div>

                                {/* VIEW 1: MARKS BREAKDOWN */}
                                {inspectSection === "marks" && (
                                  <div className="space-y-1.5 max-h-60 overflow-y-auto pr-0.5">
                                    {activeSemInfo.subjects.length === 0 ? (
                                      <p className="text-xs text-theme-muted text-center py-3">
                                        {activeSemInfo.source === "quick"
                                          ? `Quick SGPA (${activeSemInfo.sgpi.toFixed(2)}) saved — no subject breakdown.`
                                          : `No data saved for Semester ${inspectSem}.`}
                                      </p>
                                    ) : (
                                      activeSemInfo.subjects.map((sub) => {
                                        const st = calcSubjectStats(sub);
                                        const assg = calcAssignmentStats(
                                          sub.assignments,
                                          sub.isaMax
                                        );
                                        const hasInt =
                                          (sub.isaDirect !== "" &&
                                            sub.isaDirect !== undefined) ||
                                          (sub.mse1 !== "" && sub.mse1 !== undefined) ||
                                          (sub.mse2 !== "" && sub.mse2 !== undefined);
                                        const intMax =
                                          (Number(sub.isaMax) || 0) +
                                          (Number(sub.mseMax) || 0);

                                        return (
                                          <div
                                            key={sub.code}
                                            className="glass-input rounded-xl px-3 py-2 flex items-center justify-between gap-2"
                                          >
                                            <div className="min-w-0">
                                              <p className="text-xs font-semibold text-theme truncate">
                                                {sub.name}
                                              </p>
                                              <p className="text-[10px] font-mono text-theme-muted truncate">
                                                {sub.mode}
                                                {hasInt
                                                  ? ` · Int ${st.internalTotal}/${intMax}`
                                                  : " · No internals"}
                                                {assg.doneCount > 0
                                                  ? ` · A ${assg.doneCount}/11`
                                                  : ""}
                                                {sub.ese !== "" && sub.ese !== undefined
                                                  ? ` · ESE ${sub.ese}/${sub.eseMax}`
                                                  : ""}
                                              </p>
                                            </div>
                                            <span
                                              className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full shrink-0 ${st.grade === "O"
                                                ? "bg-emerald-500/15 text-emerald-500"
                                                : st.grade === "A"
                                                  ? "bg-sky-500/15 text-sky-400"
                                                  : st.grade !== "-"
                                                    ? "bg-amber-500/15 text-amber-500"
                                                    : "text-theme-muted"
                                                }`}
                                            >
                                              {st.grade !== "-"
                                                ? `${st.grade} · ${st.pct}%`
                                                : "--"}
                                            </span>
                                          </div>
                                        );
                                      })
                                    )}
                                  </div>
                                )}

                                {/* VIEW 2: ATTENDANCE BREAKDOWN */}
                                {inspectSection === "attendance" && (
                                  <div className="space-y-2 max-h-60 overflow-y-auto pr-0.5">
                                    {(activeSemInfo.att.startDate ||
                                      activeSemInfo.att.holidaysCount > 0) && (
                                        <div className="flex items-center justify-between text-[10px] font-mono text-theme-muted px-1">
                                          <span>
                                            {activeSemInfo.att.startDate
                                              ? `Term start: ${formatShortDate(activeSemInfo.att.startDate)}`
                                              : "No start date set"}
                                          </span>
                                          <span>
                                            {activeSemInfo.att.holidaysCount} holidays
                                          </span>
                                        </div>
                                      )}

                                    {activeSemInfo.att.perSubject.length === 0 ? (
                                      <p className="text-xs text-theme-muted text-center py-3">
                                        No attendance logged for Semester {inspectSem}.
                                      </p>
                                    ) : (
                                      activeSemInfo.att.perSubject.map((item) => (
                                        <div
                                          key={item.code}
                                          className="glass-input rounded-xl px-3 py-2 flex items-center justify-between gap-2"
                                        >
                                          <div className="min-w-0">
                                            <p className="text-xs font-semibold text-theme truncate">
                                              {item.name}
                                            </p>
                                            <p className="text-[10px] font-mono text-theme-muted">
                                              {item.attended}/{item.conducted} attended
                                            </p>
                                          </div>
                                          <span
                                            className={`text-xs font-mono font-bold tabular-nums shrink-0 ${item.pct >= 75
                                              ? "text-emerald-500"
                                              : "text-rose-500"
                                              }`}
                                          >
                                            {item.pct}%
                                          </span>
                                        </div>
                                      ))
                                    )}
                                  </div>
                                )}

                                {/* VIEW 3: TIMETABLE & REMINDERS */}
                                {inspectSection === "schedule" && (() => {
                                  const tt = activeSemInfo.bucket?.timetable || {};
                                  const subNameMap = Object.fromEntries(
                                    activeSemInfo.subjects.map((s) => [s.code, s.name])
                                  );
                                  const daysWithSlots = WEEK_DAYS.filter(
                                    (d) => Array.isArray(tt[d]) && tt[d].length > 0
                                  );
                                  const reminders = Array.isArray(
                                    activeSemInfo.bucket?.deadlines
                                  )
                                    ? activeSemInfo.bucket.deadlines
                                    : [];

                                  return (
                                    <div className="space-y-2.5 max-h-60 overflow-y-auto pr-0.5">
                                      {daysWithSlots.length === 0 ? (
                                        <p className="text-xs text-theme-muted text-center py-2">
                                          No timetable set for Semester {inspectSem}.
                                        </p>
                                      ) : (
                                        <div className="space-y-1.5">
                                          <p className="text-[10px] font-mono uppercase tracking-wider text-theme-muted px-0.5">
                                            Timetable ({activeSemInfo.att.slotCount} slots)
                                          </p>
                                          {daysWithSlots.map((day) => (
                                            <div
                                              key={day}
                                              className="glass-input rounded-xl px-3 py-2 space-y-1"
                                            >
                                              <p className="text-[10px] font-mono font-bold text-indigo-400">
                                                {day}
                                              </p>
                                              {tt[day].map((slot) => (
                                                <div
                                                  key={slot.id}
                                                  className="flex items-center justify-between gap-2 text-[11px]"
                                                >
                                                  <span className="text-theme truncate">
                                                    {subNameMap[slot.courseCode] ||
                                                      slot.courseCode}
                                                  </span>
                                                  <span className="font-mono text-[10px] text-theme-muted shrink-0">
                                                    {formatTime12h(slot.time)}
                                                  </span>
                                                </div>
                                              ))}
                                            </div>
                                          ))}
                                        </div>
                                      )}

                                      {reminders.length > 0 && (
                                        <div className="space-y-1.5">
                                          <p className="text-[10px] font-mono uppercase tracking-wider text-theme-muted px-0.5">
                                            Reminders ({reminders.length})
                                          </p>
                                          {reminders.map((r, rIdx) => (
                                            <div
                                              key={r.id || rIdx}
                                              className="glass-input rounded-xl px-3 py-2 flex items-center justify-between gap-2 text-[11px]"
                                            >
                                              <span
                                                className={`truncate ${r.done
                                                  ? "line-through text-theme-muted"
                                                  : "text-theme font-medium"
                                                  }`}
                                              >
                                                {r.title}
                                              </span>
                                              <span className="font-mono text-[10px] text-theme-muted shrink-0">
                                                {formatShortDate(r.date)}
                                              </span>
                                            </div>
                                          ))}
                                        </div>
                                      )}
                                    </div>
                                  );
                                })()}

                                {/* Footer: Read-only guarantee + Spam cleanup */}
                                <div className="pt-2 border-t border-theme flex items-center justify-between gap-2">
                                  <span className="text-[10px] font-mono text-theme-muted">
                                    {isSelf
                                      ? "Your admin account"
                                      : "Protected · editing disabled"}
                                  </span>

                                  {!isSelf && (
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteUserDoc(u.id)}
                                      className={`px-3 h-8 rounded-full text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer transition ${confirmDeleteUid === u.id
                                        ? "bg-rose-500 text-white"
                                        : "bg-rose-500/12 border border-rose-500/25 text-rose-500"
                                        }`}
                                    >
                                      <Trash2 size={11} />
                                      <span>
                                        {confirmDeleteUid === u.id
                                          ? "Confirm Remove"
                                          : "Remove Spam"}
                                      </span>
                                    </button>
                                  )}
                                </div>
                              </div>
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
                    className={`px-3 h-8 rounded-full text-[11px] font-semibold cursor-pointer transition ${bugFilter === f.id ? "btn-primary" : "glass-card text-theme-sub"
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
                      className={`kinetic-list-item glass-card rounded-2xl p-4 space-y-2.5 ${bug.resolved ? "opacity-65" : ""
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
                            className={`px-3 h-8 rounded-full text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition ${bug.resolved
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
              {/* Real Push Notification Sender */}
              <div className="glass-card rounded-[24px] p-4 space-y-3.5">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-full glass-input flex items-center justify-center shrink-0 text-emerald-400">
                      <Bell size={15} />
                    </div>
                    <div className="min-w-0">
                      <h2 className="font-display text-sm font-semibold text-theme">
                        Push Notification
                      </h2>
                      <p className="text-[11px] text-theme-sub">
                        Sends directly to phone lock screens
                      </p>
                    </div>
                  </div>
                  <span className="text-[10px] font-mono px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/25 text-emerald-400 shrink-0">
                    {pushSubscribedUsers.length} active
                  </span>
                </div>

                <input
                  type="text"
                  value={pushTitle}
                  onChange={(e) => setPushTitle(e.target.value)}
                  placeholder="Notification title (e.g. Holiday Tomorrow!)"
                  className="w-full glass-input rounded-2xl px-3.5 h-11 text-xs text-theme placeholder:text-theme-muted outline-none"
                />

                <textarea
                  rows={2}
                  value={pushBody}
                  onChange={(e) => setPushBody(e.target.value)}
                  placeholder="Message body (e.g. Lectures cancelled tomorrow — check PEAK)"
                  className="w-full glass-input rounded-2xl px-3.5 py-2.5 text-xs text-theme placeholder:text-theme-muted outline-none resize-none"
                />

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={sendingPush}
                    onClick={() => handleSendPush(true)}
                    className="h-11 rounded-full glass-input text-xs font-semibold text-theme inline-flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.98] transition disabled:opacity-50"
                  >
                    <Bell size={13} />
                    <span>{sendingPush ? "Sending..." : "Test on Me"}</span>
                  </button>
                  <button
                    type="button"
                    disabled={sendingPush || pushSubscribedUsers.length === 0}
                    onClick={() => handleSendPush(false)}
                    className="h-11 rounded-full btn-primary text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.98] transition disabled:opacity-50"
                  >
                    <Send size={13} />
                    <span>
                      {sendingPush
                        ? "Sending..."
                        : `Send All (${pushSubscribedUsers.length})`}
                    </span>
                  </button>
                </div>
              </div>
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
                    className={`peak-switch cursor-pointer ${noticeActive ? "is-on" : ""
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
                        className={`h-9 rounded-xl text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition ${noticeTone === t.id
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