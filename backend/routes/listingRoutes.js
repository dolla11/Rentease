const express = require('express');
const {
    retrieveApprovedListings,
    retrieveMyListings,
    retrievePendingListings,
    retrieveListingById,
    createListing,
    updateListing,
    deleteListing,
    approveListing,
    rejectListing
} = require('../controllers/listingController');

const { verifyToken, verifyAdmin, verifyRole } = require('../middlewares/authMiddlewares');

const listingRouter = express.Router();

// Public: anyone can browse approved listings
listingRouter.get('/', retrieveApprovedListings);

// Fixed paths come before '/:id'
listingRouter.get('/mine', verifyToken, verifyRole('landlord'), retrieveMyListings);
listingRouter.get('/pending', verifyToken, verifyAdmin, retrievePendingListings);
listingRouter.get('/:id', retrieveListingById);

// Landlord manages own listings
listingRouter.post('/', verifyToken, verifyRole('landlord'), createListing);
listingRouter.put('/:id', verifyToken, verifyRole('landlord'), updateListing);
listingRouter.delete('/:id', verifyToken, verifyRole('landlord'), deleteListing);

// Admin-only: approve or reject (Use Case UC02)
listingRouter.patch('/:id/approve', verifyToken, verifyAdmin, approveListing);
listingRouter.patch('/:id/reject', verifyToken, verifyAdmin, rejectListing);

module.exports = listingRouter;
