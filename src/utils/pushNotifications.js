import { getMessaging, getToken, isSupported } from "firebase/messaging";
import { doc, setDoc } from "firebase/firestore";
import { app, auth, db } from "../firebase";

export const PUSH_WORKER_URL = "https://peak-push.shriramerachit.workers.dev/";
export const FCM_VAPID_KEY = "BEnFBk7s6QgomanMlgW-WpjL7q08-jBJzpL63x99nVk-YhaoTKhRuaJL7Os2UlETL4sbBUxmTp9cVKetu64z1GU";

export async function isPushSupported() {
  if (
    typeof window === "undefined" ||
    !("Notification" in window) ||
    !("serviceWorker" in navigator)
  ) {
    return false;
  }
  try {
    return await isSupported();
  } catch {
    return false;
  }
}

export async function enablePushForUser(uid) {
  if (!uid) throw new Error("Sign in first to enable notifications.");
  if (!FCM_VAPID_KEY || FCM_VAPID_KEY.includes("PASTE_YOUR")) {
    throw new Error("VAPID key is not configured yet.");
  }

  if (
    typeof window === "undefined" ||
    !("Notification" in window) ||
    !("serviceWorker" in navigator) ||
    !("PushManager" in window)
  ) {
    throw new Error(
      "Push notifications aren't supported here. On iPhone, open PEAK from your Home Screen."
    );
  }

  // Request permission immediately inside the tap gesture (required for iOS Safari)
  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    throw new Error(
      permission === "denied"
        ? "Notifications are blocked. Enable them from your browser/phone settings."
        : "Notification permission was dismissed."
    );
  }

  const supported = await isPushSupported();
  if (!supported) {
    throw new Error("Push notifications aren't supported on this browser.");
  }

  let reg = await navigator.serviceWorker.getRegistration("./");
  if (!reg) {
    await navigator.serviceWorker.register("./sw.js");
  }
  reg = await navigator.serviceWorker.ready;

  const messaging = getMessaging(app);
  const token = await getToken(messaging, {
    vapidKey: FCM_VAPID_KEY,
    serviceWorkerRegistration: reg,
  });

  if (!token) {
    throw new Error("Could not generate a notification token. Try reopening the app.");
  }

  await setDoc(doc(db, "users", uid), { fcmToken: token }, { merge: true });
  return token;
}

export async function disablePushForUser(uid) {
  if (!uid) return;
  await setDoc(doc(db, "users", uid), { fcmToken: "" }, { merge: true });
}

export async function sendAdminPush({ title, body, tokens, url }) {
  const user = auth.currentUser;
  if (!user) throw new Error("Admin session expired. Sign in again.");

  const cleanTokens = [
    ...new Set(
      (Array.isArray(tokens) ? tokens : []).filter(
        (t) => typeof t === "string" && t.length > 20
      )
    ),
  ];

  if (cleanTokens.length === 0) {
    return { sent: 0, failed: 0, invalidTokens: [] };
  }

  const idToken = await user.getIdToken(true);
  let sent = 0;
  let failed = 0;
  const invalidTokens = [];

  // Send in safe batches of 40 (well under Cloudflare's 50 subrequest limit)
  for (let i = 0; i < cleanTokens.length; i += 40) {
    const batch = cleanTokens.slice(i, i + 40);
    const res = await fetch(PUSH_WORKER_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({
        title,
        body,
        url: url || "https://notrachittt.github.io/PEAK-Personal-Education-Academic-Keeper/",
        tokens: batch,
      }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `Push relay error (${res.status})`);
    }
    sent += Number(data.sent) || 0;
    failed += Number(data.failed) || 0;
    if (Array.isArray(data.invalidTokens)) {
      invalidTokens.push(...data.invalidTokens);
    }
  }

  return { sent, failed, invalidTokens };
}
