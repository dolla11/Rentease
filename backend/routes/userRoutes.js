const express = require('express');
const {
  retrieveAllUsers,
  createUser,
  retrieveUserById,
  updateUserById,
  deleteUserById,
  getEmployeesAndManagers
} = require('../controllers/userController');

const { verifyToken, verifyAdmin } = require('../middlewares/authMiddlewares');

const userRouter = express.Router();

// FIX: check the token first, then the admin role
userRouter.use(verifyToken, verifyAdmin);

// All users
userRouter.post('/', createUser)        // Add new user
userRouter.get('/', retrieveAllUsers);  // Get all users

// FIX: moved above '/:id' so 'managers' is not treated as an ID
// Get employees and their managers
userRouter.get('/managers', getEmployeesAndManagers);

// Specific user
userRouter.get('/:id', retrieveUserById); // Get a specific user
userRouter.put('/:id', updateUserById); // Update a specific user
userRouter.delete('/:id', deleteUserById); // Delete a specific user

module.exports = userRouter; 