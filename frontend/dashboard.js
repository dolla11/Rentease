// Dashboard: counts for the logged-in user's role (GET /dashboard)

// Readable labels for the numbers the API sends back
const statLabels = {
  pendingApplications: 'Pending applications',
  activeLeases: 'Active leases',
  openRequests: 'Open maintenance requests',
  properties: 'Properties',
  activeListings: 'Published listings',
  users: 'Users',
  pendingListings: 'Listings waiting for approval',
  failedLoginsToday: 'Failed logins (last 24 hours)'
};

const actions = {
  tenant: [
    ['index.html', 'Browse rentals'],
    ['tenant.html', 'Report a problem'],
    ['tenant.html', 'My applications']
  ],
  landlord: [
    ['landlord.html', 'Add a property'],
    ['landlord.html', 'Review applications'],
    ['landlord.html', 'Maintenance requests']
  ],
  admin: [
    ['admin.html', 'Approve listings'],
    ['admin.html', 'Manage users'],
    ['admin.html', 'Security logs']
  ]
};

async function loadDashboard() {
  const user = await requirePage();
  if (!user) return;

  document.getElementById('welcomeText').textContent = `Welcome, ${user.username}`;
  document.getElementById('roleText').textContent = `${user.email} · ${user.role} account`;

  const res = await api('/dashboard');
  const stats = document.getElementById('stats');

  if (!res.ok) {
    stats.innerHTML = `<p class="error">${esc(res.data.message || 'Could not load the dashboard')}</p>`;
    return;
  }

  stats.innerHTML = Object.entries(res.data.data).map(([key, value]) => `
    <div class="card stat-card">
      <div class="stat-number">${esc(value)}</div>
      <div class="stat-label">${esc(statLabels[key] || key)}</div>
    </div>
  `).join('');

  document.getElementById('quickActions').innerHTML = (actions[user.role] || [])
    .map(([href, text]) => `<a class="btn" href="${href}">${esc(text)}</a>`)
    .join('');
}

loadDashboard();
