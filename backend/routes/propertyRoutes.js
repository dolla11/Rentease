const express = require('express');
const {
    retrieveProperties,
    retrievePropertyById,
    createProperty,
    updateProperty,
    deleteProperty
} = require('../controllers/propertyController');

const { verifyToken, verifyRole } = require('../middlewares/authMiddlewares');

const propertyRouter = express.Router();

// Every property route needs a logged-in user
propertyRouter.use(verifyToken);

// Landlord sees own properties, admin sees all
propertyRouter.get('/', verifyRole('landlord', 'admin'), retrieveProperties);
propertyRouter.get('/:id', verifyRole('landlord', 'admin'), retrievePropertyById);

// Only landlords create, update and delete (their own) properties
propertyRouter.post('/', verifyRole('landlord'), createProperty);
propertyRouter.put('/:id', verifyRole('landlord'), updateProperty);
propertyRouter.delete('/:id', verifyRole('landlord'), deleteProperty);

module.exports = propertyRouter;
