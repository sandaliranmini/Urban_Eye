
import { useMemo, useState } from 'react';

const templates = [
  {
    id: 1,
    name: 'Emergency Report Alert',
    type: 'Emergency',
    channel: 'Email + SMS',
    status: 'Active',
    emergency: true,
    trigger: 'When a citizen submits an emergency report',
    subject: 'URGENT: Emergency Report #{{issueId}}',
    message:
      'Dear {{officerName}}, an emergency issue has been reported in your ward.\n\nIssue ID: {{issueId}}\nTitle: {{title}}\nCategory: {{category}}\nDescription: {{description}}\n\nPlease review and respond as soon as possible.\n\nUrban Eye Emergency Notification',
  },
  {
    id: 2,
    name: 'Issue Status Update',
    type: 'Status Update',
    channel: 'Email',
    status: 'Active',
    emergency: false,
    trigger: 'When an issue status changes',
    subject: 'Update on your reported issue #{{issueId}}',
    message:
      'Hello {{citizenName}},\n\nThe status of your reported issue "{{title}}" has changed from {{oldStatus}} to {{newStatus}}.\n\nOfficer note: {{note}}\n\nView your issue: {{issueLink}}\n\nThank you for using Urban Eye.',
  },
  {
    id: 3,
    name: 'Verification Reminder',
    type: 'Reminder',
    channel: 'Email',
    status: 'Active',
    emergency: false,
    trigger: 'When citizen verification is pending',
    subject: 'Reminder: Verification required for issue #{{issueId}}',
    message:
      'Hello {{citizenName}},\n\nThis is a reminder regarding your issue "{{title}}" in {{wardName}}.\n\nPlease complete the required verification before {{deadline}}.\n\nView your issue: {{issueLink}}\n\nUrban Eye Team',
  },
  {
    id: 4,
    name: 'Issue Auto-Close Notification',
    type: 'Resolution',
    channel: 'Email',
    status: 'Active',
    emergency: false,
    trigger: 'When an issue is automatically closed',
    subject: 'Your issue #{{issueId}} has been closed',
    message:
      'Hello {{citizenName}},\n\nYour reported issue "{{title}}" in {{wardName}} has been automatically closed following the inactivity period.\n\nView your issue: {{issueLink}}\n\nThank you for using Urban Eye.',
  },
];

const workflow = [
  'Citizen Submission',
  'Emergency Verification',
  'Status Updates',
  'Issue Resolution',
];

export default function NotificationTemplates() {
  const [filter, setFilter] = useState('All');
  const [selected, setSelected] = useState(null);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(null);

  const filtered = useMemo(
    () =>
      templates.filter((item) => {
        if (filter === 'All') return true;
        if (filter === 'Email') return item.channel.includes('Email');
        if (filter === 'SMS') return item.channel.includes('SMS');
        return true;
      }),
    [filter]
  );

  const openPreview = (item) => {
    setSelected(item);
    setDraft({ ...item });
    setEditing(false);
  };

  const closePreview = () => {
    setSelected(null);
    setDraft(null);
    setEditing(false);
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <div>
          <p className="text-sm font-medium text-[#64748B]">
            Officer Workspace / Notifications
          </p>
          <h1 className="mt-2 text-2xl font-bold text-[#17324D] sm:text-3xl">
            Notification Templates
          </h1>
          <p className="mt-2 text-sm text-[#64748B]">
            View and manage the notification messages used throughout Urban Eye.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <SummaryCard label="Total Templates" value={templates.length} />
          <SummaryCard label="Active Templates" value={templates.filter(t => t.status === 'Active').length} />
          <SummaryCard label="Emergency Templates" value={templates.filter(t => t.emergency).length} />
        </div>

        <section className="rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-sm">
          <h2 className="text-lg font-bold text-[#17324D]">
            Notification Workflow
          </h2>
          <p className="mt-1 text-sm text-[#64748B]">
            Overview of the main stages where notifications are used.
          </p>

          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {workflow.map((step, index) => (
              <div key={step} className="flex items-center gap-3 rounded-lg bg-[#F8FAFC] p-4">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#17324D] text-sm font-bold text-white">
                  {index + 1}
                </span>
                <span className="text-sm font-semibold text-[#334155]">
                  {step}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-[#17324D]">
                Available Templates
              </h2>
              <p className="mt-1 text-sm text-[#64748B]">
                Select a template to preview its notification content.
              </p>
            </div>

            <div className="flex gap-2">
              {['All', 'Email', 'SMS'].map((item) => (
                <button
                  key={item}
                  onClick={() => setFilter(item)}
                  className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
                    filter === item
                      ? 'bg-[#17324D] text-white'
                      : 'border border-[#E2E8F0] bg-white text-[#64748B] hover:bg-[#F8FAFC]'
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {filtered.map((item) => (
              <article
                key={item.id}
                className={`rounded-xl border bg-white p-5 shadow-sm ${
                  item.emergency
                    ? 'border-[#D92D20]'
                    : 'border-[#E2E8F0]'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-bold text-[#17324D]">
                        {item.name}
                      </h3>
                      {item.emergency && (
                        <span className="rounded-full bg-red-50 px-2.5 py-1 text-xs font-bold text-[#D92D20]">
                          EMERGENCY
                        </span>
                      )}
                    </div>
                    <p className="mt-2 text-sm text-[#64748B]">
                      {item.trigger}
                    </p>
                  </div>

                  <span className="rounded-full bg-green-50 px-3 py-1 text-xs font-semibold text-[#23845B]">
                    {item.status}
                  </span>
                </div>

                <div className="mt-5 flex flex-wrap gap-2">
                  <span className="rounded-md bg-[#F1F5F9] px-3 py-1.5 text-xs font-semibold text-[#334155]">
                    {item.channel}
                  </span>
                  <span className="rounded-md bg-[#F1F5F9] px-3 py-1.5 text-xs font-semibold text-[#334155]">
                    {item.type}
                  </span>
                </div>

                <div className="mt-5 border-t border-[#E2E8F0] pt-4">
                  <button
                    onClick={() => openPreview(item)}
                    className="w-full rounded-lg bg-[#17324D] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#244866]"
                  >
                    Preview Template
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      </div>

      {selected && draft && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] p-5">
              <div>
                <h2 className="text-lg font-bold text-[#17324D]">
                  {editing ? 'Edit Template Draft' : 'Template Preview'}
                </h2>
                <p className="mt-1 text-sm text-[#64748B]">{draft.name}</p>
              </div>
              <button
                onClick={closePreview}
                className="rounded-lg px-3 py-2 text-xl text-[#64748B] hover:bg-[#F1F5F9]"
                aria-label="Close preview"
              >
                ×
              </button>
            </div>

            <div className="space-y-4 p-5">
              <div>
                <label className="mb-2 block text-sm font-semibold text-[#334155]">
                  Notification Channel
                </label>
                <p className="rounded-lg bg-[#F8FAFC] p-3 text-sm text-[#334155]">
                  {draft.channel}
                </p>
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold text-[#334155]">
                  Subject
                </label>
                {editing ? (
                  <input
                    value={draft.subject}
                    onChange={(e) => setDraft({ ...draft, subject: e.target.value })}
                    className="w-full rounded-lg border border-[#CBD5E1] p-3 text-sm text-[#334155] outline-none focus:border-[#17324D]"
                  />
                ) : (
                  <p className="rounded-lg bg-[#F8FAFC] p-3 text-sm text-[#334155]">
                    {draft.subject}
                  </p>
                )}
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold text-[#334155]">
                  Message Content
                </label>
                {editing ? (
                  <textarea
                    rows={10}
                    value={draft.message}
                    onChange={(e) => setDraft({ ...draft, message: e.target.value })}
                    className="w-full rounded-lg border border-[#CBD5E1] p-3 text-sm text-[#334155] outline-none focus:border-[#17324D]"
                  />
                ) : (
                  <pre className="whitespace-pre-wrap rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-sm leading-6 text-[#334155]">
                    {draft.message}
                  </pre>
                )}
              </div>

              {editing && (
                <p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-800">
                  This is a local preview draft. Saving it does not update the live server notification templates.
                </p>
              )}
            </div>

            <div className="flex flex-wrap justify-end gap-3 border-t border-[#E2E8F0] p-5">
              <button
                onClick={() => setEditing(!editing)}
                className="rounded-lg border border-[#17324D] px-4 py-2 text-sm font-semibold text-[#17324D] hover:bg-[#F8FAFC]"
              >
                {editing ? 'Cancel Editing' : 'Edit Template'}
              </button>
              {editing && (
                <button
                  onClick={() => {
                    setSelected(draft);
                    setEditing(false);
                  }}
                  className="rounded-lg bg-[#17324D] px-4 py-2 text-sm font-semibold text-white hover:bg-[#244866]"
                >
                  Apply Preview Draft
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function SummaryCard({ label, value }) {
  return (
    <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-sm">
      <p className="text-sm font-medium text-[#64748B]">{label}</p>
      <p className="mt-2 text-2xl font-bold text-[#17324D]">{value}</p>
    </div>
  );
}
