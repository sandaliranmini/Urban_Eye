
const Comment = require('../models/Comment');
const Issue = require('../models/Issue');
const { AppError } = require('../middleware/errorMiddleware');

// Validate positive integer IDs
function parseId(value, label) {
  if (!/^\d+$/.test(String(value)) || Number(value) < 1) {
    throw new AppError(`Invalid ${label}`, 400);
  }
  return Number(value);
}

// Get the logged-in user's author information
function getAuthor(req) {
  const kind = req.user?.kind;

  if (kind === 'citizen') {
    return {
      kind: 'citizen',
      id: req.user.citizen_id ?? req.user.id,
    };
  }

  if (kind === 'officer') {
    return {
      kind: 'officer',
      id: req.user.officer_id ?? req.user.id,
    };
  }

  throw new AppError('Only citizens and officers can comment', 403);
}

// Check whether the comment belongs to the logged-in user
function isCommentOwner(comment, author) {
  return author.kind === 'citizen'
    ? Number(comment.CITIZEN_ID) === Number(author.id)
    : Number(comment.OFFICER_ID) === Number(author.id);
}

// GET /api/issues/:id/comments
exports.getComments = async (req, res) => {
  const issueId = parseId(req.params.id, 'issue ID');

  const issue = await Issue.findById(issueId);
  if (!issue) throw new AppError('Issue not found', 404);

  const comments = await Comment.findByIssue(issueId);

  res.json({
    success: true,
    data: comments,
  });
};

// POST /api/issues/:id/comments
exports.addComment = async (req, res) => {
  const issueId = parseId(req.params.id, 'issue ID');
  const author = getAuthor(req);

  const content = req.body?.content;

  if (typeof content !== 'string' || !content.trim()) {
    throw new AppError('Comment cannot be empty', 400);
  }

  if (content.trim().length > 500) {
    throw new AppError('Comment cannot exceed 500 characters', 400);
  }

  const issue = await Issue.findById(issueId);
  if (!issue) throw new AppError('Issue not found', 404);

  let parentId = null;

  if (req.body?.parentId !== undefined && req.body.parentId !== null) {
    parentId = parseId(req.body.parentId, 'parent comment ID');

    const parent = await Comment.findById(parentId);

    if (!parent || Number(parent.ISSUE_ID) !== issueId) {
      throw new AppError('Parent comment not found for this issue', 404);
    }

    if (parent.PARENT_COMMENT_ID !== null) {
      throw new AppError('Replies cannot have further replies', 400);
    }
  }

  const commentId = await Comment.create(
    issueId,
    author,
    content.trim(),
    parentId
  );

  const comments = await Comment.findByIssue(issueId);

  res.status(201).json({
    success: true,
    message: 'Comment added successfully',
    data: {
      commentId,
      comments,
    },
  });
};

// PUT /api/comments/:commentId
exports.updateComment = async (req, res) => {
  const commentId = parseId(req.params.commentId, 'comment ID');
  const author = getAuthor(req);

  const content = req.body?.content;

  if (typeof content !== 'string' || !content.trim()) {
    throw new AppError('Comment cannot be empty', 400);
  }

  if (content.trim().length > 500) {
    throw new AppError('Comment cannot exceed 500 characters', 400);
  }

  const comment = await Comment.findById(commentId);

  if (!comment) throw new AppError('Comment not found', 404);

  if (!isCommentOwner(comment, author)) {
    throw new AppError('You can only edit your own comments', 403);
  }

  await Comment.update(commentId, content.trim());

  const comments = await Comment.findByIssue(comment.ISSUE_ID);

  res.json({
    success: true,
    message: 'Comment updated successfully',
    data: comments,
  });
};

// DELETE /api/comments/:commentId
exports.deleteComment = async (req, res) => {
  const commentId = parseId(req.params.commentId, 'comment ID');
  const author = getAuthor(req);

  const comment = await Comment.findById(commentId);

  if (!comment) throw new AppError('Comment not found', 404);

  if (!isCommentOwner(comment, author)) {
    throw new AppError('You can only delete your own comments', 403);
  }

  await Comment.delete(commentId);

  res.json({
    success: true,
    message: 'Comment deleted successfully',
    data: {
      commentId,
    },
  });
};
