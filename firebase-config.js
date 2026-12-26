// Firebase Configuration
// IMPORTANT: Replace with your Firebase config from Firebase Console
const firebaseConfig = {
  apiKey: "AIzaSyCjcvgFUApAzlEIEpAqCPwOYwminnUXvOg",
  authDomain: "sahasrabhojanam-a9151.firebaseapp.com",
  projectId: "sahasrabhojanam-a9151",
  storageBucket: "sahasrabhojanam-a9151.firebasestorage.app",
  messagingSenderId: "889251599111",
  appId: "1:889251599111:web:341281b0dcedbefdc26ba2",
  measurementId: "G-0EBDESPRCJ"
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
