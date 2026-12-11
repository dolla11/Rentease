// Home page: public list of approved listings with search filters
const result = document.getElementById('result');
const listingsError = document.getElementById('listingsError');

async function getListings() {
  result.innerHTML = '<p class="placeholder">Loading rentals...</p>';
  listingsError.textContent = '';

  // Build the query string only from the filters the user filled in
  const params = new URLSearchParams();
  const city = document.getElementById('filterCity').value.trim();
  const maxRent = document.getElementById('filterMaxRent').value;
  const bedrooms = document.getElementById('filterBedrooms').value;

  if (city) params.append('city', city);
  if (maxRent) params.append('maxRent', maxRent);
  if (bedrooms) params.append('bedrooms', bedrooms);

  const query = params.toString() ? `?${params.toString()}` : '';
  const res = await api(`/listings${query}`);

  if (!res.ok) {
    result.innerHTML = '';
    listingsError.textContent = res.data.message || 'Failed to load listings';
    return;
  }

  if (res.data.data.length === 0) {
    result.innerHTML = '<p class="placeholder">No rentals match your search.</p>';
    return;
  }

  result.innerHTML = '';

  res.data.data.forEach((listing) => {
    const card = document.createElement('div');
    card.className = 'card';
    card.innerHTML = `
      <h3>${esc(listing.propertyTitle)}</h3>
      <p><strong>${esc(listing.city)}</strong> &middot; ${esc(listing.propertyType)}</p>
      <p>${esc(listing.bedrooms)} bedrooms &middot; ${esc(listing.bathrooms)} bathrooms &middot; ${esc(listing.areaSqm)} m&sup2;</p>
      <p>Available from ${esc(formatDate(listing.availableFrom))}</p>
      <p class="price">${esc(formatMoney(listing.monthlyRent))} <small>/ month</small></p>
      <a class="btn btn-small" href="listing.html?id=${encodeURIComponent(listing.id)}">View details</a>
    `;
    result.appendChild(card);
  });
}

document.getElementById('filterForm').addEventListener('submit', (e) => {
  e.preventDefault();
  getListings();
});

document.getElementById('clearFilters').addEventListener('click', () => {
  document.getElementById('filterForm').reset();
  getListings();
});

// Show the navbar for a visitor or a logged-in user, then load the listings
getCurrentUser().then(renderNavbar);
getListings();
