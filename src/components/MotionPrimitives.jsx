import { useEffect, useRef, useState } from "react";
import gsap from "gsap";

/**
 * 1. AuroraBackdrop — Ambient drifting mesh + subtle grid
 */
export function AuroraBackdrop() {
  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#050507]">
      <div className="absolute inset-0 bg-noise opacity-60" />
      <div className="animate-aurora-1 absolute -top-40 -left-24 w-[520px] h-[520px] rounded-full bg-violet-600/20 blur-[140px]" />
      <div className="animate-aurora-2 absolute top-1/4 -right-32 w-[480px] h-[480px] rounded-full bg-cyan-500/15 blur-[140px]" />
      <div className="animate-aurora-1 absolute -bottom-48 left-1/3 w-[500px] h-[400px] rounded-full bg-fuchsia-600/10 blur-[150px]" />
    </div>
  );
}

/**
 * 2. SpotlightCard — ReactBits-style cursor-tracking glow & border highlight
 */
export function SpotlightCard({
  children,
  className = "",
  spotlightColor = "rgba(139, 92, 246, 0.16)",
  borderBeam = false,
}) {
  const cardRef = useRef(null);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [opacity, setOpacity] = useState(0);

  const handleMouseMove = (e) => {
    if (!cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    setPos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
  };

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseEnter={() => setOpacity(1)}
      onMouseLeave={() => setOpacity(0)}
      className={`relative rounded-2xl p-[1px] overflow-hidden group ${className}`}
    >
      {/* Optional rotating border beam for hero cards */}
      {borderBeam ? (
        <div
          className="pointer-events-none absolute -inset-[100%] border-beam-spin opacity-60"
          style={{
            background:
              "conic-gradient(from 0deg, transparent 0deg, transparent 270deg, #8b5cf6 320deg, #22d3ee 360deg)",
          }}
        />
      ) : (
        <div className="pointer-events-none absolute inset-0 bg-zinc-800/80 group-hover:bg-zinc-700/80 transition-colors duration-300" />
      )}

      {/* Inner surface */}
      <div className="relative h-full w-full rounded-[15px] bg-[#0b0b0f]/95 backdrop-blur-xl overflow-hidden">
        {/* Cursor Spotlight */}
        <div
          className="pointer-events-none absolute -inset-px transition-opacity duration-300"
          style={{
            opacity,
            background: `radial-gradient(380px circle at ${pos.x}px ${pos.y}px, ${spotlightColor}, transparent 65%)`,
          }}
        />
        <div className="relative z-10 h-full">{children}</div>
      </div>
    </div>
  );
}

/**
 * 3. AnimatedNumber — GSAP rolling counter
 */
export function AnimatedNumber({ value, decimals = 2, fallback = "--", className = "" }) {
  const ref = useRef(null);
  const prev = useRef(0);

  useEffect(() => {
    if (value === null || value === undefined || Number.isNaN(Number(value))) return;
    const target = Number(value);
    const obj = { val: prev.current };
    const tween = gsap.to(obj, {
      val: target,
      duration: 0.9,
      ease: "power3.out",
      onUpdate: () => {
        if (ref.current) ref.current.textContent = obj.val.toFixed(decimals);
      },
    });
    prev.current = target;
    return () => tween.kill();
  }, [value, decimals]);

  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return <span className={className}>{fallback}</span>;
  }
  return (
    <span ref={ref} className={`tabular-nums ${className}`}>
      {Number(value).toFixed(decimals)}
    </span>
  );
}

/**
 * 4. SgpiRing — Glowing animated SVG ring for SGPI / 10
 */
export function SgpiRing({ value }) {
  const num = value !== null && !Number.isNaN(Number(value)) ? Number(value) : 0;
  const pct = Math.min(100, Math.max(0, (num / 10) * 100));
  const r = 34;
  const circ = 2 * Math.PI * r;
  const offset = circ - (pct / 100) * circ;

  return (
    <div className="relative w-20 h-20 flex items-center justify-center shrink-0">
      <svg className="w-20 h-20 -rotate-90" viewBox="0 0 80 80">
        <defs>
          <linearGradient id="sgpiGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#a78bfa" />
            <stop offset="50%" stopColor="#22d3ee" />
            <stop offset="100%" stopColor="#34d399" />
          </linearGradient>
        </defs>
        <circle cx="40" cy="40" r={r} fill="none" stroke="rgba(255,255,255,0.07)" strokeWidth="6" />
        <circle
          cx="40"
          cy="40"
          r={r}
          fill="none"
          stroke="url(#sgpiGrad)"
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          style={{
            transition: "stroke-dashoffset 0.9s cubic-bezier(0.22, 1, 0.36, 1)",
            filter: "drop-shadow(0 0 8px rgba(139,92,246,0.55))",
          }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-[10px] font-mono text-zinc-500">SGPI</span>
        <span className="text-sm font-extrabold text-white tabular-nums">
          {value !== null ? Number(value).toFixed(2) : "--"}
        </span>
      </div>
    </div>
  );
}