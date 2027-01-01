
const Vote = require('../models/Vote');
const Issue = require('../models/Issue');
const { AppError } = require('../middleware/errorMiddleware');

// Get the logged-in citizen's ID
const currentCitizenId = (req) => {
  if (req.user?.kind !== 'citizen') {
    throw new AppError('Only citizens can vote on issues', 403);
  }

  return req.user.citizen_id ?? req.user.id ?? req.user.userId;
};

// Validate positive integer IDs
function parseId(value, label) {
  if (!/^\d+$/.test(String(value)) || Number(value) < 1) {
    throw new AppError(`Invalid ${label}`, 400);
  }
  return Number(value);
}

// Validate that the issue exists
async function validateIssue(issueId) {
  const issue = await Issue.findById(issueId);
  if (!issue) throw new AppError('Issue not found', 404);
  return issue;
}

// POST /api/issues/:id/vote
// Add a vote, change an existing vote, or remove the same vote.
exports.voteOnIssue = async (req, res) => {
  const issueId = parseId(req.params.id, 'issue ID');
  const citizenId = currentCitizenId(req);
  const voteType = Number(req.body?.type);

if (voteType !== 1 && voteType !== -1) {
  throw new AppError('Vote type must be 1 (upvote) or -1 (downvote)', 400);
}

  await validateIssue(issueId);

  const existingVote = await Vote.findByCitizen(issueId, citizenId);

  if (!existingVote) {
    await Vote.create(issueId, citizenId, voteType);
  } else if (Number(existingVote.VOTE_TYPE) === voteType) {
    // Clicking the same voting button again removes the vote
    await Vote.delete(issueId, citizenId);
  } else {
    // Switch between upvote and downvote
    await Vote.update(issueId, citizenId, voteType);
  }

  const [counts, updatedVote] = await Promise.all([
    Vote.getCount(issueId),
    Vote.findByCitizen(issueId, citizenId),
  ]);

  res.json({
    success: true,
    data: {
      ...counts,
      user_vote: updatedVote ? Number(updatedVote.VOTE_TYPE) : null,
    },
  });
};

// DELETE /api/issues/:id/vote
// Remove the logged-in citizen's vote
exports.removeVote = async (req, res) => {
  const issueId = parseId(req.params.id, 'issue ID');
  const citizenId = currentCitizenId(req);

  await validateIssue(issueId);

  await Vote.delete(issueId, citizenId);

  const counts = await Vote.getCount(issueId);

  res.json({
    success: true,
    data: {
      ...counts,
      user_vote: null,
    },
  });
};

// GET /api/issues/:id/vote
// Get the total upvotes, downvotes and net votes
exports.getVoteCount = async (req, res) => {
  const issueId = parseId(req.params.id, 'issue ID');

  await validateIssue(issueId);

  const counts = await Vote.getCount(issueId);

  res.json({
    success: true,
    data: counts,
  });
};

// GET /api/issues/:id/vote/me
// Get the logged-in citizen's current vote
exports.getUserVote = async (req, res) => {
  const issueId = parseId(req.params.id, 'issue ID');
  const citizenId = currentCitizenId(req);

  await validateIssue(issueId);

  const vote = await Vote.findByCitizen(issueId, citizenId);

  res.json({
    success: true,
    data: {
      user_vote: vote ? Number(vote.VOTE_TYPE) : null,
    },
  });
};
