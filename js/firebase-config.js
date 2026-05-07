import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";

const firebaseConfig = {
    apiKey: "AIzaSyBqNWqgFg8JAhYLPpfmFYL67BYTluH0nWM",
    authDomain: "control-evento-logistica.firebaseapp.com",
    projectId: "control-evento-logistica",
    storageBucket: "control-evento-logistica.firebasestorage.app",
    messagingSenderId: "84244909538",
    appId: "1:84244909538:web:aaf2052cb6486d5322fdbb"
};

const app = initializeApp(firebaseConfig);

// Exportaciones limpias y únicas
export const db = getFirestore(app);
export const auth = getAuth(app);