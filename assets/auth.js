/* ============================================
   AgriChat auth logic (login / register / logout)
   ============================================ */

const API_BASE = window.location.origin;

/* ---------- Helpers ---------- */

function showError(message) {
  const container = document.getElementById("error-message");
  if (!container) return;
  container.textContent = message;
  container.hidden = false;
}

function clearError() {
  const container = document.getElementById("error-message");
  if (!container) return;
  container.textContent = "";
  container.hidden = true;
}

function setLoading(button, isLoading) {
  if (!button) return;
  if (isLoading) {
    button.dataset.originalLabel = button.innerHTML;
    button.classList.add("loading");
    button.disabled = true;
    button.innerHTML = '<span class="spinner"></span> Please wait...';
  } else {
    button.classList.remove("loading");
    button.disabled = false;
    button.innerHTML = button.dataset.originalLabel || button.innerHTML;
    delete button.dataset.originalLabel;
  }
}

/* ---------- Login ---------- */

async function handleLogin(event) {
  event.preventDefault();
  clearError();

  const email = document.getElementById("login-email")?.value.trim();
  const password = document.getElementById("login-password")?.value;

  if (!email || !password) {
    showError("Please enter both email and password.");
    return;
  }

  const btn = event.target.querySelector(".auth-submit");
  setLoading(btn, true);

  try {
    const response = await fetch(`${API_BASE}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      showError(data.detail || data.message || data.error || "Login failed. Please try again.");
      return;
    }

    localStorage.setItem("token", data.access_token);
    window.location.href = "./index.html";
  } catch (err) {
    showError("Network error. Please try again.");
    setLoading(btn, false);
  }
}

/* ---------- Register ---------- */

async function handleRegister(event) {
  event.preventDefault();
  clearError();

  const username = document.getElementById("register-username")?.value.trim();
  const email = document.getElementById("register-email")?.value.trim();
  const password = document.getElementById("register-password")?.value;
  const confirmPassword = document.getElementById("register-confirm-password")?.value;

  if (!username || !email || !password || !confirmPassword) {
    showError("Please fill in all fields.");
    return;
  }

  if (password !== confirmPassword) {
    showError("Passwords do not match.");
    return;
  }

  const btn = event.target.querySelector(".auth-submit");
  setLoading(btn, true);

  try {
    const response = await fetch(`${API_BASE}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, email, password }),
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      showError(data.detail || data.message || data.error || "Registration failed. Please try again.");
      return;
    }

    window.location.href = "./login.html";
  } catch (err) {
    showError("Network error. Please try again.");
    setLoading(btn, false);
  }
}

/* ---------- Auth state ---------- */

function checkAuth() {
  const token = localStorage.getItem("token");
  const logoutButton = document.getElementById("logout-button");

  // Guests stay on index.html and see the hero instead of being redirected
  const heroSection = document.getElementById("hero-section");
  if (heroSection) {
    if (token) {
      heroSection.classList.add("hidden");
    } else {
      heroSection.classList.remove("hidden");
    }
  }

  if (token && logoutButton) {
    logoutButton.hidden = false;
  }

  // Hide login/register links when signed in
  document.querySelectorAll(".auth-switch").forEach((el) => {
    if (token) el.style.display = "none";
  });
}

function handleLogout() {
  localStorage.removeItem("token");
  window.location.href = "./login.html";
}

/* ---------- Event listeners ---------- */

document.addEventListener("DOMContentLoaded", () => {
  const loginForm = document.getElementById("login-form");
  const registerForm = document.getElementById("register-form");
  const logoutButton = document.getElementById("logout-button");

  if (loginForm) loginForm.addEventListener("submit", handleLogin);
  if (registerForm) registerForm.addEventListener("submit", handleRegister);
  if (logoutButton) logoutButton.addEventListener("click", handleLogout);

  checkAuth();
});
