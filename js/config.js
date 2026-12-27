// Tant que firebaseConfig vaut null, l'appli tourne en mode essai (données sur cet appareil seulement).
// Voir README.md, étape 2.
export const firebaseConfig = {
  apiKey: "AIzaSyAnBdzWgdSVDgaNmCRju4hwUJTJD_XUM70",
  authDomain: "seb-to-do.firebaseapp.com",
  projectId: "seb-to-do",
  storageBucket: "seb-to-do.firebasestorage.app",
  messagingSenderId: "271617318084",
  appId: "1:271617318084:web:8c71fda0a3c09430bdfd91"
};

// L'adresse Google autorisée. Elle doit être la même que dans firestore.rules.
export const allowedEmail = '';

export const FIREBASE_VERSION = '13.5.1';
