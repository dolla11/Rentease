const { db } = require('../db');
const { isValidId } = require('../utils/validators');

const leaseSelect = `
    SELECT
        le.ID AS id,
        le.MONTHLY_RENT AS monthlyRent,
        DATE_FORMAT(le.START_DATE, '%Y-%m-%d') AS startDate,
        DATE_FORMAT(le.END_DATE, '%Y-%m-%d') AS endDate,
        le.STATUS AS status,
        p.ID AS propertyId,
        p.TITLE AS propertyTitle,
        p.ADDRESS AS address,
        p.CITY AS city,
        t.ID AS tenantId,
        t.USERNAME AS tenantName,
        t.EMAIL AS tenantEmail,
        lord.USERNAME AS landlordName
    FROM LEASES AS le
    INNER JOIN PROPERTIES AS p ON le.PROPERTY_ID = p.ID
    INNER JOIN USERS AS t ON le.TENANT_ID = t.ID
    INNER JOIN USERS AS lord ON p.LANDLORD_ID = lord.ID
`;

// GET /leases/mine  (tenant: active leases first)
const retrieveMyLeases = async (req, res) => {
    try {
        const query = leaseSelect + ` WHERE le.TENANT_ID = ? ORDER BY le.STATUS = 'active' DESC, le.START_DATE DESC`;
        const [leases] = await db.query(query, [req.user.id]);

        return res.status(200).json({
            status: "success",
            results: leases.length,
            data: leases
        });
    } catch (error) {
        return res.status(500).json({ message: "Database error" });
    }
};

// GET /leases  (landlord: leases on own properties, admin: all leases)
const retrieveLeases = async (req, res) => {
    try {
        let query = leaseSelect;
        const params = [];

        if (req.user.role === 'landlord') {
            query += ` WHERE p.LANDLORD_ID = ?`;
            params.push(req.user.id);
        }
        query += ` ORDER BY le.START_DATE DESC`;

        const [leases] = await db.query(query, params);

        return res.status(200).json({
            status: "success",
            results: leases.length,
            data: leases
        });
    } catch (error) {
        return res.status(500).json({ message: "Database error" });
    }
};

// PATCH /leases/:id/end  (landlord ends an active lease)
const endLease = async (req, res) => {
    if (!isValidId(req.params.id)) {
        return res.status(400).json({ message: "Invalid lease ID" });
    }

    const id = Number(req.params.id);

    try {
        const query = `
            SELECT le.STATUS, p.LANDLORD_ID
            FROM LEASES AS le
            INNER JOIN PROPERTIES AS p ON le.PROPERTY_ID = p.ID
            WHERE le.ID = ?
        `;
        const [leases] = await db.query(query, [id]);

        if (leases.length === 0) {
            return res.status(404).json({ message: "Lease not found" });
        }
        if (leases[0].LANDLORD_ID !== req.user.id) {
            return res.status(403).json({ message: "This lease is not on your property" });
        }
        if (leases[0].STATUS !== 'active') {
            return res.status(400).json({ message: "This lease has already ended" });
        }

        await db.query(`UPDATE LEASES SET STATUS = 'ended' WHERE ID = ?`, [id]);

        return res.status(200).json({
            message: "Lease ended successfully"
        });
    } catch (error) {
        return res.status(500).json({ message: "Database error" });
    }
};

module.exports = {
    retrieveMyLeases,
    retrieveLeases,
    endLease
};
