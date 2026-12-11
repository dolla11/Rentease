const https = require('https');
const http = require('http');
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcrypt');
const { app } = require('./index.js');
const { attachLiveServer } = require('./websocket/liveServer');
const {
  db,
  createUserTable,
  createPropertyTable,
  createListingTable,
  createApplicationTable,
  createLeaseTable,
  createRequestTable,
  createAuthLogTable
} = require('./db.js');
const dotenv = require('dotenv');
dotenv.config();

// Creates the first admin account from .env, only if no admin exists yet.
// Public sign up can only create tenants and landlords.
async function createDefaultAdmin() {
  const [admins] = await db.query(`SELECT ID FROM USERS WHERE ROLE = 'admin' LIMIT 1`);

  if (admins.length > 0 || !process.env.ADMIN_EMAIL || !process.env.ADMIN_PASSWORD) {
    return;
  }

  const hashedPassword = await bcrypt.hash(process.env.ADMIN_PASSWORD, 12);
  const query = `INSERT INTO USERS (USERNAME, EMAIL, PASSWORD, ROLE) VALUES (?, ?, ?, 'admin')`;
  await db.query(query, ['admin', process.env.ADMIN_EMAIL.trim().toLowerCase(), hashedPassword]);

  console.log('Default admin account created.');
}

async function startServer() {
  try {
    await db.query(createUserTable);
    console.log('Users table created or already exists.');

    await db.query(createPropertyTable);
    console.log('Properties table created or already exists.');

    await db.query(createListingTable);
    console.log('Listings table created or already exists.');

    await db.query(createApplicationTable);
    console.log('Applications table created or already exists.');

    await db.query(createLeaseTable);
    console.log('Leases table created or already exists.');

    await db.query(createRequestTable);
    console.log('Maintenance requests table created or already exists.');

    await db.query(createAuthLogTable);
    console.log('Auth logs table created or already exists.');

    await createDefaultAdmin();

    // HTTPS: the certificate and key are in the certs folder (not uploaded to GitHub)
    const httpsOptions = {
      key: fs.readFileSync(path.join(__dirname, 'certs', 'key.pem')),
      cert: fs.readFileSync(path.join(__dirname, 'certs', 'cert.pem'))
    };

    const httpsServer = https.createServer(httpsOptions, app);

    // WebSockets run on the same HTTPS server (wss://localhost:5000/ws)
    attachLiveServer(httpsServer);

    httpsServer.listen(process.env.PORT, process.env.HOSTNAME, () => {
      console.log(`Secure server is running at https://${process.env.HOSTNAME}:${process.env.PORT}`);
    });

    // HTTP: a small server (like Lab 4.1) that only redirects every request to HTTPS
    http.createServer((req, res) => {
      res.writeHead(301, {
        Location: `https://${process.env.HOSTNAME}:${process.env.PORT}${req.url}`
      });
      res.end();
    }).listen(process.env.HTTP_PORT, process.env.HOSTNAME, () => {
      console.log(`HTTP redirect server is running at http://${process.env.HOSTNAME}:${process.env.HTTP_PORT}`);
    });

  } catch (error) {
    console.error('Error initializing the server:', error);
    process.exitCode = 1;
    await db.end();
  }
}

startServer();
