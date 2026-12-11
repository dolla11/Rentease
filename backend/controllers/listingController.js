const { db } = require('../db');
const {
    cleanText,
    validateLength,
    validateNumber,
    validateDate,
    isValidId
} = require('../utils/validators');
const { notifyUser, notifyRole } = require('../utils/notifications');

// Listing columns joined with their property (INNER JOIN, Lab 7)
const listingSelect = `
    SELECT
        l.ID AS id,
        l.MONTHLY_RENT AS monthlyRent,
        DATE_FORMAT(l.AVAILABLE_FROM, '%Y-%m-%d') AS availableFrom,
        l.DESCRIPTION AS description,
        l.STATUS AS status,
        l.REJECT_REASON AS rejectReason,
        l.REVIEWED_AT AS reviewedAt,
        l.CREATED_AT AS createdAt,
        p.ID AS propertyId,
        p.TITLE AS propertyTitle,
        p.CITY AS city,
        p.ADDRESS AS address,
        p.PROPERTY_TYPE AS propertyType,
        p.BEDROOMS AS bedrooms,
        p.BATHROOMS AS bathrooms,
        p.AREA_SQM AS areaSqm,
        u.ID AS landlordId,
        u.USERNAME AS landlordName
    FROM LISTINGS AS l
    INNER JOIN PROPERTIES AS p ON l.PROPERTY_ID = p.ID
    INNER JOIN USERS AS u ON p.LANDLORD_ID = u.ID
`;

const validateListing = (body) => {
    return validateNumber(body.monthlyRent, 'Monthly rent', 1, 10000000, false)
        || validateDate(body.availableFrom, 'Available from')
        || (body.description && validateLength(body.description, 'Description', 0, 2000))
        || null;
};

// GET /listings  (public: approved listings only, with optional filters)
const retrieveApprovedListings = async (req, res) => {
    const { city, maxRent, bedrooms } = req.query;

    let query = listingSelect + ` WHERE l.STATUS = 'approved'`;
    const params = [];

    // Each filter adds a placeholder, never the raw value (SQL injection)
    if (city) {
        query += ` AND p.CITY = ?`;
        params.push(cleanText(String(city)));
    }
    if (maxRent) {
        const maxRentError = validateNumber(maxRent, 'maxRent', 1, 10000000, false);
        if (maxRentError) {
            return res.status(400).json({ message: maxRentError });
        }
        query += ` AND l.MONTHLY_RENT <= ?`;
        params.push(Number(maxRent));
    }
    if (bedrooms) {
        const bedroomsError = validateNumber(bedrooms, 'bedrooms', 0, 20, true);
        if (bedroomsError) {
            return res.status(400).json({ message: bedroomsError });
        }
        query += ` AND p.BEDROOMS >= ?`;
        params.push(Number(bedrooms));
    }

    query += ` ORDER BY l.CREATED_AT DESC`;

    try {
        const [listings] = await db.query(query, params);

        return res.status(200).json({
            status: "success",
            results: listings.length,
            data: listings
        });
    } catch (error) {
        return res.status(500).json({ message: "Database error" });
    }
};

// GET /listings/mine  (landlord: own listings with any status)
const retrieveMyListings = async (req, res) => {
    try {
        const query = listingSelect + ` WHERE p.LANDLORD_ID = ? ORDER BY l.CREATED_AT DESC`;
        const [listings] = await db.query(query, [req.user.id]);

        return res.status(200).json({
            status: "success",
            results: listings.length,
            data: listings
        });
    } catch (error) {
        return res.status(500).json({ message: "Database error" });
    }
};

// GET /listings/pending  (admin: listings waiting for approval, oldest first)
const retrievePendingListings = async (req, res) => {
    try {
        const query = listingSelect + ` WHERE l.STATUS = 'pending' ORDER BY l.CREATED_AT ASC`;
        const [listings] = await db.query(query);

        return res.status(200).json({
            status: "success",
            results: listings.length,
            data: listings
        });
    } catch (error) {
        return res.status(500).json({ message: "Database error" });
    }
};

// GET /listings/:id  (public: one approved listing)
const retrieveListingById = async (req, res) => {
    if (!isValidId(req.params.id)) {
        return res.status(400).json({ message: "Invalid listing ID" });
    }

    try {
        const query = listingSelect + ` WHERE l.ID = ? AND l.STATUS = 'approved'`;
        const [listings] = await db.query(query, [Number(req.params.id)]);

        if (listings.length === 0) {
            return res.status(404).json({ message: "Listing not found" });
        }

        return res.status(200).json({
            data: listings[0]
        });
    } catch (error) {
        return res.status(500).json({ message: "Database error" });
    }
};

// POST /listings  (landlord: new listing, waits for admin approval)
const createListing = async (req, res) => {
    const body = req.body || {};

    if (!isValidId(body.propertyId)) {
        return res.status(400).json({ message: "A valid propertyId is required" });
    }

    const validationError = validateListing(body);
    if (validationError) {
        return res.status(400).json({ message: validationError });
    }

    try {
        // The property must exist and belong to this landlord
        const [properties] = await db.query(
            `SELECT LANDLORD_ID FROM PROPERTIES WHERE ID = ?`,
            [Number(body.propertyId)]
        );

        if (properties.length === 0) {
            return res.status(404).json({ message: "Property not found" });
        }
        if (properties[0].LANDLORD_ID !== req.user.id) {
            return res.status(403).json({ message: "This property does not belong to you" });
        }

        const query = `
            INSERT INTO LISTINGS (PROPERTY_ID, MONTHLY_RENT, AVAILABLE_FROM, DESCRIPTION)
            VALUES (?, ?, ?, ?)
        `;
        const [result] = await db.query(query, [
            Number(body.propertyId),
            Number(body.monthlyRent),
            body.availableFrom,
            cleanText(body.description) || null
        ]);

        const [created] = await db.query(listingSelect + ` WHERE l.ID = ?`, [result.insertId]);

        // Tell every connected admin that a listing is waiting for review
        notifyRole('admin', { type: 'listing_pending', listingId: created[0].id, propertyTitle: created[0].propertyTitle });

        return res.status(201).json({
            message: "Listing created and sent for admin approval",
            data: created[0]
        });
    } catch (error) {
        return res.status(500).json({ message: "Database error" });
    }
};

// Finds a listing and its owner, used by update and delete
const findListingOwner = async (id) => {
    const query = `
        SELECT l.STATUS, p.LANDLORD_ID
        FROM LISTINGS AS l
        INNER JOIN PROPERTIES AS p ON l.PROPERTY_ID = p.ID
        WHERE l.ID = ?
    `;
    const [rows] = await db.query(query, [id]);
    return rows[0];
};

// PUT /listings/:id  (landlord: edit, then the listing is reviewed again)
const updateListing = async (req, res) => {
    if (!isValidId(req.params.id)) {
        return res.status(400).json({ message: "Invalid listing ID" });
    }

    const id = Number(req.params.id);
    const body = req.body || {};

    const validationError = validateListing(body);
    if (validationError) {
        return res.status(400).json({ message: validationError });
    }

    try {
        const listing = await findListingOwner(id);

        if (!listing) {
            return res.status(404).json({ message: "Listing not found" });
        }
        if (listing.LANDLORD_ID !== req.user.id) {
            return res.status(403).json({ message: "This listing does not belong to you" });
        }
        if (listing.STATUS === 'rented') {
            return res.status(400).json({ message: "A rented listing cannot be edited" });
        }

        const query = `
            UPDATE LISTINGS
            SET MONTHLY_RENT = ?, AVAILABLE_FROM = ?, DESCRIPTION = ?,
                STATUS = 'pending', REJECT_REASON = NULL, REVIEWED_BY = NULL, REVIEWED_AT = NULL
            WHERE ID = ?
        `;
        await db.query(query, [
            Number(body.monthlyRent),
            body.availableFrom,
            cleanText(body.description) || null,
            id
        ]);

        const [updated] = await db.query(listingSelect + ` WHERE l.ID = ?`, [id]);

        notifyRole('admin', { type: 'listing_pending', listingId: id, propertyTitle: updated[0].propertyTitle });

        return res.status(200).json({
            message: "Listing updated and sent for admin approval again",
            data: updated[0]
        });
    } catch (error) {
        return res.status(500).json({ message: "Database error" });
    }
};

// DELETE /listings/:id
const deleteListing = async (req, res) => {
    if (!isValidId(req.params.id)) {
        return res.status(400).json({ message: "Invalid listing ID" });
    }

    const id = Number(req.params.id);

    try {
        const listing = await findListingOwner(id);

        if (!listing) {
            return res.status(404).json({ message: "Listing not found" });
        }
        if (listing.LANDLORD_ID !== req.user.id) {
            return res.status(403).json({ message: "This listing does not belong to you" });
        }

        await db.query(`DELETE FROM LISTINGS WHERE ID = ?`, [id]);

        return res.status(200).json({
            message: "Listing deleted successfully"
        });
    } catch (error) {
        if (error.code === 'ER_ROW_IS_REFERENCED_2') {
            return res.status(409).json({
                message: "This listing has a lease and cannot be deleted"
            });
        }
        return res.status(500).json({ message: "Database error" });
    }
};

// PATCH /listings/:id/approve  (admin) - Use Case UC02
const approveListing = async (req, res) => {
    // Step 6 of UC02: the listing must exist and still be pending
    if (!isValidId(req.params.id)) {
        return res.status(400).json({ message: "Invalid listing ID" });
    }

    const id = Number(req.params.id);

    try {
        const [listings] = await db.query(`SELECT STATUS FROM LISTINGS WHERE ID = ?`, [id]);

        if (listings.length === 0) {
            return res.status(404).json({ message: "Listing not found" });
        }
        if (listings[0].STATUS !== 'pending') {
            return res.status(400).json({
                message: `This listing is already ${listings[0].STATUS}`
            });
        }

        // Step 7 of UC02: change the status and save who approved it and when
        const query = `
            UPDATE LISTINGS
            SET STATUS = 'approved', REJECT_REASON = NULL, REVIEWED_BY = ?, REVIEWED_AT = NOW()
            WHERE ID = ? AND STATUS = 'pending'
        `;
        await db.query(query, [req.user.id, id]);

        const [updated] = await db.query(listingSelect + ` WHERE l.ID = ?`, [id]);

        // Step 9 of UC02: the landlord is told the listing is now public
        notifyUser(updated[0].landlordId, { type: 'listing_reviewed', status: 'approved', propertyTitle: updated[0].propertyTitle });

        return res.status(200).json({
            message: "Listing approved successfully",
            data: updated[0]
        });
    } catch (error) {
        return res.status(500).json({ message: "Database error" });
    }
};

// PATCH /listings/:id/reject  (admin) - sub variation of UC02
const rejectListing = async (req, res) => {
    if (!isValidId(req.params.id)) {
        return res.status(400).json({ message: "Invalid listing ID" });
    }

    const id = Number(req.params.id);
    const { reason } = req.body || {};

    const reasonError = validateLength(reason, 'Reason', 5, 255);
    if (reasonError) {
        return res.status(400).json({ message: reasonError });
    }

    try {
        const [listings] = await db.query(`SELECT STATUS FROM LISTINGS WHERE ID = ?`, [id]);

        if (listings.length === 0) {
            return res.status(404).json({ message: "Listing not found" });
        }
        if (listings[0].STATUS !== 'pending') {
            return res.status(400).json({
                message: `This listing is already ${listings[0].STATUS}`
            });
        }

        const query = `
            UPDATE LISTINGS
            SET STATUS = 'rejected', REJECT_REASON = ?, REVIEWED_BY = ?, REVIEWED_AT = NOW()
            WHERE ID = ? AND STATUS = 'pending'
        `;
        await db.query(query, [cleanText(reason), req.user.id, id]);

        const [updated] = await db.query(listingSelect + ` WHERE l.ID = ?`, [id]);

        notifyUser(updated[0].landlordId, { type: 'listing_reviewed', status: 'rejected', propertyTitle: updated[0].propertyTitle });

        return res.status(200).json({
            message: "Listing rejected",
            data: updated[0]
        });
    } catch (error) {
        return res.status(500).json({ message: "Database error" });
    }
};

module.exports = {
    retrieveApprovedListings,
    retrieveMyListings,
    retrievePendingListings,
    retrieveListingById,
    createListing,
    updateListing,
    deleteListing,
    approveListing,
    rejectListing
};
