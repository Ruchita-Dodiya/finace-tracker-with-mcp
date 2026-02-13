const express = require('express');
const { body, param } = require('express-validator');
const { validateRequest } = require('../middleware/validation');
const { authenticateToken } = require('../middleware/auth');
const budgetController = require('../controllers/budgetController');

const router = express.Router();

router.use(authenticateToken);

router.post(
  '/',
  [
    body('categoryId').optional().isUUID(),
    body('amount').isFloat({ min: 0.01, max: 999999999.99 }),
    body('period').isIn(['monthly', 'yearly']),
    body('startDate').isDate(),
    body('endDate').optional().isDate(),
    validateRequest
  ],
  budgetController.createBudget
);

router.get('/', budgetController.getBudgets);

router.put(
  '/:id',
  [
    param('id').isUUID(),
    body('categoryId').optional().isUUID(),
    body('amount').isFloat({ min: 0.01, max: 999999999.99 }),
    body('period').isIn(['monthly', 'yearly']),
    body('startDate').isDate(),
    body('endDate').optional().isDate(),
    validateRequest
  ],
  budgetController.updateBudget
);

router.delete(
  '/:id',
  [
    param('id').isUUID(),
    validateRequest
  ],
  budgetController.deleteBudget
);

module.exports = router;
