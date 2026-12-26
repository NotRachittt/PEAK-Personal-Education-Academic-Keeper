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

            <p className="text-xs text-theme-sub leading-relaxed">
              Open <strong className="text-theme">PEAK</strong> from your Home
              Screen or app drawer to sign in with Google and start tracking.
              You can close this browser tab now.
            </p>
          </div>

          <div className="pt-2 border-t border-[var(--divider)]">
            <button
              type="button"
              onClick={onResetInstalled}
              className="inline-flex items-center gap-1.5 text-[11px] text-theme-muted hover:text-theme transition cursor-pointer"
            >
              <RotateCcw size={12} />
              <span>Deleted the app? Install again</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Decide which action block to show based on OS + Browser
  const needsAndroidChromeSwitch =
    env.isAndroid && !installPrompt && (env.isInApp || !env.isAndroidChrome);
  const needsIOSSafariSwitch = env.isIOS && !env.isIOSSafari;

  return (
    <div className="min-h-screen relative flex items-center justify-center p-5 handoff-reveal">
      <div className="liquid-ambient" />

      <div className="relative z-10 w-full max-w-sm glass-card rounded-[32px] p-7 space-y-6 overflow-hidden">
        <div className="card-orb-1 pointer-events-none absolute -top-14 -right-12 w-40 h-40 rounded-full bg-emerald-500/[0.08] blur-2xl" />
        <div className="card-orb-2 pointer-events-none absolute -bottom-16 -left-10 w-40 h-40 rounded-full bg-indigo-500/[0.08] blur-2xl" />

        {/* Brand Header */}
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
              Install PEAK
            </h1>
            <p className="text-xs text-theme-sub leading-relaxed">
              Full-screen academic tracker for marks, 9-pointer targets &
              75% attendance. Works offline.
            </p>
          </div>
        </div>

        {/* Action Area */}
        <div className="relative z-10 space-y-3">
          {/* CASE A: Android In-App (Insta/FB) or Non-Chrome without prompt */}
          {needsAndroidChromeSwitch ? (
            <div className="space-y-3">
              <div className="glass-input rounded-2xl p-4 space-y-1.5 text-left">
                <p className="text-xs font-semibold text-theme">
                  Open in Google Chrome to install
                </p>
                <p className="text-[11px] text-theme-sub leading-relaxed">
                  {env.isInApp
                    ? "In-app browsers block app installs. Open this page in Chrome to install PEAK in 1 tap."
                    : "Switch to Google Chrome for a smooth 1-tap full-screen install."}
                </p>
              </div>

              <a
                href={chromeIntentUrl}
                className="w-full btn-primary font-semibold h-12 px-4 rounded-full text-sm flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition"
              >
                <ExternalLink size={16} />
                <span>Open in Chrome</span>
              </a>

              <button
                type="button"
                onClick={handleCopyLink}
                className="w-full glass-input h-11 px-4 rounded-full text-xs font-semibold text-theme flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition"
              >
                {copied ? (
                  <>
                    <Check size={14} className="text-emerald-400" />
                    <span className="text-emerald-400">
                      Link copied! Paste in Chrome
                    </span>
                  </>
                ) : (
                  <>
                    <Copy size={14} className="text-theme-sub" />
                    <span>Copy Link</span>
                  </>
                )}
              </button>

              <p className="text-[10px] text-center text-theme-muted">
                Or tap <strong className="text-theme-sub">⋮</strong> (top-right)
                → <strong className="text-theme-sub">Open in Chrome</strong>
              </p>
            </div>
          ) : needsIOSSafariSwitch ? (
            /* CASE B: iPhone In-App (Insta) or Non-Safari Browser */
            <div className="space-y-3">
              <div className="glass-input rounded-2xl p-4 space-y-2 text-left">
                <p className="text-xs font-semibold text-theme">
                  Open in Safari to install
                </p>
                <ol className="text-[11px] text-theme-sub space-y-1.5 list-decimal pl-4 leading-relaxed">
                  <li>
                    Tap <strong className="text-theme">⋯</strong> or the{" "}
                    <strong className="text-theme">Safari icon</strong> and
                    choose <strong className="text-theme">Open in Safari</strong>.
                  </li>
                  <li>
                    Or copy the link below and paste it in{" "}
                    <strong className="text-theme">Safari</strong>.
                  </li>
                </ol>
              </div>

              <button
                type="button"
                onClick={handleCopyLink}
                className="w-full btn-primary font-semibold h-12 px-4 rounded-full text-sm flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition"
              >
                {copied ? (
                  <>
                    <Check size={16} />
                    <span>Link Copied! Open Safari</span>
                  </>
                ) : (
                  <>
                    <Copy size={15} />
                    <span>Copy Link for Safari</span>
                  </>
                )}
              </button>
            </div>
          ) : env.isIOS ? (
            /* CASE C: iPhone Safari — Clean 3-Step Visual Guide */
            <div className="space-y-3">
              <div className="glass-input rounded-2xl p-4 space-y-3 text-left">
                <p className="text-[11px] font-mono uppercase tracking-wider text-emerald-400">
                  Add to Home Screen (3 taps)
                </p>

                <div className="flex items-start gap-3">
                  <div className="w-7 h-7 rounded-full bg-sky-500/15 border border-sky-500/25 text-sky-400 flex items-center justify-center shrink-0 mt-0.5">
                    <Share size={13} />
                  </div>
                  <p className="text-xs text-theme-sub leading-relaxed">
                    Tap the <strong className="text-theme">Share</strong> button
                    at the bottom bar of Safari.
                  </p>
                </div>

                <div className="flex items-start gap-3">
                  <div className="w-7 h-7 rounded-full bg-emerald-500/15 border border-emerald-500/25 text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
                    <PlusSquare size={13} />
                  </div>
                  <p className="text-xs text-theme-sub leading-relaxed">
                    Scroll down and tap{" "}
                    <strong className="text-theme">Add to Home Screen</strong>.
                  </p>
                </div>

                <div className="flex items-start gap-3">
                  <div className="w-7 h-7 rounded-full bg-violet-500/15 border border-violet-500/25 text-violet-400 flex items-center justify-center shrink-0 mt-0.5">
                    <Check size={13} />
                  </div>
                  <p className="text-xs text-theme-sub leading-relaxed">
                    Tap <strong className="text-theme">Add</strong> (top-right),
                    then open <strong className="text-theme">PEAK</strong> from
                    your Home Screen to sign in.
                  </p>
                </div>
              </div>
            </div>
          ) : installPrompt ? (
            /* CASE D: Android Chrome (1-Tap Native Install Ready) */
            <div className="space-y-2.5">
              <button
                type="button"
                disabled={installing}
                onClick={handleInstallClick}
                className="w-full btn-primary font-semibold h-12 px-4 rounded-full text-sm flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition disabled:opacity-65"
              >
                <Download size={16} />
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
            /* CASE E: Android Chrome when prompt didn't fire (already installed or dismissed) */
            <div className="space-y-3">
              <div className="glass-input rounded-2xl p-4 space-y-2.5 text-left">
                <p className="text-xs font-semibold text-theme">
                  Install from Chrome menu
                </p>
                <div className="flex items-start gap-2.5">
                  <div className="w-6 h-6 rounded-full bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
                    <MoreVertical size={13} />
                  </div>
                  <p className="text-[11px] text-theme-sub leading-relaxed">
                    Tap <strong className="text-theme">⋮</strong> (top-right) →{" "}
                    <strong className="text-theme">Install app</strong> or{" "}
                    <strong className="text-theme">Add to Home screen</strong>.
                  </p>
                </div>
              </div>
              <p className="text-[11px] text-center text-theme-muted leading-relaxed">
                Already installed PEAK? Open it directly from your Home Screen.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}