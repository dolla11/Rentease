const express = require('express');
const {
    createApplication,
    retrieveMyApplications,
    retrieveReceivedApplications,
    acceptApplication,
    rejectApplication
} = require('../controllers/applicationController');

const { verifyToken, verifyRole } = require('../middlewares/authMiddlewares');

const applicationRouter = express.Router();

applicationRouter.use(verifyToken);

// Tenant
applicationRouter.post('/', verifyRole('tenant'), createApplication);
applicationRouter.get('/mine', verifyRole('tenant'), retrieveMyApplications);

// Landlord
applicationRouter.get('/received', verifyRole('landlord'), retrieveReceivedApplications);
applicationRouter.patch('/:id/accept', verifyRole('landlord'), acceptApplication);
applicationRouter.patch('/:id/reject', verifyRole('landlord'), rejectApplication);

module.exports = applicationRouter;
