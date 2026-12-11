const express = require('express');
const {
    retrieveMyLeases,
    retrieveLeases,
    endLease
} = require('../controllers/leaseController');

const { verifyToken, verifyRole } = require('../middlewares/authMiddlewares');

const leaseRouter = express.Router();

leaseRouter.use(verifyToken);

leaseRouter.get('/mine', verifyRole('tenant'), retrieveMyLeases);
leaseRouter.get('/', verifyRole('landlord', 'admin'), retrieveLeases);
leaseRouter.patch('/:id/end', verifyRole('landlord'), endLease);

module.exports = leaseRouter;
