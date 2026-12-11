const express = require('express');
const {
    registerUser,
    loginUser,
    logoutUser,
    getMe,
    updateMe,
    changePassword
} = require('../controllers/authController');
const { loginLimiter } = require('../middlewares/rateLimiter');
const { verifyToken } = require('../middlewares/authMiddlewares');

const authRouter = express.Router();

// Register a new user (tenant or landlord)
authRouter.post('/register', registerUser);

// Login a user (max 5 attempts per 15 minutes per IP)
authRouter.post('/login', loginLimiter, loginUser);

// Logout a user
authRouter.post('/logout', verifyToken, logoutUser);

// The logged-in user's own account
authRouter.get('/me', verifyToken, getMe);
authRouter.put('/me', verifyToken, updateMe);
authRouter.put('/me/password', verifyToken, changePassword);

module.exports = authRouter;
