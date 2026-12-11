// Security logging of authentication events (success/failure, IP, timestamp)
// Uses the EventEmitter (publish/subscribe) pattern from Lecture 8:
// the controller only "emits" an event, and this listener saves it.
// The controller does not wait for the database, so login stays fast.
const EventEmitter = require('events');
const { db } = require('../db');
const { notifyRole } = require('./notifications');

const authEvents = new EventEmitter();

// Listener: save every auth event in the AUTH_LOGS table
authEvents.on('auth', async (log) => {
    try {
        const query = `
            INSERT INTO AUTH_LOGS (USER_ID, EMAIL, EVENT, IP_ADDRESS, USER_AGENT)
            VALUES (?, ?, ?, ?, ?)
        `;
        await db.query(query, [
            log.userId,
            log.email,
            log.event,
            log.ipAddress,
            log.userAgent
        ]);
    } catch (error) {
        // Log only the error code, never the data (Lecture 8)
        console.error('Auth log error:', error.code);
    }
});

// event: 'signup' | 'login_success' | 'login_failed' | 'login_blocked' | 'logout'
// The password is NEVER passed to this function
const logAuthEvent = (req, event, email, userId) => {
    const log = {
        userId: userId || null,
        email: String(email || 'unknown').slice(0, 255),
        event: event,
        ipAddress: req.ip || 'unknown',
        userAgent: String(req.get('User-Agent') || '').slice(0, 255)
    };

    // Also print to the terminal, so events can be monitored live
    console.log(`[AUTH] ${new Date().toISOString()} ${log.event} ${log.email} ${log.ipAddress}`);

    authEvents.emit('auth', log);

    // Admins with the Security Logs page open see the event live
    notifyRole('admin', {
        type: 'auth_event',
        event: log.event,
        email: log.email,
        ipAddress: log.ipAddress
    });
};

module.exports = {
    logAuthEvent
};
