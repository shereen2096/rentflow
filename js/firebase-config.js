// RentFlow Firebase & Mock Database Configuration
// This file initializes Firebase if valid credentials are provided.
// Otherwise, it falls back to a high-fidelity LocalStorage Mock database
// allowing immediate evaluation and offline usage.

// Check local storage for configuration override
let savedConfig = null;
try {
  const localConfigStr = localStorage.getItem('rentflow_firebase_config');
  if (localConfigStr) {
    savedConfig = JSON.parse(localConfigStr);
  }
} catch (e) {
  console.warn('Error reading Firebase config from localStorage:', e);
}

// Default placeholder configuration (will trigger Mock mode if unchanged)
const defaultFirebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_AUTH_DOMAIN",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_STORAGE_BUCKET",
  messagingSenderId: "YOUR_MESSAGING_SENDER_ID",
  appId: "YOUR_APP_ID"
};

const firebaseConfig = savedConfig || defaultFirebaseConfig;

// Determine if we should use Firebase or local mock database
const isFirebaseConfigured = 
  firebaseConfig.apiKey && 
  firebaseConfig.apiKey !== "YOUR_API_KEY" && 
  firebaseConfig.projectId && 
  firebaseConfig.projectId !== "YOUR_PROJECT_ID";

let firebaseApp = null;
let firebaseAuth = null;
let firestoreDb = null;
let firebaseStorage = null;
let useMock = !isFirebaseConfigured;

// Define ES Module imports dynamically or handle if Firebase SDK is loaded via script tags
// To keep things simple and fully compatible with static hosting, we will import Firebase via CDN.
if (isFirebaseConfigured) {
  try {
    // Import the SDKs from the CDN
    const { initializeApp } = await import("https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js");
    const { getAuth } = await import("https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js");
    const { getFirestore } = await import("https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js");
    const { getStorage } = await import("https://www.gstatic.com/firebasejs/10.8.0/firebase-storage.js");

    firebaseApp = initializeApp(firebaseConfig);
    firebaseAuth = getAuth(firebaseApp);
    firestoreDb = getFirestore(firebaseApp);
    firebaseStorage = getStorage(firebaseApp);
    console.log("RentFlow: Connected to Firebase successfully!");
  } catch (error) {
    console.error("RentFlow: Failed to initialize Firebase SDK. Falling back to Mock Database.", error);
    useMock = true;
  }
} else {
  console.log("RentFlow: Using high-fidelity Mock Database (Firebase not configured).");
}

// Export configuration and fallback indicator
export {
  firebaseApp,
  firebaseAuth,
  firestoreDb,
  firebaseStorage,
  useMock,
  firebaseConfig,
  isFirebaseConfigured
};

// Global function to update Firebase configuration in-app
window.updateFirebaseConfig = (config) => {
  if (config && config.apiKey && config.projectId) {
    localStorage.setItem('rentflow_firebase_config', JSON.stringify(config));
    alert("Firebase settings saved! The application will reload to apply changes.");
    window.location.reload();
  } else {
    localStorage.removeItem('rentflow_firebase_config');
    alert("Firebase settings cleared. Resetting to Mock Database. The application will reload.");
    window.location.reload();
  }
};
