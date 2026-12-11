const express = require('express');
const {
    createRequest,
    retrieveMyRequests,
    retrieveRequests,
    updateRequestStatus
} = require('../controllers/requestController');

const { verifyToken, verifyRole } = require('../middlewares/authMiddlewares');

const requestRouter = express.Router();

requestRouter.use(verifyToken);

// Tenant: Use Case UC01
requestRouter.post('/', verifyRole('tenant'), createRequest);
requestRouter.get('/mine', verifyRole('tenant'), retrieveMyRequests);

// Landlord and admin
requestRouter.get('/', verifyRole('landlord', 'admin'), retrieveRequests);
requestRouter.patch('/:id/status', verifyRole('landlord'), updateRequestStatus);

module.exports = requestRouter;
