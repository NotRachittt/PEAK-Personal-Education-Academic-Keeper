import PeakBuddy from "./PeakBuddy";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import gsap from "gsap";
import KineticText from "./KineticText";
import {
  ChevronRight,
  ChevronDown,
  ChevronLeft,
  Flame,
  Lock,
  Plus,
  Check,
  Trash2,
  Calendar,
  X,
} from "lucide-react";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri","Sat"];
const ALL_WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const CAL_HEADERS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];
const REMINDER_TYPES = ["Submission", "Exam", "Viva", "Task"];
const VISIBLE_REMINDER_CAP = 4;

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

function addDaysISO(iso, delta) {
  const d = parseISO(iso);
  d.setDate(d.getDate() + delta);
  return toISO(d);
}

function diffDaysISO(fromISO, toIsoDate) {
  const a = parseISO(fromISO);
  const b = parseISO(toIsoDate);
  return Math.round((b.getTime() - a.getTime()) / 86400000);
}

function getDayKey(isoDate) {
  return ALL_WEEKDAYS[parseISO(isoDate).getDay()];
}

function isWeekendKey(dk) {
  return dk === "Sun";
}

function formatShortDate(iso) {
  if (!iso) return "";
  return parseISO(iso).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
  });
}

function getDateParts(iso) {
  if (!iso) return { day: "--", month: "" };
  const d = parseISO(iso);
  return {
    day: String(d.getDate()).padStart(2, "0"),
    month: d.toLocaleDateString("en-IN", { month: "short" }).toUpperCase(),
  };
}

function timeToMinutes(time24) {
  if (!time24 || !time24.includes(":")) return 0;
  const [h, m] = time24.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

function minutesToTime24(mins) {
  const clamped = ((mins % 1440) + 1440) % 1440;
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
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

function formatDuration(mins) {
  const m = Math.max(0, Math.round(mins));
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return rem === 0 ? `${h}h` : `${h}h ${rem}m`;
}

function getSlotDurationMin(mode) {
  return String(mode || "").toLowerCase().includes("lab") ? 120 : 60;
}

function enrichDaySlots(rawSlots, courseMap) {
  const sorted = [...(rawSlots || [])]
  .filter((slot) => Boolean(courseMap[slot.courseCode]))
  .sort((a, b) => a.time.localeCompare(b.time));
  return sorted.map((slot, idx) => {
    const meta = courseMap[slot.courseCode];
    const startMin = timeToMinutes(slot.time);
    const defaultEnd = startMin + getSlotDurationMin(meta?.mode);
    const nextStart = sorted[idx + 1] ? timeToMinutes(sorted[idx + 1].time) : null;
    const endMin =
      nextStart !== null && nextStart > startMin && nextStart < defaultEnd
        ? nextStart
        : defaultEnd;
    return {
      ...slot,
      meta,
      startMin,
      endMin,
      endTime24: minutesToTime24(endMin),
    };
  });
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

  function getBunkVerdict(stat) {
  if (!stat || stat.conducted === 0) return null;
  const rawPct = (stat.attended / stat.conducted) * 100;
  const pct = (Math.floor(rawPct * 10) / 10).toFixed(1);
  if (rawPct >= 75) {
    const canSkip = Math.floor(stat.attended / 0.75 - stat.conducted);
    if (canSkip > 0) {
      return {
        label: `Safe to bunk · ${canSkip} left`,
        short: `Bunk +${canSkip}`,
        pctText: `${pct}%`,
        tone: "safe",
      };
    }
    return {
      label: "On 75% border · Don't miss",
      short: "75%",
      pctText: `${pct}%`,
      tone: "warn",
    };
  }
  const need = Math.ceil(3 * stat.conducted - 4 * stat.attended);
  return {
    label: `Must attend · Need ${need}`,
    short: `Need ${need}`,
    pctText: `${pct}%`,
    tone: "danger",
  };
}

function getAuraStyles(mood) {
  if (mood === "danger") {
    return {
      c1: "rgba(244, 63, 94, 0.28)",
      c2: "rgba(251, 113, 133, 0.16)",
      ring: "rgba(244, 63, 94, 0.28)",
      border: "rgba(244, 63, 94, 0.28)",
    };
  }
  if (mood === "warn") {
    return {
      c1: "rgba(129, 140, 248, 0.28)",
      c2: "rgba(56, 189, 248, 0.18)",
      ring: "rgba(129, 140, 248, 0.26)",
      border: "rgba(129, 140, 248, 0.28)",
    };
  }
  if (mood === "safe") {
    return {
      c1: "rgba(16, 185, 129, 0.25)",
      c2: "rgba(56, 189, 248, 0.18)",
      ring: "rgba(16, 185, 129, 0.24)",
      border: "rgba(16, 185, 129, 0.24)",
    };
  }
  return {
    c1: "rgba(56, 189, 248, 0.24)",
    c2: "rgba(129, 140, 248, 0.18)",
    ring: "rgba(56, 189, 248, 0.22)",
    border: "rgba(56, 189, 248, 0.22)",
  };
}

function ReminderModal({
  open,
  todayISO,
  subjects,
  editingItem,
  onSave,
  onDelete,
  onClose,
  onVibrate,
}) {
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Submission");
  const [courseCode, setCourseCode] = useState("");
  const [dueDate, setDueDate] = useState(() => addDaysISO(todayISO, 2));
  const [calOpen, setCalOpen] = useState(false);

  const initialDate = parseISO(dueDate || todayISO);
  const [viewYear, setViewYear] = useState(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialDate.getMonth());
  const sheetRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    if (editingItem) {
      setTitle(editingItem.title || "");
      setCategory(editingItem.category || "Submission");
      setCourseCode(editingItem.courseCode || "");
      setDueDate(editingItem.date || addDaysISO(todayISO, 1));
    } else {
      setTitle("");
      setCategory("Submission");
      setCourseCode("");
      setDueDate(addDaysISO(todayISO, 2));
    }
    setCalOpen(false);
    if (sheetRef.current) {
      gsap.fromTo(
        sheetRef.current,
        { y: "100%", opacity: 0.9 },
        { y: "0%", opacity: 1, duration: 0.36, ease: "expo.out", clearProps: "transform" }
      );
    }
  }, [open, editingItem, todayISO]);

  useEffect(() => {
    const base = parseISO(dueDate || todayISO);
    setViewYear(base.getFullYear());
    setViewMonth(base.getMonth());
  }, [dueDate, todayISO]);

  if (!open || typeof document === "undefined") return null;

  const firstOfMonth = new Date(viewYear, viewMonth, 1);
  const startOffset = (firstOfMonth.getDay() + 6) % 7;
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const monthLabel = firstOfMonth.toLocaleDateString("en-IN", {
    month: "long",
    year: "numeric",
  });

  const cells = [];
  for (let i = 0; i < startOffset; i += 1) cells.push(null);
  for (let day = 1; day <= daysInMonth; day += 1) {
    const dObj = new Date(viewYear, viewMonth, day);
    const iso = toISO(dObj);
    cells.push({
      day,
      iso,
      isToday: iso === todayISO,
      isSelected: iso === dueDate,
    });
  }

  const quickDates = [
    { label: "Today", iso: todayISO },
    { label: "Tomorrow", iso: addDaysISO(todayISO, 1) },
    { label: "In 3d", iso: addDaysISO(todayISO, 3) },
    { label: "Next wk", iso: addDaysISO(todayISO, 7) },
  ];

  const handleSubmit = (e) => {
    e.preventDefault();
    const cleaned = title.trim();
    if (!cleaned || !dueDate) return;
    onVibrate?.();
    onSave({
      id: editingItem?.id || `rem_${Date.now()}`,
      title: cleaned.slice(0, 80),
      category,
      courseCode,
      date: dueDate,
      done: Boolean(editingItem?.done),
      createdAt: editingItem?.createdAt || Date.now(),
    });
    onClose();
  };

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      <div
        onClick={onClose}
        className="fixed inset-0 backdrop-blur-md"
        style={{ background: "var(--backdrop-scrim)" }}
      />

      <div
        ref={sheetRef}
        className="glass-sheet relative z-10 w-full max-w-md max-h-[88vh] overflow-y-auto rounded-t-[32px] px-6 pb-8 pt-4 space-y-4 border-t border-[var(--sheet-border)]"
      >
        <div className="flex justify-center pb-1">
          <div className="w-11 h-1 rounded-full bg-current opacity-20" />
        </div>

        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display text-xl font-semibold text-theme">
            {editingItem ? "Edit Reminder" : "New Reminder"}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full glass-input flex items-center justify-center text-theme-sub hover:text-theme cursor-pointer"
            aria-label="Close"
          >
            <X size={15} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-4 gap-1.5">
            {REMINDER_TYPES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  onVibrate?.();
                  setCategory(cat);
                }}
                className={`h-9 rounded-xl text-[11px] font-semibold cursor-pointer transition ${category === cat ? "btn-primary" : "glass-input text-theme-sub"
                  }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="space-y-1.5">
            <label className="text-xs text-theme-sub">Title</label>
            <input
              required
              autoFocus
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                category === "Exam"
                  ? "e.g. MSE-1, ESE starts"
                  : category === "Viva"
                    ? "e.g. Microcontrollers Viva"
                    : "e.g. EDC Assignment 04"
              }
              className="w-full glass-input rounded-2xl px-4 py-3 text-sm text-theme placeholder:text-theme-muted outline-none"
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs text-theme-sub">Date</span>
              <button
                type="button"
                onClick={() => {
                  onVibrate?.();
                  setCalOpen((o) => !o);
                }}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-theme cursor-pointer"
              >
                <Calendar size={12} className="text-theme-sub" />
                <span>{formatShortDate(dueDate)}</span>
                <ChevronDown
                  size={12}
                  className={`text-theme-sub transition-transform duration-200 ${calOpen ? "rotate-180" : ""
                    }`}
                />
              </button>
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              {quickDates.map((qd) => (
                <button
                  key={qd.label}
                  type="button"
                  onClick={() => {
                    onVibrate?.();
                    setDueDate(qd.iso);
                  }}
                  className={`h-9 rounded-xl text-[11px] font-semibold cursor-pointer transition ${dueDate === qd.iso ? "btn-primary" : "glass-input text-theme-sub"
                    }`}
                >
                  {qd.label}
                </button>
              ))}
            </div>

            <div className={`inline-expand-wrap ${calOpen ? "is-open" : ""}`}>
              <div className="inline-expand-inner">
                <div className="glass-input rounded-2xl p-3 mt-1 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-theme">{monthLabel}</span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          onVibrate?.();
                          const prev = new Date(viewYear, viewMonth - 1, 1);
                          setViewYear(prev.getFullYear());
                          setViewMonth(prev.getMonth());
                        }}
                        className="w-7 h-7 rounded-full glass-card flex items-center justify-center text-theme cursor-pointer"
                      >
                        <ChevronLeft size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onVibrate?.();
                          const next = new Date(viewYear, viewMonth + 1, 1);
                          setViewYear(next.getFullYear());
                          setViewMonth(next.getMonth());
                        }}
                        className="w-7 h-7 rounded-full glass-card flex items-center justify-center text-theme cursor-pointer"
                      >
                        <ChevronRight size={13} />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-7 gap-1 text-center">
                    {CAL_HEADERS.map((h) => (
                      <span key={h} className="text-[10px] text-theme-muted py-0.5">
                        {h}
                      </span>
                    ))}
                    {cells.map((cell, idx) =>
                      !cell ? (
                        <span key={`e-${idx}`} className="h-8" />
                      ) : (
                        <button
                          key={cell.iso}
                          type="button"
                          onClick={() => {
                            onVibrate?.();
                            setDueDate(cell.iso);
                            setCalOpen(false);
                          }}
                          className={`h-8 rounded-lg text-[11px] tabular-nums cursor-pointer transition ${cell.isSelected
                            ? "btn-primary font-bold"
                            : cell.isToday
                              ? "glass-card text-theme font-bold"
                              : "text-theme-sub hover:text-theme"
                            }`}
                        >
                          {cell.day}
                        </button>
                      )
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="text-xs text-theme-sub block">Subject (Optional)</span>
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => {
                  onVibrate?.();
                  setCourseCode("");
                }}
                className={`px-3 h-8 rounded-full text-[11px] font-semibold shrink-0 cursor-pointer transition ${courseCode === "" ? "btn-primary" : "glass-input text-theme-sub"
                  }`}
              >
                None
              </button>
              {subjects.map((s) => (
                <button
                  key={s.code}
                  type="button"
                  onClick={() => {
                    onVibrate?.();
                    setCourseCode(s.code);
                  }}
                  className={`px-3 h-8 rounded-full text-[11px] font-semibold shrink-0 max-w-[160px] truncate cursor-pointer transition ${courseCode === s.code ? "btn-primary" : "glass-input text-theme-sub"
                    }`}
                >
                  {s.name}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2 pt-2">
            {editingItem && (
              <button
                type="button"
                onClick={() => {
                  onVibrate?.();
                  onDelete(editingItem.id);
                  onClose();
                }}
                className="w-12 h-12 rounded-full bg-rose-500/12 border border-rose-500/25 text-rose-500 flex items-center justify-center shrink-0 cursor-pointer active:scale-95 transition"
                aria-label="Delete reminder"
              >
                <Trash2 size={16} />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="flex-1 h-12 rounded-full glass-input text-theme-sub text-sm font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!title.trim()}
              className="flex-1 h-12 rounded-full btn-primary disabled:opacity-50 text-sm font-semibold cursor-pointer active:scale-[0.98] transition"
            >
              {editingItem ? "Save" : "Add"}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}

export default function HomeTab({
  viewingSem,
  subjects,
  timetable,
  attendanceLogs,
  attendanceMeta,
  deadlines,
  collegeHolidays = [],
  onNavigateTab,
  onSaveSemPatch,
  onVibrate,
}) {
  const [now, setNow] = useState(() => new Date());
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [showAllReminders, setShowAllReminders] = useState(false);
  const [showCompleted, setShowCompleted] = useState(false);

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(id);
  }, []);

  const todayISO = toISO(now);
  const todayKey = getDayKey(todayISO);
  const isTodayWeekend = isWeekendKey(todayKey);
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  const safeTimetable = timetable || {};
  const logs = attendanceLogs || {};
  const meta = attendanceMeta || {};
  const startDate = meta.startDate || "";
  const lecturesEnded = Boolean(meta.lecturesEnded);
  const reminderList = Array.isArray(deadlines) ? deadlines : [];
  const collegeHolidayMap = useMemo(() => {
    const map = {};
    (collegeHolidays || []).forEach((h) => {
      if (h?.date) map[h.date] = h.title || "College Holiday";
    });
    return map;
  }, [collegeHolidays]);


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

  const hasAnyTimetable = activeSlotIds.size > 0;

  const subjectStats = useMemo(() => {
    const stats = {};
    subjects.forEach((s) => {
      stats[s.code] = { attended: 0, conducted: 0 };
    });

    Object.entries(logs).forEach(([dateKey, dLog]) => {
      if (!dLog || dLog.__holiday || collegeHolidayMap[dateKey]) return;
      if (startDate && dateKey < startDate) return;
      Object.entries(dLog).forEach(([key, entry]) => {
        if (key === "__holiday" || !entry?.status) return;
        if (!activeSlotIds.has(key)) return;
        if (entry.status === "present" || entry.status === "absent") {
          if (!stats[entry.courseCode]) {
            stats[entry.courseCode] = { attended: 0, conducted: 0 };
          }
          stats[entry.courseCode].conducted += 1;
          if (entry.status === "present") stats[entry.courseCode].attended += 1;
        }
      });
    });

    return stats;
  }, [subjects, logs, startDate, activeSlotIds, collegeHolidayMap]);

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
      if (isWeekendKey(dk) || summary.holiday || collegeHolidayMap[cursor]) {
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
  }, [logs, safeTimetable, startDate, todayISO, activeSlotIds, collegeHolidayMap]);

  const monitor = useMemo(() => {
    const todayLog = logs[todayISO] || {};
    const collegeHolidayTitle = collegeHolidayMap[todayISO] || "";
    const isTodayHoliday = Boolean(todayLog.__holiday || collegeHolidayTitle);
    const todaySlots =
      isTodayWeekend || isTodayHoliday
        ? []
        : enrichDaySlots(safeTimetable[todayKey] || [], courseMap);

    const findNextClassDay = () => {
      for (let offset = 1; offset <= 7; offset += 1) {
        const nextIso = addDaysISO(todayISO, offset);
        const dk = getDayKey(nextIso);
        if (isWeekendKey(dk)) continue;
        if (logs[nextIso]?.__holiday || collegeHolidayMap[nextIso]) continue;
        const slots = enrichDaySlots(safeTimetable[dk] || [], courseMap);
        if (slots.length > 0) {
          return {
            offset,
            iso: nextIso,
            dayKey: dk,
            label: offset === 1 ? "Tomorrow" : dk,
            slots,
          };
        }
      }
      return null;
    };

    if (lecturesEnded) {
      return { state: "ese_locked", mood: "safe", timelineSlots: [], timelineLabel: "" };
    }

    if (!hasAnyTimetable) {
      return { state: "no_timetable", mood: "neutral", timelineSlots: [], timelineLabel: "" };
    }

    const activeSlot = todaySlots.find(
      (s) =>
        nowMinutes >= s.startMin &&
        nowMinutes < s.endMin &&
        todayLog[s.id]?.status !== "cancelled"
    );

    if (activeSlot) {
      const nextAfter = todaySlots.find(
        (s) => s.startMin >= activeSlot.endMin && todayLog[s.id]?.status !== "cancelled"
      );
      const verdict = getBunkVerdict(subjectStats[activeSlot.courseCode]);
      return {
        state: "live",
        mood: verdict?.tone === "danger" ? "danger" : verdict?.tone === "warn" ? "warn" : "safe",
        slot: activeSlot,
        nextAfter,
        verdict,
        minsLeft: activeSlot.endMin - nowMinutes,
        timelineSlots: todaySlots,
        timelineLabel: "Today",
      };
    }

    const upcomingSlot = todaySlots.find(
      (s) => s.startMin > nowMinutes && todayLog[s.id]?.status !== "cancelled"
    );

    if (upcomingSlot) {
      const verdict = getBunkVerdict(subjectStats[upcomingSlot.courseCode]);
      return {
        state: "up_next",
        mood: verdict?.tone === "danger" ? "danger" : verdict?.tone === "warn" ? "warn" : "safe",
        slot: upcomingSlot,
        verdict,
        minsUntil: upcomingSlot.startMin - nowMinutes,
        timelineSlots: todaySlots,
        timelineLabel: "Today",
      };
    }

    const nextDay = findNextClassDay();
    return {
      state: isTodayWeekend ? "weekend" : isTodayHoliday ? "holiday" : "done_today",
      mood: collegeHolidayTitle ? "warn" : "neutral",
      holidayTitle: collegeHolidayTitle,
      nextDay,
      verdict: nextDay ? getBunkVerdict(subjectStats[nextDay.slots[0].courseCode]) : null,
      timelineSlots: nextDay?.slots || [],
      timelineLabel: nextDay ? nextDay.label : "",
    };
  }, [
    logs,
    todayISO,
    todayKey,
    isTodayWeekend,
    safeTimetable,
    courseMap,
    nowMinutes,
    lecturesEnded,
    hasAnyTimetable,
    subjectStats,
    collegeHolidayMap,
  ]);


  const aura = getAuraStyles(monitor.mood);

  const activeReminders = useMemo(
    () =>
      reminderList
        .filter((d) => !d.done)
        .sort((a, b) => (a.date || "").localeCompare(b.date || "")),
    [reminderList]
  );

  const completedReminders = useMemo(
    () =>
      reminderList
        .filter((d) => d.done)
        .sort((a, b) => (b.date || "").localeCompare(a.date || "")),
    [reminderList]
  );

  const visibleReminders = showAllReminders
    ? activeReminders
    : activeReminders.slice(0, VISIBLE_REMINDER_CAP);
  const hiddenCount = Math.max(0, activeReminders.length - VISIBLE_REMINDER_CAP);

  const saveReminder = async (item) => {
    const exists = reminderList.some((d) => d.id === item.id);
    const next = exists
      ? reminderList.map((d) => (d.id === item.id ? item : d))
      : [...reminderList, item];
    await onSaveSemPatch({ deadlines: next });
  };

  const toggleReminderDone = async (id) => {
    onVibrate?.();
    const next = reminderList.map((d) =>
      d.id === id ? { ...d, done: !d.done } : d
    );
    await onSaveSemPatch({ deadlines: next });
  };

  const deleteReminder = async (id) => {
    const next = reminderList.filter((d) => d.id !== id);
    await onSaveSemPatch({ deadlines: next });
  };

  const clearCompleted = async () => {
    onVibrate?.();
    const next = reminderList.filter((d) => !d.done);
    await onSaveSemPatch({ deadlines: next });
    setShowCompleted(false);
  };

  const formatCountdown = (isoDate) => {
    const diff = diffDaysISO(todayISO, isoDate);
    if (diff < 0) return { label: `${Math.abs(diff)}d ago`, urgent: true };
    if (diff === 0) return { label: "Today", urgent: true };
    if (diff === 1) return { label: "Tomorrow", urgent: false };
    return { label: `${diff}d`, urgent: false };
  };

  return (
    <div className="space-y-6">
      {/* =========================================================
          1. MINIMAL LIVE LECTURE CARD (3 Clean Lines · Zero Clutter)
          ========================================================= */}
      <div
        style={{
          borderColor: aura.border,
          "--home-c1": aura.c1,
          "--home-c2": aura.c2,
          "--home-ring": aura.ring,
        }}
        className="soothe-enter glass-card hero-live-surface rounded-[28px] p-5"
      >
        <div className="hero-home-sweep" aria-hidden="true" />
        <div className="relative z-10 space-y-4">
          {/* Row 1: Quiet Status + Time */}
          <div className="flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              {monitor.state === "live" ? (
                <span className="inline-flex items-center gap-2 font-medium text-theme">
                  <span className="relative flex h-2 w-2 shrink-0">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                  </span>
                  <span>Live · {formatDuration(monitor.minsLeft)} left</span>
                </span>
              ) : monitor.state === "up_next" ? (
                <span className="font-medium text-theme-sub">
                  Up next · in {formatDuration(monitor.minsUntil)}
                </span>
              ) : monitor.state === "ese_locked" ? (
                <span className="inline-flex items-center gap-1.5 font-medium text-emerald-500">
                  <Lock size={12} /> ESE Mode
                </span>
              ) : monitor.state === "no_timetable" ? (
                <span className="font-medium text-theme-sub">Today's Radar</span>
              ) : monitor.state === "holiday" ? (
                <span className="inline-flex items-center gap-1.5 font-medium text-indigo-400">
                  <Calendar size={12} />
                  <span>{monitor.holidayTitle ? "College Holiday" : "Holiday Off"}</span>
                </span>
              ) : (
                <span className="font-medium text-theme-sub">
                  {monitor.nextDay
                    ? `${monitor.nextDay.label} · ${formatShortDate(monitor.nextDay.iso)}`
                    : `${todayKey} · ${formatShortDate(todayISO)}`}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0 text-theme-sub tabular-nums">
              {streakDays > 0 && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/25 text-[10px] font-semibold text-emerald-500">
                  <Flame size={10} className="fill-current" />
                  {streakDays}d
                </span>
              )}
              <span className="text-[11px]">
                {monitor.state === "live" || monitor.state === "up_next"
                  ? formatTime12h(monitor.slot.time)
                  : `${todayKey} · ${formatShortDate(todayISO)}`}
              </span>
            </div>
          </div>

          {/* Row 2: Sculptural Hero Title + Single Context Line */}
          {monitor.state === "live" && (
            <div className="space-y-1">
              <h2 className="font-display text-[26px] font-semibold tracking-tight text-theme leading-tight">
                <KineticText
                  text={monitor.slot.meta?.name || "Lecture"}
                  triggerKey={`${monitor.state}-${monitor.slot.id}`}
                />
              </h2>
              <p className="text-xs text-theme-sub truncate">
                {monitor.slot.meta?.mode || "Lecture"} · Ends{" "}
                {formatTime12h(monitor.slot.endTime24)}
                {monitor.nextAfter
                  ? ` · Next: ${monitor.nextAfter.meta?.name || "Class"}`
                  : ""}
              </p>
            </div>
          )}

          {monitor.state === "up_next" && (
            <div className="space-y-1">
              <h2 className="font-display text-[26px] font-semibold tracking-tight text-theme leading-tight">
                <KineticText
                  text={monitor.slot.meta?.name || "Lecture"}
                  triggerKey={`${monitor.state}-${monitor.slot.id}`}
                />
              </h2>
              <p className="text-xs text-theme-sub">
                {monitor.slot.meta?.mode || "Lecture"} · Starts at{" "}
                {formatTime12h(monitor.slot.time)}
              </p>
            </div>
          )}

          {monitor.state === "ese_locked" && (
            <div className="space-y-1">
              <h2 className="font-display text-2xl font-semibold text-theme">
                Sem {viewingSem} Lectures Over
              </h2>
              <p className="text-xs text-theme-sub">
                Final attendance locked — focus on exams below.
              </p>
            </div>
          )}

          {monitor.state === "no_timetable" && (
            <div className="space-y-3">
              <div className="space-y-1">
                <h2 className="font-display text-xl font-semibold text-theme">
                  Set up your timetable
                </h2>
                <p className="text-xs text-theme-sub leading-relaxed">
                  Add your Mon–Sat classes once to see live classes and bunk margins here.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab("attendance")}
                className="inline-flex items-center gap-1.5 px-4 h-9 rounded-full btn-primary text-xs font-semibold cursor-pointer active:scale-95 transition"
              >
                Add Timetable <ChevronRight size={14} />
              </button>
            </div>
          )}

          {(monitor.state === "done_today" ||
            monitor.state === "weekend" ||
            monitor.state === "holiday") && (
              <div className="space-y-1">
                {monitor.state === "holiday" && monitor.holidayTitle ? (
                  <>
                    <h2 className="font-display text-2xl font-semibold text-theme leading-tight">
                      <KineticText
                        text={monitor.holidayTitle}
                        triggerKey={`holiday-${todayISO}-${monitor.holidayTitle}`}
                      />
                    </h2>
                    <p className="text-xs text-theme-sub truncate">
                      {monitor.nextDay
                        ? `No classes today · Next: ${monitor.nextDay.slots[0].meta?.name || "Class"} (${monitor.nextDay.label}, ${formatTime12h(monitor.nextDay.slots[0].time)})`
                        : "Official college holiday — streak stays safe."}
                    </p>
                  </>
                ) : monitor.nextDay ? (
                  <>
                    <h2 className="font-display text-2xl font-semibold text-theme leading-tight">
                      <KineticText
                        text={monitor.nextDay.slots[0].meta?.name || "Lecture"}
                        triggerKey={`next-${monitor.nextDay.iso}-${monitor.nextDay.slots[0].id}`}
                      />
                    </h2>
                    <p className="text-xs text-theme-sub">
                      First class at {formatTime12h(monitor.nextDay.slots[0].time)} ·{" "}
                      {monitor.nextDay.slots.length} total
                    </p>
                  </>
                ) : (
                  <>
                    <h2 className="font-display text-xl font-semibold text-theme">
                      Clear ahead
                    </h2>
                    <p className="text-xs text-theme-sub">
                      No classes scheduled in your timetable.
                    </p>
                  </>
                )}
              </div>
            )}


          {/* Row 3: Minimal Inline Footer (Verdict + Expand Schedule) */}
          {(monitor.verdict || monitor.timelineSlots.length > 0) && (
            <div className="pt-3 border-t border-theme space-y-0">
              <div className="flex items-center justify-between gap-3 text-xs">
                {monitor.verdict ? (
                  <span
                    className={`font-medium truncate ${monitor.verdict.tone === "danger"
                      ? "text-rose-500"
                      : monitor.verdict.tone === "warn"
                        ? "text-indigo-400"
                        : monitor.verdict.tone === "safe"
                          ? "text-emerald-500"
                          : "text-theme-sub"
                      }`}
                  >
                    {monitor.verdict.label}
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => onNavigateTab("attendance")}
                    className="text-theme-muted hover:text-theme transition cursor-pointer"
                  >
                    Log attendance
                  </button>
                )}

                {monitor.timelineSlots.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      onVibrate?.();
                      setScheduleOpen((o) => !o);
                    }}
                    className="inline-flex items-center gap-1 text-theme-sub hover:text-theme font-medium shrink-0 cursor-pointer transition"
                  >
                    <span>
                      {monitor.timelineLabel} ({monitor.timelineSlots.length})
                    </span>
                    <ChevronDown
                      size={13}
                      className={`transition-transform duration-300 ${scheduleOpen ? "rotate-180" : ""
                        }`}
                    />
                  </button>
                )}
              </div>

              {/* Quiet Inline Schedule Sheet (No Capsule Spam) */}
              {monitor.timelineSlots.length > 0 && (
                <div className={`inline-expand-wrap ${scheduleOpen ? "is-open" : ""}`}>
                  <div className="inline-expand-inner">
                    <div className="mt-3 pt-2 border-t border-theme divide-y divide-[var(--divider)]">
                      {monitor.timelineSlots.map((slot) => {
                        const isLiveSlot =
                          monitor.state === "live" && monitor.slot?.id === slot.id;
                        const isPast =
                          (monitor.state === "live" || monitor.state === "up_next") &&
                          nowMinutes >= slot.endMin;
                        const v = getBunkVerdict(subjectStats[slot.courseCode]);

                        return (
                          <div
                            key={slot.id}
                            className={`py-2.5 flex items-center justify-between gap-3 text-xs ${isPast ? "opacity-40" : ""
                              }`}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <span className="text-[11px] text-theme-muted tabular-nums w-16 shrink-0">
                                {formatTime12h(slot.time)}
                              </span>
                              <span
                                className={`truncate ${isLiveSlot
                                  ? "font-semibold text-theme"
                                  : "font-medium text-theme-sub"
                                  }`}
                              >
                                {slot.meta?.name || "Subject"}
                              </span>
                            </div>

                            {v && (
                              <span
                                className={`text-[11px] font-medium tabular-nums shrink-0 ${v.tone === "danger"
                                  ? "text-rose-500"
                                  : v.tone === "safe"
                                    ? "text-emerald-500"
                                    : "text-theme-sub"
                                  }`}
                              >
                                {v.short}
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* =========================================================
          2. REMINDERS (Single Unified Editorial Agenda — Zero Capsules)
          ========================================================= */}
      <div className="soothe-enter space-y-3">
        <div className="flex items-center justify-between px-1">
          <div className="flex items-baseline gap-2">
            <h2 className="font-display text-base font-semibold text-theme">
              Reminders
            </h2>
            {activeReminders.length > 0 && (
              <span className="text-xs text-theme-muted tabular-nums">
                {activeReminders.length}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              onVibrate?.();
              setEditingItem(null);
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1 text-xs font-semibold text-theme hover:opacity-80 cursor-pointer transition"
          >
            <Plus size={14} />
            <span>Add</span>
          </button>
        </div>

        {activeReminders.length === 0 ? (
          <button
            type="button"
            onClick={() => {
              onVibrate?.();
              setEditingItem(null);
              setModalOpen(true);
            }}
            className="w-full glass-card rounded-[24px] px-5 py-6 text-left flex items-center justify-between gap-4 cursor-pointer active:scale-[0.99] transition"
          >
            <div className="space-y-0.5">
              <p className="text-sm font-semibold text-theme">All clear</p>
              <p className="text-xs text-theme-sub">
                Add submissions, vivas, or exam dates here.
              </p>
            </div>
            <div className="w-9 h-9 rounded-full glass-input flex items-center justify-center text-theme shrink-0">
              <Plus size={16} />
            </div>
          </button>
        ) : (
          <div className="glass-card rounded-[24px] overflow-hidden divide-y divide-[var(--divider)]">
            {visibleReminders.map((item) => {
              const dp = getDateParts(item.date);
              const cd = formatCountdown(item.date);
              const linkedSub = item.courseCode ? courseMap[item.courseCode] : null;

              return (
                <div
                  key={item.id}
                  className="px-4 py-3.5 flex items-center gap-3.5 transition-colors hover:bg-white/[0.02]"
                >
                  {/* Crisp Editorial Calendar Date Stamp */}
                  <button
                    type="button"
                    onClick={() => {
                      onVibrate?.();
                      setEditingItem(item);
                      setModalOpen(true);
                    }}
                    className="w-10 shrink-0 text-center pr-3 border-r border-theme cursor-pointer"
                  >
                    <span className="font-display text-base font-semibold leading-none text-theme block tabular-nums">
                      {dp.day}
                    </span>
                    <span className="text-[9px] font-semibold tracking-wider text-theme-muted block mt-1">
                      {dp.month}
                    </span>
                  </button>

                  {/* Title & Quiet Metadata */}
                  <button
                    type="button"
                    onClick={() => {
                      onVibrate?.();
                      setEditingItem(item);
                      setModalOpen(true);
                    }}
                    className="min-w-0 flex-1 overflow-hidden text-left cursor-pointer"
                  >
                    <p className="text-sm font-semibold text-theme truncate">
                      {item.title}
                    </p>
                    <p className="mt-0.5 flex w-full min-w-0 items-center gap-1.5 text-[11px] text-theme-sub">
                      <span
                        className={`w-1.5 h-1.5 rounded-full shrink-0 ${item.category === "Exam"
                          ? "bg-indigo-400"
                          : item.category === "Viva"
                            ? "bg-emerald-500"
                            : "bg-sky-400"
                          }`}
                      />
                      <span className="min-w-0 truncate">
                        {item.category || "Task"}
                        {linkedSub ? ` · ${linkedSub.name}` : ""}
                      </span>
                    </p>
                  </button>

                  {/* Countdown + Visible Check Ring */}
                  <div className="flex items-center gap-2.5 shrink-0">
                    <span
                      className={`text-xs font-semibold tabular-nums inline-flex items-center gap-1.5 ${cd.urgent
                        ? "text-rose-500"
                        : cd.label === "Tomorrow"
                          ? "text-indigo-400"
                          : "text-sky-400"
                        }`}
                    >
                      {cd.urgent && (
                        <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                      )}
                      {cd.label}
                    </span>

                    <button
                      type="button"
                      onClick={() => toggleReminderDone(item.id)}
                      aria-label="Mark completed"
                      className="w-6 h-6 rounded-full border-[1.5px] border-current text-theme-muted hover:text-emerald-500 hover:border-emerald-500 flex items-center justify-center cursor-pointer active:scale-90 transition"
                    >
                      <Check size={12} className="opacity-0 hover:opacity-100 transition-opacity" />
                    </button>
                  </div>
                </div>
              );
            })}

            {/* Smart Collapse Row when > 4 Reminders */}
            {hiddenCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  onVibrate?.();
                  setShowAllReminders((s) => !s);
                }}
                className="w-full px-4 py-3 text-xs font-medium text-theme-sub hover:text-theme flex items-center justify-center gap-1 cursor-pointer transition"
              >
                <span>
                  {showAllReminders
                    ? "Show less"
                    : `Show ${hiddenCount} more`}
                </span>
                <ChevronDown
                  size={13}
                  className={`transition-transform duration-200 ${showAllReminders ? "rotate-180" : ""
                    }`}
                />
              </button>
            )}
          </div>
        )}

        {/* Quiet Completed Footer */}
        {completedReminders.length > 0 && (
          <div className="space-y-2 pt-0.5 px-1">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  onVibrate?.();
                  setShowCompleted((s) => !s);
                }}
                className="inline-flex items-center gap-1 text-xs text-theme-muted hover:text-theme cursor-pointer transition"
              >
                <span>Completed ({completedReminders.length})</span>
                <ChevronDown
                  size={12}
                  className={`transition-transform duration-200 ${showCompleted ? "rotate-180" : ""
                    }`}
                />
              </button>

              {showCompleted && (
                <button
                  type="button"
                  onClick={clearCompleted}
                  className="text-xs text-rose-500 cursor-pointer"
                >
                  Clear all
                </button>
              )}
            </div>

            {showCompleted && (
              <div className="glass-card rounded-[20px] overflow-hidden divide-y divide-[var(--divider)] opacity-65">
                {completedReminders.map((item) => (
                  <div
                    key={item.id}
                    className="px-4 py-3 flex items-center justify-between gap-3"
                  >
                    <button
                      type="button"
                      onClick={() => toggleReminderDone(item.id)}
                      className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <span className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-500 flex items-center justify-center shrink-0">
                        <Check size={11} />
                      </span>
                      <span className="text-xs text-theme-sub line-through truncate">
                        {item.title}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onVibrate?.();
                        deleteReminder(item.id);
                      }}
                      className="text-theme-muted hover:text-rose-500 p-1 cursor-pointer"
                      aria-label="Delete"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Interactive 2.5D Hoodie Cat Room */}
      <PeakBuddy onVibrate={onVibrate} />

      {/* Add / Edit Reminder Sheet */}
      <ReminderModal
        open={modalOpen}
        todayISO={todayISO}
        subjects={subjects}
        editingItem={editingItem}
        onSave={saveReminder}
        onDelete={deleteReminder}
        onClose={() => {
          setModalOpen(false);
          setEditingItem(null);
        }}
        onVibrate={onVibrate}
      />
    </div >
  );
}