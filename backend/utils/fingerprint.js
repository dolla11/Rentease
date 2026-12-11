const crypto = require('crypto');

// BONUS: Token behaviour
// Builds a "fingerprint" of the browser that is making the request:
// 1. browser = the User-Agent header (which browser and version)
// 2. machine = the IP address of the computer
// 3. origin  = the website the request comes from
// The three are joined and hashed with SHA-256 (Node's built-in crypto, no extra package).
// The fingerprint is put inside the JWT at login, and checked again on every request,
// so a copied token used from another browser, computer or website is rejected.
const getFingerprint = (req) => {
    const browser = req.headers['user-agent'] || '';
    const machine = req.socket.remoteAddress || '';

    // Browsers send "Origin" on POST/PATCH/DELETE and "Referer" on GET,
    // so the origin is taken from whichever one is there
    let origin = req.headers.origin || '';
    if (!origin && req.headers.referer) {
        try {
            origin = new URL(req.headers.referer).origin;
        } catch (error) {
            origin = '';
        }
    }

    return crypto
        .createHash('sha256')
        .update(browser + '|' + machine + '|' + origin)
        .digest('hex');
};

module.exports = { getFingerprint };
