import { useEffect, useMemo, useState } from "react";
import {
  Download,
  ExternalLink,
  Copy,
  Check,
  CheckCircle2,
  Share,
  PlusSquare,
  MoreVertical,
  RotateCcw,
  Compass,
} from "lucide-react";
import { APP_VERSION } from "../version";

function detectMobileBrowser() {
  if (typeof window === "undefined") {
    return {
      isIOS: false,
      isAndroid: false,
      isInApp: false,
      isAndroidChrome: false,
      isIOSSafari: false,
    };
  }
  const ua = navigator.userAgent || "";
  const isIOS =
    /iPad|iPhone|iPod/i.test(ua) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const isAndroid = /Android/i.test(ua);

  const isInApp =
    /Instagram|FBAN|FBAV|FB_IAB|Messenger|Snapchat|LinkedInApp|Barcelona|Twitter|Line\/|WebView|; wv\)/i.test(
      ua
    );

  const isAndroidChrome =
    isAndroid &&
    !isInApp &&
    /Chrome\/\d+/i.test(ua) &&
    !/EdgA|OPR|SamsungBrowser|MiuiBrowser|UCBrowser|Firefox|FxiOS|DuckDuckGo|YaBrowser|VivoBrowser|HeyTapBrowser/i.test(
      ua
    );

  const isIOSSafari =
    isIOS &&
    !isInApp &&
    /Safari/i.test(ua) &&
    !/CriOS|FxiOS|EdgiOS|OPiOS|DuckDuckGo|GSA/i.test(ua);

  return { isIOS, isAndroid, isInApp, isAndroidChrome, isIOSSafari };
}

function ActionPill({ children }) {
  return (
    <span className="inline-flex items-center px-2 py-0.5 mx-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-theme font-semibold text-[12px] leading-tight">
      {children}
    </span>
  );
}

function StepCard({ step, icon: Icon, accent = "emerald", title, children }) {
  const accentStyles = {
    emerald: "bg-emerald-500/15 border-emerald-500/30 text-emerald-400",
    sky: "bg-sky-500/15 border-sky-500/30 text-sky-400",
    violet: "bg-violet-500/15 border-violet-500/30 text-violet-400",
    amber: "bg-amber-500/15 border-amber-500/30 text-amber-400",
  };

  return (
    <div className="glass-input rounded-2xl p-3.5 flex items-start gap-3 text-left">
      <div
        className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 mt-0.5 ${
          accentStyles[accent] || accentStyles.emerald
        }`}
      >
        {Icon ? (
          <Icon size={17} />
        ) : (
          <span className="font-mono text-xs font-bold">{step}</span>
        )}
      </div>
      <div className="min-w-0 flex-1 space-y-0.5">
        {title && (
          <p className="text-[11px] font-mono uppercase tracking-wider text-theme-muted">
            {title}
          </p>
        )}
        <div className="text-[13px] text-theme-sub leading-snug">{children}</div>
      </div>
    </div>
  );
}

export default function InstallGate({
  installPrompt,
  installedInBrowser,
  onInstallAccepted,
  onResetInstalled,
}) {
  const env = useMemo(() => detectMobileBrowser(), []);
  const [installing, setInstalling] = useState(false);
  const [copied, setCopied] = useState(false);
  const [waitingPrompt, setWaitingPrompt] = useState(true);

  useEffect(() => {
    if (installPrompt) {
      setWaitingPrompt(false);
      return;
    }
    const t = setTimeout(() => setWaitingPrompt(false), 1500);
    return () => clearTimeout(t);
  }, [installPrompt]);

  const currentUrl =
    typeof window !== "undefined" ? window.location.href : "";

  const chromeIntentUrl = useMemo(() => {
    if (typeof window === "undefined") return "";
    const target = `${window.location.host}${window.location.pathname}${window.location.search}`;
    return `intent://${target}#Intent;scheme=https;package=com.android.chrome;end`;
  }, []);

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(currentUrl);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = currentUrl;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  };

  const handleInstallClick = async () => {
    if (!installPrompt || installing) return;
    setInstalling(true);
    try {
      await installPrompt.prompt();
      const { outcome } = await installPrompt.userChoice;
      if (outcome === "accepted") {
        onInstallAccepted?.();
      }
    } catch {
      // ignore cancelled prompt
    } finally {
      setInstalling(false);
    }
  };

  // 1. Thank You / Already Installed Screen (Browser locked after install)
  if (installedInBrowser) {
    return (
      <div className="min-h-screen relative flex items-center justify-center p-5 handoff-reveal">
        <div className="liquid-ambient" />
        <div className="relative z-10 w-full max-w-sm glass-card rounded-[32px] p-7 text-center space-y-5 overflow-hidden">
          <div className="card-orb-1 pointer-events-none absolute -top-12 -right-10 w-36 h-36 rounded-full bg-emerald-500/[0.1] blur-2xl" />

          <div className="relative mx-auto w-16 h-16 rounded-2xl overflow-hidden border border-white/15 shadow-lg">
            <img
              src="./icon-192.png"
              alt="PEAK"
              className="w-full h-full object-cover"
            />
          </div>

          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/25 text-emerald-400">
              <CheckCircle2 size={13} />
              <span>App Installed</span>
            </div>

            <h1 className="font-display text-2xl font-bold text-theme pt-1">
              Thank you! Check your Home Screen.
            </h1>

            <p className="text-[13px] text-theme-sub leading-relaxed">
              Open <strong className="text-theme">PEAK</strong> from your Home
              Screen or app drawer to sign in with Google and start tracking.
              You can close this browser tab now.
            </p>
          </div>

          <div className="pt-2 border-t border-[var(--divider)]">
            <button
              type="button"
              onClick={onResetInstalled}
              className="inline-flex items-center gap-1.5 text-xs text-theme-muted hover:text-theme transition cursor-pointer"
            >
              <RotateCcw size={13} />
              <span>Deleted the app? Install again</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Decide active mode
  const needsAndroidChromeSwitch =
    env.isAndroid && !installPrompt && (env.isInApp || !env.isAndroidChrome);
  const needsIOSSafariSwitch = env.isIOS && !env.isIOSSafari;
  const isDirectInstallReady =
    !needsAndroidChromeSwitch && !needsIOSSafariSwitch && !env.isIOS && Boolean(installPrompt);
  const isInstructionMode = !isDirectInstallReady && !waitingPrompt;

  // Dynamic action-first header copy
  const headingText = needsAndroidChromeSwitch
    ? "Open in Chrome"
    : needsIOSSafariSwitch
      ? "Open in Safari"
      : env.isIOS
        ? "Add to Home Screen"
        : isDirectInstallReady || waitingPrompt
          ? "Install PEAK"
          : "Install from Menu";

  const subText = needsAndroidChromeSwitch
    ? "This browser blocks app installs. Switch to Google Chrome to install PEAK in 1 tap."
    : needsIOSSafariSwitch
      ? "Apple only lets Safari install apps to your Home Screen."
      : env.isIOS
        ? "Follow these 3 quick taps in Safari, then open PEAK from your Home Screen."
        : isDirectInstallReady || waitingPrompt
          ? "Full-screen academic tracker for marks, 9-pointer targets & 75% attendance. Works offline."
          : "Use Chrome's menu below to install PEAK as a full-screen app.";

  return (
    <div className="min-h-screen relative flex items-center justify-center p-4 handoff-reveal">
      <div className="liquid-ambient" />

      <div className="relative z-10 w-full max-w-sm glass-card rounded-[32px] p-6 space-y-5 overflow-hidden">
        <div className="card-orb-1 pointer-events-none absolute -top-14 -right-12 w-40 h-40 rounded-full bg-emerald-500/[0.08] blur-2xl" />
        <div className="card-orb-2 pointer-events-none absolute -bottom-16 -left-10 w-40 h-40 rounded-full bg-indigo-500/[0.08] blur-2xl" />

        {/* Header: Compact on instruction screens so the steps take center stage */}
        {isInstructionMode ? (
          <div className="relative z-10 space-y-3">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl overflow-hidden border border-white/15 shadow-md shrink-0">
                <img
                  src="./icon-192.png"
                  alt="PEAK"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="min-w-0 text-left">
                <div className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.18em] text-emerald-400">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  <span>PEAK · {APP_VERSION}</span>
                </div>
                <h1 className="font-display text-2xl font-bold tracking-tight text-theme leading-tight">
                  {headingText}
                </h1>
              </div>
            </div>
            <p className="text-[13px] text-theme-sub leading-relaxed text-left">
              {subText}
            </p>
          </div>
        ) : (
          <div className="relative z-10 text-center space-y-3">
            <div className="mx-auto w-20 h-20 rounded-[22px] overflow-hidden border border-white/15 shadow-[0_12px_36px_rgba(0,0,0,0.45)]">
              <img
                src="./icon-192.png"
                alt="PEAK"
                className="w-full h-full object-cover"
              />
            </div>

            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.2em] text-theme-sub">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                <span>PEAK · {APP_VERSION}</span>
              </div>
              <h1 className="font-display text-3xl font-bold tracking-tight text-theme">
                {headingText}
              </h1>
              <p className="text-xs text-theme-sub leading-relaxed">
                {subText}
              </p>
            </div>
          </div>
        )}

        {/* Action & Method Area */}
        <div className="relative z-10 space-y-3">
          {/* CASE A: Android In-App (Insta/WhatsApp/FB) or Non-Chrome */}
          {needsAndroidChromeSwitch ? (
            <div className="space-y-3">
              <a
                href={chromeIntentUrl}
                className="w-full btn-primary font-semibold h-13 px-5 rounded-2xl text-[15px] flex items-center justify-center gap-2.5 cursor-pointer active:scale-[0.98] transition shadow-lg"
              >
                <ExternalLink size={18} />
                <span>Open in Chrome</span>
              </a>

              <div className="space-y-2 pt-1">
                <p className="text-[11px] font-mono uppercase tracking-wider text-theme-muted px-1">
                  If button doesn't switch automatically
                </p>

                <StepCard
                  icon={MoreVertical}
                  accent="emerald"
                  title="Option 1 · Fastest"
                >
                  Tap <ActionPill>⋮</ActionPill> at top-right → select{" "}
                  <ActionPill>Open in Chrome</ActionPill>
                </StepCard>

                <StepCard icon={Copy} accent="sky" title="Option 2 · Copy Link">
                  Copy the link below and paste it directly in{" "}
                  <strong className="text-theme">Google Chrome</strong>.
                </StepCard>
              </div>

              <button
                type="button"
                onClick={handleCopyLink}
                className="w-full glass-input h-12 px-4 rounded-2xl text-sm font-semibold text-theme flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition"
              >
                {copied ? (
                  <>
                    <Check size={16} className="text-emerald-400" />
                    <span className="text-emerald-400">
                      Link Copied! Now paste in Chrome
                    </span>
                  </>
                ) : (
                  <>
                    <Copy size={15} className="text-theme-sub" />
                    <span>Copy PEAK Link</span>
                  </>
                )}
              </button>
            </div>
          ) : needsIOSSafariSwitch ? (
            /* CASE B: iPhone In-App (Insta) or Non-Safari Browser */
            <div className="space-y-3">
              <div className="space-y-2">
                <StepCard icon={Compass} accent="sky" title="Step 1">
                  Tap <ActionPill>⋯</ActionPill> or the{" "}
                  <ActionPill>Safari</ActionPill> icon → choose{" "}
                  <ActionPill>Open in Safari</ActionPill>
                </StepCard>

                <StepCard icon={Copy} accent="emerald" title="Or Copy Link">
                  Tap the button below, open <strong className="text-theme">Safari</strong>,
                  and paste the link in the address bar.
                </StepCard>
              </div>

              <button
                type="button"
                onClick={handleCopyLink}
                className="w-full btn-primary font-semibold h-13 px-5 rounded-2xl text-[15px] flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition shadow-lg"
              >
                {copied ? (
                  <>
                    <Check size={17} />
                    <span>Link Copied! Open Safari</span>
                  </>
                ) : (
                  <>
                    <Copy size={16} />
                    <span>Copy Link for Safari</span>
                  </>
                )}
              </button>
            </div>
          ) : env.isIOS ? (
            /* CASE C: iPhone Safari — Bold 3-Tap Visual Guide */
            <div className="space-y-2.5">
              <StepCard icon={Share} accent="sky" title="Step 1 of 3">
                Tap the <ActionPill>Share</ActionPill> button at the bottom bar
                of Safari.
              </StepCard>

              <StepCard icon={PlusSquare} accent="emerald" title="Step 2 of 3">
                Scroll down and tap <ActionPill>Add to Home Screen</ActionPill>
              </StepCard>

              <StepCard icon={Check} accent="violet" title="Step 3 of 3">
                Tap <ActionPill>Add</ActionPill> (top-right), then open{" "}
                <strong className="text-theme">PEAK</strong> from your Home
                Screen to sign in.
              </StepCard>
            </div>
          ) : installPrompt ? (
            /* CASE D: Android Chrome (1-Tap Native Install Ready) */
            <div className="space-y-2.5">
              <button
                type="button"
                disabled={installing}
                onClick={handleInstallClick}
                className="w-full btn-primary font-semibold h-13 px-5 rounded-2xl text-[15px] flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition disabled:opacity-65 shadow-lg"
              >
                <Download size={18} />
                <span>{installing ? "Installing..." : "Install PEAK App"}</span>
              </button>
              <p className="text-[11px] text-center text-theme-muted">
                Instant 1-tap install · Sign in after opening from Home Screen
              </p>
            </div>
          ) : waitingPrompt ? (
            /* Brief grace window while Chrome fires beforeinstallprompt */
            <div className="glass-input rounded-2xl p-4 text-center">
              <p className="text-xs text-theme-sub animate-pulse">
                Preparing app installer...
              </p>
            </div>
          ) : (
            /* CASE E: Android Chrome Manual Install Steps */
            <div className="space-y-3">
              <div className="space-y-2">
                <StepCard icon={MoreVertical} accent="emerald" title="Step 1 of 2">
                  Tap the <ActionPill>⋮</ActionPill> menu icon at the top-right
                  corner of Chrome.
                </StepCard>

                <StepCard icon={Download} accent="sky" title="Step 2 of 2">
                  Tap <ActionPill>Install app</ActionPill> or{" "}
                  <ActionPill>Add to Home screen</ActionPill> and confirm.
                </StepCard>
              </div>

              <div className="rounded-2xl px-3.5 py-2.5 border border-[var(--divider)] text-center">
                <p className="text-xs text-theme-sub">
                  Already installed? Open{" "}
                  <strong className="text-theme">PEAK</strong> directly from
                  your Home Screen.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}