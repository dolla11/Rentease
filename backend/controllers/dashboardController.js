const { db } = require('../db');

// GET /dashboard  - counts for the logged-in user's role
const getDashboard = async (req, res) => {
    try {
        let data = {};

        if (req.user.role === 'tenant') {
            const [rows] = await db.query(`
                SELECT
                    (SELECT COUNT(*) FROM APPLICATIONS WHERE TENANT_ID = ? AND STATUS = 'pending') AS pendingApplications,
                    (SELECT COUNT(*) FROM LEASES WHERE TENANT_ID = ? AND STATUS = 'active') AS activeLeases,
                    (SELECT COUNT(*) FROM MAINTENANCE_REQUESTS AS r
                        INNER JOIN LEASES AS le ON r.LEASE_ID = le.ID
                        WHERE le.TENANT_ID = ? AND r.STATUS <> 'resolved') AS openRequests
            `, [req.user.id, req.user.id, req.user.id]);
            data = rows[0];
        }

        if (req.user.role === 'landlord') {
            const [rows] = await db.query(`
                SELECT
                    (SELECT COUNT(*) FROM PROPERTIES WHERE LANDLORD_ID = ?) AS properties,
                    (SELECT COUNT(*) FROM LISTINGS AS l
                        INNER JOIN PROPERTIES AS p ON l.PROPERTY_ID = p.ID
                        WHERE p.LANDLORD_ID = ? AND l.STATUS = 'approved') AS activeListings,
                    (SELECT COUNT(*) FROM APPLICATIONS AS a
                        INNER JOIN LISTINGS AS l ON a.LISTING_ID = l.ID
                        INNER JOIN PROPERTIES AS p ON l.PROPERTY_ID = p.ID
                        WHERE p.LANDLORD_ID = ? AND a.STATUS = 'pending') AS pendingApplications,
                    (SELECT COUNT(*) FROM MAINTENANCE_REQUESTS AS r
                        INNER JOIN LEASES AS le ON r.LEASE_ID = le.ID
                        INNER JOIN PROPERTIES AS p ON le.PROPERTY_ID = p.ID
                        WHERE p.LANDLORD_ID = ? AND r.STATUS <> 'resolved') AS openRequests
            `, [req.user.id, req.user.id, req.user.id, req.user.id]);
            data = rows[0];
        }

        if (req.user.role === 'admin') {
            const [rows] = await db.query(`
                SELECT
                    (SELECT COUNT(*) FROM USERS) AS users,
                    (SELECT COUNT(*) FROM PROPERTIES) AS properties,
                    (SELECT COUNT(*) FROM LISTINGS WHERE STATUS = 'pending') AS pendingListings,
                    (SELECT COUNT(*) FROM MAINTENANCE_REQUESTS WHERE STATUS <> 'resolved') AS openRequests,
                    (SELECT COUNT(*) FROM AUTH_LOGS
                        WHERE EVENT = 'login_failed' AND CREATED_AT > NOW() - INTERVAL 1 DAY) AS failedLoginsToday
            `);
            data = rows[0];
        }

        return res.status(200).json({
            role: req.user.role,
            data: data
        });
    } catch (error) {
        return res.status(500).json({ message: "Database error" });
    }
};

module.exports = {
    getDashboard
};
