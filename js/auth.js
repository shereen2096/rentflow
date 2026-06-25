// RentFlow Authentication Service (Non-Module Global Version)
// Manages Sign In, Sign Out, Password Reset, Remember Me, and Role-Based Session access.

(function() {
  // Setup Mock Users in LocalStorage if they don't exist yet
  const INITIAL_MOCK_USERS = {
    "admin-uid-001": {
      uid: "admin-uid-001",
      email: "admin@rentflow.com",
      name: "Super Admin",
      role: "super_admin",
      password: "admin123",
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

  const config = window.RentFlowConfig;

  // Initialize Mock Auth store if using mock
  if (config.useMock) {
    if (!localStorage.getItem('rentflow_mock_users')) {
      localStorage.setItem('rentflow_mock_users', JSON.stringify(INITIAL_MOCK_USERS));
    }
  }

  let currentUser = null;
  let authStateListeners = [];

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

  function initAuthListener() {
    if (config.useMock) {
      const sessionUserStr = localStorage.getItem('rentflow_active_session');
      if (sessionUserStr) {
        const sessionUser = JSON.parse(sessionUserStr);
        notifyListeners(sessionUser);
      } else {
        notifyListeners(null);
      }
    } else {
      config.auth.onAuthStateChanged(async (fbUser) => {
        if (fbUser) {
          try {
            const userSnap = await config.db.collection("users").doc(fbUser.uid).get();
            if (userSnap.exists) {
              const userData = userSnap.data();
              notifyListeners({
                uid: fbUser.uid,
                email: fbUser.email,
                name: userData.name || fbUser.displayName || 'User',
                role: userData.role || 'tenant',
                assignedLocationId: userData.assignedLocationId || null,
                tenantId: userData.tenantId || null
              });
            } else {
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
    }
  }

  function onAuthStateChanged(callback) {
    authStateListeners.push(callback);
    callback(currentUser);
    return () => {
      authStateListeners = authStateListeners.filter(l => l !== callback);
    };
  }

  async function signIn(email, password, rememberMe = false) {
    if (config.useMock) {
      return new Promise((resolve, reject) => {
        setTimeout(() => {
          const users = JSON.parse(localStorage.getItem('rentflow_mock_users') || '{}');
          const user = Object.values(users).find(u => u.email.toLowerCase() === email.toLowerCase());
          
          if (user && user.password === password) {
            const sessionUser = { ...user };
            delete sessionUser.password;
            
            localStorage.setItem('rentflow_active_session', JSON.stringify(sessionUser));
            notifyListeners(sessionUser);
            resolve(sessionUser);
          } else {
            reject(new Error("Invalid email or password. Hint for testing: admin@rentflow.com / admin123"));
          }
        }, 600);
      });
    } else {
      const persistence = rememberMe 
        ? window.firebase.auth.Auth.Persistence.LOCAL 
        : window.firebase.auth.Auth.Persistence.SESSION;
        
      await config.auth.setPersistence(persistence);
      const userCredential = await config.auth.signInWithEmailAndPassword(email, password);
      return userCredential.user;
    }
  }

  async function signUp(name, email, password, role) {
    if (config.useMock) {
      return new Promise((resolve, reject) => {
        setTimeout(() => {
          const users = JSON.parse(localStorage.getItem('rentflow_mock_users') || '{}');
          const emailExists = Object.values(users).some(u => u.email.toLowerCase() === email.toLowerCase());
          
          if (emailExists) {
            reject(new Error("Email address already registered."));
            return;
          }
          
          const uid = 'user-uid-' + Math.random().toString(36).substring(2, 11);
          const newUser = {
            uid: uid,
            email: email,
            name: name,
            role: role,
            password: password,
            createdAt: new Date().toISOString()
          };
          
          if (role === 'property_admin') {
            newUser.assignedLocationId = "loc-a";
          } else if (role === 'tenant') {
            newUser.tenantId = 'tenant-' + Math.random().toString(36).substring(2, 7);
          }
          
          users[uid] = newUser;
          localStorage.setItem('rentflow_mock_users', JSON.stringify(users));
          
          const sessionUser = { ...newUser };
          delete sessionUser.password;
          
          localStorage.setItem('rentflow_active_session', JSON.stringify(sessionUser));
          notifyListeners(sessionUser);
          resolve(sessionUser);
        }, 600);
      });
    } else {
      const userCredential = await config.auth.createUserWithEmailAndPassword(email, password);
      const fbUser = userCredential.user;
      
      const userData = {
        uid: fbUser.uid,
        name: name,
        email: email,
        role: role,
        createdAt: new Date().toISOString()
      };
      
      if (role === 'property_admin') {
        userData.assignedLocationId = "loc-a";
      }
      
      await config.db.collection("users").doc(fbUser.uid).set(userData);
      return fbUser;
    }
  }

  async function signOutUser() {
    if (config.useMock) {
      localStorage.removeItem('rentflow_active_session');
      notifyListeners(null);
      return Promise.resolve();
    } else {
      await config.auth.signOut();
      notifyListeners(null);
    }
  }

  async function sendPasswordReset(email) {
    if (config.useMock) {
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
      await config.auth.sendPasswordResetEmail(email);
      return "Password reset email sent successfully!";
    }
  }

  function getCurrentUser() {
    return currentUser;
  }

  // Export to global namespace
  window.RentFlowAuth = {
    initAuthListener,
    onAuthStateChanged,
    signIn,
    signUp,
    signOutUser,
    sendPasswordReset,
    getCurrentUser
  };
})();
