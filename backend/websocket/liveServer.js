// WebSocket server for live notifications, written with Node's built-in modules only
// (no extra package). It follows the WebSocket protocol (RFC 6455):
//   1. The browser sends an HTTP request with "Upgrade: websocket".
//   2. The server checks the jwt cookie, then answers "101 Switching Protocols".
//   3. After that, the same TCP connection carries small "frames" of data.
// Because it runs on the HTTPS server, the connection is encrypted (wss://).
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { db } = require('../db');
const { notifications } = require('../utils/notifications');
const { getFingerprint } = require('../utils/fingerprint');

// Fixed value from the WebSocket standard, used to build the handshake answer
const WEBSOCKET_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';

// Open connections: socket -> { id, role }
const clients = new Map();

// Reads one cookie from the Cookie header ("a=1; jwt=xyz")
const readCookie = (cookieHeader, name) => {
    if (!cookieHeader) return null;
    const cookies = cookieHeader.split(';').map((part) => part.trim());
    const found = cookies.find((part) => part.startsWith(`${name}=`));
    return found ? decodeURIComponent(found.slice(name.length + 1)) : null;
};

// Builds a text frame. Frames from the server to the browser are not masked.
// Byte 1: 0x81 = "final frame" + "text". Then the length, then the data.
const buildTextFrame = (text) => {
    const payload = Buffer.from(text, 'utf8');
    let header;

    if (payload.length < 126) {
        header = Buffer.from([0x81, payload.length]);
    } else if (payload.length < 65536) {
        header = Buffer.alloc(4);
        header[0] = 0x81;
        header[1] = 126;
        header.writeUInt16BE(payload.length, 2);
    } else {
        header = Buffer.alloc(10);
        header[0] = 0x81;
        header[1] = 127;
        header.writeBigUInt64BE(BigInt(payload.length), 2);
    }

    return Buffer.concat([header, payload]);
};

// Sends an event object as JSON to one socket
const sendEvent = (socket, event) => {
    if (!socket.destroyed) {
        socket.write(buildTextFrame(JSON.stringify(event)));
    }
};

// Refuses the upgrade with a normal HTTP error and closes the connection
const refuse = (socket, status) => {
    socket.write(`HTTP/1.1 ${status}\r\nConnection: close\r\n\r\n`);
    socket.destroy();
};

const attachLiveServer = (server) => {
    server.on('upgrade', async (req, socket) => {
        socket.on('error', () => clients.delete(socket));

        if (req.url !== '/ws' || String(req.headers.upgrade).toLowerCase() !== 'websocket') {
            return refuse(socket, '400 Bad Request');
        }

        // Only pages from RentEase itself may connect (stops other sites using the cookie)
        if (req.headers.origin && req.headers.origin !== process.env.CLIENT_ORIGIN) {
            return refuse(socket, '403 Forbidden');
        }

        // Authentication: the same jwt cookie and checks as verifyToken
        let user;
        try {
            const decoded = jwt.verify(readCookie(req.headers.cookie, 'jwt'), process.env.JWT_SECRET);
            // BONUS: the token must come from the browser it was made for
            if (decoded.fp !== getFingerprint(req)) {
                return refuse(socket, '401 Unauthorized');
            }
            const [users] = await db.query(`SELECT ID, ROLE, IS_BLOCKED FROM USERS WHERE ID = ?`, [decoded.id]);

            if (users.length === 0 || users[0].IS_BLOCKED) {
                return refuse(socket, '403 Forbidden');
            }
            user = { id: users[0].ID, role: users[0].ROLE };
        } catch (error) {
            return refuse(socket, '401 Unauthorized');
        }

        const key = req.headers['sec-websocket-key'];
        if (!key) {
            return refuse(socket, '400 Bad Request');
        }

        // Handshake answer: SHA-1 of the browser's key + the GUID, in base64
        const acceptKey = crypto.createHash('sha1').update(key + WEBSOCKET_GUID).digest('base64');

        socket.write([
            'HTTP/1.1 101 Switching Protocols',
            'Upgrade: websocket',
            'Connection: Upgrade',
            `Sec-WebSocket-Accept: ${acceptKey}`,
            '',
            ''
        ].join('\r\n'));

        clients.set(socket, user);
        sendEvent(socket, { type: 'connected', role: user.role });

        // RentEase only sends data to the browser. From the browser we only
        // handle "close" (opcode 0x8) and "ping" (opcode 0x9) frames.
        socket.on('data', (buffer) => {
            const opcode = buffer[0] & 0x0f;
            if (opcode === 0x8) {
                clients.delete(socket);
                socket.end(Buffer.from([0x88, 0x00])); // answer with a close frame
            } else if (opcode === 0x9) {
                socket.write(Buffer.from([0x8a, 0x00])); // answer ping with pong
            }
        });

        socket.on('close', () => clients.delete(socket));
    });

    // Listen to the notifications sent by the controllers
    notifications.on('user', ({ userId, event }) => {
        for (const [socket, client] of clients) {
            if (client.id === userId) sendEvent(socket, event);
        }
    });

    notifications.on('role', ({ role, event }) => {
        for (const [socket, client] of clients) {
            if (client.role === role) sendEvent(socket, event);
        }
    });

    console.log('Live notification server (WebSocket) is ready on /ws');
};

module.exports = {
    attachLiveServer
};
