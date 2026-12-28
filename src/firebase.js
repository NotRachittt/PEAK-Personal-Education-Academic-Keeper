import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
import {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from "firebase/firestore";
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from "firebase/app-check";


const firebaseConfig = {
  apiKey: "AIzaSyBaEwF5TYGES39xVVRicsUFyRIJbf0pqz4",
  authDomain: "peak-mcbc.firebaseapp.com",
  projectId: "peak-mcbc",
  storageBucket: "peak-mcbc.firebasestorage.app",
  messagingSenderId: "77826992334",
  appId: "1:77826992334:web:6987321537d8bfdf3e889f",
  measurementId: "G-PSTNKCVR5G"
};

export const app = initializeApp(firebaseConfig);
if (typeof window !== "undefined") {
  if (import.meta.env.DEV) {
    self.FIREBASE_APPCHECK_DEBUG_TOKEN = true;
  }
  initializeAppCheck(app, {
    provider: new ReCaptchaEnterpriseProvider("6LcLEE0uAAAAAN2EQKHnITW3_B1WCCGG6yB9HI_Q"),
    isTokenAutoRefreshEnabled: true,
  });
}

export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({
    tabManager: persistentMultipleTabManager(),
  }),
});