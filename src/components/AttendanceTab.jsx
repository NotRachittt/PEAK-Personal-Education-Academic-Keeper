import { useEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import {
  Plus,
  Trash2,
  Check,
  X,
  Ban,
  CalendarOff,
  Clock,
  Flame,
  Calendar,
  Lock,
  Unlock,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  SlidersHorizontal,
} from "lucide-react";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const QUICK_TIMES = ["09:00", "11:00", "13:30", "15:30"];
const SUB_TABS = [
  { id: "today", label: "Check-In" },
  { id: "stats", label: "Subjects" },
  { id: "timetable", label: "Timetable" },
];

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
  const idx = parseISO(isoDate).getDay();
  return idx === 0 ? "Sun" : DAYS[idx - 1];
}

function getDefaultEditDay() {
  const k = getDayKey(getTodayISO());
  return k === "Sun" ? "Mon" : k;
}

function getWeekDates(anchorISO) {
  const d = parseISO(anchorISO);
  const dow = d.getDay();
  const diffToMon = dow === 0 ? -6 : 1 - dow;
  const mon = new Date(d.getFullYear(), d.getMonth(), d.getDate() + diffToMon);
  return DAYS.map((day, i) => {
    const cur = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + i);
    return { day, iso: toISO(cur), dateNum: cur.getDate() };
  });
}

function formatShortDate(iso) {
  if (!iso) return "";
  return parseISO(iso).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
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

function summarizeDayLog(dLog) {
  if (!dLog) return { present: 0, absent: 0, cancelled: 0, holiday: false };
  if (dLog.__holiday) return { present: 0, absent: 0, cancelled: 0, holiday: true };
  let present = 0;
  let absent = 0;
  let cancelled = 0;
  Object.entries(dLog).forEach(([k, v]) => {
    if (k === "__holiday" || !v?.status) return;
    if (v.status === "present") present += 1;
    else if (v.status === "absent") absent += 1;
    else if (v.status === "cancelled") cancelled += 1;
  });
  return { present, absent, cancelled, holiday: false };
}

export default function AttendanceTab({
  subjects,
  timetable,
  attendanceLogs,
  attendanceMeta,
  viewingSem,
  onSaveSemPatch,
  onVibrate,
}) {
  const todayISO = getTodayISO();
  const [subTab, setSubTab] = useState("today");
  const [selectedDate, setSelectedDate] = useState(todayISO);
  const [editDay, setEditDay] = useState(getDefaultEditDay);
  const [termOpen, setTermOpen] = useState(false);
  const [newCourse, setNewCourse] = useState(subjects[0]?.code || "");
  const [newTime, setNewTime] = useState("09:00");
  const [pulsingKey, setPulsingKey] = useState("");
  const panelRef = useRef(null);
  const dateInputRef = useRef(null);
  const pulseTimerRef = useRef(null);

  const safeTimetable = timetable || {};
  const logs = attendanceLogs || {};
  const meta = attendanceMeta || {};
  const startDate = meta.startDate || "";
  const lecturesEnded = Boolean(meta.lecturesEnded);

  useEffect(() => {
    setNewCourse((prev) =>
      subjects.some((s) => s.code === prev) ? prev : subjects[0]?.code || ""
    );
  }, [subjects, viewingSem]);

  useEffect(() => {
    if (subTab === "timetable") {
      setEditDay(getDefaultEditDay());
    }
  }, [subTab]);

  useEffect(() => {
    if (!panelRef.current) return;
    gsap.fromTo(
      panelRef.current,
      { opacity: 0, y: 10 },
      { opacity: 1, y: 0, duration: 0.34, ease: "power3.out", clearProps: "transform" }
    );
  }, [subTab]);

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

  const updateMeta = async (patch) => {
    onVibrate?.();
    await onSaveSemPatch({ attendanceMeta: { ...meta, ...patch } });
  };

  const addSlot = async (e) => {
    e.preventDefault();
    if (!newCourse) return;
    triggerPulse("add_slot");
    const daySlots = safeTimetable[editDay] || [];
    const slot = { id: `${editDay}_${Date.now()}`, courseCode: newCourse, time: newTime };
    const updatedDay = [...daySlots, slot].sort((a, b) => a.time.localeCompare(b.time));
    await onSaveSemPatch({ timetable: { ...safeTimetable, [editDay]: updatedDay } });
  };

  const removeSlot = async (day, slotId) => {
    onVibrate?.();
    const updatedDay = (safeTimetable[day] || []).filter((s) => s.id !== slotId);
    await onSaveSemPatch({ timetable: { ...safeTimetable, [day]: updatedDay } });
  };

  const dayKey = getDayKey(selectedDate);
  const todaysSlots = safeTimetable[dayKey] || [];
  const dayLog = logs[selectedDate] || {};
  const isHoliday = Boolean(dayLog.__holiday);
  const isBeforeStart = Boolean(startDate && selectedDate < startDate);

  const pendingSlots = todaysSlots.filter((slot) => !dayLog[slot.id]?.status);
  const markedSlots = todaysSlots
    .filter((slot) => Boolean(dayLog[slot.id]?.status))
    .sort((a, b) => a.time.localeCompare(b.time));

  const markSlot = async (slot, status) => {
    if (lecturesEnded) return;
    triggerPulse(`${slot.id}_${status}`);
    const prev = dayLog[slot.id]?.status;
    const nextDayLog = { ...dayLog };
    if (prev === status) delete nextDayLog[slot.id];
    else nextDayLog[slot.id] = { status, courseCode: slot.courseCode };
    await onSaveSemPatch({ attendanceLogs: { ...logs, [selectedDate]: nextDayLog } });
  };

  const markAllAttended = async () => {
    if (lecturesEnded || pendingSlots.length === 0) return;
    triggerPulse("all_present");
    const nextDayLog = { ...dayLog, __holiday: false };
    pendingSlots.forEach((slot) => {
      nextDayLog[slot.id] = { status: "present", courseCode: slot.courseCode };
    });
    await onSaveSemPatch({ attendanceLogs: { ...logs, [selectedDate]: nextDayLog } });
  };

  const toggleHoliday = async () => {
    if (lecturesEnded) return;
    triggerPulse("holiday_toggle");
    await onSaveSemPatch({
      attendanceLogs: { ...logs, [selectedDate]: { ...dayLog, __holiday: !isHoliday } },
    });
  };

  // Overall + Subject Stats (respecting Sem Start Date)
  const { subjectStats, totalAttended, totalConducted } = useMemo(() => {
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

    return { subjectStats: stats, totalAttended: att, totalConducted: cond };
  }, [subjects, logs, startDate]);

  // Smart Streak: Min 1 lecture attended per class day (Sundays, Holidays & Cancelled skipped)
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
      const summary = summarizeDayLog(logs[cursor]);

      if (dk === "Sun" || summary.holiday) {
        cursor = addDaysISO(cursor, -1);
        continue;
      }

      if (summary.present >= 1) {
        count += 1;
        cursor = addDaysISO(cursor, -1);
        continue;
      }

      if (summary.absent > 0) {
        break;
      }

      if (summary.cancelled > 0) {
        cursor = addDaysISO(cursor, -1);
        continue;
      }

      // Unlogged day: ignore today (user may not have checked in yet), ignore days with no timetable classes
      const hasClasses = (safeTimetable[dk] || []).length > 0;
      if (cursor === todayISO || !hasClasses) {
        cursor = addDaysISO(cursor, -1);
        continue;
      }

      break;
    }

    return count;
  }, [logs, safeTimetable, startDate, todayISO]);

  const overallPct =
    totalConducted > 0 ? ((totalAttended / totalConducted) * 100).toFixed(1) : null;

  const getInsight = (att, cond) => {
    if (cond === 0) return { text: "No classes logged yet", pill: "No data", safe: true };
    const pct = (att / cond) * 100;
    if (pct >= 75) {
      const canSkip = Math.floor(att / 0.75 - cond);
      return {
        text: canSkip > 0 ? `Safe to skip ${canSkip} lectures` : "Right on 75% border",
        pill: canSkip > 0 ? `Safe +${canSkip}` : "On 75%",
        safe: true,
      };
    }
    const need = Math.ceil(3 * cond - 4 * att);
    return {
      text: `Attend next ${need} for 75%`,
      pill: `Need ${need}`,
      safe: false,
    };
  };

  const overallInsight = getInsight(totalAttended, totalConducted);
  const courseMap = Object.fromEntries(subjects.map((s) => [s.code, s]));
  const activeSubTabIdx = SUB_TABS.findIndex((t) => t.id === subTab);
  const weekDays = useMemo(() => getWeekDates(selectedDate), [selectedDate]);

  const renderSlotCard = (slot, isMarked) => {
    const status = dayLog[slot.id]?.status;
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
        className={`glass-card rounded-2xl p-4 flex items-center justify-between gap-3 transition-all duration-300 ${
          status === "cancelled" ? "opacity-75" : ""
        }`}
      >
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <p className="text-sm font-semibold text-theme truncate">
              {metaSub?.name || "Subject"}
            </p>
            {isMarked && (
              <span
                className={`text-[9px] font-mono uppercase px-1.5 py-0.5 rounded-full shrink-0 ${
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
          <p className="text-[11px] font-mono text-theme-sub flex items-center gap-1.5 mt-0.5">
            <Clock size={11} /> {slot.time} · {metaSub?.mode || "Lecture"}
          </p>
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
      {/* Overall Attendance Hero Card + Streak + Term Lock */}
      <div className="glass-card rounded-[26px] p-5 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="reveal-mask">
              <div
                key={`${viewingSem}-${overallPct ?? "none"}`}
                className="reveal-mask-inner gap-1"
              >
                <span
                  className={`font-display text-5xl font-bold tabular-nums tracking-tight ${
                    overallPct === null || Number(overallPct) >= 75
                      ? "text-theme"
                      : "text-rose-500"
                  }`}
                >
                  {overallPct === null ? "0" : overallPct.split(".")[0]}
                </span>
                {overallPct !== null && (
                  <span className="font-display text-xl font-bold text-theme-sub">
                    .{overallPct.split(".")[1]}%
                  </span>
                )}
              </div>
            </div>
            <p className="text-[11px] font-mono text-theme-muted mt-1">
              {totalAttended}/{totalConducted} attended
              {startDate ? ` · since ${formatShortDate(startDate)}` : ""}
            </p>
          </div>

          <div className="flex flex-col items-end gap-2">
            {/* Streak Pill */}
            <div
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-mono font-semibold ${
                streakDays > 0
                  ? "bg-amber-500/15 text-amber-500 border border-amber-500/25"
                  : "glass-input text-theme-muted"
              }`}
            >
              <Flame size={12} className={streakDays > 0 ? "fill-current" : ""} />
              <span>{streakDays}d streak</span>
            </div>

            {/* Term Settings Toggle Pill */}
            <button
              type="button"
              onClick={() => {
                onVibrate?.();
                setTermOpen((o) => !o);
              }}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-mono cursor-pointer transition ${
                lecturesEnded
                  ? "bg-emerald-500/15 text-emerald-500 border border-emerald-500/25"
                  : termOpen
                  ? "btn-primary"
                  : "glass-input text-theme-sub hover:text-theme"
              }`}
            >
              {lecturesEnded ? <Lock size={10} /> : <SlidersHorizontal size={10} />}
              <span>{lecturesEnded ? "ESE Locked" : "Term"}</span>
            </button>
          </div>
        </div>

        <div className="pt-2.5 border-t border-theme flex items-center justify-between text-xs">
          <span
            className={
              lecturesEnded
                ? "text-emerald-500 font-medium"
                : overallInsight.safe
                ? "text-emerald-500 font-medium"
                : "text-rose-500 font-medium"
            }
          >
            {lecturesEnded ? "Lectures over · Final attendance locked" : overallInsight.text}
          </span>
          <span className="font-mono text-theme-muted">Min 75%</span>
        </div>

        {/* Inline Term Settings Accordion (Sem Start Date + Lectures Over / ESE Lock) */}
        <div className={`inline-expand-wrap ${termOpen ? "is-open" : ""}`}>
          <div className="inline-expand-inner">
            <div className="pt-3 mt-1 border-t border-theme space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-theme">Sem Start Date</p>
                  <p className="text-[11px] text-theme-sub">
                    Count lectures only from this date
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => updateMeta({ startDate: e.target.value })}
                    className="glass-input rounded-xl px-2.5 py-1.5 text-[11px] font-mono text-theme outline-none max-w-[132px]"
                  />
                  {startDate && (
                    <button
                      type="button"
                      onClick={() => updateMeta({ startDate: "" })}
                      className="w-7 h-7 rounded-full glass-input flex items-center justify-center text-theme-sub hover:text-theme cursor-pointer"
                      title="Clear start date"
                    >
                      <X size={12} />
                    </button>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 pt-2 border-t border-theme">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-theme">
                    Lectures Over (ESE Mode)
                  </p>
                  <p className="text-[11px] text-theme-sub">
                    Stop daily check-ins & lock final %
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={lecturesEnded}
                  onClick={() => updateMeta({ lecturesEnded: !lecturesEnded })}
                  className={`peak-switch cursor-pointer ${lecturesEnded ? "is-on" : ""}`}
                >
                  <span className="peak-switch-thumb" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Tap Pill Glide Segmented Control */}
      <div className="glass-card glide-pill-track grid-cols-3">
        <div
          className="glide-pill-thumb"
          style={{
            width: "calc((100% - 8px) / 3)",
            transform: `translate3d(${activeSubTabIdx * 100}%, 0, 0)`,
          }}
        />
        {SUB_TABS.map((t) => {
          const isActive = subTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                onVibrate?.();
                setSubTab(t.id);
              }}
              className="relative z-10 h-10 rounded-full text-xs font-semibold cursor-pointer transition-colors duration-200"
              style={{
                color: isActive ? "var(--btn-primary-text)" : "var(--text-secondary)",
              }}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      <div ref={panelRef}>
        {/* =====================================================
            1. CHECK-IN TAB (Week Strip + Pending Top / Marked Below)
            ===================================================== */}
        {subTab === "today" && (
          <div className="space-y-3">
            {lecturesEnded ? (
              <div className="glass-card rounded-[24px] p-7 text-center space-y-3">
                <div className="w-12 h-12 rounded-full bg-emerald-500/15 border border-emerald-500/25 text-emerald-500 flex items-center justify-center mx-auto">
                  <Lock size={20} />
                </div>
                <div className="space-y-1">
                  <p className="font-display text-base font-bold text-theme">
                    Sem {viewingSem} Lectures Ended
                  </p>
                  <p className="text-xs text-theme-sub max-w-xs mx-auto leading-relaxed">
                    Final attendance is locked at{" "}
                    <strong className="text-theme font-mono">
                      {overallPct === null ? "0%" : `${overallPct}%`}
                    </strong>{" "}
                    ({totalAttended}/{totalConducted}). Focus on ESEs!
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => updateMeta({ lecturesEnded: false })}
                  className="inline-flex items-center gap-1.5 px-4 h-10 rounded-full glass-input text-xs font-semibold text-theme cursor-pointer"
                >
                  <Unlock size={13} /> Unlock Check-In
                </button>
              </div>
            ) : (
              <>
                {/* Tappable Mon–Sat Week Strip + Quick Date Controls */}
                <div className="glass-card rounded-2xl p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          onVibrate?.();
                          setSelectedDate(addDaysISO(selectedDate, -7));
                        }}
                        className="w-8 h-8 rounded-full glass-input flex items-center justify-center text-theme-sub hover:text-theme cursor-pointer"
                        aria-label="Previous week"
                      >
                        <ChevronLeft size={14} />
                      </button>

                      <button
                        type="button"
                        onClick={() => dateInputRef.current?.showPicker?.()}
                        className="relative px-2.5 h-8 rounded-full glass-input flex items-center gap-1.5 text-xs font-mono text-theme cursor-pointer"
                      >
                        <Calendar size={12} className="text-theme-sub" />
                        <span>
                          {selectedDate === todayISO
                            ? `Today · ${formatShortDate(selectedDate)}`
                            : `${dayKey} · ${formatShortDate(selectedDate)}`}
                        </span>
                        <input
                          ref={dateInputRef}
                          type="date"
                          value={selectedDate}
                          onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
                          className="absolute inset-0 opacity-0 cursor-pointer"
                          aria-label="Pick date"
                        />
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          onVibrate?.();
                          setSelectedDate(addDaysISO(selectedDate, 7));
                        }}
                        className="w-8 h-8 rounded-full glass-input flex items-center justify-center text-theme-sub hover:text-theme cursor-pointer"
                        aria-label="Next week"
                      >
                        <ChevronRight size={14} />
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {selectedDate !== todayISO && (
                        <button
                          type="button"
                          onClick={() => {
                            onVibrate?.();
                            setSelectedDate(todayISO);
                          }}
                          className="px-2.5 h-8 rounded-full btn-primary text-[11px] font-semibold cursor-pointer"
                        >
                          Today
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={toggleHoliday}
                        className={`pulse-confirm flex items-center gap-1 px-2.5 h-8 rounded-full text-[11px] font-medium shrink-0 cursor-pointer transition-all duration-200 ${
                          pulsingKey === "holiday_toggle" ? "is-pulsing" : ""
                        } ${
                          isHoliday
                            ? "bg-amber-500/20 text-amber-500 border border-amber-500/30"
                            : "glass-input text-theme-sub hover:text-theme"
                        }`}
                      >
                        <CalendarOff size={12} />
                        <span>{isHoliday ? "Holiday" : "Off"}</span>
                      </button>
                    </div>
                  </div>

                  {/* Mon–Sat Pills */}
                  <div className="grid grid-cols-6 gap-1.5" data-no-swipe>
                    {weekDays.map((w) => {
                      const isSelected = w.iso === selectedDate;
                      const isToday = w.iso === todayISO;
                      const summary = summarizeDayLog(logs[w.iso]);
                      const dotColor = summary.holiday
                        ? "bg-amber-400"
                        : summary.present > 0
                        ? "bg-emerald-500"
                        : summary.absent > 0
                        ? "bg-rose-500"
                        : summary.cancelled > 0
                        ? "bg-zinc-400"
                        : "";

                      return (
                        <button
                          key={w.iso}
                          type="button"
                          onClick={() => {
                            onVibrate?.();
                            setSelectedDate(w.iso);
                          }}
                          className={`rounded-xl py-2 flex flex-col items-center justify-center gap-0.5 cursor-pointer active:scale-95 transition-all ${
                            isSelected
                              ? "btn-primary"
                              : isToday
                              ? "glass-input text-theme border border-emerald-500/40"
                              : "glass-input text-theme-sub"
                          }`}
                        >
                          <span className="text-[10px] font-mono opacity-80">{w.day}</span>
                          <span className="text-xs font-bold tabular-nums">{w.dateNum}</span>
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              dotColor || "opacity-0"
                            }`}
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>

                {isBeforeStart && (
                  <div className="glass-card rounded-2xl px-4 py-2.5 text-[11px] text-amber-500 text-center">
                    This date is before Sem Start ({formatShortDate(startDate)}) — won't
                    affect your %.
                  </div>
                )}

                {isHoliday ? (
                  <div className="glass-card rounded-2xl p-8 text-center text-xs text-theme-sub">
                    Holiday marked — streak stays safe and no lectures counted.
                  </div>
                ) : todaysSlots.length === 0 ? (
                  <div className="glass-card rounded-2xl p-8 text-center space-y-3">
                    <p className="text-xs text-theme-sub">
                      No lectures scheduled for{" "}
                      <strong className="text-theme">{dayKey}</strong> in Sem {viewingSem}.
                    </p>
                    <button
                      type="button"
                      onMouseMove={(e) => attachMagnetic(e.currentTarget, e)}
                      onMouseLeave={(e) => resetMagnetic(e.currentTarget)}
                      onClick={() => {
                        onVibrate?.();
                        if (dayKey !== "Sun") setEditDay(dayKey);
                        setSubTab("timetable");
                      }}
                      className="magnetic-btn px-5 h-11 btn-primary rounded-full text-xs font-semibold cursor-pointer"
                    >
                      Setup {dayKey === "Sun" ? "Weekly" : dayKey} Timetable
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {/* PENDING LECTURES (Top) */}
                    {pendingSlots.length > 0 && (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between px-1">
                          <p className="text-xs font-semibold text-theme-sub">
                            Pending ({pendingSlots.length})
                          </p>
                          <button
                            type="button"
                            onClick={markAllAttended}
                            className={`pulse-confirm inline-flex items-center gap-1.5 px-3 h-8 rounded-full bg-emerald-500/15 border border-emerald-500/25 text-emerald-500 text-[11px] font-semibold cursor-pointer active:scale-95 transition ${
                              pulsingKey === "all_present" ? "is-pulsing" : ""
                            }`}
                          >
                            <CheckCheck size={13} />
                            <span>All Attended</span>
                          </button>
                        </div>

                        <div className="space-y-2">
                          {pendingSlots.map((slot) => renderSlotCard(slot, false))}
                        </div>
                      </div>
                    )}

                    {/* MARKED LECTURES (Auto-Sorted Below) */}
                    {markedSlots.length > 0 && (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between px-1">
                          <p className="text-xs font-semibold text-theme-sub">
                            Marked ({markedSlots.length}/{todaysSlots.length})
                          </p>
                          <span className="text-[10px] font-mono text-theme-muted">
                            Tap active icon to undo
                          </span>
                        </div>

                        <div className="space-y-2">
                          {markedSlots.map((slot) => renderSlotCard(slot, true))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* =====================================================
            2. SUBJECTS TAB (75% Visual Bars & Crisp Pills)
            ===================================================== */}
        {subTab === "stats" && (
          <div className="space-y-2.5">
            {Object.values(subjectStats).map((s) => {
              const pctNum =
                s.conducted > 0 ? Math.round((s.attended / s.conducted) * 100) : null;
              const ins = getInsight(s.attended, s.conducted);
              const fillWidth = pctNum === null ? 0 : Math.min(100, Math.max(0, pctNum));

              return (
                <div key={s.code} className="glass-card rounded-2xl p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-theme truncate">{s.name}</p>
                      <p className="text-[11px] font-mono text-theme-muted mt-0.5">
                        {s.mode} · {s.attended}/{s.conducted} classes
                      </p>
                    </div>

                    <div className="text-right shrink-0 flex flex-col items-end gap-1">
                      <span
                        className={`font-mono text-lg font-bold leading-none ${
                          pctNum === null
                            ? "text-theme-muted"
                            : pctNum >= 75
                            ? "text-theme"
                            : "text-rose-500"
                        }`}
                      >
                        {pctNum === null ? "--" : `${pctNum}%`}
                      </span>
                      <span
                        className={`text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full ${
                          pctNum === null
                            ? "glass-input text-theme-muted"
                            : ins.safe
                            ? "bg-emerald-500/15 text-emerald-500"
                            : "bg-rose-500/15 text-rose-500"
                        }`}
                      >
                        {ins.pill}
                      </span>
                    </div>
                  </div>

                  {/* Progress Bar with 75% Cutoff Marker */}
                  <div
                    className="relative h-1.5 w-full rounded-full overflow-hidden"
                    style={{ backgroundColor: "var(--divider)" }}
                  >
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        pctNum === null
                          ? "bg-transparent"
                          : pctNum >= 75
                          ? "bg-emerald-500"
                          : "bg-rose-500"
                      }`}
                      style={{ width: `${fillWidth}%` }}
                    />
                    <div
                      className="absolute top-0 bottom-0 left-[75%] w-[1.5px] opacity-50"
                      style={{ backgroundColor: "var(--text-primary)" }}
                      title="75% minimum"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* =====================================================
            3. TIMETABLE TAB (Defaults to Today + Quick Time Chips)
            ===================================================== */}
        {subTab === "timetable" && (
          <div className="space-y-3">
            <div className="flex gap-1.5 overflow-x-auto overscroll-x-contain pb-0.5" data-no-swipe>
              {DAYS.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => {
                    onVibrate?.();
                    setEditDay(d);
                  }}
                  className={`px-3.5 h-9 rounded-full text-xs font-semibold cursor-pointer shrink-0 active:scale-95 transition-all duration-200 ${
                    editDay === d ? "btn-primary" : "glass-card text-theme-sub"
                  }`}
                >
                  {d} ({(safeTimetable[d] || []).length})
                </button>
              ))}
            </div>

            <form onSubmit={addSlot} className="glass-card rounded-2xl p-4 space-y-3">
              <div>
                <label className="text-[11px] text-theme-sub">Subject / Lab</label>
                <select
                  value={newCourse}
                  onChange={(e) => setNewCourse(e.target.value)}
                  className="mt-1 w-full glass-input rounded-xl px-3.5 py-3 text-xs text-theme outline-none"
                >
                  {subjects.map((s) => (
                    <option
                      key={s.code}
                      value={s.code}
                      style={{
                        backgroundColor: "var(--select-option-bg)",
                        color: "var(--text-primary)",
                      }}
                    >
                      {s.name} ({s.mode})
                    </option>
                  ))}
                </select>
              </div>

              {/* 1-Tap Quick Slot Chips */}
              <div className="flex items-center gap-1.5 flex-wrap">
                {QUICK_TIMES.map((qt) => (
                  <button
                    key={qt}
                    type="button"
                    onClick={() => {
                      onVibrate?.();
                      setNewTime(qt);
                    }}
                    className={`px-3 h-8 rounded-full text-[11px] font-mono font-semibold cursor-pointer transition ${
                      newTime === qt ? "btn-primary" : "glass-input text-theme-sub"
                    }`}
                  >
                    {qt}
                  </button>
                ))}
              </div>

              <div className="flex gap-2">
                <input
                  type="time"
                  value={newTime}
                  onChange={(e) => setNewTime(e.target.value)}
                  className="glass-input rounded-xl px-3.5 py-2.5 text-xs text-theme outline-none"
                />
                <button
                  type="submit"
                  onMouseMove={(e) => attachMagnetic(e.currentTarget, e)}
                  onMouseLeave={(e) => resetMagnetic(e.currentTarget)}
                  className={`magnetic-btn pulse-confirm flex-1 flex items-center justify-center gap-1.5 h-11 btn-primary rounded-full text-xs font-semibold cursor-pointer ${
                    pulsingKey === "add_slot" ? "is-pulsing" : ""
                  }`}
                >
                  <Plus size={14} /> Add to {editDay}
                </button>
              </div>
            </form>

            <div className="space-y-2">
              {(safeTimetable[editDay] || []).length === 0 ? (
                <p className="text-xs text-theme-sub p-6 text-center glass-card rounded-2xl">
                  No classes added for {editDay} yet. Set once — stays saved all semester.
                </p>
              ) : (
                (safeTimetable[editDay] || []).map((slot) => (
                  <div
                    key={slot.id}
                    className="glass-card rounded-2xl px-4 py-3.5 flex items-center justify-between text-xs"
                  >
                    <div className="min-w-0">
                      <span className="font-mono text-theme-sub mr-2.5">{slot.time}</span>
                      <span className="font-semibold text-theme">
                        {courseMap[slot.courseCode]?.name || "Subject"}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeSlot(editDay, slot.id)}
                      className="w-9 h-9 rounded-full flex items-center justify-center text-theme-muted hover:text-rose-500 cursor-pointer shrink-0 transition"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}