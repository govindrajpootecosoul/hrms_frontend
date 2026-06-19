'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Mail, ArrowLeft } from 'lucide-react';
import { API_BASE_URL } from '@/lib/utils/constants';
import { useToast } from '@/components/common/Toast';
import Button from '@/components/common/Button';
import Input from '@/components/common/Input';
import Card from '@/components/common/Card';
import { Globe } from '@/components/visuals/Globe';
import { LogoCarousel } from '@/components/visuals/LogoCarousel';

function getApiBaseUrl() {
  const raw = API_BASE_URL && String(API_BASE_URL).trim();
  if (!raw) return null;
  return raw.replace(/\/$/, '');
}

export default function ForgotPasswordPage() {
  const router = useRouter();
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!email) {
      setError('Email is required');
      return;
    }
    if (!/\S+@\S+\.\S+/.test(email)) {
      setError('Email is invalid');
      return;
    }

    const apiBase = getApiBaseUrl();
    if (!apiBase) {
      toast.error('API URL is not configured');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`${apiBase}/auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to send OTP');
      }

      toast.success(data.message || 'OTP sent to your email');
      router.push(`/reset-password?email=${encodeURIComponent(email)}`);
    } catch (err) {
      const message = err.message || 'Failed to send OTP';
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen relative flex">
      <div className="fixed inset-0 -z-10 bg-white/60" />

      <div className="hidden lg:flex lg:w-1/2 relative overflow-hidden">
        <div className="relative z-10 flex flex-col justify-center items-center p-12 w-full">
          <div className="mb-8 flex justify-center">
            <LogoCarousel columnCount={1} />
          </div>
          <div className="relative w-full max-w-[500px] h-[450px] flex items-center justify-center mt-4">
            <Globe className="w-full h-full" />
          </div>
        </div>
      </div>

      <div className="w-full lg:w-1/2 flex items-center justify-center p-8">
        <div className="w-full max-w-md">
          <div className="text-center mb-8">
            <h2 className="text-3xl font-bold mb-2">Forgot Password</h2>
            <p className="text-neutral-700">
              Enter your work email and we will send you a one-time password (OTP).
            </p>
          </div>

          <Card className="backdrop-blur-md mx-auto w-full">
            <form onSubmit={handleSubmit} className="space-y-6">
              <Input
                label="Email Address"
                type="email"
                name="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (error) setError('');
                }}
                error={error}
                required
                icon={<Mail className="w-4 h-4" />}
                placeholder="you@thrivebrands.ai"
              />

              <Button
                type="submit"
                className="w-full bg-primary-600 hover:bg-primary-500 text-white"
                loading={loading}
                disabled={loading}
              >
                Send OTP
              </Button>
            </form>
          </Card>

          <div className="mt-6 text-center">
            <button
              type="button"
              onClick={() => router.push('/login')}
              className="inline-flex items-center gap-2 text-sm text-primary-600 hover:text-primary-700 font-semibold"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Sign In
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
