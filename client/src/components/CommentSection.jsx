
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../Authapp';
import {
  getComments,
  addComment,
  updateComment,
  deleteComment,
} from '../services/commentService';

const formatTimestamp = (date) =>
  date
    ? new Date(date).toLocaleString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'Asia/Colombo',
      })
    : 'Date unavailable';

const getErrorMessage = (error) =>
  error.response?.data?.message || 'Something went wrong. Please try again.';

function CommentItem({
  comment,
  user,
  onReply,
  onEdit,
  onDelete,
  editingId,
  editContent,
  setEditContent,
  onSaveEdit,
  saving,
}) {
  const isOwner =
    user?.kind === 'citizen'
      ? Number(comment.CITIZEN_ID) === Number(user.id)
      : user?.kind === 'officer'
        ? Number(comment.OFFICER_ID) === Number(user.id)
        : false;

  const initials = (comment.AUTHOR_NAME || 'U')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();

  const isEditing = editingId === comment.COMMENT_ID;

  return (
    <div className="rounded-lg border border-gray-200 p-4">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-100 font-semibold text-blue-700">
          {initials}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-gray-900">
              {comment.AUTHOR_NAME || 'Unknown user'}
            </span>

            <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-600">
              {comment.AUTHOR_TYPE === 'officer' ? 'Officer' : 'Citizen'}
            </span>
          </div>

          <p className="mt-1 text-xs text-gray-500">
            {formatTimestamp(comment.CREATED_AT)}
          </p>

          {isEditing ? (
            <div className="mt-3">
              <textarea
                value={editContent}
                onChange={(e) => setEditContent(e.target.value)}
                maxLength={500}
                rows={3}
                className="w-full rounded-lg border border-gray-300 p-3 text-sm focus:border-blue-500 focus:outline-none"
              />

              <p className="mt-1 text-right text-xs text-gray-500">
                {editContent.length}/500
              </p>

              <div className="mt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => onSaveEdit(comment.COMMENT_ID)}
                  disabled={saving || !editContent.trim()}
                  className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  Save
                </button>

                <button
                  type="button"
                  onClick={() => onEdit(null)}
                  className="rounded-lg border border-gray-300 px-4 py-2 text-sm"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <p className="mt-3 whitespace-pre-wrap break-words text-sm text-gray-700">
              {comment.BODY}
            </p>
          )}

          {!isEditing && (
            <div className="mt-3 flex flex-wrap gap-4 text-sm">
              {Number(comment.PARENT_COMMENT_ID) === 0 ||
              comment.PARENT_COMMENT_ID === null ? (
                <button
                  type="button"
                  onClick={() => onReply(comment.COMMENT_ID)}
                  className="font-medium text-blue-600 hover:underline"
                >
                  Reply
                </button>
              ) : null}

              {isOwner && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      onEdit(comment.COMMENT_ID);
                      setEditContent(comment.BODY);
                    }}
                    className="font-medium text-gray-600 hover:underline"
                  >
                    Edit
                  </button>

                  <button
                    type="button"
                    onClick={() => onDelete(comment.COMMENT_ID)}
                    className="font-medium text-red-600 hover:underline"
                  >
                    Delete
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function CommentSection({ issueId }) {
  const { user, session, checking } = useAuth();

  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [content, setContent] = useState('');
  const [replyTo, setReplyTo] = useState(null);
  const [replyContent, setReplyContent] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editContent, setEditContent] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadComments = async () => {
    try {
      setError('');
      const result = await getComments(issueId);
      setComments(result.data || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!checking && session?.token) {
      loadComments();
    } else if (!checking) {
      setLoading(false);
    }
  }, [issueId, checking, session?.token]);

  const handleAddComment = async (parentId = null) => {
    const text = parentId ? replyContent : content;

    if (!text.trim()) return;

    try {
      setSubmitting(true);
      setError('');

      await addComment(issueId, text.trim(), parentId);

      if (parentId) {
        setReplyContent('');
        setReplyTo(null);
      } else {
        setContent('');
      }

      await loadComments();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveEdit = async (commentId) => {
    if (!editContent.trim()) return;

    try {
      setSaving(true);
      setError('');

      await updateComment(commentId, editContent.trim());

      setEditingId(null);
      setEditContent('');
      await loadComments();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (commentId) => {
    if (!window.confirm('Are you sure you want to delete this comment?')) {
      return;
    }

    try {
      setError('');
      await deleteComment(commentId);
      await loadComments();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  if (checking) return null;

  return (
    <section className="mt-8 border-t border-gray-200 pt-6">
      <div className="mb-5 flex items-center justify-between">
        <h2 className="text-lg font-semibold text-gray-900">
          Comments ({comments.length})
        </h2>
      </div>

      {!session?.token ? (
        <p className="rounded-lg bg-gray-50 p-4 text-sm text-gray-600">
          Please{' '}
          <Link to="/login" className="font-medium text-blue-600 underline">
            log in
          </Link>{' '}
          to view and participate in the discussion.
        </p>
      ) : (
        <>
          <div className="mb-6">
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              maxLength={500}
              rows={3}
              placeholder="Share your thoughts about this issue..."
              className="w-full rounded-lg border border-gray-300 p-3 text-sm focus:border-blue-500 focus:outline-none"
            />

            <div className="mt-2 flex items-center justify-between">
              <span className="text-xs text-gray-500">
                {content.length}/500 characters
              </span>

              <button
                type="button"
                onClick={() => handleAddComment()}
                disabled={submitting || !content.trim()}
                className="rounded-lg bg-blue-600 px-5 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {submitting ? 'Posting...' : 'Post comment'}
              </button>
            </div>
          </div>

          {error && (
            <p className="mb-4 text-sm text-red-600">{error}</p>
          )}

          {loading ? (
            <p className="py-4 text-sm text-gray-500">
              Loading comments...
            </p>
          ) : comments.length === 0 ? (
            <p className="rounded-lg bg-gray-50 p-4 text-center text-sm text-gray-500">
              No comments yet. Be the first to comment.
            </p>
          ) : (
            <div className="space-y-4">
              {comments
                .filter((comment) => comment.PARENT_COMMENT_ID === null)
                .map((comment) => {
                  const replies = comments.filter(
                    (reply) =>
                      Number(reply.PARENT_COMMENT_ID) ===
                      Number(comment.COMMENT_ID)
                  );

                  return (
                    <div key={comment.COMMENT_ID} className="space-y-3">
                      <CommentItem
                        comment={comment}
                        user={user}
                        onReply={(id) => {
                          setReplyTo(replyTo === id ? null : id);
                          setReplyContent('');
                        }}
                        onEdit={setEditingId}
                        onDelete={handleDelete}
                        editingId={editingId}
                        editContent={editContent}
                        setEditContent={setEditContent}
                        onSaveEdit={handleSaveEdit}
                        saving={saving}
                      />

                      {replyTo === comment.COMMENT_ID && (
                        <div className="ml-6 rounded-lg bg-gray-50 p-3">
                          <textarea
                            value={replyContent}
                            onChange={(e) => setReplyContent(e.target.value)}
                            maxLength={500}
                            rows={2}
                            placeholder="Write a reply..."
                            className="w-full rounded-lg border border-gray-300 p-3 text-sm focus:border-blue-500 focus:outline-none"
                          />

                          <div className="mt-2 flex items-center justify-between">
                            <span className="text-xs text-gray-500">
                              {replyContent.length}/500
                            </span>

                            <div className="flex gap-2">
                              <button
                                type="button"
                                onClick={() => handleAddComment(comment.COMMENT_ID)}
                                disabled={submitting || !replyContent.trim()}
                                className="rounded-lg bg-blue-600 px-4 py-2 text-sm text-white disabled:opacity-50"
                              >
                                Reply
                              </button>

                              <button
                                type="button"
                                onClick={() => setReplyTo(null)}
                                className="rounded-lg border border-gray-300 px-4 py-2 text-sm"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        </div>
                      )}

                      {replies.length > 0 && (
                        <div className="ml-6 space-y-3 border-l-2 border-gray-200 pl-4">
                          {replies.map((reply) => (
                            <CommentItem
                              key={reply.COMMENT_ID}
                              comment={reply}
                              user={user}
                              onReply={() => {}}
                              onEdit={setEditingId}
                              onDelete={handleDelete}
                              editingId={editingId}
                              editContent={editContent}
                              setEditContent={setEditContent}
                              onSaveEdit={handleSaveEdit}
                              saving={saving}
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
            </div>
          )}
        </>
      )}
    </section>
  );
}
