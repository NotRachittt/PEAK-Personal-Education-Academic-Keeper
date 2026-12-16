import { useEffect, useRef, useState } from "react";
import { doc, setDoc } from "firebase/firestore";
import gsap from "gsap";
import { db } from "../firebase";
import { Plus, Trash2, Check, X, Ban, CalendarOff, Clock } from "lucide-react";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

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

export default function AttendanceTab({ uid, subjects, profile, onProfilePatch }) {
  const [subTab, setSubTab] = useState("today");
  const [selectedDate, setSelectedDate] = useState(getTodayISO());
  const [editDay, setEditDay] = useState("Mon");
  const [newCourse, setNewCourse] = useState(subjects[0]?.code || "");
  const [newTime, setNewTime] = useState("09:00");
  const panelRef = useRef(null);

  const timetable = profile.timetable || {};
  const logs = profile.attendanceLogs || {};

  useEffect(() => {
    if (!panelRef.current) return;
    gsap.fromTo(
      panelRef.current,
      { opacity: 0, y: 10 },
      { opacity: 1, y: 0, duration: 0.42, ease: "power3.out" }
    );
  }, [subTab]);

  const saveToCloud = async (patch) => {
    onProfilePatch(patch);
    await setDoc(doc(db, "users", uid), patch, { merge: true });
  };

  const addSlot = async (e) => {
    e.preventDefault();
    if (!newCourse) return;
    const daySlots = timetable[editDay] || [];
    const slot = { id: `${editDay}_${Date.now()}`, courseCode: newCourse, time: newTime };
    const updatedDay = [...daySlots, slot].sort((a, b) => a.time.localeCompare(b.time));
    await saveToCloud({ timetable: { ...timetable, [editDay]: updatedDay } });
  };

  const removeSlot = async (day, slotId) => {
    const updatedDay = (timetable[day] || []).filter((s) => s.id !== slotId);
    await saveToCloud({ timetable: { ...timetable, [day]: updatedDay } });
  };

  const dayKey = getDayKey(selectedDate);
  const todaysSlots = timetable[dayKey] || [];
  const dayLog = logs[selectedDate] || {};
  const isHoliday = Boolean(dayLog.__holiday);

  const markSlot = async (slot, status) => {
    const prev = dayLog[slot.id]?.status;
    const nextDayLog = { ...dayLog };
    if (prev === status) delete nextDayLog[slot.id];
    else nextDayLog[slot.id] = { status, courseCode: slot.courseCode };
    await saveToCloud({ attendanceLogs: { ...logs, [selectedDate]: nextDayLog } });
  };

  const toggleHoliday = async () => {
    await saveToCloud({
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
            name: entry.courseCode,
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
  const courseMap = Object.fromEntries(subjects.map((s) => [s.code, s.name]));

  return (
    <div className="space-y-4">
      {/* Liquid Glass Attendance Hero */}
      <div className="glass-card rounded-[26px] p-5 space-y-3">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-baseline gap-1">
            <span
              className={`font-display text-5xl font-bold tabular-nums tracking-tight ${
                overallPct === null || Number(overallPct) >= 75
                  ? "text-white"
                  : "text-rose-400"
              }`}
            >
              {overallPct === null ? "0" : overallPct.split(".")[0]}
            </span>
            {overallPct !== null && (
              <span className="font-display text-xl font-bold text-zinc-400">
                .{overallPct.split(".")[1]}%
              </span>
            )}
          </div>

          <div className="text-right">
            <p className="text-xs text-zinc-400 leading-tight">
              Overall
              <br />
              Attendance
            </p>
            <p className="text-[11px] font-mono text-zinc-500 mt-1">
              {totalAttended}/{totalConducted}
            </p>
          </div>
        </div>

        <div className="pt-2.5 border-t border-white/[0.08] flex items-center justify-between text-xs">
          <span
            className={
              overallInsight.safe
                ? "text-emerald-400 font-medium"
                : "text-rose-400 font-medium"
            }
          >
            {overallInsight.text}
          </span>
          <span className="font-mono text-zinc-500">Min 75%</span>
        </div>
      </div>

      {/* Filter Pills */}
      <div className="flex gap-2">
        {[
          { id: "today", label: "Check-In" },
          { id: "timetable", label: "Timetable" },
          { id: "stats", label: "Subjects" },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setSubTab(t.id)}
            className={`px-4 py-2 rounded-full text-xs font-semibold cursor-pointer transition-all duration-300 ${
              subTab === t.id
                ? "bg-white text-black shadow-[0_4px_16px_rgba(255,255,255,0.2)]"
                : "glass-card text-zinc-400 hover:text-white"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div ref={panelRef}>
        {/* 1. CHECK-IN */}
        {subTab === "today" && (
          <div className="space-y-2.5">
            <div className="glass-card rounded-2xl px-4 py-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="glass-input rounded-xl px-3 py-1.5 text-xs font-mono text-white outline-none"
                />
                <span className="text-xs font-mono text-zinc-400">{dayKey}</span>
              </div>

              <button
                onClick={toggleHoliday}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium cursor-pointer transition-all duration-300 ${
                  isHoliday
                    ? "bg-amber-400/20 text-amber-300 border border-amber-400/30"
                    : "glass-input text-zinc-400 hover:text-white"
                }`}
              >
                <CalendarOff size={13} />
                {isHoliday ? "Holiday" : "Mark Holiday"}
              </button>
            </div>

            {isHoliday ? (
              <div className="glass-card rounded-2xl p-8 text-center text-xs text-zinc-400">
                Holiday marked — no lectures counted for {selectedDate}.
              </div>
            ) : todaysSlots.length === 0 ? (
              <div className="glass-card rounded-2xl p-8 text-center space-y-3">
                <p className="text-xs text-zinc-400">
                  No lectures scheduled for <strong className="text-white">{dayKey}</strong>.
                </p>
                <button
                  onClick={() => {
                    if (dayKey !== "Sun") setEditDay(dayKey);
                    setSubTab("timetable");
                  }}
                  className="px-4 py-2 bg-white text-black rounded-full text-xs font-semibold cursor-pointer"
                >
                  Setup {dayKey} Timetable
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                {todaysSlots.map((slot) => {
                  const status = dayLog[slot.id]?.status;
                  return (
                    <div
                      key={slot.id}
                      className="glass-card rounded-2xl p-4 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-white truncate">
                          {courseMap[slot.courseCode] || slot.courseCode}
                        </p>
                        <p className="text-[11px] font-mono text-zinc-400 flex items-center gap-1.5 mt-0.5">
                          <Clock size={11} /> {slot.time} · {slot.courseCode}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          onClick={() => markSlot(slot, "present")}
                          className={`w-9 h-9 rounded-full flex items-center justify-center cursor-pointer transition-all duration-200 ${
                            status === "present"
                              ? "bg-emerald-400 text-black"
                              : "glass-input text-zinc-300 hover:text-emerald-400"
                          }`}
                          title="Present"
                        >
                          <Check size={15} />
                        </button>
                        <button
                          onClick={() => markSlot(slot, "absent")}
                          className={`w-9 h-9 rounded-full flex items-center justify-center cursor-pointer transition-all duration-200 ${
                            status === "absent"
                              ? "bg-rose-500 text-white"
                              : "glass-input text-zinc-300 hover:text-rose-400"
                          }`}
                          title="Absent"
                        >
                          <X size={15} />
                        </button>
                        <button
                          onClick={() => markSlot(slot, "cancelled")}
                          className={`w-9 h-9 rounded-full flex items-center justify-center cursor-pointer transition-all duration-200 ${
                            status === "cancelled"
                              ? "bg-white/25 text-white"
                              : "glass-input text-zinc-500"
                          }`}
                          title="Cancelled"
                        >
                          <Ban size={13} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* 2. TIMETABLE */}
        {subTab === "timetable" && (
          <div className="space-y-3">
            <div className="flex gap-1.5 overflow-x-auto">
              {DAYS.map((d) => (
                <button
                  key={d}
                  onClick={() => setEditDay(d)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer shrink-0 transition-all duration-200 ${
                    editDay === d
                      ? "bg-white text-black"
                      : "glass-card text-zinc-400"
                  }`}
                >
                  {d} ({(timetable[d] || []).length})
                </button>
              ))}
            </div>

            <form onSubmit={addSlot} className="glass-card rounded-2xl p-4 space-y-3">
              <div>
                <label className="text-[11px] text-zinc-400">Subject / Lab</label>
                <select
                  value={newCourse}
                  onChange={(e) => setNewCourse(e.target.value)}
                  className="mt-1 w-full glass-input rounded-xl px-3.5 py-2.5 text-xs text-white outline-none bg-[#101014]"
                >
                  {subjects.map((s) => (
                    <option key={s.code} value={s.code} className="bg-[#121216] text-white">
                      {s.code} — {s.name} ({s.mode})
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex gap-2">
                <input
                  type="time"
                  value={newTime}
                  onChange={(e) => setNewTime(e.target.value)}
                  className="glass-input rounded-xl px-3.5 py-2.5 text-xs text-white outline-none"
                />
                <button
                  type="submit"
                  className="flex-1 flex items-center justify-center gap-1.5 py-2.5 bg-white text-black rounded-full text-xs font-semibold cursor-pointer active:scale-[0.98] transition"
                >
                  <Plus size={14} /> Add to {editDay}
                </button>
              </div>
            </form>

            <div className="space-y-2">
              {(timetable[editDay] || []).length === 0 ? (
                <p className="text-xs text-zinc-400 p-6 text-center glass-card rounded-2xl">
                  No classes added for {editDay} yet.
                </p>
              ) : (
                (timetable[editDay] || []).map((slot) => (
                  <div
                    key={slot.id}
                    className="glass-card rounded-2xl px-4 py-3.5 flex items-center justify-between text-xs"
                  >
                    <div className="min-w-0">
                      <span className="font-mono text-zinc-400 mr-2.5">{slot.time}</span>
                      <span className="font-semibold text-white">
                        {courseMap[slot.courseCode] || slot.courseCode}
                      </span>
                    </div>
                    <button
                      onClick={() => removeSlot(editDay, slot.id)}
                      className="text-zinc-500 hover:text-rose-400 p-1 cursor-pointer shrink-0 transition"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* 3. SUBJECT STATS */}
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
                    <p className="text-sm font-semibold text-white truncate">{s.name}</p>
                    <p
                      className={`text-[11px] mt-0.5 ${
                        ins.safe ? "text-zinc-400" : "text-rose-400 font-medium"
                      }`}
                    >
                      {s.code} · {ins.text}
                    </p>
                  </div>
                  <div className="text-right shrink-0 font-mono">
                    <p className="text-base font-bold text-white">
                      {pct === null ? "--" : `${pct}%`}
                    </p>
                    <p className="text-[11px] text-zinc-500">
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