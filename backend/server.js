const https = require('https');
const http = require('http');
const fs = require('fs');
const path = require('path');
const { app } = require('./index.js');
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

    // HTTPS: the certificate and key are in the certs folder (not uploaded to GitHub)
    const httpsOptions = {
      key: fs.readFileSync(path.join(__dirname, 'certs', 'key.pem')),
      cert: fs.readFileSync(path.join(__dirname, 'certs', 'cert.pem'))
    };

    https.createServer(httpsOptions, app).listen(process.env.PORT, process.env.HOSTNAME, () => {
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
