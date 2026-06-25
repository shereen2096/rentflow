// RentFlow Firebase & Mock Database Configuration (Compat Version for file:// support)
// This file initializes Firebase if valid credentials are provided.
// Otherwise, it falls back to a high-fidelity LocalStorage Mock database.

(function() {
  let savedConfig = null;
  try {
    const localConfigStr = localStorage.getItem('rentflow_firebase_config');
    if (localConfigStr) {
      savedConfig = JSON.parse(localConfigStr);
    }
  } catch (e) {
    console.warn('Error reading Firebase config from localStorage:', e);
  }

  const defaultFirebaseConfig = {
    apiKey: "YOUR_API_KEY",
    authDomain: "YOUR_AUTH_DOMAIN",
    projectId: "YOUR_PROJECT_ID",
    storageBucket: "YOUR_STORAGE_BUCKET",
    messagingSenderId: "YOUR_MESSAGING_SENDER_ID",
    appId: "YOUR_APP_ID"
  };

  const firebaseConfig = savedConfig || defaultFirebaseConfig;

  const isFirebaseConfigured = 
    firebaseConfig.apiKey && 
    firebaseConfig.apiKey !== "YOUR_API_KEY" && 
    firebaseConfig.projectId && 
    firebaseConfig.projectId !== "YOUR_PROJECT_ID";

  let firebaseApp = null;
  let firebaseAuth = null;
  let firestoreDb = null;
  let useMock = !isFirebaseConfigured;

  if (isFirebaseConfigured && window.firebase) {
    try {
      firebaseApp = window.firebase.initializeApp(firebaseConfig);
      firebaseAuth = window.firebase.auth();
      firestoreDb = window.firebase.firestore();
      console.log("RentFlow: Connected to Firebase successfully!");
    } catch (error) {
      console.error("RentFlow: Failed to initialize Firebase SDK. Falling back to Mock Database.", error);
      useMock = true;
    }
  } else {
    console.log("RentFlow: Using high-fidelity Mock Database (Firebase not configured or script missing).");
  }

  // Export to global namespace
  window.RentFlowConfig = {
    firebaseApp,
    auth: firebaseAuth,
    db: firestoreDb,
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
})();
