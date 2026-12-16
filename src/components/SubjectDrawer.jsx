import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { Trash2 } from "lucide-react";
import { calcSubjectStats } from "../data/vitTemplates";

export default function SubjectDrawer({ subject, onClose, onUpdate, onDelete }) {
  const backdropRef = useRef(null);
  const sheetRef = useRef(null);
  const [confirmRemove, setConfirmRemove] = useState(false);

  useEffect(() => {
    setConfirmRemove(false);
    if (!subject) return;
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

  if (!subject) return null;

  const st = calcSubjectStats(subject);
  const hasInternal =
    subject.isaDirect !== "" || subject.mse1 !== "" || subject.mse2 !== "";
  const barWidth = Math.min(100, Math.max(0, st.pct));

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
            <p className="text-[11px] font-mono text-theme-sub uppercase tracking-wider">
              {subject.code} · {subject.credits} Credits · {subject.mode}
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
                <span className="text-sm font-mono text-theme-sub">
                  /{subject.totalMax}
                </span>
              </div>

              <div className="text-right">
                <span className="text-[11px] text-theme-sub block">Grade</span>
                <span className="text-xl font-bold font-mono text-theme">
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

            <div className="flex justify-between text-[11px] font-mono text-theme-sub">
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
                label="ISA"
                max={subject.isaMax}
                value={subject.isaDirect}
                onChange={(v) => onUpdate(subject.code, "isaDirect", v)}
              />
              <InputTile
                label="ESE"
                max={subject.eseMax}
                value={subject.ese}
                onChange={(v) => onUpdate(subject.code, "ese", v)}
              />
            </div>
          </div>

          <div className="space-y-2.5">
            <p className="text-xs font-medium text-theme-sub px-1">
              ESE Target Radar
            </p>
            {!hasInternal ? (
              <div className="glass-input rounded-2xl p-4 text-xs text-theme-sub">
                Enter your MSE / ISA marks first to see exact ESE targets.
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2.5">
                <div className="glass-input rounded-2xl p-3.5">
                  <span className="text-[11px] text-theme-sub">For A (9 Pt)</span>
                  <p className="text-lg font-bold font-mono text-theme mt-1">
                    {st.needForA === null
                      ? "Not possible"
                      : `${st.needForA}/${subject.eseMax}`}
                  </p>
                </div>
                <div className="glass-input rounded-2xl p-3.5">
                  <span className="text-[11px] text-theme-sub">For O (10 Pt)</span>
                  <p className="text-lg font-bold font-mono text-emerald-500 mt-1">
                    {st.needForO === null
                      ? "Not possible"
                      : `${st.needForO}/${subject.eseMax}`}
                  </p>
                </div>
              </div>
            )}
          </div>

          {onDelete && (
            <div className="pt-2 border-t border-theme">
              {!confirmRemove ? (
                <button
                  type="button"
                  onClick={() => setConfirmRemove(true)}
                  className="w-full py-2.5 rounded-2xl text-xs font-semibold text-rose-500/85 hover:bg-rose-500/10 flex items-center justify-center gap-1.5 cursor-pointer transition"
                >
                  <Trash2 size={13} />
                  Remove Course from Semester
                </button>
              ) : (
                <div className="flex items-center justify-between gap-2 glass-input rounded-2xl px-3.5 py-2.5">
                  <span className="text-xs text-theme-sub">Remove this course?</span>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => setConfirmRemove(false)}
                      className="px-3 py-1.5 rounded-full glass-card text-xs font-semibold text-theme-sub cursor-pointer"
                    >
                      Keep
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(subject.code)}
                      className="px-3 py-1.5 rounded-full bg-rose-500 text-white text-xs font-semibold cursor-pointer"
                    >
                      Remove
                    </button>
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
      <div className="flex justify-between text-[11px] font-mono text-theme-sub">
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
