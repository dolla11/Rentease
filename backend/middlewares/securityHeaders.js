// Security headers written by hand (the helmet package is not allowed)
const securityHeaders = (req, res, next) => {
    // Pages, scripts, styles and connections only from RentEase itself
    res.set('Content-Security-Policy',
        "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; " +
        "img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'");
    // Browsers must always use HTTPS for this site (1 year)
    res.set('Strict-Transport-Security', 'max-age=31536000');
    // Do not guess file types (stops some XSS tricks)
    res.set('X-Content-Type-Options', 'nosniff');
    // The site cannot be shown inside another site's frame (clickjacking)
    res.set('X-Frame-Options', 'DENY');
    // Send the address of the previous page only to RentEase itself
    res.set('Referrer-Policy', 'same-origin');
    next();
};

module.exports = {
    securityHeaders
};
