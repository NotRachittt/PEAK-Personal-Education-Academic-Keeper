import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { Plus, Trash2, Check, X, Ban, CalendarOff, Clock } from "lucide-react";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const SUB_TABS = [
  { id: "today", label: "Check-In" },
  { id: "timetable", label: "Timetable" },
  { id: "stats", label: "Subjects" },
];

function getTodayISO() {
  const d = new Date();
  const off = d.getTimezoneOffset();
  return new Date(d.getTime() - off * 60000).toISOString().split("T")[0];
}

function getDayKey(isoDate) {
  const [y, m, d] = isoDate.split("-").map(Number);
  const idx = new Date(y, m - 1, d).getDay();
  return idx === 0 ? "Sun" : DAYS[idx - 1];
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

export default function AttendanceTab({
  subjects,
  timetable,
  attendanceLogs,
  viewingSem,
  onSaveSemPatch,
  onVibrate,
}) {
  const [subTab, setSubTab] = useState("today");
  const [selectedDate, setSelectedDate] = useState(getTodayISO());
  const [editDay, setEditDay] = useState("Mon");
  const [newCourse, setNewCourse] = useState(subjects[0]?.code || "");
  const [newTime, setNewTime] = useState("09:00");
  const [pulsingKey, setPulsingKey] = useState("");
  const panelRef = useRef(null);
  const pulseTimerRef = useRef(null);

  const safeTimetable = timetable || {};
  const logs = attendanceLogs || {};

  useEffect(() => {
    setNewCourse((prev) =>
      subjects.some((s) => s.code === prev) ? prev : subjects[0]?.code || ""
    );
  }, [subjects, viewingSem]);

  useEffect(() => {
    if (!panelRef.current) return;
    gsap.fromTo(
      panelRef.current,
      { opacity: 0, y: 10 },
      { opacity: 1, y: 0, duration: 0.36, ease: "power3.out", clearProps: "transform" }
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

  const markSlot = async (slot, status) => {
    triggerPulse(`${slot.id}_${status}`);
    const prev = dayLog[slot.id]?.status;
    const nextDayLog = { ...dayLog };
    if (prev === status) delete nextDayLog[slot.id];
    else nextDayLog[slot.id] = { status, courseCode: slot.courseCode };
    await onSaveSemPatch({ attendanceLogs: { ...logs, [selectedDate]: nextDayLog } });
  };

  const toggleHoliday = async () => {
    triggerPulse("holiday_toggle");
    await onSaveSemPatch({
      attendanceLogs: { ...logs, [selectedDate]: { ...dayLog, __holiday: !isHoliday } },
    });
  };

  const subjectStats = {};
  subjects.forEach((s) => {
    subjectStats[s.code] = { ...s, attended: 0, conducted: 0 };
  });

  let totalAttended = 0;
  let totalConducted = 0;

  Object.values(logs).forEach((dLog) => {
    if (!dLog || dLog.__holiday) return;
    Object.entries(dLog).forEach(([key, entry]) => {
      if (key === "__holiday" || !entry?.status) return;
      if (entry.status === "present" || entry.status === "absent") {
        totalConducted += 1;
        if (entry.status === "present") totalAttended += 1;
        if (!subjectStats[entry.courseCode]) {
          subjectStats[entry.courseCode] = {
            code: entry.courseCode,
            name: "Subject",
            mode: "Theory",
            attended: 0,
            conducted: 0,
          };
        }
        subjectStats[entry.courseCode].conducted += 1;
        if (entry.status === "present") subjectStats[entry.courseCode].attended += 1;
      }
    });
  });

  const overallPct =
    totalConducted > 0 ? ((totalAttended / totalConducted) * 100).toFixed(1) : null;

  const getInsight = (att, cond) => {
    if (cond === 0) return { text: "No classes logged yet", safe: true };
    const pct = (att / cond) * 100;
    if (pct >= 75) {
      const canSkip = Math.floor(att / 0.75 - cond);
      return {
        text: canSkip > 0 ? `Safe to skip ${canSkip} lectures` : "On 75% border",
        safe: true,
      };
    }
    const need = Math.ceil(3 * cond - 4 * att);
    return { text: `Attend next ${need} for 75%`, safe: false };
  };

  const overallInsight = getInsight(totalAttended, totalConducted);
  const courseMap = Object.fromEntries(subjects.map((s) => [s.code, s]));
  const activeSubTabIdx = SUB_TABS.findIndex((t) => t.id === subTab);

  return (
    <div className="space-y-4">
      {/* Overall Attendance Hero Card (Reveal with Marks) */}
      <div className="glass-card rounded-[26px] p-5 space-y-3">
        <div className="flex items-center justify-between gap-4">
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

          <div className="text-right">
            <p className="text-xs text-theme-sub leading-tight">
              Sem {viewingSem}
              <br />
              Attendance
            </p>
            <p className="text-[11px] font-mono text-theme-muted mt-1">
              {totalAttended}/{totalConducted}
            </p>
          </div>
        </div>

        <div className="pt-2.5 border-t border-theme flex items-center justify-between text-xs">
          <span
            className={
              overallInsight.safe
                ? "text-emerald-500 font-medium"
                : "text-rose-500 font-medium"
            }
          >
            {overallInsight.text}
          </span>
          <span className="font-mono text-theme-muted">Min 75%</span>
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
        {subTab === "today" && (
          <div className="space-y-2.5">
            <div className="glass-card rounded-2xl px-3.5 py-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="glass-input rounded-xl px-2.5 py-2 text-xs font-mono text-theme outline-none max-w-[144px]"
                />
                <span className="text-xs font-mono text-theme-sub shrink-0">{dayKey}</span>
              </div>

              <button
                type="button"
                onClick={toggleHoliday}
                className={`pulse-confirm flex items-center gap-1.5 px-3 h-10 rounded-full text-xs font-medium shrink-0 cursor-pointer transition-all duration-300 ${
                  pulsingKey === "holiday_toggle" ? "is-pulsing" : ""
                } ${
                  isHoliday
                    ? "bg-amber-500/20 text-amber-500 border border-amber-500/30"
                    : "glass-input text-theme-sub hover:text-theme"
                }`}
              >
                <CalendarOff size={14} />
                <span>{isHoliday ? "Holiday" : "Holiday?"}</span>
              </button>
            </div>

            {isHoliday ? (
              <div className="glass-card rounded-2xl p-8 text-center text-xs text-theme-sub">
                Holiday marked — no lectures counted for {selectedDate}.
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
                  Setup {dayKey} Timetable
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                {todaysSlots.map((slot) => {
                  const status = dayLog[slot.id]?.status;
                  const meta = courseMap[slot.courseCode];
                  return (
                    <div
                      key={slot.id}
                      className="glass-card rounded-2xl p-4 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-theme truncate">
                          {meta?.name || "Subject"}
                        </p>
                        <p className="text-[11px] font-mono text-theme-sub flex items-center gap-1.5 mt-0.5">
                          <Clock size={11} /> {slot.time} · {meta?.mode || "Lecture"}
                        </p>
                      </div>

                      {/* Fitts's Law 44px Touch Targets + Pulse to Confirm */}
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => markSlot(slot, "present")}
                          className={`pulse-confirm w-11 h-11 rounded-full flex items-center justify-center cursor-pointer active:scale-90 transition-all duration-200 ${
                            pulsingKey === `${slot.id}_present` ? "is-pulsing" : ""
                          } ${
                            status === "present"
                              ? "bg-emerald-500 text-white shadow-[0_4px_14px_rgba(16,185,129,0.35)]"
                              : "glass-input text-theme-sub hover:text-emerald-500"
                          }`}
                          title="Present"
                        >
                          <Check size={16} />
                        </button>
                        <button
                          type="button"
                          onClick={() => markSlot(slot, "absent")}
                          className={`pulse-confirm w-11 h-11 rounded-full flex items-center justify-center cursor-pointer active:scale-90 transition-all duration-200 ${
                            pulsingKey === `${slot.id}_absent` ? "is-pulsing" : ""
                          } ${
                            status === "absent"
                              ? "bg-rose-500 text-white shadow-[0_4px_14px_rgba(244,63,94,0.35)]"
                              : "glass-input text-theme-sub hover:text-rose-500"
                          }`}
                          title="Absent"
                        >
                          <X size={16} />
                        </button>
                        <button
                          type="button"
                          onClick={() => markSlot(slot, "cancelled")}
                          className={`pulse-confirm w-11 h-11 rounded-full flex items-center justify-center cursor-pointer active:scale-90 transition-all duration-200 ${
                            pulsingKey === `${slot.id}_cancelled` ? "is-pulsing" : ""
                          } ${
                            status === "cancelled"
                              ? "bg-zinc-500 text-white"
                              : "glass-input text-theme-muted"
                          }`}
                          title="Cancelled"
                        >
                          <Ban size={14} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {subTab === "timetable" && (
          <div className="space-y-3">
            <div className="flex gap-1.5 overflow-x-auto overscroll-x-contain pb-0.5">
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
                  No classes added for {editDay} yet.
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

        {subTab === "stats" && (
          <div className="space-y-2">
            {Object.values(subjectStats).map((s) => {
              const pct =
                s.conducted > 0 ? ((s.attended / s.conducted) * 100).toFixed(0) : null;
              const ins = getInsight(s.attended, s.conducted);
              return (
                <div
                  key={s.code}
                  className="glass-card rounded-2xl px-4 py-3.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-theme truncate">{s.name}</p>
                    <p
                      className={`text-[11px] mt-0.5 ${
                        ins.safe ? "text-theme-sub" : "text-rose-500 font-medium"
                      }`}
                    >
                      {s.mode} · {ins.text}
                    </p>
                  </div>
                  <div className="text-right shrink-0 font-mono">
                    <p className="text-base font-bold text-theme">
                      {pct === null ? "--" : `${pct}%`}
                    </p>
                    <p className="text-[11px] text-theme-muted">
                      {s.attended}/{s.conducted}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
