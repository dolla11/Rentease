const bcrypt = require('bcrypt');
const { db } = require('../db');
const dotenv = require('dotenv');
const {
    sanitizeInput,
    cleanText,
    validateRequired,
    validateEmail,
    validatePassword,
    validateLength,
    validateEnum,
    validatePhone
} = require('../utils/validators');
const signToken = require('../utils/signToken');
const { cookieOptions, clearCookieOptions } = require('../utils/cookieOptions');
const { encrypt, decrypt } = require('../utils/encryption');
const { logAuthEvent } = require('../utils/authLogger');
const { getFingerprint } = require('../utils/fingerprint');

dotenv.config();

// POST /auth/register
const registerUser = async (req, res) => {
    const { username, email, password, phone, role } = req.body || {};

    // 1. Clean input
    const cleanUsername = sanitizeInput(username);
    const cleanEmail = sanitizeInput(email);
    const cleanPhone = cleanText(phone);
    const cleanRole = sanitizeInput(role) || 'tenant';

    // Do NOT trim or lowercase passwords
    const cleanPassword = password;

    // 2. Check required fields
    const requiredError = validateRequired(
        {
            username: cleanUsername,
            email: cleanEmail,
            password: cleanPassword
        },
        ['username', 'email', 'password']
    );

    if (requiredError) {
        return res.status(400).json({
            message: requiredError
        });
    }

    // 3. Validate each field
    const usernameError = validateLength(cleanUsername, 'Username', 2, 50);
    if (usernameError) {
        return res.status(400).json({ message: usernameError });
    }

    const emailError = validateEmail(cleanEmail);
    if (emailError) {
        return res.status(400).json({ message: emailError });
    }

    const passwordError = validatePassword(cleanPassword);
    if (passwordError) {
        return res.status(400).json({ message: passwordError });
    }

    // Phone is optional
    if (cleanPhone) {
        const phoneError = validatePhone(cleanPhone);
        if (phoneError) {
            return res.status(400).json({ message: phoneError });
        }
    }

    // Only tenant or landlord can sign up. An admin is created by another admin.
    const roleError = validateEnum(cleanRole, 'Role', ['tenant', 'landlord']);
    if (roleError) {
        return res.status(400).json({ message: roleError });
    }

    try {
        // 4. Hash password using bcrypt (cost 12)
        const hashedPassword = await bcrypt.hash(cleanPassword, 12);

        // 5. Encrypt the phone number before saving it
        const encryptedPhone = encrypt(cleanPhone);

        // 6. Parameterized query
        const query = `
            INSERT INTO USERS (USERNAME, EMAIL, PASSWORD, PHONE, ROLE)
            VALUES (?, ?, ?, ?, ?)
        `;

        const [result] = await db.query(query, [
            cleanUsername,
            cleanEmail,
            hashedPassword,
            encryptedPhone,
            cleanRole
        ]);

        // create token and set it in the cookie
        const token = signToken(result.insertId, cleanRole, getFingerprint(req));
        res.cookie('jwt', token, cookieOptions);

        logAuthEvent(req, 'signup', cleanEmail, result.insertId);

        return res.status(201).json({
            message: 'User registered successfully',
            user: {
                id: result.insertId,
                username: cleanUsername,
                email: cleanEmail,
                role: cleanRole
            }
        });

    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                message: 'Email already exists'
            });
        }

        return res.status(500).json({
            message: 'Registration error'
        });
    }
};

// POST /auth/login
const loginUser = async (req, res) => {
    const { email, password } = req.body || {};

    const cleanEmail = sanitizeInput(email);

    if (!cleanEmail || !password) {
        return res.status(400).json({
            message: 'Please provide both email and password.'
        });
    }

    // Parameterized query prevents SQL injection
    const query = `
        SELECT * FROM USERS WHERE EMAIL = ?
    `;

    try {
        const [users] = await db.query(query, [
            cleanEmail
        ]);

        if (users.length === 0) {
            logAuthEvent(req, 'login_failed', cleanEmail, null);
            // Same message as a wrong password, so attackers
            // cannot find out which emails are registered
            return res.status(401).json({
                message: 'Invalid email or password.'
            });
        }

        const user = users[0];

        // Compare entered password with stored hash
        const isMatch = await bcrypt.compare(
            password,
            user.PASSWORD
        );

        if (!isMatch) {
            logAuthEvent(req, 'login_failed', cleanEmail, user.ID);
            return res.status(401).json({
                message: 'Invalid email or password.'
            });
        }

        // Checked after the password, so a blocked account is only
        // revealed to someone who knows the correct password
        if (user.IS_BLOCKED) {
            logAuthEvent(req, 'login_blocked', cleanEmail, user.ID);
            return res.status(403).json({
                message: 'Your account has been blocked'
            });
        }

        // create token and set it in the cookie
        const token = signToken(user.ID, user.ROLE, getFingerprint(req));
        res.cookie('jwt', token, cookieOptions);

        logAuthEvent(req, 'login_success', cleanEmail, user.ID);

        return res.status(200).json({
            message: 'User logged in successfully',
            user: {
                id: user.ID,
                username: user.USERNAME,
                email: user.EMAIL,
                role: user.ROLE
            }
        });

    } catch (error) {
        return res.status(500).json({
            message: 'Login error'
        });
    }
};

// POST /auth/logout
const logoutUser = async (req, res) => {
    res.clearCookie('jwt', clearCookieOptions);

    try {
        const [users] = await db.query(`SELECT EMAIL FROM USERS WHERE ID = ?`, [req.user.id]);
        logAuthEvent(req, 'logout', users.length ? users[0].EMAIL : 'unknown', req.user.id);
    } catch (error) {
        console.error('Logout log error:', error.code);
    }

    return res.status(200).json({
        message: 'User logged out successfully'
    });
};

// GET /auth/me
const getMe = async (req, res) => {
    try {
        const query = `
            SELECT ID, USERNAME, EMAIL, PHONE, ROLE, CREATED_AT
            FROM USERS WHERE ID = ?
        `;
        const [users] = await db.query(query, [req.user.id]);

        if (users.length === 0) {
            return res.status(404).json({
                message: 'User not found'
            });
        }

        const user = users[0];

        return res.status(200).json({
            user: {
                id: user.ID,
                username: user.USERNAME,
                email: user.EMAIL,
                phone: decrypt(user.PHONE), // decrypted only for its owner
                role: user.ROLE,
                createdAt: user.CREATED_AT
            }
        });

    } catch (error) {
        return res.status(500).json({
            message: 'Database error'
        });
    }
};

// PUT /auth/me (update own username and phone)
const updateMe = async (req, res) => {
    const { username, phone } = req.body || {};

    if (username === undefined && phone === undefined) {
        return res.status(400).json({
            message: 'Please provide at least one field to update.'
        });
    }

    try {
        const [users] = await db.query(`SELECT USERNAME, PHONE FROM USERS WHERE ID = ?`, [req.user.id]);

        if (users.length === 0) {
            return res.status(404).json({ message: 'User not found' });
        }

        let newUsername = users[0].USERNAME;
        if (username !== undefined) {
            newUsername = sanitizeInput(username);
            const usernameError = validateLength(newUsername, 'Username', 2, 50);
            if (usernameError) {
                return res.status(400).json({ message: usernameError });
            }
        }

        let newPhone = users[0].PHONE;
        if (phone !== undefined) {
            const cleanPhone = cleanText(phone);
            if (cleanPhone) {
                const phoneError = validatePhone(cleanPhone);
                if (phoneError) {
                    return res.status(400).json({ message: phoneError });
                }
            }
            newPhone = encrypt(cleanPhone);
        }

        const query = `UPDATE USERS SET USERNAME = ?, PHONE = ? WHERE ID = ?`;
        await db.query(query, [newUsername, newPhone, req.user.id]);

        return res.status(200).json({
            message: 'Profile updated successfully',
            data: {
                username: newUsername,
                phone: decrypt(newPhone)
            }
        });

    } catch (error) {
        return res.status(500).json({
            message: 'Database error'
        });
    }
};

// PUT /auth/me/password
const changePassword = async (req, res) => {
    const { currentPassword, newPassword } = req.body || {};

    if (!currentPassword || !newPassword) {
        return res.status(400).json({
            message: 'Please provide currentPassword and newPassword.'
        });
    }

    const passwordError = validatePassword(newPassword);
    if (passwordError) {
        return res.status(400).json({ message: passwordError });
    }

    try {
        const [users] = await db.query(`SELECT PASSWORD FROM USERS WHERE ID = ?`, [req.user.id]);

        if (users.length === 0) {
            return res.status(404).json({ message: 'User not found' });
        }

        const isMatch = await bcrypt.compare(currentPassword, users[0].PASSWORD);
        if (!isMatch) {
            return res.status(401).json({
                message: 'Current password is incorrect'
            });
        }

        const hashedPassword = await bcrypt.hash(newPassword, 12);
        await db.query(`UPDATE USERS SET PASSWORD = ? WHERE ID = ?`, [hashedPassword, req.user.id]);

        return res.status(200).json({
            message: 'Password changed successfully'
        });

    } catch (error) {
        return res.status(500).json({
            message: 'Database error'
        });
    }
};

module.exports = {
    registerUser,
    loginUser,
    logoutUser,
    getMe,
    updateMe,
    changePassword
};
