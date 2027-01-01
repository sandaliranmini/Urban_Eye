
const express = require('express');
const router = express.Router();

const voteController = require('../controllers/voteController');
const { authenticate } = require('../middleware/authMiddleware');

router.use(authenticate);

router.post('/:id/vote', voteController.voteOnIssue);
router.delete('/:id/vote', voteController.removeVote);
router.get('/:id/vote', voteController.getVoteCount);
router.get('/:id/vote/me', voteController.getUserVote);

module.exports = router;
