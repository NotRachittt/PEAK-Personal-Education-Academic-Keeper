import { useState } from "react";
import {
  TrendingUp,
  TrendingDown,
  Minus,
  Award,
  Target,
  Pencil,
  ArrowUpRight,
  Check,
  X,
} from "lucide-react";

const SEM_NUMS = [1, 2, 3, 4, 5, 6, 7, 8];

function formatNum(n, digits = 2) {
  if (n === null || n === undefined || isNaN(n)) return "--";
  return Number(n).toFixed(digits);
}

// Smooth Catmull-Rom to Cubic Bezier SVG path
function buildSmoothPath(points) {
  if (points.length === 0) return "";
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] || points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] || p2;

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;

    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(
      1
    )}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

export default function StatsTab({
  semSummaries,
  cgpaStats,
  targetPointer,
  currentSem,
  viewingSem,
  onOpenSemester,
  onSaveQuickSgpi,
}) {
  const [editingSem, setEditingSem] = useState(null);
  const [sgpiInput, setSgpiInput] = useState("");
  const [creditsInput, setCreditsInput] = useState("");
  const [selectedGraphSem, setSelectedGraphSem] = useState(null);

  const tracked = semSummaries.filter((s) => s.effectiveSgpi !== null);
  const targetNum = Number(targetPointer) || 9.0;

  // Previous vs Current / Latest comparison
  const latestSem =
    semSummaries.find((s) => s.sem === currentSem && s.effectiveSgpi !== null) ||
    tracked[tracked.length - 1] ||
    null;

  const prevSem = latestSem
    ? [...tracked].reverse().find((s) => s.sem < latestSem.sem) || null
    : null;

  const delta =
    latestSem && prevSem ? latestSem.effectiveSgpi - prevSem.effectiveSgpi : null;

  const bestSem =
    tracked.length > 0
      ? tracked.reduce((best, cur) =>
          cur.effectiveSgpi > best.effectiveSgpi ? cur : best
        )
      : null;

  // Next semester SGPA required to hit target CGPA (equal-sem projection)
  const completedCount = tracked.length;
  const remainingCount = 8 - completedCount;
  const sumSgpi = tracked.reduce((acc, s) => acc + s.effectiveSgpi, 0);
  const requiredNextSgpi =
    completedCount > 0 && remainingCount > 0
      ? targetNum * (completedCount + 1) - sumSgpi
      : null;

  // SVG Chart Geometry
  const W = 320;
  const H = 156;
  const padLeft = 28;
  const padRight = 16;
  const padTop = 18;
  const padBottom = 26;
  const usableW = W - padLeft - padRight;
  const usableH = H - padTop - padBottom;

  const allVals = tracked.map((t) => t.effectiveSgpi);
  const minData = allVals.length ? Math.min(...allVals, targetNum) : 6;
  const yMin = minData < 5 ? 0 : Math.max(4, Math.floor(minData - 1));
  const yMax = 10;

  const getX = (sem) => padLeft + ((sem - 1) / 7) * usableW;
  const getY = (val) => {
    const clamped = Math.min(yMax, Math.max(yMin, val));
    return padTop + ((yMax - clamped) / (yMax - yMin)) * usableH;
  };

  const plottedPoints = tracked.map((s) => ({
    sem: s.sem,
    val: s.effectiveSgpi,
    source: s.source,
    x: getX(s.sem),
    y: getY(s.effectiveSgpi),
  }));

  const linePath = buildSmoothPath(plottedPoints);
  const areaPath =
    plottedPoints.length >= 2
      ? `${linePath} L ${plottedPoints[plottedPoints.length - 1].x.toFixed(1)} ${(
          H - padBottom
        ).toFixed(1)} L ${plottedPoints[0].x.toFixed(1)} ${(H - padBottom).toFixed(1)} Z`
      : "";

  const targetY = getY(targetNum);
  const gridTicks = [yMax, Number(((yMax + yMin) / 2).toFixed(1)), yMin];

  const activeHighlight =
    plottedPoints.find((p) => p.sem === selectedGraphSem) ||
    plottedPoints[plottedPoints.length - 1] ||
    null;

  const startQuickEdit = (summary) => {
    setEditingSem(summary.sem);
    setSgpiInput(
      summary.manualSgpi !== "" && summary.manualSgpi !== undefined
        ? String(summary.manualSgpi)
        : summary.effectiveSgpi !== null
        ? summary.effectiveSgpi.toFixed(2)
        : ""
    );
    setCreditsInput(
      summary.manualCredits !== "" && summary.manualCredits !== undefined
        ? String(summary.manualCredits)
        : summary.credits > 0
        ? String(summary.credits)
        : ""
    );
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (editingSem === null) return;
    const cleanSgpi = sgpiInput.trim();
    const numSgpi = cleanSgpi === "" ? "" : Math.min(10, Math.max(0, Number(cleanSgpi)));
    const cleanCredits = creditsInput.trim();
    const numCredits = cleanCredits === "" ? "" : Math.max(0, Number(cleanCredits));

    await onSaveQuickSgpi(editingSem, {
      manualSgpi: cleanSgpi === "" || isNaN(numSgpi) ? "" : String(numSgpi),
      manualCredits: cleanCredits === "" || isNaN(numCredits) ? "" : String(numCredits),
    });
    setEditingSem(null);
  };

  return (
    <div className="space-y-4">
      {/* CGPA Hero Card */}
      <div className="soothe-enter glass-card rounded-[26px] p-5 space-y-3">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-baseline gap-1">
            <span className="font-display text-5xl font-bold tabular-nums tracking-tight text-theme">
              {cgpaStats.cgpaStr ? cgpaStats.cgpaStr.split(".")[0] : "--"}
            </span>
            {cgpaStats.cgpaStr && (
              <span className="font-display text-2xl font-bold text-theme-sub">
                .{cgpaStats.cgpaStr.split(".")[1]}
              </span>
            )}
          </div>

          <div className="text-right">
            <p className="text-xs text-theme-sub leading-tight">
              Overall
              <br />
              CGPA
            </p>
            <p className="text-[11px] font-mono text-emerald-500 mt-1">
              Target {targetNum.toFixed(1)}
            </p>
          </div>
        </div>

        <div className="pt-2.5 border-t border-theme flex items-center justify-between text-xs">
          <span className="text-theme-sub">
            {tracked.length === 0
              ? "No semesters graded yet"
              : `${tracked.length} of 8 sems · ${
                  cgpaStats.isWeighted ? "Credit-weighted" : "Sem average"
                }`}
          </span>
          {delta !== null ? (
            <span
              className={`font-mono font-semibold inline-flex items-center gap-1 ${
                delta > 0
                  ? "text-emerald-500"
                  : delta < 0
                  ? "text-rose-500"
                  : "text-theme-sub"
              }`}
            >
              {delta > 0 ? (
                <TrendingUp size={13} />
              ) : delta < 0 ? (
                <TrendingDown size={13} />
              ) : (
                <Minus size={13} />
              )}
              {delta > 0 ? `+${delta.toFixed(2)}` : delta.toFixed(2)} vs S{prevSem.sem}
            </span>
          ) : (
            <span className="font-mono text-theme-muted">10-pt scale</span>
          )}
        </div>
      </div>

      {/* 8-Semester SGPA Curve Graph */}
      <div className="soothe-enter glass-card rounded-[26px] p-4 space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <div>
            <h2 className="font-display text-sm font-semibold text-theme">
              SGPA Progression
            </h2>
            <p className="text-[11px] text-theme-sub">
              {activeHighlight
                ? `Sem ${activeHighlight.sem}: ${activeHighlight.val.toFixed(2)} SGPI (${
                    activeHighlight.source === "marks" ? "from marks" : "quick entry"
                  })`
                : "Add marks or quick SGPA below to plot"}
            </p>
          </div>

          <span className="text-[10px] font-mono px-2.5 py-1 rounded-full glass-input text-emerald-500">
            Goal {targetNum.toFixed(1)}
          </span>
        </div>

        <div className="w-full overflow-hidden">
          <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto select-none">
            <defs>
              <linearGradient id="peakAreaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="currentColor" stopOpacity="0.22" />
                <stop offset="100%" stopColor="currentColor" stopOpacity="0.0" />
              </linearGradient>
            </defs>

            {/* Horizontal Y-Axis Gridlines */}
            {gridTicks.map((tick) => {
              const y = getY(tick);
              return (
                <g key={tick}>
                  <line
                    x1={padLeft}
                    y1={y}
                    x2={W - padRight}
                    y2={y}
                    stroke="var(--divider)"
                    strokeWidth="1"
                  />
                  <text
                    x={padLeft - 6}
                    y={y + 3}
                    textAnchor="end"
                    fontSize="9"
                    className="font-mono"
                    fill="var(--text-muted)"
                  >
                    {tick}
                  </text>
                </g>
              );
            })}

            {/* Dotted Target Pointer Line */}
            <line
              x1={padLeft}
              y1={targetY}
              x2={W - padRight}
              y2={targetY}
              stroke="#10b981"
              strokeOpacity="0.45"
              strokeWidth="1.2"
              strokeDasharray="4 4"
            />

            {/* Area Fill & Smooth Trend Line */}
            {areaPath && (
              <path d={areaPath} fill="url(#peakAreaGrad)" className="text-theme" />
            )}
            {linePath && plottedPoints.length >= 2 && (
              <path
                d={linePath}
                fill="none"
                stroke="var(--text-primary)"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}

            {/* All 8 Sem X-Axis Labels + Interactive Nodes */}
            {SEM_NUMS.map((sem) => {
              const x = getX(sem);
              const pt = plottedPoints.find((p) => p.sem === sem);
              const isSelected = activeHighlight?.sem === sem;

              return (
                <g
                  key={sem}
                  onClick={() => pt && setSelectedGraphSem(sem)}
                  className={pt ? "cursor-pointer" : ""}
                >
                  {/* Baseline subtle slot dot for empty sems */}
                  {!pt && (
                    <circle
                      cx={x}
                      cy={H - padBottom}
                      r="2.2"
                      fill="var(--text-muted)"
                      opacity="0.3"
                    />
                  )}

                  {pt && (
                    <>
                      {isSelected && (
                        <circle
                          cx={pt.x}
                          cy={pt.y}
                          r="9"
                          fill="var(--text-primary)"
                          opacity="0.14"
                        />
                      )}
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={isSelected ? "4.6" : "3.6"}
                        fill="var(--bg-app)"
                        stroke={
                          pt.val >= targetNum ? "#10b981" : "var(--text-primary)"
                        }
                        strokeWidth="2.4"
                      />
                    </>
                  )}

                  <text
                    x={x}
                    y={H - 7}
                    textAnchor="middle"
                    fontSize="9.5"
                    className="font-mono"
                    fill={
                      sem === viewingSem
                        ? "var(--text-primary)"
                        : "var(--text-muted)"
                    }
                    fontWeight={sem === viewingSem ? "700" : "500"}
                  >
                    S{sem}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* Comparison & Target Radar Mini Cards */}
      <div className="soothe-enter grid grid-cols-2 gap-2.5">
        <div className="glass-card rounded-2xl p-4 space-y-1.5">
          <div className="flex items-center justify-between text-theme-sub">
            <span className="text-[11px]">Prev vs Latest</span>
            <TrendingUp size={14} />
          </div>
          {latestSem && prevSem ? (
            <>
              <p className="font-display text-xl font-bold tabular-nums text-theme">
                {prevSem.effectiveSgpi.toFixed(2)}{" "}
                <span className="text-theme-muted font-normal text-sm">→</span>{" "}
                {latestSem.effectiveSgpi.toFixed(2)}
              </p>
              <p className="text-[10px] font-mono text-theme-sub">
                Sem {prevSem.sem} to Sem {latestSem.sem}
              </p>
            </>
          ) : (
            <>
              <p className="font-display text-lg font-bold text-theme">--</p>
              <p className="text-[10px] font-mono text-theme-muted">
                Need 2+ sems to compare
              </p>
            </>
          )}
        </div>

        <div className="glass-card rounded-2xl p-4 space-y-1.5">
          <div className="flex items-center justify-between text-theme-sub">
            <span className="text-[11px]">
              {bestSem ? "Best Semester" : "Next Target"}
            </span>
            {bestSem ? <Award size={14} /> : <Target size={14} />}
          </div>
          {bestSem ? (
            <>
              <p className="font-display text-xl font-bold tabular-nums text-theme">
                {bestSem.effectiveSgpi.toFixed(2)}{" "}
                <span className="text-xs font-mono text-emerald-500">
                  S{bestSem.sem}
                </span>
              </p>
              <p className="text-[10px] font-mono text-theme-sub">
                {requiredNextSgpi !== null
                  ? requiredNextSgpi > 10
                    ? `Need >10 next sem`
                    : requiredNextSgpi <= 0
                    ? `Target locked in`
                    : `Next sem goal: ${requiredNextSgpi.toFixed(2)}`
                  : "Highest SGPI so far"}
              </p>
            </>
          ) : (
            <>
              <p className="font-display text-lg font-bold text-theme">
                {targetNum.toFixed(1)}
              </p>
              <p className="text-[10px] font-mono text-theme-muted">
                Start logging marks
              </p>
            </>
          )}
        </div>
      </div>

      {/* All 8 Semesters List (Switch to Full Sem or Quick-Edit SGPA) */}
      <div className="soothe-enter space-y-2.5 pt-1">
        <div className="flex items-center justify-between px-1">
          <h2 className="font-display text-base font-semibold text-theme">
            All Semesters
          </h2>
          <span className="text-[11px] font-mono text-theme-muted">
            Switch or quick-fill
          </span>
        </div>

        <div className="space-y-2">
          {semSummaries.map((s) => {
            const isEditing = editingSem === s.sem;
            const isCurrent = s.sem === currentSem;
            const isViewing = s.sem === viewingSem;

            return (
              <div
                key={s.sem}
                className="glass-card rounded-2xl p-3.5 transition-all"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center font-mono text-xs font-bold shrink-0 ${
                        isViewing
                          ? "btn-primary"
                          : "glass-input text-theme"
                      }`}
                    >
                      S{s.sem}
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="text-sm font-semibold text-theme">
                          Semester {s.sem}
                        </p>
                        {isCurrent && (
                          <span className="text-[9px] font-mono uppercase px-1.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500">
                            Current
                          </span>
                        )}
                      </div>

                      <p className="text-[11px] font-mono text-theme-sub truncate mt-0.5">
                        {s.source === "marks"
                          ? `${s.gradedSubjects}/${s.subjectCount} graded · ${s.credits} cr`
                          : s.source === "quick"
                          ? `Quick entry${s.credits > 0 ? ` · ${s.credits} cr` : ""}`
                          : s.subjectCount > 0
                          ? `${s.subjectCount} courses · marks pending`
                          : "Empty semester"}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <span
                      className={`font-mono text-sm font-bold tabular-nums mr-1 ${
                        s.effectiveSgpi !== null ? "text-theme" : "text-theme-muted"
                      }`}
                    >
                      {formatNum(s.effectiveSgpi)}
                    </span>

                    <button
                      type="button"
                      onClick={() =>
                        isEditing ? setEditingSem(null) : startQuickEdit(s)
                      }
                      title="Quick SGPA"
                      className="w-8 h-8 rounded-full glass-input flex items-center justify-center text-theme-sub hover:text-theme cursor-pointer transition"
                    >
                      {isEditing ? <X size={13} /> : <Pencil size={13} />}
                    </button>

                    <button
                      type="button"
                      onClick={() => onOpenSemester(s.sem)}
                      title={`Open Semester ${s.sem}`}
                      className="px-2.5 h-8 rounded-full glass-input hover:opacity-90 flex items-center gap-1 text-[11px] font-semibold text-theme cursor-pointer transition"
                    >
                      <span>Open</span>
                      <ArrowUpRight size={12} />
                    </button>
                  </div>
                </div>

                {/* Inline Quick SGPA Form */}
                {isEditing && (
                  <form
                    onSubmit={handleSaveEdit}
                    className="mt-3 pt-3 border-t border-theme space-y-2.5"
                  >
                    {s.source === "marks" && (
                      <p className="text-[11px] text-theme-sub">
                        Auto-calculated from subject marks. Clear marks or open this sem
                        to edit individual subjects.
                      </p>
                    )}

                    <div className="grid grid-cols-2 gap-2">
                      <label className="glass-input rounded-xl px-3 py-2 block">
                        <span className="text-[10px] font-mono text-theme-sub block">
                          SGPA (0–10)
                        </span>
                        <input
                          type="text"
                          inputMode="decimal"
                          value={sgpiInput}
                          onChange={(e) => setSgpiInput(e.target.value)}
                          placeholder="e.g. 8.95"
                          className="w-full bg-transparent text-sm font-mono font-bold text-theme outline-none mt-0.5"
                        />
                      </label>

                      <label className="glass-input rounded-xl px-3 py-2 block">
                        <span className="text-[10px] font-mono text-theme-sub block">
                          Credits (Optional)
                        </span>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={creditsInput}
                          onChange={(e) => setCreditsInput(e.target.value)}
                          placeholder="e.g. 22"
                          className="w-full bg-transparent text-sm font-mono font-bold text-theme outline-none mt-0.5"
                        />
                      </label>
                    </div>

                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingSem(null)}
                        className="px-3.5 py-2 rounded-full glass-input text-xs font-semibold text-theme-sub cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="px-4 py-2 rounded-full btn-primary text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Check size={13} /> Save
                      </button>
                    </div>
                  </form>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
