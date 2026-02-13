const express = require('express');
const { body, query, param } = require('express-validator');
const { validateRequest } = require('../middleware/validation');
const { authenticateToken } = require('../middleware/auth');
const categoryController = require('../controllers/categoryController');

const router = express.Router();

router.use(authenticateToken);

router.post(
  '/',
  [
    body('name').trim().isLength({ min: 1, max: 100 }),
    body('type').isIn(['income', 'expense']),
    body('color').matches(/^#[0-9A-Fa-f]{6}$/),
    body('icon').optional().trim().isLength({ min: 1, max: 50 }),
    validateRequest
  ],
  categoryController.createCategory
);

router.get(
  '/',
  [
    query('type').optional().isIn(['income', 'expense']),
    validateRequest
  ],
  categoryController.getCategories
);

router.put(
  '/:id',
  [
    param('id').isUUID(),
    body('name').trim().isLength({ min: 1, max: 100 }),
    body('type').isIn(['income', 'expense']),
    body('color').matches(/^#[0-9A-Fa-f]{6}$/),
    body('icon').optional().trim().isLength({ min: 1, max: 50 }),
    validateRequest
  ],
  categoryController.updateCategory
);

router.delete(
  '/:id',
  [
    param('id').isUUID(),
    validateRequest
  ],
  categoryController.deleteCategory
);

module.exports = router;
