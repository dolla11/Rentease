// Sign up form (based on the base project's signup.js)
renderNavbar(null);

document.getElementById("signupForm").addEventListener("submit", async (e) => {
  e.preventDefault();

  const role = document.getElementById("signupRole").value;
  const name = document.getElementById("signupName").value.trim();
  const email = document.getElementById("signupEmail").value.trim();
  const phone = document.getElementById("signupPhone").value.trim();
  const password = document.getElementById("signupPassword").value; // never trim passwords

  const nameErr = document.getElementById("nameErr");
  const emailErr = document.getElementById("signupEmailErr");
  const phoneErr = document.getElementById("phoneErr");
  const passErr = document.getElementById("signupPassErr");
  let valid = true;

  if (name.length < 2) {
    nameErr.innerText = "Name too short";
    valid = false;
  } else nameErr.innerText = "";

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    emailErr.innerText = "Invalid email";
    valid = false;
  } else emailErr.innerText = "";

  // Same rule as the backend: 7 to 15 digits, optional +
  if (phone && !/^\+?\d{7,15}$/.test(phone)) {
    phoneErr.innerText = "Phone must be 7 to 15 digits";
    valid = false;
  } else phoneErr.innerText = "";

  // Same rule as the backend: 8+ chars, upper, lower, number, special
  const strong = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[\W_]).{8,}$/;
  if (!strong.test(password)) {
    passErr.innerText = "8+ chars with upper, lower, number and special character";
    valid = false;
  } else passErr.innerText = "";

  if (!valid) return;

  // backend expects "username", not "name"
  const body = { username: name, email, password, role };
  if (phone) body.phone = phone;

  const res = await api("/auth/register", "POST", body);

  if (res.ok) {
    // backend already set the login cookie
    window.location.href = "dashboard.html";
  } else {
    passErr.innerText = res.data.message || "Signup failed";
  }
});
