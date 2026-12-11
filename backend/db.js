const mysql = require("mysql2/promise");
const fs = require("fs");
const dotenv = require("dotenv");
dotenv.config();

// One connection pool for the whole app (Lab 6.1 / Lecture 8)
const db = mysql.createPool({
    host: process.env.DB_HOST || "localhost",
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    connectionLimit: 10,
    // A cloud database (for example Aiven MySQL) needs an encrypted connection.
    // DB_SSL_CA is the path to the provider's CA certificate (empty for local MySQL).
    ssl: process.env.DB_SSL_CA
        ? { ca: fs.readFileSync(process.env.DB_SSL_CA), rejectUnauthorized: true }
        : undefined
}); // configs

// Tables are created in this order: parents first, children after,
// because a FOREIGN KEY can only point to a table that already exists

// Create User Table
const createUserTable = `CREATE TABLE IF NOT EXISTS USERS (
        ID INT AUTO_INCREMENT PRIMARY KEY,
        USERNAME VARCHAR(50) NOT NULL,
        EMAIL VARCHAR(255) UNIQUE NOT NULL,
        PASSWORD VARCHAR(255) NOT NULL,
        PHONE VARCHAR(255) NULL,
        ROLE ENUM('tenant', 'landlord', 'admin') NOT NULL DEFAULT 'tenant',
        IS_BLOCKED BOOLEAN NOT NULL DEFAULT FALSE,
        CREATED_AT TIMESTAMP DEFAULT CURRENT_TIMESTAMP
)`;

const createPropertyTable = `CREATE TABLE IF NOT EXISTS PROPERTIES (
        ID INT AUTO_INCREMENT PRIMARY KEY,
        LANDLORD_ID INT NOT NULL,
        TITLE VARCHAR(100) NOT NULL,
        ADDRESS VARCHAR(255) NOT NULL,
        CITY VARCHAR(100) NOT NULL,
        PROPERTY_TYPE ENUM('apartment', 'house', 'studio', 'villa') NOT NULL,
        BEDROOMS INT NOT NULL CHECK (BEDROOMS BETWEEN 0 AND 20),
        BATHROOMS INT NOT NULL CHECK (BATHROOMS BETWEEN 0 AND 20),
        AREA_SQM DECIMAL(8,2) NOT NULL CHECK (AREA_SQM > 0),
        DESCRIPTION TEXT NULL,
        CREATED_AT TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (LANDLORD_ID) REFERENCES USERS(ID) ON DELETE CASCADE
)`;

const createListingTable = `CREATE TABLE IF NOT EXISTS LISTINGS (
        ID INT AUTO_INCREMENT PRIMARY KEY,
        PROPERTY_ID INT NOT NULL,
        MONTHLY_RENT DECIMAL(10,2) NOT NULL CHECK (MONTHLY_RENT > 0),
        AVAILABLE_FROM DATE NOT NULL,
        DESCRIPTION TEXT NULL,
        STATUS ENUM('pending', 'approved', 'rejected', 'rented') NOT NULL DEFAULT 'pending',
        REJECT_REASON VARCHAR(255) NULL,
        REVIEWED_BY INT NULL,
        REVIEWED_AT DATETIME NULL,
        CREATED_AT TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (PROPERTY_ID) REFERENCES PROPERTIES(ID) ON DELETE CASCADE,
        FOREIGN KEY (REVIEWED_BY) REFERENCES USERS(ID) ON DELETE SET NULL
)`;

const createApplicationTable = `CREATE TABLE IF NOT EXISTS APPLICATIONS (
        ID INT AUTO_INCREMENT PRIMARY KEY,
        LISTING_ID INT NOT NULL,
        TENANT_ID INT NOT NULL,
        MESSAGE VARCHAR(500) NULL,
        STATUS ENUM('pending', 'accepted', 'rejected') NOT NULL DEFAULT 'pending',
        CREATED_AT TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (LISTING_ID) REFERENCES LISTINGS(ID) ON DELETE CASCADE,
        FOREIGN KEY (TENANT_ID) REFERENCES USERS(ID) ON DELETE CASCADE,
        UNIQUE (LISTING_ID, TENANT_ID)
)`;

const createLeaseTable = `CREATE TABLE IF NOT EXISTS LEASES (
        ID INT AUTO_INCREMENT PRIMARY KEY,
        APPLICATION_ID INT NOT NULL UNIQUE,
        PROPERTY_ID INT NOT NULL,
        TENANT_ID INT NOT NULL,
        MONTHLY_RENT DECIMAL(10,2) NOT NULL CHECK (MONTHLY_RENT > 0),
        START_DATE DATE NOT NULL,
        END_DATE DATE NOT NULL,
        STATUS ENUM('active', 'ended') NOT NULL DEFAULT 'active',
        CREATED_AT TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        CHECK (END_DATE > START_DATE),
        FOREIGN KEY (APPLICATION_ID) REFERENCES APPLICATIONS(ID) ON DELETE RESTRICT,
        FOREIGN KEY (PROPERTY_ID) REFERENCES PROPERTIES(ID) ON DELETE RESTRICT,
        FOREIGN KEY (TENANT_ID) REFERENCES USERS(ID) ON DELETE RESTRICT
)`;

const createRequestTable = `CREATE TABLE IF NOT EXISTS MAINTENANCE_REQUESTS (
        ID INT AUTO_INCREMENT PRIMARY KEY,
        LEASE_ID INT NOT NULL,
        TITLE VARCHAR(100) NOT NULL,
        DESCRIPTION TEXT NOT NULL,
        PRIORITY ENUM('low', 'medium', 'high') NOT NULL DEFAULT 'medium',
        STATUS ENUM('pending', 'in_progress', 'resolved') NOT NULL DEFAULT 'pending',
        CREATED_AT TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UPDATED_AT TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (LEASE_ID) REFERENCES LEASES(ID) ON DELETE CASCADE
)`;

const createAuthLogTable = `CREATE TABLE IF NOT EXISTS AUTH_LOGS (
        ID INT AUTO_INCREMENT PRIMARY KEY,
        USER_ID INT NULL,
        EMAIL VARCHAR(255) NOT NULL,
        EVENT ENUM('signup', 'login_success', 'login_failed', 'login_blocked', 'logout') NOT NULL,
        IP_ADDRESS VARCHAR(45) NOT NULL,
        USER_AGENT VARCHAR(255) NULL,
        CREATED_AT TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (USER_ID) REFERENCES USERS(ID) ON DELETE SET NULL
)`;

module.exports = {
    db,
    createUserTable,
    createPropertyTable,
    createListingTable,
    createApplicationTable,
    createLeaseTable,
    createRequestTable,
    createAuthLogTable
};