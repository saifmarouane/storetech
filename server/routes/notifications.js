const express = require('express');
const router = express.Router();
const {
  requireAdmin,
  requireOwnerOrAdmin,
} = require("../middleware/adminAuth");
const {
  getUserNotifications,
  createNotification,
  updateNotification,
  bulkMarkAsRead,
  deleteNotification,
  bulkDeleteNotifications,
  getUnreadCount
} = require('../controllers/notificationController');

// GET /api/notifications/:userId/unread-count - Get unread notification count
router.get(
  '/:userId/unread-count',
  ...requireOwnerOrAdmin("params", "userId"),
  getUnreadCount
);

// GET /api/notifications/:userId - Get user notifications with filtering and pagination
router.get(
  '/:userId',
  ...requireOwnerOrAdmin("params", "userId"),
  getUserNotifications
);

// POST /api/notifications - Create new notification
router.post('/', requireAdmin, createNotification);

// POST /api/notifications/mark-read - Bulk mark notifications as read
router.post(
  '/mark-read',
  ...requireOwnerOrAdmin("body", "userId"),
  bulkMarkAsRead
);

// DELETE /api/notifications/bulk - Bulk delete notifications
router.delete(
  '/bulk',
  ...requireOwnerOrAdmin("body", "userId"),
  bulkDeleteNotifications
);

// PUT /api/notifications/:id - Update notification (mark as read/unread)
router.put('/:id', requireAdmin, updateNotification);

// DELETE /api/notifications/:id - Delete single notification
router.delete(
  '/:id',
  ...requireOwnerOrAdmin("body", "userId"),
  deleteNotification
);

module.exports = router;
