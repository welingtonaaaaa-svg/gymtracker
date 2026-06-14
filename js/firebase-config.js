/**
 * FIREBASE CONFIG - GymTracker
 * Configuração do Firebase para autenticação e Firestore.
 */

const FIREBASE_CONFIG = {
  apiKey: "AIzaSyD2OIbm2jMV954b6B78KCYaa9fMlR7aHdw",
  authDomain: "gymtracker-8d155.firebaseapp.com",
  projectId: "gymtracker-8d155",
  storageBucket: "gymtracker-8d155.firebasestorage.app",
  messagingSenderId: "491572993054",
  appId: "1:491572993054:web:83946e61f869bec52b620f",
  measurementId: "G-WV6HGYSBCG"
};

// Inicializa o Firebase
if (typeof firebase !== 'undefined' && !firebase.apps.length) {
  firebase.initializeApp(FIREBASE_CONFIG);
}

// Atalhos
const auth = typeof firebase !== 'undefined' ? firebase.auth() : null;
const db = typeof firebase !== 'undefined' ? firebase.firestore() : null;
