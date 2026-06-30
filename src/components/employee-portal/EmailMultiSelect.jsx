'use client';

import { useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/i;

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

function isValidEmail(email) {
  return EMAIL_RE.test(String(email || '').trim());
}

export default function EmailMultiSelect({
  id,
  value = [],
  onChange,
  suggestions = [],
  placeholder = 'Type email and press Enter',
  disabled = false,
}) {
  const [input, setInput] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);

  const selected = useMemo(
    () => Array.from(new Set((value || []).map(normalizeEmail).filter(Boolean))),
    [value]
  );

  const filteredSuggestions = useMemo(() => {
    const q = input.trim().toLowerCase();
    return (suggestions || [])
      .filter((s) => s?.email && !selected.includes(normalizeEmail(s.email)))
      .filter((s) => {
        if (!q) return true;
        const email = s.email.toLowerCase();
        const label = String(s.label || s.name || '').toLowerCase();
        return email.includes(q) || label.includes(q);
      })
      .slice(0, 8);
  }, [suggestions, selected, input]);

  const addEmail = (raw) => {
    const email = normalizeEmail(raw);
    if (!email || !isValidEmail(email)) return false;
    if (selected.includes(email)) return false;
    onChange?.([...selected, email]);
    setInput('');
    return true;
  };

  const removeEmail = (email) => {
    const key = normalizeEmail(email);
    onChange?.(selected.filter((e) => e !== key));
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      if (input.trim()) addEmail(input);
    } else if (e.key === 'Backspace' && !input && selected.length) {
      removeEmail(selected[selected.length - 1]);
    }
  };

  const pickSuggestion = (opt) => {
    addEmail(opt.email);
    setShowSuggestions(false);
  };

  return (
    <div className="space-y-2">
      <div
        className={[
          'min-h-[44px] rounded-lg border bg-white p-2',
          disabled ? 'opacity-60' : 'focus-within:ring-2 focus-within:ring-slate-200',
        ].join(' ')}
      >
        <div className="flex flex-wrap gap-1.5">
          {selected.map((email) => {
            const meta = suggestions.find((s) => normalizeEmail(s.email) === email);
            return (
              <Badge key={email} variant="secondary" className="gap-1 pr-1 font-normal">
                <span>{meta?.label ? `${meta.label}: ` : ''}{email}</span>
                {!disabled ? (
                  <button
                    type="button"
                    className="rounded-full p-0.5 hover:bg-slate-200"
                    onClick={() => removeEmail(email)}
                    aria-label={`Remove ${email}`}
                  >
                    <X className="h-3 w-3" />
                  </button>
                ) : null}
              </Badge>
            );
          })}
          <Input
            id={id}
            value={input}
            disabled={disabled}
            onChange={(e) => {
              setInput(e.target.value);
              setShowSuggestions(true);
            }}
            onKeyDown={handleKeyDown}
            onFocus={() => setShowSuggestions(true)}
            onBlur={() => setTimeout(() => setShowSuggestions(false), 150)}
            placeholder={selected.length ? 'Add another…' : placeholder}
            className="h-8 min-w-[140px] flex-1 border-0 px-1 shadow-none focus-visible:ring-0"
          />
        </div>
      </div>

      {showSuggestions && filteredSuggestions.length > 0 ? (
        <div className="max-h-40 overflow-y-auto rounded-lg border bg-white shadow-sm">
          {filteredSuggestions.map((opt) => (
            <button
              key={opt.email}
              type="button"
              className="flex w-full flex-col items-start px-3 py-2 text-left text-sm hover:bg-slate-50"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => pickSuggestion(opt)}
            >
              <span className="font-medium text-slate-900">{opt.label || opt.name || opt.email}</span>
              <span className="text-xs text-slate-500">{opt.email}</span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
