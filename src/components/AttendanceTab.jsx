import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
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
  ChevronDown,
  SlidersHorizontal,
  RotateCcw,
} from "lucide-react";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const ALL_WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const CAL_HEADERS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];
const QUICK_SLOTS = [
  { value: "08:00", label: "8:00 AM" },
  { value: "09:00", label: "9:00 AM" },
  { value: "11:15", label: "11:15 AM" },
  { value: "13:45", label: "1:45 PM" },
  { value: "15:45", label: "3:45 PM" },
];
const HOURS_12 = [8, 9, 10, 11, 12, 1, 2, 3, 4, 5, 6, 7];
const MINUTES_LIST = ["00", "15", "30", "45"];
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
  return ALL_WEEKDAYS[parseISO(isoDate).getDay()];
}

function isWeekendKey(dk) {
  return dk === "Sun";
}

function getDefaultEditDay() {
  const k = getDayKey(getTodayISO());
  return isWeekendKey(k) ? "Mon" : k;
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

function formatTime12h(time24) {
  if (!time24 || !time24.includes(":")) return time24 || "";
  const [hStr, mStr] = time24.split(":");
  const h = Number(hStr);
  const m = mStr.padStart(2, "0");
  const period = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${m} ${period}`;
}

function parseTime12h(time24) {
  const [hStr = "09", mStr = "00"] = (time24 || "09:00").split(":");
  const h = Number(hStr);
  return {
    hour: h % 12 === 0 ? 12 : h % 12,
    minute: mStr.padStart(2, "0"),
    period: h >= 12 ? "PM" : "AM",
  };
}

function toTime24h(hour12, minute, period) {
  let h = Number(hour12) % 12;
  if (period === "PM") h += 12;
  return `${String(h).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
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

function summarizeDayLog(dLog, activeSlotIds, isCollegeHoliday = false) {
  if (isCollegeHoliday || dLog?.__holiday) {
    return {
      present: 0,
      absent: 0,
      cancelled: 0,
      holiday: true,
      collegeHoliday: Boolean(isCollegeHoliday),
    };
  }
  if (!dLog) {
    return { present: 0, absent: 0, cancelled: 0, holiday: false, collegeHoliday: false };
  }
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
  return { present, absent, cancelled, holiday: false, collegeHoliday: false };
}


function GlassSubjectPickerModal({
  open,
  subjects,
  value,
  onSelect,
  onClose,
  onVibrate,
}) {
  const [modeFilter, setModeFilter] = useState("All");
  const sheetRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    setModeFilter("All");
    if (sheetRef.current) {
      gsap.fromTo(
        sheetRef.current,
        { y: 28, opacity: 0.4 },
        { y: 0, opacity: 1, duration: 0.3, ease: "power3.out", clearProps: "transform" }
      );
    }
  }, [open]);

  if (!open || typeof document === "undefined") return null;

  const modes = ["All", ...Array.from(new Set(subjects.map((s) => s.mode).filter(Boolean)))];
  const filtered =
    modeFilter === "All" ? subjects : subjects.filter((s) => s.mode === modeFilter);

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4">
      <div
        onClick={onClose}
        className="fixed inset-0 backdrop-blur-md"
        style={{ background: "var(--backdrop-scrim)" }}
      />

      <div
        ref={sheetRef}
        className="glass-sheet relative z-10 w-full max-w-[400px] rounded-t-[28px] sm:rounded-[28px] p-5 pb-6 space-y-3.5 border border-[var(--sheet-border)]"
      >
        <div className="flex justify-center sm:hidden -mt-1.5">
          <div
            className="w-10 h-1 rounded-full opacity-25"
            style={{ backgroundColor: "var(--text-primary)" }}
          />
        </div>

        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-[10px] font-mono uppercase tracking-wider text-theme-muted">
              Timetable Slot
            </p>
            <h3 className="font-display text-lg font-bold text-theme mt-0.5">
              Select Subject
            </h3>
          </div>
          <button
            type="button"
            onClick={() => {
              onVibrate?.();
              onClose();
            }}
            className="w-9 h-9 rounded-full glass-input flex items-center justify-center text-theme-sub hover:text-theme cursor-pointer active:scale-90 transition"
            aria-label="Close"
          >
            <X size={15} />
          </button>
        </div>

        {modes.length > 2 && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {modes.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  onVibrate?.();
                  setModeFilter(m);
                }}
                className={`px-3 h-8 rounded-full text-[11px] font-semibold cursor-pointer shrink-0 transition ${modeFilter === m ? "btn-primary" : "glass-input text-theme-sub"
                  }`}
              >
                {m}
              </button>
            ))}
          </div>
        )}

        <div className="max-h-[52vh] overflow-y-auto space-y-1.5 pr-0.5">
          {filtered.map((s) => {
            const isSelected = s.code === value;
            return (
              <button
                key={s.code}
                type="button"
                onClick={() => {
                  onVibrate?.();
                  onSelect(s.code);
                  onClose();
                }}
                style={
                  isSelected
                    ? {
                      background: "rgba(16, 185, 129, 0.12)",
                      borderColor: "rgba(16, 185, 129, 0.35)",
                    }
                    : undefined
                }
                className={`w-full rounded-2xl px-3.5 py-3 flex items-center justify-between gap-3 text-left cursor-pointer active:scale-[0.98] transition ${isSelected ? "border" : "glass-input hover:opacity-95"
                  }`}
              >
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-theme truncate">{s.name}</p>
                  <p className="text-[10px] font-mono text-theme-muted mt-0.5">
                    {s.mode || "Subject"}
                  </p>
                </div>

                {isSelected ? (
                  <span className="w-6 h-6 rounded-full bg-emerald-500 text-white flex items-center justify-center shrink-0">
                    <Check size={13} />
                  </span>
                ) : (
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full glass-card text-theme-muted shrink-0">
                    {s.mode}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>,
    document.body
  );
}

function GlassTimePickerModal({ open, value, onChange, onClose, onVibrate }) {
  const sheetRef = useRef(null);

  useEffect(() => {
    if (!open || !sheetRef.current) return;
    gsap.fromTo(
      sheetRef.current,
      { y: 24, opacity: 0.4 },
      { y: 0, opacity: 1, duration: 0.28, ease: "power3.out", clearProps: "transform" }
    );
  }, [open]);

  if (!open || typeof document === "undefined") return null;

  const parsed = parseTime12h(value);

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4">
      <div
        onClick={onClose}
        className="fixed inset-0 backdrop-blur-md"
        style={{ background: "var(--backdrop-scrim)" }}
      />

      <div
        ref={sheetRef}
        className="glass-sheet relative z-10 w-full max-w-[360px] rounded-t-[28px] sm:rounded-[28px] p-5 pb-6 space-y-4 border border-[var(--sheet-border)]"
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-[10px] font-mono uppercase tracking-wider text-theme-muted">
              Custom Timing
            </p>
            <h3 className="font-display text-2xl font-bold tabular-nums text-theme mt-0.5">
              {formatTime12h(value)}
            </h3>
          </div>

          <div className="flex items-center gap-1 p-1 rounded-full glass-input">
            {["AM", "PM"].map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => {
                  onVibrate?.();
                  onChange(toTime24h(parsed.hour, parsed.minute, p));
                }}
                className={`px-3 h-8 rounded-full text-xs font-mono font-bold cursor-pointer transition ${parsed.period === p ? "btn-primary" : "text-theme-sub"
                  }`}
              >
                {p}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <span className="text-[10px] font-mono uppercase tracking-wider text-theme-muted">
            Hour
          </span>
          <div className="grid grid-cols-4 gap-1.5">
            {HOURS_12.map((h) => (
              <button
                key={h}
                type="button"
                onClick={() => {
                  onVibrate?.();
                  onChange(toTime24h(h, parsed.minute, parsed.period));
                }}
                className={`h-10 rounded-xl text-xs font-mono font-bold cursor-pointer active:scale-95 transition ${parsed.hour === h ? "btn-primary" : "glass-input text-theme"
                  }`}
              >
                {h}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <span className="text-[10px] font-mono uppercase tracking-wider text-theme-muted">
            Minute
          </span>
          <div className="grid grid-cols-4 gap-1.5">
            {MINUTES_LIST.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  onVibrate?.();
                  onChange(toTime24h(parsed.hour, m, parsed.period));
                }}
                className={`h-10 rounded-xl text-xs font-mono font-bold cursor-pointer active:scale-95 transition ${parsed.minute === m ? "btn-primary" : "glass-input text-theme"
                  }`}
              >
                :{m}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            onVibrate?.();
            onClose();
          }}
          className="w-full h-11 rounded-full btn-primary text-xs font-semibold cursor-pointer active:scale-[0.98] transition"
        >
          Done
        </button>
      </div>
    </div>,
    document.body
  );
}

function GlassCalendarModal({
  open,
  title,
  value,
  todayISO,
  logs,
  activeSlotIds,
  collegeHolidayMap = {},
  allowClear = false,
  onSelect,
  onClear,
  onClose,
  onVibrate,
}) {
  const initialDate = value ? parseISO(value) : parseISO(todayISO);
  const [viewYear, setViewYear] = useState(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialDate.getMonth());

  useEffect(() => {
    if (!open) return;
    const base = value ? parseISO(value) : parseISO(todayISO);
    setViewYear(base.getFullYear());
    setViewMonth(base.getMonth());
  }, [open, value, todayISO]);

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
    const dow = dObj.getDay();
    cells.push({
      day,
      iso,
      isWeekend: dow === 0,
      isToday: iso === todayISO,
      isSelected: iso === value,
      summary: summarizeDayLog(logs?.[iso], activeSlotIds, Boolean(collegeHolidayMap[iso])),
    });
  }

  const shiftMonth = (delta) => {
    onVibrate?.();
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  };

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4">
      <div
        onClick={onClose}
        className="fixed inset-0 backdrop-blur-md"
        style={{ background: "var(--backdrop-scrim)" }}
      />

      <div className="glass-sheet relative z-10 w-full max-w-[360px] rounded-[28px] p-5 space-y-4 border border-[var(--sheet-border)]">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[10px] font-mono uppercase tracking-wider text-theme-muted">
              {title}
            </p>
            <h3 className="font-display text-lg font-bold text-theme mt-0.5">
              {monthLabel}
            </h3>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              className="w-9 h-9 rounded-full glass-input flex items-center justify-center text-theme cursor-pointer active:scale-90 transition"
              aria-label="Previous month"
            >
              <ChevronLeft size={15} />
            </button>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              className="w-9 h-9 rounded-full glass-input flex items-center justify-center text-theme cursor-pointer active:scale-90 transition"
              aria-label="Next month"
            >
              <ChevronRight size={15} />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1 text-center">
          {CAL_HEADERS.map((h, i) => (
            <span
              key={h}
              className={`text-[10px] font-mono py-1 ${i >= 6 ? "text-theme-muted opacity-55" : "text-theme-sub"
                }`}
            >
              {h}
            </span>
          ))}

          {cells.map((cell, idx) => {
            if (!cell) return <span key={`empty-${idx}`} className="h-10" />;

            const dotColor = cell.summary.collegeHoliday
              ? "bg-indigo-400"
              : cell.summary.holiday
                ? "bg-amber-400"
                : cell.summary.present > 0
                  ? "bg-emerald-500"
                  : cell.summary.absent > 0
                    ? "bg-rose-500"
                    : cell.summary.cancelled > 0
                      ? "bg-zinc-400"
                      : "";

            return (
              <button
                key={cell.iso}
                type="button"
                onClick={() => {
                  onVibrate?.();
                  onSelect(cell.iso);
                  onClose();
                }}
                className={`h-10 rounded-xl flex flex-col items-center justify-center gap-0.5 text-xs font-mono cursor-pointer active:scale-90 transition ${cell.isSelected
                  ? "btn-primary font-bold"
                  : cell.isToday
                    ? "glass-input text-theme font-bold border border-emerald-500/45"
                    : cell.isWeekend
                      ? "text-theme-muted opacity-45 hover:opacity-80"
                      : "text-theme hover:bg-white/5"
                  }`}
              >
                <span className="leading-none">{cell.day}</span>
                <span
                  className={`w-1 h-1 rounded-full ${dotColor || "opacity-0"}`}
                />
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-theme gap-2">
          {allowClear ? (
            <button
              type="button"
              onClick={() => {
                onVibrate?.();
                onClear?.();
                onClose();
              }}
              className="px-3.5 h-9 rounded-full glass-input text-xs font-semibold text-theme-sub cursor-pointer"
            >
              Clear
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                onVibrate?.();
                onSelect(todayISO);
                onClose();
              }}
              className="px-3.5 h-9 rounded-full glass-input text-xs font-semibold text-emerald-500 cursor-pointer"
            >
              Jump to Today
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              onVibrate?.();
              onClose();
            }}
            className="px-4 h-9 rounded-full btn-primary text-xs font-semibold cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}

export default function AttendanceTab({
  subjects,
  timetable,
  attendanceLogs,
  attendanceMeta,
  viewingSem,
  collegeHolidays = [],
  onSaveSemPatch,
  onVibrate,
}) {
  const todayISO = getTodayISO();
  const [subTab, setSubTab] = useState("today");
  const [selectedDate, setSelectedDate] = useState(todayISO);
  const [editDay, setEditDay] = useState(getDefaultEditDay);
  const [termOpen, setTermOpen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [calendarMode, setCalendarMode] = useState(null);
  const [subjectPickerOpen, setSubjectPickerOpen] = useState(false);
  const [timePickerOpen, setTimePickerOpen] = useState(false);
  const [newCourse, setNewCourse] = useState(subjects[0]?.code || "");
  const [newTime, setNewTime] = useState("09:00");
  const [pulsingKey, setPulsingKey] = useState("");
  const panelRef = useRef(null);
  const prevSubTabIdxRef = useRef(0);
  const pulseTimerRef = useRef(null);
  const resetTimerRef = useRef(null);

  const safeTimetable = timetable || {};
  const logs = attendanceLogs || {};
  const meta = attendanceMeta || {};
  const startDate = meta.startDate || "";
  const lecturesEnded = Boolean(meta.lecturesEnded);
  const collegeHolidayMap = useMemo(() => {
    const map = {};
    (collegeHolidays || []).forEach((h) => {
      if (h?.date) map[h.date] = h.title || "College Holiday";
    });
    return map;
  }, [collegeHolidays]);


  // Active slot IDs in current Mon–Fri timetable (prevents deleted/ghost slots from affecting stats)
const courseMap = useMemo(
    () => Object.fromEntries(subjects.map((s) => [s.code, s])),
    [subjects]
  );
  const activeSlotIds = useMemo(() => {
    const ids = new Set();
    DAYS.forEach((d) => {
      (safeTimetable[d] || []).forEach((s) => {
        if (courseMap[s.courseCode]) ids.add(s.id);
      });
    });
    return ids;
  }, [safeTimetable, courseMap]);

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
    if (!termOpen) setConfirmReset(false);
  }, [termOpen]);

  useEffect(() => {
    if (!panelRef.current) return;
    const nextIdx = SUB_TABS.findIndex((t) => t.id === subTab);
    const dir = nextIdx >= prevSubTabIdxRef.current ? 1 : -1;
    prevSubTabIdxRef.current = nextIdx;

    gsap.killTweensOf(panelRef.current);
    gsap.fromTo(
      panelRef.current,
      { opacity: 0, x: dir * 20, filter: "blur(3px)" },
      {
        opacity: 1,
        x: 0,
        filter: "blur(0px)",
        duration: 0.34,
        ease: "power3.out",
        clearProps: "transform,filter",
      }
    );
  }, [subTab]);

  useEffect(() => {
    return () => {
      if (pulseTimerRef.current) clearTimeout(pulseTimerRef.current);
      if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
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

  const handleResetLogs = async () => {
    onVibrate?.();
    if (!confirmReset) {
      setConfirmReset(true);
      if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
      resetTimerRef.current = setTimeout(() => setConfirmReset(false), 3500);
      return;
    }
    if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
    setConfirmReset(false);
    await onSaveSemPatch({ attendanceLogs: {} });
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

    const cleanedLogs = {};
    Object.entries(logs).forEach(([dateKey, dLog]) => {
      if (!dLog) return;
      const nextDayLog = { ...dLog };
      delete nextDayLog[slotId];
      const hasRemaining = Object.entries(nextDayLog).some(
        ([k, v]) =>
          (k === "__holiday" && Boolean(v)) || (k !== "__holiday" && Boolean(v?.status))
      );
      if (hasRemaining) cleanedLogs[dateKey] = nextDayLog;
    });

    await onSaveSemPatch({
      timetable: { ...safeTimetable, [day]: updatedDay },
      attendanceLogs: cleanedLogs,
    });
  };

  const dayKey = getDayKey(selectedDate);
  const isSelectedWeekend = isWeekendKey(dayKey);
  const todaysSlots = isSelectedWeekend
  ? []
  : (safeTimetable[dayKey] || []).filter((s) => Boolean(courseMap[s.courseCode]));
  const dayLog = logs[selectedDate] || {};
  const collegeHolidayTitle = collegeHolidayMap[selectedDate] || "";
  const isCollegeHoliday = Boolean(collegeHolidayTitle);
  const isHoliday = Boolean(dayLog.__holiday || isCollegeHoliday);

  const isBeforeStart = Boolean(startDate && selectedDate < startDate);

  const pendingSlots = todaysSlots.filter((slot) => !dayLog[slot.id]?.status);
  const markedSlots = todaysSlots
    .filter((slot) => Boolean(dayLog[slot.id]?.status))
    .sort((a, b) => a.time.localeCompare(b.time));

  const markSlot = async (slot, status) => {
    if (lecturesEnded || isCollegeHoliday) return;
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

  // Per-Subject + Overall Stats (active timetable slots only + respecting Sem Start Date)
  const { subjectStats, totalAttended, totalConducted } = useMemo(() => {
    const stats = {};
    subjects.forEach((s) => {
      stats[s.code] = { ...s, attended: 0, conducted: 0 };
    });

    let att = 0;
    let cond = 0;

    Object.entries(logs).forEach(([dateKey, dLog]) => {
      if (!dLog || dLog.__holiday || collegeHolidayMap[dateKey]) return;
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

    return { subjectStats: stats, totalAttended: att, totalConducted: cond };
  }, [subjects, logs, startDate, activeSlotIds, collegeHolidayMap]);

  const loggedSubjectList = Object.values(subjectStats).filter((s) => s.conducted > 0);
  const safeSubjectList = loggedSubjectList.filter(
    (s) => (s.attended / s.conducted) * 100 >= 75
  );
  const riskSubjectList = loggedSubjectList.filter(
    (s) => (s.attended / s.conducted) * 100 < 75
  );

  // Smart Streak: Min 1 lecture attended per Mon–Fri class day (Sat, Sun, Holidays & Cancelled skipped)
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
      const summary = summarizeDayLog(
        logs[cursor],
        activeSlotIds,
        Boolean(collegeHolidayMap[cursor])
      );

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

     const hasClasses = (safeTimetable[dk] || []).some((s) =>
  Boolean(courseMap[s.courseCode])
);
      if (cursor === todayISO || !hasClasses) {
        cursor = addDaysISO(cursor, -1);
        continue;
      }

      break;
    }

    return count;
  }, [logs, safeTimetable, startDate, todayISO, activeSlotIds, collegeHolidayMap]);

  const overallPct =
    totalConducted > 0 ? ((totalAttended / totalConducted) * 100).toFixed(1) : null;

  const getSubjectInsight = (att, cond) => {
    if (cond === 0) return { text: "No classes yet", pill: "No data", safe: true };
    const pct = (att / cond) * 100;
    if (pct >= 75) {
      const canSkip = Math.floor(att / 0.75 - cond);
      return {
        text: canSkip > 0 ? `Safe to skip ${canSkip}` : "On 75% border",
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

  const selectedSubjectObj = courseMap[newCourse] || subjects[0] || null;
  const activeSubTabIdx = SUB_TABS.findIndex((t) => t.id === subTab);
  const weekDays = useMemo(() => getWeekDates(selectedDate), [selectedDate]);

  const heroStatusText = lecturesEnded
    ? "Lectures over · Final attendance locked"
    : loggedSubjectList.length === 0
      ? "No classes logged yet"
      : riskSubjectList.length === 0
        ? `All ${loggedSubjectList.length} logged subjects ≥ 75%`
        : riskSubjectList.length === 1
          ? `Below 75%: ${riskSubjectList[0].name}`
          : `${riskSubjectList.length} subjects below 75% · View`;

  const heroIsRisk = !lecturesEnded && riskSubjectList.length > 0;

  const renderSlotCard = (slot, isMarked, idx = 0) => {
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
        key={`${selectedDate}-${slot.id}`}
        style={{ ...cardTint, "--k-i": Math.min(idx, 7) }}
        className={`kinetic-list-item glass-card rounded-2xl p-4 flex items-center justify-between gap-3 transition-all duration-300 ${status === "cancelled" ? "opacity-75" : ""
          }`}
      >
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-theme truncate">
            {metaSub?.name || "Subject"}
          </p>
          <div className="flex items-center flex-wrap gap-1.5 mt-1">
            <span className="text-[11px] font-mono text-theme-sub inline-flex items-center gap-1">
              <Clock size={11} /> {formatTime12h(slot.time)} · {metaSub?.mode || "Lecture"}
            </span>
            {isMarked && (
              <span
                className={`text-[9px] font-mono uppercase px-1.5 py-0.5 rounded-full ${status === "present"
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
            className={`pulse-confirm w-10 h-10 rounded-full flex items-center justify-center cursor-pointer active:scale-90 transition-all duration-200 ${pulsingKey === `${slot.id}_present` ? "is-pulsing" : ""
              } ${status === "present"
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
            className={`pulse-confirm w-10 h-10 rounded-full flex items-center justify-center cursor-pointer active:scale-90 transition-all duration-200 ${pulsingKey === `${slot.id}_absent` ? "is-pulsing" : ""
              } ${status === "absent"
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
            className={`pulse-confirm w-10 h-10 rounded-full flex items-center justify-center cursor-pointer active:scale-90 transition-all duration-200 ${pulsingKey === `${slot.id}_cancelled` ? "is-pulsing" : ""
              } ${status === "cancelled"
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
      {/* Per-Subject Safe Hero Card + Streak + Term Lock */}
      <div
        style={{
          borderColor: heroIsRisk
            ? "rgba(244, 63, 94, 0.26)"
            : "rgba(16, 185, 129, 0.24)",
          "--att-c1": heroIsRisk
            ? "rgba(244, 63, 94, 0.24)"
            : "rgba(16, 185, 129, 0.24)",
          "--att-c2": heroIsRisk
            ? "rgba(251, 113, 133, 0.16)"
            : "rgba(20, 184, 166, 0.18)",
        }}
        className="glass-card hero-live-surface rounded-[26px] p-5"
      >
        <div className="hero-att-pulse-1" aria-hidden="true" />
        <div className="hero-att-pulse-2" aria-hidden="true" />
        <div className="relative z-10 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="reveal-mask">
                <div
                  key={`${viewingSem}-${safeSubjectList.length}-${loggedSubjectList.length}`}
                  className="reveal-mask-inner items-baseline gap-1.5"
                >
                  {loggedSubjectList.length === 0 ? (
                    <span className="font-display text-5xl font-bold tabular-nums tracking-tight text-theme">
                      --
                    </span>
                  ) : (
                    <>
                      <span
                        className={`font-display text-5xl font-bold tabular-nums tracking-tight ${riskSubjectList.length === 0 ? "text-theme" : "text-rose-500"
                          }`}
                      >
                        {safeSubjectList.length}
                      </span>
                      <span className="font-display text-2xl font-bold text-theme-sub">
                        /{loggedSubjectList.length}
                      </span>
                      <span className="text-xs font-mono text-theme-sub ml-0.5">
                        safe
                      </span>
                    </>
                  )}
                </div>
              </div>
              <p className="text-[11px] font-mono text-theme-muted mt-1">
                {overallPct === null
                  ? "0 classes logged"
                  : `Avg ${overallPct}% · ${totalAttended}/${totalConducted} classes`}
                {startDate ? ` · since ${formatShortDate(startDate)}` : ""}
              </p>
            </div>

            <div className="flex flex-col items-end gap-2">
              <div
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-mono font-semibold ${streakDays > 0
                  ? "bg-amber-500/15 text-amber-500 border border-amber-500/25"
                  : "glass-input text-theme-muted"
                  }`}
              >
                <Flame size={12} className={streakDays > 0 ? "fill-current" : ""} />
                <span>{streakDays}d streak</span>
              </div>

              <button
                type="button"
                onClick={() => {
                  onVibrate?.();
                  setTermOpen((o) => !o);
                }}
                style={
                  !lecturesEnded && !termOpen
                    ? {
                        borderColor: "color-mix(in srgb, var(--text-primary) 38%, transparent)",
                        boxShadow: "0 0 12px color-mix(in srgb, var(--text-primary) 10%, transparent)",
                      }
                    : undefined
                }
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-mono font-semibold cursor-pointer active:scale-95 transition ${
                  lecturesEnded
                    ? "bg-emerald-500/15 text-emerald-500 border border-emerald-500/40"
                    : termOpen
                      ? "btn-primary"
                      : "glass-input border text-theme hover:opacity-90"
                }`}
              >
                {lecturesEnded ? <Lock size={11} /> : <SlidersHorizontal size={11} />}
                <span>{lecturesEnded ? "ESE Locked" : "Term"}</span>
                <ChevronDown
                  size={11}
                  className={`transition-transform duration-200 ${
                    termOpen ? "rotate-180" : "opacity-75"
                  }`}
                />
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              if (loggedSubjectList.length > 0 && subTab !== "stats") {
                onVibrate?.();
                setSubTab("stats");
              }
            }}
            className={`w-full pt-2.5 border-t border-theme flex items-center justify-between gap-2 text-xs text-left ${loggedSubjectList.length > 0 && subTab !== "stats" ? "cursor-pointer" : ""
              }`}
          >
            <span
              className={`truncate font-medium ${heroIsRisk ? "text-rose-500" : "text-emerald-500"
                }`}
            >
              {heroStatusText}
            </span>
            <span className="font-mono text-theme-muted shrink-0">75% / sub</span>
          </button>

          {/* Inline Term Settings Accordion */}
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
                  <button
                    type="button"
                    onClick={() => {
                      onVibrate?.();
                      setCalendarMode("startDate");
                    }}
                    className="glass-input rounded-xl px-3 h-9 inline-flex items-center gap-1.5 text-[11px] font-mono text-theme shrink-0 cursor-pointer"
                  >
                    <Calendar size={12} className="text-theme-sub" />
                    <span>{startDate ? formatShortDate(startDate) : "Set date"}</span>
                  </button>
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

                <div className="flex items-center justify-between gap-3 pt-2 border-t border-theme">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-theme">Reset Logs</p>
                    <p className="text-[11px] text-theme-sub">
                      Clear all marked attendance for Sem {viewingSem}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleResetLogs}
                    className={`px-3 h-9 rounded-xl inline-flex items-center gap-1.5 text-[11px] font-semibold shrink-0 cursor-pointer transition ${confirmReset
                      ? "bg-rose-500 text-white"
                      : "bg-rose-500/12 border border-rose-500/25 text-rose-500"
                      }`}
                  >
                    <RotateCcw size={12} />
                    <span>{confirmReset ? "Confirm?" : "Reset"}</span>
                  </button>
                </div>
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
            1. CHECK-IN TAB (Mon–Fri Strip + Glass Calendar)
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
                    Final attendance locked —{" "}
                    <strong className="text-theme font-mono">
                      {safeSubjectList.length}/{loggedSubjectList.length}
                    </strong>{" "}
                    subjects ≥ 75%. Focus on ESEs!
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
                        onClick={() => {
                          onVibrate?.();
                          setCalendarMode("checkin");
                        }}
                        className="px-2.5 h-8 rounded-full glass-input flex items-center gap-1.5 text-xs font-mono text-theme cursor-pointer active:scale-95 transition"
                      >
                        <Calendar size={12} className="text-theme-sub" />
                        <span>
                          {selectedDate === todayISO
                            ? `Today · ${formatShortDate(selectedDate)}`
                            : `${dayKey} · ${formatShortDate(selectedDate)}`}
                        </span>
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
                      {!isSelectedWeekend &&
                        (isCollegeHoliday ? (
                          <span className="flex items-center gap-1 px-2.5 h-8 rounded-full text-[11px] font-medium shrink-0 bg-indigo-500/20 text-indigo-400 border border-indigo-500/30">
                            <CalendarOff size={12} />
                            <span>College Off</span>
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={toggleHoliday}
                            className={`pulse-confirm flex items-center gap-1 px-2.5 h-8 rounded-full text-[11px] font-medium shrink-0 cursor-pointer transition-all duration-200 ${pulsingKey === "holiday_toggle" ? "is-pulsing" : ""
                              } ${isHoliday
                                ? "bg-amber-500/20 text-amber-500 border border-amber-500/30"
                                : "glass-input text-theme-sub hover:text-theme"
                              }`}
                          >
                            <CalendarOff size={12} />
                            <span>{isHoliday ? "Holiday" : "Off"}</span>
                          </button>
                        ))}

                    </div>
                  </div>

                  {/* Mon–Fri Pills */}
                  <div className="grid grid-cols-6 gap-1" data-no-swipe>
                    {weekDays.map((w) => {
                      const isSelected = w.iso === selectedDate;
                      const isToday = w.iso === todayISO;
                      const summary = summarizeDayLog(
                        logs[w.iso],
                        activeSlotIds,
                        Boolean(collegeHolidayMap[w.iso])
                      );
                      const dotColor = summary.collegeHoliday
                        ? "bg-indigo-400"
                        : summary.holiday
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
                          className={`rounded-xl py-2 flex flex-col items-center justify-center gap-0.5 cursor-pointer active:scale-95 transition-all ${isSelected
                            ? "btn-primary"
                            : isToday
                              ? "glass-input text-theme border border-emerald-500/40"
                              : "glass-input text-theme-sub"
                            }`}
                        >
                          <span className="text-[10px] font-mono opacity-80">{w.day}</span>
                          <span className="text-xs font-bold tabular-nums">{w.dateNum}</span>
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${dotColor || "opacity-0"
                              }`}
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>

                {isBeforeStart && (
                  <div className="glass-card rounded-2xl px-4 py-2.5 text-[11px] text-amber-500 text-center">
                    Before Sem Start ({formatShortDate(startDate)}) — won't affect your %.
                  </div>
                )}

                {isSelectedWeekend ? (
                  <div className="glass-card rounded-2xl p-8 text-center space-y-1.5">
                    <p className="text-sm font-semibold text-theme">
                      Weekend Off ({dayKey})
                    </p>
                    <p className="text-xs text-theme-sub">
                      Sunday is off — your streak stays safe.
                    </p>
                  </div>
                ) : isHoliday ? (
                  <div className="glass-card rounded-2xl p-8 text-center space-y-1.5">
                    {isCollegeHoliday && (
                      <p className="text-sm font-semibold text-indigo-400">
                        {collegeHolidayTitle}
                      </p>
                    )}
                    <p className="text-xs text-theme-sub">
                      {isCollegeHoliday
                        ? "Official college holiday — streak stays safe and no lectures counted."
                        : "Holiday marked — streak stays safe and no lectures counted."}
                    </p>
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
                        setEditDay(dayKey);
                        setSubTab("timetable");
                      }}
                      className="magnetic-btn px-5 h-11 btn-primary rounded-full text-xs font-semibold cursor-pointer"
                    >
                      Setup {dayKey} Timetable
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {pendingSlots.length > 0 && (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between px-1">
                          <p className="text-xs font-semibold text-theme-sub">
                            Pending ({pendingSlots.length})
                          </p>
                          <button
                            type="button"
                            onClick={markAllAttended}
                            className={`pulse-confirm inline-flex items-center gap-1.5 px-3 h-8 rounded-full bg-emerald-500/15 border border-emerald-500/25 text-emerald-500 text-[11px] font-semibold cursor-pointer active:scale-95 transition ${pulsingKey === "all_present" ? "is-pulsing" : ""
                              }`}
                          >
                            <CheckCheck size={13} />
                            <span>All Attended</span>
                          </button>
                        </div>

                        <div className="space-y-2">
                          {pendingSlots.map((slot, idx) => renderSlotCard(slot, false, idx))}
                        </div>
                      </div>
                    )}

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
                          {markedSlots.map((slot, idx) => renderSlotCard(slot, true, idx))}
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
            2. SUBJECTS TAB (Per-Subject 75% Breakdown)
            ===================================================== */}
        {subTab === "stats" && (
          <div className="space-y-2.5">
            {Object.values(subjectStats).map((s) => {
              const rawPct =
                s.conducted > 0 ? (s.attended / s.conducted) * 100 : null;
              const pctNum =
                rawPct === null ? null : Math.floor(rawPct * 10) / 10;
              const isSafe = rawPct !== null && rawPct >= 75;
              const ins = getSubjectInsight(s.attended, s.conducted);
              const fillWidth =
                rawPct === null ? 0 : Math.min(100, Math.max(0, rawPct));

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
                        className={`font-mono text-lg font-bold leading-none ${pctNum === null
                          ? "text-theme-muted"
                          : isSafe
                            ? "text-theme"
                            : "text-rose-500"
                          }`}
                      >
                        {pctNum === null ? "--" : `${pctNum.toFixed(1)}%`}
                      </span>
                      <span
                        className={`text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full ${pctNum === null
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

                  <div
                    className="relative h-1.5 w-full rounded-full overflow-hidden"
                    style={{ backgroundColor: "var(--divider)" }}
                  >
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${pctNum === null
                        ? "bg-transparent"
                        : isSafe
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
            3. TIMETABLE TAB (Custom Liquid Glass Pickers)
            ===================================================== */}
        {subTab === "timetable" && (
          <div className="space-y-3">
            <div className="grid grid-cols-6 gap-1" data-no-swipe>
              {DAYS.map((d) => {
              const count = (safeTimetable[d] || []).filter((s) =>
                Boolean(courseMap[s.courseCode])
              ).length;
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => {
                    onVibrate?.();
                    setEditDay(d);
                  }}
                  className={`h-9 rounded-full text-[11px] font-semibold whitespace-nowrap cursor-pointer active:scale-95 transition-all duration-200 ${
                    editDay === d ? "btn-primary" : "glass-card text-theme-sub"
                  }`}
                >
                  {d}
                  {count > 0 ? `·${count}` : ""}
                </button>
              );
            })}
            </div>

            <form onSubmit={addSlot} className="glass-card rounded-2xl p-4 space-y-3">
              <div>
                <span className="text-[11px] text-theme-sub block">Subject / Lab</span>
                <button
                  type="button"
                  onClick={() => {
                    onVibrate?.();
                    setSubjectPickerOpen(true);
                  }}
                  className="mt-1.5 w-full glass-input rounded-2xl px-3.5 h-12 flex items-center justify-between gap-2.5 text-left cursor-pointer active:scale-[0.99] transition"
                >
                  <div className="min-w-0 flex items-center gap-2 flex-1">
                    <span className="text-xs font-semibold text-theme truncate">
                      {selectedSubjectObj?.name || "Choose subject"}
                    </span>
                    {selectedSubjectObj?.mode && (
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded-full glass-card text-theme-sub shrink-0">
                        {selectedSubjectObj.mode}
                      </span>
                    )}
                  </div>
                  <ChevronDown size={15} className="text-theme-sub shrink-0" />
                </button>
              </div>

              {/* VIT 12-Hour Quick Slot Chips */}
              <div className="space-y-1.5">
                <span className="text-[11px] text-theme-sub block">Slot Timing</span>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {QUICK_SLOTS.map((slot) => (
                    <button
                      key={slot.value}
                      type="button"
                      onClick={() => {
                        onVibrate?.();
                        setNewTime(slot.value);
                      }}
                      className={`px-3 h-8 rounded-full text-[11px] font-mono font-semibold cursor-pointer transition ${newTime === slot.value
                        ? "btn-primary"
                        : "glass-input text-theme-sub"
                        }`}
                    >
                      {slot.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Custom 12-Hour Glass Time Button + Add Button */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onVibrate?.();
                    setTimePickerOpen(true);
                  }}
                  className="glass-input rounded-full px-3.5 h-11 inline-flex items-center gap-1.5 text-xs font-mono font-semibold text-theme shrink-0 cursor-pointer active:scale-95 transition"
                >
                  <Clock size={13} className="text-theme-sub" />
                  <span>{formatTime12h(newTime)}</span>
                </button>

                <button
                  type="submit"
                  onMouseMove={(e) => attachMagnetic(e.currentTarget, e)}
                  onMouseLeave={(e) => resetMagnetic(e.currentTarget)}
                  className={`magnetic-btn pulse-confirm flex-1 flex items-center justify-center gap-1.5 h-11 btn-primary rounded-full text-xs font-semibold cursor-pointer ${pulsingKey === "add_slot" ? "is-pulsing" : ""
                    }`}
                >
                  <Plus size={14} /> Add to {editDay}
                </button>
              </div>
            </form>

            <div className="space-y-2">
              {(safeTimetable[editDay] || []).filter((s) => Boolean(courseMap[s.courseCode])).length === 0 ? (
                <p className="text-xs text-theme-sub p-6 text-center glass-card rounded-2xl">
                  No classes added for {editDay} yet. Set once — stays saved all semester.
                </p>
              ) : (
               (safeTimetable[editDay] || []).filter((s) => Boolean(courseMap[s.courseCode])).map((slot, idx) => (
                  <div
                    key={`${editDay}-${slot.id}`}
                    style={{ "--k-i": Math.min(idx, 7) }}
                    className="kinetic-list-item glass-card rounded-2xl px-4 py-3.5 flex items-center justify-between text-xs gap-3"
                  >
                    <div className="min-w-0">
                      <span className="font-mono text-theme-sub mr-2.5">
                        {formatTime12h(slot.time)}
                      </span>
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

      {/* Custom Liquid Glass Modals */}
      <GlassSubjectPickerModal
        open={subjectPickerOpen}
        subjects={subjects}
        value={newCourse}
        onSelect={(code) => setNewCourse(code)}
        onClose={() => setSubjectPickerOpen(false)}
        onVibrate={onVibrate}
      />

      <GlassTimePickerModal
        open={timePickerOpen}
        value={newTime}
        onChange={(t) => setNewTime(t)}
        onClose={() => setTimePickerOpen(false)}
        onVibrate={onVibrate}
      />

      <GlassCalendarModal
        open={Boolean(calendarMode)}
        title={calendarMode === "startDate" ? "Sem Start Date" : "Pick Check-In Date"}
        value={calendarMode === "startDate" ? startDate : selectedDate}
        todayISO={todayISO}
        logs={logs}
        activeSlotIds={activeSlotIds}
        collegeHolidayMap={collegeHolidayMap}
        allowClear={calendarMode === "startDate"}
        onSelect={(iso) => {
          if (calendarMode === "startDate") updateMeta({ startDate: iso });
          else setSelectedDate(iso);
        }}
        onClear={() => updateMeta({ startDate: "" })}
        onClose={() => setCalendarMode(null)}
        onVibrate={onVibrate}
      />
    </div>
  );
}