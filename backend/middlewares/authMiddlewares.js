const jwt = require('jsonwebtoken');

// Checks that the request has a valid JWT cookie (authentication)
const verifyToken = (req, res, next) => {
    const token = req.cookies.jwt;

    if (!token){
        return res.status(401).json({
            message: "Authentication required: No token provided"
        });
    }

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        req.user = {
            id: decoded.id,
            role: decoded.role
        }

        next();

    } catch (error){
        return res.status(401).json({
            message: "Invalid or expired token"
        });
    }

}

// Checks that the logged-in user is an admin (authorization)
// FIX: the base version called next() outside the check, so a normal
// user got the 403 message AND still reached the admin route.
// Now it is used after verifyToken: verifyToken, verifyAdmin
const verifyAdmin = (req, res, next) => {
    if (!req.user || req.user.role !== 'admin') {
        return res.status(403).json({
            message: "Access denied: admin only"
        });
    }

    next();
}

module.exports = {
    verifyToken,
    verifyAdmin
}
