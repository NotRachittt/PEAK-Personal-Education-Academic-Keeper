import { useEffect, useRef, useState } from "react";

const IDLE_ACTIONS = [
  { id: "moonwalk", label: "Moonwalking" },
  { id: "coffee", label: "Chai break" },
  { id: "grind", label: "Exam grind" },
  { id: "nap", label: "Power nap" },
  { id: "music", label: "Vibing" },
  { id: "plane", label: "Paper plane" },
  { id: "pushups", label: "Gym arc" },
  { id: "peek", label: "Checking reminders" },
];

const SPECIAL_MOVES = [
  { id: "moonwalk", line: "HEE-HEE! 🕺" },
  { id: "plane", line: "Flight takeoff! ✈️" },
  { id: "pushups", line: "Gym arc shuru! 💪" },
];

const TAP_QUOTES = [
  "75% bacha le bhai",
  "Bunk ka scene?",
  "Chai piyega?",
  "Padhle thoda",
  "Proxy lagwa de",
  "9+ pointer pakka",
  "Lab journal likha?",
  "Paani pi le bro",
  "Kal se pakka padhenge",
];

const DIZZY_QUOTES = [
  "Oye bas kar!",
  "Chakkar aa gaya bhai!",
  "Tang mat kar yaar!",
];

export default function PeakBuddy({ onVibrate }) {
  const [action, setAction] = useState("coffee");
  const [bubble, setBubble] = useState("");
  const [hopping, setHopping] = useState(false);
  const [isDizzy, setIsDizzy] = useState(false);
  const [planeKey, setPlaneKey] = useState(0);

  const isNight = (() => {
    const h = new Date().getHours();
    return h >= 19 || h < 6;
  })();

  const tapTimesRef = useRef([]);
  const bubbleTimerRef = useRef(null);
  const hopTimerRef = useRef(null);
  const dizzyTimerRef = useRef(null);
  const quoteIdxRef = useRef(0);

  const showBubble = (text, ms = 2500) => {
    setBubble(text);
    if (bubbleTimerRef.current) clearTimeout(bubbleTimerRef.current);
    bubbleTimerRef.current = setTimeout(() => setBubble(""), ms);
  };

  const pickNextAction = (current) => {
    const pool = IDLE_ACTIONS.filter((a) => a.id !== current);
    const next = pool[Math.floor(Math.random() * pool.length)];
    if (next.id === "plane") setPlaneKey((k) => k + 1);
    return next.id;
  };

  // Auto-switch random harqatein every 7.5s
  useEffect(() => {
    if (isDizzy) return;
    const id = setInterval(() => {
      setAction((prev) => pickNextAction(prev));
    }, 7500);
    return () => clearInterval(id);
  }, [isDizzy]);

  useEffect(() => {
    return () => {
      clearTimeout(bubbleTimerRef.current);
      clearTimeout(hopTimerRef.current);
      clearTimeout(dizzyTimerRef.current);
    };
  }, []);

  const handleInteract = () => {
    onVibrate?.();
    const now = Date.now();
    const recent = [...tapTimesRef.current.filter((t) => now - t < 1500), now];
    tapTimesRef.current = recent;

    // 4+ rapid pokes -> Dizzy mode
    if (recent.length >= 4) {
      tapTimesRef.current = [];
      setIsDizzy(true);
      showBubble(
        DIZZY_QUOTES[Math.floor(Math.random() * DIZZY_QUOTES.length)],
        3000
      );
      clearTimeout(dizzyTimerRef.current);
      dizzyTimerRef.current = setTimeout(() => setIsDizzy(false), 3200);
      return;
    }

    // Quick double tap -> Special move
    if (recent.length >= 2 && now - recent[recent.length - 2] < 320) {
      const pick =
        SPECIAL_MOVES[Math.floor(Math.random() * SPECIAL_MOVES.length)];
      setIsDizzy(false);
      setAction(pick.id);
      if (pick.id === "plane") setPlaneKey((k) => k + 1);
      showBubble(pick.line, 2400);
      return;
    }

    // Single tap -> Squash-stretch hop + Gen-Z bubble
    setHopping(false);
    requestAnimationFrame(() => setHopping(true));
    clearTimeout(hopTimerRef.current);
    hopTimerRef.current = setTimeout(() => setHopping(false), 480);

    const quote = TAP_QUOTES[quoteIdxRef.current % TAP_QUOTES.length];
    quoteIdxRef.current += 1;
    showBubble(quote, 2400);
  };

  const handleCycleMove = (e) => {
    e.stopPropagation();
    onVibrate?.();
    setIsDizzy(false);
    setAction((prev) => {
      const idx = IDLE_ACTIONS.findIndex((a) => a.id === prev);
      const next = IDLE_ACTIONS[(idx + 1) % IDLE_ACTIONS.length];
      if (next.id === "plane") setPlaneKey((k) => k + 1);
      return next.id;
    });
  };

  const activeMode = isDizzy ? "dizzy" : action;
  const statusLabel = isDizzy
    ? "Dizzy!"
    : IDLE_ACTIONS.find((a) => a.id === action)?.label || "Chilling";

  return (
    <div
      onClick={handleInteract}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") handleInteract();
      }}
      aria-label="Interactive PEAK Buddy Room"
      className="soothe-enter glass-card relative rounded-[26px] overflow-hidden select-none cursor-pointer active:scale-[0.99] transition-transform"
      style={{
        borderColor: "rgba(129, 140, 248, 0.22)",
      }}
    >
      <style>{`
        @keyframes pb-breathe {
          0%, 100% { transform: translateY(0px) scaleY(1); }
          50% { transform: translateY(-2px) scaleY(1.02); }
        }
        @keyframes pb-hop {
          0% { transform: translateY(0) scale(1, 1); }
          25% { transform: translateY(3px) scale(1.12, 0.86); }
          55% { transform: translateY(-18px) scale(0.92, 1.1); }
          80% { transform: translateY(2px) scale(1.06, 0.94); }
          100% { transform: translateY(0) scale(1, 1); }
        }
        @keyframes pb-moonwalk {
          0% { transform: translateX(46px); }
          50% { transform: translateX(-46px); }
          100% { transform: translateX(46px); }
        }
        @keyframes pb-moonstep {
          0%, 100% { transform: translateY(0) rotate(-3deg); }
          50% { transform: translateY(-3px) rotate(3deg); }
        }
        @keyframes pb-bob {
          0%, 100% { transform: translateY(0) rotate(-4deg); }
          50% { transform: translateY(-4px) rotate(4deg); }
        }
        @keyframes pb-pushup {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(7px); }
        }
        @keyframes pb-type-l {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-3.5px); }
        }
        @keyframes pb-type-r {
          0%, 100% { transform: translateY(-3.5px); }
          50% { transform: translateY(0); }
        }
        @keyframes pb-steam {
          0% { opacity: 0; transform: translateY(4px) scale(0.8); }
          40% { opacity: 0.75; }
          100% { opacity: 0; transform: translateY(-14px) scale(1.15); }
        }
        @keyframes pb-zzz {
          0% { opacity: 0; transform: translate(0, 4px) scale(0.7); }
          35% { opacity: 0.9; }
          100% { opacity: 0; transform: translate(12px, -22px) scale(1.15); }
        }
        @keyframes pb-snot {
          0%, 100% { transform: scale(0.65); opacity: 0.75; }
          50% { transform: scale(1.25); opacity: 0.95; }
        }
        @keyframes pb-note {
          0% { opacity: 0; transform: translateY(4px) rotate(-8deg); }
          30% { opacity: 0.95; }
          100% { opacity: 0; transform: translateY(-20px) rotate(12deg); }
        }
        @keyframes pb-plane {
          0% { opacity: 0; transform: translate(0px, 0px) rotate(-14deg) scale(0.85); }
          12% { opacity: 1; }
          55% { opacity: 1; transform: translate(86px, -30px) rotate(-6deg) scale(1); }
          100% { opacity: 0; transform: translate(178px, -10px) rotate(12deg) scale(0.85); }
        }
        @keyframes pb-peek {
          0%, 100% { transform: translateY(-18px); }
          50% { transform: translateY(-24px); }
        }
        @keyframes pb-dizzy-wobble {
          0%, 100% { transform: rotate(-6deg); }
          50% { transform: rotate(6deg); }
        }
        @keyframes pb-tail {
          0%, 100% { transform: rotate(-10deg); }
          50% { transform: rotate(14deg); }
        }
        @keyframes pb-bubble-pop {
          0% { opacity: 0; transform: translate(-50%, 6px) scale(0.85); }
          100% { opacity: 1; transform: translate(-50%, 0) scale(1); }
        }
        .pb-breathe { animation: pb-breathe 2.6s ease-in-out infinite; transform-box: fill-box; transform-origin: center bottom; }
        .pb-hop { animation: pb-hop 0.48s cubic-bezier(0.22, 1, 0.36, 1); transform-box: fill-box; transform-origin: center bottom; }
        .pb-moonwalk { animation: pb-moonwalk 5.2s ease-in-out infinite; }
        .pb-moonstep { animation: pb-moonstep 0.52s ease-in-out infinite; transform-box: fill-box; transform-origin: center bottom; }
        .pb-bob { animation: pb-bob 0.65s ease-in-out infinite; transform-box: fill-box; transform-origin: center bottom; }
        .pb-pushup { animation: pb-pushup 0.9s ease-in-out infinite; }
        .pb-type-l { animation: pb-type-l 0.24s ease-in-out infinite; }
        .pb-type-r { animation: pb-type-r 0.24s ease-in-out infinite; }
        .pb-steam-1 { animation: pb-steam 1.9s ease-out infinite; }
        .pb-steam-2 { animation: pb-steam 1.9s ease-out 0.7s infinite; }
        .pb-zzz-1 { animation: pb-zzz 2.4s ease-out infinite; }
        .pb-zzz-2 { animation: pb-zzz 2.4s ease-out 1.1s infinite; }
        .pb-snot { animation: pb-snot 2.2s ease-in-out infinite; transform-box: fill-box; transform-origin: left center; }
        .pb-note-1 { animation: pb-note 1.8s ease-out infinite; }
        .pb-note-2 { animation: pb-note 1.8s ease-out 0.8s infinite; }
        .pb-plane { animation: pb-plane 2.8s cubic-bezier(0.25, 0.8, 0.25, 1) infinite; }
        .pb-peek { animation: pb-peek 2.2s ease-in-out infinite; }
        .pb-dizzy { animation: pb-dizzy-wobble 0.35s ease-in-out infinite; transform-box: fill-box; transform-origin: center bottom; }
        .pb-tail { animation: pb-tail 2.2s ease-in-out infinite; transform-box: fill-box; transform-origin: right bottom; }
        .pb-speech { animation: pb-bubble-pop 0.24s cubic-bezier(0.22, 1, 0.36, 1) forwards; }
      `}</style>

      {/* Speech Bubble */}
      {bubble && (
        <div
          key={bubble}
          className="pb-speech pointer-events-none absolute top-2.5 left-1/2 z-20 px-3 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap shadow-lg border"
          style={{
            background: "rgba(15, 23, 42, 0.88)",
            borderColor: "rgba(129, 140, 248, 0.4)",
            color: "#f8fafc",
            backdropFilter: "blur(10px)",
          }}
        >
          {bubble}
        </div>
      )}

      {/* 2.5D Cozy Mini Room SVG */}
      <svg
        viewBox="0 0 320 148"
        className="w-full h-[148px] block"
        aria-hidden="true"
      >
        <defs>
          {/* Room Wall & Floor Gradients */}
          <linearGradient id="pbWall" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={isNight ? "#11162a" : "#1b2440"} />
            <stop offset="100%" stopColor={isNight ? "#1a1f36" : "#242e4d"} />
          </linearGradient>
          <linearGradient id="pbFloor" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1e2438" />
            <stop offset="100%" stopColor="#0f1320" />
          </linearGradient>
          <linearGradient id="pbWindowSky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={isNight ? "#0f172a" : "#38bdf8"} />
            <stop offset="100%" stopColor={isNight ? "#312e81" : "#bae6fd"} />
          </linearGradient>
          <radialGradient id="pbLampGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#fbbf24" stopOpacity={isNight ? "0.45" : "0.18"} />
            <stop offset="100%" stopColor="#fbbf24" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="pbRug" cx="50%" cy="45%" r="55%">
            <stop offset="0%" stopColor="#4f46e5" stopOpacity="0.42" />
            <stop offset="100%" stopColor="#312e81" stopOpacity="0.18" />
          </radialGradient>

          {/* 2.5D Cat Fur & Hoodie Gradients */}
          <radialGradient id="pbFur" cx="38%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#fffbeb" />
            <stop offset="62%" stopColor="#fde68a" />
            <stop offset="100%" stopColor="#f59e0b" />
          </radialGradient>
          <linearGradient id="pbHoodie" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#818cf8" />
            <stop offset="55%" stopColor="#4f46e5" />
            <stop offset="100%" stopColor="#312e81" />
          </linearGradient>
          <radialGradient id="pbLaptopGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Back Wall */}
        <rect x="0" y="0" width="320" height="102" fill="url(#pbWall)" />
        {/* Floor Perspective */}
        <rect x="0" y="102" width="320" height="46" fill="url(#pbFloor)" />
        <line
          x1="0"
          y1="102"
          x2="320"
          y2="102"
          stroke="rgba(255,255,255,0.09)"
          strokeWidth="1.2"
        />

        {/* Cozy Window (Left Wall) */}
        <g transform="translate(20, 18)">
          <rect
            x="0"
            y="0"
            width="56"
            height="48"
            rx="8"
            fill="url(#pbWindowSky)"
            stroke="#334155"
            strokeWidth="2.5"
          />
          {isNight ? (
            <>
              <circle cx="40" cy="14" r="6" fill="#fef08a" />
              <circle cx="43" cy="12" r="5" fill="#171f42" />
              <circle cx="14" cy="14" r="1.1" fill="#fff" opacity="0.85" />
              <circle cx="24" cy="24" r="0.9" fill="#fff" opacity="0.7" />
              <circle cx="16" cy="34" r="1" fill="#fff" opacity="0.6" />
            </>
          ) : (
            <>
              <circle cx="42" cy="14" r="6.5" fill="#fde047" />
              <ellipse cx="20" cy="28" rx="10" ry="4.5" fill="#fff" opacity="0.85" />
              <ellipse cx="26" cy="26" rx="7" ry="4" fill="#fff" opacity="0.9" />
            </>
          )}
          {/* Window Cross Frame */}
          <line x1="28" y1="0" x2="28" y2="48" stroke="#334155" strokeWidth="2" />
          <line x1="0" y1="24" x2="56" y2="24" stroke="#334155" strokeWidth="2" />
          {/* Sill */}
          <rect x="-4" y="47" width="64" height="5" rx="2.5" fill="#475569" />
        </g>

        {/* Mini Poster on Wall ("9.0+") */}
        <g transform="translate(92, 22)">
          <rect
            x="0"
            y="0"
            width="30"
            height="36"
            rx="4"
            fill="#1e293b"
            stroke="rgba(129,140,248,0.45)"
            strokeWidth="1.2"
          />
          <text
            x="15"
            y="18"
            textAnchor="middle"
            fill="#34d399"
            fontSize="9"
            fontWeight="700"
            fontFamily="monospace"
          >
            9.0+
          </text>
          <text
            x="15"
            y="29"
            textAnchor="middle"
            fill="#94a3b8"
            fontSize="5.5"
            fontFamily="monospace"
          >
            PEAK
          </text>
        </g>

        {/* Right Wall Mini Shelf + Books */}
        <g transform="translate(230, 30)">
          <rect x="0" y="16" width="66" height="4" rx="2" fill="#475569" />
          <rect x="6" y="4" width="7" height="12" rx="1.5" fill="#38bdf8" />
          <rect x="14" y="2" width="7" height="14" rx="1.5" fill="#f43f5e" />
          <rect x="22" y="6" width="8" height="10" rx="1.5" fill="#10b981" />
          {/* Tiny Potted Plant */}
          <rect x="44" y="9" width="12" height="7" rx="2" fill="#d97706" />
          <ellipse cx="47" cy="6" rx="4" ry="5" fill="#22c55e" transform="rotate(-18 47 6)" />
          <ellipse cx="53" cy="6" rx="4" ry="5" fill="#16a34a" transform="rotate(18 53 6)" />
        </g>

        {/* Right Floor Cozy Lamp */}
        <g transform="translate(262, 66)">
          <circle cx="14" cy="18" r="34" fill="url(#pbLampGlow)" />
          <rect x="12.5" y="16" width="3" height="24" fill="#64748b" />
          <ellipse cx="14" cy="40" rx="9" ry="3" fill="#475569" />
          <path d="M5 17 L9 5 L19 5 L23 17 Z" fill="#fbbf24" stroke="#92400e" strokeWidth="1.2" />
        </g>

        {/* Cozy Oval Rug */}
        <ellipse
          cx="160"
          cy="122"
          rx="86"
          ry="16"
          fill="url(#pbRug)"
          stroke="rgba(129,140,248,0.28)"
          strokeWidth="1.2"
        />

        {/* =====================================================
            THE 2.5D HOODIE CAT
            ===================================================== */}
        <g className={activeMode === "moonwalk" ? "pb-moonwalk" : ""}>
          {/* Dynamic 3D Ground Shadow */}
          <ellipse
            cx="160"
            cy="124"
            rx={
              activeMode === "nap" || activeMode === "pushups"
                ? 34
                : activeMode === "peek"
                  ? 16
                  : 24
            }
            ry={activeMode === "peek" ? 4 : 6.5}
            fill="rgba(2, 6, 23, 0.58)"
          />

          {/* MODE A: POWER NAP (Curled Cat + Snot Bubble + Zzz) */}
          {activeMode === "nap" ? (
            <g
              className={hopping ? "pb-hop" : "pb-breathe"}
              transform="translate(160, 108)"
            >
              {/* Curled Hoodie Body */}
              <ellipse
                cx="4"
                cy="6"
                rx="26"
                ry="14"
                fill="url(#pbHoodie)"
                stroke="#1e1b2e"
                strokeWidth="2.2"
              />
              {/* Tail wrapped around */}
              <path
                d="M28 8 Q38 -2 24 -4"
                fill="none"
                stroke="#f59e0b"
                strokeWidth="5.5"
                strokeLinecap="round"
              />
              {/* Sleeping Head */}
              <g transform="translate(-14, -1)">
                <path
                  d="M-12 -10 L-16 -22 L-4 -14 Z"
                  fill="url(#pbFur)"
                  stroke="#1e1b2e"
                  strokeWidth="2"
                />
                <path
                  d="M8 -12 L15 -22 L14 -8 Z"
                  fill="url(#pbFur)"
                  stroke="#1e1b2e"
                  strokeWidth="2"
                />
                <ellipse
                  cx="0"
                  cy="0"
                  rx="18"
                  ry="15"
                  fill="url(#pbFur)"
                  stroke="#1e1b2e"
                  strokeWidth="2.2"
                />
                {/* Closed Sleeping Eyes */}
                <path
                  d="M-9 0 Q-6 3.5 -3 0"
                  fill="none"
                  stroke="#1e1b2e"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
                <path
                  d="M3 0 Q6 3.5 9 0"
                  fill="none"
                  stroke="#1e1b2e"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
                <ellipse cx="-10" cy="4" rx="3" ry="1.6" fill="#fb7185" opacity="0.5" />
                <ellipse cx="10" cy="4" rx="3" ry="1.6" fill="#fb7185" opacity="0.5" />
                {/* Shinchan Sleep Bubble */}
                <circle
                  cx="2"
                  cy="5"
                  r="4.5"
                  fill="rgba(186, 230, 253, 0.72)"
                  stroke="#e0f2fe"
                  strokeWidth="1"
                  className="pb-snot"
                />
              </g>
              {/* Floating Zzz */}
              <text
                x="14"
                y="-12"
                fill="#bae6fd"
                fontSize="11"
                fontWeight="700"
                fontFamily="monospace"
                className="pb-zzz-1"
              >
                Z
              </text>
              <text
                x="24"
                y="-18"
                fill="#7dd3fc"
                fontSize="9"
                fontWeight="700"
                fontFamily="monospace"
                className="pb-zzz-2"
              >
                z
              </text>
            </g>
          ) : activeMode === "pushups" ? (
            /* MODE B: FUNNY PUSHUPS */
            <g className={hopping ? "pb-hop" : ""} transform="translate(160, 102)">
              {/* Grounded Paws & Shoes */}
              <ellipse cx="-24" cy="19" rx="5.5" ry="3.5" fill="#fffbeb" stroke="#1e1b2e" strokeWidth="1.8" />
              <ellipse cx="26" cy="19" rx="6" ry="3.5" fill="#f8fafc" stroke="#1e1b2e" strokeWidth="1.8" />
              {/* Moving Body */}
              <g className="pb-pushup">
                {/* Arms */}
                <line x1="-22" y1="6" x2="-24" y2="18" stroke="#4f46e5" strokeWidth="5" strokeLinecap="round" />
                {/* Horizontal Hoodie */}
                <rect
                  x="-20"
                  y="-4"
                  width="38"
                  height="16"
                  rx="8"
                  fill="url(#pbHoodie)"
                  stroke="#1e1b2e"
                  strokeWidth="2.2"
                />
                {/* Tail */}
                <path d="M18 2 Q28 -6 24 -12" fill="none" stroke="#f59e0b" strokeWidth="4.5" strokeLinecap="round" />
                {/* Determined Head */}
                <g transform="translate(-26, -6)">
                  <path d="M-8 -8 L-10 -18 L-1 -12 Z" fill="url(#pbFur)" stroke="#1e1b2e" strokeWidth="1.8" />
                  <path d="M6 -10 L10 -18 L11 -6 Z" fill="url(#pbFur)" stroke="#1e1b2e" strokeWidth="1.8" />
                  <circle cx="0" cy="0" r="14" fill="url(#pbFur)" stroke="#1e1b2e" strokeWidth="2.2" />
                  {/* Effort Eyes (> <) */}
                  <path d="M-7 -2 L-3 0 L-7 2" fill="none" stroke="#1e1b2e" strokeWidth="1.8" strokeLinecap="round" />
                  <path d="M7 -2 L3 0 L7 2" fill="none" stroke="#1e1b2e" strokeWidth="1.8" strokeLinecap="round" />
                  <ellipse cx="0" cy="5" rx="2.5" ry="2" fill="#f43f5e" />
                  {/* Sweat drop */}
                  <path d="M13 -8 Q16 -3 13 0 Q10 -3 13 -8 Z" fill="#38bdf8" />
                </g>
              </g>
            </g>
          ) : (
            /* MODE C: UPRIGHT 2.5D HOODIE CAT (Moonwalk, Coffee, Grind, Music, Plane, Peek, Dizzy) */
            <g
              transform={
                activeMode === "peek"
                  ? "translate(160, 56)"
                  : "translate(160, 88)"
              }
            >
              <g
                className={
                  hopping
                    ? "pb-hop"
                    : activeMode === "dizzy"
                      ? "pb-dizzy"
                      : activeMode === "music"
                        ? "pb-bob"
                        : activeMode === "moonwalk"
                          ? "pb-moonstep"
                          : activeMode === "peek"
                            ? "pb-peek"
                            : "pb-breathe"
                }
              >
                {/* Wagging Tail Behind */}
                <path
                  d="M15 22 Q34 18 32 4"
                  fill="none"
                  stroke="#f59e0b"
                  strokeWidth="5.5"
                  strokeLinecap="round"
                  className="pb-tail"
                />

                {/* Sneakers */}
                <ellipse
                  cx="-9"
                  cy="33"
                  rx="7.5"
                  ry="4.2"
                  fill="#f8fafc"
                  stroke="#1e1b2e"
                  strokeWidth="2"
                />
                <ellipse
                  cx="9"
                  cy="33"
                  rx="7.5"
                  ry="4.2"
                  fill="#f8fafc"
                  stroke="#1e1b2e"
                  strokeWidth="2"
                />
                <line x1="-13" y1="33" x2="-6" y2="33" stroke="#6366f1" strokeWidth="1.6" />
                <line x1="6" y1="33" x2="13" y2="33" stroke="#6366f1" strokeWidth="1.6" />

                {/* Oversized 2.5D Hoodie Body */}
                <path
                  d="M-19 10 C-21 26 -18 32 0 32 C18 32 21 26 19 10 C17 2 10 0 0 0 C-10 0 -17 2 -19 10 Z"
                  fill="url(#pbHoodie)"
                  stroke="#1e1b2e"
                  strokeWidth="2.2"
                />
                {/* Glossy Rim Highlight on Hoodie */}
                <path
                  d="M-13 8 Q0 4 13 8"
                  fill="none"
                  stroke="rgba(255,255,255,0.28)"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
                {/* Kangaroo Pocket & Drawstrings */}
                <path
                  d="M-9 21 L9 21 L7 28 L-7 28 Z"
                  fill="rgba(15, 23, 42, 0.25)"
                  stroke="rgba(255,255,255,0.18)"
                  strokeWidth="1"
                />
                <line x1="-4" y1="6" x2="-4" y2="15" stroke="#e2e8f0" strokeWidth="1.6" strokeLinecap="round" />
                <line x1="4" y1="6" x2="4" y2="15" stroke="#e2e8f0" strokeWidth="1.6" strokeLinecap="round" />

                {/* Left & Right Paws (Adapt per action) */}
                {activeMode === "grind" ? (
                  <>
                    <circle cx="-11" cy="21" r="5" fill="#fffbeb" stroke="#1e1b2e" strokeWidth="1.8" className="pb-type-l" />
                    <circle cx="11" cy="21" r="5" fill="#fffbeb" stroke="#1e1b2e" strokeWidth="1.8" className="pb-type-r" />
                  </>
                ) : activeMode === "peek" ? (
                  <>
                    <circle cx="-16" cy="-22" r="5.2" fill="#fffbeb" stroke="#1e1b2e" strokeWidth="1.8" />
                    <circle cx="16" cy="-22" r="5.2" fill="#fffbeb" stroke="#1e1b2e" strokeWidth="1.8" />
                  </>
                ) : (
                  <>
                    <circle cx="-19" cy="17" r="5" fill="#fffbeb" stroke="#1e1b2e" strokeWidth="1.8" />
                    <circle
                      cx={activeMode === "coffee" ? "14" : "19"}
                      cy={activeMode === "coffee" ? "15" : "17"}
                      r="5"
                      fill="#fffbeb"
                      stroke="#1e1b2e"
                      strokeWidth="1.8"
                    />
                  </>
                )}

                {/* 2.5D Round Cat Head */}
                <g transform="translate(0, -14)">
                  {/* Ears */}
                  <path
                    d="M-18 -8 L-21 -26 L-5 -16 Z"
                    fill="url(#pbFur)"
                    stroke="#1e1b2e"
                    strokeWidth="2.2"
                    strokeLinejoin="round"
                  />
                  <path d="M-16 -11 L-17 -21 L-9 -15 Z" fill="#fda4af" />
                  <path
                    d="M18 -8 L21 -26 L5 -16 Z"
                    fill="url(#pbFur)"
                    stroke="#1e1b2e"
                    strokeWidth="2.2"
                    strokeLinejoin="round"
                  />
                  <path d="M16 -11 L17 -21 L9 -15 Z" fill="#fda4af" />

                  {/* Head Sphere */}
                  <ellipse
                    cx="0"
                    cy="0"
                    rx="23"
                    ry="19"
                    fill="url(#pbFur)"
                    stroke="#1e1b2e"
                    strokeWidth="2.2"
                  />
                  {/* Forehead Tabby Stripes */}
                  <path d="M-4 -17 L-3 -12 M0 -18 L0 -12 M4 -17 L3 -12" stroke="#d97706" strokeWidth="1.8" strokeLinecap="round" />
                  {/* Glossy 3D Highlight */}
                  <ellipse cx="-8" cy="-10" rx="6" ry="3" fill="rgba(255,255,255,0.45)" transform="rotate(-15 -8 -10)" />

                  {/* Whiskers */}
                  <g stroke="#1e1b2e" strokeWidth="1.2" opacity="0.6" strokeLinecap="round">
                    <line x1="-20" y1="1" x2="-27" y2="-1" />
                    <line x1="-20" y1="4" x2="-27" y2="5" />
                    <line x1="20" y1="1" x2="27" y2="-1" />
                    <line x1="20" y1="4" x2="27" y2="5" />
                  </g>

                  {/* Rosy Cheeks */}
                  <ellipse cx="-13" cy="5" rx="3.8" ry="2.2" fill="#fb7185" opacity="0.48" />
                  <ellipse cx="13" cy="5" rx="3.8" ry="2.2" fill="#fb7185" opacity="0.48" />

                  {/* EXPRESSIVE EYES */}
                  {activeMode === "dizzy" ? (
                    <>
                      <circle cx="-8" cy="-1" r="4.5" fill="none" stroke="#1e1b2e" strokeWidth="1.8" strokeDasharray="4 2" />
                      <circle cx="-8" cy="-1" r="1.5" fill="#1e1b2e" />
                      <circle cx="8" cy="-1" r="4.5" fill="none" stroke="#1e1b2e" strokeWidth="1.8" strokeDasharray="4 2" />
                      <circle cx="8" cy="-1" r="1.5" fill="#1e1b2e" />
                      {/* Dizzy Stars */}
                      <text x="-18" y="-22" fontSize="9" fill="#fde047">✦</text>
                      <text x="12" y="-24" fontSize="10" fill="#38bdf8">✦</text>
                    </>
                  ) : activeMode === "coffee" || activeMode === "music" ? (
                    <>
                      <path d="M-12 0 Q-8 -5 -4 0" fill="none" stroke="#1e1b2e" strokeWidth="2.2" strokeLinecap="round" />
                      <path d="M4 0 Q8 -5 12 0" fill="none" stroke="#1e1b2e" strokeWidth="2.2" strokeLinecap="round" />
                    </>
                  ) : activeMode === "moonwalk" ? (
                    /* Cool Shades */
                    <g>
                      <rect x="-15" y="-5" width="13" height="8" rx="2.5" fill="#0f172a" stroke="#e2e8f0" strokeWidth="1" />
                      <rect x="2" y="-5" width="13" height="8" rx="2.5" fill="#0f172a" stroke="#e2e8f0" strokeWidth="1" />
                      <line x1="-2" y1="-2" x2="2" y2="-2" stroke="#e2e8f0" strokeWidth="1.5" />
                      <line x1="-12" y1="-3" x2="-8" y2="1" stroke="rgba(255,255,255,0.45)" strokeWidth="1.3" />
                      <line x1="5" y1="-3" x2="9" y2="1" stroke="rgba(255,255,255,0.45)" strokeWidth="1.3" />
                    </g>
                  ) : (
                    /* Big Glossy Cartoon Eyes */
                    <>
                      <circle cx="-8" cy={activeMode === "peek" ? -4 : -1} r="4.2" fill="#1e1b2e" />
                      <circle cx="-9.3" cy={activeMode === "peek" ? -5.5 : -2.5} r="1.5" fill="#fff" />
                      <circle cx="8" cy={activeMode === "peek" ? -4 : -1} r="4.2" fill="#1e1b2e" />
                      <circle cx="6.7" cy={activeMode === "peek" ? -5.5 : -2.5} r="1.5" fill="#fff" />
                    </>
                  )}

                  {/* Nose & Cat Mouth (:3) */}
                  <polygon points="-2,3 2,3 0,5.5" fill="#fb7185" />
                  <path
                    d={
                      activeMode === "dizzy"
                        ? "M-4 9 Q0 6 4 9"
                        : "M-4.5 7 Q-2 10 0 7 Q2 10 4.5 7"
                    }
                    fill="none"
                    stroke="#1e1b2e"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                  />

                  {/* PROP: MJ Fedora Hat (Moonwalk) */}
                  {activeMode === "moonwalk" && (
                    <g transform="translate(0, -18) rotate(-10)">
                      <ellipse cx="0" cy="4" rx="22" ry="4" fill="#1e293b" stroke="#0f172a" strokeWidth="1.5" />
                      <path d="M-13 4 L-9 -9 Q0 -12 9 -9 L13 4 Z" fill="#1e293b" stroke="#0f172a" strokeWidth="1.5" />
                      <rect x="-11.5" y="-1" width="23" height="3.2" rx="1" fill="#f8fafc" />
                    </g>
                  )}

                  {/* PROP: Over-Ear Headphones (Music Vibe) */}
                  {activeMode === "music" && (
                    <g>
                      <path
                        d="M-23 0 C-24 -26 24 -26 23 0"
                        fill="none"
                        stroke="#38bdf8"
                        strokeWidth="4"
                        strokeLinecap="round"
                      />
                      <rect x="-26" y="-6" width="6.5" height="13" rx="3" fill="#0284c7" stroke="#0f172a" strokeWidth="1.5" />
                      <rect x="19.5" y="-6" width="6.5" height="13" rx="3" fill="#0284c7" stroke="#0f172a" strokeWidth="1.5" />
                    </g>
                  )}

                  {/* PROP: Exam Grind Sweat Drop */}
                  {activeMode === "grind" && (
                    <path d="M18 -10 Q21 -5 18 -2 Q15 -5 18 -10 Z" fill="#38bdf8" />
                  )}
                </g>

                {/* PROP: Steaming Coffee / Chai Mug */}
                {activeMode === "coffee" && (
                  <g transform="translate(15, 6)">
                    <rect x="0" y="0" width="12" height="12" rx="2.5" fill="#f8fafc" stroke="#1e1b2e" strokeWidth="1.6" />
                    <path d="M12 3 Q16 3 16 6 Q16 9 12 9" fill="none" stroke="#1e1b2e" strokeWidth="1.6" />
                    <rect x="2" y="2" width="8" height="2.5" rx="1" fill="#92400e" />
                    <path d="M4 -2 Q2 -6 5 -10" fill="none" stroke="#e2e8f0" strokeWidth="1.4" strokeLinecap="round" className="pb-steam-1" />
                    <path d="M8 -2 Q10 -6 7 -10" fill="none" stroke="#e2e8f0" strokeWidth="1.4" strokeLinecap="round" className="pb-steam-2" />
                  </g>
                )}

                {/* PROP: Glowing Mini Laptop (Exam Grind) */}
                {activeMode === "grind" && (
                  <g transform="translate(0, 14)">
                    <circle cx="0" cy="-6" r="24" fill="url(#pbLaptopGlow)" />
                    <rect x="-18" y="4" width="36" height="14" rx="2.5" fill="#334155" stroke="#0f172a" strokeWidth="1.8" />
                    <rect x="-15" y="6" width="30" height="10" rx="1.5" fill="#38bdf8" opacity="0.85" />
                    <line x1="-10" y1="9" x2="6" y2="9" stroke="#0f172a" strokeWidth="1.2" opacity="0.5" />
                    <line x1="-10" y1="12" x2="10" y2="12" stroke="#0f172a" strokeWidth="1.2" opacity="0.5" />
                    <rect x="-22" y="18" width="44" height="3.5" rx="1.8" fill="#64748b" stroke="#0f172a" strokeWidth="1.4" />
                  </g>
                )}

                {/* PROP: Floating Musical Notes (Moonwalk & Music) */}
                {(activeMode === "moonwalk" || activeMode === "music") && (
                  <>
                    <text x="-34" y="-22" fill="#38bdf8" fontSize="13" fontWeight="700" className="pb-note-1">
                      ♪
                    </text>
                    <text x="26" y="-28" fill="#34d399" fontSize="12" fontWeight="700" className="pb-note-2">
                      ♫
                    </text>
                  </>
                )}
              </g>
            </g>
          )}
        </g>

        {/* PROP: Flying Paper Plane across the Room */}
        {activeMode === "plane" && (
          <g key={planeKey} transform="translate(96, 74)">
            <g className="pb-plane">
              <polygon
                points="0,0 24,-6 6,6"
                fill="#f8fafc"
                stroke="#334155"
                strokeWidth="1.2"
                strokeLinejoin="round"
              />
              <polygon
                points="6,6 24,-6 10,9"
                fill="#cbd5e1"
                stroke="#334155"
                strokeWidth="1"
                strokeLinejoin="round"
              />
            </g>
          </g>
        )}
      </svg>

      {/* Subtle Room Footer Overlay (Live Status + Next Move Tap) */}
      <div className="pointer-events-none absolute bottom-2 inset-x-3 flex items-center justify-between">
        <span
          className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-mono"
          style={{
            background: "rgba(15, 23, 42, 0.58)",
            color: "#cbd5e1",
            backdropFilter: "blur(6px)",
          }}
        >
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
          <span>{statusLabel}</span>
        </span>

        <button
          type="button"
          onClick={handleCycleMove}
          className="pointer-events-auto px-2.5 py-0.5 rounded-full text-[10px] font-mono cursor-pointer active:scale-90 transition"
          style={{
            background: "rgba(15, 23, 42, 0.58)",
            color: "#94a3b8",
            backdropFilter: "blur(6px)",
          }}
        >
          Next move ↻
        </button>
      </div>
    </div>
  );
}