'use client';

import { useState } from 'react';
import { format } from 'date-fns';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { MessageSquare, Loader2 } from 'lucide-react';

function roleLabel(role) {
  const r = String(role || '').toLowerCase();
  if (r === 'hr') return 'HR';
  if (r === 'manager') return 'Manager';
  if (r === 'requester') return 'You';
  return role || 'User';
}

export default function RequestThread({
  requestId,
  thread = [],
  company,
  user,
  canReply = false,
  authorRole = 'manager',
  onReplied,
}) {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  const replies = (thread || []).filter((t) => t.kind !== 'email_sent');

  const handleReply = async () => {
    const text = message.trim();
    if (!text || !requestId || !user?.id) return;

    setSending(true);
    setError('');

    try {
      const token = localStorage.getItem('auth_token');
      const qs = new URLSearchParams();
      if (company) qs.append('company', company);

      const headers = {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      };
      if (company) headers['x-company'] = company;

      const res = await fetch(
        `/api/portals/employee-portal/attendance-request/${encodeURIComponent(requestId)}/reply${
          qs.toString() ? `?${qs.toString()}` : ''
        }`,
        {
          method: 'POST',
          headers,
          body: JSON.stringify({
            message: text,
            authorUserId: user.id,
            authorName: user.name || user.email || user.id,
            authorRole,
          }),
        }
      );

      const json = await res.json();
      if (!res.ok || !json?.success) {
        setError(json?.error || 'Failed to send reply');
        return;
      }

      setMessage('');
      setOpen(false);
      onReplied?.();
    } catch (e) {
      setError('Failed to send reply');
    } finally {
      setSending(false);
    }
  };

  if (!replies.length && !canReply) return null;

  return (
    <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
          <MessageSquare className="h-3.5 w-3.5" />
          Conversation
        </p>
        {canReply && !open ? (
          <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => setOpen(true)}>
            Reply
          </Button>
        ) : null}
      </div>

      {replies.length > 0 ? (
        <div className="mt-2 space-y-2">
          {replies.map((entry) => (
            <div key={entry.id || entry.createdAt} className="rounded-md border border-white bg-white p-2 text-sm">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <span className="font-semibold text-slate-800">{entry.authorName || 'User'}</span>
                <span>• {roleLabel(entry.authorRole)}</span>
                {entry.createdAt ? (
                  <span>• {format(new Date(entry.createdAt), 'MMM dd, yyyy hh:mm a')}</span>
                ) : null}
              </div>
              <p className="mt-1 whitespace-pre-wrap text-slate-700">{entry.message}</p>
            </div>
          ))}
        </div>
      ) : (
        <p className="mt-2 text-xs text-slate-500">No replies yet.</p>
      )}

      {canReply && open ? (
        <div className="mt-3 space-y-2">
          <Textarea
            rows={3}
            placeholder="Write your reply…"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="resize-none bg-white text-sm"
          />
          {error ? <p className="text-xs text-red-600">{error}</p> : null}
          <div className="flex justify-end gap-2">
            <Button size="sm" variant="ghost" onClick={() => setOpen(false)} disabled={sending}>
              Cancel
            </Button>
            <Button size="sm" onClick={handleReply} disabled={sending || !message.trim()}>
              {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Send reply'}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
