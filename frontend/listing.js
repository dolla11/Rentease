// Listing details page: listing.html?id=5
const listingId = new URLSearchParams(window.location.search).get('id');
const details = document.getElementById('listingDetails');

async function loadListing() {
  const res = await api(`/listings/${encodeURIComponent(listingId || '')}`);

  if (!res.ok) {
    details.innerHTML = `<p class="error">${esc(res.data.message || 'Listing not found')}</p>`;
    return false;
  }

  const l = res.data.data;
  document.title = `${l.propertyTitle} | RentEase`;

  details.innerHTML = `
    <h1>${esc(l.propertyTitle)}</h1>
    <p class="section-description">${esc(l.address)}, ${esc(l.city)} &middot; listed by ${esc(l.landlordName)}</p>
    <p class="price card" style="display:inline-block">${esc(formatMoney(l.monthlyRent))} / month</p>
    <div class="details-grid">
      <div><strong>${esc(l.propertyType)}</strong><span>Type</span></div>
      <div><strong>${esc(l.bedrooms)}</strong><span>Bedrooms</span></div>
      <div><strong>${esc(l.bathrooms)}</strong><span>Bathrooms</span></div>
      <div><strong>${esc(l.areaSqm)} m&sup2;</strong><span>Area</span></div>
      <div><strong>${esc(formatDate(l.availableFrom))}</strong><span>Available from</span></div>
    </div>
    <p>${esc(l.description || 'No description.')}</p>
  `;
  return true;
}

async function start() {
  const user = await getCurrentUser();
  renderNavbar(user);

  const found = await loadListing();
  if (!found) return;

  if (user && user.role === 'tenant') {
    document.getElementById('applyPanel').style.display = 'block';
  } else if (!user) {
    document.getElementById('loginHint').style.display = 'block';
  }
}

document.getElementById('applyForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const message = document.getElementById('applyText').value.trim();

  const res = await api('/applications', 'POST', { listingId: Number(listingId), message: message });

  if (res.ok) {
    showMessage('applyMessage', 'Application sent! You can follow it on the My Rentals page.', 'success');
    document.getElementById('applyForm').reset();
  } else {
    showMessage('applyMessage', res.data.message || 'Could not send the application', 'error');
  }
});

start();
