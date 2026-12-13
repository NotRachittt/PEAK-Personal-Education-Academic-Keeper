import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyBaEwF5TYGES39xVVRicsUFyRIJbf0pqz4",
  authDomain: "peak-mcbc.firebaseapp.com",
  projectId: "peak-mcbc",
  storageBucket: "peak-mcbc.firebasestorage.app",
  messagingSenderId: "77826992334",
  appId: "1:77826992334:web:6987321537d8bfdf3e889f",
  measurementId: "G-PSTNKCVR5G"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
export const db = getFirestore(app);