const rateLimit = require('express-rate-limit');

// Rate limiting only on login, to stop password guessing (brute force)
// Applying it to every request (as in the base project) blocked normal use
const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 5, // Limit each IP to 5 login attempts per windowMs
    message: {
        message: 'Too many login attempts, please try again later.'
    }
});

module.exports = {
    loginLimiter
};
