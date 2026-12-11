const jwt = require('jsonwebtoken');
const dotenv = require('dotenv');
dotenv.config();

// sign the token
// BONUS: the browser fingerprint (fp) is stored inside the token
const signToken = (id, role, fingerprint) =>{
    return jwt.sign({id, role, fp: fingerprint}, process.env.JWT_SECRET, {
        expiresIn: process.env.JWT_EXPIRES_IN
    })
}

module.exports = signToken
