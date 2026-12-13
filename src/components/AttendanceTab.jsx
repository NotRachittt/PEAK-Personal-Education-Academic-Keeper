import { useState } from "react";
import { doc, setDoc } from "firebase/firestore";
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

  const timetable = profile.timetable || {};
  const logs = profile.attendanceLogs || {};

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
    totalConducted > 0 ? ((totalAttended / totalConducted) * 100).toFixed(1) : "--";

  const getInsight = (att, cond) => {
    if (cond === 0) return { text: "No classes logged", safe: true };
    const pct = (att / cond) * 100;
    if (pct >= 75) {
      const canSkip = Math.floor(att / 0.75 - cond);
      return {
        text: canSkip > 0 ? `Safe to skip ${canSkip}` : "On 75% border",
        safe: true,
      };
    }
    const need = Math.ceil(3 * cond - 4 * att);
    return { text: `Attend next ${need} for 75%`, safe: false };
  };

  const overallInsight = getInsight(totalAttended, totalConducted);
  const courseMap = Object.fromEntries(subjects.map((s) => [s.code, s.name]));

  return (
    <div className="space-y-5">
      {/* Compact Summary Strip */}
      <div className="bg-white dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs text-neutral-500">Overall Attendance</p>
          <div className="flex items-baseline gap-2.5 mt-1">
            <span
              className={`text-3xl font-bold tabular-nums ${
                overallPct === "--"
                  ? ""
                  : Number(overallPct) >= 75
                  ? "text-emerald-600 dark:text-emerald-400"
                  : "text-rose-600 dark:text-rose-400"
              }`}
            >
              {overallPct === "--" ? "--" : `${overallPct}%`}
            </span>
            <span className="text-xs font-mono text-neutral-400">
              ({totalAttended}/{totalConducted} sessions)
            </span>
          </div>
        </div>
        <div className="sm:text-right">
          <p className="text-xs text-neutral-500">75% Status</p>
          <p
            className={`text-sm font-semibold mt-1 ${
              overallInsight.safe
                ? "text-emerald-600 dark:text-emerald-400"
                : "text-rose-600 dark:text-rose-400"
            }`}
          >
            {overallInsight.text}
          </p>
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="flex gap-1.5">
        {[
          { id: "today", label: "Daily Check-In" },
          { id: "timetable", label: "Timetable" },
          { id: "stats", label: "Subject-wise" },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setSubTab(t.id)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition ${
              subTab === t.id
                ? "bg-neutral-900 dark:bg-white text-white dark:text-neutral-900"
                : "text-neutral-500 hover:bg-neutral-200/70 dark:hover:bg-neutral-800"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* 1. TODAY */}
      {subTab === "today" && (
        <div className="space-y-3">
          <div className="bg-white dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="bg-neutral-50 dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 rounded-lg px-2.5 py-1.5 text-xs font-mono"
              />
              <span className="text-xs font-mono text-neutral-500">{dayKey}</span>
            </div>

            <button
              onClick={toggleHoliday}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer border transition ${
                isHoliday
                  ? "bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-300 dark:border-amber-500/40"
                  : "border-neutral-200 dark:border-neutral-700 text-neutral-500 hover:text-neutral-900 dark:hover:text-white"
              }`}
            >
              <CalendarOff size={14} />
              {isHoliday ? "Holiday Marked" : "Mark Holiday"}
            </button>
          </div>

          {isHoliday ? (
            <div className="bg-white dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 rounded-2xl p-8 text-center text-sm text-neutral-500">
              Holiday — no sessions counted for {selectedDate}.
            </div>
          ) : todaysSlots.length === 0 ? (
            <div className="bg-white dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 rounded-2xl p-8 text-center space-y-2.5">
              <p className="text-sm text-neutral-500">
                No lectures scheduled for <strong>{dayKey}</strong> yet.
              </p>
              <button
                onClick={() => {
                  if (dayKey !== "Sun") setEditDay(dayKey);
                  setSubTab("timetable");
                }}
                className="px-4 py-2 bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 rounded-lg text-xs font-semibold cursor-pointer"
              >
                Add {dayKey} Timetable
              </button>
            </div>
          ) : (
            <div className="bg-white dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 rounded-2xl divide-y divide-neutral-200/80 dark:divide-neutral-800/80 overflow-hidden">
              {todaysSlots.map((slot) => {
                const status = dayLog[slot.id]?.status;
                return (
                  <div
                    key={slot.id}
                    className="px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-sm font-semibold">
                        {courseMap[slot.courseCode] || slot.courseCode}
                      </p>
                      <p className="text-xs font-mono text-neutral-400 flex items-center gap-1.5 mt-0.5">
                        <Clock size={12} /> {slot.time} · {slot.courseCode}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => markSlot(slot, "present")}
                        className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer border transition ${
                          status === "present"
                            ? "bg-emerald-600 text-white border-emerald-600"
                            : "border-neutral-200 dark:border-neutral-800 text-neutral-500 hover:border-emerald-500"
                        }`}
                      >
                        <Check size={13} /> Present
                      </button>
                      <button
                        onClick={() => markSlot(slot, "absent")}
                        className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer border transition ${
                          status === "absent"
                            ? "bg-rose-600 text-white border-rose-600"
                            : "border-neutral-200 dark:border-neutral-800 text-neutral-500 hover:border-rose-500"
                        }`}
                      >
                        <X size={13} /> Absent
                      </button>
                      <button
                        onClick={() => markSlot(slot, "cancelled")}
                        className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer border transition ${
                          status === "cancelled"
                            ? "bg-neutral-800 dark:bg-neutral-200 text-white dark:text-neutral-900 border-transparent"
                            : "border-neutral-200 dark:border-neutral-800 text-neutral-400"
                        }`}
                      >
                        <Ban size={12} /> Off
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
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {DAYS.map((d) => (
              <button
                key={d}
                onClick={() => setEditDay(d)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                  editDay === d
                    ? "bg-neutral-900 dark:bg-white text-white dark:text-neutral-900"
                    : "bg-white dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 text-neutral-500"
                }`}
              >
                {d} ({(timetable[d] || []).length})
              </button>
            ))}
          </div>

          <form
            onSubmit={addSlot}
            className="bg-white dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 rounded-xl p-4 flex flex-wrap gap-3 items-end"
          >
            <div className="flex-1 min-w-[200px]">
              <label className="text-xs text-neutral-500">Subject / Lab</label>
              <select
                value={newCourse}
                onChange={(e) => setNewCourse(e.target.value)}
                className="mt-1 w-full bg-neutral-50 dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 rounded-lg px-3 py-2 text-sm"
              >
                {subjects.map((s) => (
                  <option key={s.code} value={s.code}>
                    {s.code} — {s.name} ({s.mode})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs text-neutral-500">Time</label>
              <input
                type="time"
                value={newTime}
                onChange={(e) => setNewTime(e.target.value)}
                className="mt-1 block bg-neutral-50 dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 rounded-lg px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              className="flex items-center gap-1.5 px-4 py-2 bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 rounded-lg text-xs font-semibold cursor-pointer"
            >
              <Plus size={15} /> Add
            </button>
          </form>

          <div className="bg-white dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 rounded-2xl divide-y divide-neutral-200/80 dark:divide-neutral-800/80 overflow-hidden">
            {(timetable[editDay] || []).length === 0 ? (
              <p className="text-xs text-neutral-400 p-6 text-center">
                No classes added for {editDay} yet.
              </p>
            ) : (
              (timetable[editDay] || []).map((slot) => (
                <div
                  key={slot.id}
                  className="px-4 py-3 flex items-center justify-between text-sm"
                >
                  <div>
                    <span className="text-xs font-mono text-neutral-400 mr-3">{slot.time}</span>
                    <span className="font-medium">
                      {courseMap[slot.courseCode] || slot.courseCode}
                    </span>
                  </div>
                  <button
                    onClick={() => removeSlot(editDay, slot.id)}
                    className="text-neutral-400 hover:text-rose-600 p-1 cursor-pointer"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* 3. SUBJECT STATS */}
      {subTab === "stats" && (
        <div className="bg-white dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 rounded-2xl divide-y divide-neutral-200/80 dark:divide-neutral-800/80 overflow-hidden">
          {Object.values(subjectStats).map((s) => {
            const pct = s.conducted > 0 ? ((s.attended / s.conducted) * 100).toFixed(1) : null;
            const ins = getInsight(s.attended, s.conducted);
            return (
              <div
                key={s.code}
                className="px-4 sm:px-5 py-3.5 flex items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold truncate">{s.name}</p>
                  <p
                    className={`text-xs mt-0.5 ${
                      ins.safe
                        ? "text-neutral-500"
                        : "text-rose-600 dark:text-rose-400 font-medium"
                    }`}
                  >
                    {s.code} · {ins.text}
                  </p>
                </div>
                <div className="text-right shrink-0 font-mono">
                  <p className="text-sm font-bold">{pct === null ? "--" : `${pct}%`}</p>
                  <p className="text-[11px] text-neutral-400">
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