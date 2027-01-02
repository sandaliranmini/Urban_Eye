import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowUp,
  Bell,
  CheckCircle2,
  ChevronRight,
  Clock,
  FileText,
  Layers,
  MapPin,
  Megaphone,
  Plus,
  RefreshCw,
  ShieldCheck,
  Wrench,
  X,
} from 'lucide-react';
import { useAuth } from '../../Authapp';
import { getAllIssues, getMyIssues } from '../../services/issueService';
import { getAllAnnouncements, getAnnouncementsByWard } from '../../services/announcementService';
import StatusBadge from '../StatusBadge';

function formatTimeAgo(dateString) {
  if (!dateString) return 'Recently';
  const diffMs = Date.now() - new Date(dateString).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export default function CitizenDashboard({ user, onNavigate, onCountsChange }) {
  const { authed } = useAuth();
  const [profile, setProfile] = useState(null);
  const [wardIssues, setWardIssues] = useState([]);
  const [wardTotal, setWardTotal] = useState(0);
  const [myReports, setMyReports] = useState([]);
  const [myReportsTotal, setMyReportsTotal] = useState(0);
  const [announcements, setAnnouncements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [dismissEmergency, setDismissEmergency] = useState(false);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const meRes = await authed('/me').catch(() => null);
      const currentProfile = meRes?.user || user;
      if (meRes?.user) setProfile(meRes.user);

      const wardId = currentProfile?.ward_id || user?.ward_id;

      const [wardRes, mineRes, annRes] = await Promise.all([
        getAllIssues(wardId ? { ward_id: wardId, limit: 100, sort: 'priority' } : { limit: 100, sort: 'priority' }),
        getMyIssues(),
        wardId
          ? getAnnouncementsByWard(wardId, { active_only: '1', limit: 20 }).catch(() => ({ data: [] }))
          : getAllAnnouncements({ active_only: '1', limit: 20 }).catch(() => ({ data: [] })),
      ]);

      const wardList = Array.isArray(wardRes?.data) ? wardRes.data : [];
      const mineList = Array.isArray(mineRes?.data) ? mineRes.data : [];
      const annList = Array.isArray(annRes?.data) ? annRes.data : [];

      const totalWard = wardRes?.pagination?.total ?? wardList.length;
      const totalMine = mineRes?.pagination?.total ?? mineList.length;

      setWardIssues(wardList);
      setWardTotal(totalWard);
      setMyReports(mineList);
      setMyReportsTotal(totalMine);
      setAnnouncements(annList);

      if (onCountsChange) {
        onCountsChange({
          wardIssuesCount: totalWard,
          myReportsCount: totalMine,
          announcementsCount: annList.length,
        });
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          'Failed to load dashboard data. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  }, [authed, user, onCountsChange]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const activeEmergency = useMemo(() => {
    return (
      wardIssues.find(
        (i) => Boolean(Number(i.IS_EMERGENCY)) && !['Resolved', 'Closed'].includes(i.STATUS)
      ) || null
    );
  }, [wardIssues]);

  const metrics = useMemo(() => {
    const myOpen = myReports.filter((i) => i.STATUS === 'Open').length;
    const myInProgress = myReports.filter((i) => i.STATUS === 'In Progress').length;
    const myResolved = myReports.filter((i) => ['Resolved', 'Closed'].includes(i.STATUS)).length;

    const wardOpen = wardIssues.filter((i) => i.STATUS === 'Open').length;
    const wardInProgress = wardIssues.filter((i) => i.STATUS === 'In Progress').length;
    const wardActive = wardOpen + wardInProgress;
    const wardEmergencies = wardIssues.filter(
      (i) => Boolean(Number(i.IS_EMERGENCY)) && !['Resolved', 'Closed'].includes(i.STATUS)
    ).length;
    const wardResolved = wardIssues.filter((i) => ['Resolved', 'Closed'].includes(i.STATUS)).length;
    const resolutionRate =
      wardIssues.length > 0 ? Math.round((wardResolved / wardIssues.length) * 100) : 0;

    return {
      myTotal: myReportsTotal,
      myOpen,
      myInProgress,
      myResolved,
      wardTotal,
      wardOpen,
      wardInProgress,
      wardActive,
      wardEmergencies,
      wardResolved,
      resolutionRate,
    };
  }, [myReports, myReportsTotal, wardIssues, wardTotal]);

  const priorityWardIssues = useMemo(() => {
    return [...wardIssues]
      .sort((a, b) => {
        const aEm = Number(a.IS_EMERGENCY) ? 1 : 0;
        const bEm = Number(b.IS_EMERGENCY) ? 1 : 0;
        if (aEm !== bEm) return bEm - aEm;
        const voteDiff = Number(b.NET_VOTES ?? 0) - Number(a.NET_VOTES ?? 0);
        if (voteDiff !== 0) return voteDiff;
        return new Date(b.CREATED_AT) - new Date(a.CREATED_AT);
      })
      .slice(0, 3);
  }, [wardIssues]);

  const recentMyReports = useMemo(() => {
    return [...myReports]
      .sort((a, b) => new Date(b.CREATED_AT) - new Date(a.CREATED_AT))
      .slice(0, 3);
  }, [myReports]);

  const activeUser = profile || user;
  const wardName = activeUser?.ward_name || (activeUser?.ward_id ? `Ward #${activeUser.ward_id}` : 'Your Ward');
  const councilName = activeUser?.council_name || 'Municipal Council';
  const emailVerified = Boolean(activeUser?.email_verified);
  const credibilityScore = Math.min(100, Math.max(0, Number(activeUser?.credibility_score) || 0));

  return (
    <div className="mx-auto flex w-full max-w-[1080px] flex-col gap-6">
      {/* Error banner */}
      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={loadDashboard}
            className="rounded-lg border border-red-300 bg-white px-3 py-1 text-xs font-semibold text-red-700 hover:bg-red-50"
          >
            Retry
          </button>
        </div>
      )}

      {/* 1. Active Emergency Alert Banner */}
      {activeEmergency && !dismissEmergency && (
        <section
          aria-label="Active Ward Emergency Alert"
          className="rounded-xl border border-red-200 bg-[#FFF5F5] p-4 sm:p-5"
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex min-w-0 flex-1 items-start gap-3.5">
              <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-red-200 bg-red-100 text-[#D92D20]">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded bg-[#D92D20] px-2 py-0.5 text-[11px] font-bold tracking-wide text-white uppercase">
                    Ward Emergency Alert
                  </span>
                  <span className="text-xs font-semibold text-red-900">
                    {activeEmergency.WARD_NAME || wardName}
                  </span>
                </div>
                <p className="text-sm leading-5 text-slate-900">
                  <strong className="font-semibold">{activeEmergency.TITLE}</strong>
                  {activeEmergency.DESCRIPTION ? (
                    <span className="text-slate-600"> — {activeEmergency.DESCRIPTION}</span>
                  ) : null}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2.5">
              <Link
                to={`/issue/${activeEmergency.ISSUE_ID}`}
                className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#D92D20] px-3.5 text-xs font-semibold text-white transition hover:bg-red-700"
              >
                <span>View Alert</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </Link>
              <button
                type="button"
                onClick={() => setDismissEmergency(true)}
                aria-label="Dismiss emergency alert"
                className="rounded-lg p-1 text-slate-400 transition hover:bg-red-100 hover:text-red-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        </section>
      )}

      {/* 2. Dashboard Header */}
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="space-y-1.5">
          <h1 className="m-0 text-3xl font-bold tracking-tight text-[#17324D]">
            Citizen Dashboard
          </h1>
          <p className="m-0 max-w-2xl text-sm leading-5 text-slate-600">
            Welcome back, <strong className="font-semibold text-slate-800">{activeUser?.full_name}</strong>. Track civic issues in{' '}
            <strong className="font-semibold text-slate-800">{wardName}</strong> ({councilName}), vote on community priorities, and follow official ward updates.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={loadDashboard}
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

      {/* 3. KPI Summary Cards Row (4 Cards) */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* Card 1: My Reports */}
        <button
          type="button"
          onClick={() => onNavigate && onNavigate('mine')}
          className="flex flex-col rounded-xl border border-slate-200 bg-white p-5 text-left shadow-xs transition hover:border-blue-300 hover:shadow-sm"
        >
          <div className="flex w-full items-center justify-between gap-2">
            <span className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">
              My Reports
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
              <FileText className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2.5 text-3xl font-bold text-[#17324D]">
            {loading ? '—' : metrics.myTotal}
          </div>
          <div className="mt-2 text-xs font-medium text-slate-500">
            <span className="text-blue-700">{metrics.myOpen} Open</span>
            <span className="mx-1.5 text-slate-300">•</span>
            <span className="text-amber-700">{metrics.myInProgress} In Progress</span>
          </div>
        </button>

        {/* Card 2: Active Ward Issues */}
        <button
          type="button"
          onClick={() => onNavigate && onNavigate('allIssues')}
          className="flex flex-col rounded-xl border border-slate-200 bg-white p-5 text-left shadow-xs transition hover:border-indigo-300 hover:shadow-sm"
        >
          <div className="flex w-full items-center justify-between gap-2">
            <span className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">
              Active Ward Issues
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
              <Layers className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2.5 text-3xl font-bold text-[#17324D]">
            {loading ? '—' : metrics.wardActive}
          </div>
          <div className="mt-2 text-xs font-medium text-slate-500">
            <span>{metrics.wardTotal} Total reported in ward</span>
          </div>
        </button>

        {/* Card 3: Emergency Alerts */}
        <button
          type="button"
          onClick={() => onNavigate && onNavigate('allIssues')}
          className={`relative flex flex-col overflow-hidden rounded-xl border bg-white p-5 text-left shadow-xs transition hover:shadow-sm ${
            metrics.wardEmergencies > 0
              ? 'border-red-200 hover:border-red-300'
              : 'border-slate-200 hover:border-slate-300'
          }`}
        >
          {metrics.wardEmergencies > 0 && (
            <span className="absolute inset-x-0 top-0 h-1 bg-[#D92D20]" aria-hidden="true" />
          )}
          <div className="flex w-full items-center justify-between gap-2">
            <span
              className={`text-[11px] font-bold tracking-wider uppercase ${
                metrics.wardEmergencies > 0 ? 'text-[#D92D20]' : 'text-slate-500'
              }`}
            >
              Emergency Alerts
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-red-50 text-[#D92D20]">
              <AlertTriangle className="h-4 w-4" />
            </span>
          </div>
          <div
            className={`mt-2.5 text-3xl font-bold ${
              metrics.wardEmergencies > 0 ? 'text-[#D92D20]' : 'text-[#17324D]'
            }`}
          >
            {loading ? '—' : String(metrics.wardEmergencies).padStart(2, '0')}
          </div>
          <div className="mt-2 text-xs font-medium text-slate-500">
            {metrics.wardEmergencies > 0 ? (
              <span className="text-[#D92D20]">Active hazards in your ward</span>
            ) : (
              <span className="text-[#23845B]">No active emergencies</span>
            )}
          </div>
        </button>

        {/* Card 4: Resolved in Ward */}
        <button
          type="button"
          onClick={() => onNavigate && onNavigate('allIssues')}
          className="flex flex-col rounded-xl border border-slate-200 bg-white p-5 text-left shadow-xs transition hover:border-emerald-300 hover:shadow-sm"
        >
          <div className="flex w-full items-center justify-between gap-2">
            <span className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">
              Resolved in Ward
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-[#23845B]">
              <CheckCircle2 className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2.5 text-3xl font-bold text-[#23845B]">
            {loading ? '—' : metrics.wardResolved}
          </div>
          <div className="mt-2 text-xs font-medium text-slate-500">
            <span className="font-semibold text-emerald-700">{metrics.resolutionRate}%</span> resolution rate
          </div>
        </button>
      </section>

      {/* 4. Citizen Action Hub (Matching AdminDashboard Hub) */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <div className="mb-4">
          <h2 className="m-0 text-lg font-bold text-[#17324D]">Citizen Hub</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Quick access to reporting, tracking, voting, and official ward notices.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {/* Module 1: Report an Issue */}
          <button
            type="button"
            onClick={() => onNavigate && onNavigate('report')}
            className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/50 p-4 text-left transition hover:border-[#23845B] hover:bg-white hover:shadow-xs"
          >
            <div>
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-100 text-[#23845B]">
                  <Plus className="h-5 w-5" />
                </div>
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                    emailVerified
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {emailVerified ? 'Ready' : 'Verify Email'}
                </span>
              </div>
              <h3 className="text-sm font-bold text-[#17324D]">Report an Issue</h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">
                Submit a new hazard or civic problem with photo proof.
              </p>
            </div>
            <div className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#23845B]">
              <span>Start report</span>
              <ChevronRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
            </div>
          </button>

          {/* Module 2: My Reports */}
          <button
            type="button"
            onClick={() => onNavigate && onNavigate('mine')}
            className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/50 p-4 text-left transition hover:border-blue-500 hover:bg-white hover:shadow-xs"
          >
            <div>
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-100 text-blue-600">
                  <FileText className="h-5 w-5" />
                </div>
                <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[11px] font-semibold text-blue-800">
                  {metrics.myTotal} Submitted
                </span>
              </div>
              <h3 className="text-sm font-bold text-[#17324D]">My Reports</h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">
                Track status updates, officer remarks, and closure proofs.
              </p>
            </div>
            <div className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-blue-700">
              <span>Track reports</span>
              <ChevronRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
            </div>
          </button>

          {/* Module 3: All Ward Issues */}
          <button
            type="button"
            onClick={() => onNavigate && onNavigate('allIssues')}
            className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/50 p-4 text-left transition hover:border-purple-500 hover:bg-white hover:shadow-xs"
          >
            <div>
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-purple-100 text-purple-600">
                  <MapPin className="h-5 w-5" />
                </div>
                <span className="rounded-full bg-purple-100 px-2 py-0.5 text-[11px] font-semibold text-purple-800">
                  {metrics.wardActive} Active
                </span>
              </div>
              <h3 className="text-sm font-bold text-[#17324D]">All Ward Issues</h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">
                Browse community reports and upvote urgent local matters.
              </p>
            </div>
            <div className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-purple-700">
              <span>Explore issues</span>
              <ChevronRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
            </div>
          </button>

          {/* Module 4: Ward Announcements */}
          <button
            type="button"
            onClick={() => onNavigate && onNavigate('announcements')}
            className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/50 p-4 text-left transition hover:border-amber-500 hover:bg-white hover:shadow-xs"
          >
            <div>
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-100 text-amber-600">
                  <Megaphone className="h-5 w-5" />
                </div>
                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                  {announcements.length} Live
                </span>
              </div>
              <h3 className="text-sm font-bold text-[#17324D]">Ward Announcements</h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">
                Official outages, safety alerts, and municipal notices.
              </p>
            </div>
            <div className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-amber-700">
              <span>Read notices</span>
              <ChevronRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
            </div>
          </button>
        </div>
      </section>

      {/* 5. Main Two-Column Content Grid */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Column (7 cols): Priority Ward Issues + My Recent Reports */}
        <div className="flex flex-col gap-6 lg:col-span-7">
          {/* Priority Ward Issues */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="m-0 text-base font-bold text-[#17324D]">
                    Priority Issues in {wardName}
                  </h2>
                  <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700">
                    Top Voted
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-slate-500">
                  High-priority local matters needing community attention and verification.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate && onNavigate('allIssues')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#17324D] hover:text-[#23845B]"
              >
                <span>View All ({metrics.wardTotal})</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {loading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((n) => (
                  <div key={n} className="h-20 animate-pulse rounded-xl bg-slate-100" />
                ))}
              </div>
            ) : priorityWardIssues.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 px-4 py-10 text-center text-sm text-slate-500">
                No issues have been reported in your ward yet.
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                {priorityWardIssues.map((issue) => {
                  const isEm = Boolean(Number(issue.IS_EMERGENCY));
                  return (
                    <div
                      key={issue.ISSUE_ID}
                      className={`flex flex-col justify-between gap-3 rounded-xl border p-3.5 transition sm:flex-row sm:items-center ${
                        isEm
                          ? 'border-red-200 bg-red-50/40'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <div className="flex min-w-0 flex-1 items-start gap-3">
                        <div
                          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
                            isEm
                              ? 'bg-red-100 text-[#D92D20]'
                              : issue.STATUS === 'In Progress'
                                ? 'bg-blue-100 text-blue-600'
                                : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {isEm ? (
                            <AlertTriangle className="h-5 w-5" />
                          ) : issue.STATUS === 'In Progress' ? (
                            <Wrench className="h-5 w-5" />
                          ) : (
                            <Clock className="h-5 w-5" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="mb-1 flex flex-wrap items-center gap-1.5">
                            <StatusBadge status={issue.STATUS} emergency={isEm} />
                            <span className="text-[11px] font-medium text-slate-500">
                              {issue.CATEGORY}
                            </span>
                          </div>
                          <h3 className="truncate text-sm font-semibold text-[#17324D]">
                            {issue.TITLE}
                          </h3>
                          <p className="mt-0.5 text-xs text-slate-500">
                            ID #{issue.ISSUE_ID} • {issue.WARD_NAME || wardName} • {formatTimeAgo(issue.CREATED_AT)}
                          </p>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center justify-between gap-3 sm:flex-col sm:items-end sm:gap-1.5">
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-bold ${
                            isEm ? 'text-[#D92D20]' : 'text-[#23845B]'
                          }`}
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                          {Number(issue.NET_VOTES ?? 0)} votes
                        </span>
                        <Link
                          to={`/issue/${issue.ISSUE_ID}`}
                          className={`inline-flex items-center rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                            isEm
                              ? 'bg-[#D92D20] text-white hover:bg-red-700'
                              : 'border border-slate-300 bg-white text-[#17324D] hover:bg-[#17324D] hover:text-white'
                          }`}
                        >
                          View & Vote
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* My Recent Reports */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="m-0 text-base font-bold text-[#17324D]">My Recent Reports</h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Latest status updates on issues you personally submitted.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate && onNavigate('mine')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#17324D] hover:text-[#23845B]"
              >
                <span>View All ({metrics.myTotal})</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {loading ? (
              <div className="space-y-2.5">
                {[1, 2].map((n) => (
                  <div key={n} className="h-16 animate-pulse rounded-lg bg-slate-100" />
                ))}
              </div>
            ) : recentMyReports.length === 0 ? (
              <div className="flex flex-col items-center rounded-xl border border-dashed border-slate-300 px-4 py-8 text-center">
                <p className="text-sm font-medium text-slate-600">
                  You haven&apos;t reported any issues yet.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate && onNavigate('report')}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-[#17324D] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1e4266]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Submit Your First Report
                </button>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {recentMyReports.map((report) => (
                  <Link
                    key={report.ISSUE_ID}
                    to={`/issue/${report.ISSUE_ID}`}
                    className="flex items-center justify-between gap-3 py-3 transition first:pt-0 last:pb-0 hover:bg-slate-50/70"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="mb-1 flex flex-wrap items-center gap-2">
                        <StatusBadge
                          status={report.STATUS}
                          emergency={Boolean(Number(report.IS_EMERGENCY))}
                        />
                        <span className="text-xs text-slate-400">
                          {formatTimeAgo(report.CREATED_AT)}
                        </span>
                      </div>
                      <p className="truncate text-sm font-semibold text-[#17324D]">
                        {report.TITLE}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-3">
                      <span className="text-xs font-semibold text-[#23845B]">
                        {Number(report.NET_VOTES ?? 0)} votes
                      </span>
                      <ChevronRight className="h-4 w-4 text-slate-400" />
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Column (5 cols): My Ward Dark Card + Live Ward Announcements */}
        <div className="flex flex-col gap-6 lg:col-span-5">
          {/* Dark Ward & Credibility Card (matching AdminDashboard dark card) */}
          <div className="flex flex-col gap-5 rounded-xl bg-gradient-to-br from-[#17324D] to-[#0F2438] p-5 text-white shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold tracking-wider text-slate-300 uppercase">
                My Ward &amp; Standing
              </span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  emailVerified
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'bg-amber-500/20 text-amber-200'
                }`}
              >
                {emailVerified ? 'Verified Citizen' : 'Email Unverified'}
              </span>
            </div>

            <div>
              <h3 className="m-0 text-xl font-bold text-white">{wardName}</h3>
              <p className="mt-1 text-xs text-slate-300">{councilName}</p>
            </div>

            {/* Stats Bar */}
            <div className="grid grid-cols-3 gap-2 rounded-lg bg-white/10 p-3 text-center">
              <div>
                <div className="text-lg font-bold text-white">{metrics.myTotal}</div>
                <div className="text-[11px] text-slate-300">My Reports</div>
              </div>
              <div className="border-x border-white/15">
                <div className="text-lg font-bold text-white">{metrics.wardTotal}</div>
                <div className="text-[11px] text-slate-300">Ward Issues</div>
              </div>
              <div>
                <div className="text-lg font-bold text-emerald-300">{metrics.wardResolved}</div>
                <div className="text-[11px] text-slate-300">Resolved</div>
              </div>
            </div>

            {/* Credibility Score */}
            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 font-medium text-slate-200">
                  <ShieldCheck className="h-4 w-4 text-emerald-400" />
                  Credibility Score
                </span>
                <span className="font-bold text-white">{credibilityScore} / 100</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-white/15">
                <div
                  className="h-full rounded-full bg-emerald-400 transition-all"
                  style={{ width: `${credibilityScore}%` }}
                />
              </div>
              <p className="mt-1.5 text-[11px] text-slate-300">
                Built from verified, accurate civic reports in your community.
              </p>
            </div>

            <button
              type="button"
              onClick={() => onNavigate && onNavigate('profile')}
              className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg bg-white/15 px-4 text-xs font-semibold text-white transition hover:bg-white/25"
            >
              <span>Manage My Profile</span>
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {/* Live Ward Announcements Feed */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="mb-4 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Bell className="h-4 w-4 text-amber-600" />
                <h2 className="m-0 text-base font-bold text-[#17324D]">Ward Announcements</h2>
              </div>
              <span className="rounded bg-amber-100 px-2 py-0.5 text-[10px] font-bold tracking-wider text-amber-800 uppercase">
                Live Feed
              </span>
            </div>

            {loading ? (
              <div className="space-y-3">
                {[1, 2].map((n) => (
                  <div key={n} className="h-20 animate-pulse rounded-lg bg-slate-100" />
                ))}
              </div>
            ) : announcements.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 px-4 py-8 text-center text-xs text-slate-500">
                No active announcements for {wardName} right now.
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                {announcements.slice(0, 3).map((a) => {
                  const id = a.ANNOUNCEMENT_ID ?? a.announcement_id ?? a.id;
                  const title = a.TITLE ?? a.title ?? 'Ward Announcement';
                  const body = a.BODY ?? a.body ?? '';
                  const category = a.CATEGORY ?? a.category ?? 'Maintenance';
                  const isPinned = Boolean(a.IS_PINNED ?? a.is_pinned);
                  const createdAt = a.CREATED_AT ?? a.created_at;
                  const highlight = category.toLowerCase() === 'safety' || isPinned;

                  return (
                    <div
                      key={id}
                      className={`rounded-lg border p-3.5 ${
                        highlight
                          ? 'border-amber-200 bg-amber-50/70'
                          : 'border-slate-200 bg-slate-50/70'
                      }`}
                    >
                      <div className="mb-1 flex items-start justify-between gap-2">
                        <span
                          className={`text-xs font-bold ${
                            highlight ? 'text-amber-900' : 'text-[#17324D]'
                          }`}
                        >
                          {title}
                        </span>
                        <span className="shrink-0 text-[11px] font-medium text-slate-500">
                          {formatTimeAgo(createdAt)}
                        </span>
                      </div>
                      <p className="line-clamp-2 text-xs leading-relaxed text-slate-600">{body}</p>
                    </div>
                  );
                })}
              </div>
            )}

            <button
              type="button"
              onClick={() => onNavigate && onNavigate('announcements')}
              className="mt-4 inline-flex w-full items-center justify-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-[#17324D] transition hover:border-slate-300 hover:bg-slate-100"
            >
              <span>View All Announcements</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
