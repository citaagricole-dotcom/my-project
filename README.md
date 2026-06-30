import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyAp0ELLqsaWDh2LoHc1XCDoi9GWMcMI0Yg",
  authDomain: "cita-c2103.firebaseapp.com",
  projectId: "cita-c2103",
  storageBucket: "cita-c2103.firebasestorage.app",
  messagingSenderId: "857219104906",
  appId: "1:857219104906:web:dc0fb5cebf1329d291ed73",
};

export const firebaseApp = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(firebaseApp);
export const db = getFirestore(firebaseApp);