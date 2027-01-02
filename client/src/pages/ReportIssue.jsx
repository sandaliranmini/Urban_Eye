import { useState } from 'react';
import { Link } from 'react-router-dom';
import WardSelect from '../components/WardSelect';
import PhotoUpload from '../components/PhotoUpload';
import { CATEGORIES, STEPS, LIMITS } from '../constants/issueConstants';
import { validateStep } from '../utils/issueValidation';
import { useObjectUrl } from '../utils/useObjectUrl';
import { createIssue, buildIssueFormData } from '../services/issueService';

const initialForm = {
  title: '',
  description: '',
  category: '',
  is_emergency: false,
  ward_id: '',
  ward_name: '',
  photo: null,
};

const STEP_META = [
  { short: 'Details', desc: 'Basic information' },
  { short: 'Category', desc: 'Issue type & urgency' },
  { short: 'Ward', desc: 'Location' },
  { short: 'Photo', desc: 'Visual evidence' },
  { short: 'Review', desc: 'Confirm & submit' },
];

/* ---------- Minimal, clean SVG icons ---------- */
function CategoryIcon({ category, className = 'h-5 w-5' }) {
  const common = {
    className,
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.75,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    viewBox: '0 0 24 24',
    'aria-hidden': true,
  };

  switch (category) {
    case 'Road Hazard':
      return (
        <svg {...common}>
          <path d="M12 3 2.5 20h19L12 3Z" />
          <path d="M12 9v5" />
          <circle cx="12" cy="17" r="0.6" fill="currentColor" />
        </svg>
      );
    case 'Water Drainage':
      return (
        <svg {...common}>
          <path d="M12 3.5s5.5 6.2 5.5 10a5.5 5.5 0 1 1-11 0c0-3.8 5.5-10 5.5-10Z" />
        </svg>
      );
    case 'Waste Management':
      return (
        <svg {...common}>
          <path d="M4 7h16" />
          <path d="M9 7V4.5h6V7" />
          <path d="M6.5 7 7.5 20h9l1-13" />
          <path d="M10 11v5M14 11v5" />
        </svg>
      );
    case 'Street Lighting':
      return (
        <svg {...common}>
          <path d="M9 18h6" />
          <path d="M10 21h4" />
          <path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3Z" />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 8v4M12 16h.01" />
        </svg>
      );
  }
}

function CheckIcon({ className = 'h-4 w-4' }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" strokeWidth={2.25} strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 13l4 4L19 7" />
    </svg>
  );
}

function ArrowRightIcon({ className = 'h-4 w-4' }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}

function ArrowLeftIcon({ className = 'h-4 w-4' }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M19 12H5M11 6l-6 6 6 6" />
    </svg>
  );
}

function AlertIcon({ className = 'h-5 w-5' }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 9v4M12 17h.01" />
      <path d="M10.3 3.9 2.4 17.5A2 2 0 0 0 4.1 20.5h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />
    </svg>
  );
}

function SuccessIcon({ className = 'h-7 w-7' }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}

export default function ReportIssue({ defaultWardId = '' }) {
  const [step, setStep] = useState(0);
  const [form, setForm] = useState({ ...initialForm, ward_id: defaultWardId });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState('');
  const [created, setCreated] = useState(null);
  const photoUrl = useObjectUrl(form.photo);

  const setField = (name, value) => {
    setForm((p) => ({ ...p, [name]: value }));
    setErrors((p) => ({ ...p, [name]: undefined }));
  };

  const next = () => {
    const e = validateStep(step, form);
    setErrors(e);
    if (Object.keys(e).length === 0) setStep((s) => s + 1);
  };

  const back = () => {
    setErrors({});
    setStep((s) => s - 1);
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    setServerError('');
    try {
      if (import.meta.env.VITE_USE_MOCK === 'true') {
        await new Promise((r) => setTimeout(r, 800));
        setCreated({ issue_id: 999, is_emergency: form.is_emergency });
        return;
      }
      const res = await createIssue(buildIssueFormData(form));
      setCreated(res.data);
    } catch (err) {
      console.error(err);
      setServerError(
        err.response?.data?.message ||
          err.response?.data?.error ||
          err.message ||
          'Something went wrong. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  /* ---------- SUCCESS SCREEN ---------- */
  if (created) {
    const createdId = created.ISSUE_ID ?? created.issue_id;
    const isEmergency = created.is_emergency ?? Boolean(Number(created.IS_EMERGENCY));

    return (
      <main className="relative -m-6 flex min-h-[calc(100vh-4rem)] items-center justify-center overflow-hidden px-4 py-12">
        {/* Background Image (original, full opacity) */}
        <div
          className="pointer-events-none absolute inset-0 bg-cover bg-center bg-no-repeat"
          style={{ backgroundImage: "url('/report-bg.jpeg')" }}
          aria-hidden="true"
        />

        <div className="relative w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-md">
          <div
            className={`mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full ${
              isEmergency ? 'bg-red-50 text-red-600' : 'bg-emerald-50 text-emerald-600'
            }`}
          >
            {isEmergency ? <AlertIcon className="h-8 w-8" /> : <SuccessIcon />}
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {isEmergency ? 'Emergency Alert Sent' : 'Report Submitted'}
          </h1>
          <p className="mt-2 mb-8 text-sm leading-relaxed text-slate-500">
            {isEmergency
              ? 'Officers have been alerted immediately about this emergency.'
              : 'Thank you for helping improve your community. Your report is now open for verification and voting.'}
          </p>
          <div className="flex flex-col sm:flex-row justify-center gap-3">
            {createdId && (
              <Link
                to={`/issue/${createdId}`}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
              >
                View your report <ArrowRightIcon />
              </Link>
            )}
            <button
              type="button"
              onClick={() => {
                setCreated(null);
                setForm({ ...initialForm, ward_id: defaultWardId });
                setStep(0);
              }}
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-6 py-2.5 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
            >
              Report another
            </button>
          </div>
        </div>
      </main>
    );
  }

  const reviewRows = [
    ['Title', form.title, 0],
    ['Description', form.description, 0],
    ['Category', form.category, 1],
    ['Emergency', form.is_emergency ? 'Yes (Urgent)' : 'No', 1],
    ['Ward', form.ward_name || `Ward #${form.ward_id}`, 2],
  ];

  return (
    <main className="relative -m-6 min-h-[calc(100vh-4rem)] overflow-hidden px-4 py-8">
      {/* Background Image (original, full opacity) */}
      <div
        className="pointer-events-none absolute inset-0 bg-cover bg-center bg-no-repeat"
        style={{ backgroundImage: "url('/report-bg.jpeg')" }}
        aria-hidden="true"
      />

      {/* Main Card Container */}
      <div className="relative mx-auto max-w-3xl">
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-md">
          {/* Header & Stepper */}
          <div className="border-b border-slate-100 bg-slate-50/70 px-6 py-6 sm:px-8">
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 mb-5">
              <div>
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
                  Report an Issue
                </h1>
                <p className="mt-1 text-sm text-slate-500">
                  Step {step + 1} of {STEPS.length} ·{' '}
                  <span className="font-medium text-indigo-600">{STEP_META[step]?.desc || STEPS[step]}</span>
                </p>
              </div>
              <span className="inline-flex w-fit items-center rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 ring-1 ring-inset ring-indigo-600/15">
                {Math.round(((step + 1) / STEPS.length) * 100)}% Complete
              </span>
            </div>

            {/* Step Indicator */}
            <div
              className="grid grid-cols-5 gap-2"
              role="progressbar"
              aria-valuemin={1}
              aria-valuemax={STEPS.length}
              aria-valuenow={step + 1}
            >
              {STEPS.map((s, idx) => {
                const done = idx < step;
                const active = idx === step;
                return (
                  <div key={s} className="space-y-2">
                    <div
                      className={`h-1.5 rounded-full transition-all duration-300 ${
                        done ? 'bg-emerald-500' : active ? 'bg-indigo-600' : 'bg-slate-200'
                      }`}
                    />
                    <p
                      className={`hidden sm:block truncate text-[11px] font-medium ${
                        done
                          ? 'text-emerald-700'
                          : active
                          ? 'text-indigo-700'
                          : 'text-slate-400'
                      }`}
                    >
                      {STEP_META[idx]?.short || s}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Form Body */}
          <div className="px-6 py-7 sm:px-8">
            {/* STEP 0: Title & Description */}
            {step === 0 && (
              <div className="space-y-6">
                <div>
                  <label htmlFor="title" className="block text-sm font-medium text-slate-800 mb-1.5">
                    Issue Title <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="title"
                    value={form.title}
                    maxLength={LIMITS.TITLE_MAX}
                    aria-invalid={!!errors.title}
                    onChange={(e) => setField('title', e.target.value)}
                    className={`w-full rounded-xl border bg-white p-3 text-sm text-slate-900 placeholder-slate-400 shadow-sm transition focus:outline-none focus:ring-2 ${
                      errors.title
                        ? 'border-red-300 focus:border-red-500 focus:ring-red-100'
                        : 'border-slate-300 focus:border-indigo-500 focus:ring-indigo-100'
                    }`}
                    placeholder="e.g. Large pothole on Main Road"
                  />
                  <div className="mt-1.5 flex justify-between text-xs">
                    <span role="alert" className="font-medium text-red-600">
                      {errors.title}
                    </span>
                    <span className="text-slate-400">
                      {form.title.length}/{LIMITS.TITLE_MAX}
                    </span>
                  </div>
                </div>

                <div>
                  <label htmlFor="description" className="block text-sm font-medium text-slate-800 mb-1.5">
                    Description <span className="text-red-500">*</span>
                  </label>
                  <textarea
                    id="description"
                    rows={5}
                    value={form.description}
                    maxLength={LIMITS.DESC_MAX}
                    aria-invalid={!!errors.description}
                    onChange={(e) => setField('description', e.target.value)}
                    className={`w-full rounded-xl border bg-white p-3 text-sm text-slate-900 placeholder-slate-400 shadow-sm transition focus:outline-none focus:ring-2 ${
                      errors.description
                        ? 'border-red-300 focus:border-red-500 focus:ring-red-100'
                        : 'border-slate-300 focus:border-indigo-500 focus:ring-indigo-100'
                    }`}
                    placeholder="Describe what the problem is, where exactly it is located, and how long it has been there..."
                  />
                  <div className="mt-1.5 flex justify-between text-xs">
                    <span role="alert" className="font-medium text-red-600">
                      {errors.description}
                    </span>
                    <span className="text-slate-400">
                      {form.description.length}/{LIMITS.DESC_MAX}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* STEP 1: Category & Emergency */}
            {step === 1 && (
              <div className="space-y-6">
                <div>
                  <label className="block text-sm font-medium text-slate-800 mb-2.5">
                    Select Category <span className="text-red-500">*</span>
                  </label>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Category">
                    {CATEGORIES.map((c) => {
                      const selected = form.category === c.value;
                      return (
                        <button
                          key={c.value}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          onClick={() => setField('category', c.value)}
                          className={`group relative flex items-start gap-3 rounded-xl border p-4 text-left transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 ${
                            selected
                              ? 'border-indigo-600 bg-indigo-50/60 ring-2 ring-indigo-600/15'
                              : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                          }`}
                        >
                          <span
                            className={`mt-0.5 rounded-lg p-2 transition-colors ${
                              selected
                                ? 'bg-indigo-100 text-indigo-700'
                                : 'bg-slate-100 text-slate-600 group-hover:bg-slate-200'
                            }`}
                          >
                            <CategoryIcon category={c.value} />
                          </span>
                          <div className="flex-1">
                            <span className="block text-sm font-semibold text-slate-900">{c.value}</span>
                            <span className="mt-0.5 block text-xs text-slate-500">{c.hint}</span>
                          </div>
                          {selected && (
                            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-indigo-600 text-white">
                              <CheckIcon className="h-3.5 w-3.5" />
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                  {errors.category && (
                    <p role="alert" className="mt-2 text-sm font-medium text-red-600">
                      {errors.category}
                    </p>
                  )}
                </div>

                {/* Emergency / Routine reporting toggle (from dev) */}
                <div
                  className={`mt-6 rounded-xl border p-4 sm:p-5 transition-colors ${
                    form.is_emergency
                      ? 'border-red-200 bg-[#FFF5F5]'
                      : 'border-slate-200 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <p className="text-sm font-medium text-slate-600">
                        Is this an emergency?
                      </p>

                      <h3
                        className="mt-1 text-lg font-bold"
                        style={{ color: form.is_emergency ? '#D92D20' : '#17324D' }}
                      >
                        {form.is_emergency ? 'Emergency Report' : 'Routine Report'}
                      </h3>

                      <p className="mt-1 text-sm text-slate-600">
                        {form.is_emergency
                          ? 'You are marking this report as an emergency.'
                          : 'Your report will follow the standard complaint process.'}
                      </p>
                    </div>

                    <label className="inline-flex shrink-0 cursor-pointer items-center">
                      <span className="sr-only">Mark as Emergency</span>

                      <input
                        type="checkbox"
                        checked={form.is_emergency}
                        onChange={(e) => setField('is_emergency', e.target.checked)}
                        className="peer sr-only"
                        aria-label="Mark as Emergency"
                      />

                      <span
                        className="relative h-7 w-12 rounded-full bg-slate-300 transition-colors
                        after:absolute after:left-1 after:top-1 after:h-5 after:w-5
                        after:rounded-full after:bg-white after:shadow after:transition-transform
                        peer-checked:bg-[#D92D20] peer-checked:after:translate-x-5
                        peer-focus-visible:outline peer-focus-visible:outline-2
                        peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[#17324D]"
                      />
                    </label>
                  </div>

                  <div
                    className={`mt-4 rounded-lg p-3 text-sm ${
                      form.is_emergency
                        ? 'border border-red-200 bg-white text-red-800'
                        : 'bg-slate-50 text-slate-600'
                    }`}
                  >
                    {form.is_emergency ? (
                      <>
                        <p className="font-semibold text-[#D92D20]">
                          Emergency alert enabled
                        </p>
                        <p className="mt-1">
                          This report will alert the municipal council for urgent officer
                          review. Officers will verify the reported situation.
                        </p>
                        <p className="mt-2 font-medium">
                          If there is immediate danger, contact emergency services directly.
                        </p>
                      </>
                    ) : (
                      <>
                        <p className="font-semibold text-[#17324D]">
                          Standard complaint process
                        </p>
                        <p className="mt-1">
                          Your report will enter the normal complaint queue, where community
                          votes can help prioritize routine issues.
                        </p>
                      </>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* STEP 2: Ward */}
            {step === 2 && (
              <div>
                <h2 className="text-base font-semibold text-slate-900">Select the affected Ward</h2>
                <p className="mt-1 mb-4 text-sm text-slate-500">
                  Choose the ward where this issue is located.
                </p>
                <WardSelect
                  value={form.ward_id}
                  error={errors.ward_id}
                  onChange={(id, name) => {
                    setForm((p) => ({ ...p, ward_id: id, ward_name: name }));
                    setErrors((p) => ({ ...p, ward_id: undefined }));
                  }}
                />
              </div>
            )}

            {/* STEP 3: Photo */}
            {step === 3 && (
              <div>
                <h2 className="text-base font-semibold text-slate-900">Add a Photo (Optional)</h2>
                <p className="mt-1 mb-4 text-sm text-slate-500">
                  A clear photo helps officers resolve your issue faster.
                </p>
                <PhotoUpload
                  file={form.photo}
                  error={errors.photo}
                  onChange={(f) => setField('photo', f)}
                />
              </div>
            )}

            {/* STEP 4: Review */}
            {step === 4 && (
              <div>
                <h2 className="text-base font-semibold text-slate-900 mb-4">Review your report</h2>
                <dl className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-slate-50/50">
                  {reviewRows.map(([label, value, goTo]) => (
                    <div key={label} className="flex items-start justify-between gap-4 p-4">
                      <div className="min-w-0 flex-1">
                        <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                          {label}
                        </dt>
                        <dd className="mt-1 break-words text-sm font-medium text-slate-900">{value}</dd>
                      </div>
                      <button
                        type="button"
                        onClick={() => setStep(goTo)}
                        className="shrink-0 rounded-lg px-2.5 py-1 text-xs font-semibold text-indigo-600 transition hover:bg-indigo-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                      >
                        Edit
                      </button>
                    </div>
                  ))}
                </dl>
                {photoUrl && (
                  <div className="mt-5">
                    <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Attached Photo
                    </p>
                    <img
                      src={photoUrl}
                      alt="Your photo"
                      className="max-h-64 w-full rounded-xl border border-slate-200 object-cover shadow-sm"
                    />
                  </div>
                )}
              </div>
            )}

            {/* Server Error */}
            {serverError && (
              <div
                role="alert"
                className="mt-6 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
              >
                <AlertIcon className="h-5 w-5 shrink-0 text-red-600" />
                <span>{serverError}</span>
              </div>
            )}
          </div>

          {/* Footer Navigation */}
          <div className="flex items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/70 px-6 py-4 sm:px-8">
            <button
              type="button"
              onClick={back}
              disabled={step === 0 || submitting}
              className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-5 py-2 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none"
            >
              <ArrowLeftIcon /> Back
            </button>

            {step < STEPS.length - 1 ? (
              <button
                type="button"
                onClick={next}
                className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-6 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
              >
                Continue <ArrowRightIcon />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSubmit}
                disabled={submitting}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-6 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                    Submitting…
                  </>
                ) : (
                  <>
                    <CheckIcon /> Submit Report
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}