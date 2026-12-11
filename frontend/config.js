// The frontend is served by the backend itself (same HTTPS origin),
// so the API address is the page's own address: https://localhost:5000
// This keeps the Secure + SameSite=Strict login cookie working.
const API = window.location.origin;

// Escape text before putting it in innerHTML (prevents XSS)
function esc(value) {
  const d = document.createElement('div');
  d.textContent = value ?? '';
  return d.innerHTML;
}
