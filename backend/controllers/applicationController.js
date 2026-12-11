const { db } = require('../db');
const {
    cleanText,
    validateLength,
    validateDate,
    isValidId
} = require('../utils/validators');
const { notifyUser } = require('../utils/notifications');

const applicationSelect = `
    SELECT
        a.ID AS id,
        a.STATUS AS status,
        a.MESSAGE AS message,
        a.CREATED_AT AS createdAt,
        l.ID AS listingId,
        l.MONTHLY_RENT AS monthlyRent,
        p.ID AS propertyId,
        p.TITLE AS propertyTitle,
        p.CITY AS city,
        p.LANDLORD_ID AS landlordId,
        t.ID AS tenantId,
        t.USERNAME AS tenantName,
        t.EMAIL AS tenantEmail
    FROM APPLICATIONS AS a
    INNER JOIN LISTINGS AS l ON a.LISTING_ID = l.ID
    INNER JOIN PROPERTIES AS p ON l.PROPERTY_ID = p.ID
    INNER JOIN USERS AS t ON a.TENANT_ID = t.ID
`;

// POST /applications  (tenant applies for an approved listing)
const createApplication = async (req, res) => {
    const { listingId, message } = req.body || {};

    if (!isValidId(listingId)) {
        return res.status(400).json({ message: "A valid listingId is required" });
    }
    if (message) {
        const messageError = validateLength(message, 'Message', 0, 500);
        if (messageError) {
            return res.status(400).json({ message: messageError });
        }
    }

    try {
        const [listings] = await db.query(`SELECT STATUS FROM LISTINGS WHERE ID = ?`, [Number(listingId)]);

        if (listings.length === 0 || listings[0].STATUS !== 'approved') {
            return res.status(404).json({ message: "Listing not found or not available" });
        }

        const query = `INSERT INTO APPLICATIONS (LISTING_ID, TENANT_ID, MESSAGE) VALUES (?, ?, ?)`;
        const [result] = await db.query(query, [Number(listingId), req.user.id, cleanText(message) || null]);

        const [created] = await db.query(applicationSelect + ` WHERE a.ID = ?`, [result.insertId]);

        notifyUser(created[0].landlordId, {
            type: 'new_application',
            applicationId: created[0].id,
            propertyTitle: created[0].propertyTitle
        });

        return res.status(201).json({
            message: "Application sent successfully",
            data: created[0]
        });
    } catch (error) {
        // UNIQUE (LISTING_ID, TENANT_ID): one application per listing
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                message: "You have already applied to this listing"
            });
        }
        return res.status(500).json({ message: "Database error" });
    }
};

// GET /applications/mine  (tenant)
const retrieveMyApplications = async (req, res) => {
    try {
        const query = applicationSelect + ` WHERE a.TENANT_ID = ? ORDER BY a.CREATED_AT DESC`;
        const [applications] = await db.query(query, [req.user.id]);

        return res.status(200).json({
            status: "success",
            results: applications.length,
            data: applications
        });
    } catch (error) {
        return res.status(500).json({ message: "Database error" });
    }
};

// GET /applications/received  (landlord: applications for own listings)
const retrieveReceivedApplications = async (req, res) => {
    try {
        const query = applicationSelect + ` WHERE p.LANDLORD_ID = ? ORDER BY a.CREATED_AT DESC`;
        const [applications] = await db.query(query, [req.user.id]);

        return res.status(200).json({
            status: "success",
            results: applications.length,
            data: applications
        });
    } catch (error) {
        return res.status(500).json({ message: "Database error" });
    }
};

// Finds an application with its listing and owner
const findApplication = async (connection, id) => {
    const query = `
        SELECT a.ID, a.STATUS, a.TENANT_ID, a.LISTING_ID,
               l.MONTHLY_RENT, l.STATUS AS LISTING_STATUS,
               p.ID AS PROPERTY_ID, p.LANDLORD_ID
        FROM APPLICATIONS AS a
        INNER JOIN LISTINGS AS l ON a.LISTING_ID = l.ID
        INNER JOIN PROPERTIES AS p ON l.PROPERTY_ID = p.ID
        WHERE a.ID = ?
    `;
    const [rows] = await connection.query(query, [id]);
    return rows[0];
};

// PATCH /applications/:id/accept  (landlord)
// Accepting creates a lease, so all steps run in ONE transaction:
// if any step fails, everything is rolled back
const acceptApplication = async (req, res) => {
    if (!isValidId(req.params.id)) {
        return res.status(400).json({ message: "Invalid application ID" });
    }

    const id = Number(req.params.id);
    const { startDate, endDate } = req.body || {};

    const dateError = validateDate(startDate, 'startDate') || validateDate(endDate, 'endDate');
    if (dateError) {
        return res.status(400).json({ message: dateError });
    }
    if (endDate <= startDate) {
        return res.status(400).json({ message: "endDate must be after startDate" });
    }

    const connection = await db.getConnection();

    try {
        await connection.beginTransaction();

        const application = await findApplication(connection, id);

        if (!application) {
            await connection.rollback();
            return res.status(404).json({ message: "Application not found" });
        }
        if (application.LANDLORD_ID !== req.user.id) {
            await connection.rollback();
            return res.status(403).json({ message: "This application is not for your listing" });
        }
        if (application.STATUS !== 'pending' || application.LISTING_STATUS !== 'approved') {
            await connection.rollback();
            return res.status(400).json({ message: "This application can no longer be accepted" });
        }

        // 1. Accept this application
        await connection.query(`UPDATE APPLICATIONS SET STATUS = 'accepted' WHERE ID = ?`, [id]);

        // 2. Create the lease
        const leaseQuery = `
            INSERT INTO LEASES (APPLICATION_ID, PROPERTY_ID, TENANT_ID, MONTHLY_RENT, START_DATE, END_DATE)
            VALUES (?, ?, ?, ?, ?, ?)
        `;
        const [leaseResult] = await connection.query(leaseQuery, [
            id,
            application.PROPERTY_ID,
            application.TENANT_ID,
            application.MONTHLY_RENT,
            startDate,
            endDate
        ]);

        // 3. The listing is now rented, so it leaves the public list
        await connection.query(`UPDATE LISTINGS SET STATUS = 'rented' WHERE ID = ?`, [application.LISTING_ID]);

        // 4. Reject the other pending applications for the same listing
        const [others] = await connection.query(
            `SELECT TENANT_ID FROM APPLICATIONS WHERE LISTING_ID = ? AND ID <> ? AND STATUS = 'pending'`,
            [application.LISTING_ID, id]
        );
        await connection.query(
            `UPDATE APPLICATIONS SET STATUS = 'rejected' WHERE LISTING_ID = ? AND ID <> ? AND STATUS = 'pending'`,
            [application.LISTING_ID, id]
        );

        await connection.commit();

        // Live notifications only after the commit succeeded
        const [titleRows] = await db.query(`SELECT TITLE FROM PROPERTIES WHERE ID = ?`, [application.PROPERTY_ID]);
        const propertyTitle = titleRows.length ? titleRows[0].TITLE : 'the property';
        notifyUser(application.TENANT_ID, { type: 'application_status', status: 'accepted', propertyTitle: propertyTitle });
        others.forEach((other) => {
            notifyUser(other.TENANT_ID, { type: 'application_status', status: 'rejected', propertyTitle: propertyTitle });
        });

        return res.status(200).json({
            message: "Application accepted and lease created",
            data: {
                applicationId: id,
                leaseId: leaseResult.insertId,
                startDate: startDate,
                endDate: endDate
            }
        });
    } catch (error) {
        await connection.rollback();
        return res.status(500).json({ message: "Database error" });
    } finally {
        connection.release(); // always give the connection back to the pool
    }
};

// PATCH /applications/:id/reject  (landlord)
const rejectApplication = async (req, res) => {
    if (!isValidId(req.params.id)) {
        return res.status(400).json({ message: "Invalid application ID" });
    }

    const id = Number(req.params.id);

    try {
        const application = await findApplication(db, id);

        if (!application) {
            return res.status(404).json({ message: "Application not found" });
        }
        if (application.LANDLORD_ID !== req.user.id) {
            return res.status(403).json({ message: "This application is not for your listing" });
        }
        if (application.STATUS !== 'pending') {
            return res.status(400).json({ message: `This application is already ${application.STATUS}` });
        }

        await db.query(`UPDATE APPLICATIONS SET STATUS = 'rejected' WHERE ID = ?`, [id]);

        const [titleRows] = await db.query(`SELECT TITLE FROM PROPERTIES WHERE ID = ?`, [application.PROPERTY_ID]);
        notifyUser(application.TENANT_ID, {
            type: 'application_status',
            status: 'rejected',
            propertyTitle: titleRows.length ? titleRows[0].TITLE : 'the property'
        });

        return res.status(200).json({
            message: "Application rejected"
        });
    } catch (error) {
        return res.status(500).json({ message: "Database error" });
    }
};

module.exports = {
    createApplication,
    retrieveMyApplications,
    retrieveReceivedApplications,
    acceptApplication,
    rejectApplication
};
