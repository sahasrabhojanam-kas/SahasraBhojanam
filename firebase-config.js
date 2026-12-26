// Firebase Configuration
// IMPORTANT: Replace with your Firebase config from Firebase Console
const firebaseConfig = {
  apiKey: "AIzaSyBttBSh6QptjCrz94NWkgzfcvbe1TLh6Kw",
  authDomain: "sahasrabhojanam.firebaseapp.com",
  databaseURL: "https://sahasrabhojanam-default-rtdb.firebaseio.com",
  projectId: "sahasrabhojanam",
  storageBucket: "sahasrabhojanam.firebasestorage.app",
  messagingSenderId: "503487490646",
  appId: "1:503487490646:web:f39ca8811dcdd5c31fa9f7",
  measurementId: "G-7QTL3DZ0P1"
};


// Initialize Firebase
firebase.initializeApp(firebaseConfig);

// Firebase references
const auth = firebase.auth();
const db = firebase.firestore();

// Set Firestore timestamps to server timestamps
db.settings({
    timestampsInSnapshots: true
});
