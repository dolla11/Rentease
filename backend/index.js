const express = require('express');
const cookieParser = require('cookie-parser');
const cors = require('cors');

const userRouter = require('./routes/userRoutes');
const authRouter = require('./routes/authRoutes');
const tripRouter = require('./routes/tripRoutes');

// Create an instance of the Express application
const app = express(); 

// Use middleware to parse JSON data from request bodies
app.use(express.json());
app.use(cors({
  origin: 'http://127.0.0.1:5500',
  credentials: true
}));
app.use(cookieParser());
// FIX: rate limiting is now applied only to POST /auth/login (middlewares/rateLimiter.js)

app.use('/users', userRouter);
app.use('/auth', authRouter);
app.use('/trips', tripRouter);

module.exports = {
  app,
};