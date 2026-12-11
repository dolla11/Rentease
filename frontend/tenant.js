// Tenant page: maintenance requests (UC01), lease and applications

async function loadRequests() {
  const body = document.getElementById('requestsBody');
  const res = await api('/requests/mine');

  if (!res.ok) {
    body.innerHTML = `<tr><td colspan="6" class="error">${esc(res.data.message)}</td></tr>`;
    return;
  }
  if (res.data.data.length === 0) {
    body.innerHTML = '<tr><td colspan="6" class="placeholder">No requests yet.</td></tr>';
    return;
  }

  body.innerHTML = res.data.data.map((r) => `
    <tr>
      <td><strong>${esc(r.title)}</strong><br><small>${esc(r.description)}</small></td>
      <td>${esc(r.propertyTitle)}</td>
      <td>${badge(r.priority)}</td>
      <td>${badge(r.status)}</td>
      <td>${esc(formatDate(r.createdAt))}</td>
      <td>${esc(formatDateTime(r.updatedAt))}</td>
    </tr>
  `).join('');
}

async function loadLease() {
  const box = document.getElementById('leaseCards');
  const res = await api('/leases/mine');

  if (!res.ok || res.data.data.length === 0) {
    box.innerHTML = '<p class="placeholder">You have no lease yet. <a href="index.html">Browse rentals</a> and apply.</p>';
    // Without an active lease the request form cannot be used (UC01 extension 5b)
    document.getElementById('requestPanel').innerHTML =
      '<h2>Report a problem</h2><p>You need an active lease before you can submit a maintenance request.</p>';
    return;
  }

  box.innerHTML = res.data.data.map((l) => `
    <div class="card">
      <h3>${esc(l.propertyTitle)}</h3>
      <p>${esc(l.address)}, ${esc(l.city)}</p>
      <p>Landlord: ${esc(l.landlordName)}</p>
      <p>${esc(formatDate(l.startDate))} to ${esc(formatDate(l.endDate))}</p>
      <p>${badge(l.status)}</p>
      <p class="price">${esc(formatMoney(l.monthlyRent))} <small>/ month</small></p>
    </div>
  `).join('');
}

async function loadApplications() {
  const body = document.getElementById('applicationsBody');
  const res = await api('/applications/mine');

  if (!res.ok || res.data.data.length === 0) {
    body.innerHTML = '<tr><td colspan="5" class="placeholder">No applications yet.</td></tr>';
    return;
  }

  body.innerHTML = res.data.data.map((a) => `
    <tr>
      <td>${esc(a.propertyTitle)}</td>
      <td>${esc(a.city)}</td>
      <td>${esc(formatMoney(a.monthlyRent))}</td>
      <td>${badge(a.status)}</td>
      <td>${esc(formatDate(a.createdAt))}</td>
    </tr>
  `).join('');
}

// Use Case UC01 steps 3 to 8
document.addEventListener('submit', async (e) => {
  if (e.target.id !== 'requestForm') return;
  e.preventDefault();

  const title = document.getElementById('requestTitle').value.trim();
  const description = document.getElementById('requestDescription').value.trim();
  const priority = document.getElementById('requestPriority').value;

  // Extension 3a: check the fields before sending
  if (title.length < 3) {
    return showMessage('requestMessage', 'Title must be at least 3 characters', 'error');
  }
  if (description.length < 10) {
    return showMessage('requestMessage', 'Description must be at least 10 characters', 'error');
  }

  const res = await api('/requests', 'POST', { title, description, priority });

  if (res.ok) {
    showMessage('requestMessage', 'Request submitted. Your landlord can see it now.', 'success');
    e.target.reset();
    loadRequests();
  } else if (res.status === 401) {
    window.location.href = 'login.html'; // extension 5a: token missing or expired
  } else {
    showMessage('requestMessage', res.data.message || 'Something went wrong, try again', 'error');
  }
});

async function start() {
  const user = await requirePage(['tenant']);
  if (!user) return;

  setupTabs();
  await loadLease();
  loadRequests();
  loadApplications();

  // Live updates: when the landlord changes a request's status, refresh the table
  connectLive((event) => {
    if (event.type === 'request_status') {
      showToast(`Your request "${event.title}" is now ${event.status.replace('_', ' ')}`);
      loadRequests();
    }
    if (event.type === 'application_status') {
      showToast(`Your application for ${event.propertyTitle} was ${event.status}`);
      loadApplications();
      loadLease();
    }
  });
}

start();
