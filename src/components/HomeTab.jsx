import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import gsap from "gsap";
import {
  ChevronRight,
  ChevronDown,
  ChevronLeft,
  Clock,
  Flame,
  Lock,
  Plus,
  Check,
  Trash2,
  Calendar,
  X,
  CalendarOff,
  Sparkles,
  BookOpen,
} from "lucide-react";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri"];
const ALL_WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const CAL_HEADERS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];
const DEADLINE_CATEGORIES = ["Submission", "Exam", "Viva", "Task"];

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
  return dk === "Sat" || dk === "Sun";
}

function formatShortDate(iso) {
  if (!iso) return "";
  return parseISO(iso).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
  });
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
  const sorted = [...(rawSlots || [])].sort((a, b) => a.time.localeCompare(b.time));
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
  if (!stat || stat.conducted === 0) {
    return {
      label: "No attendance logged yet",
      short: "New",
      pctText: null,
      tone: "neutral",
    };
  }
  const pct = Math.round((stat.attended / stat.conducted) * 100);
  if ((stat.attended / stat.conducted) * 100 >= 75) {
    const canSkip = Math.floor(stat.attended / 0.75 - stat.conducted);
    if (canSkip > 0) {
      return {
        label: `Safe to bunk · ${canSkip} ${canSkip === 1 ? "lecture" : "lectures"} left`,
        short: `Bunk +${canSkip}`,
        pctText: `${pct}%`,
        tone: "safe",
      };
    }
    return {
      label: "On 75% border · Don't skip",
      short: "On 75%",
      pctText: `${pct}%`,
      tone: "warn",
    };
  }
  const need = Math.ceil(3 * stat.conducted - 4 * stat.attended);
  return {
    label: `Must attend · Need next ${need} for 75%`,
    short: `Need ${need}`,
    pctText: `${pct}%`,
    tone: "danger",
  };
}

function getMoodStyles(mood) {
  switch (mood) {
    case "danger":
      return {
        border: "rgba(244, 63, 94, 0.3)",
        blobA: "rgba(244, 63, 94, 0.24)",
        blobB: "rgba(251, 113, 133, 0.14)",
        accentText: "text-rose-500",
        pillClass: "bg-rose-500/15 border border-rose-500/30 text-rose-500",
        barFill: "linear-gradient(90deg, #f43f5e, #fb7185)",
        dotColor: "#f43f5e",
      };
    case "warn":
      return {
        border: "rgba(245, 158, 11, 0.28)",
        blobA: "rgba(245, 158, 11, 0.22)",
        blobB: "rgba(251, 191, 36, 0.13)",
        accentText: "text-amber-500",
        pillClass: "bg-amber-500/15 border border-amber-500/30 text-amber-500",
        barFill: "linear-gradient(90deg, #f59e0b, #fbbf24)",
        dotColor: "#f59e0b",
      };
    case "live":
      return {
        border: "rgba(14, 165, 233, 0.3)",
        blobA: "rgba(14, 165, 233, 0.24)",
        blobB: "rgba(99, 102, 241, 0.16)",
        accentText: "text-sky-400",
        pillClass: "bg-sky-500/15 border border-sky-500/30 text-sky-400",
        barFill: "linear-gradient(90deg, #38bdf8, #34d399)",
        dotColor: "#38bdf8",
      };
    case "safe":
      return {
        border: "rgba(16, 185, 129, 0.26)",
        blobA: "rgba(16, 185, 129, 0.2)",
        blobB: "rgba(56, 189, 248, 0.12)",
        accentText: "text-emerald-500",
        pillClass: "bg-emerald-500/15 border border-emerald-500/25 text-emerald-500",
        barFill: "linear-gradient(90deg, #10b981, #34d399)",
        dotColor: "#10b981",
      };
    default:
      return {
        border: "var(--glass-card-border)",
        blobA: "rgba(129, 140, 248, 0.16)",
        blobB: "rgba(56, 189, 248, 0.1)",
        accentText: "text-theme-sub",
        pillClass: "glass-input text-theme-sub",
        barFill: "linear-gradient(90deg, #818cf8, #38bdf8)",
        dotColor: "#818cf8",
      };
  }
}

function TMinusModal({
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
    { label: "+3d", iso: addDaysISO(todayISO, 3) },
    { label: "+1 wk", iso: addDaysISO(todayISO, 7) },
  ];

  const handleSubmit = (e) => {
    e.preventDefault();
    const cleaned = title.trim();
    if (!cleaned || !dueDate) return;
    onVibrate?.();
    onSave({
      id: editingItem?.id || `tm_${Date.now()}`,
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
          <div>
            <p className="text-[10px] font-mono uppercase tracking-wider text-theme-muted">
              T-Minus Countdown
            </p>
            <h3 className="font-display text-xl font-bold text-theme mt-0.5">
              {editingItem ? "Edit Deadline" : "Add to T-Minus"}
            </h3>
          </div>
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
          {/* Category Chips */}
          <div className="grid grid-cols-4 gap-1.5">
            {DEADLINE_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  onVibrate?.();
                  setCategory(cat);
                }}
                className={`h-9 rounded-xl text-[11px] font-semibold cursor-pointer transition ${
                  category === cat ? "btn-primary" : "glass-input text-theme-sub"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Title Input */}
          <div className="space-y-1.5">
            <label className="text-xs text-theme-sub">What's coming up?</label>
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
                  ? "e.g. Microcontrollers Lab Viva"
                  : "e.g. MTC Assignment 4"
              }
              className="w-full glass-input rounded-2xl px-4 py-3 text-sm text-theme placeholder:text-theme-muted outline-none"
            />
          </div>

          {/* Due Date Quick Chips + Custom Glass Calendar */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs text-theme-sub">Due Date</span>
              <button
                type="button"
                onClick={() => {
                  onVibrate?.();
                  setCalOpen((o) => !o);
                }}
                className="inline-flex items-center gap-1.5 text-xs font-mono text-emerald-500 cursor-pointer"
              >
                <Calendar size={12} />
                <span>{formatShortDate(dueDate)}</span>
                <ChevronDown
                  size={12}
                  className={`transition-transform duration-200 ${
                    calOpen ? "rotate-180" : ""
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
                  className={`h-9 rounded-xl text-[11px] font-mono font-semibold cursor-pointer transition ${
                    dueDate === qd.iso ? "btn-primary" : "glass-input text-theme-sub"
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
                      <span key={h} className="text-[10px] font-mono text-theme-muted py-0.5">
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
                          className={`h-8 rounded-lg text-[11px] font-mono cursor-pointer transition ${
                            cell.isSelected
                              ? "btn-primary font-bold"
                              : cell.isToday
                              ? "glass-card text-emerald-500 font-bold"
                              : "text-theme hover:bg-white/5"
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

          {/* Optional Linked Subject */}
          <div className="space-y-1.5">
            <span className="text-xs text-theme-sub block">Subject (Optional)</span>
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => {
                  onVibrate?.();
                  setCourseCode("");
                }}
                className={`px-3 h-8 rounded-full text-[11px] font-semibold shrink-0 cursor-pointer transition ${
                  courseCode === "" ? "btn-primary" : "glass-input text-theme-sub"
                }`}
              >
                General
              </button>
              {subjects.map((s) => (
                <button
                  key={s.code}
                  type="button"
                  onClick={() => {
                    onVibrate?.();
                    setCourseCode(s.code);
                  }}
                  className={`px-3 h-8 rounded-full text-[11px] font-semibold shrink-0 max-w-[160px] truncate cursor-pointer transition ${
                    courseCode === s.code ? "btn-primary" : "glass-input text-theme-sub"
                  }`}
                >
                  {s.name}
                </button>
              ))}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2 pt-2">
            {editingItem && (
              <button
                type="button"
                onClick={() => {
                  onVibrate?.();
                  onDelete(editingItem.id);
                  onClose();
                }}
                className="w-12 h-12 rounded-full bg-rose-500/15 border border-rose-500/25 text-rose-500 flex items-center justify-center shrink-0 cursor-pointer active:scale-95 transition"
                aria-label="Delete deadline"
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
  onNavigateTab,
  onSaveSemPatch,
  onVibrate,
}) {
  const [now, setNow] = useState(() => new Date());
  const [timelineOpen, setTimelineOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [showCompleted, setShowCompleted] = useState(false);

  // Live clock tick every 30s so ongoing progress & countdown stay alive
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
  const deadlineList = Array.isArray(deadlines) ? deadlines : [];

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

  // Per-subject attendance stats for instant Bunk Verdicts
  const subjectStats = useMemo(() => {
    const stats = {};
    subjects.forEach((s) => {
      stats[s.code] = { attended: 0, conducted: 0 };
    });

    Object.entries(logs).forEach(([dateKey, dLog]) => {
      if (!dLog || dLog.__holiday) return;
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
  }, [subjects, logs, startDate, activeSlotIds]);

  // Streak for subtle badge in monitor header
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

  // Live Lecture Monitor Calculation
  const monitor = useMemo(() => {
    const todayLog = logs[todayISO] || {};
    const isTodayHoliday = Boolean(todayLog.__holiday);
    const todaySlots =
      isTodayWeekend || isTodayHoliday
        ? []
        : enrichDaySlots(safeTimetable[todayKey] || [], courseMap);

    // Find next active class day for evening / weekend / holiday preview
    const findNextClassDay = () => {
      for (let offset = 1; offset <= 7; offset += 1) {
        const nextIso = addDaysISO(todayISO, offset);
        const dk = getDayKey(nextIso);
        if (isWeekendKey(dk)) continue;
        if (logs[nextIso]?.__holiday) continue;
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
      return { state: "ese_locked", mood: "safe", timelineSlots: [], timelineTitle: "" };
    }

    if (!hasAnyTimetable) {
      return { state: "no_timetable", mood: "calm", timelineSlots: [], timelineTitle: "" };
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
      const progressPct = Math.min(
        100,
        Math.max(
          5,
          ((nowMinutes - activeSlot.startMin) /
            Math.max(1, activeSlot.endMin - activeSlot.startMin)) *
            100
        )
      );
      const mood =
        verdict.tone === "danger"
          ? "danger"
          : verdict.tone === "warn"
          ? "warn"
          : "live";

      return {
        state: "live",
        mood,
        slot: activeSlot,
        nextAfter,
        verdict,
        progressPct,
        minsLeft: activeSlot.endMin - nowMinutes,
        timelineSlots: todaySlots,
        timelineTitle: `Today · ${todayKey}`,
      };
    }

    const upcomingSlot = todaySlots.find(
      (s) => s.startMin > nowMinutes && todayLog[s.id]?.status !== "cancelled"
    );

    if (upcomingSlot) {
      const verdict = getBunkVerdict(subjectStats[upcomingSlot.courseCode]);
      const minsUntil = upcomingSlot.startMin - nowMinutes;
      const mood =
        verdict.tone === "danger"
          ? "danger"
          : verdict.tone === "warn"
          ? "warn"
          : verdict.tone === "safe"
          ? "safe"
          : "calm";

      return {
        state: "up_next",
        mood,
        slot: upcomingSlot,
        verdict,
        minsUntil,
        remainingCount: todaySlots.filter(
          (s) => s.startMin >= upcomingSlot.startMin && todayLog[s.id]?.status !== "cancelled"
        ).length,
        timelineSlots: todaySlots,
        timelineTitle: `Today · ${todayKey}`,
      };
    }

    const nextDay = findNextClassDay();
    return {
      state: isTodayWeekend ? "weekend" : isTodayHoliday ? "holiday" : "done_today",
      mood: "calm",
      nextDay,
      timelineSlots: nextDay?.slots || [],
      timelineTitle: nextDay
        ? `${nextDay.label} · ${formatShortDate(nextDay.iso)}`
        : "",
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
  ]);

  const moodStyle = getMoodStyles(monitor.mood);

  // T-Minus Deadlines sorting & actions
  const activeDeadlines = useMemo(
    () =>
      deadlineList
        .filter((d) => !d.done)
        .sort((a, b) => (a.date || "").localeCompare(b.date || "")),
    [deadlineList]
  );

  const completedDeadlines = useMemo(
    () =>
      deadlineList
        .filter((d) => d.done)
        .sort((a, b) => (b.date || "").localeCompare(a.date || "")),
    [deadlineList]
  );

  const saveDeadline = async (item) => {
    const exists = deadlineList.some((d) => d.id === item.id);
    const next = exists
      ? deadlineList.map((d) => (d.id === item.id ? item : d))
      : [...deadlineList, item];
    await onSaveSemPatch({ deadlines: next });
  };

  const toggleDeadlineDone = async (id) => {
    onVibrate?.();
    const next = deadlineList.map((d) =>
      d.id === id ? { ...d, done: !d.done } : d
    );
    await onSaveSemPatch({ deadlines: next });
  };

  const deleteDeadline = async (id) => {
    const next = deadlineList.filter((d) => d.id !== id);
    await onSaveSemPatch({ deadlines: next });
  };

  const clearCompleted = async () => {
    onVibrate?.();
    const next = deadlineList.filter((d) => !d.done);
    await onSaveSemPatch({ deadlines: next });
    setShowCompleted(false);
  };

  const getCountdownBadge = (isoDate) => {
    const diff = diffDaysISO(todayISO, isoDate);
    if (diff < 0) {
      return {
        text: `${Math.abs(diff)}d late`,
        urgent: true,
        pillClass: "bg-rose-500/15 border border-rose-500/30 text-rose-500",
      };
    }
    if (diff === 0) {
      return {
        text: "TODAY",
        urgent: true,
        pillClass: "bg-rose-500/15 border border-rose-500/30 text-rose-500",
      };
    }
    if (diff === 1) {
      return {
        text: "1d left",
        urgent: true,
        pillClass: "bg-amber-500/15 border border-amber-500/30 text-amber-500",
      };
    }
    if (diff === 2) {
      return {
        text: "2d left",
        urgent: true,
        pillClass: "bg-amber-500/15 border border-amber-500/25 text-amber-500",
      };
    }
    if (diff <= 7) {
      return {
        text: `${diff}d left`,
        urgent: false,
        pillClass: "bg-sky-500/15 border border-sky-500/25 text-sky-400",
      };
    }
    return {
      text: `${diff}d`,
      urgent: false,
      pillClass: "glass-input text-theme-sub",
    };
  };

  const renderVerdictRow = (verdict) => {
    const toneClass =
      verdict.tone === "danger"
        ? "bg-rose-500/15 border-rose-500/30 text-rose-500"
        : verdict.tone === "warn"
        ? "bg-amber-500/15 border-amber-500/30 text-amber-500"
        : verdict.tone === "safe"
        ? "bg-emerald-500/15 border-emerald-500/25 text-emerald-500"
        : "glass-input border-transparent text-theme-sub";

    return (
      <div
        className={`rounded-2xl px-3.5 py-2.5 border flex items-center justify-between gap-2 ${toneClass}`}
      >
        <span className="text-xs font-semibold truncate">{verdict.label}</span>
        {verdict.pctText && (
          <span className="text-[11px] font-mono font-bold shrink-0">
            {verdict.pctText}
          </span>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* =========================================================
          1. LIVE LECTURE MONITOR (Living Aura + Progress Track)
          ========================================================= */}
      <div
        style={{ borderColor: moodStyle.border }}
        className="soothe-enter glass-card live-monitor-card rounded-[28px] p-5"
      >
        {/* Ambient Moving Liquid Blobs */}
        <div
          className="live-aura-blob live-aura-a"
          style={{ background: moodStyle.blobA }}
          aria-hidden="true"
        />
        <div
          className="live-aura-blob live-aura-b"
          style={{ background: moodStyle.blobB }}
          aria-hidden="true"
        />
        <div className="card-sheen" aria-hidden="true" />

        <div className="relative z-10 space-y-4">
          {/* Top Status Row */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              {monitor.state === "live" ? (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-sky-500/15 border border-sky-500/30 text-[10px] font-mono font-bold tracking-wider text-sky-400">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-sky-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-sky-400" />
                  </span>
                  LIVE NOW
                </span>
              ) : monitor.state === "up_next" ? (
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-mono font-bold tracking-wider ${moodStyle.pillClass}`}
                >
                  <Clock size={11} />
                  IN {formatDuration(monitor.minsUntil).toUpperCase()}
                </span>
              ) : monitor.state === "ese_locked" ? (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/25 text-[10px] font-mono font-bold tracking-wider text-emerald-500">
                  <Lock size={10} />
                  ESE MODE
                </span>
              ) : monitor.state === "no_timetable" ? (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full glass-input text-[10px] font-mono uppercase tracking-wider text-theme-sub">
                  <Sparkles size={11} />
                  LECTURE RADAR
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full glass-input text-[10px] font-mono uppercase tracking-wider text-theme-sub">
                  {monitor.state === "holiday" ? (
                    <CalendarOff size={11} />
                  ) : (
                    <Clock size={11} />
                  )}
                  {monitor.state === "weekend"
                    ? `WEEKEND · ${todayKey}`
                    : monitor.state === "holiday"
                    ? "HOLIDAY"
                    : "ALL DONE TODAY"}
                </span>
              )}

              {streakDays > 0 && (
                <span className="inline-flex items-center gap-0.5 px-2 py-1 rounded-full bg-amber-500/15 text-amber-500 text-[10px] font-mono font-semibold shrink-0">
                  <Flame size={10} className="fill-current" />
                  {streakDays}d
                </span>
              )}
            </div>

            <span className="text-[11px] font-mono text-theme-sub shrink-0">
              {todayKey} · {formatShortDate(todayISO)}
            </span>
          </div>

          {/* Center Body by Live State */}
          {monitor.state === "live" && (
            <div className="space-y-3.5">
              <div>
                <h2 className="font-display text-2xl font-bold tracking-tight text-theme leading-snug">
                  {monitor.slot.meta?.name || "Lecture"}
                </h2>
                <p className="text-xs font-mono text-theme-sub mt-1">
                  {formatTime12h(monitor.slot.time)} –{" "}
                  {formatTime12h(monitor.slot.endTime24)} ·{" "}
                  {monitor.slot.meta?.mode || "Lecture"}
                </p>
              </div>

              {/* Moving Progress Timeline */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[10px] font-mono text-theme-sub">
                  <span>{formatTime12h(monitor.slot.time)}</span>
                  <span className="text-theme font-semibold">
                    {formatDuration(monitor.minsLeft)} left
                  </span>
                  <span>{formatTime12h(monitor.slot.endTime24)}</span>
                </div>
                <div
                  className="relative h-2 w-full rounded-full overflow-hidden"
                  style={{ backgroundColor: "var(--divider)" }}
                >
                  <div
                    className="live-progress-sheen h-full rounded-full transition-all duration-700"
                    style={{
                      width: `${monitor.progressPct}%`,
                      background: moodStyle.barFill,
                    }}
                  />
                </div>
              </div>

              {renderVerdictRow(monitor.verdict)}

              {monitor.nextAfter && (
                <p className="text-[11px] font-mono text-theme-sub truncate">
                  Next: {formatTime12h(monitor.nextAfter.time)} ·{" "}
                  <span className="text-theme">
                    {monitor.nextAfter.meta?.name || "Class"}
                  </span>
                </p>
              )}
            </div>
          )}

          {monitor.state === "up_next" && (
            <div className="space-y-3.5">
              <div>
                <p className="text-[11px] font-mono uppercase tracking-wider text-theme-muted">
                  Up Next
                </p>
                <h2 className="font-display text-2xl font-bold tracking-tight text-theme leading-snug mt-0.5">
                  {monitor.slot.meta?.name || "Lecture"}
                </h2>
                <p className="text-xs font-mono text-theme-sub mt-1">
                  Starts {formatTime12h(monitor.slot.time)} ·{" "}
                  {monitor.slot.meta?.mode || "Lecture"} ·{" "}
                  {monitor.remainingCount}{" "}
                  {monitor.remainingCount === 1 ? "class" : "classes"} left today
                </p>
              </div>

              {renderVerdictRow(monitor.verdict)}
            </div>
          )}

          {monitor.state === "ese_locked" && (
            <div className="space-y-1.5">
              <h2 className="font-display text-2xl font-bold tracking-tight text-theme">
                Sem {viewingSem} Lectures Over
              </h2>
              <p className="text-xs text-theme-sub leading-relaxed">
                Final attendance is locked. Lock in for your upcoming papers below.
              </p>
            </div>
          )}

          {monitor.state === "no_timetable" && (
            <div className="space-y-3">
              <div>
                <h2 className="font-display text-xl font-bold tracking-tight text-theme">
                  Turn on Live Lecture Radar
                </h2>
                <p className="text-xs text-theme-sub mt-1 leading-relaxed">
                  Add your Mon–Fri timetable once and Home will track your ongoing
                  lecture, countdowns, and bunk margin automatically.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab("attendance")}
                className="inline-flex items-center gap-1.5 px-4 h-10 rounded-full btn-primary text-xs font-semibold cursor-pointer active:scale-95 transition"
              >
                Setup Timetable <ChevronRight size={14} />
              </button>
            </div>
          )}

          {(monitor.state === "done_today" ||
            monitor.state === "weekend" ||
            monitor.state === "holiday") && (
            <div className="space-y-2.5">
              {monitor.nextDay ? (
                <>
                  <div>
                    <p className="text-[11px] font-mono uppercase tracking-wider text-theme-muted">
                      Next Class Day · {monitor.nextDay.label}
                    </p>
                    <h2 className="font-display text-2xl font-bold tracking-tight text-theme mt-0.5">
                      {monitor.nextDay.slots.length}{" "}
                      {monitor.nextDay.slots.length === 1 ? "class" : "classes"} ·{" "}
                      {formatTime12h(monitor.nextDay.slots[0].time)}
                    </h2>
                    <p className="text-xs text-theme-sub mt-1 truncate">
                      First up:{" "}
                      <span className="text-theme font-medium">
                        {monitor.nextDay.slots[0].meta?.name || "Lecture"}
                      </span>
                    </p>
                  </div>
                  {renderVerdictRow(
                    getBunkVerdict(subjectStats[monitor.nextDay.slots[0].courseCode])
                  )}
                </>
              ) : (
                <div>
                  <h2 className="font-display text-xl font-bold text-theme">
                    Clear schedule ahead
                  </h2>
                  <p className="text-xs text-theme-sub mt-1">
                    No upcoming lectures found in your Mon–Fri timetable.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Tap-to-Peek Expandable Day Timeline */}
          {monitor.timelineSlots.length > 0 && (
            <div className="pt-2 border-t border-theme">
              <button
                type="button"
                onClick={() => {
                  onVibrate?.();
                  setTimelineOpen((o) => !o);
                }}
                className="w-full flex items-center justify-between text-[11px] font-mono text-theme-sub hover:text-theme cursor-pointer transition"
              >
                <span>
                  {timelineOpen ? "Hide" : "Peek"} {monitor.timelineTitle} (
                  {monitor.timelineSlots.length})
                </span>
                <ChevronDown
                  size={14}
                  className={`transition-transform duration-300 ${
                    timelineOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              <div className={`inline-expand-wrap ${timelineOpen ? "is-open" : ""}`}>
                <div className="inline-expand-inner">
                  <div className="pt-3 space-y-2">
                    {monitor.timelineSlots.map((slot) => {
                      const isLiveSlot =
                        monitor.state === "live" && monitor.slot?.id === slot.id;
                      const isPastToday =
                        (monitor.state === "live" || monitor.state === "up_next") &&
                        nowMinutes >= slot.endMin;
                      const v = getBunkVerdict(subjectStats[slot.courseCode]);

                      return (
                        <div
                          key={slot.id}
                          className={`rounded-xl px-3 py-2 flex items-center justify-between gap-2 text-xs ${
                            isLiveSlot
                              ? "bg-sky-500/12 border border-sky-500/25"
                              : "glass-input"
                          } ${isPastToday ? "opacity-50" : ""}`}
                        >
                          <div className="min-w-0 flex items-center gap-2.5">
                            <span
                              className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                                isLiveSlot
                                  ? "bg-sky-400 animate-pulse"
                                  : isPastToday
                                  ? "bg-zinc-500"
                                  : "bg-emerald-500/70"
                              }`}
                            />
                            <div className="min-w-0">
                              <p className="font-semibold text-theme truncate">
                                {slot.meta?.name || "Subject"}
                              </p>
                              <p className="text-[10px] font-mono text-theme-muted">
                                {formatTime12h(slot.time)} · {slot.meta?.mode || "Theory"}
                              </p>
                            </div>
                          </div>

                          <span
                            className={`text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full shrink-0 ${
                              v.tone === "danger"
                                ? "bg-rose-500/15 text-rose-500"
                                : v.tone === "warn"
                                ? "bg-amber-500/15 text-amber-500"
                                : v.tone === "safe"
                                ? "bg-emerald-500/15 text-emerald-500"
                                : "text-theme-muted"
                            }`}
                          >
                            {v.short}
                          </span>
                        </div>
                      );
                    })}

                    <button
                      type="button"
                      onClick={() => onNavigateTab("attendance")}
                      className="w-full pt-1 text-right text-[11px] font-mono text-emerald-500 inline-flex items-center justify-end gap-0.5 cursor-pointer"
                    >
                      Open full check-in <ChevronRight size={12} />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* =========================================================
          2. T-MINUS (Deadlines, Exams & Submissions Tracker)
          ========================================================= */}
      <div className="soothe-enter space-y-3">
        <div className="flex items-center justify-between px-1 gap-2">
          <div className="flex items-center gap-2">
            <h2 className="font-display text-base font-semibold text-theme">
              T-Minus
            </h2>
            {activeDeadlines.length > 0 && (
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full glass-input text-theme-sub">
                {activeDeadlines.length}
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
            className="inline-flex items-center gap-1 px-3 h-8 rounded-full btn-primary text-xs font-semibold cursor-pointer active:scale-95 transition"
          >
            <Plus size={13} />
            <span>Add</span>
          </button>
        </div>

        {activeDeadlines.length === 0 ? (
          <button
            type="button"
            onClick={() => {
              onVibrate?.();
              setEditingItem(null);
              setModalOpen(true);
            }}
            className="w-full glass-card glass-card-interactive rounded-[24px] p-6 text-center space-y-2 cursor-pointer active:scale-[0.99]"
          >
            <div className="w-10 h-10 rounded-full glass-input text-theme-sub flex items-center justify-center mx-auto">
              <Calendar size={17} />
            </div>
            <p className="text-sm font-semibold text-theme">
              Nothing on the clock
            </p>
            <p className="text-xs text-theme-sub max-w-[240px] mx-auto leading-relaxed">
              Drop your upcoming MSE/ESE dates, viva slots, or submissions here so
              nothing gets lost in class chats.
            </p>
          </button>
        ) : (
          <div className="space-y-2">
            {activeDeadlines.map((item) => {
              const badge = getCountdownBadge(item.date);
              const linkedSub = item.courseCode ? courseMap[item.courseCode] : null;

              return (
                <div
                  key={item.id}
                  className="glass-card glass-card-interactive rounded-2xl px-3.5 py-3.5 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => toggleDeadlineDone(item.id)}
                      aria-label="Mark completed"
                      className="w-7 h-7 rounded-full glass-input hover:border-emerald-500/60 flex items-center justify-center text-transparent hover:text-emerald-500 shrink-0 cursor-pointer active:scale-90 transition"
                    >
                      <Check size={13} />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        onVibrate?.();
                        setEditingItem(item);
                        setModalOpen(true);
                      }}
                      className="min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-1.5">
                        {badge.urgent && (
                          <span className="relative flex h-1.5 w-1.5 shrink-0">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75" />
                            <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-rose-500" />
                          </span>
                        )}
                        <p className="text-sm font-semibold text-theme truncate">
                          {item.title}
                        </p>
                      </div>

                      <div className="flex items-center flex-wrap gap-1.5 mt-1 text-[10px] font-mono text-theme-sub">
                        <span className="px-1.5 py-0.5 rounded-md glass-input text-theme-sub">
                          {item.category || "Task"}
                        </span>
                        <span>{formatShortDate(item.date)}</span>
                        {linkedSub && (
                          <span className="inline-flex items-center gap-1 truncate max-w-[130px] text-theme-muted">
                            <BookOpen size={9} className="shrink-0" />
                            <span className="truncate">{linkedSub.name}</span>
                          </span>
                        )}
                      </div>
                    </button>
                  </div>

                  <span
                    className={`text-[11px] font-mono font-bold px-2.5 py-1 rounded-full shrink-0 ${badge.pillClass}`}
                  >
                    {badge.text}
                  </span>
                </div>
              );
            })}
          </div>
        )}

        {/* Collapsible Completed Deadlines */}
        {completedDeadlines.length > 0 && (
          <div className="space-y-2 pt-1">
            <div className="flex items-center justify-between px-1">
              <button
                type="button"
                onClick={() => {
                  onVibrate?.();
                  setShowCompleted((s) => !s);
                }}
                className="inline-flex items-center gap-1 text-[11px] font-mono text-theme-muted hover:text-theme cursor-pointer transition"
              >
                <span>Completed ({completedDeadlines.length})</span>
                <ChevronDown
                  size={12}
                  className={`transition-transform duration-200 ${
                    showCompleted ? "rotate-180" : ""
                  }`}
                />
              </button>

              {showCompleted && (
                <button
                  type="button"
                  onClick={clearCompleted}
                  className="text-[11px] font-mono text-rose-500 cursor-pointer"
                >
                  Clear done
                </button>
              )}
            </div>

            {showCompleted && (
              <div className="space-y-1.5">
                {completedDeadlines.map((item) => (
                  <div
                    key={item.id}
                    className="glass-card opacity-60 rounded-2xl px-3.5 py-3 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => toggleDeadlineDone(item.id)}
                        className="w-7 h-7 rounded-full bg-emerald-500/20 text-emerald-500 flex items-center justify-center shrink-0 cursor-pointer"
                        aria-label="Undo completed"
                      >
                        <Check size={13} />
                      </button>
                      <p className="text-xs font-medium text-theme-sub line-through truncate">
                        {item.title}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onVibrate?.();
                        deleteDeadline(item.id);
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

      {/* Quick-Add / Edit T-Minus Sheet */}
      <TMinusModal
        open={modalOpen}
        todayISO={todayISO}
        subjects={subjects}
        editingItem={editingItem}
        onSave={saveDeadline}
        onDelete={deleteDeadline}
        onClose={() => {
          setModalOpen(false);
          setEditingItem(null);
        }}
        onVibrate={onVibrate}
      />
    </div>
  );
}