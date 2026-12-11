const express = require('express');
const { getCountdown } = require('../controllers/countdownController');

const countdownRouter = express.Router();

// Public: anyone can see the countdown
countdownRouter.get('/', getCountdown);

module.exports = countdownRouter;
