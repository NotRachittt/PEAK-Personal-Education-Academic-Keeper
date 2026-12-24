export default function KineticText({
  text = "",
  triggerKey,
  className = "",
  nowrap = false,
  staggerMs = 42,
  baseDelayMs = 0,
}) {
  const words = String(text || "").trim().split(/\s+/).filter(Boolean);

  return (
    <span
      key={triggerKey}
      className={`inline-flex ${nowrap ? "flex-nowrap" : "flex-wrap"} gap-x-[0.26em] ${className}`}
    >
      {words.map((word, idx) => (
        <span key={`${idx}-${word}`} className="kinetic-word-mask">
          <span
            className="kinetic-word"
            style={{ animationDelay: `${baseDelayMs + idx * staggerMs}ms` }}
          >
            {word}
          </span>
        </span>
      ))}
    </span>
  );
}