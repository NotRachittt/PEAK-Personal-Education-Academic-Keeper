import { useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronRight,
  ChevronDown,
  Flame,
  Lock,
  Check,
  X,
  Ban,
  Clock,
  CheckCheck,
  CalendarOff,
  CheckCircle2,
  AlertTriangle,
  Target,
  ShieldCheck,
} from "lucide-react";
import { calcSubjectStats } from "../data/vitTemplates";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri"];
const ALL_WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function toISO(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, "0");
  const d = String(dateObj.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function parseISO(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function getTodayISO() {
  return toISO(new Date());
}

function addDaysISO(iso, delta) {
  const d = parseISO(iso);
  d.setDate(d.getDate() + delta);
  return toISO(d);
}

function getDayKey(isoDate) {
  return ALL_WEEKDAYS[parseISO(isoDate).getDay()];
}

function isWeekendKey(dk) {
  return dk === "Sat" || dk === "Sun";
}

function formatShortDate(iso) {
  if (!iso) return "";
  return parseISO(iso).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
  });
}

function formatTime12h(time24) {
  if (!time24 || !time24.includes(":")) return time24 || "";
  const [hStr, mStr] = time24.split(":");
  const h = Number(hStr);
  const m = mStr.padStart(2, "0");
  const period = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${m} ${period}`;
}

function formatPointer(val) {
  const n = Number(val);
  if (isNaN(n) || n <= 0) return "0.0";
  return Math.abs(n * 10 - Math.round(n * 10)) < 1e-6 ? n.toFixed(1) : n.toFixed(2);
}

function summarizeDayLog(dLog, activeSlotIds) {
  if (!dLog) return { present: 0, absent: 0, cancelled: 0, holiday: false };
  if (dLog.__holiday) return { present: 0, absent: 0, cancelled: 0, holiday: true };
  let present = 0;
  let absent = 0;
  let cancelled = 0;
  Object.entries(dLog).forEach(([k, v]) => {
    if (k === "__holiday" || !v?.status) return;
    if (activeSlotIds && !activeSlotIds.has(k)) return;
    if (v.status === "present") present += 1;
    else if (v.status === "absent") absent += 1;
    else if (v.status === "cancelled") cancelled += 1;
  });
  return { present, absent, cancelled, holiday: false };
}

export default function HomeTab({
  profile,
  viewingSem,
  subjects,
  sgpiStr,
  cgpaStats,
  timetable,
  attendanceLogs,
  attendanceMeta,
  showHomeTargets,
  onNavigateTab,
  onOpenSubject,
  onSaveSemPatch,
  onVibrate,
}) {
  const todayISO = getTodayISO();
  const todayKey = getDayKey(todayISO);
  const isTodayWeekend = isWeekendKey(todayKey);

  const safeTimetable = timetable || {};
  const logs = attendanceLogs || {};
  const meta = attendanceMeta || {};
  const startDate = meta.startDate || "";
  const lecturesEnded = Boolean(meta.lecturesEnded);

  const [pulsingKey, setPulsingKey] = useState("");
  const [showMarkedToday, setShowMarkedToday] = useState(false);
  const pulseTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (pulseTimerRef.current) clearTimeout(pulseTimerRef.current);
    };
  }, []);

  const triggerPulse = (key) => {
    onVibrate?.();
    setPulsingKey(key);
    if (pulseTimerRef.current) clearTimeout(pulseTimerRef.current);
    pulseTimerRef.current = setTimeout(() => setPulsingKey(""), 480);
  };

  const courseMap = useMemo(
    () => Object.fromEntries(subjects.map((s) => [s.code, s])),
    [subjects]
  );

  const activeSlotIds = useMemo(() => {
    const ids = new Set();
    DAYS.forEach((d) => {
      (safeTimetable[d] || []).forEach((s) => ids.add(s.id));
    });
    return ids;
  }, [safeTimetable]);

  // Attendance stats + Smart Radar attendance alerts
  const {
    loggedCount,
    safeCount,
    riskCount,
    overallPct,
    attendanceAlerts,
  } = useMemo(() => {
    const stats = {};
    subjects.forEach((s) => {
      stats[s.code] = { ...s, attended: 0, conducted: 0 };
    });

    let att = 0;
    let cond = 0;

    Object.entries(logs).forEach(([dateKey, dLog]) => {
      if (!dLog || dLog.__holiday) return;
      if (startDate && dateKey < startDate) return;

      Object.entries(dLog).forEach(([key, entry]) => {
        if (key === "__holiday" || !entry?.status) return;
        if (!activeSlotIds.has(key)) return;
        if (entry.status === "present" || entry.status === "absent") {
          cond += 1;
          if (entry.status === "present") att += 1;
          if (!stats[entry.courseCode]) {
            stats[entry.courseCode] = {
              code: entry.courseCode,
              name: "Subject",
              mode: "Theory",
              attended: 0,
              conducted: 0,
            };
          }
          stats[entry.courseCode].conducted += 1;
          if (entry.status === "present") stats[entry.courseCode].attended += 1;
        }
      });
    });

    const list = Object.values(stats).filter((s) => s.conducted > 0);
    const below75 = [];
    const onBorder = [];

    list.forEach((s) => {
      const pct = (s.attended / s.conducted) * 100;
      if (pct < 75) {
        const need = Math.ceil(3 * s.conducted - 4 * s.attended);
        below75.push({
          ...s,
          pct: Math.round(pct),
          level: "danger",
          badge: `Need ${need}`,
          hint: `Attend next ${need} for 75%`,
        });
      } else {
        const canSkip = Math.floor(s.attended / 0.75 - s.conducted);
        if (canSkip === 0) {
          onBorder.push({
            ...s,
            pct: Math.round(pct),
            level: "warn",
            badge: "On 75%",
            hint: "On border · Don't miss next",
          });
        }
      }
    });

    below75.sort((a, b) => a.pct - b.pct);
    onBorder.sort((a, b) => a.pct - b.pct);

    const safe = list.length - below75.length;
    const alerts = lecturesEnded
      ? []
      : [...below75.slice(0, 3), ...onBorder.slice(0, below75.length > 0 ? 1 : 2)];

    return {
      loggedCount: list.length,
      safeCount: safe,
      riskCount: below75.length,
      overallPct: cond > 0 ? Math.round((att / cond) * 100) : null,
      attendanceAlerts: alerts,
    };
  }, [subjects, logs, startDate, activeSlotIds, lecturesEnded]);

  // Smart Radar: Marks progress + ESE 9-Pointer Targets
  const { gradedCount, eseTargets } = useMemo(() => {
    let graded = 0;
    const targets = [];

    subjects.forEach((sub) => {
      const st = calcSubjectStats(sub);
      if (st.grade !== "-") {
        graded += 1;
        return;
      }
      const hasInt =
        sub.isaDirect !== "" || sub.mse1 !== "" || sub.mse2 !== "";
      if (showHomeTargets && hasInt && sub.eseMax > 0) {
        targets.push({
          sub,
          st,
          intMax: sub.isaMax + sub.mseMax,
          sortScore: st.needForA === null ? 999 : st.needForA / sub.eseMax,
        });
      }
    });

    targets.sort((a, b) => b.sortScore - a.sortScore);
    return { gradedCount: graded, eseTargets: targets.slice(0, 3) };
  }, [subjects, showHomeTargets]);

  const streakDays = useMemo(() => {
    const validDates = Object.keys(logs)
      .filter((d) => (!startDate || d >= startDate) && d <= todayISO)
      .sort();
    if (validDates.length === 0) return 0;

    let count = 0;
    let cursor = todayISO;
    const minStop = startDate || validDates[0];

    for (let i = 0; i < 180 && cursor >= minStop; i += 1) {
      const dk = getDayKey(cursor);
      const summary = summarizeDayLog(logs[cursor], activeSlotIds);

      if (isWeekendKey(dk) || summary.holiday) {
        cursor = addDaysISO(cursor, -1);
        continue;
      }
      if (summary.present >= 1) {
        count += 1;
        cursor = addDaysISO(cursor, -1);
        continue;
      }
      if (summary.absent > 0) break;
      if (summary.cancelled > 0) {
        cursor = addDaysISO(cursor, -1);
        continue;
      }
      const hasClasses = (safeTimetable[dk] || []).length > 0;
      if (cursor === todayISO || !hasClasses) {
        cursor = addDaysISO(cursor, -1);
        continue;
      }
      break;
    }

    return count;
  }, [logs, safeTimetable, startDate, todayISO, activeSlotIds]);

  // Today's Classes Data & Handlers
  const todaysSlots = isTodayWeekend ? [] : safeTimetable[todayKey] || [];
  const todayLog = logs[todayISO] || {};
  const isTodayHoliday = Boolean(todayLog.__holiday);

  const pendingSlots = todaysSlots.filter((slot) => !todayLog[slot.id]?.status);
  const markedSlots = todaysSlots
    .filter((slot) => Boolean(todayLog[slot.id]?.status))
    .sort((a, b) => a.time.localeCompare(b.time));

  const todaySummary = summarizeDayLog(todayLog, activeSlotIds);
  const allCaughtUp =
    !lecturesEnded &&
    !isTodayWeekend &&
    !isTodayHoliday &&
    todaysSlots.length > 0 &&
    pendingSlots.length === 0;

  const markSlot = async (slot, status) => {
    if (lecturesEnded) return;
    triggerPulse(`${slot.id}_${status}`);
    const prev = todayLog[slot.id]?.status;
    const nextDayLog = { ...todayLog };
    if (prev === status) delete nextDayLog[slot.id];
    else nextDayLog[slot.id] = { status, courseCode: slot.courseCode };
    await onSaveSemPatch({ attendanceLogs: { ...logs, [todayISO]: nextDayLog } });
  };

  const markAllAttended = async () => {
    if (lecturesEnded || pendingSlots.length === 0) return;
    triggerPulse("all_present");
    const nextDayLog = { ...todayLog, __holiday: false };
    pendingSlots.forEach((slot) => {
      nextDayLog[slot.id] = { status: "present", courseCode: slot.courseCode };
    });
    await onSaveSemPatch({ attendanceLogs: { ...logs, [todayISO]: nextDayLog } });
  };

  const clearTodayHoliday = async () => {
    if (lecturesEnded) return;
    triggerPulse("holiday_undo");
    await onSaveSemPatch({
      attendanceLogs: { ...logs, [todayISO]: { ...todayLog, __holiday: false } },
    });
  };

  const hasAttendRisk = !lecturesEnded && riskCount > 0;
  const hasRadarItems = attendanceAlerts.length > 0 || eseTargets.length > 0;

  const renderTodaySlotCard = (slot, isMarked) => {
    const status = todayLog[slot.id]?.status;
    const metaSub = courseMap[slot.courseCode];

    const cardTint =
      status === "present"
        ? {
            background: "rgba(16, 185, 129, 0.1)",
            borderColor: "rgba(16, 185, 129, 0.28)",
          }
        : status === "absent"
        ? {
            background: "rgba(244, 63, 94, 0.1)",
            borderColor: "rgba(244, 63, 94, 0.28)",
          }
        : undefined;

    return (
      <div
        key={slot.id}
        style={cardTint}
        className={`glass-card rounded-2xl px-4 py-3.5 flex items-center justify-between gap-3 transition-all duration-300 ${
          status === "cancelled" ? "opacity-75" : ""
        }`}
      >
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-theme truncate">
            {metaSub?.name || "Subject"}
          </p>
          <div className="flex items-center flex-wrap gap-1.5 mt-0.5">
            <span className="text-[11px] font-mono text-theme-sub inline-flex items-center gap-1">
              <Clock size={11} /> {formatTime12h(slot.time)} ·{" "}
              {metaSub?.mode || "Lecture"}
            </span>
            {isMarked && (
              <span
                className={`text-[9px] font-mono uppercase px-1.5 py-0.5 rounded-full ${
                  status === "present"
                    ? "bg-emerald-500/20 text-emerald-500"
                    : status === "absent"
                    ? "bg-rose-500/20 text-rose-500"
                    : "glass-input text-theme-muted"
                }`}
              >
                {status === "present"
                  ? "Attended"
                  : status === "absent"
                  ? "Bunked"
                  : "Cancelled"}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => markSlot(slot, "present")}
            className={`pulse-confirm w-10 h-10 rounded-full flex items-center justify-center cursor-pointer active:scale-90 transition-all duration-200 ${
              pulsingKey === `${slot.id}_present` ? "is-pulsing" : ""
            } ${
              status === "present"
                ? "bg-emerald-500 text-white shadow-[0_4px_14px_rgba(16,185,129,0.35)]"
                : "glass-input text-theme-sub hover:text-emerald-500"
            }`}
            title="Attended"
          >
            <Check size={15} />
          </button>
          <button
            type="button"
            onClick={() => markSlot(slot, "absent")}
            className={`pulse-confirm w-10 h-10 rounded-full flex items-center justify-center cursor-pointer active:scale-90 transition-all duration-200 ${
              pulsingKey === `${slot.id}_absent` ? "is-pulsing" : ""
            } ${
              status === "absent"
                ? "bg-rose-500 text-white shadow-[0_4px_14px_rgba(244,63,94,0.35)]"
                : "glass-input text-theme-sub hover:text-rose-500"
            }`}
            title="Bunked"
          >
            <X size={15} />
          </button>
          <button
            type="button"
            onClick={() => markSlot(slot, "cancelled")}
            className={`pulse-confirm w-10 h-10 rounded-full flex items-center justify-center cursor-pointer active:scale-90 transition-all duration-200 ${
              pulsingKey === `${slot.id}_cancelled` ? "is-pulsing" : ""
            } ${
              status === "cancelled"
                ? "bg-zinc-500 text-white"
                : "glass-input text-theme-muted"
            }`}
            title="Cancelled"
          >
            <Ban size={13} />
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* BLOCK 1: 3-in-1 Academic Pulse Card */}
      <div className="soothe-enter glass-card rounded-[26px] p-5 space-y-3.5">
        <div className="grid grid-cols-3 divide-x divide-[var(--divider)]">
          {/* Sem SGPA */}
          <button
            type="button"
            onClick={() => onNavigateTab("stats")}
            className="text-left pr-2.5 cursor-pointer active:opacity-75 transition"
          >
            <p className="text-[10px] font-mono text-theme-sub truncate">
              Sem {viewingSem} SGPA
            </p>
            <div className="reveal-mask mt-1">
              <div
                key={`home-sgpa-${viewingSem}-${sgpiStr ?? "none"}`}
                className="reveal-mask-inner items-baseline gap-0.5"
              >
                <span className="font-display text-[28px] leading-none font-bold tabular-nums tracking-tight text-theme">
                  {sgpiStr ? sgpiStr.split(".")[0] : "--"}
                </span>
                {sgpiStr && (
                  <span className="font-display text-sm font-bold text-theme-sub">
                    .{sgpiStr.split(".")[1]}
                  </span>
                )}
              </div>
            </div>
          </button>

          {/* Overall CGPA */}
          <button
            type="button"
            onClick={() => onNavigateTab("stats")}
            className="text-left px-3 cursor-pointer active:opacity-75 transition"
          >
            <p className="text-[10px] font-mono text-theme-sub truncate">
              Overall CGPA
            </p>
            <div className="reveal-mask mt-1">
              <div
                key={`home-cgpa-${cgpaStats.cgpaStr ?? "none"}`}
                className="reveal-mask-inner items-baseline gap-0.5"
              >
                <span className="font-display text-[28px] leading-none font-bold tabular-nums tracking-tight text-theme">
                  {cgpaStats.cgpaStr ? cgpaStats.cgpaStr.split(".")[0] : "--"}
                </span>
                {cgpaStats.cgpaStr && (
                  <span className="font-display text-sm font-bold text-theme-sub">
                    .{cgpaStats.cgpaStr.split(".")[1]}
                  </span>
                )}
              </div>
            </div>
          </button>

          {/* Attendance */}
          <button
            type="button"
            onClick={() => onNavigateTab("attendance")}
            className="text-left pl-3 cursor-pointer active:opacity-75 transition"
          >
            <p className="text-[10px] font-mono text-theme-sub truncate">
              Attendance
            </p>
            <div className="reveal-mask mt-1">
              <div
                key={`home-att-${viewingSem}-${overallPct ?? "none"}`}
                className="reveal-mask-inner items-baseline gap-0.5"
              >
                <span
                  className={`font-display text-[28px] leading-none font-bold tabular-nums tracking-tight ${
                    hasAttendRisk ? "text-rose-500" : "text-theme"
                  }`}
                >
                  {overallPct === null ? "--" : overallPct}
                </span>
                {overallPct !== null && (
                  <span
                    className={`font-display text-sm font-bold ${
                      hasAttendRisk ? "text-rose-500/80" : "text-theme-sub"
                    }`}
                  >
                    %
                  </span>
                )}
              </div>
            </div>
          </button>
        </div>

        {/* Pulse Footer: Attendance Health + Streak + Goal */}
        <div className="pt-2.5 border-t border-theme flex items-center justify-between gap-2 text-xs">
          <button
            type="button"
            onClick={() => onNavigateTab("attendance")}
            className="flex items-center gap-2 min-w-0 cursor-pointer active:opacity-75 transition"
          >
            {lecturesEnded ? (
              <span className="inline-flex items-center gap-1 font-mono text-[11px] text-emerald-500 font-medium truncate">
                <Lock size={11} className="shrink-0" />
                ESE Locked
              </span>
            ) : loggedCount === 0 ? (
              <span className="text-[11px] text-theme-sub truncate">
                Tap to log attendance
              </span>
            ) : (
              <span
                className={`text-[11px] font-medium truncate ${
                  hasAttendRisk ? "text-rose-500" : "text-emerald-500"
                }`}
              >
                {hasAttendRisk
                  ? `${riskCount} sub below 75%`
                  : `${safeCount}/${loggedCount} subs safe`}
              </span>
            )}

            {streakDays > 0 && (
              <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-500 text-[10px] font-mono font-semibold shrink-0">
                <Flame size={10} className="fill-current" />
                {streakDays}d
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab("stats")}
            className="font-mono text-[11px] text-emerald-500 inline-flex items-center gap-0.5 shrink-0 cursor-pointer active:opacity-75 transition"
          >
            Goal {formatPointer(profile.targetPointer)}
            <ChevronRight size={13} className="text-theme-muted" />
          </button>
        </div>
      </div>

      {/* BLOCK 2: Today's Classes Widget */}
      <div className="soothe-enter space-y-2.5">
        <div className="flex items-center justify-between px-1 gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <h2 className="font-display text-base font-semibold text-theme">
              Today's Classes
            </h2>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded-full glass-input text-theme-sub shrink-0">
              {todayKey} · {formatShortDate(todayISO)}
            </span>
          </div>

          {!lecturesEnded &&
          !isTodayWeekend &&
          !isTodayHoliday &&
          pendingSlots.length > 0 ? (
            <button
              type="button"
              onClick={markAllAttended}
              className={`pulse-confirm inline-flex items-center gap-1 px-2.5 h-7 rounded-full bg-emerald-500/15 border border-emerald-500/25 text-emerald-500 text-[11px] font-semibold cursor-pointer active:scale-95 transition shrink-0 ${
                pulsingKey === "all_present" ? "is-pulsing" : ""
              }`}
            >
              <CheckCheck size={12} />
              <span>All Attended</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onNavigateTab("attendance")}
              className="text-xs text-theme-sub hover:text-theme inline-flex items-center gap-0.5 cursor-pointer transition shrink-0"
            >
              Full log <ChevronRight size={14} />
            </button>
          )}
        </div>

        {lecturesEnded ? (
          <div className="glass-card rounded-2xl px-4 py-3.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-full bg-emerald-500/15 border border-emerald-500/25 text-emerald-500 flex items-center justify-center shrink-0">
                <Lock size={15} />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-theme">
                  Sem {viewingSem} lectures ended
                </p>
                <p className="text-[11px] text-theme-sub truncate">
                  Final attendance locked — focus on ESEs
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab("attendance")}
              className="text-[11px] font-mono text-theme-sub shrink-0 cursor-pointer"
            >
              View
            </button>
          </div>
        ) : isTodayWeekend ? (
          <div className="glass-card rounded-2xl px-4 py-3.5 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-theme">
                Weekend Off ({todayKey})
              </p>
              <p className="text-[11px] text-theme-sub mt-0.5">
                No lectures today — your streak stays safe.
              </p>
            </div>
            <span className="text-[10px] font-mono px-2.5 py-1 rounded-full glass-input text-theme-sub shrink-0">
              OFF
            </span>
          </div>
        ) : isTodayHoliday ? (
          <div className="glass-card rounded-2xl px-4 py-3.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-full bg-amber-500/15 border border-amber-500/25 text-amber-500 flex items-center justify-center shrink-0">
                <CalendarOff size={15} />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-theme">
                  Holiday marked for today
                </p>
                <p className="text-[11px] text-theme-sub truncate">
                  No lectures counted · Streak safe
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={clearTodayHoliday}
              className="px-2.5 h-8 rounded-full glass-input text-[11px] font-semibold text-theme-sub hover:text-theme cursor-pointer shrink-0"
            >
              Undo
            </button>
          </div>
        ) : todaysSlots.length === 0 ? (
          <div className="glass-card rounded-2xl px-4 py-4 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-theme">
                No classes set for {todayKey}
              </p>
              <p className="text-[11px] text-theme-sub mt-0.5">
                Add your {todayKey} timetable once for 1-tap check-ins.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab("attendance")}
              className="px-3.5 h-9 rounded-full btn-primary text-[11px] font-semibold cursor-pointer shrink-0 active:scale-95 transition"
            >
              Setup
            </button>
          </div>
        ) : allCaughtUp ? (
          <div className="space-y-2">
            <div
              style={{
                background: "rgba(16, 185, 129, 0.08)",
                borderColor: "rgba(16, 185, 129, 0.24)",
              }}
              className="glass-card rounded-2xl px-4 py-3.5 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-full bg-emerald-500/15 text-emerald-500 flex items-center justify-center shrink-0">
                  <CheckCircle2 size={17} />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-theme">
                    All caught up for today
                  </p>
                  <p className="text-[11px] font-mono text-theme-sub mt-0.5 truncate">
                    {todaySummary.present} attended
                    {todaySummary.absent > 0 ? ` · ${todaySummary.absent} bunked` : ""}
                    {todaySummary.cancelled > 0
                      ? ` · ${todaySummary.cancelled} cancelled`
                      : ""}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  onVibrate?.();
                  setShowMarkedToday((s) => !s);
                }}
                className="px-3 h-8 rounded-full glass-input text-[11px] font-semibold text-theme-sub inline-flex items-center gap-1 cursor-pointer shrink-0"
              >
                <span>{showMarkedToday ? "Hide" : "Edit"}</span>
                <ChevronDown
                  size={12}
                  className={`transition-transform duration-200 ${
                    showMarkedToday ? "rotate-180" : ""
                  }`}
                />
              </button>
            </div>

            {showMarkedToday && (
              <div className="space-y-2">
                {markedSlots.map((slot) => renderTodaySlotCard(slot, true))}
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-2">
            {pendingSlots.map((slot) => renderTodaySlotCard(slot, false))}

            {markedSlots.length > 0 && (
              <div className="space-y-2 pt-0.5">
                <button
                  type="button"
                  onClick={() => {
                    onVibrate?.();
                    setShowMarkedToday((s) => !s);
                  }}
                  className="w-full glass-input rounded-2xl px-3.5 py-2.5 flex items-center justify-between text-[11px] font-mono text-theme-sub cursor-pointer"
                >
                  <span>
                    Marked ({markedSlots.length}/{todaysSlots.length})
                  </span>
                  <ChevronDown
                    size={13}
                    className={`transition-transform duration-200 ${
                      showMarkedToday ? "rotate-180" : ""
                    }`}
                  />
                </button>

                {showMarkedToday && (
                  <div className="space-y-2">
                    {markedSlots.map((slot) => renderTodaySlotCard(slot, true))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* BLOCK 3: Smart Radar (Urgency-Only — Replaces Full Subjects List) */}
      <div className="soothe-enter space-y-2.5">
        <div className="flex items-center justify-between px-1 gap-2">
          <h2 className="font-display text-base font-semibold text-theme">
            Smart Radar
          </h2>
          <button
            type="button"
            onClick={() => onNavigateTab("marks")}
            className="text-xs text-theme-sub hover:text-theme inline-flex items-center gap-0.5 cursor-pointer transition"
          >
            All marks ({gradedCount}/{subjects.length}) <ChevronRight size={14} />
          </button>
        </div>

        {hasRadarItems ? (
          <div className="space-y-2">
            {/* Priority 1: Attendance Risk / Borderline Subjects */}
            {attendanceAlerts.map((item) => {
              const isDanger = item.level === "danger";
              return (
                <button
                  key={`att-${item.code}`}
                  type="button"
                  onClick={() => onNavigateTab("attendance")}
                  style={
                    isDanger
                      ? {
                          background: "rgba(244, 63, 94, 0.08)",
                          borderColor: "rgba(244, 63, 94, 0.25)",
                        }
                      : {
                          background: "rgba(245, 158, 11, 0.08)",
                          borderColor: "rgba(245, 158, 11, 0.24)",
                        }
                  }
                  className="w-full text-left glass-card glass-card-interactive active:scale-[0.985] rounded-2xl px-4 py-3.5 flex items-center justify-between gap-3 cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                        isDanger
                          ? "bg-rose-500/15 text-rose-500"
                          : "bg-amber-500/15 text-amber-500"
                      }`}
                    >
                      <AlertTriangle size={15} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-theme truncate">
                        {item.name}
                      </p>
                      <p
                        className={`text-[11px] mt-0.5 truncate ${
                          isDanger ? "text-rose-500" : "text-amber-500"
                        }`}
                      >
                        {item.pct}% · {item.hint}
                      </p>
                    </div>
                  </div>

                  <span
                    className={`text-[11px] font-mono font-semibold px-2.5 py-1 rounded-full shrink-0 ${
                      isDanger
                        ? "bg-rose-500/15 text-rose-500"
                        : "bg-amber-500/15 text-amber-500"
                    }`}
                  >
                    {item.badge}
                  </span>
                </button>
              );
            })}

            {/* Priority 2: ESE 9-Pointer Targets (When Internals Entered) */}
            {eseTargets.map(({ sub, st, intMax }) => (
              <button
                key={`ese-${sub.code}`}
                type="button"
                onClick={() => onOpenSubject(sub.code)}
                className="w-full text-left glass-card glass-card-interactive active:scale-[0.985] rounded-2xl px-4 py-3.5 flex items-center justify-between gap-3 cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-full bg-sky-500/15 text-sky-500 flex items-center justify-center shrink-0">
                    <Target size={15} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-theme truncate">
                      {sub.name}
                    </p>
                    <p className="text-[11px] font-mono text-theme-sub mt-0.5 truncate">
                      Int {st.internalTotal}/{intMax} ·{" "}
                      {st.needForA !== null ? "9-Pt ESE Target" : "Tap to update"}
                    </p>
                  </div>
                </div>

                <span className="text-[11px] font-mono font-semibold px-2.5 py-1 rounded-full bg-sky-500/15 text-sky-500 shrink-0">
                  {st.needForA !== null
                    ? `${st.needForA}/${sub.eseMax}`
                    : "Edit"}
                </span>
              </button>
            ))}
          </div>
        ) : loggedCount > 0 ? (
          <div
            style={{
              background: "rgba(16, 185, 129, 0.08)",
              borderColor: "rgba(16, 185, 129, 0.22)",
            }}
            className="glass-card rounded-2xl px-4 py-3.5 flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-full bg-emerald-500/15 text-emerald-500 flex items-center justify-center shrink-0">
                <ShieldCheck size={16} />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-theme">
                  All {loggedCount} subjects safe (≥75%)
                </p>
                <p className="text-[11px] text-theme-sub mt-0.5 truncate">
                  {gradedCount === 0
                    ? "Enter internal marks to unlock ESE targets"
                    : `${gradedCount}/${subjects.length} subjects graded in Sem ${viewingSem}`}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onNavigateTab("marks")}
              className="px-3 h-8 rounded-full glass-input text-[11px] font-semibold text-theme cursor-pointer shrink-0 active:scale-95 transition"
            >
              Marks
            </button>
          </div>
        ) : (
          <div className="glass-card rounded-2xl px-4 py-4 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-theme">
                All clear on your radar
              </p>
              <p className="text-[11px] text-theme-sub mt-0.5">
                Low-attendance warnings & ESE targets show up here automatically.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab("marks")}
              className="px-3.5 h-9 rounded-full glass-input text-[11px] font-semibold text-theme cursor-pointer shrink-0 active:scale-95 transition"
            >
              Marks
            </button>
          </div>
        )}
      </div>
    </div>
  );
}