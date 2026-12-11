// Landlord page: properties, listings, applications, leases and maintenance requests

let myProperties = []; // kept so the edit buttons can fill the form
let myListings = [];

// ---------- Properties ----------

async function loadProperties() {
  const body = document.getElementById('propertiesBody');
  const res = await api('/properties');

  myProperties = res.ok ? res.data.data : [];

  // The listing form needs the list of properties
  document.getElementById('listingProperty').innerHTML = myProperties.length
    ? myProperties.map((p) => `<option value="${esc(p.id)}">${esc(p.title)}</option>`).join('')
    : '<option value="">Add a property first</option>';

  if (myProperties.length === 0) {
    body.innerHTML = '<tr><td colspan="6" class="placeholder">No properties yet. Add your first one above.</td></tr>';
    return;
  }

  body.innerHTML = myProperties.map((p) => `
    <tr>
      <td><strong>${esc(p.title)}</strong><br><small>${esc(p.address)}</small></td>
      <td>${esc(p.city)}</td>
      <td>${esc(p.propertyType)}</td>
      <td>${esc(p.bedrooms)} bed / ${esc(p.bathrooms)} bath</td>
      <td>${esc(p.areaSqm)} m&sup2;</td>
      <td>
        <button class="btn-small btn-light" data-action="edit-property" data-id="${esc(p.id)}">Edit</button>
        <button class="btn-small btn-danger" data-action="delete-property" data-id="${esc(p.id)}">Delete</button>
      </td>
    </tr>
  `).join('');
}

function resetPropertyForm() {
  document.getElementById('propertyForm').reset();
  document.getElementById('propertyId').value = '';
  document.getElementById('propertyFormTitle').textContent = 'Add a property';
  document.getElementById('propertySubmit').textContent = 'Add Property';
  document.getElementById('propertyCancel').style.display = 'none';
}

document.getElementById('propertyForm').addEventListener('submit', async (e) => {
  e.preventDefault();

  const id = document.getElementById('propertyId').value;
  const property = {
    title: document.getElementById('propTitle').value.trim(),
    address: document.getElementById('propAddress').value.trim(),
    city: document.getElementById('propCity').value.trim(),
    propertyType: document.getElementById('propType').value,
    bedrooms: Number(document.getElementById('propBedrooms').value),
    bathrooms: Number(document.getElementById('propBathrooms').value),
    areaSqm: Number(document.getElementById('propArea').value),
    description: document.getElementById('propDescription').value.trim()
  };

  if (property.title.length < 3 || !property.address || !property.city || !property.areaSqm) {
    return showMessage('propertyMessage', 'Please fill in the title, address, city and area', 'error');
  }

  // Same form for create (POST) and edit (PUT)
  const res = id
    ? await api(`/properties/${id}`, 'PUT', property)
    : await api('/properties', 'POST', property);

  if (res.ok) {
    showMessage('propertyMessage', res.data.message, 'success');
    resetPropertyForm();
    loadProperties();
  } else {
    showMessage('propertyMessage', res.data.message || 'Could not save the property', 'error');
  }
});

document.getElementById('propertyCancel').addEventListener('click', resetPropertyForm);

function editProperty(id) {
  const p = myProperties.find((item) => String(item.id) === String(id));
  if (!p) return;

  document.getElementById('propertyId').value = p.id;
  document.getElementById('propTitle').value = p.title;
  document.getElementById('propAddress').value = p.address;
  document.getElementById('propCity').value = p.city;
  document.getElementById('propType').value = p.propertyType;
  document.getElementById('propBedrooms').value = p.bedrooms;
  document.getElementById('propBathrooms').value = p.bathrooms;
  document.getElementById('propArea').value = p.areaSqm;
  document.getElementById('propDescription').value = p.description || '';

  document.getElementById('propertyFormTitle').textContent = 'Edit property';
  document.getElementById('propertySubmit').textContent = 'Save Changes';
  document.getElementById('propertyCancel').style.display = 'inline-block';
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

async function deleteProperty(id) {
  if (!confirm('Delete this property? Its listings will be deleted too.')) return;

  const res = await api(`/properties/${id}`, 'DELETE');
  showMessage('propertyMessage', res.data.message, res.ok ? 'success' : 'error');
  if (res.ok) {
    loadProperties();
    loadListings();
  }
}

// ---------- Listings ----------

async function loadListings() {
  const body = document.getElementById('listingsBody');
  const res = await api('/listings/mine');

  myListings = res.ok ? res.data.data : [];

  if (myListings.length === 0) {
    body.innerHTML = '<tr><td colspan="5" class="placeholder">No listings yet.</td></tr>';
    return;
  }

  body.innerHTML = myListings.map((l) => `
    <tr>
      <td>${esc(l.propertyTitle)}</td>
      <td>${esc(formatMoney(l.monthlyRent))}</td>
      <td>${esc(formatDate(l.availableFrom))}</td>
      <td>${badge(l.status)}${l.rejectReason ? `<br><small>Reason: ${esc(l.rejectReason)}</small>` : ''}</td>
      <td>
        ${l.status !== 'rented' ? `<button class="btn-small btn-light" data-action="edit-listing" data-id="${esc(l.id)}">Edit</button>` : ''}
        <button class="btn-small btn-danger" data-action="delete-listing" data-id="${esc(l.id)}">Delete</button>
      </td>
    </tr>
  `).join('');
}

function resetListingForm() {
  document.getElementById('listingForm').reset();
  document.getElementById('listingId').value = '';
  document.getElementById('listingProperty').disabled = false;
  document.getElementById('listingFormTitle').textContent = 'Publish a listing';
  document.getElementById('listingSubmit').textContent = 'Send for Approval';
  document.getElementById('listingCancel').style.display = 'none';
}

document.getElementById('listingForm').addEventListener('submit', async (e) => {
  e.preventDefault();

  const id = document.getElementById('listingId').value;
  const listing = {
    propertyId: Number(document.getElementById('listingProperty').value),
    monthlyRent: Number(document.getElementById('listingRent').value),
    availableFrom: document.getElementById('listingDate').value,
    description: document.getElementById('listingDescription').value.trim()
  };

  if (!listing.propertyId || !listing.monthlyRent || !listing.availableFrom) {
    return showMessage('listingMessage', 'Please choose a property, a rent and a date', 'error');
  }

  const res = id
    ? await api(`/listings/${id}`, 'PUT', listing)
    : await api('/listings', 'POST', listing);

  if (res.ok) {
    showMessage('listingMessage', res.data.message, 'success');
    resetListingForm();
    loadListings();
  } else {
    showMessage('listingMessage', res.data.message || 'Could not save the listing', 'error');
  }
});

document.getElementById('listingCancel').addEventListener('click', resetListingForm);

function editListing(id) {
  const l = myListings.find((item) => String(item.id) === String(id));
  if (!l) return;

  document.getElementById('listingId').value = l.id;
  document.getElementById('listingProperty').value = l.propertyId;
  document.getElementById('listingProperty').disabled = true; // a listing stays on its property
  document.getElementById('listingRent').value = Number(l.monthlyRent);
  document.getElementById('listingDate').value = l.availableFrom;
  document.getElementById('listingDescription').value = l.description || '';

  document.getElementById('listingFormTitle').textContent = 'Edit listing';
  document.getElementById('listingSubmit').textContent = 'Save and Send for Approval';
  document.getElementById('listingCancel').style.display = 'inline-block';
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

async function deleteListing(id) {
  if (!confirm('Delete this listing?')) return;

  const res = await api(`/listings/${id}`, 'DELETE');
  showMessage('listingMessage', res.data.message, res.ok ? 'success' : 'error');
  if (res.ok) loadListings();
}

// ---------- Applications ----------

async function loadApplications() {
  const body = document.getElementById('applicationsBody');
  const res = await api('/applications/received');

  if (!res.ok || res.data.data.length === 0) {
    body.innerHTML = '<tr><td colspan="5" class="placeholder">No applications yet.</td></tr>';
    return;
  }

  body.innerHTML = res.data.data.map((a) => `
    <tr>
      <td><strong>${esc(a.tenantName)}</strong><br><small>${esc(a.tenantEmail)}</small></td>
      <td>${esc(a.propertyTitle)}<br><small>${esc(formatMoney(a.monthlyRent))}</small></td>
      <td>${esc(a.message || '-')}</td>
      <td>${badge(a.status)}</td>
      <td>
        ${a.status === 'pending' ? `
          <input type="date" id="start-${esc(a.id)}" title="Start date" />
          <input type="date" id="end-${esc(a.id)}" title="End date" /><br>
          <button class="btn-small btn-success" data-action="accept-application" data-id="${esc(a.id)}">Accept</button>
          <button class="btn-small btn-danger" data-action="reject-application" data-id="${esc(a.id)}">Reject</button>
        ` : '-'}
      </td>
    </tr>
  `).join('');
}

async function acceptApplication(id) {
  const startDate = document.getElementById(`start-${id}`).value;
  const endDate = document.getElementById(`end-${id}`).value;

  if (!startDate || !endDate) {
    return showMessage('applicationMessage', 'Choose the lease start and end dates first', 'error');
  }

  const res = await api(`/applications/${id}/accept`, 'PATCH', { startDate, endDate });
  showMessage('applicationMessage', res.data.message, res.ok ? 'success' : 'error');
  if (res.ok) {
    loadApplications();
    loadListings();
    loadLeases();
  }
}

async function rejectApplication(id) {
  const res = await api(`/applications/${id}/reject`, 'PATCH');
  showMessage('applicationMessage', res.data.message, res.ok ? 'success' : 'error');
  if (res.ok) loadApplications();
}

// ---------- Leases ----------

async function loadLeases() {
  const body = document.getElementById('leasesBody');
  const res = await api('/leases');

  if (!res.ok || res.data.data.length === 0) {
    body.innerHTML = '<tr><td colspan="6" class="placeholder">No leases yet.</td></tr>';
    return;
  }

  body.innerHTML = res.data.data.map((l) => `
    <tr>
      <td>${esc(l.propertyTitle)}</td>
      <td>${esc(l.tenantName)}<br><small>${esc(l.tenantEmail)}</small></td>
      <td>${esc(formatMoney(l.monthlyRent))}</td>
      <td>${esc(formatDate(l.startDate))} to ${esc(formatDate(l.endDate))}</td>
      <td>${badge(l.status)}</td>
      <td>${l.status === 'active'
        ? `<button class="btn-small btn-light" data-action="end-lease" data-id="${esc(l.id)}">End lease</button>`
        : '-'}</td>
    </tr>
  `).join('');
}

async function endLease(id) {
  if (!confirm('End this lease?')) return;
  const res = await api(`/leases/${id}/end`, 'PATCH');
  if (res.ok) loadLeases();
  else alert(res.data.message);
}

// ---------- Maintenance requests ----------

async function loadRequests() {
  const body = document.getElementById('requestsBody');
  const res = await api('/requests');

  if (!res.ok || res.data.data.length === 0) {
    body.innerHTML = '<tr><td colspan="6" class="placeholder">No maintenance requests.</td></tr>';
    return;
  }

  body.innerHTML = res.data.data.map((r) => `
    <tr>
      <td><strong>${esc(r.title)}</strong><br><small>${esc(r.description)}</small></td>
      <td>${esc(r.propertyTitle)}</td>
      <td>${esc(r.tenantName)}</td>
      <td>${badge(r.priority)}</td>
      <td>${badge(r.status)}</td>
      <td>
        ${r.status === 'pending' ? `<button class="btn-small" data-action="request-status" data-status="in_progress" data-id="${esc(r.id)}">Start work</button>` : ''}
        ${r.status !== 'resolved' ? `<button class="btn-small btn-success" data-action="request-status" data-status="resolved" data-id="${esc(r.id)}">Resolved</button>` : '-'}
      </td>
    </tr>
  `).join('');
}

async function updateRequestStatus(id, status) {
  const res = await api(`/requests/${id}/status`, 'PATCH', { status });
  showMessage('requestMessage', res.data.message, res.ok ? 'success' : 'error');
  if (res.ok) loadRequests();
}

// ---------- One click handler for every table button (event delegation) ----------

document.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-action]');
  if (!btn) return;

  const id = btn.dataset.id;
  const actions = {
    'edit-property': () => editProperty(id),
    'delete-property': () => deleteProperty(id),
    'edit-listing': () => editListing(id),
    'delete-listing': () => deleteListing(id),
    'accept-application': () => acceptApplication(id),
    'reject-application': () => rejectApplication(id),
    'end-lease': () => endLease(id),
    'request-status': () => updateRequestStatus(id, btn.dataset.status)
  };

  if (actions[btn.dataset.action]) actions[btn.dataset.action]();
});

async function start() {
  const user = await requirePage(['landlord']);
  if (!user) return;

  setupTabs();
  await loadProperties();
  loadListings();
  loadApplications();
  loadLeases();
  loadRequests();

  // Live updates from the server (WebSocket)
  connectLive((event) => {
    if (event.type === 'new_request') {
      showToast(`New ${event.priority} priority request: "${event.title}" at ${event.propertyTitle}`);
      loadRequests();
    }
    if (event.type === 'new_application') {
      showToast(`New application for ${event.propertyTitle}`);
      loadApplications();
    }
    if (event.type === 'listing_reviewed') {
      showToast(`Your listing for ${event.propertyTitle} was ${event.status}`);
      loadListings();
    }
  });
}

start();
