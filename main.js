import "./style.css";
import { auth, db } from "./firebase.js";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  onAuthStateChanged,
  signOut,
  updateProfile
} from "firebase/auth";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp
} from "firebase/firestore";

const appRoot = document.querySelector("#app");
let currentUser = null;
let stopMedicineListener = null;
let medicines = [];
let currentMode = "login";

function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

function showMessage(message, type = "info") {
  const box = document.querySelector("#message");
  if (!box) return;
  box.textContent = message;
  box.className = `message ${type}`;
}

function friendlyError(error) {
  const messages = {
    "auth/email-already-in-use": "This email is already registered. Please log in.",
    "auth/invalid-email": "Please enter a valid email address.",
    "auth/weak-password": "Password must contain at least 6 characters.",
    "auth/invalid-credential": "Email or password is incorrect.",
    "auth/user-not-found": "No account found with this email.",
    "auth/wrong-password": "Email or password is incorrect.",
    "auth/too-many-requests": "Too many attempts. Please try again later.",
    "permission-denied": "Database access was denied. Check your Firestore security rules."
  };
  return messages[error.code] || error.message || "Something went wrong. Please try again.";
}

function renderAuth() {
  currentMode = "login";
  appRoot.innerHTML = `
    <main class="auth-layout">
      <section class="brand-panel">
        <div class="brand-mark">＋</div>
        <p class="eyebrow">SMART HEALTHCARE ORGANIZER</p>
        <h1>SJMIT <span>MED REMINDER</span></h1>
        <p class="brand-copy">Keep medicine stock organized. Track expiry dates. Stay informed.</p>
        <div class="feature-pills"><span>Expiry tracking</span><span>Stock management</span><span>Private account</span></div>
        <div class="brand-bottom">Simple medicine management for everyday use.</div>
      </section>
      <section class="auth-panel">
        <div class="auth-card">
          <div class="mobile-brand"><span class="brand-mark small">＋</span><b>SJMIT MED REMINDER</b></div>
          <p class="eyebrow teal">WELCOME</p>
          <h2 id="auth-title">Sign in to your account</h2>
          <p class="muted" id="auth-subtitle">Enter your email and password to continue.</p>
          <div id="message" class="message" role="status"></div>
          <form id="auth-form">
            <div class="field" id="name-field" hidden>
              <label for="display-name">Full name</label>
              <input id="display-name" type="text" autocomplete="name" placeholder="Your name" />
            </div>
            <div class="field">
              <label for="email">Email address</label>
              <input id="email" type="email" autocomplete="email" placeholder="name@example.com" required />
            </div>
            <div class="field">
              <label for="password">Password</label>
              <input id="password" type="password" autocomplete="current-password" placeholder="At least 6 characters" minlength="6" required />
            </div>
            <button class="primary-btn" id="auth-submit" type="submit">Sign in</button>
          </form>
          <button class="text-btn" id="forgot-btn" type="button">Forgot password?</button>
          <p class="switch-copy"><span id="switch-label">New here?</span> <button class="inline-btn" id="switch-mode" type="button">Create an account</button></p>
          <p class="tiny-note">Your account and medicine records are protected by Firebase.</p>
        </div>
      </section>
    </main>`;

  document.querySelector("#auth-form").addEventListener("submit", handleAuthSubmit);
  document.querySelector("#switch-mode").addEventListener("click", toggleAuthMode);
  document.querySelector("#forgot-btn").addEventListener("click", handlePasswordReset);
}

function toggleAuthMode() {
  currentMode = currentMode === "login" ? "register" : "login";
  const registering = currentMode === "register";
  document.querySelector("#auth-title").textContent = registering ? "Create your account" : "Sign in to your account";
  document.querySelector("#auth-subtitle").textContent = registering ? "Register to manage your medicine records." : "Enter your email and password to continue.";
  document.querySelector("#name-field").hidden = !registering;
  document.querySelector("#display-name").required = registering;
  document.querySelector("#password").autocomplete = registering ? "new-password" : "current-password";
  document.querySelector("#auth-submit").textContent = registering ? "Create account" : "Sign in";
  document.querySelector("#switch-label").textContent = registering ? "Already have an account?" : "New here?";
  document.querySelector("#switch-mode").textContent = registering ? "Sign in" : "Create an account";
  document.querySelector("#forgot-btn").hidden = registering;
  showMessage("");
}

async function handleAuthSubmit(event) {
  event.preventDefault();
  const email = document.querySelector("#email").value.trim();
  const password = document.querySelector("#password").value;
  const button = document.querySelector("#auth-submit");
  button.disabled = true;
  button.textContent = "Please wait...";
  try {
    if (currentMode === "register") {
      const name = document.querySelector("#display-name").value.trim();
      const result = await createUserWithEmailAndPassword(auth, email, password);
      if (name) await updateProfile(result.user, { displayName: name });
    } else {
      await signInWithEmailAndPassword(auth, email, password);
    }
  } catch (error) {
    showMessage(friendlyError(error), "error");
    button.disabled = false;
    button.textContent = currentMode === "register" ? "Create account" : "Sign in";
  }
}

async function handlePasswordReset() {
  const email = document.querySelector("#email").value.trim();
  if (!email) {
    showMessage("Enter your email address first, then choose Forgot password.", "error");
    return;
  }
  try {
    await sendPasswordResetEmail(auth, email);
    showMessage("Password reset email sent. Check your inbox.", "success");
  } catch (error) {
    showMessage(friendlyError(error), "error");
  }
}

function dateStatus(expiryDate) {
  if (!expiryDate) return { label: "Date not set", className: "neutral", days: null };
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const expiry = new Date(`${expiryDate}T00:00:00`);
  const days = Math.ceil((expiry - today) / 86400000);
  if (days < 0) return { label: `Expired ${Math.abs(days)} day(s) ago`, className: "danger", days };
  if (days === 0) return { label: "Expires today", className: "danger", days };
  if (days <= 30) return { label: `Expires in ${days} day(s)`, className: "warning", days };
  return { label: "Good", className: "good", days };
}

function renderDashboard() {
  const name = currentUser.displayName || currentUser.email.split("@")[0];
  appRoot.innerHTML = `
    <div class="dashboard-shell">
      <header class="topbar">
        <a class="logo" href="#"><span class="brand-mark small">＋</span><span>SJMIT <b>MED REMINDER</b></span></a>
        <div class="user-area"><span class="user-email">${escapeHTML(currentUser.email)}</span><button class="logout-btn" id="logout-btn">Log out</button></div>
      </header>
      <main class="dashboard">
        <section class="welcome-row">
          <div><p class="eyebrow teal">YOUR MEDICINE SPACE</p><h1>Hello, ${escapeHTML(name)} 👋</h1><p class="muted">Manage your medicines and keep an eye on expiry dates.</p></div>
          <div class="date-chip" id="today-date"></div>
        </section>
        <section class="stats-grid">
          <article class="stat-card"><span class="stat-icon blue">▤</span><p>Total medicines</p><strong id="total-count">0</strong></article>
          <article class="stat-card"><span class="stat-icon amber">◷</span><p>Expiring within 30 days</p><strong id="expiring-count">0</strong></article>
          <article class="stat-card"><span class="stat-icon red">!</span><p>Expired medicines</p><strong id="expired-count">0</strong></article>
        </section>
        <section class="content-grid">
          <article class="panel add-panel">
            <div class="panel-heading"><div><p class="eyebrow teal">MEDICINE DETAILS</p><h2>Add a medicine</h2></div><span class="plus-bubble">＋</span></div>
            <div id="dashboard-message" class="message" role="status"></div>
            <form id="medicine-form">
              <div class="field"><label for="medicine-name">Medicine name *</label><input id="medicine-name" maxlength="80" placeholder="e.g. Paracetamol" required /></div>
              <div class="form-row">
                <div class="field"><label for="expiry-date">Expiry date *</label><input id="expiry-date" type="date" required /></div>
                <div class="field"><label for="quantity">Quantity *</label><input id="quantity" type="number" min="0" max="100000" value="1" required /></div>
              </div>
              <div class="field"><label for="barcode">Barcode (optional)</label><input id="barcode" maxlength="80" placeholder="Enter barcode number" /></div>
              <div class="field"><label for="notes">Notes (optional)</label><textarea id="notes" rows="2" maxlength="300" placeholder="Dosage, storage notes, etc."></textarea></div>
              <button class="primary-btn" type="submit" id="add-medicine-btn">＋ Save medicine</button>
            </form>
          </article>
          <article class="panel list-panel">
            <div class="panel-heading list-heading"><div><p class="eyebrow teal">YOUR INVENTORY</p><h2>Medicine list</h2></div><span class="count-chip" id="list-count">0 items</span></div>
            <div id="medicine-list" class="medicine-list"><div class="empty-state">Loading your medicines...</div></div>
          </article>
        </section>
        <p class="disclaimer">Reminder: Always check the medicine packaging and consult a qualified healthcare professional before using medicine. This website tracks dates and stock; it does not verify medicine safety.</p>
      </main>
    </div>`;

  document.querySelector("#today-date").textContent = new Date().toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short", year: "numeric" });
  document.querySelector("#logout-btn").addEventListener("click", () => signOut(auth));
  document.querySelector("#medicine-form").addEventListener("submit", addMedicine);
  subscribeToMedicines();
}

function subscribeToMedicines() {
  if (stopMedicineListener) stopMedicineListener();
  const medicinesRef = collection(db, "users", currentUser.uid, "medicines");
  const medicinesQuery = query(medicinesRef, orderBy("createdAt", "desc"));
  stopMedicineListener = onSnapshot(medicinesQuery, (snapshot) => {
    medicines = snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
    renderMedicineList();
  }, (error) => {
    const list = document.querySelector("#medicine-list");
    if (list) list.innerHTML = `<div class="empty-state error-text">${escapeHTML(friendlyError(error))}</div>`;
  });
}

async function addMedicine(event) {
  event.preventDefault();
  const button = document.querySelector("#add-medicine-btn");
  const medicineName = document.querySelector("#medicine-name").value.trim();
  const expiryDate = document.querySelector("#expiry-date").value;
  const quantity = Number(document.querySelector("#quantity").value);
  if (!medicineName || !expiryDate || !Number.isFinite(quantity) || quantity < 0) {
    showDashboardMessage("Please enter valid medicine details.", "error");
    return;
  }
  button.disabled = true;
  button.textContent = "Saving...";
  try {
    await addDoc(collection(db, "users", currentUser.uid, "medicines"), {
      medicineName,
      expiryDate,
      quantity,
      barcode: document.querySelector("#barcode").value.trim(),
      notes: document.querySelector("#notes").value.trim(),
      createdAt: serverTimestamp()
    });
    document.querySelector("#medicine-form").reset();
    document.querySelector("#quantity").value = 1;
    showDashboardMessage("Medicine saved successfully.", "success");
  } catch (error) {
    showDashboardMessage(friendlyError(error), "error");
  } finally {
    button.disabled = false;
    button.textContent = "＋ Save medicine";
  }
}

function showDashboardMessage(message, type) {
  const box = document.querySelector("#dashboard-message");
  if (!box) return;
  box.textContent = message;
  box.className = `message ${type}`;
}

async function removeMedicine(id) {
  const item = medicines.find((medicine) => medicine.id === id);
  if (!item || !confirm(`Delete ${item.medicineName}?`)) return;
  try {
    await deleteDoc(doc(db, "users", currentUser.uid, "medicines", id));
    showDashboardMessage("Medicine deleted.", "success");
  } catch (error) {
    showDashboardMessage(friendlyError(error), "error");
  }
}

function renderMedicineList() {
  const list = document.querySelector("#medicine-list");
  if (!list) return;
  const total = medicines.length;
  const expired = medicines.filter((m) => dateStatus(m.expiryDate).days !== null && dateStatus(m.expiryDate).days < 0).length;
  const expiring = medicines.filter((m) => {
    const days = dateStatus(m.expiryDate).days;
    return days !== null && days >= 0 && days <= 30;
  }).length;

  document.querySelector("#total-count").textContent = total;
  document.querySelector("#expiring-count").textContent = expiring;
  document.querySelector("#expired-count").textContent = expired;
  document.querySelector("#list-count").textContent = `${total} item${total === 1 ? "" : "s"}`;

  if (!total) {
    list.innerHTML = `<div class="empty-state"><div class="empty-icon">＋</div><b>No medicines added yet</b><p>Add your first medicine using the form.</p></div>`;
    return;
  }

  list.innerHTML = medicines.map((medicine) => {
    const status = dateStatus(medicine.expiryDate);
    return `<article class="medicine-item">
      <div class="medicine-symbol">✚</div>
      <div class="medicine-info">
        <div class="medicine-title-row"><h3>${escapeHTML(medicine.medicineName)}</h3><span class="status ${status.className}">${escapeHTML(status.label)}</span></div>
        <p>Expiry: ${escapeHTML(medicine.expiryDate || "Not set")} · Quantity: ${escapeHTML(medicine.quantity ?? 0)}</p>
        ${medicine.barcode ? `<p class="small-detail">Barcode: ${escapeHTML(medicine.barcode)}</p>` : ""}
        ${medicine.notes ? `<p class="small-detail">${escapeHTML(medicine.notes)}</p>` : ""}
      </div>
      <button class="delete-btn" data-delete="${escapeHTML(medicine.id)}" aria-label="Delete ${escapeHTML(medicine.medicineName)}" title="Delete medicine">×</button>
    </article>`;
  }).join("");

  list.querySelectorAll("[data-delete]").forEach((button) => {
    button.addEventListener("click", () => removeMedicine(button.dataset.delete));
  });
}

onAuthStateChanged(auth, (user) => {
  currentUser = user;
  if (user) {
    renderDashboard();
  } else {
    if (stopMedicineListener) stopMedicineListener();
    stopMedicineListener = null;
    medicines = [];
    renderAuth();
  }
});