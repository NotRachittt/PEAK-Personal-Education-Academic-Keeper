import { useEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import KineticText from "./KineticText";
import { Check, ChevronDown, Plus, Award } from "lucide-react";
import {
  ASSIGNMENT_COUNT,
  calcAssignmentStats,
  calcSubjectStats,
} from "../data/vitTemplates";

export default function SubjectDrawer({ subject, onClose, onUpdate, onVibrate }) {
  const backdropRef = useRef(null);
  const sheetRef = useRef(null);

  const [assgOpen, setAssgOpen] = useState(false);
  const [eseEditorOpen, setEseEditorOpen] = useState(false);

  useEffect(() => {
    if (!subject) return;
    const stats = calcAssignmentStats(subject.assignments, subject.isaMax);
    setAssgOpen(stats.doneCount > 0);
    setEseEditorOpen(false);

    gsap.fromTo(
      backdropRef.current,
      { opacity: 0 },
      { opacity: 1, duration: 0.3, ease: "power2.out" }
    );
    gsap.fromTo(
      sheetRef.current,
      { y: "100%", opacity: 0.9 },
      { y: "0%", opacity: 1, duration: 0.44, ease: "expo.out" }
    );

    const onKey = (e) => {
      if (e.key === "Escape") handleClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [subject?.code]);

  const handleClose = () => {
    gsap.to(backdropRef.current, { opacity: 0, duration: 0.22, ease: "power2.inOut" });
    gsap.to(sheetRef.current, {
      y: "100%",
      duration: 0.3,
      ease: "power3.in",
      onComplete: onClose,
    });
  };

  const assgStats = useMemo(
    () =>
      subject ? calcAssignmentStats(subject.assignments, subject.isaMax) : null,
    [subject?.assignments, subject?.isaMax]
  );

  if (!subject || !assgStats) return null;

  const st = calcSubjectStats(subject);
  const hasInternal =
    subject.isaDirect !== "" || subject.mse1 !== "" || subject.mse2 !== "";
  const hasEseScore =
    subject.eseMax > 0 && subject.ese !== "" && subject.ese !== undefined;
  const barWidth = Math.min(100, Math.max(0, st.pct));
  const showAssignments = subject.mode !== "Project" && Number(subject.isaMax) > 0;
  const allDone = assgStats.doneCount === ASSIGNMENT_COUNT;

  const barColor =
    st.grade === "O"
      ? "#10b981"
      : st.grade === "A"
        ? "#38bdf8"
        : st.grade !== "-"
          ? "#f59e0b"
          : hasInternal
            ? "#38bdf8"
            : "var(--btn-primary-bg)";

  const commitAssignments = (nextItems) => {
    const nextStats = calcAssignmentStats(nextItems, subject.isaMax);
    const patch = { assignments: nextItems };
    if (nextStats.doneCount > 0) {
      patch.isaDirect = String(nextStats.scaledIsa);
    } else if (assgStats.doneCount > 0) {
      patch.isaDirect = "";
    }
    onUpdate(subject.code, patch);
  };

  const toggleAssignment = (idx) => {
    onVibrate?.();
    const nextItems = assgStats.items.map((item, i) =>
      i === idx
        ? { status: item.status === "done" ? "none" : "done" }
        : item
    );
    commitAssignments(nextItems);
  };

  const quickMarkNext = () => {
    onVibrate?.();
    const targetIdx = assgStats.items.findIndex((item) => item.status !== "done");
    if (targetIdx === -1) return;
    const nextItems = assgStats.items.map((item, i) =>
      i === targetIdx ? { status: "done" } : item
    );
    commitAssignments(nextItems);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      <div
        ref={backdropRef}
        onClick={handleClose}
        className="fixed inset-0 backdrop-blur-md"
        style={{ background: "var(--backdrop-scrim)" }}
      />

      <div
        ref={sheetRef}
        className="glass-sheet relative z-10 w-full max-w-md max-h-[90vh] rounded-t-[32px] flex flex-col overflow-hidden"
      >
        <div className="flex justify-center pt-3.5 pb-2">
          <div className="w-11 h-1 rounded-full bg-current opacity-20" />
        </div>

        <div className="px-5 pb-6 space-y-5 overflow-y-auto flex-1">
          <div className="text-center pt-1">
            <p className="text-[11px] font-medium text-theme-sub uppercase tracking-wider">
              {subject.mode}
            </p>
            <h3 className="font-display text-xl font-bold text-theme mt-1 leading-snug">
              <KineticText
                text={subject.name}
                triggerKey={subject.code}
                className="justify-center"
                baseDelayMs={70}
              />
            </h3>
          </div>

          {/* Live Score Summary Card */}
          <div className="glass-card rounded-2xl p-4 space-y-3">
            <div className="flex items-baseline justify-between">
              <div className="flex items-baseline gap-1">
                <span className="font-display text-4xl font-bold tabular-nums text-theme">
                  {st.grandTotal}
                </span>
                <span className="text-sm tabular-nums text-theme-sub">
                  /{subject.totalMax}
                </span>
              </div>

              <div className="text-right">
                <span className="text-[11px] text-theme-sub block">Grade</span>
                <span
                  className={`text-xl font-bold tabular-nums ${st.grade === "O"
                    ? "text-emerald-500"
                    : st.grade === "A"
                      ? "text-sky-400"
                      : "text-theme"
                    }`}
                >
                  {st.grade}{" "}
                  <span className="text-xs font-normal text-theme-sub">
                    ({st.pct}%)
                  </span>
                </span>
              </div>
            </div>

            <div className="h-1.5 w-full rounded-full overflow-hidden glass-input">
              <div
                className="h-full rounded-full transition-all duration-500 ease-out"
                style={{ width: `${barWidth}%`, backgroundColor: barColor }}
              />
            </div>

            <div className="flex justify-between text-[11px] tabular-nums text-theme-sub">
              <span>
                Internal: {st.internalTotal}/{subject.isaMax + subject.mseMax}
              </span>
              {subject.mseMax > 0 && (
                <span>
                  {st.isProvisionalMse ? "MSE (Provisional): " : "MSE Avg: "}
                  {st.mseFinal}/{subject.mseMax}
                </span>
              )}
            </div>
          </div>

          {/* Internals Entry Only (No ESE Box Here) */}
          <div className="space-y-2.5">
            <p className="text-xs font-medium text-theme-sub px-1">
              Internal Marks
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              {subject.mseMax > 0 && (
                <>
                  <InputTile
                    label="MSE 1"
                    max={subject.mseMax}
                    value={subject.mse1}
                    onChange={(v) => onUpdate(subject.code, "mse1", v)}
                  />
                  <InputTile
                    label="MSE 2"
                    max={subject.mseMax}
                    value={subject.mse2}
                    onChange={(v) => onUpdate(subject.code, "mse2", v)}
                  />
                </>
              )}
              <div className="col-span-2">
                <InputTile
                  label={assgStats.doneCount > 0 ? "ISA · Auto from Assignments" : "ISA"}
                  max={subject.isaMax}
                  value={subject.isaDirect}
                  onChange={(v) => onUpdate(subject.code, "isaDirect", v)}
                />
              </div>
            </div>
          </div>

          {/* 1-Tap 11-Assignment Checklist (Submitted / Not Submitted Only) */}
          {showAssignments && (
            <div className="glass-card rounded-2xl overflow-hidden">
              <button
                type="button"
                onClick={() => {
                  onVibrate?.();
                  setAssgOpen((o) => !o);
                }}
                className="w-full px-4 py-3.5 flex items-center justify-between gap-3 cursor-pointer"
              >
                <div className="text-left min-w-0">
                  <p className="text-xs font-semibold text-theme">
                    Assignments · Best 10 of 11
                  </p>
                  <p className="text-[11px] text-theme-sub mt-0.5 tabular-nums">
                    {assgStats.doneCount === 0
                      ? "Tap to mark submitted"
                      : `${assgStats.doneCount}/11 submitted · ${assgStats.scaledIsa}/${subject.isaMax} ISA`}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {assgStats.doneCount >= 10 && (
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500">
                      Full ISA
                    </span>
                  )}
                  <ChevronDown
                    size={15}
                    className={`text-theme-sub transition-transform duration-300 ${assgOpen ? "rotate-180" : ""
                      }`}
                  />
                </div>
              </button>

              <div className={`inline-expand-wrap ${assgOpen ? "is-open" : ""}`}>
                <div className="inline-expand-inner">
                  <div className="px-4 pb-4 pt-1 border-t border-theme space-y-3">
                    <div className="grid grid-cols-6 gap-1.5 pt-2">
                      {assgStats.items.map((item, idx) => {
                        const isDone = item.status === "done";
                        const numLabel = String(idx + 1).padStart(2, "0");

                        return (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => toggleAssignment(idx)}
                            style={
                              isDone
                                ? {
                                  background: "rgba(16, 185, 129, 0.14)",
                                  borderColor: "rgba(16, 185, 129, 0.35)",
                                }
                                : undefined
                            }
                            className={`h-11 rounded-xl border flex flex-col items-center justify-center gap-0.5 cursor-pointer active:scale-90 transition ${isDone
                              ? "text-emerald-500"
                              : "glass-input text-theme-muted hover:text-theme"
                              }`}
                          >
                            <span className="text-[11px] font-semibold tabular-nums leading-none">
                              {numLabel}
                            </span>
                            {isDone && <Check size={11} strokeWidth={2.6} />}
                          </button>
                        );
                      })}

                      <button
                        type="button"
                        disabled={allDone}
                        onClick={quickMarkNext}
                        className={`h-11 rounded-xl flex flex-col items-center justify-center gap-0.5 cursor-pointer active:scale-90 transition ${allDone
                          ? "glass-input opacity-45 cursor-default text-emerald-500"
                          : "btn-primary"
                          }`}
                      >
                        {allDone ? <Check size={13} /> : <Plus size={13} />}
                        <span className="text-[9px] font-semibold leading-none">
                          {allDone ? "Done" : "+1"}
                        </span>
                      </button>
                    </div>

                    <p className="text-[11px] text-theme-muted tabular-nums">
                      {assgStats.hasExtra
                        ? "Best 10 counted · 11th saved as spare"
                        : assgStats.doneCount === 10
                          ? "10/10 counted · Full ISA unlocked"
                          : `${assgStats.doneCount}/10 needed for full ISA · Tap any number to toggle`}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ESE Target Radar (Flips cleanly to Result Mode only when ESE is entered) */}
          {subject.eseMax > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between px-1">
                <p className="text-xs font-medium text-theme-sub">
                  {hasEseScore ? "Final ESE Result" : "ESE Target Radar"}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    onVibrate?.();
                    setEseEditorOpen((o) => !o);
                  }}
                  className="text-[11px] font-semibold text-sky-400 hover:opacity-80 cursor-pointer transition"
                >
                  {eseEditorOpen
                    ? "Hide"
                    : hasEseScore
                      ? "Edit ESE"
                      : "Got ESE result?"}
                </button>
              </div>

              {eseEditorOpen && (
                <div className="space-y-2">
                  <InputTile
                    label="ESE Score"
                    max={subject.eseMax}
                    value={subject.ese}
                    onChange={(v) => onUpdate(subject.code, "ese", v)}
                  />
                  {hasEseScore && (
                    <button
                      type="button"
                      onClick={() => {
                        onVibrate?.();
                        onUpdate(subject.code, "ese", "");
                        setEseEditorOpen(false);
                      }}
                      className="text-[11px] text-rose-500 px-1 cursor-pointer"
                    >
                      Clear ESE & show targets again
                    </button>
                  )}
                </div>
              )}

              {hasEseScore ? (
                <div
                  style={{
                    background:
                      st.grade === "O"
                        ? "rgba(16, 185, 129, 0.1)"
                        : st.grade === "A"
                          ? "rgba(56, 189, 248, 0.1)"
                          : undefined,
                    borderColor:
                      st.grade === "O"
                        ? "rgba(16, 185, 129, 0.28)"
                        : st.grade === "A"
                          ? "rgba(56, 189, 248, 0.28)"
                          : undefined,
                  }}
                  className="glass-card rounded-2xl p-4 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-10 h-10 rounded-full flex items-center justify-center ${st.grade === "O"
                        ? "bg-emerald-500/15 text-emerald-500"
                        : st.grade === "A"
                          ? "bg-sky-500/15 text-sky-400"
                          : "glass-input text-theme"
                        }`}
                    >
                      <Award size={18} />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-theme">
                        ESE {subject.ese}/{subject.eseMax}
                      </p>
                      <p className="text-[11px] text-theme-sub">
                        Final Grade {st.grade} ({st.pct}%)
                      </p>
                    </div>
                  </div>
                  <span
                    className={`text-sm font-bold tabular-nums px-3 py-1 rounded-full ${st.grade === "O"
                      ? "bg-emerald-500/15 text-emerald-500"
                      : st.grade === "A"
                        ? "bg-sky-500/15 text-sky-400"
                        : "glass-input text-theme"
                      }`}
                  >
                    {st.points} Pt
                  </span>
                </div>
              ) : !hasInternal ? (
                <div className="glass-input rounded-2xl p-4 text-xs text-theme-sub">
                  Enter internal marks above to see exact ESE marks needed for 9 & 10 pointer.
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2.5">
                  <div
                    style={{
                      background: "rgba(56, 189, 248, 0.08)",
                      borderColor: "rgba(56, 189, 248, 0.22)",
                    }}
                    className="rounded-2xl border p-3.5"
                  >
                    <span className="text-[11px] text-sky-400 font-medium">
                      For A (9 Pt)
                    </span>
                    <p className="text-lg font-bold tabular-nums text-theme mt-1">
                      {st.needForA === null
                        ? "Not possible"
                        : `${st.needForA}/${subject.eseMax}`}
                    </p>
                  </div>
                  <div
                    style={{
                      background: "rgba(16, 185, 129, 0.08)",
                      borderColor: "rgba(16, 185, 129, 0.22)",
                    }}
                    className="rounded-2xl border p-3.5"
                  >
                    <span className="text-[11px] text-emerald-500 font-medium">
                      For O (10 Pt)
                    </span>
                    <p className="text-lg font-bold tabular-nums text-emerald-500 mt-1">
                      {st.needForO === null
                        ? "Not possible"
                        : `${st.needForO}/${subject.eseMax}`}
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="p-4 pt-2">
          <button
            onClick={handleClose}
            className="w-full py-3.5 rounded-full btn-primary font-semibold text-sm active:scale-[0.98] transition-transform duration-200 cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

function InputTile({ label, max, value, onChange }) {
  const handleChange = (e) => {
    const raw = e.target.value;
    if (raw === "") {
      onChange("");
      return;
    }
    if (raw.startsWith("-")) return;
    const num = Number(raw);
    if (isNaN(num)) return;
    if (num > max) {
      onChange(String(max));
      return;
    }
    if (num < 0) {
      onChange("0");
      return;
    }
    onChange(raw);
  };

  return (
    <label className="block glass-input rounded-2xl px-3.5 py-2.5">
      <div className="flex justify-between text-[11px] font-mono text-theme-sub">
        <span>{label}</span>
        <span>/{max}</span>
      </div>
      <input
        type="number"
        inputMode="decimal"
        min={0}
        max={max}
        step="any"
        placeholder="0"
        value={value}
        onKeyDown={(e) => {
          if (["-", "+", "e", "E"].includes(e.key)) e.preventDefault();
        }}
        onChange={handleChange}
        className="w-full bg-transparent text-lg font-bold tabular-nums text-theme outline-none mt-0.5 placeholder:opacity-35"
      />
    </label>
  );
}
