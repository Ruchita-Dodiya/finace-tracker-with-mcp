const express = require('express');
const { body } = require('express-validator');
const { validateRequest } = require('../middleware/validation');
const { authenticateToken } = require('../middleware/auth');
const authController = require('../controllers/authController');

const router = express.Router();

router.post(
  '/register',
  [
    body('email').isEmail().normalizeEmail(),
    body('password').isLength({ min: 8 }).matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])/),
    body('fullName').trim().isLength({ min: 1, max: 255 }),
    validateRequest
  ],
  authController.register
);

router.post(
  '/login',
  [
    body('email').isEmail().normalizeEmail(),
    body('password').notEmpty(),
    validateRequest
  ],
  authController.login
);

router.post(
  '/refresh',
  [
    body('refreshToken').notEmpty(),
    validateRequest
  ],
  authController.refresh
);

router.post(
  '/logout',
  authenticateToken,
  authController.logout
);

module.exports = router;
