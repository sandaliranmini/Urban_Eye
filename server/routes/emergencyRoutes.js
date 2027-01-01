
const express = require('express');
const router = express.Router();

const emergencyController = require('../controllers/emergencyController');
const { authenticate, requireRole } = require('../middleware/authMiddleware');

// All emergency alert decisions require authentication.
router.use(authenticate);

// Only officers, supervisors, and admins can decide emergency alerts.
router.post(
  '/:id/confirm',
  requireRole('officer', 'field_officer', 'supervisor', 'admin'),
  emergencyController.confirmAlert
);

router.post(
  '/:id/declassify',
  requireRole('officer', 'field_officer', 'supervisor', 'admin'),
  emergencyController.declassifyAlert
);

module.exports = router;
