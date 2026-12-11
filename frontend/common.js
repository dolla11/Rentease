// Shared helpers used by every page (loaded after config.js)

// Sends a request to the API and returns { ok, status, data }
// credentials: 'include' sends the jwt cookie (Lab 11)
async function api(path, method = 'GET', body) {
  const options = {
    method: method,
    credentials: 'include',
    headers: {}
  };

  if (body !== undefined) {
    options.headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(body);
  }

  try {
    const res = await fetch(`${API}${path}`, options);
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, data: data };
  } catch (err) {
    return { ok: false, status: 0, data: { message: 'Cannot connect to server. Is the backend running?' } };
  }
}

// Returns the logged-in user, or null when not logged in
async function getCurrentUser() {
  const res = await api('/auth/me');
  return res.ok ? res.data.user : null;
}

// The navbar links depend on the user's role
function renderNavbar(user) {
  const nav = document.getElementById('navbar');
  if (!nav) return;

  const page = window.location.pathname.split('/').pop() || 'index.html';
  const link = (href, text) =>
    `<a href="${href}" class="${page === href ? 'active' : ''}">${text}</a>`;

  let links = link('index.html', 'Listings');

  if (!user) {
    links += link('login.html', 'Login') + link('signup.html', 'Sign Up');
  } else {
    links += link('dashboard.html', 'Dashboard');
    if (user.role === 'tenant') links += link('tenant.html', 'My Rentals');
    if (user.role === 'landlord') links += link('landlord.html', 'My Properties');
    if (user.role === 'admin') links += link('admin.html', 'Admin Panel');
    links += link('profile.html', 'Profile');
    links += `<span class="nav-user"><span class="live-dot" id="liveDot" title="Live updates"></span>${esc(user.username)} (${esc(user.role)})</span>`;
    links += `<button id="logoutBtn" type="button">Logout</button>`;
  }

  nav.innerHTML = `
    <h2><a href="index.html">Rent<span>Ease</span></a></h2>
    <div class="nav-links">${links}</div>
  `;

  const logoutBtn = document.getElementById('logoutBtn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', async () => {
      await api('/auth/logout', 'POST');
      window.location.href = 'login.html';
    });
  }
}

// Protects a page: not logged in -> login page, wrong role -> dashboard
// Example: const user = await requirePage(['landlord']);
// (The real protection is on the server; this only improves the user experience.)
async function requirePage(allowedRoles) {
  const user = await getCurrentUser();

  if (!user) {
    window.location.href = 'login.html';
    return null;
  }
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    window.location.href = 'dashboard.html';
    return null;
  }

  renderNavbar(user);
  return user;
}

// Shows a success or error message in a .message element
function showMessage(elementId, text, type) {
  const box = document.getElementById(elementId);
  if (!box) return;
  box.textContent = text;
  box.className = `message show ${type || 'success'}`;
}

function hideMessage(elementId) {
  const box = document.getElementById(elementId);
  if (box) box.className = 'message';
}

// Formatting helpers
function formatMoney(value) {
  return `EGP ${Number(value).toLocaleString('en-US')}`;
}

function formatDate(value) {
  if (!value) return '-';
  return new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

function formatDateTime(value) {
  if (!value) return '-';
  return new Date(value).toLocaleString('en-GB');
}

function badge(status) {
  const text = String(status).replace('_', ' ');
  return `<span class="badge badge-${esc(status)}">${esc(text)}</span>`;
}

// Tabs: buttons with data-tab="sectionId" show the matching .tab-content
function setupTabs() {
  const buttons = document.querySelectorAll('.tab-btn');
  buttons.forEach((btn) => {
    btn.addEventListener('click', () => {
      buttons.forEach((b) => b.classList.remove('active'));
      document.querySelectorAll('.tab-content').forEach((c) => c.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById(btn.dataset.tab).classList.add('active');
    });
  });
}
