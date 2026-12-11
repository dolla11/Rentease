const rateLimit = require('express-rate-limit');

// Rate limiting only on login, to stop password guessing (brute force).
// Only FAILED attempts are counted, so normal users are not locked out.
// Applying it to every request (as in the base project) blocked normal use
const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 5, // Limit each IP to 5 failed login attempts per windowMs
    skipSuccessfulRequests: true, // only failed logins (status 4xx) are counted
    message: {
        message: 'Too many login attempts, please try again later.'
    }
});

module.exports = {
    loginLimiter
};
