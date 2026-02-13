const express = require('express');
const { body, query, param } = require('express-validator');
const { validateRequest } = require('../middleware/validation');
const { authenticateToken } = require('../middleware/auth');
const transactionController = require('../controllers/transactionController');

const router = express.Router();

router.use(authenticateToken);

router.post(
  '/',
  [
    body('categoryId').optional().isUUID(),
    body('type').isIn(['income', 'expense']),
    body('amount').isFloat({ min: 0.01, max: 999999999.99 }),
    body('description').trim().isLength({ min: 1, max: 1000 }),
    body('transactionDate').isDate(),
    validateRequest
  ],
  transactionController.createTransaction
);

router.get(
  '/',
  [
    query('type').optional().isIn(['income', 'expense']),
    query('categoryId').optional().isUUID(),
    query('startDate').optional().isDate(),
    query('endDate').optional().isDate(),
    query('sortBy').optional().isIn(['transaction_date', 'amount', 'created_at', 'type']),
    query('sortOrder').optional().isIn(['ASC', 'DESC']),
    query('page').optional().isInt({ min: 1 }),
    query('limit').optional().isInt({ min: 1, max: 100 }),
    validateRequest
  ],
  transactionController.getTransactions
);

router.get(
  '/statistics',
  [
    query('startDate').optional().isDate(),
    query('endDate').optional().isDate(),
    validateRequest
  ],
  transactionController.getStatistics
);

router.get(
  '/:id',
  [
    param('id').isUUID(),
    validateRequest
  ],
  transactionController.getTransaction
);

router.put(
  '/:id',
  [
    param('id').isUUID(),
    body('categoryId').optional().isUUID(),
    body('type').isIn(['income', 'expense']),
    body('amount').isFloat({ min: 0.01, max: 999999999.99 }),
    body('description').trim().isLength({ min: 1, max: 1000 }),
    body('transactionDate').isDate(),
    validateRequest
  ],
  transactionController.updateTransaction
);

router.delete(
  '/:id',
  [
    param('id').isUUID(),
    validateRequest
  ],
  transactionController.deleteTransaction
);

module.exports = router;
