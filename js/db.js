// RentFlow Database Service Layer
// Handles real-time syncing, CRUD, and mock state emulation.

import { useMock, firestoreDb } from './firebase-config.js';
import { getCurrentUser } from './auth.js';

// --- INITIAL MOCK DATA CONFIGURATION ---
const INITIAL_LOCATIONS = {
  "loc-a": { id: "loc-a", name: "Green Valley Heights", address: "123 Park Avenue, Sector 5", totalHouses: 10, occupiedHouses: 8, vacantHouses: 2, monthlyRevenue: 120000 },
  "loc-b": { id: "loc-b", name: "Blue Horizon Apartments", address: "45 Marine Drive", totalHouses: 8, occupiedHouses: 5, vacantHouses: 3, monthlyRevenue: 85000 },
  "loc-c": { id: "loc-c", name: "Metro Suites", address: "90 Tech Park Ring Road", totalHouses: 5, occupiedHouses: 5, vacantHouses: 0, monthlyRevenue: 95000 }
};

const INITIAL_PROPERTIES = {
  "prop-101": { id: "prop-101", name: "Green Valley Heights", houseNumber: "101", floorNumber: "1st", locationId: "loc-a", monthlyRent: 15000, advanceAmount: 30000, status: "occupied", tenantId: "tenant-001" },
  "prop-102": { id: "prop-102", name: "Green Valley Heights", houseNumber: "102", floorNumber: "1st", locationId: "loc-a", monthlyRent: 15000, advanceAmount: 30000, status: "occupied", tenantId: "tenant-002" },
  "prop-103": { id: "prop-103", name: "Green Valley Heights", houseNumber: "103", floorNumber: "1st", locationId: "loc-a", monthlyRent: 16000, advanceAmount: 32000, status: "vacant", tenantId: null },
  "prop-104": { id: "prop-104", name: "Green Valley Heights", houseNumber: "201", floorNumber: "2nd", locationId: "loc-a", monthlyRent: 15000, advanceAmount: 30000, status: "maintenance", tenantId: null },
  "prop-b01": { id: "prop-b01", name: "Blue Horizon Apartments", houseNumber: "B1", floorNumber: "Ground", locationId: "loc-b", monthlyRent: 20000, advanceAmount: 40000, status: "occupied", tenantId: "tenant-003" },
  "prop-b02": { id: "prop-b02", name: "Blue Horizon Apartments", houseNumber: "B2", floorNumber: "1st", locationId: "loc-b", monthlyRent: 22000, advanceAmount: 44000, status: "vacant", tenantId: null },
  "prop-c01": { id: "prop-c01", name: "Metro Suites", houseNumber: "401", floorNumber: "4th", locationId: "loc-c", monthlyRent: 19000, advanceAmount: 38000, status: "occupied", tenantId: "tenant-004" }
};

const INITIAL_TENANTS = {
  "tenant-001": {
    id: "tenant-001",
    fullName: "Rajesh Kumar",
    mobile: "+91 98765 43210",
    whatsapp: "+91 98765 43210",
    email: "tenant@rentflow.com",
    aadhaar: "1234-5678-9012",
    occupation: "Software Engineer",
    emergencyContact: "Suresh Kumar (+91 98765 43219)",
    joiningDate: "2025-01-10",
    rentDueDate: 5,
    monthlyRent: 15000,
    depositAmount: 30000,
    propertyId: "prop-101",
    status: "active"
  },
  "tenant-002": {
    id: "tenant-002",
    fullName: "Ananya Sen",
    mobile: "+91 91234 56789",
    whatsapp: "+91 91234 56789",
    email: "ananya.sen@example.com",
    aadhaar: "4321-8765-0987",
    occupation: "UX Designer",
    emergencyContact: "Rita Sen (+91 91234 56780)",
    joiningDate: "2025-03-15",
    rentDueDate: 10,
    monthlyRent: 15000,
    depositAmount: 30000,
    propertyId: "prop-102",
    status: "active"
  },
  "tenant-003": {
    id: "tenant-003",
    fullName: "Amit Patel",
    mobile: "+91 98888 77777",
    whatsapp: "+91 98888 77777",
    email: "amit.patel@example.com",
    aadhaar: "5678-1234-9012",
    occupation: "Business Analyst",
    emergencyContact: "Karan Patel (+91 98888 77770)",
    joiningDate: "2024-11-01",
    rentDueDate: 5,
    monthlyRent: 20000,
    depositAmount: 40000,
    propertyId: "prop-b01",
    status: "active"
  },
  "tenant-004": {
    id: "tenant-004",
    fullName: "Priya Sharma",
    mobile: "+91 97777 66666",
    whatsapp: "+91 97777 66666",
    email: "priya.sharma@example.com",
    aadhaar: "8901-2345-6789",
    occupation: "Data Scientist",
    emergencyContact: "V. K. Sharma (+91 97777 66660)",
    joiningDate: "2025-05-01",
    rentDueDate: 1,
    monthlyRent: 19000,
    depositAmount: 38000,
    propertyId: "prop-c01",
    status: "active"
  }
};

const INITIAL_PAYMENTS = {
  "pay-001": {
    id: "pay-001",
    tenantId: "tenant-001",
    propertyId: "prop-101",
    billingMonth: "2026-06",
    baseRent: 15000,
    extraCharges: 500,
    maintenanceCharges: 1000,
    discounts: 0,
    totalDue: 16500,
    amountPaid: 16500,
    paymentStatus: "paid",
    paymentMode: "upi",
    screenshotUrl: null,
    paidAt: "2026-06-04T10:15:30Z",
    verifiedBy: "admin-uid-001",
    verifiedAt: "2026-06-04T14:30:00Z"
  },
  "pay-002": {
    id: "pay-002",
    tenantId: "tenant-002",
    propertyId: "prop-102",
    billingMonth: "2026-06",
    baseRent: 15000,
    extraCharges: 0,
    maintenanceCharges: 1000,
    discounts: 500,
    totalDue: 15500,
    amountPaid: 15500,
    paymentStatus: "paid",
    paymentMode: "bank_transfer",
    screenshotUrl: null,
    paidAt: "2026-06-09T18:22:00Z",
    verifiedBy: "admin-uid-001",
    verifiedAt: "2026-06-10T09:00:00Z"
  },
  "pay-003": {
    id: "pay-003",
    tenantId: "tenant-003",
    propertyId: "prop-b01",
    billingMonth: "2026-06",
    baseRent: 20000,
    extraCharges: 1500, // Parking, etc.
    maintenanceCharges: 1500,
    discounts: 0,
    totalDue: 23000,
    amountPaid: 0,
    paymentStatus: "overdue",
    paymentMode: null,
    screenshotUrl: null,
    paidAt: null,
    verifiedBy: null,
    verifiedAt: null
  },
  "pay-004": {
    id: "pay-004",
    tenantId: "tenant-004",
    propertyId: "prop-c01",
    billingMonth: "2026-06",
    baseRent: 19000,
    extraCharges: 0,
    maintenanceCharges: 1200,
    discounts: 0,
    totalDue: 20200,
    amountPaid: 0,
    paymentStatus: "pending", // Due soon, pending verification or not paid
    paymentMode: "upi",
    screenshotUrl: "https://images.unsplash.com/photo-1554415707-6e8cfc93fe23?q=80&w=300&auto=format&fit=crop", // Mock screenshot URL
    paidAt: "2026-06-25T11:00:00Z",
    verifiedBy: null,
    verifiedAt: null
  }
};

const INITIAL_NOTIFICATIONS = {
  "notif-001": { id: "notif-001", title: "New Tenant Added", message: "Priya Sharma has been checked into Metro Suites House 401.", type: "new_tenant", createdAt: "2026-06-20T08:00:00Z", readBy: [] },
  "notif-002": { id: "notif-002", title: "Rent Paid (Pending Verification)", message: "Priya Sharma submitted ₹20,200 for June rent. Needs admin approval.", type: "rent_paid", createdAt: "2026-06-25T11:02:00Z", readBy: [] },
  "notif-003": { id: "notif-003", title: "Overdue Rent Warning", message: "Amit Patel (Blue Horizon B1) is overdue for June 2026 rent.", type: "overdue", createdAt: "2026-06-15T00:00:00Z", readBy: [] }
};

const INITIAL_AUDIT_LOGS = [
  { id: "log-001", userId: "admin-uid-001", userName: "Super Admin", action: "Tenant Check-In", details: "Assigned tenant-004 to property-c01", timestamp: "2026-06-20T08:00:00Z" },
  { id: "log-002", userId: "tenant-004", userName: "Priya Sharma", action: "Payment Submission", details: "Submitted payment for June 2026", timestamp: "2026-06-25T11:00:00Z" }
];

// Load mock databases to LocalStorage if not present
if (useMock) {
  const checkAndSet = (key, initial) => {
    if (!localStorage.getItem(`rentflow_${key}`)) {
      localStorage.setItem(`rentflow_${key}`, JSON.stringify(initial));
    }
  };
  checkAndSet('locations', INITIAL_LOCATIONS);
  checkAndSet('properties', INITIAL_PROPERTIES);
  checkAndSet('tenants', INITIAL_TENANTS);
  checkAndSet('payments', INITIAL_PAYMENTS);
  checkAndSet('notifications', INITIAL_NOTIFICATIONS);
  checkAndSet('audit_logs', INITIAL_AUDIT_LOGS);
}

// --- DATABASE LISTENER SYSTEM ---
// Keep a registry of active listeners to mimic Firestore's onSnapshot
const listeners = {
  locations: [],
  properties: [],
  tenants: [],
  payments: [],
  notifications: [],
  audit_logs: []
};

// Dispatch database changes to mock listeners
function dispatchMockChange(collection) {
  if (!useMock) return;
  const data = getMockCollectionData(collection);
  listeners[collection].forEach(callback => {
    try {
      callback(data);
    } catch (e) {
      console.error(`Mock database callback error for ${collection}:`, e);
    }
  });
}

function getMockCollectionData(collection) {
  const raw = localStorage.getItem(`rentflow_${collection}`);
  if (!raw) return [];
  const parsed = JSON.parse(raw);
  return Array.isArray(parsed) ? parsed : Object.values(parsed);
}

// Subscribe to a collection
export async function subscribeToCollection(collectionName, callback) {
  if (useMock) {
    listeners[collectionName].push(callback);
    // Trigger initial load
    const data = getMockCollectionData(collectionName);
    callback(data);
    
    // Unsubscribe function
    return () => {
      listeners[collectionName] = listeners[collectionName].filter(l => l !== callback);
    };
  } else {
    // Firestore real-time listener
    const { collection, onSnapshot, query, orderBy } = await import("https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js");
    let q = collection(firestoreDb, collectionName);
    
    // Optional sorting for logs and notifications
    if (collectionName === 'audit_logs' || collectionName === 'notifications') {
      q = query(q, orderBy("createdAt" in INITIAL_NOTIFICATIONS["notif-001"] || collectionName === 'audit_logs' ? 'timestamp' : 'createdAt', 'desc'));
    }
    
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const items = [];
      snapshot.forEach(doc => {
        items.push({ id: doc.id, ...doc.data() });
      });
      callback(items);
    }, (error) => {
      console.error(`Firestore snapshot subscription error on ${collectionName}:`, error);
    });
    
    return unsubscribe;
  }
}

// --- CORE MUTATION METHODS (CREATE, UPDATE, DELETE) ---

// General Add Document
export async function addDocument(collectionName, data) {
  const docId = data.id || Math.random().toString(36).substring(2, 15);
  data.id = docId;
  if (!data.createdAt && collectionName !== 'audit_logs') {
    data.createdAt = new Date().toISOString();
  }

  if (useMock) {
    const raw = localStorage.getItem(`rentflow_${collectionName}`) || '{}';
    const store = JSON.parse(raw);
    
    if (Array.isArray(store)) {
      store.unshift(data); // Prepend for list
      localStorage.setItem(`rentflow_${collectionName}`, JSON.stringify(store));
    } else {
      store[docId] = data;
      localStorage.setItem(`rentflow_${collectionName}`, JSON.stringify(store));
    }
    
    // Log action
    await logActivity(`Add ${collectionName.slice(0, -1)}`, `Created new item: ${data.name || data.fullName || docId}`);
    dispatchMockChange(collectionName);
    return data;
  } else {
    const { doc, setDoc } = await import("https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js");
    const docRef = doc(firestoreDb, collectionName, docId);
    
    // Format timestamp objects for firebase
    const formattedData = { ...data };
    await setDoc(docRef, formattedData);
    await logActivity(`Add ${collectionName.slice(0, -1)}`, `Created new item: ${data.name || data.fullName || docId}`);
    return formattedData;
  }
}

// General Update Document
export async function updateDocument(collectionName, docId, updates) {
  if (useMock) {
    const raw = localStorage.getItem(`rentflow_${collectionName}`);
    if (!raw) throw new Error(`Collection ${collectionName} not found`);
    const store = JSON.parse(raw);
    
    if (Array.isArray(store)) {
      const idx = store.findIndex(item => item.id === docId);
      if (idx !== -1) {
        store[idx] = { ...store[idx], ...updates, updatedAt: new Date().toISOString() };
        localStorage.setItem(`rentflow_${collectionName}`, JSON.stringify(store));
      }
    } else {
      if (!store[docId]) throw new Error(`Document ${docId} not found in ${collectionName}`);
      store[docId] = { ...store[docId], ...updates, updatedAt: new Date().toISOString() };
      localStorage.setItem(`rentflow_${collectionName}`, JSON.stringify(store));
    }
    
    // Automatically re-compute totals for locations when houses change
    if (collectionName === 'properties' || collectionName === 'tenants') {
      recalculateLocationStats();
    }
    
    dispatchMockChange(collectionName);
    return { id: docId, ...updates };
  } else {
    const { doc, updateDoc } = await import("https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js");
    const docRef = doc(firestoreDb, collectionName, docId);
    await updateDoc(docRef, { ...updates, updatedAt: new Date().toISOString() });
    
    if (collectionName === 'properties' || collectionName === 'tenants') {
      recalculateLocationStats();
    }
    
    return { id: docId, ...updates };
  }
}

// General Delete Document
export async function deleteDocument(collectionName, docId) {
  if (useMock) {
    const raw = localStorage.getItem(`rentflow_${collectionName}`);
    if (!raw) return;
    const store = JSON.parse(raw);
    
    if (Array.isArray(store)) {
      const filtered = store.filter(item => item.id !== docId);
      localStorage.setItem(`rentflow_${collectionName}`, JSON.stringify(filtered));
    } else {
      delete store[docId];
      localStorage.setItem(`rentflow_${collectionName}`, JSON.stringify(store));
    }
    
    if (collectionName === 'properties' || collectionName === 'tenants') {
      recalculateLocationStats();
    }
    
    await logActivity(`Delete ${collectionName.slice(0, -1)}`, `Deleted item: ${docId}`);
    dispatchMockChange(collectionName);
    return docId;
  } else {
    const { doc, deleteDoc } = await import("https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js");
    const docRef = doc(firestoreDb, collectionName, docId);
    await deleteDoc(docRef);
    
    if (collectionName === 'properties' || collectionName === 'tenants') {
      recalculateLocationStats();
    }
    
    await logActivity(`Delete ${collectionName.slice(0, -1)}`, `Deleted item: ${docId}`);
    return docId;
  }
}

// --- SPECIAL DATABASE TRANSACTIONS ---

// Transfer Tenant to another House
export async function transferTenant(tenantId, newPropertyId) {
  if (useMock) {
    const tenants = JSON.parse(localStorage.getItem('rentflow_tenants') || '{}');
    const properties = JSON.parse(localStorage.getItem('rentflow_properties') || '{}');
    
    const tenant = tenants[tenantId];
    if (!tenant) throw new Error("Tenant not found");
    
    const oldPropertyId = tenant.propertyId;
    
    // Update old property to vacant
    if (oldPropertyId && properties[oldPropertyId]) {
      properties[oldPropertyId].status = 'vacant';
      properties[oldPropertyId].tenantId = null;
    }
    
    // Update new property to occupied
    if (newPropertyId && properties[newPropertyId]) {
      properties[newPropertyId].status = 'occupied';
      properties[newPropertyId].tenantId = tenantId;
      
      // Update tenant property reference and rent rate
      tenant.propertyId = newPropertyId;
      tenant.monthlyRent = properties[newPropertyId].monthlyRent;
    }
    
    tenants[tenantId] = tenant;
    localStorage.setItem('rentflow_tenants', JSON.stringify(tenants));
    localStorage.setItem('rentflow_properties', JSON.stringify(properties));
    
    recalculateLocationStats();
    await logActivity("Transfer Tenant", `Moved ${tenant.fullName} from property ${oldPropertyId} to ${newPropertyId}`);
    
    dispatchMockChange('tenants');
    dispatchMockChange('properties');
    return true;
  } else {
    // Write dynamic transaction for production Firestore
    const { runTransaction, doc } = await import("https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js");
    
    await runTransaction(firestoreDb, async (transaction) => {
      const tenantRef = doc(firestoreDb, "tenants", tenantId);
      const tenantDoc = await transaction.get(tenantRef);
      if (!tenantDoc.exists()) throw new Error("Tenant does not exist!");
      
      const oldPropertyId = tenantDoc.data().propertyId;
      
      // Get new property details
      const newPropertyRef = doc(firestoreDb, "properties", newPropertyId);
      const newPropDoc = await transaction.get(newPropertyRef);
      if (!newPropDoc.exists()) throw new Error("New property does not exist!");
      
      // Update old property
      if (oldPropertyId) {
        const oldPropertyRef = doc(firestoreDb, "properties", oldPropertyId);
        transaction.update(oldPropertyRef, { status: 'vacant', tenantId: null });
      }
      
      // Update new property
      transaction.update(newPropertyRef, { status: 'occupied', tenantId: tenantId });
      
      // Update tenant
      transaction.update(tenantRef, { 
        propertyId: newPropertyId,
        monthlyRent: newPropDoc.data().monthlyRent
      });
    });
    
    recalculateLocationStats();
    await logActivity("Transfer Tenant", `Moved tenant ${tenantId} to property ${newPropertyId}`);
    return true;
  }
}

// Log actions to audit logs
export async function logActivity(action, details) {
  const user = getCurrentUser();
  const log = {
    id: 'log-' + Math.random().toString(36).substring(2, 11),
    userId: user ? user.uid : 'system',
    userName: user ? user.name : 'System Scheduler',
    action: action,
    details: details,
    timestamp: new Date().toISOString()
  };
  
  if (useMock) {
    const raw = localStorage.getItem('rentflow_audit_logs') || '[]';
    const list = JSON.parse(raw);
    list.unshift(log); // newest first
    localStorage.setItem('rentflow_audit_logs', JSON.stringify(list.slice(0, 100))); // Cap at 100 logs
    dispatchMockChange('audit_logs');
  } else {
    try {
      const { doc, setDoc } = await import("https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js");
      const ref = doc(firestoreDb, "audit_logs", log.id);
      await setDoc(ref, log);
    } catch (e) {
      console.warn("Could not write audit log to Firestore:", e);
    }
  }
}

// Recalculate Occupancy / Vacancy counts for Locations dynamically
export function recalculateLocationStats() {
  const propsRaw = localStorage.getItem('rentflow_properties');
  const locsRaw = localStorage.getItem('rentflow_locations');
  if (!propsRaw || !locsRaw) return;
  
  const properties = JSON.parse(propsRaw);
  const locations = JSON.parse(locsRaw);
  
  // Clear counts
  Object.keys(locations).forEach(id => {
    locations[id].totalHouses = 0;
    locations[id].occupiedHouses = 0;
    locations[id].vacantHouses = 0;
    locations[id].monthlyRevenue = 0;
  });
  
  // Re-sum
  Object.values(properties).forEach(prop => {
    const lid = prop.locationId;
    if (locations[lid]) {
      locations[lid].totalHouses += 1;
      if (prop.status === 'occupied') {
        locations[lid].occupiedHouses += 1;
        locations[lid].monthlyRevenue += prop.monthlyRent;
      } else if (prop.status === 'vacant') {
        locations[lid].vacantHouses += 1;
      }
    }
  });
  
  localStorage.setItem('rentflow_locations', JSON.stringify(locations));
  dispatchMockChange('locations');
}

// System Backup Function (Downloads all collections as a JSON file)
export function exportDatabaseBackup() {
  const backupData = {};
  const collections = ['locations', 'properties', 'tenants', 'payments', 'notifications', 'audit_logs'];
  
  collections.forEach(col => {
    const raw = localStorage.getItem(`rentflow_${col}`);
    backupData[col] = raw ? JSON.parse(raw) : {};
  });
  
  const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(backupData, null, 2));
  const downloadAnchor = document.createElement('a');
  downloadAnchor.setAttribute("href", dataStr);
  downloadAnchor.setAttribute("download", `rentflow_backup_${new Date().toISOString().split('T')[0]}.json`);
  document.body.appendChild(downloadAnchor);
  downloadAnchor.click();
  downloadAnchor.remove();
}

// System Restore Function
export function restoreDatabaseBackup(jsonData) {
  try {
    const data = JSON.parse(jsonData);
    const collections = ['locations', 'properties', 'tenants', 'payments', 'notifications', 'audit_logs'];
    
    collections.forEach(col => {
      if (data[col]) {
        localStorage.setItem(`rentflow_${col}`, JSON.stringify(data[col]));
        dispatchMockChange(col);
      }
    });
    
    recalculateLocationStats();
    alert("Database restored successfully!");
    window.location.reload();
  } catch (err) {
    console.error("Backup Restore Failed:", err);
    alert("Failed to restore backup. Check file structure.");
  }
}
