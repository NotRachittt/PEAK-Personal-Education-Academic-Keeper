import { useState } from "react";
import { doc, setDoc } from "firebase/firestore";
import { db } from "../firebase";
import { Plus, Trash2, Check, X, Ban, CalendarOff, Clock } from "lucide-react";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function getTodayISO() {
  const d = new Date();
  const off = d.getTimezoneOffset();
  const local = new Date(d.getTime() - off * 60000);
  return local.toISOString().split("T")[0];
}

function getDayKey(isoDate) {
  const [y, m, d] = isoDate.split("-").map(Number);
  const idx = new Date(y, m - 1, d).getDay(); // 0=Sun, 1=Mon...
  return idx === 0 ? "Sun" : DAYS[idx - 1];
}

export default function AttendanceTab({ uid, subjects, profile, onProfilePatch }) {
  const [subTab, setSubTab] = useState("today"); // "today" | "timetable" | "stats"
  const [selectedDate, setSelectedDate] = useState(getTodayISO());
  const [editDay, setEditDay] = useState("Mon");
  const [newCourse, setNewCourse] = useState(subjects[0]?.code || "");
  const [newTime, setNewTime] = useState("09:00");

  const timetable = profile.timetable || {};
  const logs = profile.attendanceLogs || {};

  const saveToCloud = async (patch) => {
    onProfilePatch(patch);
    await setDoc(doc(db, "users", uid), patch, { merge: true });
  };

  // --- Timetable Actions ---
  const addSlot = async (e) => {
    e.preventDefault();
    if (!newCourse) return;
    const daySlots = timetable[editDay] || [];
    const slot = {
      id: `${editDay}_${Date.now()}`,
      courseCode: newCourse,
      time: newTime,
    };
    const updatedDay = [...daySlots, slot].sort((a, b) => a.time.localeCompare(b.time));
    await saveToCloud({ timetable: { ...timetable, [editDay]: updatedDay } });
  };

  const removeSlot = async (day, slotId) => {
    const updatedDay = (timetable[day] || []).filter((s) => s.id !== slotId);
    await saveToCloud({ timetable: { ...timetable, [day]: updatedDay } });
  };

  // --- Daily Attendance Actions ---
  const dayKey = getDayKey(selectedDate);
  const todaysSlots = timetable[dayKey] || [];
  const dayLog = logs[selectedDate] || {};
  const isHoliday = Boolean(dayLog.__holiday);

  const markSlot = async (slot, status) => {
    const prev = dayLog[slot.id]?.status;
    const nextDayLog = { ...dayLog };
    if (prev === status) {
      delete nextDayLog[slot.id]; // tap again to clear
    } else {
      nextDayLog[slot.id] = { status, courseCode: slot.courseCode };
    }
    await saveToCloud({ attendanceLogs: { ...logs, [selectedDate]: nextDayLog } });
  };

  const toggleHoliday = async () => {
    const nextDayLog = { ...dayLog, __holiday: !isHoliday };
    await saveToCloud({ attendanceLogs: { ...logs, [selectedDate]: nextDayLog } });
  };

  // --- Calculate Stats (75% Target) ---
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
    totalConducted > 0 ? ((totalAttended / totalConducted) * 100).toFixed(1) : "--";

  const getInsight = (att, cond) => {
    if (cond === 0) return { text: "No classes logged", safe: true };
    const pct = (att / cond) * 100;
    if (pct >= 75) {
      const canSkip = Math.floor(att / 0.75 - cond);
      return {
        text: canSkip > 0 ? `Safe to skip ${canSkip}` : "On the 75% border — don't skip",
        safe: true,
      };
    }
    const need = Math.ceil(3 * cond - 4 * att);
    return { text: `Attend next ${need} straight for 75%`, safe: false };
  };

  const overallInsight = getInsight(totalAttended, totalConducted);
  const courseMap = Object.fromEntries(subjects.map((s) => [s.code, s.name]));

  return (
    <div className="space-y-5">
      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-zinc-900/80 border border-zinc-800 rounded-xl p-4">
          <p className="text-xs text-zinc-400">Overall Attendance</p>
          <p
            className={`text-3xl font-bold mt-1 ${
              overallPct === "--"
                ? "text-white"
                : Number(overallPct) >= 75
                ? "text-emerald-400"
                : "text-rose-400"
            }`}
          >
            {overallPct === "--" ? "--" : `${overallPct}%`}
          </p>
          <p className="text-xs text-zinc-500 mt-1">
            {totalAttended} / {totalConducted} sessions
          </p>
        </div>

        <div className="bg-zinc-900/80 border border-zinc-800 rounded-xl p-4 sm:col-span-2 flex flex-col justify-center">
          <p className="text-xs text-zinc-400">75% Radar</p>
          <p
            className={`text-lg font-semibold mt-1 ${
              overallInsight.safe ? "text-emerald-400" : "text-amber-400"
            }`}
          >
            {overallInsight.text}
          </p>
          <p className="text-xs text-zinc-500 mt-1">
            Every Theory & Lab slot = 1 session. Holidays & cancelled classes are excluded.
          </p>
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="flex gap-2 border-b border-zinc-800 pb-2">
        {[
          { id: "today", label: "Daily Check-In" },
          { id: "timetable", label: "Edit Timetable" },
          { id: "stats", label: "Subject Stats" },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setSubTab(t.id)}
            className={`px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
              subTab === t.id
                ? "bg-white text-zinc-950"
                : "bg-zinc-900 text-zinc-400 hover:text-white"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* 1. DAILY CHECK-IN */}
      {subTab === "today" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-zinc-900/70 border border-zinc-800 rounded-xl p-3.5">
            <div className="flex items-center gap-3">
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-1.5 text-sm text-white"
              />
              <span className="text-xs font-mono px-2.5 py-1 rounded bg-zinc-800 text-zinc-300">
                {dayKey}
              </span>
            </div>

            <button
              onClick={toggleHoliday}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer border ${
                isHoliday
                  ? "bg-amber-500/20 text-amber-300 border-amber-500/40"
                  : "bg-zinc-950 text-zinc-400 border-zinc-700 hover:text-white"
              }`}
            >
              <CalendarOff size={14} />
              {isHoliday ? "Marked as Holiday" : "Mark Day as Holiday"}
            </button>
          </div>

          {isHoliday ? (
            <div className="bg-zinc-900/50 border border-amber-500/30 rounded-xl p-8 text-center text-amber-300 text-sm">
              Holiday — no lectures counted for {selectedDate}.
            </div>
          ) : todaysSlots.length === 0 ? (
            <div className="bg-zinc-900/50 border border-zinc-800 rounded-xl p-8 text-center space-y-2">
              <p className="text-sm text-zinc-400">
                No classes scheduled for <strong>{dayKey}</strong> yet.
              </p>
              <button
                onClick={() => {
                  if (dayKey !== "Sun") setEditDay(dayKey);
                  setSubTab("timetable");
                }}
                className="px-4 py-2 bg-white text-zinc-950 rounded-lg text-xs font-bold cursor-pointer"
              >
                Setup {dayKey} Timetable
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              {todaysSlots.map((slot) => {
                const status = dayLog[slot.id]?.status;
                return (
                  <div
                    key={slot.id}
                    className="bg-zinc-900/70 border border-zinc-800 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2 text-xs font-mono text-zinc-400">
                        <Clock size={12} /> {slot.time} • {slot.courseCode}
                      </div>
                      <p className="font-semibold text-sm text-white mt-0.5">
                        {courseMap[slot.courseCode] || slot.courseCode}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => markSlot(slot, "present")}
                        className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer border ${
                          status === "present"
                            ? "bg-emerald-500 text-zinc-950 border-emerald-400"
                            : "bg-zinc-950 text-zinc-400 border-zinc-800 hover:text-emerald-400"
                        }`}
                      >
                        <Check size={14} /> Present
                      </button>
                      <button
                        onClick={() => markSlot(slot, "absent")}
                        className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer border ${
                          status === "absent"
                            ? "bg-rose-500 text-white border-rose-400"
                            : "bg-zinc-950 text-zinc-400 border-zinc-800 hover:text-rose-400"
                        }`}
                      >
                        <X size={14} /> Absent
                      </button>
                      <button
                        onClick={() => markSlot(slot, "cancelled")}
                        className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer border ${
                          status === "cancelled"
                            ? "bg-zinc-700 text-white border-zinc-500"
                            : "bg-zinc-950 text-zinc-500 border-zinc-800 hover:text-zinc-300"
                        }`}
                      >
                        <Ban size={13} /> Cancelled
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 2. TIMETABLE BUILDER */}
      {subTab === "timetable" && (
        <div className="space-y-4">
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {DAYS.map((d) => (
              <button
                key={d}
                onClick={() => setEditDay(d)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  editDay === d
                    ? "bg-white text-zinc-950"
                    : "bg-zinc-900 text-zinc-400 border border-zinc-800"
                }`}
              >
                {d} ({(timetable[d] || []).length})
              </button>
            ))}
          </div>

          <form
            onSubmit={addSlot}
            className="bg-zinc-900/70 border border-zinc-800 rounded-xl p-4 flex flex-wrap gap-3 items-end"
          >
            <div className="flex-1 min-w-[200px]">
              <label className="text-xs text-zinc-400">Subject / Lab</label>
              <select
                value={newCourse}
                onChange={(e) => setNewCourse(e.target.value)}
                className="mt-1 w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-white"
              >
                {subjects.map((s) => (
                  <option key={s.code} value={s.code}>
                    {s.code} — {s.name} ({s.mode})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs text-zinc-400">Start Time</label>
              <input
                type="time"
                value={newTime}
                onChange={(e) => setNewTime(e.target.value)}
                className="mt-1 block bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-white"
              />
            </div>
            <button
              type="submit"
              className="flex items-center gap-1.5 px-4 py-2 bg-white text-zinc-950 rounded-lg text-sm font-bold cursor-pointer"
            >
              <Plus size={16} /> Add to {editDay}
            </button>
          </form>

          <div className="space-y-2">
            {(timetable[editDay] || []).length === 0 ? (
              <p className="text-xs text-zinc-500 p-4 text-center border border-dashed border-zinc-800 rounded-xl">
                No slots added for {editDay} yet.
              </p>
            ) : (
              (timetable[editDay] || []).map((slot) => (
                <div
                  key={slot.id}
                  className="bg-zinc-900/60 border border-zinc-800 rounded-xl px-4 py-3 flex items-center justify-between"
                >
                  <div>
                    <span className="text-xs font-mono text-zinc-400 mr-3">{slot.time}</span>
                    <span className="text-sm font-semibold text-white">
                      {slot.courseCode} — {courseMap[slot.courseCode] || slot.courseCode}
                    </span>
                  </div>
                  <button
                    onClick={() => removeSlot(editDay, slot.id)}
                    className="text-zinc-500 hover:text-rose-400 p-1.5 cursor-pointer"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* 3. SUBJECT-WISE BREAKDOWN */}
      {subTab === "stats" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {Object.values(subjectStats).map((s) => {
            const pct = s.conducted > 0 ? ((s.attended / s.conducted) * 100).toFixed(1) : null;
            const ins = getInsight(s.attended, s.conducted);
            return (
              <div
                key={s.code}
                className="bg-zinc-900/70 border border-zinc-800 rounded-xl p-4 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-xs font-mono text-zinc-400">{s.code}</p>
                  <p className="text-sm font-semibold text-white truncate">{s.name}</p>
                  <p
                    className={`text-xs mt-1 ${
                      ins.safe ? "text-emerald-400" : "text-rose-400"
                    }`}
                  >
                    {ins.text}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-xl font-bold text-white">
                    {pct === null ? "--" : `${pct}%`}
                  </p>
                  <p className="text-xs font-mono text-zinc-500">
                    {s.attended}/{s.conducted}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}