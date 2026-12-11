const express = require('express');
const {
  retrieveAllUsers,
  createUser,
  retrieveUserById,
  updateUserById,
  blockUser,
  deleteUserById,
  retrieveAuthLogs
} = require('../controllers/userController');

const { verifyToken, verifyAdmin } = require('../middlewares/authMiddlewares');

const userRouter = express.Router();

// Every route in this file is admin-only: check the token first, then the admin role
userRouter.use(verifyToken, verifyAdmin);

// All users
userRouter.post('/', createUser);        // Add new user (any role)
userRouter.get('/', retrieveAllUsers);   // Get all users

// Security logs (above '/:id' so 'logs' is not treated as an ID)
userRouter.get('/logs', retrieveAuthLogs);

// Specific user
userRouter.get('/:id', retrieveUserById);        // Get a specific user
userRouter.put('/:id', updateUserById);          // Update a specific user
userRouter.patch('/:id/block', blockUser);       // Block or unblock a user
userRouter.delete('/:id', deleteUserById);       // Delete a specific user

module.exports = userRouter;
