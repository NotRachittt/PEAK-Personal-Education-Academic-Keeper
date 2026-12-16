import { useEffect, useRef } from "react";
import gsap from "gsap";
import { calcSubjectStats } from "../data/vitTemplates";

export default function SubjectDrawer({ subject, onClose, onUpdate }) {
  const backdropRef = useRef(null);
  const sheetRef = useRef(null);

  useEffect(() => {
    if (!subject) return;
    gsap.fromTo(backdropRef.current, { opacity: 0 }, { opacity: 1, duration: 0.22 });
    gsap.fromTo(
      sheetRef.current,
      { y: "100%" },
      { y: "0%", duration: 0.34, ease: "power3.out" }
    );

    const onKey = (e) => {
      if (e.key === "Escape") handleClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [subject?.code]);

  const handleClose = () => {
    gsap.to(backdropRef.current, { opacity: 0, duration: 0.18 });
    gsap.to(sheetRef.current, {
      y: "100%",
      duration: 0.24,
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
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      {/* Backdrop */}
      <div
        ref={backdropRef}
        onClick={handleClose}
        className="fixed inset-0 bg-black/75 backdrop-blur-[2px]"
      />

      {/* Mochy Bottom Sheet */}
      <div
        ref={sheetRef}
        className="relative z-10 w-full max-w-md max-h-[90vh] bg-[#161618] border-t border-white/[0.08] rounded-t-[28px] flex flex-col overflow-hidden"
      >
        {/* Drag Handle */}
        <div className="flex justify-center pt-3 pb-2">
          <div className="w-10 h-1 rounded-full bg-zinc-700" />
        </div>

        {/* Scrollable Content */}
        <div className="px-5 pb-6 space-y-5 overflow-y-auto flex-1">
          {/* Header */}
          <div className="text-center pt-1">
            <p className="text-[11px] font-mono text-zinc-500 uppercase tracking-wider">
              {subject.code} · {subject.credits} Credits · {subject.mode}
            </p>
            <h3 className="text-xl font-bold text-white mt-1 leading-snug">
              {subject.name}
            </h3>
          </div>

          {/* Big Score Card (Mochy 0h 1m style) */}
          <div className="bg-[#0c0c0e] rounded-2xl p-4 space-y-3">
            <div className="flex items-baseline justify-between">
              <div className="flex items-baseline gap-1">
                <span className="text-4xl font-bold tabular-nums text-white">
                  {st.grandTotal}
                </span>
                <span className="text-sm font-mono text-zinc-500">
                  /{subject.totalMax}
                </span>
              </div>

              <div className="text-right">
                <span className="text-xs text-zinc-500 block">Grade</span>
                <span className="text-xl font-bold font-mono text-white">
                  {st.grade}{" "}
                  <span className="text-xs font-normal text-zinc-400">
                    ({st.pct}%)
                  </span>
                </span>
              </div>
            </div>

            <div className="h-1.5 w-full bg-zinc-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-white rounded-full transition-all duration-300"
                style={{ width: `${barWidth}%` }}
              />
            </div>

            <div className="flex justify-between text-[11px] font-mono text-zinc-500">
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

          {/* Marks Inputs */}
          <div className="space-y-2.5">
            <p className="text-xs font-medium text-zinc-400 px-1">Marks Entry</p>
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

          {/* 9-Pointer & 10-Pointer Target */}
          <div className="space-y-2.5">
            <p className="text-xs font-medium text-zinc-400 px-1">
              ESE Target Radar
            </p>
            {!hasInternal ? (
              <div className="bg-[#0c0c0e] rounded-2xl p-4 text-xs text-zinc-500">
                Pehle MSE / ISA marks daalo — exact ESE target yahan dikhega.
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2.5">
                <div className="bg-[#0c0c0e] rounded-2xl p-3.5">
                  <span className="text-[11px] text-zinc-500">For A (9 Pt)</span>
                  <p className="text-lg font-bold font-mono text-white mt-1">
                    {st.needForA === null
                      ? "Not possible"
                      : `${st.needForA}/${subMax(subject.eseMax)}`}
                  </p>
                </div>
                <div className="bg-[#0c0c0e] rounded-2xl p-3.5">
                  <span className="text-[11px] text-zinc-500">For O (10 Pt)</span>
                  <p className="text-lg font-bold font-mono text-emerald-400 mt-1">
                    {st.needForO === null
                      ? "Not possible"
                      : `${st.needForO}/${subMax(subject.eseMax)}`}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Mochy Signature Sticky White Pill Button */}
        <div className="p-4 pt-2 bg-[#161618]">
          <button
            onClick={handleClose}
            className="w-full py-3.5 rounded-full bg-white text-black font-bold text-sm active:scale-[0.98] transition cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

function subMax(m) {
  return m;
}

function InputTile({ label, max, value, onChange }) {
  return (
    <label className="block bg-[#0c0c0e] border border-white/[0.05] focus-within:border-white/30 rounded-2xl px-3.5 py-2.5 transition">
      <div className="flex justify-between text-[11px] font-mono text-zinc-500">
        <span>{label}</span>
        <span>/{max}</span>
      </div>
      <input
        type="number"
        placeholder="0"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full bg-transparent text-lg font-bold tabular-nums text-white outline-none mt-0.5 placeholder:text-zinc-700"
      />
    </label>
  );
}