
import { useEffect, useState } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';

import { getIssueById } from '../services/issueService';
import {
  voteOnIssue,
  getVoteCount,
  getUserVote,
} from '../services/voteService';

import { useAuth } from '../Authapp';
import CommentSection from '../components/CommentSection';

const formatDate = (iso) =>
  iso
    ? new Date(iso).toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        timeZone: 'Asia/Colombo',
      })
    : 'Date unavailable';

export default function IssueDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, session, checking } = useAuth();

  const [issue, setIssue] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [votes, setVotes] = useState({
    UPVOTES: 0,
    DOWNVOTES: 0,
    NET_VOTES: 0,
  });

  const [userVote, setUserVote] = useState(null);
  const [voteLoading, setVoteLoading] = useState(false);
  const [voteError, setVoteError] = useState('');

  const isCitizen = user?.role === 'citizen';
  const isAuthenticated = !!session?.token;

  // Load issue details
  useEffect(() => {
    let ignore = false;

    const loadIssue = async () => {
      try {
        setLoading(true);
        setError('');

        const response = await getIssueById(id);

        if (!ignore) {
          setIssue(response.data);
        }
      } catch (err) {
        if (!ignore) {
          setError(
            err.response?.data?.message ||
              'Could not load this issue. Please try again.'
          );
        }
      } finally {
        if (!ignore) setLoading(false);
      }
    };

    loadIssue();

    return () => {
      ignore = true;
    };
  }, [id]);

  // Load vote counts and the current citizen's vote
  useEffect(() => {
    if (checking || !isAuthenticated) return;

    let ignore = false;

    const loadVotes = async () => {
      try {
        setVoteError('');

        const requests = [getVoteCount(id)];

        if (isCitizen) {
          requests.push(getUserVote(id));
        }

        const results = await Promise.all(requests);

        if (ignore) return;

        setVotes(results[0].data);

        if (isCitizen) {
          setUserVote(results[1].data.user_vote);
        }
      } catch (err) {
        if (!ignore) {
          setVoteError(
            err.response?.data?.message ||
              'Could not load voting information.'
          );
        }
      }
    };

    loadVotes();

    return () => {
      ignore = true;
    };
  }, [id, isAuthenticated, isCitizen, checking]);

  // Add, change, or remove a vote
  const handleVote = async (type) => {
    if (!isCitizen || voteLoading) return;

    try {
      setVoteLoading(true);
      setVoteError('');

      const response = await voteOnIssue(id, type);

      setVotes({
        UPVOTES: Number(response.data.UPVOTES),
        DOWNVOTES: Number(response.data.DOWNVOTES),
        NET_VOTES: Number(response.data.NET_VOTES),
      });

      setUserVote(response.data.user_vote);
    } catch (err) {
      setVoteError(
        err.response?.data?.message ||
          'Could not submit your vote. Please try again.'
      );
    } finally {
      setVoteLoading(false);
    }
  };

  if (loading) {
    return (
      <main className="mx-auto max-w-4xl p-6">
        <p className="text-gray-600">Loading issue details...</p>
      </main>
    );
  }

  if (error || !issue) {
    return (
      <main className="mx-auto max-w-4xl p-6">
        <p className="text-red-600">
          {error || 'Issue not found.'}
        </p>
        <Link to="/" className="mt-4 inline-block text-blue-600 underline">
          Back to home
        </Link>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-4xl p-4 sm:p-6">
      <button
  type="button"
  onClick={() => navigate(-1)}
  className="mb-5 inline-block text-sm text-blue-600 hover:underline"
>
  ← Back to previous page
</button>

      <article className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        {issue.BEFORE_PHOTO ? (
          <img
            src={issue.BEFORE_PHOTO}
            alt={`Photo of ${issue.TITLE}`}
            className="max-h-[450px] w-full object-cover"
          />
        ) : (
          <div className="flex h-48 items-center justify-center bg-gray-100 text-gray-500">
            No photo available
          </div>
        )}

        <div className="space-y-5 p-5 sm:p-7">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-blue-100 px-3 py-1 text-sm text-blue-800">
              {issue.STATUS}
            </span>

            {Number(issue.IS_EMERGENCY) === 1 && (
              <span className="rounded-full bg-red-100 px-3 py-1 text-sm font-medium text-red-700">
                Emergency
              </span>
            )}
          </div>

          <div>
            <h1 className="text-2xl font-bold text-gray-900 sm:text-3xl">
              {issue.TITLE}
            </h1>

            <p className="mt-2 text-sm text-gray-500">
              Reported on {formatDate(issue.CREATED_AT)}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 rounded-lg bg-gray-50 p-4 sm:grid-cols-2">
            <div>
              <p className="text-sm text-gray-500">Category</p>
              <p className="font-medium text-gray-900">
                {issue.CATEGORY}
              </p>
            </div>

            <div>
              <p className="text-sm text-gray-500">Ward</p>
              <p className="font-medium text-gray-900">
                {issue.WARD_NAME || issue.WARD_ID || 'Not available'}
              </p>
            </div>
          </div>

          <section>
            <h2 className="mb-2 text-lg font-semibold text-gray-900">
              Description
            </h2>

            <p className="whitespace-pre-wrap leading-7 text-gray-700">
              {issue.DESCRIPTION}
            </p>
          </section>

          {/* Voting section */}
          <section className="border-t border-gray-200 pt-5">
            <h2 className="mb-4 text-lg font-semibold text-gray-900">
              Community voting
            </h2>

            {!checking && !isAuthenticated && (
              <p className="mb-4 text-sm text-gray-600">
                Please{' '}
                <Link to="/login" className="font-medium text-blue-600 underline">
                  log in
                </Link>{' '}
                to view voting results and participate.
              </p>
            )}

            {!checking && isAuthenticated && (
              <>
                <div className="mb-4 grid grid-cols-3 gap-3 text-center">
                  <div className="rounded-lg bg-green-50 p-3">
                    <p className="text-2xl font-bold text-green-700">
                      {votes.UPVOTES}
                    </p>
                    <p className="text-sm text-gray-600">Upvotes</p>
                  </div>

                  <div className="rounded-lg bg-red-50 p-3">
                    <p className="text-2xl font-bold text-red-700">
                      {votes.DOWNVOTES}
                    </p>
                    <p className="text-sm text-gray-600">Downvotes</p>
                  </div>

                  <div className="rounded-lg bg-gray-100 p-3">
                    <p className="text-2xl font-bold text-gray-800">
                      {votes.NET_VOTES}
                    </p>
                    <p className="text-sm text-gray-600">Net votes</p>
                  </div>
                </div>

                {isCitizen && (
                  <div>
                    <p className="mb-3 text-sm text-gray-600">
                      Do you support this issue being addressed?
                    </p>

                    <div className="flex flex-wrap gap-3">
                      <button
                        type="button"
                        disabled={voteLoading}
                        onClick={() => handleVote(1)}
                        className={`rounded-lg border px-5 py-2 font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${
                          userVote === 1
                            ? 'border-green-700 bg-green-600 text-white'
                            : 'border-green-600 text-green-700 hover:bg-green-50'
                        }`}
                      >
                        👍 Upvote
                      </button>

                      <button
                        type="button"
                        disabled={voteLoading}
                        onClick={() => handleVote(-1)}
                        className={`rounded-lg border px-5 py-2 font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${
                          userVote === -1
                            ? 'border-red-700 bg-red-600 text-white'
                            : 'border-red-600 text-red-700 hover:bg-red-50'
                        }`}
                      >
                        👎 Downvote
                      </button>
                    </div>

                    <p className="mt-3 text-xs text-gray-500">
                      Select the same button again to remove your vote.
                    </p>
                  </div>
                )}

                {!isCitizen && (
                  <p className="text-sm text-gray-600">
                    You can view the community voting results, but only citizens can vote.
                  </p>
                )}
              </>
            )}

            {voteError && (
              <p className="mt-3 text-sm text-red-600">
                {voteError}
              </p>
            )}

            {voteLoading && (
              <p className="mt-3 text-sm text-gray-500">
                Updating your vote...
              </p>
            )}
          </section>

          <CommentSection issueId={id} />
          
        </div>
      </article>
    </main>
  );
}
