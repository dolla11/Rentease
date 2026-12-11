// Admin panel: approve listings (UC02), manage users, read security logs

let currentAdminId = null;

// ---------- Pending listings (Use Case UC02) ----------

async function loadPendingListings() {
  const body = document.getElementById('pendingBody');
  const res = await api('/listings/pending');

  if (!res.ok || res.data.data.length === 0) {
    body.innerHTML = '<tr><td colspan="6" class="placeholder">No listings are waiting for approval.</td></tr>';
    return;
  }

  body.innerHTML = res.data.data.map((l) => `
    <tr>
      <td><strong>${esc(l.propertyTitle)}</strong><br><small>${esc(l.address)}, ${esc(l.city)}</small></td>
      <td>${esc(l.landlordName)}</td>
      <td>${esc(formatMoney(l.monthlyRent))}</td>
      <td>${esc(l.propertyType)}, ${esc(l.bedrooms)} bed, ${esc(l.areaSqm)} m&sup2;<br><small>${esc(l.description || '')}</small></td>
      <td>${esc(formatDate(l.createdAt))}</td>
      <td>
        <button class="btn-small btn-success" data-action="approve" data-id="${esc(l.id)}">Approve</button><br>
        <input type="text" id="reason-${esc(l.id)}" placeholder="Reason for rejecting" maxlength="255" />
        <button class="btn-small btn-danger" data-action="reject" data-id="${esc(l.id)}">Reject</button>
      </td>
    </tr>
  `).join('');
}

async function approveListing(id) {
  // UC02 step 5: the admin clicks Approve
  const res = await api(`/listings/${id}/approve`, 'PATCH');
  showMessage('listingMessage', res.data.message, res.ok ? 'success' : 'error');
  loadPendingListings();
}

async function rejectListing(id) {
  const reason = document.getElementById(`reason-${id}`).value.trim();
  if (reason.length < 5) {
    return showMessage('listingMessage', 'Write a reason of at least 5 characters before rejecting', 'error');
  }

  const res = await api(`/listings/${id}/reject`, 'PATCH', { reason });
  showMessage('listingMessage', res.data.message, res.ok ? 'success' : 'error');
  loadPendingListings();
}

// ---------- Users ----------

async function loadUsers() {
  const body = document.getElementById('usersBody');
  const role = document.getElementById('roleFilter').value;
  const res = await api(`/users${role ? `?role=${encodeURIComponent(role)}` : ''}`);

  if (!res.ok) {
    body.innerHTML = `<tr><td colspan="7" class="error">${esc(res.data.message)}</td></tr>`;
    return;
  }

  body.innerHTML = res.data.data.map((u) => {
    const isMe = u.id === currentAdminId;
    return `
      <tr>
        <td>${esc(u.id)}</td>
        <td>${esc(u.username)}${isMe ? ' <small>(you)</small>' : ''}</td>
        <td>${esc(u.email)}</td>
        <td>
          <select data-role-for="${esc(u.id)}" ${isMe ? 'disabled' : ''}>
            ${['tenant', 'landlord', 'admin'].map((r) =>
              `<option value="${r}" ${u.role === r ? 'selected' : ''}>${r}</option>`).join('')}
          </select>
        </td>
        <td>${u.isBlocked ? badge('blocked') : badge('active')}</td>
        <td>${esc(formatDate(u.createdAt))}</td>
        <td>${isMe ? '-' : `
          <button class="btn-small btn-light" data-action="block" data-id="${esc(u.id)}" data-blocked="${u.isBlocked}">
            ${u.isBlocked ? 'Unblock' : 'Block'}
          </button>
          <button class="btn-small btn-danger" data-action="delete-user" data-id="${esc(u.id)}">Delete</button>`}
        </td>
      </tr>
    `;
  }).join('');
}

async function changeRole(id, role) {
  const res = await api(`/users/${id}`, 'PUT', { role });
  showMessage('usersMessage', res.data.message, res.ok ? 'success' : 'error');
  loadUsers();
}

async function toggleBlock(id, isBlockedNow) {
  const res = await api(`/users/${id}/block`, 'PATCH', { isBlocked: !isBlockedNow });
  showMessage('usersMessage', res.data.message, res.ok ? 'success' : 'error');
  loadUsers();
}

async function deleteUser(id) {
  if (!confirm('Delete this user? This cannot be undone.')) return;
  const res = await api(`/users/${id}`, 'DELETE');
  showMessage('usersMessage', res.data.message, res.ok ? 'success' : 'error');
  loadUsers();
}

document.getElementById('createUserForm').addEventListener('submit', async (e) => {
  e.preventDefault();

  const body = {
    username: document.getElementById('newUserName').value.trim(),
    email: document.getElementById('newUserEmail').value.trim(),
    password: document.getElementById('newUserPassword').value,
    role: document.getElementById('newUserRole').value
  };

  const res = await api('/users', 'POST', body);

  if (res.ok) {
    showMessage('createUserMessage', `User ${res.data.data.email} created`, 'success');
    e.target.reset();
    loadUsers();
  } else {
    showMessage('createUserMessage', res.data.message || 'Could not create the user', 'error');
  }
});

document.getElementById('roleFilter').addEventListener('change', loadUsers);

// ---------- Security logs ----------

async function loadLogs() {
  const body = document.getElementById('logsBody');
  const eventType = document.getElementById('eventFilter').value;
  const res = await api(`/users/logs${eventType ? `?event=${encodeURIComponent(eventType)}` : ''}`);

  if (!res.ok || res.data.data.length === 0) {
    body.innerHTML = '<tr><td colspan="6" class="placeholder">No log entries.</td></tr>';
    return;
  }

  body.innerHTML = res.data.data.map((log) => `
    <tr>
      <td>${esc(formatDateTime(log.createdAt))}</td>
      <td>${badge(log.event)}</td>
      <td>${esc(log.email)}</td>
      <td>${esc(log.userId ?? '-')}</td>
      <td>${esc(log.ipAddress)}</td>
      <td><small>${esc(log.userAgent || '-')}</small></td>
    </tr>
  `).join('');
}

document.getElementById('eventFilter').addEventListener('change', loadLogs);
document.getElementById('refreshLogs').addEventListener('click', loadLogs);

// ---------- Event delegation for table buttons and role dropdowns ----------

document.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-action]');
  if (!btn) return;

  const id = btn.dataset.id;
  if (btn.dataset.action === 'approve') approveListing(id);
  if (btn.dataset.action === 'reject') rejectListing(id);
  if (btn.dataset.action === 'block') toggleBlock(id, btn.dataset.blocked === 'true');
  if (btn.dataset.action === 'delete-user') deleteUser(id);
});

document.addEventListener('change', (e) => {
  if (e.target.dataset.roleFor) {
    changeRole(e.target.dataset.roleFor, e.target.value);
  }
});

async function start() {
  const user = await requirePage(['admin']);
  if (!user) return;

  currentAdminId = user.id;
  setupTabs();
  loadPendingListings();
  loadUsers();
  loadLogs();

  // Live updates: new listings to review and new security events
  connectLive((event) => {
    if (event.type === 'listing_pending') {
      showToast(`New listing to review: ${event.propertyTitle}`);
      loadPendingListings();
    }
    if (event.type === 'auth_event') {
      if (event.event === 'login_failed' || event.event === 'login_blocked') {
        showToast(`Security: ${event.event.replace('_', ' ')} for ${event.email} from ${event.ipAddress}`);
      }
      loadLogs();
    }
  });
}

start();
