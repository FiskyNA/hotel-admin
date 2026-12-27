const firebaseConfig = {
    apiKey: "AIzaSyC0zBSW68MTnQ00m75Ataa1PGkcUS2N3u0",
    authDomain: "hotel-admin-f3670.firebaseapp.com",
    projectId: "hotel-admin-f3670",
    storageBucket: "hotel-admin-f3670.firebasestorage.app",
    messagingSenderId: "1025104494392",
    appId: "1:1025104494392:web:52165e7af9adbd67368bcd"
};

// Switch mode to 'firebase' after enabling Email/Password in Firebase Console
// and creating admin@hotel-admin.local + room101..room303@hotel-admin.local.
const AUTH_CONFIG = {
    mode: 'legacy',
    emailDomain: 'hotel-admin.local',
    adminUsername: 'admin'
};

firebase.initializeApp(firebaseConfig);
const db = firebase.firestore();
const fbAuth = (typeof firebase.auth === 'function') ? firebase.auth() : null;
