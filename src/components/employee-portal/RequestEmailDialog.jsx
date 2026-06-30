'use client';

import { useEffect, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Mail, Loader2 } from 'lucide-react';
import EmailMultiSelect from './EmailMultiSelect';

function normalizeRequestId(value) {
  if (!value) return '';
  if (typeof value === 'string') return value;
  if (value?.$oid) return String(value.$oid);
  return String(value);
}

export default function RequestEmailDialog({
  open,
  onOpenChange,
  requestId,
  requestPayload,
  employeeId,
  company,
  user,
  requestLabel,
  onSent,
  onCancel,
}) {
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [recipients, setRecipients] = useState(null);
  const [toEmails, setToEmails] = useState([]);
  const [ccEmails, setCcEmails] = useState([]);

  const isPreSubmit = Boolean(requestPayload);
  const primaryLabel = isPreSubmit ? 'Send request' : 'Send email';
  const cancelLabel = isPreSubmit ? 'Cancel' : 'Skip';

  useEffect(() => {
    if (!open || !employeeId) return;

    let cancelled = false;

    async function loadRecipients() {
      setLoading(true);
      setError('');
      try {
        const token = localStorage.getItem('auth_token');
        const params = new URLSearchParams();
        params.append('employeeId', employeeId);
        if (company) params.append('company', company);

        const headers = { ...(token ? { Authorization: `Bearer ${token}` } : {}) };
        if (company) headers['x-company'] = company;

        const res = await fetch(
          `/api/portals/employee-portal/attendance-request/email-recipients?${params.toString()}`,
          { headers }
        );
        const json = await res.json();

        if (cancelled) return;

        if (!res.ok || !json?.success) {
          setError(json?.error || 'Failed to load email recipients');
          return;
        }

        setRecipients(json.data);
        setToEmails(json.data?.defaultTo || []);
        setCcEmails(json.data?.defaultCc || []);
      } catch (e) {
        if (!cancelled) setError('Failed to load email recipients');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadRecipients();
    return () => {
      cancelled = true;
    };
  }, [open, employeeId, company]);

  const submitRequest = async () => {
    const token = localStorage.getItem('auth_token');
    const qs = new URLSearchParams();
    if (company) qs.append('company', company);

    const headers = {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
    if (company) headers['x-company'] = company;

    const res = await fetch(
      `/api/portals/employee-portal/attendance-request${qs.toString() ? `?${qs.toString()}` : ''}`,
      {
        method: 'POST',
        headers,
        body: JSON.stringify(requestPayload),
      }
    );

    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json?.success) {
      throw new Error(json?.error || 'Failed to submit request');
    }

    return normalizeRequestId(json?.data?.requestId);
  };

  const sendEmailForRequest = async (rid) => {
    const token = localStorage.getItem('auth_token');
    const qs = new URLSearchParams();
    if (company) qs.append('company', company);

    const headers = {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
    if (company) headers['x-company'] = company;

    const res = await fetch(
      `/api/portals/employee-portal/attendance-request/${encodeURIComponent(rid)}/send-email${
        qs.toString() ? `?${qs.toString()}` : ''
      }`,
      {
        method: 'POST',
        headers,
        body: JSON.stringify({
          to: toEmails,
          cc: ccEmails,
          sentByUserId: user?.id || null,
          sentByName: user?.name || user?.email || 'Employee',
        }),
      }
    );

    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json?.success) {
      throw new Error(json?.error || 'Failed to send email');
    }
  };

  const handleSend = async () => {
    const mailConfigured = recipients?.mailConfigured;

    if (mailConfigured && !toEmails.length) {
      setError('Please add at least one TO recipient (e.g. HR email)');
      return;
    }

    if (!isPreSubmit && !requestId) {
      setError('Request not found');
      return;
    }

    setSending(true);
    setError('');

    try {
      let rid = requestId ? normalizeRequestId(requestId) : '';

      if (isPreSubmit) {
        rid = await submitRequest();
        if (!rid) {
          throw new Error('Request submitted but no request id returned');
        }
      }

      if (mailConfigured && toEmails.length) {
        await sendEmailForRequest(rid);
      }

      onSent?.({ requestId: rid });
      onOpenChange(false);
    } catch (e) {
      setError(e?.message || 'Failed to send request');
    } finally {
      setSending(false);
    }
  };

  const handleCancel = () => {
    onCancel?.();
    onOpenChange(false);
  };

  const toSuggestions = recipients?.toSuggestions || recipients?.toOptions || [];
  const ccSuggestions = recipients?.ccSuggestions || recipients?.toOptions || [];
  const mailConfigured = recipients?.mailConfigured;
  const canSend =
    !loading &&
    (isPreSubmit || requestId) &&
    (!mailConfigured || toEmails.length > 0);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && isPreSubmit) onCancel?.();
        onOpenChange(next);
      }}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Mail className="h-5 w-5" />
            {isPreSubmit ? 'Review & send request' : 'Notify by email'}
          </DialogTitle>
          <DialogDescription>
            {isPreSubmit
              ? `Choose email recipients, then your ${requestLabel || 'request'} will be submitted. Add HR in To. CC includes you and your department manager(s).`
              : requestLabel
                ? `Send an email for your ${requestLabel} request. Add HR in To. CC is pre-filled with you and your department manager(s) — you can edit both.`
                : 'Send an email notification for your request.'}
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="flex items-center justify-center gap-2 py-8 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading recipients…
          </div>
        ) : (
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email-to">To</Label>
              <EmailMultiSelect
                id="email-to"
                value={toEmails}
                onChange={setToEmails}
                suggestions={toSuggestions}
                placeholder="Add HR or approver email(s)"
                disabled={sending}
              />
              <p className="text-xs text-muted-foreground">
                Select from suggestions or type an email and press Enter. Multiple recipients allowed.
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="email-cc">CC</Label>
              <EmailMultiSelect
                id="email-cc"
                value={ccEmails}
                onChange={setCcEmails}
                suggestions={ccSuggestions}
                placeholder="Add CC email(s)"
                disabled={sending}
              />
              <p className="text-xs text-muted-foreground">
                Auto-filled with you and department manager(s). You can add or remove emails.
              </p>
            </div>

            {!mailConfigured ? (
              <p className="text-sm text-amber-700">
                Email service is not configured. {isPreSubmit ? 'You can still submit the request without email.' : 'You can skip this step.'}
              </p>
            ) : null}

            {error ? <p className="text-sm text-red-600">{error}</p> : null}
          </div>
        )}

        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="outline" onClick={handleCancel} disabled={sending}>
            {cancelLabel}
          </Button>
          <Button onClick={handleSend} disabled={sending || !canSend}>
            {sending ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                {isPreSubmit ? 'Submitting…' : 'Sending…'}
              </>
            ) : (
              primaryLabel
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
