const express = require('express');
const { authenticateToken } = require('../middleware/auth');
const dashboardController = require('../controllers/dashboardController');

const router = express.Router();

router.use(authenticateToken);

router.get('/', dashboardController.getDashboard);

module.exports = router;
