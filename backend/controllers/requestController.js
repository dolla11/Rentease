const { db } = require('../db');
const {
    cleanText,
    validateLength,
    validateEnum,
    isValidId
} = require('../utils/validators');
const { notifyUser } = require('../utils/notifications');

const PRIORITIES = ['low', 'medium', 'high'];
const NEW_STATUSES = ['in_progress', 'resolved'];

const requestSelect = `
    SELECT
        r.ID AS id,
        r.TITLE AS title,
        r.DESCRIPTION AS description,
        r.PRIORITY AS priority,
        r.STATUS AS status,
        r.CREATED_AT AS createdAt,
        r.UPDATED_AT AS updatedAt,
        le.ID AS leaseId,
        p.ID AS propertyId,
        p.TITLE AS propertyTitle,
        p.ADDRESS AS address,
        p.LANDLORD_ID AS landlordId,
        t.ID AS tenantId,
        t.USERNAME AS tenantName
    FROM MAINTENANCE_REQUESTS AS r
    INNER JOIN LEASES AS le ON r.LEASE_ID = le.ID
    INNER JOIN PROPERTIES AS p ON le.PROPERTY_ID = p.ID
    INNER JOIN USERS AS t ON le.TENANT_ID = t.ID
`;

// POST /requests  (tenant) - Use Case UC01: Submit Maintenance Request
const createRequest = async (req, res) => {
    const { title, description, priority } = req.body || {};
    const cleanPriority = priority || 'medium';

    // Step 6 of UC01: validate the input
    const validationError = validateLength(title, 'Title', 3, 100)
        || validateLength(description, 'Description', 10, 1000)
        || validateEnum(cleanPriority, 'Priority', PRIORITIES);

    if (validationError) {
        return res.status(400).json({ message: validationError });
    }

    try {
        // Extension 5b of UC01: the tenant must have an active lease
        const leaseQuery = `
            SELECT ID FROM LEASES
            WHERE TENANT_ID = ? AND STATUS = 'active'
            ORDER BY START_DATE DESC
            LIMIT 1
        `;
        const [leases] = await db.query(leaseQuery, [req.user.id]);

        if (leases.length === 0) {
            return res.status(403).json({
                message: "You have no active lease"
            });
        }

        // Step 7 of UC01: save the request with the status 'pending'
        const query = `
            INSERT INTO MAINTENANCE_REQUESTS (LEASE_ID, TITLE, DESCRIPTION, PRIORITY)
            VALUES (?, ?, ?, ?)
        `;
        const [result] = await db.query(query, [
            leases[0].ID,
            cleanText(title),
            cleanText(description),
            cleanPriority
        ]);

        const [created] = await db.query(requestSelect + ` WHERE r.ID = ?`, [result.insertId]);

        // Step 9 of UC01: the landlord sees the new request (live, over the WebSocket)
        notifyUser(created[0].landlordId, {
            type: 'new_request',
            requestId: created[0].id,
            title: created[0].title,
            priority: created[0].priority,
            propertyTitle: created[0].propertyTitle
        });

        // Step 8 of UC01: success message and the new request
        return res.status(201).json({
            message: "Request submitted successfully",
            data: created[0]
        });
    } catch (error) {
        // Extension 7a of UC01
        return res.status(500).json({
            message: "Something went wrong, try again"
        });
    }
};

// GET /requests/mine  (tenant: own requests)
const retrieveMyRequests = async (req, res) => {
    try {
        const query = requestSelect + ` WHERE le.TENANT_ID = ? ORDER BY r.CREATED_AT DESC`;
        const [requests] = await db.query(query, [req.user.id]);

        return res.status(200).json({
            status: "success",
            results: requests.length,
            data: requests
        });
    } catch (error) {
        return res.status(500).json({ message: "Database error" });
    }
};

// GET /requests  (landlord: requests on own properties, admin: all)
// Optional filter: ?status=pending
const retrieveRequests = async (req, res) => {
    let query = requestSelect;
    const conditions = [];
    const params = [];

    if (req.user.role === 'landlord') {
        conditions.push(`p.LANDLORD_ID = ?`);
        params.push(req.user.id);
    }

    if (req.query.status) {
        const statusError = validateEnum(req.query.status, 'status', ['pending', 'in_progress', 'resolved']);
        if (statusError) {
            return res.status(400).json({ message: statusError });
        }
        conditions.push(`r.STATUS = ?`);
        params.push(req.query.status);
    }

    if (conditions.length > 0) {
        query += ` WHERE ` + conditions.join(' AND ');
    }
    query += ` ORDER BY r.CREATED_AT DESC`;

    try {
        const [requests] = await db.query(query, params);

        return res.status(200).json({
            status: "success",
            results: requests.length,
            data: requests
        });
    } catch (error) {
        return res.status(500).json({ message: "Database error" });
    }
};

// PATCH /requests/:id/status  (landlord) - sub variation 2 of UC01
const updateRequestStatus = async (req, res) => {
    if (!isValidId(req.params.id)) {
        return res.status(400).json({ message: "Invalid request ID" });
    }

    const id = Number(req.params.id);
    const { status } = req.body || {};

    const statusError = validateEnum(status, 'Status', NEW_STATUSES);
    if (statusError) {
        return res.status(400).json({ message: statusError });
    }

    try {
        const query = `
            SELECT r.STATUS, p.LANDLORD_ID
            FROM MAINTENANCE_REQUESTS AS r
            INNER JOIN LEASES AS le ON r.LEASE_ID = le.ID
            INNER JOIN PROPERTIES AS p ON le.PROPERTY_ID = p.ID
            WHERE r.ID = ?
        `;
        const [requests] = await db.query(query, [id]);

        if (requests.length === 0) {
            return res.status(404).json({ message: "Request not found" });
        }
        if (requests[0].LANDLORD_ID !== req.user.id) {
            return res.status(403).json({ message: "This request is not on your property" });
        }
        if (requests[0].STATUS === 'resolved') {
            return res.status(400).json({ message: "This request is already resolved" });
        }

        await db.query(`UPDATE MAINTENANCE_REQUESTS SET STATUS = ? WHERE ID = ?`, [status, id]);

        const [updated] = await db.query(requestSelect + ` WHERE r.ID = ?`, [id]);

        // Tell the tenant straight away (sub variation 2 of UC01)
        notifyUser(updated[0].tenantId, {
            type: 'request_status',
            requestId: id,
            title: updated[0].title,
            status: status
        });

        return res.status(200).json({
            message: "Request status updated",
            data: updated[0]
        });
    } catch (error) {
        return res.status(500).json({ message: "Database error" });
    }
};

module.exports = {
    createRequest,
    retrieveMyRequests,
    retrieveRequests,
    updateRequestStatus
};
