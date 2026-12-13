import { useEffect, useRef } from "react";
import gsap from "gsap";
import { X } from "lucide-react";
import { calcSubjectStats } from "../data/vitTemplates";

export default function SubjectDrawer({ subject, onClose, onUpdate }) {
  const backdropRef = useRef(null);
  const panelRef = useRef(null);

  useEffect(() => {
    if (!subject) return;
    const isMobile = window.innerWidth < 640;

    gsap.fromTo(
      backdropRef.current,
      { opacity: 0 },
      { opacity: 1, duration: 0.2, ease: "power2.out" }
    );
    gsap.fromTo(
      panelRef.current,
      isMobile ? { y: "100%" } : { x: "100%" },
      isMobile
        ? { y: "0%", duration: 0.32, ease: "power3.out" }
        : { x: "0%", duration: 0.3, ease: "power3.out" }
    );

    const onKey = (e) => {
      if (e.key === "Escape") handleClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [subject?.code]);

  const handleClose = () => {
    const isMobile = window.innerWidth < 640;
    gsap.to(backdropRef.current, { opacity: 0, duration: 0.18 });
    gsap.to(panelRef.current, {
      ...(isMobile ? { y: "100%" } : { x: "100%" }),
      duration: 0.22,
      ease: "power2.in",
      onComplete: onClose,
    });
  };

  if (!subject) return null;

  const st = calcSubjectStats(subject);
  const hasInternal =
    subject.isaDirect !== "" || subject.mse1 !== "" || subject.mse2 !== "";
  const barWidth = Math.min(100, Math.max(0, st.pct));

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-stretch sm:justify-end">
      {/* Backdrop */}
      <div
        ref={backdropRef}
        onClick={handleClose}
        className="fixed inset-0 bg-black/30 dark:bg-black/60 backdrop-blur-[2px]"
      />

      {/* Drawer Panel */}
      <div
        ref={panelRef}
        className="relative z-10 w-full sm:w-[420px] max-h-[88vh] sm:max-h-none bg-white dark:bg-[#141414] sm:border-l border-t sm:border-t-0 border-neutral-200 dark:border-neutral-800 rounded-t-2xl sm:rounded-none shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Mobile drag handle */}
        <div className="sm:hidden flex justify-center pt-2.5 pb-1">
          <div className="w-10 h-1 rounded-full bg-neutral-300 dark:bg-neutral-700" />
        </div>

        {/* Header */}
        <div className="px-6 py-5 border-b border-neutral-200 dark:border-neutral-800 flex items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono text-neutral-500">
              <span>{subject.code}</span>
              <span>•</span>
              <span>{subject.credits} Credits</span>
              <span>•</span>
              <span>{subject.mode}</span>
            </div>
            <h3 className="text-lg font-bold mt-1 text-neutral-900 dark:text-neutral-100">
              {subject.name}
            </h3>
          </div>
          <button
            onClick={handleClose}
            className="p-1.5 rounded-lg text-neutral-500 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer transition"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-6 overflow-y-auto flex-1">
          {/* Live Score Summary */}
          <div className="p-4 rounded-xl bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 space-y-3">
            <div className="flex items-end justify-between">
              <div>
                <p className="text-xs text-neutral-500">Current Total</p>
                <p className="text-2xl font-bold tabular-nums mt-0.5">
                  {st.grandTotal}{" "}
                  <span className="text-sm font-normal text-neutral-400">
                    / {subject.totalMax}
                  </span>
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs text-neutral-500">Grade</p>
                <p className="text-2xl font-bold font-mono mt-0.5">
                  {st.grade}{" "}
                  <span className="text-xs font-normal text-neutral-500">
                    ({st.pct}%)
                  </span>
                </p>
              </div>
            </div>

            <div className="h-1.5 w-full bg-neutral-200 dark:bg-neutral-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-neutral-900 dark:bg-white rounded-full transition-all duration-300"
                style={{ width: `${barWidth}%` }}
              />
            </div>

            <div className="flex justify-between text-xs text-neutral-500 font-mono">
              <span>
                Internals: {st.internalTotal}/{subject.isaMax + subject.mseMax}
              </span>
              {subject.mseMax > 0 && <span>MSE Avg: {st.mseFinal}/{subject.mseMax}</span>}
            </div>
          </div>

          {/* Clean Inputs */}
          <div className="space-y-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-neutral-400">
              Enter Marks
            </p>

            <div className="grid grid-cols-2 gap-3">
              {subject.mseMax > 0 && (
                <>
                  <Field
                    label="MSE 1"
                    max={subject.mseMax}
                    value={subject.mse1}
                    onChange={(v) => onUpdate(subject.code, "mse1", v)}
                  />
                  <Field
                    label="MSE 2"
                    max={subject.mseMax}
                    value={subject.mse2}
                    onChange={(v) => onUpdate(subject.code, "mse2", v)}
                  />
                </>
              )}
              <Field
                label="ISA"
                max={subject.isaMax}
                value={subject.isaDirect}
                onChange={(v) => onUpdate(subject.code, "isaDirect", v)}
              />
              <Field
                label="End-Sem (ESE)"
                max={subject.eseMax}
                value={subject.ese}
                onChange={(v) => onUpdate(subject.code, "ese", v)}
              />
            </div>
          </div>

          {/* Plain-English 9 & 10 Pointer Target */}
          <div className="space-y-2.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-neutral-400">
              End-Sem Target Calculator
            </p>
            {!hasInternal ? (
              <p className="text-xs text-neutral-500 p-3.5 rounded-xl border border-dashed border-neutral-300 dark:border-neutral-800">
                Pehle apne MSE / ISA marks daalo — exact ESE target yahan calculate ho jayega.
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3.5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#1a1a1a]">
                  <p className="text-xs text-neutral-500">For A Grade (9 Pt)</p>
                  <p className="text-lg font-bold font-mono mt-1 text-neutral-900 dark:text-white">
                    {st.needForA === null ? "Not possible" : `${st.needForA} / ${subject.eseMax}`}
                  </p>
                </div>
                <div className="p-3.5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#1a1a1a]">
                  <p className="text-xs text-neutral-500">For O Grade (10 Pt)</p>
                  <p className="text-lg font-bold font-mono mt-1 text-emerald-600 dark:text-emerald-400">
                    {st.needForO === null ? "Not possible" : `${st.needForO} / ${subject.eseMax}`}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-neutral-200 dark:border-neutral-800 flex items-center justify-between bg-neutral-50/70 dark:bg-neutral-900/50">
          <span className="text-xs text-neutral-500">Auto-saved to cloud</span>
          <button
            onClick={handleClose}
            className="px-4 py-2 rounded-lg bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs font-semibold cursor-pointer hover:opacity-90 transition"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

function Field({ label, max, value, onChange }) {
  return (
    <label className="block">
      <div className="flex justify-between text-xs mb-1.5">
        <span className="font-medium text-neutral-700 dark:text-neutral-300">{label}</span>
        <span className="font-mono text-neutral-400">max {max}</span>
      </div>
      <input
        type="number"
        placeholder="0"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#1a1a1a] border border-neutral-300 dark:border-neutral-700 focus:border-neutral-900 dark:focus:border-white outline-none text-sm font-semibold tabular-nums transition"
      />
    </label>
  );
}