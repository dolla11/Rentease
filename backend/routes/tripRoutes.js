const express = require('express');
const { 
    createTrip,
    retrieveAllTrips, 
    retrieveTripById,
    getLastViewedTrip,
    getTripReviews, 
    allTripsWithRatings 
} = require('../controllers/tripController');

const { verifyToken, verifyAdmin } = require('../middlewares/authMiddlewares');

const tripRouter = express.Router();

// FIX: fixed paths must come before '/:id', otherwise Express treats
// 'last-viewed' as an ID and these routes can never be reached
tripRouter.get('/', verifyToken, retrieveAllTrips);
tripRouter.get('/last-viewed', verifyToken, getLastViewedTrip);
tripRouter.get('/reviews', verifyToken, getTripReviews);
tripRouter.get('/ratings', verifyToken, allTripsWithRatings);
tripRouter.get('/:id', verifyToken, retrieveTripById);
tripRouter.post('/', verifyToken, verifyAdmin, createTrip);

module.exports = tripRouter;