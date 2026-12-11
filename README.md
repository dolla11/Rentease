# RentEase

RentEase is a web application for real estate and property management. Landlords add their properties and publish rental listings, tenants search the listings, apply for a rental and submit maintenance requests for the property they rent, and an admin approves listings, manages user accounts and monitors security through the login logs.

The project was built for the KH5041CMD The Internet and Web Technologies coursework. The backend is a REST API written in Node.js and Express, connected to a MySQL database. Users log in with a JWT stored in an HttpOnly, Secure, SameSite cookie, passwords are hashed with bcrypt, phone numbers are encrypted with AES-256, and every login attempt is logged with its IP address and time. All data between the frontend and the backend is JSON.

## Project structure

```
rentease/
  backend/       Node.js + Express REST API (MVC: routes, controllers, middlewares, utils)
  frontend/      HTML, CSS and JavaScript pages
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

Node's built-in `crypto`, `https`, `http` and `events` modules are also used (no install needed).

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
7. Start the server: `npm start`. The tables are created automatically, and the API runs at `https://localhost:5000` (requests to `http://localhost:5080` are redirected to HTTPS).
8. Import `postman/RentEase.postman_collection.json` into Postman. In Postman settings, turn off **SSL certificate verification** because the local certificate is self-signed.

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
