# RentFlow - Rental Property Management System

RentFlow is a professional, modern, and responsive Rental Property Management Web Application built with a clean HTML5, CSS3, and Vanilla JavaScript frontend, featuring real-time synchronization with Google Firebase (Authentication, Firestore, and Storage).

---

## 🌟 Key Features

### 🔐 Authentication & Role-Based Access Control (RBAC)
- **Super Admin**: Complete control over locations, buildings, flats, rents, check-ins, and system parameters.
- **Property Admin**: Manage assigned buildings, record/verify payments, and check in tenants.
- **Tenant/User**: Personal workspace displaying flat details, rental invoice logs, download receipts, and payment submissions.
- **Security Features**: Remember me persistent logins, forgotten password recovery emails, and session state guards.

### 🏢 Multi-Location & Building Management
- Segment property assets into geographic locations (e.g. Location A, B, C).
- Real-time occupancy analytics, vacancies, expected monthly revenues, and active lease counting.

### 👥 Tenant & Property Management
- Clean tenant check-in flow with forms logging mobile, WhatsApp, email, Aadhaar Card, emergency details, joining date, and custom rent due dates.
- Room/Flat spaces CRUD (Floor level, house number, monthly rates, advance, status: *Occupied*, *Vacant*, *Maintenance*).
- Dynamic flat transfer wizard (automatically vacates old space and recalculates location capacity metrics).

### 💰 Rent Billing & Payment Verification
- Setup monthly rent cycles, apply custom maintenance/service charges, or write-off discounts.
- Mobile upload payment screenshots for tenant leaseholders.
- Admin dashboard panel to verify transactions, approve receipts, or flag/clear invalid proofs.

### 📊 Real-Time Analytics & Exports
- **Interactive Visualizations**: Collection rates, revenue streams, and room occupancy ratios powered by Chart.js.
- **Document Exporting**: Compile financial spreadsheets to CSV/Excel format.
- **Receipt Generator**: Auto-compiles elegant, printer-friendly PDF payment invoices.

### 📢 Automatic Communications
- Prefilled WhatsApp Business API templates for manual/automated chat reminders.
- **EmailJS Integration**: Auto-transmits reminder letters on or before due date schedules.

---

## 🛠️ Technology Stack

- **Frontend Core**: HTML5, CSS3 (Vanilla CSS Custom Properties), Vanilla ES6 Modules.
- **Visuals**: Chart.js (Charts), Remix Icons (Symbols), Inter & Outfit (Google Fonts).
- **Backend Services**: Firebase Auth, Firebase Firestore (Real-time updates), Firebase Storage (Mocked / Optional).
- **Notifications**: EmailJS API, WhatsApp Business API.

---

## 🚀 Installation & Local Running

1. **Clone the Repository**:
   ```bash
   git clone <repository-url>
   cd rentflow
   ```

2. **Run a Local Development Server**:
   Since the codebase uses standard ES6 Javascript Modules, browsers block local file path fetches (`file://`) due to CORS policies. You must run the project using a local server:
   - **Using Python**:
     ```bash
     python -m http.server 8000
     ```
   - **Using Live Server (VS Code Extension)**:
     Right-click `index.html` and select **Open with Live Server**.
   - **Using Node.js (`npx`)**:
     ```bash
     npx serve .
     ```

3. Open your browser and navigate to `http://localhost:8000`.

---

## ⚙️ Configuration & Setup

### 1. High-Fidelity Mock Database Fallback (No Config Needed!)
By default, if Firebase is not connected, RentFlow automatically falls back to its built-in **Mock Database Engine** utilizing `localStorage`. This allows you to evaluate all CRUD operations, tenant transfers, payment uploads, and notifications instantly.

Use the following mock accounts for testing:
- **Super Admin**: `admin@rentflow.com` (Password: `admin123`)
- **Property Admin**: `manager@rentflow.com` (Password: `manager123`)
- **Tenant**: `tenant@rentflow.com` (Password: `tenant123`)

---

### 2. Linking Google Firebase (Optional)
To connect your production Firebase database:

1. Create a project in the [Firebase Console](https://console.firebase.google.com/).
2. Enable **Email/Password Provider** in Authentication settings.
3. Initialize a **Firestore Database** in Test mode.
4. Copy your Web App SDK config keys.
5. In RentFlow, log in as **Super Admin**, go to **Settings**, scroll to **Firebase SDK Integrations Override**, enter your keys, and click **Link Firebase Connection**. The application will refresh and connect automatically!

---

### 3. Setting Up EmailJS Reminders
To activate email reminders:
1. Register on [EmailJS](https://www.emailjs.com/).
2. Create an Email Service connected to your SMTP/Gmail.
3. Set up an Email Template with placeholders:
   - `{{to_name}}`, `{{to_email}}`, `{{rent_amount}}`, `{{due_date}}`, `{{message}}`.
4. Open the `js/reminders.js` file and replace configuration keys, or configure a local storage config payload.

---

## 📦 Deployment Instructions

### Option A: Deploying to GitHub Pages
1. Push your repository to GitHub:
   ```bash
   git init
   git add .
   git commit -m "Initial Commit"
   git remote add origin <your-repo-url>
   git branch -M main
   git push -u origin main
   ```
2. Navigate to your repository settings on GitHub -> **Pages**.
3. Under **Build and deployment**, select **Deploy from a branch** and choose **main** (root folder). Click Save.

### Option B: Deploying to Vercel
1. Install Vercel CLI or link GitHub to [Vercel](https://vercel.com/).
2. Connect your repo and accept default setup (it will deploy static assets instantly).

---

## 🛠️ Troubleshooting Guide

- **CORS block error on loading JS**: Make sure you run a local web server (like Python `http.server` or VS Code Live Server) rather than double-clicking `index.html`.
- **Firebase database permission denied**: Make sure your Firestore security rules allow read/write access. Here is a simple Rule for testing:
  ```javascript
  rules_version = '2';
  service cloud.firestore {
    match /databases/{database}/documents {
      match /{document=**} {
        allow read, write: if true; // Set to auth authentication rules for production
      }
    }
  }
  ```
