'use client';

import { useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Mail, Lock, KeyRound, ArrowLeft } from 'lucide-react';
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

function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const toast = useToast();

  const [formData, setFormData] = useState({
    email: searchParams.get('email') || '',
    otp: '',
    password: '',
    confirmPassword: '',
  });
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: '' }));
    }
  };

  const validate = () => {
    const next = {};
    if (!formData.email) next.email = 'Email is required';
    else if (!/\S+@\S+\.\S+/.test(formData.email)) next.email = 'Email is invalid';
    if (!formData.otp) next.otp = 'OTP is required';
    if (!formData.password) next.password = 'Password is required';
    else if (formData.password.length < 6) next.password = 'Password must be at least 6 characters';
    if (!formData.confirmPassword) next.confirmPassword = 'Please confirm your password';
    else if (formData.password !== formData.confirmPassword) next.confirmPassword = 'Passwords do not match';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    const apiBase = getApiBaseUrl();
    if (!apiBase) {
      toast.error('API URL is not configured');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`${apiBase}/auth/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: formData.email,
          otp: formData.otp,
          password: formData.password,
          confirmPassword: formData.confirmPassword,
        }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to reset password');
      }

      toast.success(data.message || 'Password updated successfully');
      router.push('/login');
    } catch (err) {
      toast.error(err.message || 'Failed to reset password');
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
            <h2 className="text-3xl font-bold mb-2">Reset Password</h2>
            <p className="text-neutral-700">
              Enter the OTP from your email and choose a new password.
            </p>
          </div>

          <Card className="backdrop-blur-md mx-auto w-full">
            <form onSubmit={handleSubmit} className="space-y-5">
              <Input
                label="Email Address"
                type="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                error={errors.email}
                required
                icon={<Mail className="w-4 h-4" />}
                placeholder="you@thrivebrands.ai"
              />

              <Input
                label="OTP"
                type="text"
                name="otp"
                value={formData.otp}
                onChange={handleChange}
                error={errors.otp}
                required
                icon={<KeyRound className="w-4 h-4" />}
                placeholder="6-digit code"
                inputMode="numeric"
                autoComplete="one-time-code"
              />

              <Input
                label="New Password"
                type="password"
                name="password"
                value={formData.password}
                onChange={handleChange}
                error={errors.password}
                required
                icon={<Lock className="w-4 h-4" />}
                placeholder="At least 6 characters"
              />

              <Input
                label="Confirm Password"
                type="password"
                name="confirmPassword"
                value={formData.confirmPassword}
                onChange={handleChange}
                error={errors.confirmPassword}
                required
                icon={<Lock className="w-4 h-4" />}
                placeholder="Re-enter password"
              />

              <Button
                type="submit"
                className="w-full bg-primary-600 hover:bg-primary-500 text-white"
                loading={loading}
                disabled={loading}
              >
                Update Password
              </Button>
            </form>
          </Card>

          <div className="mt-6 flex flex-col items-center gap-3 text-sm">
            <button
              type="button"
              onClick={() => router.push(`/forgot-password?email=${encodeURIComponent(formData.email)}`)}
              className="text-primary-600 hover:text-primary-700 font-semibold"
            >
              Resend OTP
            </button>
            <button
              type="button"
              onClick={() => router.push('/login')}
              className="inline-flex items-center gap-2 text-neutral-700 hover:text-neutral-900"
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

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center">Loading...</div>}>
      <ResetPasswordForm />
    </Suspense>
  );
}
