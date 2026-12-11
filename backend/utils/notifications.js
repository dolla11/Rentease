// Notifications for live updates (Observer / publish-subscribe pattern, Lecture 8)
// Controllers only call notifyUser or notifyRole. They do not know HOW the message
// reaches the browser: the WebSocket server (websocket/liveServer.js) listens here.
const EventEmitter = require('events');

const notifications = new EventEmitter();

// Send an event to one user (all their open pages)
const notifyUser = (userId, event) => {
    notifications.emit('user', { userId: userId, event: event });
};

// Send an event to every connected user with a role, for example all admins
const notifyRole = (role, event) => {
    notifications.emit('role', { role: role, event: event });
};

module.exports = {
    notifications,
    notifyUser,
    notifyRole
};
