import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowUp,
  Calendar,
  CheckCircle2,
  Clock,
  FileText,
  FolderOpen,
  MapPin,
  Plus,
  RefreshCw,
} from 'lucide-react';
import StatusBadge from '../StatusBadge';
import { getMyIssues } from '../../services/issueService';

const STATUS_TABS = ['All', 'Open', 'In Progress', 'Resolved', 'Disputed', 'Closed'];

const formatDate = (iso) => {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Colombo',
  });
};

function ReportSkeleton() {
  return (
    <div className="animate-pulse overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="flex flex-col gap-4 p-5 sm:flex-row">
        <div className="h-28 w-full rounded-lg bg-slate-200 sm:w-40 sm:shrink-0" />
        <div className="flex-1 space-y-3">
          <div className="h-4 w-32 rounded bg-slate-200" />
          <div className="h-5 w-2/3 rounded bg-slate-200" />
          <div className="h-4 w-full rounded bg-slate-200" />
          <div className="h-4 w-1/2 rounded bg-slate-200" />
        </div>
      </div>
    </div>
  );
}

export default function MyReports({ onNavigate, onCountsChange }) {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeStatus, setActiveStatus] = useState('All');

  const fetchReports = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await getMyIssues();
      const list = Array.isArray(res?.data) ? res.data : [];
      setReports(list);
      if (onCountsChange) {
        onCountsChange({ myReportsCount: res?.pagination?.total ?? list.length });
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          'Could not load your reports. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  }, [onCountsChange]);

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  const counts = useMemo(() => {
    const map = { All: reports.length, Open: 0, 'In Progress': 0, Resolved: 0, Disputed: 0, Closed: 0 };
    for (const r of reports) {
      if (map[r.STATUS] !== undefined) map[r.STATUS] += 1;
    }
    return map;
  }, [reports]);

  const filteredReports = useMemo(() => {
    if (activeStatus === 'All') return reports;
    return reports.filter((r) => r.STATUS === activeStatus);
  }, [reports, activeStatus]);

  return (
    <div className="mx-auto flex w-full max-w-[1080px] flex-col gap-6">
      {/* Header */}
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="m-0 text-3xl font-bold tracking-tight text-[#17324D]">My Reports</h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Track the progress, votes, and resolution updates for every issue you have submitted.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={fetchReports}
            disabled={loading}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => onNavigate && onNavigate('report')}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#17324D] px-4 text-sm font-semibold text-white transition hover:bg-[#1e4266]"
          >
            <Plus className="h-4 w-4" />
            Report an Issue
          </button>
        </div>
      </section>

      {/* Summary KPI Row */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">Total Submitted</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
              <FileText className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 text-2xl font-bold text-[#17324D]">{counts.All}</div>
          <p className="mt-1 text-xs text-slate-500">All issues you reported</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">Open</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
              <FolderOpen className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 text-2xl font-bold text-amber-700">{counts.Open}</div>
          <p className="mt-1 text-xs text-slate-500">Awaiting field action</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">In Progress</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
              <Clock className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 text-2xl font-bold text-indigo-700">{counts['In Progress']}</div>
          <p className="mt-1 text-xs text-slate-500">Being worked on by council</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">Resolved / Closed</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-[#23845B]">
              <CheckCircle2 className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 text-2xl font-bold text-[#23845B]">{counts.Resolved + counts.Closed}</div>
          <p className="mt-1 text-xs text-slate-500">
            {counts.Disputed > 0 ? `${counts.Disputed} disputed` : 'Completed reports'}
          </p>
        </div>
      </section>

      {/* Filter Pills */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3" role="tablist" aria-label="Filter reports by status">
        {STATUS_TABS.map((status) => {
          const active = activeStatus === status;
          return (
            <button
              key={status}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveStatus(status)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                active
                  ? 'border-[#17324D] bg-[#17324D] text-white'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50'
              }`}
            >
              <span>{status}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                  active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                }`}
              >
                {counts[status] ?? 0}
              </span>
            </button>
          );
        })}
      </div>

      {/* Error */}
      {error && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={fetchReports}
            className="rounded-lg border border-red-300 bg-white px-3 py-1 text-xs font-semibold text-red-700 hover:bg-red-50"
          >
            Try again
          </button>
        </div>
      )}

      {/* Loading */}
      {loading && !error && (
        <div className="flex flex-col gap-3">
          <ReportSkeleton />
          <ReportSkeleton />
          <ReportSkeleton />
        </div>
      )}

      {/* Empty State */}
      {!loading && !error && filteredReports.length === 0 && (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-500">
            <FileText className="h-6 w-6" />
          </div>
          <h2 className="text-base font-semibold text-[#17324D]">
            {activeStatus === 'All'
              ? 'You have not submitted any reports yet'
              : `No ${activeStatus.toLowerCase()} reports`}
          </h2>
          <p className="mt-1 max-w-md text-sm text-slate-500">
            {activeStatus === 'All'
              ? 'Spotted a road hazard, drainage blockage, or street lighting issue? Submit a report to alert your council.'
              : 'Try switching to another status tab to see your other reports.'}
          </p>
          {activeStatus === 'All' ? (
            <button
              type="button"
              onClick={() => onNavigate && onNavigate('report')}
              className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-[#17324D] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1e4266]"
            >
              <Plus className="h-4 w-4" />
              Report Your First Issue
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setActiveStatus('All')}
              className="mt-4 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Show all reports
            </button>
          )}
        </div>
      )}

      {/* Report List */}
      {!loading && !error && filteredReports.length > 0 && (
        <div className="flex flex-col gap-3">
          {filteredReports.map((issue) => (
            <article
              key={issue.ISSUE_ID}
              className={`overflow-hidden rounded-xl border bg-white p-4 shadow-xs transition hover:border-slate-300 hover:shadow-sm sm:p-5 ${
                Number(issue.IS_EMERGENCY) === 1 ? 'border-red-200 bg-red-50/20' : 'border-slate-200'
              }`}
            >
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                {issue.BEFORE_PHOTO ? (
                  <img
                    src={issue.BEFORE_PHOTO}
                    alt={issue.TITLE}
                    loading="lazy"
                    className="h-32 w-full rounded-lg object-cover sm:h-24 sm:w-32 sm:shrink-0"
                  />
                ) : (
                  <div className="flex h-24 w-full items-center justify-center rounded-lg bg-slate-100 text-xs font-medium text-slate-500 sm:w-32 sm:shrink-0">
                    No photo
                  </div>
                )}

                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={issue.STATUS} emergency={Boolean(Number(issue.IS_EMERGENCY))} />
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                      {issue.CATEGORY}
                    </span>
                    <span className="font-mono text-xs text-slate-400">#{issue.ISSUE_ID}</span>
                  </div>

                  <h3 className="truncate text-base font-semibold text-[#17324D]">{issue.TITLE}</h3>
                  <p className="line-clamp-2 text-sm text-slate-600">{issue.DESCRIPTION}</p>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-slate-400" />
                      {issue.WARD_NAME || `Ward #${issue.WARD_ID}`}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5 text-slate-400" />
                      {formatDate(issue.CREATED_AT)}
                    </span>
                    <span className="inline-flex items-center gap-1 font-semibold text-[#23845B]">
                      <ArrowUp className="h-3.5 w-3.5" />
                      {Number(issue.NET_VOTES ?? 0)} votes
                    </span>
                  </div>
                </div>

                <div className="flex shrink-0 sm:flex-col sm:items-end">
                  <Link
                    to={`/issue/${issue.ISSUE_ID}`}
                    className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-[#17324D] transition hover:border-[#17324D] hover:bg-[#17324D] hover:text-white"
                  >
                    View Details
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
