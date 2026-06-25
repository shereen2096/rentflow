// RentFlow Frontend UI & Router Controller
// Syncs UI states, renders tables/charts, controls modals, routes pages, and enforces RBAC rules.

const { 
  onAuthStateChanged, 
  signIn, 
  signUp,
  signOutUser, 
  sendPasswordReset, 
  getCurrentUser 
} = window.RentFlowAuth;

const { 
  subscribeToCollection, 
  addDocument, 
  updateDocument, 
  deleteDocument, 
  transferTenant, 
  exportDatabaseBackup, 
  restoreDatabaseBackup,
  useMock
} = window.RentFlowDb;

const { 
  sendEmailReminder, 
  sendWhatsAppReminder 
} = window.RentFlowReminders;

const { 
  exportToCSV, 
  printReceipt 
} = window.RentFlowExport;

// --- APPLICATION STATE CACHE ---
let locations = [];
let properties = [];
let tenants = [];
let payments = [];
let notifications = [];
let auditLogs = [];

// Chart instances for recycling
let revenueChart = null;
let occupancyChart = null;
let monthlyCollectionChart = null;

// Active filters state
let activeFilters = {
  properties: { search: "", status: "all", location: "all" },
  tenants: { search: "", status: "all", location: "all" },
  payments: { search: "", status: "all", location: "all" }
};

// --- INITIALIZE ROUTER & EVENT LISTENERS ---
document.addEventListener('DOMContentLoaded', () => {
  initUITheme();
  setupEventListeners();
  
  // Register authentication listener
  onAuthStateChanged((user) => {
    handleAuthChange(user);
  });
});

// Theme Selector
function initUITheme() {
  const savedTheme = localStorage.getItem('rentflow_theme') || 'light';
  document.documentElement.setAttribute('data-theme', savedTheme);
  updateThemeIcon(savedTheme);
}

function updateThemeIcon(theme) {
  const icon = document.querySelector('.theme-switch i');
  if (!icon) return;
  if (theme === 'dark') {
    icon.className = 'ri-sun-line';
  } else {
    icon.className = 'ri-moon-line';
  }
}

// Router trigger based on location hash
function handleRouting() {
  const hash = window.location.hash || '#dashboard';
  const user = getCurrentUser();
  
  if (!user) {
    showAuthPage();
    return;
  }
  
  // Hide auth screen, show app shell
  const authContainer = document.getElementById('auth-view');
  if (authContainer) authContainer.style.display = 'none';
  
  const appShell = document.getElementById('app-root');
  if (appShell) appShell.style.display = 'flex';
  
  // Enforce role permission visibility for tabs
  enforceTabPermissions(user.role);
  
  // Deactivate all sidebar links and views
  document.querySelectorAll('.sidebar-link').forEach(link => link.classList.remove('active'));
  document.querySelectorAll('.view-section').forEach(view => view.classList.remove('active'));
  
  // Select active view
  let targetViewId = hash.substring(1) + '-view';
  const targetView = document.getElementById(targetViewId);
  const targetLink = document.querySelector(`.sidebar-link[href="${hash}"]`);
  
  if (targetView) {
    targetView.classList.add('active');
    if (targetLink) targetLink.classList.add('active');
    
    // Trigger view-specific redraws
    renderView(hash);
  } else {
    // Redirect to dashboard if route invalid
    window.location.hash = '#dashboard';
  }
}

// Enable/Disable side menu tabs according to user role
function enforceTabPermissions(role) {
  const adminLinks = document.querySelectorAll('.sidebar-link.admin-only');
  const superAdminLinks = document.querySelectorAll('.sidebar-link.super-admin-only');
  
  if (role === 'tenant') {
    adminLinks.forEach(l => l.style.display = 'none');
    superAdminLinks.forEach(l => l.style.display = 'none');
  } else if (role === 'property_admin') {
    adminLinks.forEach(l => l.style.display = 'flex');
    superAdminLinks.forEach(l => l.style.display = 'none');
  } else {
    // Super Admin
    adminLinks.forEach(l => l.style.display = 'flex');
    superAdminLinks.forEach(l => l.style.display = 'flex');
  }
}

// Draw dynamic page sections
function renderView(hash) {
  switch (hash) {
    case '#dashboard':
      renderDashboard();
      break;
    case '#locations':
      renderLocations();
      break;
    case '#properties':
      renderPropertiesTable();
      break;
    case '#tenants':
      renderTenantsTable();
      break;
    case '#payments':
      renderPaymentsTable();
      break;
    case '#reports':
      renderReports();
      break;
    case '#settings':
      renderSettings();
      break;
  }
}

// --- AUTHENTICATION HANDLERS ---
function handleAuthChange(user) {
  if (user) {
    // Populate user profile info in sidebar
    const nameEl = document.getElementById('user-profile-name');
    const roleEl = document.getElementById('user-profile-role');
    const avatarEl = document.getElementById('user-profile-avatar');
    
    if (nameEl) nameEl.textContent = user.name;
    if (roleEl) roleEl.textContent = user.role.replace('_', ' ');
    if (avatarEl) avatarEl.textContent = user.name.charAt(0).toUpperCase();
    
    // Subscribe to DB collections for real-time synchronization
    subscribeToDatabase();
  } else {
    showAuthPage();
  }
}

function showAuthPage() {
  showLoader(false);
  const appShell = document.getElementById('app-root');
  if (appShell) appShell.style.display = 'none';
  
  const authContainer = document.getElementById('auth-view');
  if (authContainer) {
    authContainer.style.display = 'flex';
    renderAuthForm('login');
  }
}

function renderAuthForm(mode) {
  const formBox = document.getElementById('auth-form-box');
  if (!formBox) return;
  
  if (mode === 'login') {
    formBox.innerHTML = `
      <h2 style="font-size: 26px; margin-bottom: 8px;">Welcome Back</h2>
      <p style="color: var(--text-secondary); margin-bottom: 24px; font-size: 14px;">Sign in to manage your property accounts.</p>
      
      <form id="login-form">
        <div class="form-group">
          <label>Email Address</label>
          <input type="email" class="form-control" id="login-email" required value="admin@rentflow.com">
        </div>
        <div class="form-group">
          <label>Password</label>
          <input type="password" class="form-control" id="login-password" required value="admin123">
        </div>
        
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 24px;">
          <label style="display: flex; align-items: center; gap: 8px; margin: 0; cursor: pointer;">
            <input type="checkbox" id="login-remember"> Remember Me
          </label>
          <a href="#" id="go-forgot" style="color: var(--primary); font-size: 13px; text-decoration: none; font-weight: 600;">Forgot Password?</a>
        </div>
        
        <button type="submit" class="btn btn-primary" style="width: 100%; height: 48px; margin-bottom: 16px;">Sign In</button>
        <button type="button" id="go-register" class="btn btn-secondary" style="width: 100%; height: 48px;">Create New Account</button>
      </form>
      
      <div style="margin-top: 24px; text-align: center; font-size: 13px; color: var(--text-tertiary);">
        Mock accounts for evaluation:<br>
        <strong>admin@rentflow.com</strong> / <strong>admin123</strong> (Super Admin)<br>
        <strong>manager@rentflow.com</strong> / <strong>manager123</strong> (Manager)<br>
        <strong>tenant@rentflow.com</strong> / <strong>tenant123</strong> (Tenant)
      </div>
    `;
    
    document.getElementById('login-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = document.getElementById('login-email').value;
      const pass = document.getElementById('login-password').value;
      const remember = document.getElementById('login-remember').checked;
      
      showLoader(true);
      try {
        await signIn(email, pass, remember);
      } catch (err) {
        alert(err.message);
      } finally {
        showLoader(false);
      }
    });
    
    document.getElementById('go-forgot').addEventListener('click', (e) => {
      e.preventDefault();
      renderAuthForm('forgot');
    });
    
    document.getElementById('go-register').addEventListener('click', (e) => {
      e.preventDefault();
      renderAuthForm('register');
    });
  } else if (mode === 'register') {
    formBox.innerHTML = `
      <h2 style="font-size: 26px; margin-bottom: 8px;">Create Account</h2>
      <p style="color: var(--text-secondary); margin-bottom: 24px; font-size: 14px;">Sign up to RentFlow management.</p>
      
      <form id="register-form">
        <div class="form-group">
          <label>Full Name</label>
          <input type="text" class="form-control" id="register-name" required placeholder="e.g. John Doe">
        </div>
        <div class="form-group">
          <label>Email Address</label>
          <input type="email" class="form-control" id="register-email" required placeholder="e.g. john@example.com">
        </div>
        <div class="form-group">
          <label>Password</label>
          <input type="password" class="form-control" id="register-password" required minlength="6" placeholder="Min 6 characters">
        </div>
        <div class="form-group">
          <label>Account Role</label>
          <select class="form-control" id="register-role" required>
            <option value="tenant">Tenant / Leaseholder</option>
            <option value="property_admin">Property Manager</option>
            <option value="super_admin">Super Admin</option>
          </select>
        </div>
        
        <button type="submit" class="btn btn-primary" style="width: 100%; height: 48px; margin-bottom: 16px;">Sign Up</button>
        <button type="button" id="go-login" class="btn btn-secondary" style="width: 100%; height: 48px;">Back to Login</button>
      </form>
    `;
    
    document.getElementById('register-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = document.getElementById('register-name').value;
      const email = document.getElementById('register-email').value;
      const pass = document.getElementById('register-password').value;
      const role = document.getElementById('register-role').value;
      
      showLoader(true);
      try {
        await signUp(name, email, pass, role);
        alert("Account created successfully!");
      } catch (err) {
        alert(err.message);
      } finally {
        showLoader(false);
      }
    });
    
    document.getElementById('go-login').addEventListener('click', () => {
      renderAuthForm('login');
    });
  } else {
    // Forgot Password Form
    formBox.innerHTML = `
      <h2 style="font-size: 26px; margin-bottom: 8px;">Reset Password</h2>
      <p style="color: var(--text-secondary); margin-bottom: 24px; font-size: 14px;">Enter your email to receive recovery instructions.</p>
      
      <form id="forgot-form">
        <div class="form-group">
          <label>Email Address</label>
          <input type="email" class="form-control" id="forgot-email" required>
        </div>
        
        <button type="submit" class="btn btn-primary" style="width: 100%; height: 48px; margin-bottom: 16px;">Send Instructions</button>
        <button type="button" id="go-login" class="btn btn-secondary" style="width: 100%; height: 48px;">Back to Login</button>
      </form>
    `;
    
    document.getElementById('forgot-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = document.getElementById('forgot-email').value;
      
      showLoader(true);
      try {
        const msg = await sendPasswordReset(email);
        alert(msg);
        renderAuthForm('login');
      } catch (err) {
        alert(err.message);
      } finally {
        showLoader(false);
      }
    });
    
    document.getElementById('go-login').addEventListener('click', () => {
      renderAuthForm('login');
    });
  }
}

// --- DATABASE SYNCHRONIZER ---
let dbUnsubscribes = [];
function subscribeToDatabase() {
  // Clear any existing subscriptions first
  dbUnsubscribes.forEach(unsub => unsub());
  dbUnsubscribes = [];
  
  showLoader(true);
  
  const collections = ['locations', 'properties', 'tenants', 'payments', 'notifications', 'audit_logs'];
  let count = 0;
  
  collections.forEach(async (col) => {
    try {
      const unsub = await subscribeToCollection(col, (data) => {
        // Assign to local state cache
        if (col === 'locations') locations = data;
        else if (col === 'properties') properties = data;
        else if (col === 'tenants') tenants = data;
        else if (col === 'payments') payments = data;
        else if (col === 'notifications') notifications = data;
        else if (col === 'audit_logs') auditLogs = data;
        
        count++;
        // Trigger routing/render once all collections load initially
        if (count >= collections.length) {
          showLoader(false);
          handleRouting();
          renderNotificationsDrawer();
        } else {
          // Re-render currently active view when collections update in real time
          handleRouting();
        }
      });
      dbUnsubscribes.push(unsub);
    } catch (err) {
      console.error(`Subscription failed for collection: ${col}`, err);
    }
  });
}

// --- VIEW RENDERING ENGINE ---

// 1. RENDER DASHBOARD
function renderDashboard() {
  const user = getCurrentUser();
  
  if (user.role === 'tenant') {
    renderTenantDashboard(user);
    return;
  }
  
  // Standard Admin Dashboard UI
  document.getElementById('dashboard-view').innerHTML = `
    <h1 class="page-title">Management Dashboard</h1>
    
    <!-- STATS CARDS GRID -->
    <div class="stats-grid" id="admin-stats-grid"></div>
    
    <!-- CHARTS SECTION -->
    <div class="charts-grid">
      <div class="chart-card">
        <div class="chart-header">
          <h3 class="chart-title">Revenue Stream</h3>
        </div>
        <div class="chart-container">
          <canvas id="revenueChartCanvas"></canvas>
        </div>
      </div>
      
      <div class="chart-card">
        <div class="chart-header">
          <h3 class="chart-title">Occupancy Statistics</h3>
        </div>
        <div class="chart-container">
          <canvas id="occupancyChartCanvas"></canvas>
        </div>
      </div>
    </div>
    
    <!-- DUE / OVERDUE PAYMENTS TABLE -->
    <div class="table-wrapper">
      <div style="padding: 20px 24px; border-bottom: 1px solid var(--border-color); display: flex; justify-content: space-between; align-items: center;">
        <h3 class="chart-title">Urgent Due & Overdue Payments</h3>
        <button class="btn btn-secondary btn-sm" onclick="window.location.hash = '#payments'">View All Payments</button>
      </div>
      <table class="data-table">
        <thead>
          <tr>
            <th>Tenant</th>
            <th>House</th>
            <th>Billing Month</th>
            <th>Rent Amount</th>
            <th>Due Date</th>
            <th>Status</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody id="dashboard-urgent-payments">
          <tr><td colspan="7" style="text-align: center;">No urgent payments pending.</td></tr>
        </tbody>
      </table>
    </div>
  `;
  
  // Compute Dashboard Metrics
  let visibleProperties = properties;
  let visibleTenants = tenants;
  let visiblePayments = payments;
  
  if (user.role === 'property_admin') {
    // Filter properties to only manager's location
    const managerLocId = user.assignedLocationId;
    visibleProperties = properties.filter(p => p.locationId === managerLocId);
    const validPropIds = visibleProperties.map(p => p.id);
    visibleTenants = tenants.filter(t => validPropIds.includes(t.propertyId));
    visiblePayments = payments.filter(pay => validPropIds.includes(pay.propertyId));
  }
  
  const totalProps = visibleProperties.length;
  const totalTenants = visibleTenants.length;
  const occupiedProps = visibleProperties.filter(p => p.status === 'occupied').length;
  const vacantProps = visibleProperties.filter(p => p.status === 'vacant').length;
  
  // Sum payments for active billing cycle (e.g. 2026-06)
  const currentBillingCycle = "2026-06"; // Fixed for demo range
  const cyclePayments = visiblePayments.filter(p => p.billingMonth === currentBillingCycle);
  
  const totalExpected = cyclePayments.reduce((sum, p) => sum + p.totalDue, 0);
  const totalCollected = cyclePayments.filter(p => p.paymentStatus === 'paid').reduce((sum, p) => sum + p.amountPaid, 0);
  const totalPending = cyclePayments.filter(p => p.paymentStatus === 'pending').reduce((sum, p) => sum + (p.totalDue - p.amountPaid), 0);
  const totalOverdue = cyclePayments.filter(p => p.paymentStatus === 'overdue').reduce((sum, p) => sum + (p.totalDue - p.amountPaid), 0);
  
  // Stats cards values
  const formatter = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
  
  document.getElementById('admin-stats-grid').innerHTML = `
    <div class="stat-card">
      <div class="stat-info">
        <span class="stat-label">Total Properties</span>
        <span class="stat-value">${totalProps}</span>
        <span style="font-size: 11px; color: var(--text-tertiary);">${occupiedProps} Occupied / ${vacantProps} Vacant</span>
      </div>
      <div class="stat-icon"><i class="ri-home-4-line"></i></div>
    </div>
    
    <div class="stat-card">
      <div class="stat-info">
        <span class="stat-label">Monthly Expected</span>
        <span class="stat-value">${formatter.format(totalExpected)}</span>
        <span style="font-size: 11px; color: var(--text-tertiary);">Month: ${currentBillingCycle}</span>
      </div>
      <div class="stat-icon"><i class="ri-wallet-3-line"></i></div>
    </div>
    
    <div class="stat-card revenue">
      <div class="stat-info">
        <span class="stat-label">Collected</span>
        <span class="stat-value">${formatter.format(totalCollected)}</span>
        <span style="font-size: 11px; color: var(--success); font-weight: 600;">${totalExpected > 0 ? Math.round((totalCollected/totalExpected)*100) : 0}% Collection Rate</span>
      </div>
      <div class="stat-icon"><i class="ri-checkbox-circle-line"></i></div>
    </div>
    
    <div class="stat-card pending">
      <div class="stat-info">
        <span class="stat-label">Pending</span>
        <span class="stat-value">${formatter.format(totalPending)}</span>
        <span style="font-size: 11px; color: var(--text-tertiary);">Pending Verification</span>
      </div>
      <div class="stat-icon"><i class="ri-time-line"></i></div>
    </div>
    
    <div class="stat-card overdue">
      <div class="stat-info">
        <span class="stat-label">Overdue</span>
        <span class="stat-value">${formatter.format(totalOverdue)}</span>
        <span style="font-size: 11px; color: var(--danger); font-weight: 600;">Requires Reminders</span>
      </div>
      <div class="stat-icon"><i class="ri-error-warning-line"></i></div>
    </div>
  `;
  
  // Render urgent list
  const urgentPayments = cyclePayments.filter(p => p.paymentStatus !== 'paid');
  const urgentTbody = document.getElementById('dashboard-urgent-payments');
  
  if (urgentPayments.length > 0 && urgentTbody) {
    urgentTbody.innerHTML = '';
    urgentPayments.forEach(pay => {
      const tenant = tenants.find(t => t.id === pay.tenantId);
      const property = properties.find(p => p.id === pay.propertyId);
      if (!tenant || !property) return;
      
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td><strong>${tenant.fullName}</strong><br><span style="font-size: 11px; color: var(--text-tertiary);">${tenant.mobile}</span></td>
        <td>House ${property.houseNumber} (${property.name})</td>
        <td>${pay.billingMonth}</td>
        <td><strong>${formatter.format(pay.totalDue)}</strong></td>
        <td>Day ${tenant.rentDueDate}</td>
        <td><span class="status-pill ${pay.paymentStatus}">${pay.paymentStatus}</span></td>
        <td>
          <div class="actions-cell">
            <button class="action-btn email" title="Send Email Reminder" onclick="triggerEmailReminder('${tenant.id}', '${pay.totalDue}', '${pay.billingMonth}')">
              <i class="ri-mail-send-line"></i>
            </button>
            <button class="action-btn whatsapp" title="Send WhatsApp Reminder" onclick="triggerWhatsAppReminder('${tenant.id}', '${pay.totalDue}', '${pay.billingMonth}')">
              <i class="ri-whatsapp-line"></i>
            </button>
            ${pay.screenshotUrl ? `<button class="action-btn verify" title="Verify Payment" onclick="openVerifyModal('${pay.id}')"><i class="ri-shield-check-line"></i></button>` : ''}
          </div>
        </td>
      `;
      urgentTbody.appendChild(tr);
    });
  }
  
  // Draw Analytics Charts
  setTimeout(() => {
    drawDashboardCharts(occupiedProps, vacantProps, totalCollected, totalPending, totalOverdue);
  }, 100);
}

// Render Tenant Personal Workspace view
function renderTenantDashboard(user) {
  const tenant = tenants.find(t => t.email.toLowerCase() === user.email.toLowerCase()) || tenants.find(t => t.id === user.tenantId);
  
  if (!tenant) {
    document.getElementById('dashboard-view').innerHTML = `
      <h1 class="page-title">Welcome</h1>
      <div class="chart-card" style="align-items: center; justify-content: center; text-align: center;">
        <i class="ri-user-unfollow-line" style="font-size: 48px; color: var(--text-tertiary); margin-bottom: 15px;"></i>
        <h2>No Active Lease Profile Found</h2>
        <p style="color: var(--text-secondary); max-width: 400px; margin-top: 8px;">Please contact the property administrator to assign your email address to your rental property profile.</p>
      </div>
    `;
    return;
  }
  
  const property = properties.find(p => p.id === tenant.propertyId);
  const location = locations.find(l => l.id === (property ? property.locationId : ''));
  const formatter = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
  
  // Get tenant's bills
  const myPayments = payments.filter(p => p.tenantId === tenant.id);
  const activeBill = myPayments.find(p => p.billingMonth === "2026-06") || {
    billingMonth: "2026-06",
    totalDue: tenant.monthlyRent,
    paymentStatus: "pending",
    amountPaid: 0,
    maintenanceCharges: 0,
    extraCharges: 0,
    discounts: 0
  };
  
  document.getElementById('dashboard-view').innerHTML = `
    <h1 class="page-title">Welcome, ${tenant.fullName}</h1>
    
    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 24px; margin-bottom: 30px; flex-wrap: wrap;" class="charts-grid">
      
      <!-- LEASE CARD -->
      <div class="chart-card">
        <h3 class="chart-title"><i class="ri-home-line"></i> Rental Space Details</h3>
        <div style="margin-top: 15px; display: flex; flex-direction: column; gap: 12px;">
          <div>
            <span style="font-size: 12px; color: var(--text-tertiary);">Location & Building</span>
            <div style="font-size: 16px; font-weight: 700;">${property ? property.name : 'N/A'}</div>
            <div style="font-size: 13px; color: var(--text-secondary);">${location ? location.address : ''}</div>
          </div>
          <div style="display: flex; gap: 40px;">
            <div>
              <span style="font-size: 12px; color: var(--text-tertiary);">House / Flat</span>
              <div style="font-size: 16px; font-weight: 700;">#${property ? property.houseNumber : 'N/A'}</div>
            </div>
            <div>
              <span style="font-size: 12px; color: var(--text-tertiary);">Floor Level</span>
              <div style="font-size: 16px; font-weight: 700;">${property ? property.floorNumber : 'N/A'}</div>
            </div>
          </div>
          <div style="display: flex; gap: 40px; border-top: 1px solid var(--border-color); padding-top: 15px;">
            <div>
              <span style="font-size: 12px; color: var(--text-tertiary);">Monthly Rent Rate</span>
              <div style="font-size: 18px; font-weight: 800; color: var(--primary);">${formatter.format(tenant.monthlyRent)}</div>
            </div>
            <div>
              <span style="font-size: 12px; color: var(--text-tertiary);">Due Date Schedule</span>
              <div style="font-size: 16px; font-weight: 700; color: var(--warning);">Day ${tenant.rentDueDate} of month</div>
            </div>
          </div>
        </div>
      </div>
      
      <!-- CURRENT BILLING CARD -->
      <div class="chart-card">
        <div style="display: flex; justify-content: space-between; align-items: center;">
          <h3 class="chart-title"><i class="ri-receipt-line"></i> Current Bill: ${activeBill.billingMonth}</h3>
          <span class="status-pill ${activeBill.paymentStatus}">${activeBill.paymentStatus}</span>
        </div>
        
        <div style="margin-top: 15px; flex-grow: 1; display: flex; flex-direction: column; justify-content: space-between;">
          <div style="display: flex; flex-direction: column; gap: 8px;">
            <div style="display: flex; justify-content: space-between; font-size: 14px;">
              <span>Base Monthly Rent:</span>
              <span><strong>${formatter.format(activeBill.baseRent || tenant.monthlyRent)}</strong></span>
            </div>
            ${activeBill.maintenanceCharges > 0 ? `
            <div style="display: flex; justify-content: space-between; font-size: 14px;">
              <span>Maintenance Charges:</span>
              <span><strong>+${formatter.format(activeBill.maintenanceCharges)}</strong></span>
            </div>` : ''}
            ${activeBill.extraCharges > 0 ? `
            <div style="display: flex; justify-content: space-between; font-size: 14px;">
              <span>Services / Extras:</span>
              <span><strong>+${formatter.format(activeBill.extraCharges)}</strong></span>
            </div>` : ''}
            ${activeBill.discounts > 0 ? `
            <div style="display: flex; justify-content: space-between; font-size: 14px; color: var(--success);">
              <span>Discounts Applied:</span>
              <span><strong>-${formatter.format(activeBill.discounts)}</strong></span>
            </div>` : ''}
            <div style="display: flex; justify-content: space-between; font-size: 18px; font-weight: 800; border-top: 1px solid var(--border-color); padding-top: 10px;">
              <span>Total Rent Payable:</span>
              <span>${formatter.format(activeBill.totalDue)}</span>
            </div>
          </div>
          
          <div style="margin-top: 20px;">
            ${activeBill.paymentStatus !== 'paid' ? `
              <button class="btn btn-primary" style="width: 100%;" onclick="openTenantPaymentPortal('${activeBill.id || ''}')">
                <i class="ri-bank-card-line"></i> Submit Payment Proof
              </button>
            ` : `
              <button class="btn btn-secondary" style="width: 100%; color: var(--success);" onclick="triggerReceiptPrint('${activeBill.id}')">
                <i class="ri-printer-line"></i> Download Verified Receipt
              </button>
            `}
          </div>
        </div>
      </div>
    </div>
    
    <!-- PAYMENT HISTORY -->
    <div class="table-wrapper">
      <div style="padding: 20px 24px; border-bottom: 1px solid var(--border-color);">
        <h3 class="chart-title">Lease Payment History</h3>
      </div>
      <table class="data-table">
        <thead>
          <tr>
            <th>Receipt ID</th>
            <th>Billing Month</th>
            <th>Total Amount</th>
            <th>Mode</th>
            <th>Paid Date</th>
            <th>Verification Status</th>
            <th>Receipt</th>
          </tr>
        </thead>
        <tbody>
          ${myPayments.length > 0 ? myPayments.map(pay => `
            <tr>
              <td>#${pay.id}</td>
              <td>${pay.billingMonth}</td>
              <td><strong>${formatter.format(pay.totalDue)}</strong></td>
              <td style="text-transform: uppercase;">${pay.paymentMode || '-'}</td>
              <td>${pay.paidAt ? new Date(pay.paidAt).toLocaleDateString('en-IN') : '-'}</td>
              <td><span class="status-pill ${pay.paymentStatus}">${pay.paymentStatus}</span></td>
              <td>
                ${pay.paymentStatus === 'paid' ? `
                  <button class="action-btn" title="Download Receipt" onclick="triggerReceiptPrint('${pay.id}')">
                    <i class="ri-download-2-line"></i>
                  </button>
                ` : '-'}
              </td>
            </tr>
          `).join('') : '<tr><td colspan="7" style="text-align: center;">No history logs found.</td></tr>'}
        </tbody>
      </table>
    </div>
  `;
}

// 2. DRAW CHARTS VIA CHART.JS
function drawDashboardCharts(occupied, vacant, collected, pending, overdue) {
  const revCanvas = document.getElementById('revenueChartCanvas');
  const occCanvas = document.getElementById('occupancyChartCanvas');
  
  if (!revCanvas || !occCanvas) return;
  
  // Clean old charts if exist
  if (revenueChart) revenueChart.destroy();
  if (occupancyChart) occupancyChart.destroy();
  
  // Dynamic color palette HSL values
  const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
  const gridColor = isDark ? '#1f2937' : '#e2e8f0';
  const labelColor = isDark ? '#94a3b8' : '#64748b';
  
  // Revenue Bar Chart
  revenueChart = new Chart(revCanvas.getContext('2d'), {
    type: 'bar',
    data: {
      labels: ['Collected', 'Pending', 'Overdue'],
      datasets: [{
        label: 'Revenue Amount (₹)',
        data: [collected, pending, overdue],
        backgroundColor: ['#10b981', '#f59e0b', '#ef4444'],
        borderRadius: 8,
        borderWidth: 0,
        barThickness: 36
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false }
      },
      scales: {
        x: { grid: { display: false }, ticks: { color: labelColor } },
        y: { grid: { color: gridColor }, ticks: { color: labelColor } }
      }
    }
  });
  
  // Occupancy Doughnut
  occupancyChart = new Chart(occCanvas.getContext('2d'), {
    type: 'doughnut',
    data: {
      labels: ['Occupied', 'Vacant'],
      datasets: [{
        data: [occupied, vacant],
        backgroundColor: ['#4f46e5', '#94a3b8'],
        borderWidth: 0
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { position: 'bottom', labels: { color: labelColor } }
      },
      cutout: '65%'
    }
  });
}

// 3. RENDER MULTI-LOCATIONS
function renderLocations() {
  const user = getCurrentUser();
  const grid = document.getElementById('locations-container');
  if (!grid) return;
  
  grid.innerHTML = '';
  const formatter = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
  
  let visibleLocations = locations;
  if (user.role === 'property_admin') {
    visibleLocations = locations.filter(l => l.id === user.assignedLocationId);
  }
  
  visibleLocations.forEach(loc => {
    const card = document.createElement('div');
    card.className = 'location-card';
    card.innerHTML = `
      <div class="location-header">
        <div>
          <h3 class="location-title">${loc.name}</h3>
          <div class="location-address"><i class="ri-map-pin-line"></i> ${loc.address}</div>
        </div>
        ${user.role === 'super_admin' ? `
          <div class="actions-cell">
            <button class="action-btn edit" onclick="openLocationModal('${loc.id}')"><i class="ri-pencil-line"></i></button>
            <button class="action-btn delete" onclick="deleteLocationCard('${loc.id}')"><i class="ri-delete-bin-line"></i></button>
          </div>
        ` : ''}
      </div>
      
      <div class="location-stats-list">
        <div class="loc-stat">
          <span class="loc-stat-val">${loc.totalHouses}</span>
          <span class="loc-stat-lbl">Total Houses</span>
        </div>
        <div class="loc-stat" style="color: var(--primary);">
          <span class="loc-stat-val">${loc.occupiedHouses}</span>
          <span class="loc-stat-lbl">Occupied</span>
        </div>
        <div class="loc-stat" style="color: var(--text-secondary);">
          <span class="loc-stat-val">${loc.vacantHouses}</span>
          <span class="loc-stat-lbl">Vacant</span>
        </div>
        <div class="loc-stat" style="color: var(--success);">
          <span class="loc-stat-val">${loc.totalHouses > 0 ? Math.round((loc.occupiedHouses / loc.totalHouses) * 100) : 0}%</span>
          <span class="loc-stat-lbl">Occupancy</span>
        </div>
      </div>
      
      <div class="location-revenue">
        <span style="font-size: 13px; color: var(--text-secondary);">Monthly Expected Revenue</span>
        <strong style="font-size: 16px; color: var(--text-primary);">${formatter.format(loc.monthlyRevenue)}</strong>
      </div>
    `;
    grid.appendChild(card);
  });
}

// 4. RENDER PROPERTIES TABLE (WITH SEARCH / FILTERS)
function renderPropertiesTable() {
  const user = getCurrentUser();
  const tbody = document.getElementById('properties-table-body');
  if (!tbody) return;
  
  tbody.innerHTML = '';
  
  // Populate Location Dropdown filter if not already done
  populateLocationFilter('property-filter-location');
  
  const searchVal = activeFilters.properties.search.toLowerCase();
  const statusVal = activeFilters.properties.status;
  const locationVal = activeFilters.properties.location;
  
  let list = properties;
  
  // Role Access Limit
  if (user.role === 'property_admin') {
    list = list.filter(p => p.locationId === user.assignedLocationId);
  }
  
  // Apply Search (Filter by name or house number)
  if (searchVal) {
    list = list.filter(p => 
      p.houseNumber.toLowerCase().includes(searchVal) || 
      p.name.toLowerCase().includes(searchVal)
    );
  }
  
  // Apply Status filter
  if (statusVal !== 'all') {
    list = list.filter(p => p.status === statusVal);
  }
  
  // Apply Location filter
  if (locationVal !== 'all') {
    list = list.filter(p => p.locationId === locationVal);
  }
  
  const formatter = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
  
  if (list.length > 0) {
    list.forEach(prop => {
      const loc = locations.find(l => l.id === prop.locationId);
      const tenant = tenants.find(t => t.id === prop.tenantId);
      
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td><strong>#${prop.id}</strong></td>
        <td>House ${prop.houseNumber}</td>
        <td>${prop.name}</td>
        <td>${loc ? loc.name : 'Unknown Location'}</td>
        <td>Floor ${prop.floorNumber}</td>
        <td><strong>${formatter.format(prop.monthlyRent)}</strong></td>
        <td><span class="status-pill ${prop.status}">${prop.status}</span></td>
        <td>${tenant ? `<strong>${tenant.fullName}</strong>` : '<span style="color: var(--text-tertiary);">Vacant</span>'}</td>
        <td>
          <div class="actions-cell">
            <button class="action-btn edit" title="Edit Property" onclick="openPropertyModal('${prop.id}')">
              <i class="ri-pencil-line"></i>
            </button>
            ${user.role === 'super_admin' ? `
              <button class="action-btn delete" title="Delete Property" onclick="deletePropertyCard('${prop.id}')">
                <i class="ri-delete-bin-line"></i>
              </button>
            ` : ''}
          </div>
        </td>
      `;
      tbody.appendChild(tr);
    });
  } else {
    tbody.innerHTML = '<tr><td colspan="9" style="text-align: center;">No matching properties found.</td></tr>';
  }
}

// 5. RENDER TENANTS TABLE
function renderTenantsTable() {
  const user = getCurrentUser();
  const tbody = document.getElementById('tenants-table-body');
  if (!tbody) return;
  
  tbody.innerHTML = '';
  
  populateLocationFilter('tenant-filter-location');
  
  const searchVal = activeFilters.tenants.search.toLowerCase();
  const statusVal = activeFilters.tenants.status;
  const locationVal = activeFilters.tenants.location;
  
  let list = tenants;
  
  if (user.role === 'property_admin') {
    const validPropIds = properties.filter(p => p.locationId === user.assignedLocationId).map(p => p.id);
    list = list.filter(t => validPropIds.includes(t.propertyId));
  }
  
  // Apply search (Name, phone, or ID)
  if (searchVal) {
    list = list.filter(t => 
      t.fullName.toLowerCase().includes(searchVal) ||
      t.mobile.includes(searchVal) ||
      t.email.toLowerCase().includes(searchVal)
    );
  }
  
  // Apply Status
  if (statusVal !== 'all') {
    list = list.filter(t => t.status === statusVal);
  }
  
  // Apply Location
  if (locationVal !== 'all') {
    const propsInLoc = properties.filter(p => p.locationId === locationVal).map(p => p.id);
    list = list.filter(t => propsInLoc.includes(t.propertyId));
  }
  
  if (list.length > 0) {
    list.forEach(tenant => {
      const prop = properties.find(p => p.id === tenant.propertyId);
      
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td><strong>#${tenant.id}</strong></td>
        <td><strong>${tenant.fullName}</strong><br><span style="font-size: 11px; color: var(--text-tertiary);">${tenant.email}</span></td>
        <td>${tenant.mobile}</td>
        <td>${prop ? `House ${prop.houseNumber} (${prop.name})` : '<span style="color: var(--text-tertiary);">Unassigned</span>'}</td>
        <td>Day ${tenant.rentDueDate}</td>
        <td>${tenant.joiningDate}</td>
        <td><span class="status-pill ${tenant.status === 'active' ? 'paid' : 'vacant'}">${tenant.status}</span></td>
        <td>
          <div class="actions-cell">
            <button class="action-btn edit" title="Edit Tenant" onclick="openTenantModal('${tenant.id}')">
              <i class="ri-pencil-line"></i>
            </button>
            <button class="action-btn edit" style="color: var(--primary);" title="Transfer Property" onclick="openTransferModal('${tenant.id}')">
              <i class="ri-swap-box-line"></i>
            </button>
            ${user.role === 'super_admin' ? `
              <button class="action-btn delete" title="Remove Tenant" onclick="deleteTenantRecord('${tenant.id}')">
                <i class="ri-delete-bin-line"></i>
              </button>
            ` : ''}
          </div>
        </td>
      `;
      tbody.appendChild(tr);
    });
  } else {
    tbody.innerHTML = '<tr><td colspan="8" style="text-align: center;">No matching tenants found.</td></tr>';
  }
}

// 6. RENDER RENT/PAYMENTS TABLE
function renderPaymentsTable() {
  const user = getCurrentUser();
  const tbody = document.getElementById('payments-table-body');
  if (!tbody) return;
  
  tbody.innerHTML = '';
  
  populateLocationFilter('payment-filter-location');
  
  const searchVal = activeFilters.payments.search.toLowerCase();
  const statusVal = activeFilters.payments.status;
  const locationVal = activeFilters.payments.location;
  
 let list = payments;

// Tenant can only see their own payments
if (user.role === 'tenant') {
  const tenantRecord = tenants.find(
    t => t.email.toLowerCase() === user.email.toLowerCase()
  );

  if (tenantRecord) {
    list = list.filter(
      p => p.tenantId === tenantRecord.id
    );
  } else {
    list = [];
  }
}

// Property Admin can only see payments in their location
else if (user.role === 'property_admin') {
  const validPropIds = properties
    .filter(p => p.locationId === user.assignedLocationId)
    .map(p => p.id);

  list = list.filter(
    p => validPropIds.includes(p.propertyId)
  );
}

// Super Admin sees everything
  
  // Search filter
  if (searchVal) {
    const tenantIds = tenants.filter(t => t.fullName.toLowerCase().includes(searchVal)).map(t => t.id);
    list = list.filter(p => tenantIds.includes(p.tenantId));
  }
  
  // Status filter
  if (statusVal !== 'all') {
    list = list.filter(p => p.paymentStatus === statusVal);
  }
  
  // Location filter
  if (locationVal !== 'all') {
    const propIds = properties.filter(p => p.locationId === locationVal).map(p => p.id);
    list = list.filter(p => propIds.includes(p.propertyId));
  }
  
  const formatter = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
  
  if (list.length > 0) {
    list.forEach(pay => {
      const tenant = tenants.find(t => t.id === pay.tenantId);
      const prop = properties.find(p => p.id === pay.propertyId);
      if (!tenant || !prop) return;
      
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td><strong>#${pay.id}</strong></td>
        <td><strong>${tenant.fullName}</strong></td>
        <td>House ${prop.houseNumber} (${prop.name})</td>
        <td>${pay.billingMonth}</td>
        <td><strong>${formatter.format(pay.totalDue)}</strong></td>
        <td>${pay.paidAt ? new Date(pay.paidAt).toLocaleDateString('en-IN') : '-'}</td>
        <td style="text-transform: uppercase; font-size: 12px;"><strong>${pay.paymentMode || '-'}</strong></td>
        <td><span class="status-pill ${pay.paymentStatus}">${pay.paymentStatus}</span></td>
        <td>
          <div class="actions-cell">
            <button class="action-btn edit" title="Edit Bill Details" onclick="openPaymentModal('${pay.id}')">
              <i class="ri-pencil-line"></i>
            </button>
            ${pay.screenshotUrl ? `
              <a href="${pay.screenshotUrl}" target="_blank" class="action-btn" title="View Screenshot" style="color: var(--primary);">
                <i class="ri-image-line"></i>
              </a>
            ` : ''}
            ${pay.paymentStatus === 'paid' ? `
              <button class="action-btn" title="Print Receipt" onclick="triggerReceiptPrint('${pay.id}')">
                <i class="ri-printer-line"></i>
              </button>
            ` : `
              <button class="action-btn verify" style="color: var(--success);" title="Verify Payment" onclick="openVerifyModal('${pay.id}')">
                <i class="ri-shield-check-line"></i>
              </button>
            `}
          </div>
        </td>
      `;
      tbody.appendChild(tr);
    });
  } else {
    tbody.innerHTML = '<tr><td colspan="9" style="text-align: center;">No matching invoices found.</td></tr>';
  }
}

// 7. RENDER REPORTS SECTION
function renderReports() {
  const tbody = document.getElementById('reports-table-body');
  if (!tbody) return;
  tbody.innerHTML = '';
  
  const formatter = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
  
  // Aggregate revenue report dynamically by Location
  locations.forEach(loc => {
    const locProps = properties.filter(p => p.locationId === loc.id);
    const occupiedCount = locProps.filter(p => p.status === 'occupied').length;
    const vacantCount = locProps.filter(p => p.status === 'vacant').length;
    const maintenanceCount = locProps.filter(p => p.status === 'maintenance').length;
    
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><strong>${loc.name}</strong></td>
      <td>${loc.address}</td>
      <td>${locProps.length}</td>
      <td>${occupiedCount}</td>
      <td>${vacantCount}</td>
      <td>${maintenanceCount}</td>
      <td><strong>${formatter.format(loc.monthlyRevenue)}</strong></td>
      <td>${locProps.length > 0 ? Math.round((occupiedCount / locProps.length) * 100) : 0}%</td>
    `;
    tbody.appendChild(tr);
  });
}

// 8. RENDER SETTINGS SECTION
function renderSettings() {
  const user = getCurrentUser();
  const dbConfigPanel = document.getElementById('settings-firebase-panel');
  if (!dbConfigPanel) return;
  
  // Only Super Admins see the dynamic Firebase Credentials override panel
  if (user.role === 'super_admin') {
    dbConfigPanel.style.display = 'block';
    
    // Fill values if currently saved in local storage
    const saved = localStorage.getItem('rentflow_firebase_config');
    if (saved) {
      const cfg = JSON.parse(saved);
      document.getElementById('set-fb-key').value = cfg.apiKey || '';
      document.getElementById('set-fb-proj').value = cfg.projectId || '';
      document.getElementById('set-fb-auth').value = cfg.authDomain || '';
      document.getElementById('set-fb-bucket').value = cfg.storageBucket || '';
      document.getElementById('set-fb-sender').value = cfg.messagingSenderId || '';
      document.getElementById('set-fb-appid').value = cfg.appId || '';
    }
  } else {
    dbConfigPanel.style.display = 'none';
  }
}

// Draw Notifications Bell list
function renderNotificationsDrawer() {
  const unread = notifications.filter(n => {
    const user = getCurrentUser();
    return user && !n.readBy.includes(user.uid);
  });
  
  const badge = document.getElementById('notif-badge');
  if (badge) {
    if (unread.length > 0) {
      badge.textContent = unread.length;
      badge.style.display = 'block';
    } else {
      badge.style.display = 'none';
    }
  }
  
  const listEl = document.getElementById('notif-list-container');
  if (!listEl) return;
  
  if (notifications.length > 0) {
    listEl.innerHTML = notifications.map(n => {
      const isUnread = getCurrentUser() && !n.readBy.includes(getCurrentUser().uid);
      const timeStr = new Date(n.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      return `
        <div class="notification-item ${isUnread ? 'unread' : ''}" onclick="markNotifAsRead('${n.id}')">
          <div class="notification-item-title">${n.title}</div>
          <div class="notification-item-msg">${n.message}</div>
          <div class="notification-item-time">${timeStr}</div>
        </div>
      `;
    }).join('');
  } else {
    listEl.innerHTML = '<div style="text-align: center; color: var(--text-tertiary); padding: 40px 0;">No notifications.</div>';
  }
}

// --- CONTROLLER EVENT HANDLERS ---
function setupEventListeners() {
  // Theme Switch
  const themeBtn = document.querySelector('.theme-switch');
  if (themeBtn) {
    themeBtn.addEventListener('click', () => {
      const cur = document.documentElement.getAttribute('data-theme');
      const target = cur === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', target);
      localStorage.setItem('rentflow_theme', target);
      updateThemeIcon(target);
    });
  }
  
  // Notification Drawer Toggle
  const bell = document.querySelector('.icon-btn i.ri-notification-3-line')?.parentElement;
  const drawer = document.getElementById('notif-drawer');
  const closeDrawer = document.getElementById('close-notif-drawer');
  
  if (bell && drawer) {
    bell.addEventListener('click', () => drawer.classList.add('active'));
  }
  if (closeDrawer && drawer) {
    closeDrawer.addEventListener('click', () => drawer.classList.remove('active'));
  }
  
  // Profile Dropdown Menu Toggle
  const avatar = document.getElementById('user-profile-avatar')?.parentElement;
  const dropdown = document.getElementById('profile-dropdown');
  if (avatar && dropdown) {
    avatar.addEventListener('click', (e) => {
      e.stopPropagation();
      dropdown.classList.toggle('active');
    });
    document.addEventListener('click', () => dropdown.classList.remove('active'));
  }
  
  // Sidebar responsive toggle button for mobiles
  const menuBtn = document.querySelector('.menu-toggle');
  const sidebar = document.querySelector('.sidebar');
  if (menuBtn && sidebar) {
    menuBtn.addEventListener('click', () => {
      sidebar.classList.toggle('active');
    });
    // Close when navigating on mobile
    sidebar.addEventListener('click', (e) => {
      if (e.target.closest('.sidebar-link')) {
        sidebar.classList.remove('active');
      }
    });
  }
  
  // Routing Listener
  window.addEventListener('hashchange', handleRouting);
  
  // --- PROPERTIES SEARCH & FILTERS CONTROLS ---
  const propSearch = document.getElementById('property-search');
  const propStatus = document.getElementById('property-filter-status');
  const propLoc = document.getElementById('property-filter-location');
  
  if (propSearch) {
    propSearch.addEventListener('input', (e) => {
      activeFilters.properties.search = e.target.value;
      renderPropertiesTable();
    });
  }
  if (propStatus) {
    propStatus.addEventListener('change', (e) => {
      activeFilters.properties.status = e.target.value;
      renderPropertiesTable();
    });
  }
  if (propLoc) {
    propLoc.addEventListener('change', (e) => {
      activeFilters.properties.location = e.target.value;
      renderPropertiesTable();
    });
  }
  
  // --- TENANTS SEARCH & FILTERS ---
  const tenantSearch = document.getElementById('tenant-search');
  const tenantStatus = document.getElementById('tenant-filter-status');
  const tenantLoc = document.getElementById('tenant-filter-location');
  
  if (tenantSearch) {
    tenantSearch.addEventListener('input', (e) => {
      activeFilters.tenants.search = e.target.value;
      renderTenantsTable();
    });
  }
  if (tenantStatus) {
    tenantStatus.addEventListener('change', (e) => {
      activeFilters.tenants.status = e.target.value;
      renderTenantsTable();
    });
  }
  if (tenantLoc) {
    tenantLoc.addEventListener('change', (e) => {
      activeFilters.tenants.location = e.target.value;
      renderTenantsTable();
    });
  }
  
  // --- PAYMENTS SEARCH & FILTERS ---
  const paySearch = document.getElementById('payment-search');
  const payStatus = document.getElementById('payment-filter-status');
  const payLoc = document.getElementById('payment-filter-location');
  
  if (paySearch) {
    paySearch.addEventListener('input', (e) => {
      activeFilters.payments.search = e.target.value;
      renderPaymentsTable();
    });
  }
  if (payStatus) {
    payStatus.addEventListener('change', (e) => {
      activeFilters.payments.status = e.target.value;
      renderPaymentsTable();
    });
  }
  if (payLoc) {
    payLoc.addEventListener('change', (e) => {
      activeFilters.payments.location = e.target.value;
      renderPaymentsTable();
    });
  }
}

// Dynamic location filter populator
function populateLocationFilter(elementId) {
  const el = document.getElementById(elementId);
  if (!el) return;
  
  // Save selected value to restore it after redrawing options
  const selectedValue = el.value;
  
  el.innerHTML = '<option value="all">All Locations</option>';
  locations.forEach(loc => {
    const opt = document.createElement('option');
    opt.value = loc.id;
    opt.textContent = loc.name;
    el.appendChild(opt);
  });
  
  // Restore value if still valid
  if (selectedValue && locations.some(l => l.id === selectedValue)) {
    el.value = selectedValue;
  }
}

// Global modal dismiss triggers
window.closeModal = (modalId) => {
  const el = document.getElementById(modalId);
  if (el) el.classList.remove('active');
};

// Global Logout click trigger
window.triggerLogout = async () => {
  showLoader(true);
  try {
    await signOutUser();
  } catch (e) {
    alert("Logout failed: " + e.message);
  } finally {
    showLoader(false);
  }
};

// Loader control
function showLoader(visible) {
  const el = document.getElementById('loading-overlay');
  if (el) el.style.display = visible ? 'flex' : 'none';
}

// Mark notifications as read
window.markNotifAsRead = async (notifId) => {
  const user = getCurrentUser();
  if (!user) return;
  
  const notif = notifications.find(n => n.id === notifId);
  if (notif && !notif.readBy.includes(user.uid)) {
    const updatedReads = [...notif.readBy, user.uid];
    await updateDocument('notifications', notifId, { readBy: updatedReads });
  }
};

// Clear All Notifications
window.clearAllNotifications = async () => {
  showLoader(true);
  try {
    for (const notif of notifications) {
      await deleteDocument('notifications', notif.id);
    }
  } catch (e) {
    console.error(e);
  } finally {
    showLoader(false);
  }
};

// --- REMINDER COMMAND TRIGGERS ---
window.triggerEmailReminder = async (tenantId, amount, month) => {
  const tenant = tenants.find(t => t.id === tenantId);
  if (!tenant) return;
  showLoader(true);
  try {
    await sendEmailReminder(tenant, amount, month);
    alert(`Email reminder processed for ${tenant.fullName}! Check logs for verification status.`);
  } catch (e) {
    alert("Failed to send: " + e.message);
  } finally {
    showLoader(false);
  }
};

window.triggerWhatsAppReminder = async (tenantId, amount, month) => {
  const tenant = tenants.find(t => t.id === tenantId);
  if (!tenant) return;
  try {
    await sendWhatsAppReminder(tenant, amount, month);
  } catch (e) {
    alert("Failed to trigger WhatsApp: " + e.message);
  }
};

// --- RECEIPT UTILITY BRIDGE ---
window.triggerReceiptPrint = (paymentId) => {
  const pay = payments.find(p => p.id === paymentId);
  if (!pay) return;
  const tenant = tenants.find(t => t.id === pay.tenantId);
  const prop = properties.find(p => p.id === pay.propertyId);
  const loc = locations.find(l => l.id === (prop ? prop.locationId : ''));
  
  if (pay && tenant && prop) {
    printReceipt(pay, tenant, prop, loc);
  } else {
    alert("Incomplete receipt dataset found");
  }
};

// --- EXPORT COMMAND TRIGGER ---
window.exportReportsCSV = () => {
  const headers = ['name', 'address', 'totalHouses', 'occupiedHouses', 'vacantHouses', 'monthlyRevenue'];
  exportToCSV(locations, headers, `rentflow_revenue_report_${new Date().toISOString().split('T')[0]}.csv`);
};

// --- CRUD MODALS HANDLERS ---

// A. LOCATION MODAL CONTROLS
window.openLocationModal = (id = null) => {
  const modal = document.getElementById('location-modal');
  const title = document.getElementById('location-modal-title');
  const form = document.getElementById('location-form');
  
  if (!modal || !form) return;
  
  form.reset();
  
  if (id) {
    title.textContent = "Edit Location Building";
    const loc = locations.find(l => l.id === id);
    if (loc) {
      document.getElementById('location-id').value = loc.id;
      document.getElementById('location-name').value = loc.name;
      document.getElementById('location-address').value = loc.address;
    }
  } else {
    title.textContent = "Add New Location Building";
    document.getElementById('location-id').value = "";
  }
  
  modal.classList.add('active');
};

document.getElementById('location-form')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = document.getElementById('location-id').value;
  const data = {
    name: document.getElementById('location-name').value,
    address: document.getElementById('location-address').value
  };
  
  showLoader(true);
  try {
    if (id) {
      await updateDocument('locations', id, data);
    } else {
      // Default initial states
      data.totalHouses = 0;
      data.occupiedHouses = 0;
      data.vacantHouses = 0;
      data.monthlyRevenue = 0;
      
      const newLoc = await addDocument('locations', data);
      // Automatically post a notification
      await addDocument('notifications', {
        title: "New Location Added",
        message: `${data.name} has been added to locations.`,
        type: "new_property",
        readBy: []
      });
    }
    closeModal('location-modal');
  } catch (err) {
    alert("Location operation failed: " + err.message);
  } finally {
    showLoader(false);
  }
});

window.deleteLocationCard = async (id) => {
  if (confirm("Are you sure you want to remove this location? This action will not affect assigned properties.")) {
    showLoader(true);
    await deleteDocument('locations', id);
    showLoader(false);
  }
};

// B. PROPERTY MODAL CONTROLS
window.openPropertyModal = (id = null) => {
  const modal = document.getElementById('property-modal');
  const title = document.getElementById('property-modal-title');
  const form = document.getElementById('property-form');
  
  if (!modal || !form) return;
  
  form.reset();
  
  // Fill Locations select option
  const locSelect = document.getElementById('property-location');
  locSelect.innerHTML = '<option value="" disabled selected>Choose Location</option>';
  locations.forEach(loc => {
    const opt = document.createElement('option');
    opt.value = loc.id;
    opt.textContent = loc.name;
    locSelect.appendChild(opt);
  });
  
  if (id) {
    title.textContent = "Edit Property Space";
    const prop = properties.find(p => p.id === id);
    if (prop) {
      document.getElementById('property-id').value = prop.id;
      document.getElementById('property-name').value = prop.name;
      document.getElementById('property-house').value = prop.houseNumber;
      document.getElementById('property-floor').value = prop.floorNumber;
      document.getElementById('property-location').value = prop.locationId;
      document.getElementById('property-rent').value = prop.monthlyRent;
      document.getElementById('property-advance').value = prop.advanceAmount;
      document.getElementById('property-status').value = prop.status;
    }
  } else {
    title.textContent = "Add Property Space";
    document.getElementById('property-id').value = "";
  }
  
  modal.classList.add('active');
};

document.getElementById('property-form')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = document.getElementById('property-id').value;
  const data = {
    name: document.getElementById('property-name').value,
    houseNumber: document.getElementById('property-house').value,
    floorNumber: document.getElementById('property-floor').value,
    locationId: document.getElementById('property-location').value,
    monthlyRent: Number(document.getElementById('property-rent').value),
    advanceAmount: Number(document.getElementById('property-advance').value),
    status: document.getElementById('property-status').value
  };
  
  showLoader(true);
  try {
    if (id) {
      await updateDocument('properties', id, data);
    } else {
      data.tenantId = null;
      await addDocument('properties', data);
      await addDocument('notifications', {
        title: "New Property Space Added",
        message: `House ${data.houseNumber} in ${data.name} was added.`,
        type: "new_property",
        readBy: []
      });
    }
    closeModal('property-modal');
  } catch (err) {
    alert("Property operation failed: " + err.message);
  } finally {
    showLoader(false);
  }
});

window.deletePropertyCard = async (id) => {
  if (confirm("Are you sure you want to remove this property room?")) {
    showLoader(true);
    await deleteDocument('properties', id);
    showLoader(false);
  }
};

// C. TENANTS MODAL CONTROLS
window.openTenantModal = (id = null) => {
  const modal = document.getElementById('tenant-modal');
  const title = document.getElementById('tenant-modal-title');
  const form = document.getElementById('tenant-form');
  
  if (!modal || !form) return;
  form.reset();
  
  // Fill Vacant Properties select options
  const propSelect = document.getElementById('tenant-property');
  propSelect.innerHTML = '<option value="" disabled selected>Assign House Unit</option>';
  
  properties.forEach(p => {
    // Show active assigned properties if editing this tenant
    const isAssignedToThisTenant = id && p.tenantId === id;
    if (p.status === 'vacant' || isAssignedToThisTenant) {
      const opt = document.createElement('option');
      opt.value = p.id;
      opt.textContent = `House ${p.houseNumber} - ${p.name}`;
      propSelect.appendChild(opt);
    }
  });
  
  if (id) {
    title.textContent = "Edit Tenant Details";
    const t = tenants.find(item => item.id === id);
    if (t) {
      document.getElementById('tenant-id').value = t.id;
      document.getElementById('tenant-name').value = t.fullName;
      document.getElementById('tenant-mobile').value = t.mobile;
      document.getElementById('tenant-whatsapp').value = t.whatsapp;
      document.getElementById('tenant-email').value = t.email;
      document.getElementById('tenant-aadhaar').value = t.aadhaar;
      document.getElementById('tenant-occupation').value = t.occupation;
      document.getElementById('tenant-emergency').value = t.emergencyContact;
      document.getElementById('tenant-joining').value = t.joiningDate;
      document.getElementById('tenant-due').value = t.rentDueDate;
      document.getElementById('tenant-rent').value = t.monthlyRent;
      document.getElementById('tenant-deposit').value = t.depositAmount;
      document.getElementById('tenant-property').value = t.propertyId;
      document.getElementById('tenant-status').value = t.status;
    }
  } else {
    title.textContent = "Check In Tenant";
    document.getElementById('tenant-id').value = "";
    document.getElementById('tenant-joining').value = new Date().toISOString().split('T')[0];
  }
  
  modal.classList.add('active');
};

document.getElementById('tenant-form')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = document.getElementById('tenant-id').value;
  const propId = document.getElementById('tenant-property').value;
  
  const data = {
    fullName: document.getElementById('tenant-name').value,
    mobile: document.getElementById('tenant-mobile').value,
    whatsapp: document.getElementById('tenant-whatsapp').value,
    email: document.getElementById('tenant-email').value,
    aadhaar: document.getElementById('tenant-aadhaar').value,
    occupation: document.getElementById('tenant-occupation').value,
    emergencyContact: document.getElementById('tenant-emergency').value,
    joiningDate: document.getElementById('tenant-joining').value,
    rentDueDate: Number(document.getElementById('tenant-due').value),
    monthlyRent: Number(document.getElementById('tenant-rent').value),
    depositAmount: Number(document.getElementById('tenant-deposit').value),
    propertyId: propId,
    status: document.getElementById('tenant-status').value
  };
  
  showLoader(true);
  try {
    if (id) {
      // Find previous property to see if assignment changed
      const oldTenant = tenants.find(t => t.id === id);
      const oldPropId = oldTenant ? oldTenant.propertyId : '';
      
      await updateDocument('tenants', id, data);
      
      // Update property assignments
      if (oldPropId !== propId) {
        if (oldPropId) await updateDocument('properties', oldPropId, { status: 'vacant', tenantId: null });
        if (propId) await updateDocument('properties', propId, { status: 'occupied', tenantId: id });
      }
    } else {
      const newTenant = await addDocument('tenants', data);
      
      // Assign property
      if (propId) {
        await updateDocument('properties', propId, { status: 'occupied', tenantId: newTenant.id });
      }
      
      // Post notification
      await addDocument('notifications', {
        title: "New Lease Checked In",
        message: `${data.fullName} is assigned to property unit.`,
        type: "new_tenant",
        readBy: []
      });
      
      // Create a pending bill for active billing month
      await addDocument('payments', {
        tenantId: newTenant.id,
        propertyId: propId,
        billingMonth: "2026-06",
        baseRent: data.monthlyRent,
        extraCharges: 0,
        maintenanceCharges: 1000, // standard default
        discounts: 0,
        totalDue: data.monthlyRent + 1000,
        amountPaid: 0,
        paymentStatus: "pending",
        paymentMode: null,
        screenshotUrl: null,
        paidAt: null
      });
    }
    closeModal('tenant-modal');
  } catch (err) {
    alert("Tenant check-in failed: " + err.message);
  } finally {
    showLoader(false);
  }
});

window.deleteTenantRecord = async (id) => {
  if (confirm("Are you sure you want to remove this tenant profile? Assigned property will become vacant.")) {
    const t = tenants.find(item => item.id === id);
    showLoader(true);
    
    // Vacate property
    if (t && t.propertyId) {
      await updateDocument('properties', t.propertyId, { status: 'vacant', tenantId: null });
    }
    
    await deleteDocument('tenants', id);
    showLoader(false);
  }
};

// D. TRANSFER TENANT MODAL CONTROLS
window.openTransferModal = (id) => {
  const modal = document.getElementById('transfer-modal');
  const tenant = tenants.find(t => t.id === id);
  if (!modal || !tenant) return;
  
  document.getElementById('transfer-tenant-id').value = tenant.id;
  document.getElementById('transfer-tenant-name').value = tenant.fullName;
  
  // Fill selector with other vacant properties
  const sel = document.getElementById('transfer-new-property');
  sel.innerHTML = '<option value="" disabled selected>Select Target Unit</option>';
  
  properties.forEach(p => {
    if (p.status === 'vacant' && p.id !== tenant.propertyId) {
      const opt = document.createElement('option');
      opt.value = p.id;
      opt.textContent = `House ${p.houseNumber} - ${p.name}`;
      sel.appendChild(opt);
    }
  });
  
  modal.classList.add('active');
};

document.getElementById('transfer-form')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = document.getElementById('transfer-tenant-id').value;
  const propId = document.getElementById('transfer-new-property').value;
  
  if (!propId) {
    alert("Please select a valid target house unit");
    return;
  }
  
  showLoader(true);
  try {
    await transferTenant(id, propId);
    closeModal('transfer-modal');
  } catch (err) {
    alert("Transfer failed: " + err.message);
  } finally {
    showLoader(false);
  }
});

// E. PAYMENT BILLING MODAL CONTROLS (ADMIN SIDE)
window.openPaymentModal = (id = null) => {
  const modal = document.getElementById('payment-modal');
  const title = document.getElementById('payment-modal-title');
  const form = document.getElementById('payment-form');
  
  if (!modal || !form) return;
  form.reset();
  
  // Fill Tenants list selector options
  const tenantSel = document.getElementById('payment-tenant');
  tenantSel.innerHTML = '<option value="" disabled selected>Select Tenant Profile</option>';
  tenants.forEach(t => {
    const opt = document.createElement('option');
    opt.value = t.id;
    opt.textContent = t.fullName;
    tenantSel.appendChild(opt);
  });
  
  if (id) {
    title.textContent = "Modify Bill Details";
    const pay = payments.find(p => p.id === id);
    if (pay) {
      document.getElementById('payment-id').value = pay.id;
      document.getElementById('payment-tenant').value = pay.tenantId;
      document.getElementById('payment-tenant').disabled = true; // cannot switch tenant on existing bill
      document.getElementById('payment-month').value = pay.billingMonth;
      document.getElementById('payment-base').value = pay.baseRent;
      document.getElementById('payment-maintenance').value = pay.maintenanceCharges;
      document.getElementById('payment-extra').value = pay.extraCharges;
      document.getElementById('payment-discount').value = pay.discounts;
      document.getElementById('payment-paid-val').value = pay.amountPaid;
      document.getElementById('payment-mode').value = pay.paymentMode || '';
      document.getElementById('payment-status-val').value = pay.paymentStatus;
    }
  } else {
    title.textContent = "Create Monthly Invoice";
    document.getElementById('payment-id').value = "";
    document.getElementById('payment-tenant').disabled = false;
    document.getElementById('payment-month').value = "2026-06";
  }
  
  modal.classList.add('active');
};

document.getElementById('payment-form')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = document.getElementById('payment-id').value;
  const tenantId = document.getElementById('payment-tenant').value;
  const tenant = tenants.find(t => t.id === tenantId);
  
  const base = Number(document.getElementById('payment-base').value);
  const maint = Number(document.getElementById('payment-maintenance').value);
  const extra = Number(document.getElementById('payment-extra').value);
  const disc = Number(document.getElementById('payment-discount').value);
  const amountPaid = Number(document.getElementById('payment-paid-val').value);
  
  const total = base + maint + extra - disc;
  
  const data = {
    tenantId: tenantId,
    propertyId: tenant ? tenant.propertyId : '',
    billingMonth: document.getElementById('payment-month').value,
    baseRent: base,
    maintenanceCharges: maint,
    extraCharges: extra,
    discounts: disc,
    totalDue: total,
    amountPaid: amountPaid,
    paymentMode: document.getElementById('payment-mode').value || null,
    paymentStatus: document.getElementById('payment-status-val').value
  };
  
  // Set date paid if marked paid
  if (data.paymentStatus === 'paid') {
    data.paidAt = new Date().toISOString();
  }
  
  showLoader(true);
  try {
    if (id) {
      await updateDocument('payments', id, data);
    } else {
      await addDocument('payments', data);
    }
    closeModal('payment-modal');
  } catch (err) {
    alert("Billing operation failed: " + err.message);
  } finally {
    showLoader(false);
  }
});

// F. VERIFY PAYMENT MODAL CONTROLS
window.openVerifyModal = (paymentId) => {
  const modal = document.getElementById('verify-modal');
  const pay = payments.find(p => p.id === paymentId);
  if (!modal || !pay) return;
  
  const tenant = tenants.find(t => t.id === pay.tenantId);
  
  document.getElementById('verify-payment-id').value = pay.id;
  document.getElementById('verify-tenant-name').textContent = tenant ? tenant.fullName : 'Unknown';
  document.getElementById('verify-amount').textContent = `₹${pay.totalDue}`;
  
  const img = document.getElementById('verify-screenshot');
  if (pay.screenshotUrl) {
    img.src = pay.screenshotUrl;
    img.style.display = 'block';
  } else {
    img.style.display = 'none';
  }
  
  modal.classList.add('active');
};

document.getElementById('verify-form')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = document.getElementById('verify-payment-id').value;
  const action = document.getElementById('verify-action').value;
  
  const pay = payments.find(p => p.id === id);
  if (!pay) return;
  
  showLoader(true);
  try {
    if (action === 'approve') {
      await updateDocument('payments', id, {
        paymentStatus: 'paid',
        amountPaid: pay.totalDue,
        verifiedBy: getCurrentUser() ? getCurrentUser().uid : 'admin',
        verifiedAt: new Date().toISOString()
      });
      
      // Log Notification
      await addDocument('notifications', {
        title: "Rent Payment Approved",
        message: `Payment receipt #${id} has been verified and marked as Paid.`,
        type: "rent_paid",
        readBy: []
      });
    } else {
      // Reject proof, send back to pending
      await updateDocument('payments', id, {
        paymentStatus: 'pending',
        screenshotUrl: null, // clear invalid screenshot
        paymentMode: null
      });
      alert("Payment proof rejected. Tenant will be requested to re-submit.");
    }
    closeModal('verify-modal');
  } catch (err) {
    alert("Verification failed: " + err.message);
  } finally {
    showLoader(false);
  }
});

// G. TENANT SUBMIT PAYMENT MODAL PORTAL
window.openTenantPaymentPortal = (paymentId) => {
  const modal = document.getElementById('tenant-pay-modal');
  const pay = payments.find(p => p.id === paymentId);
  if (!modal) return;
  
  document.getElementById('tenant-pay-id').value = paymentId;
  document.getElementById('tenant-pay-amount').textContent = pay ? `₹${pay.totalDue}` : 'N/A';
  
  modal.classList.add('active');
};

document.getElementById('tenant-pay-form')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = document.getElementById('tenant-pay-id').value;
  const mode = document.getElementById('tenant-pay-mode').value;
  
  // Simulated File/Screenshot upload
  // Because this is client side, we simulate uploading a screenshot by assigning a random Unsplash transaction receipt image
  const dummyScreenshots = [
    "https://images.unsplash.com/photo-1554415707-6e8cfc93fe23?q=80&w=300&auto=format&fit=crop",
    "https://images.unsplash.com/photo-1563013544-824ae1d704d3?q=80&w=300&auto=format&fit=crop"
  ];
  const randomUrl = dummyScreenshots[Math.floor(Math.random() * dummyScreenshots.length)];
  
  showLoader(true);
  try {
    await updateDocument('payments', id, {
      paymentMode: mode,
      screenshotUrl: randomUrl,
      paidAt: new Date().toISOString()
    });
    
    // Notify admin
    const user = getCurrentUser();
    await addDocument('notifications', {
      title: "Rent Payment Submitted",
      message: `${user ? user.name : 'Tenant'} submitted a payment proof for verification.`,
      type: "rent_paid",
      readBy: []
    });
    
    alert("Payment proof uploaded successfully! Awaiting verification approval.");
    closeModal('tenant-pay-modal');
  } catch (err) {
    alert("Submission failed: " + err.message);
  } finally {
    showLoader(false);
  }
});

// --- SETTINGS PORTAL CONTROLS ---

// Save Local Firebase credentials override
document.getElementById('settings-firebase-form')?.addEventListener('submit', (e) => {
  e.preventDefault();
  
  const key = document.getElementById('set-fb-key').value;
  const proj = document.getElementById('set-fb-proj').value;
  
  if (!key || !proj) {
    window.updateFirebaseConfig(null); // Clear
  } else {
    window.updateFirebaseConfig({
      apiKey: key,
      projectId: proj,
      authDomain: document.getElementById('set-fb-auth').value,
      storageBucket: document.getElementById('set-fb-bucket').value,
      messagingSenderId: document.getElementById('set-fb-sender').value,
      appId: document.getElementById('set-fb-appid').value
    });
  }
});

// Backup databases
const backupBtn = document.getElementById('settings-backup-btn');
if (backupBtn) {
  backupBtn.addEventListener('click', () => {
    exportDatabaseBackup();
  });
}

// Restore databases
const restoreBtn = document.getElementById('settings-restore-btn');
const restoreInput = document.getElementById('settings-restore-file');
if (restoreBtn && restoreInput) {
  restoreBtn.addEventListener('click', () => {
    restoreInput.click();
  });
  restoreInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = (evt) => {
      restoreDatabaseBackup(evt.target.result);
    };
    reader.readAsText(file);
  });
}
