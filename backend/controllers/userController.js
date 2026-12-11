const { db } = require('../db');
const bcrypt = require('bcrypt');
const {
    sanitizeInput,
    validateRequired,
    validateEmail,
    validatePassword,
    validateLength,
    validateEnum,
    isValidId
} = require('../utils/validators');

const ROLES = ['tenant', 'landlord', 'admin'];
const LOG_EVENTS = ['signup', 'login_success', 'login_failed', 'login_blocked', 'logout'];

// Passwords and phone numbers are never returned by these admin endpoints
const userColumns = `
    ID AS id,
    USERNAME AS username,
    EMAIL AS email,
    ROLE AS role,
    IS_BLOCKED AS isBlocked,
    CREATED_AT AS createdAt
`;

// Retrieve all users (optional filter ?role=tenant)
const retrieveAllUsers = async (req, res) => {
    let query = `SELECT ${userColumns} FROM USERS`;
    const params = [];

    if (req.query.role) {
        const roleError = validateEnum(req.query.role, 'role', ROLES);
        if (roleError) {
            return res.status(400).json({ message: roleError });
        }
        query += ` WHERE ROLE = ?`;
        params.push(req.query.role);
    }

    query += ` ORDER BY ID`;

    try {
        const [users] = await db.query(query, params);

        return res.status(200).json({
            status: "success",
            results: users.length,
            data: users.map((user) => ({ ...user, isBlocked: Boolean(user.isBlocked) }))
        });
    } catch (error) {
        return res.status(500).json({
            message: "Database error",
        });
    }
};

// Create a user with any role, including another admin
const createUser = async (req, res) => {
    const { username, email, password, role } = req.body || {};

    const cleanUsername = sanitizeInput(username);
    const cleanEmail = sanitizeInput(email);
    const cleanRole = sanitizeInput(role);

    const validationError = validateRequired(
            { username: cleanUsername, email: cleanEmail, password: password, role: cleanRole },
            ['username', 'email', 'password', 'role']
        )
        || validateLength(cleanUsername, 'Username', 2, 50)
        || validateEmail(cleanEmail)
        || validatePassword(password)
        || validateEnum(cleanRole, 'Role', ROLES);

    if (validationError) {
        return res.status(400).json({
            message: validationError
        });
    }

    try {
        const hashedPassword = await bcrypt.hash(password, 12);

        const query = `INSERT INTO USERS (USERNAME, EMAIL, PASSWORD, ROLE) VALUES (?, ?, ?, ?)`;
        const [result] = await db.query(query, [cleanUsername, cleanEmail, hashedPassword, cleanRole]);

        const [newUser] = await db.query(`SELECT ${userColumns} FROM USERS WHERE ID = ?`, [result.insertId]);

        return res.status(201).json({
            message: "User created successfully",
            data: newUser[0]
        });
    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                message: 'Email already exists'
            });
        }

        return res.status(500).json({
            message: "Database error"
        });
    }
};

// Retrieve a specific user by ID
const retrieveUserById = async (req, res) => {
    if (!isValidId(req.params.id)) {
        return res.status(400).json({ message: "Invalid user ID" });
    }

    try {
        const query = `SELECT ${userColumns} FROM USERS WHERE ID = ?`;
        const [users] = await db.query(query, [Number(req.params.id)]);

        if (users.length === 0) {
            return res.status(404).json({
                message: "User not found"
            });
        }

        return res.status(200).json({
            status: "success",
            data: { ...users[0], isBlocked: Boolean(users[0].isBlocked) }
        });

    } catch (error) {
        return res.status(500).json({
            message: "Database error",
        });
    }
};

// Update a user's username, email or role (partial update)
const updateUserById = async (req, res) => {
    if (!isValidId(req.params.id)) {
        return res.status(400).json({ message: "Invalid user ID" });
    }

    const id = Number(req.params.id);
    const { username, email, role } = req.body || {};

    if (!username && !email && !role) {
        return res.status(400).json({
            message: "Please provide at least one field to update."
        });
    }

    try {
        const [users] = await db.query(`SELECT USERNAME, EMAIL, ROLE FROM USERS WHERE ID = ?`, [id]);

        if (users.length === 0) {
            return res.status(404).json({
                message: "User not found"
            });
        }

        const updatedUsername = username ? sanitizeInput(username) : users[0].USERNAME;
        const updatedEmail = email ? sanitizeInput(email) : users[0].EMAIL;
        const updatedRole = role ? sanitizeInput(role) : users[0].ROLE;

        const validationError = validateLength(updatedUsername, 'Username', 2, 50)
            || validateEmail(updatedEmail)
            || validateEnum(updatedRole, 'Role', ROLES);

        if (validationError) {
            return res.status(400).json({ message: validationError });
        }

        // An admin cannot remove their own admin role by mistake
        if (id === req.user.id && updatedRole !== 'admin') {
            return res.status(403).json({
                message: "You cannot change your own role"
            });
        }

        const query = `UPDATE USERS SET USERNAME = ?, EMAIL = ?, ROLE = ? WHERE ID = ?`;
        await db.query(query, [updatedUsername, updatedEmail, updatedRole, id]);

        const [updatedUser] = await db.query(`SELECT ${userColumns} FROM USERS WHERE ID = ?`, [id]);

        return res.status(200).json({
            message: "User updated successfully",
            data: { ...updatedUser[0], isBlocked: Boolean(updatedUser[0].isBlocked) }
        });

    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                message: 'Email already exists'
            });
        }

        return res.status(500).json({
            message: "Database error",
        });
    }
};

// Block or unblock a user
const blockUser = async (req, res) => {
    if (!isValidId(req.params.id)) {
        return res.status(400).json({ message: "Invalid user ID" });
    }

    const id = Number(req.params.id);
    const { isBlocked } = req.body || {};

    if (typeof isBlocked !== 'boolean') {
        return res.status(400).json({
            message: "isBlocked must be true or false"
        });
    }

    if (id === req.user.id) {
        return res.status(403).json({
            message: "You cannot block or delete your own account"
        });
    }

    try {
        const [result] = await db.query(`UPDATE USERS SET IS_BLOCKED = ? WHERE ID = ?`, [isBlocked, id]);

        if (result.affectedRows === 0) {
            return res.status(404).json({
                message: "User not found"
            });
        }

        return res.status(200).json({
            message: isBlocked ? "User blocked successfully" : "User unblocked successfully"
        });
    } catch (error) {
        return res.status(500).json({
            message: "Database error",
        });
    }
};

// Delete a specific user by ID
const deleteUserById = async (req, res) => {
    if (!isValidId(req.params.id)) {
        return res.status(400).json({ message: "Invalid user ID" });
    }

    const id = Number(req.params.id);

    if (id === req.user.id) {
        return res.status(403).json({
            message: "You cannot block or delete your own account"
        });
    }

    try {
        const [result] = await db.query(`DELETE FROM USERS WHERE ID = ?`, [id]);

        if (result.affectedRows === 0) {
            return res.status(404).json({
                message: "User not found"
            });
        }

        return res.status(200).json({
            message: "User deleted successfully"
        });
    } catch (error) {
        // ON DELETE RESTRICT: a tenant with leases keeps their history
        if (error.code === 'ER_ROW_IS_REFERENCED_2') {
            return res.status(409).json({
                message: "This user has leases and cannot be deleted. Block the account instead."
            });
        }
        return res.status(500).json({
            message: "Database error",
        });
    }
};

// Retrieve authentication logs, newest first
// Optional filters: ?event=login_failed&email=sara@example.com
const retrieveAuthLogs = async (req, res) => {
    let query = `
        SELECT ID AS id, USER_ID AS userId, EMAIL AS email, EVENT AS event,
               IP_ADDRESS AS ipAddress, USER_AGENT AS userAgent, CREATED_AT AS createdAt
        FROM AUTH_LOGS
    `;
    const conditions = [];
    const params = [];

    if (req.query.event) {
        const eventError = validateEnum(req.query.event, 'event', LOG_EVENTS);
        if (eventError) {
            return res.status(400).json({ message: eventError });
        }
        conditions.push(`EVENT = ?`);
        params.push(req.query.event);
    }

    if (req.query.email) {
        conditions.push(`EMAIL = ?`);
        params.push(sanitizeInput(String(req.query.email)));
    }

    if (conditions.length > 0) {
        query += ` WHERE ` + conditions.join(' AND ');
    }
    query += ` ORDER BY CREATED_AT DESC, ID DESC LIMIT 200`;

    try {
        const [logs] = await db.query(query, params);

        return res.status(200).json({
            status: "success",
            results: logs.length,
            data: logs
        });
    } catch (error) {
        return res.status(500).json({
            message: "Database error",
        });
    }
};

module.exports = {
    retrieveAllUsers,
    createUser,
    retrieveUserById,
    updateUserById,
    blockUser,
    deleteUserById,
    retrieveAuthLogs
};
