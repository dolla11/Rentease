// Login form (based on the base project's login.js)
renderNavbar(null);

document.getElementById("loginForm").addEventListener("submit", async (e) => {
  e.preventDefault();

  const email = document.getElementById("loginEmail").value.trim();
  const password = document.getElementById("loginPassword").value; // never trim passwords

  const emailErr = document.getElementById("loginEmailErr");
  const passErr = document.getElementById("loginPassErr");
  let valid = true;

  if (!email.includes("@")) {
    emailErr.innerText = "Invalid email format";
    valid = false;
  } else emailErr.innerText = "";

  if (!password) {
    passErr.innerText = "Password is required";
    valid = false;
  } else passErr.innerText = "";

  if (!valid) return;

  const res = await api("/auth/login", "POST", { email, password });

  if (res.ok) {
    window.location.href = "dashboard.html";
  } else {
    passErr.innerText = res.data.message || "Login failed";
  }
});
