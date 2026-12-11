// Demo data for testing and for the discussion demo
// Run once with:  npm run seed
// All demo accounts use the password: Demo@2026
const bcrypt = require('bcrypt');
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
const { encrypt } = require('./utils/encryption');

async function seed() {
    try {
        // Make sure the tables exist (parents first)
        await db.query(createUserTable);
        await db.query(createPropertyTable);
        await db.query(createListingTable);
        await db.query(createApplicationTable);
        await db.query(createLeaseTable);
        await db.query(createRequestTable);
        await db.query(createAuthLogTable);

        const [existing] = await db.query(`SELECT ID FROM USERS WHERE EMAIL = ?`, ['omar@rentease.com']);
        if (existing.length > 0) {
            console.log('Demo data already exists. Nothing was added.');
            return;
        }

        const password = await bcrypt.hash('Demo@2026', 12);

        // Users
        const userQuery = `INSERT INTO USERS (USERNAME, EMAIL, PASSWORD, PHONE, ROLE) VALUES (?, ?, ?, ?, ?)`;
        const [omar] = await db.query(userQuery, ['omar hassan', 'omar@rentease.com', password, encrypt('01011112222'), 'landlord']);
        const [mona] = await db.query(userQuery, ['mona adel', 'mona@rentease.com', password, encrypt('01033334444'), 'landlord']);
        const [sara] = await db.query(userQuery, ['sara ali', 'sara@rentease.com', password, encrypt('01055556666'), 'tenant']);
        const [ali] = await db.query(userQuery, ['ali mahmoud', 'ali@rentease.com', password, encrypt('01077778888'), 'tenant']);

        // Properties
        const propertyQuery = `
            INSERT INTO PROPERTIES (LANDLORD_ID, TITLE, ADDRESS, CITY, PROPERTY_TYPE, BEDROOMS, BATHROOMS, AREA_SQM, DESCRIPTION)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `;
        const [flat] = await db.query(propertyQuery, [omar.insertId, 'Sunny Flat in Maadi', '12 Road 9, Maadi', 'Cairo', 'apartment', 2, 1, 110, 'Second floor, close to the metro.']);
        const [studio] = await db.query(propertyQuery, [omar.insertId, 'Modern Studio in Zamalek', '5 Ismail Mohamed St', 'Cairo', 'studio', 0, 1, 45, 'Fully furnished, Nile view.']);
        const [villa] = await db.query(propertyQuery, [mona.insertId, 'Family Villa', '20 North Coast Road', 'Alexandria', 'villa', 4, 3, 320, 'Private garden and parking.']);
        const [house] = await db.query(propertyQuery, [mona.insertId, 'Quiet House in Sheikh Zayed', '8 District 3', 'Giza', 'house', 3, 2, 200, null]);

        // Listings: two approved, one pending (for the admin approval demo), one approved then rented
        const listingQuery = `
            INSERT INTO LISTINGS (PROPERTY_ID, MONTHLY_RENT, AVAILABLE_FROM, DESCRIPTION, STATUS, REVIEWED_AT)
            VALUES (?, ?, ?, ?, ?, ?)
        `;
        const [flatListing] = await db.query(listingQuery, [flat.insertId, 12000, '2027-01-01', 'Furnished, includes parking.', 'rented', new Date()]);
        await db.query(listingQuery, [studio.insertId, 9500, '2027-02-01', 'Ideal for a student or young professional.', 'approved', new Date()]);
        await db.query(listingQuery, [villa.insertId, 45000, '2027-03-01', 'Summer and long-term rental.', 'approved', new Date()]);
        await db.query(listingQuery, [house.insertId, 22000, '2027-01-15', 'Close to schools.', 'pending', null]);

        // Sara's accepted application and her active lease on the flat
        const [application] = await db.query(
            `INSERT INTO APPLICATIONS (LISTING_ID, TENANT_ID, MESSAGE, STATUS) VALUES (?, ?, ?, 'accepted')`,
            [flatListing.insertId, sara.insertId, 'I work nearby and can move in on 1 January.']
        );
        await db.query(
            `INSERT INTO APPLICATIONS (LISTING_ID, TENANT_ID, MESSAGE, STATUS) VALUES (?, ?, ?, 'rejected')`,
            [flatListing.insertId, ali.insertId, 'Interested in a one-year lease.']
        );
        const [lease] = await db.query(
            `INSERT INTO LEASES (APPLICATION_ID, PROPERTY_ID, TENANT_ID, MONTHLY_RENT, START_DATE, END_DATE) VALUES (?, ?, ?, ?, ?, ?)`,
            [application.insertId, flat.insertId, sara.insertId, 12000, '2027-01-01', '2027-12-31']
        );

        // Maintenance requests on Sara's lease
        const requestQuery = `INSERT INTO MAINTENANCE_REQUESTS (LEASE_ID, TITLE, DESCRIPTION, PRIORITY, STATUS) VALUES (?, ?, ?, ?, ?)`;
        await db.query(requestQuery, [lease.insertId, 'Leaking kitchen sink', 'Water drips under the kitchen sink all day.', 'medium', 'in_progress']);
        await db.query(requestQuery, [lease.insertId, 'Door lock is stiff', 'The main door lock is hard to turn.', 'low', 'resolved']);

        console.log('Demo data added. Accounts (password Demo@2026):');
        console.log('  landlords: omar@rentease.com, mona@rentease.com');
        console.log('  tenants:   sara@rentease.com (has an active lease), ali@rentease.com');
    } catch (error) {
        console.error('Seed error:', error.message);
        process.exitCode = 1;
    } finally {
        await db.end();
    }
}

seed();
