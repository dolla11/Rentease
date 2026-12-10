// Encryption of sensitive data at rest (for example phone numbers)
// Uses Node's built-in crypto module, so no extra package is needed
const crypto = require('crypto');
const dotenv = require('dotenv');
dotenv.config();

// AES-256-GCM: a strong encryption method that also detects if the data was changed
const ALGORITHM = 'aes-256-gcm';

// The key is 32 bytes, stored in .env as 64 hex characters (never in the code)
const getKey = () => {
    const key = Buffer.from(process.env.ENCRYPTION_KEY || '', 'hex');
    if (key.length !== 32) {
        throw new Error('ENCRYPTION_KEY must be 64 hex characters (32 bytes)');
    }
    return key;
};

// Turns plain text into "iv:authTag:encryptedText" (all in hex)
const encrypt = (plainText) => {
    if (!plainText) return null;

    const iv = crypto.randomBytes(12); // a new random IV every time
    const cipher = crypto.createCipheriv(ALGORITHM, getKey(), iv);

    let encrypted = cipher.update(plainText, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    const authTag = cipher.getAuthTag().toString('hex');

    return `${iv.toString('hex')}:${authTag}:${encrypted}`;
};

// Turns "iv:authTag:encryptedText" back into plain text
const decrypt = (storedValue) => {
    if (!storedValue) return null;

    try {
        const [ivHex, authTagHex, encrypted] = storedValue.split(':');
        const decipher = crypto.createDecipheriv(ALGORITHM, getKey(), Buffer.from(ivHex, 'hex'));
        decipher.setAuthTag(Buffer.from(authTagHex, 'hex'));

        let decrypted = decipher.update(encrypted, 'hex', 'utf8');
        decrypted += decipher.final('utf8');
        return decrypted;
    } catch (error) {
        // Wrong key or changed data: never crash the request
        return null;
    }
};

module.exports = {
    encrypt,
    decrypt
};
