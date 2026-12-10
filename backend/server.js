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

    app.listen(process.env.PORT, process.env.HOSTNAME, () => {
      console.log(`Server is running at http://${process.env.HOSTNAME}:${process.env.PORT}`);
    });
  } catch (error) {
    console.error('Error initializing the database:', error);
    process.exitCode = 1;
    await db.end();
  }
}

startServer();
