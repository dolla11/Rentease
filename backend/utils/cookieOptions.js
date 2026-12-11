// Options for the login cookie (jwt)
// httpOnly: JavaScript in the browser cannot read the cookie (protects against XSS)
// secure:   the cookie is only sent over HTTPS (protects against man-in-the-middle)
// sameSite: the cookie is not sent with requests from other sites (protects against CSRF)
// maxAge:   the cookie expires after 1 hour, the same as the JWT
const cookieOptions = {
    httpOnly: true,
    secure: true,
    sameSite: 'strict',
    maxAge: 60 * 60 * 1000 // 1 hour
};

// clearCookie needs the same flags, but not maxAge
const clearCookieOptions = {
    httpOnly: true,
    secure: true,
    sameSite: 'strict'
};

module.exports = {
    cookieOptions,
    clearCookieOptions
};
