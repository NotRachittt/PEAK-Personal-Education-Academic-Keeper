import { useEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import { Check, ChevronDown, Plus, Bell } from "lucide-react";
import {
  ASSIGNMENT_COUNT,
  ASSIGNMENT_MAX_SCORE,
  calcAssignmentStats,
  calcSubjectStats,
} from "../data/vitTemplates";

const SCORE_PRESETS = [10, 9, 8, 7];

function addDaysISO(delta) {
  const d = new Date();
  d.setDate(d.getDate() + delta);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export default function SubjectDrawer({
  subject,
  onClose,
  onUpdate,
  onAddReminder,
  onVibrate,
}) {
  const backdropRef = useRef(null);
  const sheetRef = useRef(null);

  const [assgOpen, setAssgOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(null);
  const [remindedIdx, setRemindedIdx] = useState(null);

  useEffect(() => {
    if (!subject) return;
    const stats = calcAssignmentStats(subject.assignments, subject.isaMax);
    setAssgOpen(stats.doneCount > 0 || stats.givenCount > 0);
    setActiveIdx(null);
    setRemindedIdx(null);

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
      subject
        ? calcAssignmentStats(subject.assignments, subject.isaMax)
        : null,
    [subject?.assignments, subject?.isaMax]
  );

  if (!subject || !assgStats) return null;

  const st = calcSubjectStats(subject);
  const hasInternal =
    subject.isaDirect !== "" || subject.mse1 !== "" || subject.mse2 !== "";
  const barWidth = Math.min(100, Math.max(0, st.pct));
  const showAssignments = subject.mode !== "Project" && Number(subject.isaMax) > 0;

  const commitAssignments = (nextItems) => {
    const nextStats = calcAssignmentStats(nextItems, subject.isaMax);
    const patch = { assignments: nextItems };

    // Auto-sync ISA only when submitted count changes or stays > 0
    if (nextStats.doneCount > 0) {
      patch.isaDirect = String(nextStats.scaledIsa);
    } else if (assgStats.doneCount > 0) {
      patch.isaDirect = "";
    }

    onUpdate(subject.code, patch);
  };

  const setItemStatus = (idx, status) => {
    onVibrate?.();
    const nextItems = assgStats.items.map((item, i) => {
      if (i !== idx) return item;
      if (status === "done") {
        return {
          status: "done",
          score: item.score !== "" ? item.score : String(ASSIGNMENT_MAX_SCORE),
        };
      }
      if (status === "given") {
        return { status: "given", score: "" };
      }
      return { status: "none", score: "" };
    });
    commitAssignments(nextItems);
  };

  const setItemScore = (idx, rawScore) => {
    const cleaned =
      rawScore === ""
        ? ""
        : String(Math.min(ASSIGNMENT_MAX_SCORE, Math.max(0, Number(rawScore))));
    const nextItems = assgStats.items.map((item, i) =>
      i === idx ? { status: "done", score: cleaned } : item
    );
    commitAssignments(nextItems);
  };

  const quickMarkNextDone = () => {
    onVibrate?.();
    const targetIdx = assgStats.items.findIndex((item) => item.status !== "done");
    if (targetIdx === -1) return;
    const nextItems = assgStats.items.map((item, i) =>
      i === targetIdx
        ? { status: "done", score: String(ASSIGNMENT_MAX_SCORE) }
        : item
    );
    commitAssignments(nextItems);
    setActiveIdx(targetIdx);
  };

  const handleQuickRemind = async (idx, daysAhead) => {
    if (!onAddReminder) return;
    onVibrate?.();
    const numStr = String(idx + 1).padStart(2, "0");
    await onAddReminder({
      id: `rem_${subject.code}_a${numStr}_${Date.now()}`,
      title: `${subject.name} · Assignment ${numStr}`,
      category: "Submission",
      courseCode: subject.code,
      date: addDaysISO(daysAhead),
      done: false,
      createdAt: Date.now(),
    });
    setRemindedIdx(idx);
    setTimeout(() => setRemindedIdx(null), 1800);
  };

  const selectedItem = activeIdx !== null ? assgStats.items[activeIdx] : null;
  const allDone = assgStats.doneCount === ASSIGNMENT_COUNT;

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
              {subject.name}
            </h3>
          </div>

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
                <span className="text-xl font-bold tabular-nums text-theme">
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
                style={{
                  width: `${barWidth}%`,
                  backgroundColor: "var(--btn-primary-bg)",
                }}
              />
            </div>

            <div className="flex justify-between text-[11px] tabular-nums text-theme-sub">
              <span>
                Internal: {st.internalTotal}/{subject.isaMax + subject.mseMax}
              </span>
              {subject.mseMax > 0 && (
                <span>
                  MSE Avg: {st.mseFinal}/{subject.mseMax}
                </span>
              )}
            </div>
          </div>

          <div className="space-y-2.5">
            <p className="text-xs font-medium text-theme-sub px-1">Marks Entry</p>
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
              <InputTile
                label={assgStats.doneCount > 0 ? "ISA · Synced" : "ISA"}
                max={subject.isaMax}
                value={subject.isaDirect}
                onChange={(v) => onUpdate(subject.code, "isaDirect", v)}
              />
              {subject.eseMax > 0 && (
                <InputTile
                  label="ESE"
                  max={subject.eseMax}
                  value={subject.ese}
                  onChange={(v) => onUpdate(subject.code, "ese", v)}
                />
              )}
            </div>
          </div>

          {/* =====================================================
              11-ASSIGNMENT CHECKLIST (BEST 10 AUTO-DROP)
              ===================================================== */}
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
                    {assgStats.doneCount === 0 && assgStats.givenCount === 0
                      ? "Track given, submitted & auto-calc ISA"
                      : `${assgStats.doneCount}/11 submitted${
                          assgStats.givenCount > 0
                            ? ` · ${assgStats.givenCount} given`
                            : ""
                        }${
                          assgStats.scaledIsa !== null
                            ? ` · ${assgStats.scaledIsa}/${subject.isaMax} ISA`
                            : ""
                        }`}
                  </p>
                </div>

                <ChevronDown
                  size={15}
                  className={`text-theme-sub shrink-0 transition-transform duration-300 ${
                    assgOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              <div className={`inline-expand-wrap ${assgOpen ? "is-open" : ""}`}>
                <div className="inline-expand-inner">
                  <div className="px-4 pb-4 pt-1 border-t border-theme space-y-3.5">
                    {/* 6x2 Symmetrical Grid: A01..A11 + Quick +1 */}
                    <div className="grid grid-cols-6 gap-1.5 pt-2">
                      {assgStats.items.map((item, idx) => {
                        const isSelected = activeIdx === idx;
                        const isDropped = assgStats.droppedIndex === idx;
                        const numLabel = String(idx + 1).padStart(2, "0");
                        const scoreDisplay =
                          item.status === "done"
                            ? item.score !== ""
                              ? item.score
                              : String(ASSIGNMENT_MAX_SCORE)
                            : null;

                        return (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => {
                              onVibrate?.();
                              setActiveIdx((cur) => (cur === idx ? null : idx));
                            }}
                            style={
                              item.status === "done" && !isDropped
                                ? {
                                    background: "rgba(16, 185, 129, 0.12)",
                                    borderColor: isSelected
                                      ? "rgba(16, 185, 129, 0.7)"
                                      : "rgba(16, 185, 129, 0.28)",
                                  }
                                : isSelected
                                ? { borderColor: "var(--input-focus-border)" }
                                : undefined
                            }
                            className={`h-12 rounded-xl border flex flex-col items-center justify-center gap-0.5 cursor-pointer active:scale-95 transition ${
                              item.status === "done" && isDropped
                                ? "glass-input opacity-45"
                                : item.status === "done"
                                ? "text-emerald-500"
                                : item.status === "given"
                                ? "glass-input text-theme"
                                : "glass-input text-theme-muted"
                            }`}
                          >
                            <span
                              className={`text-[10px] font-semibold tabular-nums leading-none ${
                                isDropped ? "line-through" : ""
                              }`}
                            >
                              {numLabel}
                            </span>

                            {item.status === "done" ? (
                              <span
                                className={`text-[10px] font-bold tabular-nums leading-none ${
                                  isDropped ? "line-through text-theme-sub" : ""
                                }`}
                              >
                                {scoreDisplay}
                              </span>
                            ) : item.status === "given" ? (
                              <span className="w-1.5 h-1.5 rounded-full bg-current opacity-85 mt-0.5" />
                            ) : (
                              <span className="text-[10px] opacity-30 leading-none">
                                —
                              </span>
                            )}
                          </button>
                        );
                      })}

                      {/* 12th Cell: 1-Tap Mark Next Submitted */}
                      <button
                        type="button"
                        disabled={allDone}
                        onClick={quickMarkNextDone}
                        title={allDone ? "All 11 submitted" : "Mark next as submitted"}
                        className={`h-12 rounded-xl flex flex-col items-center justify-center gap-0.5 cursor-pointer active:scale-95 transition ${
                          allDone
                            ? "glass-input opacity-40 cursor-default text-emerald-500"
                            : "btn-primary"
                        }`}
                      >
                        {allDone ? <Check size={14} /> : <Plus size={14} />}
                        <span className="text-[9px] font-semibold leading-none">
                          {allDone ? "11/11" : "Next"}
                        </span>
                      </button>
                    </div>

                    {/* Inline Editor for Selected Assignment */}
                    {selectedItem && (
                      <div className="glass-input rounded-2xl p-3 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-theme tabular-nums">
                            Assignment {String(activeIdx + 1).padStart(2, "0")}
                          </span>

                          {assgStats.droppedIndex === activeIdx ? (
                            <span className="text-[10px] font-medium text-theme-muted">
                              Lowest · Dropped (Best 10)
                            </span>
                          ) : (
                            <span className="text-[10px] text-theme-muted">
                              {selectedItem.status === "done"
                                ? "Submitted"
                                : selectedItem.status === "given"
                                ? "Assigned · Pending"
                                : "Not given yet"}
                            </span>
                          )}
                        </div>

                        {/* 3-State Segmented Control */}
                        <div className="grid grid-cols-3 gap-1.5">
                          {[
                            { id: "none", label: "Not Given" },
                            { id: "given", label: "Given" },
                            { id: "done", label: "Submitted" },
                          ].map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => setItemStatus(activeIdx, opt.id)}
                              className={`h-9 rounded-xl text-[11px] font-semibold cursor-pointer transition ${
                                selectedItem.status === opt.id
                                  ? "btn-primary"
                                  : "glass-card text-theme-sub"
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>

                        {/* Score Entry when Submitted */}
                        {selectedItem.status === "done" && (
                          <div className="flex items-center justify-between gap-2 pt-0.5">
                            <div className="flex items-center gap-1">
                              {SCORE_PRESETS.map((p) => (
                                <button
                                  key={p}
                                  type="button"
                                  onClick={() => {
                                    onVibrate?.();
                                    setItemScore(activeIdx, String(p));
                                  }}
                                  className={`w-8 h-8 rounded-lg text-xs font-semibold tabular-nums cursor-pointer transition ${
                                    Number(selectedItem.score) === p
                                      ? "btn-primary"
                                      : "glass-card text-theme-sub"
                                  }`}
                                >
                                  {p}
                                </button>
                              ))}
                            </div>

                            <div className="flex items-center gap-1 glass-card rounded-lg px-2.5 h-8">
                              <input
                                type="number"
                                step="0.5"
                                min="0"
                                max={ASSIGNMENT_MAX_SCORE}
                                value={selectedItem.score}
                                onChange={(e) =>
                                  setItemScore(activeIdx, e.target.value)
                                }
                                placeholder="10"
                                className="w-9 bg-transparent text-right text-xs font-bold tabular-nums text-theme outline-none"
                              />
                              <span className="text-[11px] text-theme-muted tabular-nums">
                                /{ASSIGNMENT_MAX_SCORE}
                              </span>
                            </div>
                          </div>
                        )}

                        {/* Quick Home Reminder when Given */}
                        {selectedItem.status === "given" && onAddReminder && (
                          <div className="flex items-center justify-between gap-2 pt-0.5">
                            <span className="inline-flex items-center gap-1.5 text-[11px] text-theme-sub">
                              <Bell size={12} />
                              {remindedIdx === activeIdx
                                ? "Added to Home Reminders"
                                : "Remind on Home"}
                            </span>
                            {remindedIdx !== activeIdx && (
                              <div className="flex items-center gap-1">
                                {[
                                  { label: "Tmrw", d: 1 },
                                  { label: "+3d", d: 3 },
                                  { label: "+7d", d: 7 },
                                ].map((opt) => (
                                  <button
                                    key={opt.label}
                                    type="button"
                                    onClick={() =>
                                      handleQuickRemind(activeIdx, opt.d)
                                    }
                                    className="px-2 h-7 rounded-lg glass-card text-[10px] font-semibold text-theme cursor-pointer active:scale-95 transition"
                                  >
                                    {opt.label}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Clean Summary Footer */}
                    <div className="flex items-center justify-between gap-2 text-[11px] text-theme-sub tabular-nums pt-0.5">
                      <span>
                        {assgStats.droppedIndex !== null
                          ? `Dropped A${String(assgStats.droppedIndex + 1).padStart(
                              2,
                              "0"
                            )} · Best 10: ${assgStats.bestSum}/${assgStats.maxBestSum}`
                          : assgStats.doneCount > 0
                          ? `Total: ${assgStats.bestSum}/${assgStats.maxBestSum}`
                          : "Tap any slot to mark Given or Submitted"}
                      </span>

                      {assgStats.paceIsa !== null && (
                        <span className="text-theme-muted shrink-0">
                          Pace {assgStats.paceIsa}/{subject.isaMax}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {subject.eseMax > 0 && (
            <div className="space-y-2.5">
              <p className="text-xs font-medium text-theme-sub px-1">
                ESE Target Radar
              </p>
              {!hasInternal ? (
                <div className="glass-input rounded-2xl p-4 text-xs text-theme-sub">
                  Enter your internal marks first to see exact ESE targets.
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="glass-input rounded-2xl p-3.5">
                    <span className="text-[11px] text-theme-sub">For A (9 Pt)</span>
                    <p className="text-lg font-bold tabular-nums text-theme mt-1">
                      {st.needForA === null
                        ? "Not possible"
                        : `${st.needForA}/${subject.eseMax}`}
                    </p>
                  </div>
                  <div className="glass-input rounded-2xl p-3.5">
                    <span className="text-[11px] text-theme-sub">For O (10 Pt)</span>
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
  return (
    <label className="block glass-input rounded-2xl px-3.5 py-2.5">
      <div className="flex justify-between text-[11px] tabular-nums text-theme-sub">
        <span>{label}</span>
        <span>/{max}</span>
      </div>
      <input
        type="number"
        placeholder="0"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full bg-transparent text-lg font-bold tabular-nums text-theme outline-none mt-0.5 placeholder:opacity-35"
      />
    </label>
  );
}