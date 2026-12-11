const express = require('express');
const cookieParser = require('cookie-parser');
const cors = require('cors');
const path = require('path');
const dotenv = require('dotenv');
dotenv.config();

const userRouter = require('./routes/userRoutes');
const authRouter = require('./routes/authRoutes');
const propertyRouter = require('./routes/propertyRoutes');
const listingRouter = require('./routes/listingRoutes');
const applicationRouter = require('./routes/applicationRoutes');
const leaseRouter = require('./routes/leaseRoutes');
const requestRouter = require('./routes/requestRoutes');
const dashboardRouter = require('./routes/dashboardRoutes');
const countdownRouter = require('./routes/countdownRoutes');

// Create an instance of the Express application
const app = express(); 

// Use middleware to parse JSON data from request bodies
app.use(express.json({ limit: '10kb' })); // a small limit stops very large bodies
// Only the RentEase frontend may call the API and send cookies
app.use(cors({
  origin: process.env.CLIENT_ORIGIN,
  credentials: true
}));
app.use(cookieParser());
// FIX: rate limiting is now applied only to POST /auth/login (middlewares/rateLimiter.js)

// The frontend pages are served by the same HTTPS server (same origin),
// so the Secure + SameSite=Strict cookie is always sent with fetch()
app.use(express.static(path.join(__dirname, '..', 'frontend')));

app.use('/users', userRouter);
app.use('/auth', authRouter);
app.use('/properties', propertyRouter);
app.use('/listings', listingRouter);
app.use('/applications', applicationRouter);
app.use('/leases', leaseRouter);
app.use('/requests', requestRouter);
app.use('/dashboard', dashboardRouter);
app.use('/countdown', countdownRouter);

// Unknown route: answer with JSON instead of an HTML page
app.use((req, res) => {
  res.status(404).json({ message: 'Route not found' });
});

// Error handler (Lecture 8): one place for failures, goes last.
// It never sends SQL or a stack trace to the client.
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'Invalid JSON in request body' });
  }
  console.error(err.message);
  res.status(500).json({ message: 'Server error' });
});

module.exports = {
  app,
};