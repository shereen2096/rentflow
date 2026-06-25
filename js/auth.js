// RentFlow Authentication Service
// Manages Sign In, Sign Out, Password Reset, Remember Me, and Role-Based Session access.

import { useMock, firebaseAuth, firestoreDb } from './firebase-config.js';

// Setup Mock Users in LocalStorage if they don't exist yet
const INITIAL_MOCK_USERS = {
  "admin-uid-001": {
    uid: "admin-uid-001",
    email: "admin@rentflow.com",
    name: "Super Admin",
    role: "super_admin",
    password: "admin123", // For mock purposes only
    createdAt: new Date().toISOString()
  },
  "manager-uid-002": {
    uid: "manager-uid-002",
    email: "manager@rentflow.com",
    name: "Property Manager",
    role: "property_admin",
    password: "manager123",
    assignedLocationId: "loc-a",
    createdAt: new Date().toISOString()
  },
  "tenant-uid-003": {
    uid: "tenant-uid-003",
    email: "tenant@rentflow.com",
    name: "Rajesh Kumar",
    role: "tenant",
    password: "tenant123",
    tenantId: "tenant-001",
    createdAt: new Date().toISOString()
  }
};

// Initialize Mock Auth store if using mock
if (useMock) {
  if (!localStorage.getItem('rentflow_mock_users')) {
    localStorage.setItem('rentflow_mock_users', JSON.stringify(INITIAL_MOCK_USERS));
  }
}

// Current active session state
let currentUser = null;
let authStateListeners = [];

// Helper to notify listeners of auth changes
function notifyListeners(user) {
  currentUser = user;
  authStateListeners.forEach(listener => {
    try {
      listener(user);
    } catch (e) {
      console.error("Auth listener error:", e);
    }
  });
}

// Initialize Auth listener
export function initAuthListener() {
  if (useMock) {
    // Check local storage for active session
    const sessionUserStr = localStorage.getItem('rentflow_active_session');
    if (sessionUserStr) {
      const sessionUser = JSON.parse(sessionUserStr);
      notifyListeners(sessionUser);
    } else {
      notifyListeners(null);
    }
  } else {
    // Firebase auth observer
    import("https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js").then(async (authModule) => {
      const { onAuthStateChanged } = authModule;
      onAuthStateChanged(firebaseAuth, async (fbUser) => {
        if (fbUser) {
          try {
            // Fetch user profile and role from Firestore
            const { doc, getDoc } = await import("https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js");
            const userDocRef = doc(firestoreDb, "users", fbUser.uid);
            const userSnap = await getDoc(userDocRef);
            
            if (userSnap.exists()) {
              const userData = userSnap.data();
              notifyListeners({
                uid: fbUser.uid,
                email: fbUser.email,
                name: userData.name || fbUser.displayName || 'User',
                role: userData.role || 'tenant',
                assignedLocationId: userData.assignedLocationId || null,
                tenantId: userData.tenantId || null,
                photoURL: fbUser.photoURL
              });
            } else {
              // Default to tenant if not in DB
              notifyListeners({
                uid: fbUser.uid,
                email: fbUser.email,
                name: fbUser.displayName || 'User',
                role: 'tenant',
                assignedLocationId: null,
                tenantId: null
              });
            }
          } catch (err) {
            console.error("Error loading user profile:", err);
            notifyListeners({
              uid: fbUser.uid,
              email: fbUser.email,
              role: 'tenant'
            });
          }
        } else {
          notifyListeners(null);
        }
      });
    });
  }
}

// Add state change listener
export function onAuthStateChanged(callback) {
  authStateListeners.push(callback);
  // Call immediately with current value
  callback(currentUser);
  return () => {
    authStateListeners = authStateListeners.filter(l => l !== callback);
  };
}

// Sign In Function
export async function signIn(email, password, rememberMe = false) {
  if (useMock) {
    return new Promise((resolve, reject) => {
      setTimeout(() => {
        const users = JSON.parse(localStorage.getItem('rentflow_mock_users') || '{}');
        const user = Object.values(users).find(u => u.email.toLowerCase() === email.toLowerCase());
        
        if (user && user.password === password) {
          const sessionUser = { ...user };
          delete sessionUser.password; // Do not leak password to session
          
          if (rememberMe) {
            // Session persists across browser restarts
            localStorage.setItem('rentflow_active_session', JSON.stringify(sessionUser));
          } else {
            // Standard session store (could use sessionStorage, but we use localStorage for simple demo flow)
            localStorage.setItem('rentflow_active_session', JSON.stringify(sessionUser));
          }
          notifyListeners(sessionUser);
          resolve(sessionUser);
        } else {
          reject(new Error("Invalid email or password. Hint for testing: admin@rentflow.com / admin123"));
        }
      }, 600);
    });
  } else {
    const { signInWithEmailAndPassword, setPersistence, browserLocalPersistence, browserSessionPersistence } = await import("https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js");
    
    // Set remember-me persistence
    const persistenceMode = rememberMe ? browserLocalPersistence : browserSessionPersistence;
    await setPersistence(firebaseAuth, persistenceMode);
    
    const userCredential = await signInWithEmailAndPassword(firebaseAuth, email, password);
    const fbUser = userCredential.user;
    
    // Profile is fetched in the auth state observer
    return fbUser;
  }
}

// Sign Out Function
export async function signOutUser() {
  if (useMock) {
    localStorage.removeItem('rentflow_active_session');
    notifyListeners(null);
    return Promise.resolve();
  } else {
    const { signOut } = await import("https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js");
    await signOut(firebaseAuth);
    notifyListeners(null);
  }
}

// Password Reset Email Function
export async function sendPasswordReset(email) {
  if (useMock) {
    return new Promise((resolve, reject) => {
      setTimeout(() => {
        const users = JSON.parse(localStorage.getItem('rentflow_mock_users') || '{}');
        const userExists = Object.values(users).some(u => u.email.toLowerCase() === email.toLowerCase());
        
        if (userExists) {
          resolve("Password reset instructions sent to " + email + " (Mock mode: Use original credentials admin123, manager123, or tenant123)");
        } else {
          reject(new Error("Email address not found."));
        }
      }, 500);
    });
  } else {
    const { sendPasswordResetEmail } = await import("https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js");
    await sendPasswordResetEmail(firebaseAuth, email);
    return "Password reset email sent successfully!";
  }
}

// Get current active user
export function getCurrentUser() {
  return currentUser;
}
