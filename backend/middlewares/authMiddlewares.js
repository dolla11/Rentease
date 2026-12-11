const jwt = require('jsonwebtoken');
const { db } = require('../db');
const { clearCookieOptions } = require('../utils/cookieOptions');
const { getFingerprint } = require('../utils/fingerprint');

// Checks that the request has a valid JWT cookie (authentication)
const verifyToken = async (req, res, next) => {
    const token = req.cookies.jwt;

    if (!token) {
        return res.status(401).json({
            message: "Authentication required: No token provided"
        });
    }

    let decoded;
    try {
        decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch (error) {
        return res.status(401).json({
            message: "Invalid or expired token"
        });
    }

    // BONUS: Token behaviour - the token only works from the browser,
    // computer and website it was created for
    if (decoded.fp !== getFingerprint(req)) {
        return res.status(401).json({
            message: "This token belongs to another browser"
        });
    }

    try {
        // Read the role from the database, not only from the token,
        // so a blocked user or a changed role takes effect immediately
        const query = `SELECT ID, ROLE, IS_BLOCKED FROM USERS WHERE ID = ?`;
        const [users] = await db.query(query, [decoded.id]);

        if (users.length === 0) {
            res.clearCookie('jwt', clearCookieOptions);
            return res.status(401).json({
                message: "User no longer exists"
            });
        }

        if (users[0].IS_BLOCKED) {
            res.clearCookie('jwt', clearCookieOptions);
            return res.status(403).json({
                message: "Your account has been blocked"
            });
        }

        req.user = {
            id: users[0].ID,
            role: users[0].ROLE
        };

        next();

    } catch (error) {
        return res.status(500).json({
            message: "Database error"
        });
    }
};

// Checks that the logged-in user is an admin (authorization)
// Always use it AFTER verifyToken: verifyToken, verifyAdmin
const verifyAdmin = (req, res, next) => {
    if (!req.user || req.user.role !== 'admin') {
        return res.status(403).json({
            message: "Access denied: admin only"
        });
    }

    next();
};

// Checks that the logged-in user has one of the allowed roles
// Example: verifyRole('landlord') or verifyRole('landlord', 'admin')
const verifyRole = (...allowedRoles) => {
    return (req, res, next) => {
        if (!req.user || !allowedRoles.includes(req.user.role)) {
            return res.status(403).json({
                message: `Access denied: ${allowedRoles.join(' or ')} only`
            });
        }

        next();
    };
};

module.exports = {
    verifyToken,
    verifyAdmin,
    verifyRole
};
