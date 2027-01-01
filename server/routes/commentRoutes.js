
const express = require('express');
const router = express.Router();

const commentController = require('../controllers/commentController');
const { authenticate } = require('../middleware/authMiddleware');

// All comment operations require authentication
router.use(authenticate);

// Get and add comments for an issue
router.get('/issues/:id/comments', commentController.getComments);
router.post('/issues/:id/comments', commentController.addComment);

// Edit and delete individual comments
router.put('/comments/:commentId', commentController.updateComment);
router.delete('/comments/:commentId', commentController.deleteComment);

module.exports = router;
