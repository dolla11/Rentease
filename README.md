# RentEase

RentEase is a web application for real estate and property management. Landlords add their properties and publish rental listings, tenants search the listings, apply for a rental and submit maintenance requests for the property they rent, and an admin approves listings, manages user accounts and monitors security through the login logs.

The project was built for the KH5041CMD The Internet and Web Technologies coursework. The backend is a REST API written in Node.js and Express, connected to a MySQL database. The frontend is plain HTML, CSS and JavaScript, served by the same HTTPS server. Users log in with a JWT stored in an HttpOnly, Secure, SameSite cookie, passwords are hashed with bcrypt, phone numbers are encrypted with AES-256, and every login attempt is logged with its IP address and time. All data between the frontend and the backend is JSON.

The app uses three protocols: HTTP (port 5080, which only redirects), HTTPS for every page and API call, and WebSockets over TLS (`wss://`) for live notifications, for example when a landlord changes the status of a tenant's maintenance request or when someone fails to log in.

## Project structure

```
rentease/
  backend/       Node.js + Express REST API (MVC: routes, controllers, middlewares, utils)
  backend/websocket/  Live notification server (WebSocket protocol, Node built-ins only)
  frontend/      HTML, CSS and JavaScript pages (public, tenant, landlord and admin)
  postman/       Postman collection for every API endpoint
```

## Third-party packages (plugins)

All packages below come from the module's base project and labs.

| Package | Used for |
| --- | --- |
| express | Web server, routing and middleware |
| mysql2 | Connecting to MySQL with a connection pool and `?` placeholders |
| bcrypt | Hashing passwords |
| jsonwebtoken | Creating and checking the login token (JWT) |
| cookie-parser | Reading the `jwt` cookie |
| cors | Allowing only the RentEase frontend to call the API with cookies |
| dotenv | Loading secrets from the `.env` file |
| express-rate-limit | Limiting login attempts (5 per 15 minutes per IP) |

Node's built-in `crypto`, `https`, `http`, `events` and `fs` modules are also used (no install needed). The WebSocket server is written with these built-in modules, so no WebSocket package is installed. The frontend uses no third-party libraries: the styling is plain CSS based on the module's base project, and the browser's built-in `fetch` and `WebSocket` are used.

## Steps to run

1. Install [Node.js](https://nodejs.org) and MySQL Server (with MySQL Workbench).
2. In MySQL Workbench, create the database:
   ```sql
   CREATE DATABASE IF NOT EXISTS rentease;
   ```
3. Open a terminal in the `backend` folder and install the packages:
   ```
   npm install
   ```
4. Copy `.env.example` to a new file called `.env` and fill in your MySQL username and password, a long `JWT_SECRET`, an `ENCRYPTION_KEY` and the first admin's email and password. Generate the encryption key with:
   ```
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```
5. Create the HTTPS certificate for local development (in Git Bash, inside the `backend` folder):
   ```
   mkdir certs
   openssl req -x509 -newkey rsa:2048 -nodes -keyout certs/key.pem -out certs/cert.pem -days 365 -subj "/CN=localhost"
   ```
6. (Optional) Add demo data: `npm run seed`. Every demo account uses the password `Demo@2026`.
7. Start the server: `npm start`. The tables are created automatically. Open **https://localhost:5000** in the browser (use `localhost`, not `127.0.0.1`). The browser warns about the self-signed certificate the first time: choose Advanced, then Proceed. Requests to `http://localhost:5080` are redirected to HTTPS.
8. Import `postman/RentEase.postman_collection.json` into Postman. In Postman settings, turn off **SSL certificate verification** because the local certificate is self-signed.

## Using a cloud database (optional)

The app can use a cloud MySQL database instead of the local one, for example a free Aiven for MySQL service:

1. Create the MySQL service on the provider's website and download its CA certificate into `backend/certs/ca.pem`.
2. In `.env`, set `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD` and `DB_NAME` to the values the provider shows, and set `DB_SSL_CA=certs/ca.pem` so the connection to the database is encrypted.
3. Run `npm start` (and `npm run seed` for demo data). The tables are created in the cloud database automatically.

## Main API routes

| Route | Purpose |
| --- | --- |
| `/auth` | Register, login, logout, own profile and password |
| `/users` | Admin only: manage users, view authentication logs |
| `/properties` | Landlord: manage own properties |
| `/listings` | Public search; landlord listings; admin approve or reject |
| `/applications` | Tenant applies; landlord accepts (creates a lease) or rejects |
| `/leases` | Tenant and landlord leases |
| `/requests` | Tenant maintenance requests; landlord status updates |
| `/dashboard` | Counts for the logged-in user's role |
| `wss://localhost:5000/ws` | Live notifications (WebSocket), same login cookie |

## Pages

| Page | Who | Purpose |
| --- | --- | --- |
| `index.html` | Everyone | Search approved rentals by city, rent and bedrooms |
| `listing.html` | Everyone | Listing details; tenants apply here |
| `login.html`, `signup.html` | Everyone | Log in or create a tenant or landlord account |
| `dashboard.html` | Logged in | Counts for the user's role and quick actions |
| `profile.html` | Logged in | Update name and phone, change password |
| `tenant.html` | Tenant | Maintenance requests (UC01), lease, applications |
| `landlord.html` | Landlord | Properties, listings, applications, leases, maintenance |
| `admin.html` | Admin | Approve listings (UC02), manage users, security logs |
