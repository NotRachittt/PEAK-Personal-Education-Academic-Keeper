import { useEffect, useMemo, useState } from "react";
import {
  Download,
  ArrowUpRight,
  Copy,
  Check,
  Share,
  PlusSquare,
  MoreVertical,
  RotateCcw,
  Compass,
  Loader2,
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

function StepRow({ step, icon: Icon, title, subtitle, trailing }) {
  return (
    <div className="px-4 py-3.5 flex items-center gap-3.5 text-left">
      <div className="relative w-9 h-9 rounded-full glass-input flex items-center justify-center shrink-0 text-theme">
        {Icon ? (
          <Icon size={16} strokeWidth={2} />
        ) : (
          <span className="text-xs font-mono font-semibold">{step}</span>
        )}
        {step && Icon && (
          <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-white text-black text-[9px] font-mono font-bold flex items-center justify-center shadow-sm">
            {step}
          </span>
        )}
      </div>

      <div className="min-w-0 flex-1">
        <p className="text-[13.5px] font-semibold text-theme leading-tight">
          {title}
        </p>
        {subtitle && (
          <p className="text-xs text-theme-sub mt-0.5 leading-snug">
            {subtitle}
          </p>
        )}
      </div>

      {trailing && <div className="shrink-0">{trailing}</div>}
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
  const [waitingPrompt, setWaitingPrompt] = useState(() => !installPrompt);

  useEffect(() => {
    if (installPrompt) {
      setWaitingPrompt(false);
      return;
    }
    const t = setTimeout(() => setWaitingPrompt(false), 4500);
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

  // 1. Post-Install Locked Screen
  if (installedInBrowser) {
    return (
      <div className="min-h-[100dvh] relative flex flex-col justify-between px-6 py-10 handoff-reveal">
        <div className="liquid-ambient" />

        <div />

        <div className="relative z-10 w-full max-w-sm mx-auto text-center space-y-6">
          <div className="relative mx-auto w-20 h-20">
            <div className="w-20 h-20 rounded-[22px] overflow-hidden border border-white/15 shadow-[0_16px_40px_rgba(0,0,0,0.55)]">
              <img
                src="./icon-192.png"
                alt="PEAK"
                className="w-full h-full object-cover"
              />
            </div>
            <span className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-emerald-500 text-black flex items-center justify-center ring-4 ring-[#040406]">
              <Check size={15} strokeWidth={3} />
            </span>
          </div>

          <div className="space-y-2">
            <h1 className="font-display text-[26px] font-bold tracking-tight text-theme">
              PEAK is installed
            </h1>
            <p className="text-[13px] text-theme-sub leading-relaxed max-w-[290px] mx-auto">
              Open PEAK from your Home Screen to sign in with Google and start
              tracking. You can close this tab now.
            </p>
          </div>
        </div>

        <div className="relative z-10 w-full max-w-sm mx-auto text-center space-y-3">
          <button
            type="button"
            onClick={onResetInstalled}
            className="inline-flex items-center gap-1.5 text-xs text-theme-muted hover:text-theme transition cursor-pointer py-2 px-3"
          >
            <RotateCcw size={13} />
            <span>Deleted the app? Install again</span>
          </button>
          <p className="text-[10px] font-mono tracking-widest uppercase text-theme-muted opacity-60">
            PEAK · {APP_VERSION}
          </p>
        </div>
      </div>
    );
  }

  // Active mode detection
  const needsAndroidChromeSwitch =
    env.isAndroid && !installPrompt && (env.isInApp || !env.isAndroidChrome);
  const needsIOSSafariSwitch = env.isIOS && !env.isIOSSafari;

  const headingText = needsAndroidChromeSwitch
    ? "Open in Chrome"
    : needsIOSSafariSwitch
      ? "Open in Safari"
      : env.isIOS
        ? "Add to Home Screen"
        : "Install PEAK";

  const subText = needsAndroidChromeSwitch
    ? "This browser blocks app installs. Switch to Chrome to install PEAK in one tap."
    : needsIOSSafariSwitch
      ? "Apple only allows Safari to install apps to your Home Screen."
      : env.isIOS
        ? "Install PEAK in 3 quick taps, then open it from your Home Screen."
        : "Marks, 9-pointer targets & 75% attendance. Full-screen and works offline.";

  return (
    <div className="min-h-[100dvh] relative flex flex-col justify-between px-5 py-9 handoff-reveal">
      <div className="liquid-ambient" />

      <div />

      <div className="relative z-10 w-full max-w-sm mx-auto space-y-7">
        {/* Clean Centered Brand Header */}
        <div className="text-center space-y-4">
          <div className="mx-auto w-[76px] h-[76px] rounded-[21px] overflow-hidden border border-white/15 shadow-[0_16px_42px_rgba(0,0,0,0.55)]">
            <img
              src="./icon-192.png"
              alt="PEAK"
              className="w-full h-full object-cover"
            />
          </div>

          <div className="space-y-1.5">
            <h1 className="font-display text-[28px] font-bold tracking-tight text-theme leading-tight">
              {headingText}
            </h1>
            <p className="text-[13px] text-theme-sub leading-relaxed max-w-[300px] mx-auto">
              {subText}
            </p>
          </div>
        </div>

        {/* Action & Steps Section */}
        <div className="space-y-4">
          {/* CASE A: Android In-App / Non-Chrome */}
          {needsAndroidChromeSwitch ? (
            <>
              <a
                href={chromeIntentUrl}
                className="w-full btn-primary font-semibold h-12 px-5 rounded-full text-sm flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition"
              >
                <span>Open in Chrome</span>
                <ArrowUpRight size={16} />
              </a>

              <div className="space-y-2 pt-1">
                <p className="text-[11px] font-medium text-theme-muted px-1">
                  Or switch manually
                </p>
                <div className="glass-card rounded-[24px] divide-y divide-[var(--divider)] overflow-hidden">
                  <StepRow
                    step="1"
                    icon={MoreVertical}
                    title="Tap menu (⋮)"
                    subtitle="Top-right corner → Open in Chrome"
                  />
                  <StepRow
                    step="2"
                    icon={Copy}
                    title="Paste link in Chrome"
                    subtitle="Copy URL and open in Google Chrome"
                    trailing={
                      <button
                        type="button"
                        onClick={handleCopyLink}
                        className="h-8 px-3 rounded-full glass-input text-xs font-semibold text-theme cursor-pointer active:scale-95 transition flex items-center gap-1"
                      >
                        {copied ? (
                          <>
                            <Check size={12} className="text-emerald-400" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <span>Copy</span>
                        )}
                      </button>
                    }
                  />
                </div>
              </div>
            </>
          ) : needsIOSSafariSwitch ? (
            /* CASE B: iPhone In-App / Non-Safari */
            <>
              <button
                type="button"
                onClick={handleCopyLink}
                className="w-full btn-primary font-semibold h-12 px-5 rounded-full text-sm flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition"
              >
                {copied ? (
                  <>
                    <Check size={16} />
                    <span>Link Copied — Open Safari</span>
                  </>
                ) : (
                  <>
                    <Copy size={15} />
                    <span>Copy Link for Safari</span>
                  </>
                )}
              </button>

              <div className="glass-card rounded-[24px] divide-y divide-[var(--divider)] overflow-hidden">
                <StepRow
                  step="1"
                  icon={Compass}
                  title="Open in Safari"
                  subtitle="Tap ⋯ or the Safari icon in this browser"
                />
                <StepRow
                  step="2"
                  icon={Copy}
                  title="Or paste the link"
                  subtitle="Open Safari and paste into the address bar"
                />
              </div>
            </>
          ) : env.isIOS ? (
            /* CASE C: iPhone Safari — Clean Unified 3-Step Card */
            <div className="space-y-3">
              <div className="glass-card rounded-[24px] divide-y divide-[var(--divider)] overflow-hidden">
                <StepRow
                  step="1"
                  icon={Share}
                  title="Tap Share"
                  subtitle="Bottom toolbar in Safari"
                />
                <StepRow
                  step="2"
                  icon={PlusSquare}
                  title="Add to Home Screen"
                  subtitle="Scroll down in the share sheet"
                />
                <StepRow
                  step="3"
                  icon={Check}
                  title="Tap Add"
                  subtitle="Top-right corner, then open PEAK"
                />
              </div>

              <p className="text-[11px] text-center text-theme-muted">
                Sign in with Google after opening from Home Screen
              </p>
            </div>
          ) : installPrompt ? (
            /* CASE D: Android Chrome — 1-Tap Install Ready */
            <div className="space-y-3">
              <button
                type="button"
                disabled={installing}
                onClick={handleInstallClick}
                className="w-full btn-primary font-semibold h-12 px-5 rounded-full text-sm flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition disabled:opacity-65"
              >
                <Download size={16} />
                <span>{installing ? "Installing..." : "Install PEAK App"}</span>
              </button>
              <p className="text-[11px] text-center text-theme-muted">
                Sign in with Google after opening from Home Screen
              </p>
            </div>
          ) : waitingPrompt ? (
            /* Android Chrome — Waiting cleanly in button slot */
            <div className="space-y-3">
              <button
                type="button"
                disabled
                className="w-full glass-card font-semibold h-12 px-5 rounded-full text-sm text-theme-sub flex items-center justify-center gap-2 cursor-wait"
              >
                <Loader2 size={15} className="animate-spin" />
                <span>Preparing installer...</span>
              </button>
              <p className="text-[11px] text-center text-theme-muted">
                Getting the app ready for your device
              </p>
            </div>
          ) : (
            /* CASE E: Android Chrome Fallback (Only if Chrome skips prompt) */
            <div className="space-y-3">
              <div className="glass-card rounded-[24px] divide-y divide-[var(--divider)] overflow-hidden">
                <StepRow
                  step="1"
                  icon={MoreVertical}
                  title="Tap Chrome menu (⋮)"
                  subtitle="Top-right corner of the browser"
                />
                <StepRow
                  step="2"
                  icon={Download}
                  title="Tap Install app"
                  subtitle="Or Add to Home screen and confirm"
                />
              </div>

              <p className="text-[11px] text-center text-theme-muted">
                Already installed? Open PEAK from your Home Screen.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Quiet Version Footer */}
      <div className="relative z-10 text-center pt-6">
        <span className="text-[10px] font-mono tracking-widest uppercase text-theme-muted opacity-60">
          PEAK · {APP_VERSION}
        </span>
      </div>
    </div>
  );
}
