// Profile page: view and update own details (GET/PUT /auth/me, PUT /auth/me/password)

async function loadProfile() {
  const user = await requirePage();
  if (!user) return;

  document.getElementById('profileName').value = user.username;
  document.getElementById('profileEmail').value = user.email;
  document.getElementById('profilePhone').value = user.phone || '';
  document.getElementById('profileInfo').textContent =
    `${user.role} account, member since ${formatDate(user.createdAt)}`;
}

document.getElementById('profileForm').addEventListener('submit', async (e) => {
  e.preventDefault();

  const username = document.getElementById('profileName').value.trim();
  const phone = document.getElementById('profilePhone').value.trim();

  if (username.length < 2) {
    return showMessage('profileMessage', 'Name must be at least 2 characters', 'error');
  }
  if (phone && !/^\+?\d{7,15}$/.test(phone)) {
    return showMessage('profileMessage', 'Phone must be 7 to 15 digits', 'error');
  }

  const res = await api('/auth/me', 'PUT', { username, phone });

  if (res.ok) {
    showMessage('profileMessage', 'Profile updated successfully', 'success');
    renderNavbar(await getCurrentUser()); // show the new name in the navbar
  } else {
    showMessage('profileMessage', res.data.message || 'Update failed', 'error');
  }
});

document.getElementById('passwordForm').addEventListener('submit', async (e) => {
  e.preventDefault();

  const currentPassword = document.getElementById('currentPassword').value;
  const newPassword = document.getElementById('newPassword').value;

  const strong = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[\W_]).{8,}$/;
  if (!strong.test(newPassword)) {
    return showMessage('passwordMessage', 'New password needs 8+ chars with upper, lower, number and special character', 'error');
  }

  const res = await api('/auth/me/password', 'PUT', { currentPassword, newPassword });

  if (res.ok) {
    showMessage('passwordMessage', 'Password changed successfully', 'success');
    document.getElementById('passwordForm').reset();
  } else {
    showMessage('passwordMessage', res.data.message || 'Could not change the password', 'error');
  }
});

loadProfile();
