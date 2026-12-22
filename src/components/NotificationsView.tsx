import React, { useState } from 'react';
import { Bell, Check, Copy, Pencil, Plus, Send, Trash2 } from 'lucide-react';
import { StudentNotification } from '../types/timetable';

interface NotificationsViewProps {
  notifications: StudentNotification[];
  availableClasses: string[];
  onCreateNotification: (notif: StudentNotification) => Promise<void>;
  onUpdateNotification: (notif: StudentNotification) => Promise<void>;
  onDeleteNotification: (id: string) => Promise<void>;
}

export function NotificationsView({
  notifications,
  availableClasses,
  onCreateNotification,
  onUpdateNotification,
  onDeleteNotification,
}: NotificationsViewProps) {
  const [filter, setFilter] = useState<'all' | 'draft' | 'sent'>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [formMode, setFormMode] = useState<'closed' | 'create' | 'edit'>('closed');
  const [editingNotif, setEditingNotif] = useState<StudentNotification | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [title, setTitle] = useState('Timetable Update Notice');
  const [message, setMessage] = useState('');
  const [targetClassesText, setTargetClassesText] = useState('SY-A, SY-B');
  const [severity, setSeverity] = useState<StudentNotification['severity']>('info');
  const [channel, setChannel] =
    useState<StudentNotification['channel']>('WhatsApp / SMS');

  const filtered = notifications.filter((n) =>
    filter === 'all' ? true : n.status === filter
  );

  const handleCopy = async (id: string, msg: string) => {
    try {
      await navigator.clipboard.writeText(msg);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // Ignore
    }
  };

  const openCreateForm = () => {
    setEditingNotif(null);
    setTitle('Coordinator Announcement');
    setMessage('');
    setTargetClassesText(
      availableClasses.length > 0 ? availableClasses.join(', ') : 'SY-A, SY-B'
    );
    setSeverity('info');
    setChannel('WhatsApp / SMS');
    setFormMode('create');
  };

  const openEditForm = (notif: StudentNotification) => {
    setEditingNotif(notif);
    setTitle(notif.title);
    setMessage(notif.message);
    setTargetClassesText(notif.targetClasses.join(', '));
    setSeverity(notif.severity);
    setChannel(notif.channel);
    setFormMode('edit');
  };

  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !message.trim()) return;
    setIsSaving(true);
    try {
      const targetClasses = targetClassesText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const now = new Date().toISOString();

      if (formMode === 'edit' && editingNotif) {
        await onUpdateNotification({
          ...editingNotif,
          title: title.trim(),
          message: message.trim(),
          targetClasses,
          severity,
          channel,
          updatedAt: now,
        });
      } else {
        await onCreateNotification({
          id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          disruptionId: null,
          targetClasses,
          title: title.trim(),
          message: message.trim(),
          severity,
          status: 'draft',
          channel,
          sentAt: null,
          createdAt: now,
          updatedAt: now,
        });
      }
      setFormMode('closed');
      setEditingNotif(null);
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleSent = async (notif: StudentNotification) => {
    const nextStatus = notif.status === 'sent' ? 'draft' : 'sent';
    await onUpdateNotification({
      ...notif,
      status: nextStatus,
      sentAt: nextStatus === 'sent' ? new Date().toISOString() : null,
      updatedAt: new Date().toISOString(),
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Student Notifications
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Create, edit, send, or delete student timetable announcements persisted directly in Supabase.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openCreateForm}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-blue-700"
          >
            <Plus className="h-3.5 w-3.5" />
            New Notice
          </button>
          <div className="flex gap-1.5">
            {(['all', 'draft', 'sent'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold capitalize transition ${
                  filter === tab
                    ? 'bg-[#0B1736] text-white'
                    : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>
      </div>

      {formMode !== 'closed' && (
        <form
          onSubmit={handleSaveForm}
          className="rounded-2xl border border-blue-200 bg-white p-5 shadow-xs"
        >
          <h2 className="font-display text-sm font-bold text-slate-900">
            {formMode === 'edit' ? 'Edit Student Notice' : 'Create Student Notice'}
          </h2>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-600">
                Title
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600">
                Target Batches
              </label>
              <input
                type="text"
                value={targetClassesText}
                onChange={(e) => setTargetClassesText(e.target.value)}
                placeholder="SY-A, SY-B"
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-semibold text-slate-600">
                  Severity
                </label>
                <select
                  value={severity}
                  onChange={(e) =>
                    setSeverity(e.target.value as StudentNotification['severity'])
                  }
                  className="mt-1 w-full rounded-xl border border-slate-200 px-2.5 py-2 text-sm"
                >
                  <option value="info">Info</option>
                  <option value="warning">Warning</option>
                  <option value="urgent">Urgent</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600">
                  Channel
                </label>
                <select
                  value={channel}
                  onChange={(e) =>
                    setChannel(e.target.value as StudentNotification['channel'])
                  }
                  className="mt-1 w-full rounded-xl border border-slate-200 px-2.5 py-2 text-sm"
                >
                  <option value="WhatsApp / SMS">WhatsApp / SMS</option>
                  <option value="Notice Board">Notice Board</option>
                  <option value="Email">Email</option>
                </select>
              </div>
            </div>
          </div>

          <div className="mt-3">
            <label className="block text-xs font-semibold text-slate-600">
              Message
            </label>
            <textarea
              rows={3}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Write the student notice..."
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              required
            />
          </div>

          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setFormMode('closed');
                setEditingNotif(null);
              }}
              className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {isSaving
                ? 'Saving...'
                : formMode === 'edit'
                  ? 'Save Changes'
                  : 'Save Notice to Supabase'}
            </button>
          </div>
        </form>
      )}

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <Bell className="mx-auto h-10 w-10 text-slate-400" />
          <h2 className="font-display mt-3 text-base font-bold text-slate-900">
            No Student Notifications
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Notifications are auto-generated when you rescue disruptions, or you can create a custom announcement above.
          </p>
        </div>
      ) : (
        <div className="grid gap-4">
          {filtered.map((notif) => (
            <div
              key={notif.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                      notif.severity === 'urgent'
                        ? 'bg-rose-100 text-rose-700'
                        : notif.severity === 'warning'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-blue-100 text-blue-700'
                    }`}
                  >
                    {notif.severity}
                  </span>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                    {notif.channel}
                  </span>
                  {notif.targetClasses.map((cls) => (
                    <span
                      key={cls}
                      className="rounded-md bg-indigo-50 px-2 py-0.5 text-[11px] font-bold text-indigo-700"
                    >
                      {cls}
                    </span>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                      notif.status === 'sent'
                        ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                        : 'bg-amber-50 text-amber-700 ring-1 ring-amber-200'
                    }`}
                  >
                    {notif.status === 'sent' ? 'Sent' : 'Draft Ready'}
                  </span>
                  <span className="text-xs text-slate-400">
                    {new Date(notif.createdAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
              </div>

              <h3 className="font-display mt-3 text-sm font-bold text-slate-900">
                {notif.title}
              </h3>
              <p className="mt-1.5 rounded-xl border border-slate-100 bg-slate-50 p-3.5 text-sm leading-relaxed text-slate-800">
                {notif.message}
              </p>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleCopy(notif.id, notif.message)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    {copiedId === notif.id ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                        Copied!
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copy Message
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleSent(notif)}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-white transition ${
                      notif.status === 'sent'
                        ? 'bg-slate-700 hover:bg-slate-800'
                        : 'bg-blue-600 hover:bg-blue-700'
                    }`}
                  >
                    <Send className="h-3.5 w-3.5" />
                    {notif.status === 'sent' ? 'Mark as Draft' : 'Mark as Sent'}
                  </button>
                </div>

                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => openEditForm(notif)}
                    className="rounded-lg p-2 text-slate-500 hover:bg-blue-50 hover:text-blue-700"
                    title="Edit notification"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteNotification(notif.id)}
                    className="rounded-lg p-2 text-slate-500 hover:bg-rose-50 hover:text-rose-700"
                    title="Delete notification"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
