import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  ArrowRight,
  Camera,
  UserCheck,
  CheckCircle2,
  ThumbsUp,
  AlertTriangle,
  Lightbulb,
  Bell,
  MapPin,
  Calendar,
  Shield,
  Plus,
  Mail,
  Phone,
  ChevronDown,
  Eye,
  Droplets,
  Trash2,
  Building2,
  Clock,
  Users,
  Layers,
  Activity,
} from 'lucide-react';
import Navbar from '../components/LandingNav';
const API_URL = import.meta.env.VITE_API_URL ?? '';

const steps = [
  { no: '01', icon: Camera, title: 'Report', text: 'Snap a photo of the issue and pin its exact location.' },
  { no: '02', icon: UserCheck, title: 'Track', text: 'Council assigns an officer and you follow every update.' },
  { no: '03', icon: CheckCircle2, title: 'Verify', text: 'Once it is fixed, confirm the repair with a review.' },
  { no: '04', icon: ThumbsUp, title: 'Community', text: 'Upvote problems near you to push them up the queue.' },
];

// Matches issue.CATEGORY enum values
const categoryStyle = {
  'Road Hazard': { icon: AlertTriangle, header: 'bg-[#FFF4E5]', iconClass: 'text-amber-600', tag: 'bg-amber-600 text-white' },
  'Water Drainage': { icon: Droplets, header: 'bg-[#E6F1FB]', iconClass: 'text-sky-600', tag: 'bg-sky-600 text-white' },
  'Waste Management': { icon: Trash2, header: 'bg-[#E3F1EA]', iconClass: 'text-[#23845B]', tag: 'bg-[#23845B] text-white' },
  'Street Lighting': { icon: Lightbulb, header: 'bg-[#FFF9DB]', iconClass: 'text-yellow-600', tag: 'bg-yellow-600 text-white' },
  Other: { icon: Bell, header: 'bg-[#E6ECF3]', iconClass: 'text-[#17324D]', tag: 'bg-[#17324D] text-white' },
};
const emergencyStyle = {
  icon: AlertTriangle,
  header: 'bg-[#FDECEA]',
  iconClass: 'text-[#D92D20]',
  tag: 'bg-[#D92D20] text-white',
};

// Matches issue.STATUS enum values
const statusPill = {
  Open: 'bg-amber-100 text-amber-800',
  'In Progress': 'bg-blue-100 text-blue-800',
  Resolved: 'bg-[#E3F1EA] text-[#23845B]',
  Closed: 'bg-gray-100 text-gray-700',
  Disputed: 'bg-[#FDECEA] text-[#D92D20]',
};
const statusBar = {
  Open: 'bg-amber-400',
  'In Progress': 'bg-sky-400',
  Resolved: 'bg-[#2FB27C]',
  Closed: 'bg-gray-300',
  Disputed: 'bg-[#F0625A]',
};
const statusOrder = ['Open', 'In Progress', 'Resolved', 'Closed', 'Disputed'];

// Dompe area emergency contacts
const emergencyGroups = [
  {
    title: 'Police',
    icon: Shield,
    items: [
      { name: 'Dompe Police Station', note: 'Delgoda-Dompe-Giridara Road, Ganegoda', phone: '+94 332 409 222' },
      { name: 'Pugoda Police', phone: '+94 112 405 222' },
      { name: 'Kirindiwela Police', phone: '+94 332 267 445' },
    ],
  },
  {
    title: 'Hospitals & Health',
    icon: Plus,
    items: [
      { name: 'Dompe Divisional Hospital', note: 'Dompe, Western Province', phone: '+94 112 409 544' },
      { name: 'Radavana Hospital', phone: '+94 332 267 261' },
      { name: 'Pugoda MOH', phone: '+94 112 404 769' },
    ],
  },
  {
    title: 'Divisional Secretariat',
    icon: Building2,
    items: [{ name: 'Dompe Divisional Secretariat', note: 'Weke, Kirindiwela', phone: '+94 332 247 456' }],
  },
];

const toTel = (p) => `tel:${p.replace(/[^\d+]/g, '')}`;
const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });

function timeAgo(value) {
  if (!value) return '';
  const diff = Date.now() - new Date(value).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} hour${hours > 1 ? 's' : ''} ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} day${days > 1 ? 's' : ''} ago`;
  return new Date(value).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

const inputClass =
  'w-full rounded-lg border border-gray-200 bg-[#F5F7FA] px-4 py-3 text-sm text-gray-900 placeholder-gray-400 outline-none transition focus:border-[#23845B] focus:ring-2 focus:ring-[#23845B]/20';

export default function Landing() {
  const [form, setForm] = useState({ name: '', email: '', council: '', message: '' });
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const location = useLocation();

  // Load public landing data from the backend (MySQL)
  useEffect(() => {
    const controller = new AbortController();
    (async () => {
      try {
        const res = await fetch(`${API_URL}/public/landing`, { signal: controller.signal });
        if (!res.ok) throw new Error('Request failed');
        setData(await res.json());
      } catch (err) {
        if (err.name !== 'AbortError') setError(true);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    })();
    return () => controller.abort();
  }, []);

  // Smooth scrolling for the whole page (Tailwind utility, no custom CSS)
  useEffect(() => {
    document.documentElement.classList.add('scroll-smooth');
    return () => document.documentElement.classList.remove('scroll-smooth');
  }, []);

  // Scroll to the section named in the URL hash (e.g. /#contact)
  useEffect(() => {
    if (!location.hash) {
      window.scrollTo({ top: 0 });
      return;
    }
    const el = document.getElementById(location.hash.slice(1));
    if (el) {
      setTimeout(() => el.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
    }
  }, [location.hash, location.key]);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = (e) => {
    e.preventDefault();
    // TODO: connect to your API (there is no table for contact messages yet)
    console.log('Contact form submitted', form);
  };

  const kpi = data?.kpi;
  const total = Number(kpi?.totalIssues ?? 0);
  const resolved = Number(kpi?.resolvedIssues ?? 0);
  const resolutionRate = total > 0 ? Math.round((resolved / total) * 100) : 0;
  const dash = loading || error ? '–' : null;

  const heroStats = [
    { value: dash ?? compact.format(total), label: 'Issues reported' },
    { value: dash ?? `${resolutionRate}%`, label: 'Resolution rate' },
    { value: dash ?? compact.format(Number(kpi?.councils ?? 0)), label: 'Councils onboarded' },
  ];

  const kpiCards = [
    {
      icon: Clock,
      value: dash ?? (kpi?.avgResolutionDays != null ? `${Number(kpi.avgResolutionDays)} days` : 'N/A'),
      label: 'Average time to resolve',
    },
    { icon: Activity, value: dash ?? compact.format(Number(kpi?.activeIssues ?? 0)), label: 'Issues being handled' },
    { icon: Layers, value: dash ?? compact.format(Number(kpi?.wards ?? 0)), label: 'Wards covered' },
    { icon: Users, value: dash ?? compact.format(Number(kpi?.citizens ?? 0)), label: 'Registered citizens' },
  ];

  const statusCounts = Object.fromEntries((data?.statusBreakdown ?? []).map((s) => [s.status, Number(s.total)]));
  const statusTotal = Object.values(statusCounts).reduce((a, b) => a + b, 0);

  const councilOptions = data?.councils ?? [];

  return (
    <div className="min-h-screen bg-[#F5F7FA] font-sans text-gray-900">
      <Navbar />

      {/* HERO */}
      <section id="home" className="relative scroll-mt-[88px] overflow-hidden">
        <div className="mx-auto grid max-w-[1200px] items-center gap-12 px-4 py-12 sm:px-6 lg:grid-cols-2 lg:px-0 lg:py-20">
          <div>
            <span className="inline-block rounded-full bg-[#E3F1EA] px-9 py-2 text-xs font-semibold text-[#23845B]">
              Trusted by Sri Lankan municipalities
            </span>
            <h1 className="mt-4 text-4xl font-extrabold leading-tight text-[#17324D] sm:text-5xl lg:text-[56px]">
              Empowering Citizens.
              <span className="block text-[#23845B]">Fixing Communities.</span>
            </h1>
            <p className="mt-8 max-w-[540px] text-lg leading-8 text-gray-600">
              Report potholes, waste, and broken streetlights directly to your municipal council.
              Track progress, verify fixes, and build a safer neighbourhood together.
            </p>

            <div className="mt-8 flex flex-wrap gap-4">
              <Link
                to="/report"
                className="inline-flex items-center gap-8 rounded-lg bg-[#23845B] px-6 py-4 text-sm font-semibold text-white transition hover:bg-[#1a5c40]"
              >
                Report an Issue <ArrowRight className="h-5 w-5" />
              </Link>
              <Link
                to="/#about"
                className="inline-flex items-center gap-8 rounded-lg bg-[#17324D] px-6 py-4 text-sm font-semibold text-white transition hover:opacity-90"
              >
                How It Works <ArrowRight className="h-5 w-5" />
              </Link>
            </div>

            <dl className="mt-10 flex max-w-[520px] flex-wrap gap-x-12 gap-y-4 border-t border-gray-200 pt-5">
              {heroStats.map((s) => (
                <div key={s.label}>
                  <dt className="text-2xl font-bold text-[#17324D]">{s.value}</dt>
                  <dd className="text-sm text-gray-600">{s.label}</dd>
                </div>
              ))}
            </dl>
          </div>

          {/* Issue status overview (from database) */}
          <div className="relative mx-auto w-full max-w-[540px] lg:max-w-none">
            <div className="absolute -right-20 -top-24 hidden h-72 w-72 rounded-full bg-[#E3EAF2] lg:block" />
            <div className="relative overflow-hidden rounded-[32px] bg-[#17324D] p-8 text-white shadow-xl">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold">Issue status overview</h2>
                <span className="rounded-full bg-[#23845B] px-3 py-1 text-[11px] font-bold tracking-wide">
                  ALL COUNCILS
                </span>
              </div>

              {loading ? (
                <div className="mt-6 space-y-5">
                  {[0, 1, 2, 3].map((i) => (
                    <div key={i} className="h-5 animate-pulse rounded bg-white/10" />
                  ))}
                </div>
              ) : error ? (
                <p className="mt-6 text-sm text-gray-300">Live figures are unavailable right now.</p>
              ) : (
                <ul className="mt-6 space-y-5">
                  {statusOrder.map((s) => {
                    const count = statusCounts[s] ?? 0;
                    const pct = statusTotal ? (count / statusTotal) * 100 : 0;
                    return (
                      <li key={s}>
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-gray-200">{s}</span>
                          <span className="font-semibold">{count.toLocaleString()}</span>
                        </div>
                        <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-white/10">
                          <div className={`h-full rounded-full ${statusBar[s]}`} style={{ width: `${pct}%` }} />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}

              {data?.latestResolved && (
                <div className="mt-8 flex items-center gap-3 rounded-xl bg-white px-4 py-3 text-[#17324D] shadow-lg">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#E3F1EA]">
                    <CheckCircle2 className="h-5 w-5 text-[#23845B]" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold">Issue resolved: {data.latestResolved.title}</p>
                    <p className="text-xs text-gray-500">
                      {data.latestResolved.ward} · {timeAgo(data.latestResolved.resolvedAt)}
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* KPI STRIP */}
      <section aria-label="Key figures" className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-0">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {kpiCards.map(({ icon: Icon, value, label }) => (
            <div key={label} className="flex items-center gap-4 rounded-2xl border border-gray-200 bg-white p-5">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#E3F1EA]">
                <Icon className="h-6 w-6 text-[#23845B]" />
              </span>
              <div>
                <p className="text-2xl font-bold text-[#17324D]">{value}</p>
                <p className="text-sm text-gray-600">{label}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* HOW IT WORKS (About Us) */}
      <section id="about" className="mx-auto max-w-[1200px] scroll-mt-[88px] px-4 py-12 sm:px-6 lg:px-0">
        <div className="text-center">
          <p className="text-xs font-bold uppercase tracking-wide text-[#23845B]">How it works</p>
          <h2 className="mt-2 text-3xl font-bold text-[#17324D] sm:text-4xl">
            From a single photo to a fixed street
          </h2>
          <p className="mt-3 text-gray-600">
            Four simple steps connect residents and councils in one transparent workflow.
          </p>
        </div>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map(({ no, icon: Icon, title, text }) => (
            <article
              key={title}
              className="rounded-2xl border border-gray-200 bg-white p-8 transition hover:-translate-y-1 hover:shadow-lg"
            >
              <div className="flex items-start justify-between">
                <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[#E3F1EA]">
                  <Icon className="h-6 w-6 text-[#23845B]" />
                </span>
                <span className="text-sm font-semibold text-gray-400">{no}</span>
              </div>
              <h3 className="mt-5 text-xl font-bold text-[#17324D]">{title}</h3>
              <p className="mt-2 text-sm leading-6 text-gray-600">{text}</p>
            </article>
          ))}
        </div>
      </section>

      {/* PUBLIC NOTICES: recent issues reported by citizens */}
      <section id="notices" className="mx-auto max-w-[1200px] scroll-mt-[88px] px-4 py-12 sm:px-6 lg:px-0">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-[#23845B]">Public notices</p>
            <h2 className="mt-1 text-3xl font-bold text-[#17324D] sm:text-4xl">
              Recently reported by citizens
            </h2>
          </div>
          <Link
            to="/login"
            className="inline-flex items-center gap-3 text-sm font-semibold text-[#23845B] hover:opacity-80"
          >
            View all issues <ArrowRight className="h-5 w-5" />
          </Link>
        </div>

        <div className="mt-6 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {loading &&
            [0, 1, 2].map((i) => (
              <div key={i} className="h-[340px] animate-pulse rounded-2xl border border-gray-200 bg-white" />
            ))}

          {!loading && (error || !data?.recentIssues?.length) && (
            <p className="col-span-full rounded-2xl border border-gray-200 bg-white p-8 text-center text-sm text-gray-600">
              {error ? 'Recent issues could not be loaded. Please try again later.' : 'No issues have been reported yet.'}
            </p>
          )}

          {!loading &&
            data?.recentIssues?.map((n) => {
              const style = n.isEmergency ? emergencyStyle : categoryStyle[n.category] ?? categoryStyle.Other;
              const Icon = style.icon;
              return (
                <article
                  key={n.id}
                  className="overflow-hidden rounded-2xl border border-gray-200 bg-white transition hover:shadow-lg"
                >
                  <div className={`relative flex h-[130px] items-center justify-center ${style.header}`}>
                    <span
                      className={`absolute left-5 top-5 rounded-full px-4 py-1.5 text-[11px] font-bold uppercase tracking-wide ${style.tag}`}
                    >
                      {n.isEmergency ? 'Emergency' : n.category}
                    </span>
                    <span className="absolute right-4 top-4 text-xs text-gray-600">{timeAgo(n.createdAt)}</span>
                    <Icon className={`h-10 w-10 ${style.iconClass}`} />
                  </div>
                  <div className="p-6">
                    <h3 className="text-lg font-bold text-[#17324D]">{n.title}</h3>
                    <p className="mt-2 line-clamp-2 text-sm leading-6 text-gray-600">{n.description}</p>
                    <div className="mt-4 space-y-3 border-t border-gray-100 pt-4 text-sm text-gray-600">
                      <p className="flex items-center gap-3">
                        <MapPin className="h-4 w-4 shrink-0 text-gray-500" /> {n.ward}
                      </p>
                      <p className="flex items-center gap-3">
                        <Building2 className="h-4 w-4 shrink-0 text-gray-500" /> {n.council}
                      </p>
                      <p className="flex items-center gap-3">
                        <Calendar className="h-4 w-4 shrink-0 text-gray-500" />
                        <span
                          className={`rounded-full px-3 py-0.5 text-xs font-semibold ${statusPill[n.status] ?? statusPill.Closed}`}
                        >
                          {n.status}
                        </span>
                      </p>
                    </div>
                  </div>
                </article>
              );
            })}
        </div>
      </section>

      {/* EMERGENCY & CONTACT */}
      <section id="contact" className="mx-auto max-w-[1200px] scroll-mt-[88px] px-4 py-12 sm:px-6 lg:px-0">
        <p className="text-xs font-bold uppercase tracking-wide text-[#23845B]">Emergency &amp; contact</p>
        <h2 className="mt-1 text-3xl font-bold text-[#17324D] sm:text-4xl">
          Need help now? Reach your council.
        </h2>

        <div className="mt-8 grid gap-5 lg:grid-cols-[1.1fr_1fr]">
          {/* Emergency contacts */}
          <div className="rounded-2xl border border-gray-200 bg-white p-8">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-2xl font-bold text-[#17324D]">Emergency Contacts</h3>
                <p className="mt-2 text-sm text-gray-600">Dompe area. Tap a number to call.</p>
              </div>
              <span className="shrink-0 rounded-full bg-[#FDECEA] px-4 py-1.5 text-xs font-bold text-[#D92D20]">
                Dompe
              </span>
            </div>

            <div className="mt-6 space-y-5">
              {emergencyGroups.map(({ title, icon: Icon, items }) => (
                <div key={title}>
                  <h4 className="flex items-center gap-3 text-sm font-bold text-[#17324D]">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#D92D20]">
                      <Icon className="h-4 w-4 text-white" />
                    </span>
                    {title}
                  </h4>
                  <ul className="mt-2 space-y-2">
                    {items.map((c) => (
                      <li key={c.name}>
                        <a
                          href={toTel(c.phone)}
                          className="flex items-center justify-between gap-4 rounded-xl bg-[#FDECEA] px-4 py-3 transition hover:opacity-90"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-[#17324D]">{c.name}</p>
                            {c.note && <p className="text-xs text-gray-600">{c.note}</p>}
                          </div>
                          <span className="shrink-0 text-sm font-extrabold text-[#D92D20]">{c.phone}</span>
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

            <p className="mt-6 border-t border-gray-100 pt-4 text-xs text-gray-600">
              National emergency numbers:{' '}
              <a href="tel:119" className="font-bold text-[#D92D20]">119</a> Police ·{' '}
              <a href="tel:1990" className="font-bold text-[#D92D20]">1990</a> Ambulance ·{' '}
              <a href="tel:117" className="font-bold text-[#D92D20]">117</a> Disaster Management
            </p>
          </div>

          {/* Contact form */}
          <div className="rounded-2xl border border-gray-200 bg-white p-8">
            <h3 className="text-2xl font-bold text-[#17324D]">Contact Municipal Council</h3>
            <p className="mt-2 text-sm text-gray-600">
              Send a question, complaint, or feedback to your local council.
            </p>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="name" className="mb-1.5 block text-sm font-bold text-[#17324D]">
                    Full name
                  </label>
                  <input
                    id="name"
                    name="name"
                    type="text"
                    required
                    value={form.name}
                    onChange={handleChange}
                    placeholder="Your full name"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="email" className="mb-1.5 block text-sm font-bold text-[#17324D]">
                    Email address
                  </label>
                  <input
                    id="email"
                    name="email"
                    type="email"
                    required
                    value={form.email}
                    onChange={handleChange}
                    placeholder="you@example.com"
                    className={inputClass}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="council" className="mb-1.5 block text-sm font-bold text-[#17324D]">
                  Municipal council
                </label>
                <div className="relative">
                  <select
                    id="council"
                    name="council"
                    required
                    value={form.council}
                    onChange={handleChange}
                    className={`${inputClass} appearance-none pr-10 ${form.council ? '' : 'text-gray-400'}`}
                  >
                    <option value="" disabled>
                      Select your municipal council
                    </option>
                    {councilOptions.map((c) => (
                      <option key={c.id} value={c.id} className="text-gray-900">
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500" />
                </div>
              </div>

              <div>
                <label htmlFor="message" className="mb-1.5 block text-sm font-bold text-[#17324D]">
                  Message
                </label>
                <textarea
                  id="message"
                  name="message"
                  rows={3}
                  required
                  value={form.message}
                  onChange={handleChange}
                  placeholder="Describe your question or concern"
                  className={`${inputClass} resize-none`}
                />
              </div>

              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="submit"
                  className="rounded-lg bg-[#23845B] px-8 py-3 text-sm font-semibold text-white transition hover:bg-[#1a5c40]"
                >
                  Send Message
                </button>
                <span className="text-xs text-gray-500">We reply within 3 working days.</span>
              </div>
            </form>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="mt-12 bg-[#17324D] text-white">
        <div className="mx-auto max-w-[1200px] px-4 pt-10 sm:px-6 lg:px-0">
          <div className="grid gap-10 md:grid-cols-[1.5fr_1fr_1fr]">
            <div>
              <Link to="/#home" className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#23845B]">
                  <Eye className="h-6 w-6 text-white" />
                </span>
                <span className="text-2xl font-bold">Urban Eye</span>
              </Link>
              <p className="mt-4 max-w-xs text-sm leading-6 text-gray-300">
                Civic issue triage and verification for Sri Lankan municipalities.
              </p>
            </div>

            <div>
              <h4 className="text-sm font-bold">Explore</h4>
              <ul className="mt-4 space-y-3 text-sm text-gray-300">
                <li><Link to="/#home" className="transition hover:text-white">Home</Link></li>
                <li><Link to="/#about" className="transition hover:text-white">About Us</Link></li>
                <li><Link to="/#notices" className="transition hover:text-white">Public Notices</Link></li>
                <li><Link to="/#contact" className="transition hover:text-white">Contact</Link></li>
              </ul>
            </div>

            <div>
              <h4 className="text-sm font-bold">Contact</h4>
              <ul className="mt-4 space-y-3 text-sm text-gray-300">
                <li className="flex items-center gap-3">
                  <Mail className="h-4 w-4 text-[#23845B]" />
                  <a href="mailto:support@urbaneye.lk" className="transition hover:text-white">support@urbaneye.lk</a>
                </li>
                <li className="flex items-center gap-3">
                  <Phone className="h-4 w-4 text-[#23845B]" />
                  <a href="tel:+94332247456" className="transition hover:text-white">+94 332 247 456</a>
                </li>
                <li className="flex items-center gap-3">
                  <MapPin className="h-4 w-4 text-[#23845B]" />
                  Dompe, Western Province, Sri Lanka
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-white/10 py-6 text-xs text-gray-300 sm:flex-row sm:items-center">
            <p>© 2026 Urban Eye. All rights reserved.</p>
            <div className="flex flex-wrap gap-x-6 gap-y-2">
              <Link to="/privacy" className="transition hover:text-white">Privacy Policy</Link>
              <Link to="/pdpa" className="transition hover:text-white">PDPA Compliance</Link>
              <Link to="/terms" className="transition hover:text-white">Terms of Service</Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
