import { useMemo } from "react";
import { ChevronRight, Flame, Lock } from "lucide-react";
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
}) {
  const todayISO = getTodayISO();
  const safeTimetable = timetable || {};
  const logs = attendanceLogs || {};
  const meta = attendanceMeta || {};
  const startDate = meta.startDate || "";
  const lecturesEnded = Boolean(meta.lecturesEnded);

  const activeSlotIds = useMemo(() => {
    const ids = new Set();
    DAYS.forEach((d) => {
      (safeTimetable[d] || []).forEach((s) => ids.add(s.id));
    });
    return ids;
  }, [safeTimetable]);

  const { loggedCount, safeCount, riskCount, overallPct } = useMemo(() => {
    const stats = {};
    subjects.forEach((s) => {
      stats[s.code] = { attended: 0, conducted: 0 };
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
            stats[entry.courseCode] = { attended: 0, conducted: 0 };
          }
          stats[entry.courseCode].conducted += 1;
          if (entry.status === "present") stats[entry.courseCode].attended += 1;
        }
      });
    });

    const list = Object.values(stats).filter((s) => s.conducted > 0);
    const safe = list.filter((s) => (s.attended / s.conducted) * 100 >= 75).length;
    const risk = list.length - safe;

    return {
      loggedCount: list.length,
      safeCount: safe,
      riskCount: risk,
      overallPct: cond > 0 ? Math.round((att / cond) * 100) : null,
    };
  }, [subjects, logs, startDate, activeSlotIds]);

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

  const hasAttendRisk = !lecturesEnded && riskCount > 0;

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

      {/* Temporary Subjects Preview (Replaced in Steps 2 & 3) */}
      <div className="soothe-enter space-y-2.5 pt-1">
        <div className="flex items-center justify-between px-1">
          <h2 className="font-display text-base font-semibold text-theme">
            Sem {viewingSem} Subjects
          </h2>
          <button
            onClick={() => onNavigateTab("marks")}
            className="text-xs text-theme-sub hover:text-theme flex items-center gap-0.5 cursor-pointer transition"
          >
            See all <ChevronRight size={14} />
          </button>
        </div>

        <div className="space-y-2">
          {subjects.map((sub) => {
            const st = calcSubjectStats(sub);
            const hasInt =
              sub.isaDirect !== "" || sub.mse1 !== "" || sub.mse2 !== "";

            return (
              <button
                key={sub.code}
                onClick={() => onOpenSubject(sub.code)}
                className="w-full text-left glass-card glass-card-interactive active:scale-[0.985] rounded-2xl px-4 py-3.5 flex items-center justify-between gap-3 cursor-pointer"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-theme truncate">
                    {sub.name}
                  </p>
                  <p className="text-[11px] font-mono text-theme-sub mt-0.5">
                    {sub.mode}
                  </p>
                </div>

                <div className="text-right shrink-0">
                  {st.grade !== "-" ? (
                    <span
                      className={`text-xs font-mono font-semibold px-2.5 py-1 rounded-full ${
                        st.grade === "O"
                          ? "bg-emerald-500/15 text-emerald-500 border border-emerald-500/20"
                          : st.grade === "A"
                          ? "bg-sky-500/15 text-sky-500 border border-sky-500/20"
                          : "glass-input text-theme-sub"
                      }`}
                    >
                      {st.grade} · {st.pct}%
                    </span>
                  ) : showHomeTargets && hasInt && st.needForA !== null ? (
                    <span className="text-[11px] font-mono text-theme-sub">
                      Need {st.needForA}/{sub.eseMax}
                    </span>
                  ) : (
                    <ChevronRight size={16} className="text-theme-muted" />
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}