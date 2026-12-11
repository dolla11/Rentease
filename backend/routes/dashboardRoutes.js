const express = require('express');
const { getDashboard } = require('../controllers/dashboardController');
const { verifyToken } = require('../middlewares/authMiddlewares');

const dashboardRouter = express.Router();

dashboardRouter.get('/', verifyToken, getDashboard);

module.exports = dashboardRouter;
