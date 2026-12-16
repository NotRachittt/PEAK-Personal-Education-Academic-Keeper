import { useEffect, useRef, useState } from "react";
import { Heart } from "lucide-react";

// 1. Magnetic Button (Subtle pull toward pointer, springs back cleanly)
export function MagneticButton({
  children,
  className = "",
  strength = 6,
  disabled = false,
  ...props
}) {
  const ref = useRef(null);

  const handleMove = (e) => {
    if (disabled || e.pointerType === "touch") return;
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const rx = (e.clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
    const ry = (e.clientY - (rect.top + rect.height / 2)) / (rect.height / 2);
    el.style.transform = `translate3d(${(rx * strength).toFixed(1)}px, ${(
      ry * strength
    ).toFixed(1)}px, 0)`;
  };

  const handleLeave = () => {
    if (ref.current) {
      ref.current.style.transform = "translate3d(0, 0, 0)";
    }
  };

  return (
    <button
      ref={ref}
      disabled={disabled}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      style={{ transition: "transform 0.24s cubic-bezier(0.22, 1, 0.36, 1)" }}
      className={className}
      {...props}
    >
      {children}
    </button>
  );
}

// 2. Hold to Confirm Button (Prevents accidental destructive actions)
export function HoldToConfirmButton({
  label,
  holdingLabel = "Keep holding...",
  durationMs = 1000,
  disabled = false,
  onConfirm,
  className = "",
  fillClassName = "bg-white/25",
}) {
  const [progress, setProgress] = useState(0);
  const [holding, setHolding] = useState(false);
  const rafRef = useRef(0);
  const startRef = useRef(0);
  const firedRef = useRef(false);

  const stopHold = () => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = 0;
    setHolding(false);
    setProgress(0);
  };

  useEffect(() => () => stopHold(), []);

  const startHold = (e) => {
    if (disabled) return;
    e.preventDefault();
    firedRef.current = false;
    setHolding(true);
    startRef.current = performance.now();
    if (typeof navigator !== "undefined" && navigator.vibrate) {
      navigator.vibrate(8);
    }

    const tick = (now) => {
      const pct = Math.min(1, (now - startRef.current) / durationMs);
      setProgress(pct);
      if (pct >= 1) {
        if (!firedRef.current) {
          firedRef.current = true;
          if (typeof navigator !== "undefined" && navigator.vibrate) {
            navigator.vibrate([12, 30, 18]);
          }
          stopHold();
          onConfirm?.();
        }
        return;
      }
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
  };

  return (
    <button
      type="button"
      disabled={disabled}
      onPointerDown={startHold}
      onPointerUp={stopHold}
      onPointerLeave={stopHold}
      onPointerCancel={stopHold}
      onContextMenu={(e) => e.preventDefault()}
      className={`relative overflow-hidden select-none touch-none ${className}`}
    >
      <span
        className={`pointer-events-none absolute inset-0 origin-left ${fillClassName}`}
        style={{
          transform: `scaleX(${progress})`,
          transition: holding ? "none" : "transform 0.2s ease-out",
        }}
      />
      <span className="relative z-10 inline-flex items-center justify-center gap-1.5">
        {holding ? holdingLabel : label}
      </span>
    </button>
  );
}

// 3. Tap Pill Glide (Segmented Sliding Active Pill)
export function SegmentedGlide({ options, value, onChange, className = "" }) {
  const activeIdx = Math.max(
    0,
    options.findIndex((o) => o.id === value)
  );
  const count = options.length;

  return (
    <div
      className={`relative glass-card rounded-full p-1 grid items-center ${className}`}
      style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1 bottom-1 left-1 rounded-full btn-primary"
        style={{
          width: `calc((100% - 8px) / ${count})`,
          transform: `translate3d(${activeIdx * 100}%, 0, 0)`,
          transition: "transform 0.34s cubic-bezier(0.22, 1, 0.36, 1)",
          willChange: "transform",
        }}
      />

      {options.map((opt) => {
        const isActive = opt.id === value;
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => onChange(opt.id)}
            className={`relative z-10 h-10 rounded-full text-xs font-semibold transition-colors duration-200 cursor-pointer truncate px-2 ${
              isActive
                ? "text-[var(--btn-primary-text)]"
                : "text-theme-sub hover:text-theme"
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

// 4. Crossfade Icons with Blur
export function BlurIconSwap({ swapKey, children }) {
  return (
    <span key={swapKey} className="icon-blur-swap">
      {children}
    </span>
  );
}

// 5. Liquid Heart Reaction (For Creator Card)
const DROPLETS = [
  { dx: "-16px", dy: "-14px" },
  { dx: "16px", dy: "-14px" },
  { dx: "-20px", dy: "4px" },
  { dx: "20px", dy: "4px" },
  { dx: "-8px", dy: "18px" },
  { dx: "10px", dy: "16px" },
];

export function LiquidHeartButton({ onTap }) {
  const [liked, setLiked] = useState(() => {
    try {
      return localStorage.getItem("peak_creator_heart") === "1";
    } catch {
      return false;
    }
  });
  const [burstId, setBurstId] = useState(0);

  const toggleHeart = () => {
    const next = !liked;
    setLiked(next);
    if (next) setBurstId((b) => b + 1);
    onTap?.();
    try {
      localStorage.setItem("peak_creator_heart", next ? "1" : "0");
    } catch {
      // ignore
    }
  };

  return (
    <button
      type="button"
      onClick={toggleHeart}
      aria-label={liked ? "Unlike creator" : "Send love to creator"}
      className={`relative w-11 h-11 rounded-full glass-input flex items-center justify-center cursor-pointer transition-colors duration-200 shrink-0 ${
        liked ? "text-rose-500 border-rose-500/30 bg-rose-500/12" : "text-theme-sub hover:text-rose-400"
      }`}
    >
      {burstId > 0 &&
        DROPLETS.map((d, idx) => (
          <span
            key={`${burstId}-${idx}`}
            className="liquid-drop"
            style={{ "--dx": d.dx, "--dy": d.dy }}
          />
        ))}

      <Heart
        size={18}
        key={`h-${burstId}-${liked}`}
        className={liked && burstId > 0 ? "liquid-heart-pop fill-current" : liked ? "fill-current" : ""}
      />
    </button>
  );
}

// 6. Skeleton Handoff (Mirrors Dashboard Layout While Loading)
export function AppSkeleton() {
  return (
    <div className="min-h-screen relative text-theme">
      <div className="liquid-ambient" />
      <div className="relative z-10 max-w-md mx-auto px-4 pt-5 space-y-5">
        <div className="flex items-center justify-between py-1">
          <div className="skeleton-box h-8 w-28 rounded-full" />
          <div className="skeleton-box h-9 w-9 rounded-full" />
        </div>

        <div className="space-y-2 pt-2">
          <div className="skeleton-box h-8 w-32 rounded-xl" />
          <div className="skeleton-box h-3.5 w-44 rounded-lg" />
        </div>

        <div className="glass-card rounded-[26px] p-5 space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <div className="skeleton-box h-3 w-20 rounded" />
              <div className="skeleton-box h-10 w-24 rounded-xl" />
            </div>
            <div className="space-y-2">
              <div className="skeleton-box h-3 w-20 rounded" />
              <div className="skeleton-box h-10 w-24 rounded-xl" />
            </div>
          </div>
          <div className="skeleton-box h-3 w-full rounded" />
        </div>

        <div className="space-y-2.5 pt-1">
          <div className="skeleton-box h-4 w-32 rounded" />
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="glass-card rounded-2xl px-4 py-4 flex items-center justify-between"
            >
              <div className="space-y-2 flex-1 pr-6">
                <div className="skeleton-box h-4 w-44 rounded" />
                <div className="skeleton-box h-3 w-16 rounded" />
              </div>
              <div className="skeleton-box h-6 w-14 rounded-full" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
