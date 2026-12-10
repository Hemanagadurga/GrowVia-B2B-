import { type FormEvent, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  User,
} from 'lucide-react';
import type { AuthScreenMode } from '../../types/auth';
import { useAuth } from './AuthContext';
import {
  sendPasswordResetEmail,
  signInWithPassword,
  signUpAccount,
} from './authService';

interface FieldErrors {
  displayName?: string;
  email?: string;
  password?: string;
}

interface AuthFormProps {
  initialMode?: AuthScreenMode;
  onModeChange?: (mode: AuthScreenMode) => void;
  onBackToSite?: () => void;
  embedded?: boolean;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function AuthForm({
  initialMode = 'login',
  onModeChange,
  onBackToSite,
  embedded = false,
}: AuthFormProps) {
  const { envStatus, authConnectionError, initializing } = useAuth();
  const [mode, setMode] = useState<AuthScreenMode>(initialMode);
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    setMode(initialMode);
    setFieldErrors({});
    setFormError(null);
    setSuccessMessage(null);
  }, [initialMode]);

  const isAuthAvailable = !initializing && envStatus.isValid;

  function switchMode(nextMode: AuthScreenMode) {
    setMode(nextMode);
    onModeChange?.(nextMode);
    setFieldErrors({});
    setFormError(null);
    setSuccessMessage(null);
    setShowPassword(false);
  }

  function validateForm(): boolean {
    const errors: FieldErrors = {};
    const trimmedEmail = email.trim();
    const trimmedName = displayName.trim();

    if (mode === 'signup') {
      if (!trimmedName) {
        errors.displayName = 'Please enter your display name.';
      } else if (trimmedName.length < 2) {
        errors.displayName = 'Display name must be at least 2 characters.';
      } else if (trimmedName.length > 80) {
        errors.displayName = 'Display name must be 80 characters or fewer.';
      }
    }

    if (!trimmedEmail) {
      errors.email = 'Please enter your email address.';
    } else if (!EMAIL_PATTERN.test(trimmedEmail)) {
      errors.email = 'Please enter a valid email address.';
    }

    if (mode !== 'forgot_password') {
      if (!password) {
        errors.password = 'Please enter your password.';
      } else if (mode === 'signup' && password.length < 8) {
        errors.password = 'Password must be at least 8 characters.';
      }
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setSuccessMessage(null);

    if (!isAuthAvailable) {
      setFormError(
        envStatus.errorMessage ??
          'Authentication is unavailable until Supabase environment variables are configured.'
      );
      return;
    }

    if (!validateForm()) {
      return;
    }

    setSubmitting(true);

    if (mode === 'forgot_password') {
      const resetRes = await sendPasswordResetEmail(email);
      setSubmitting(false);

      if (!resetRes.ok) {
        setFormError(
          resetRes.errorMessage ?? 'Unable to send password reset instructions.'
        );
        return;
      }

      setSuccessMessage(
        `If an account exists for ${email.trim().toLowerCase()}, a password reset link has been sent to your inbox.`
      );
      return;
    }

    if (mode === 'signup') {
      const result = await signUpAccount({
        displayName,
        email,
        password,
      });

      setSubmitting(false);

      if (!result.ok) {
        setFormError(result.errorMessage ?? 'Unable to create your account.');
        return;
      }

      if (result.data?.requiresEmailConfirmation) {
        setSuccessMessage(
          `Account created for ${email.trim().toLowerCase()}. Please check your email inbox to confirm your address before signing in.`
        );
        setPassword('');
        switchMode('login');
        return;
      }

      setSuccessMessage('Account created. Signing you into Growvia...');
      return;
    }

    const loginResult = await signInWithPassword({ email, password });
    setSubmitting(false);

    if (!loginResult.ok) {
      setFormError(loginResult.errorMessage ?? 'Unable to sign in.');
      return;
    }
  }

  const content = (
    <div className="grid w-full grid-cols-1 items-start gap-12 lg:grid-cols-12 lg:gap-16">
      {/* Editorial Brand Overview */}
      <section className="lg:col-span-6 lg:pt-4 space-y-8">
        {onBackToSite && (
          <button
            type="button"
            onClick={onBackToSite}
            className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Growvia overview</span>
          </button>
        )}

        <div className="space-y-4">
          <p className="text-sm font-medium text-emerald-700">
            Mobile-First Business Growth · Wholesale · Direct Trade
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl text-balance">
            {mode === 'forgot_password'
              ? 'Reset access to your Growvia account'
              : 'Run and grow your business from your phone with Growvia'}
          </h1>
          <p className="max-w-xl text-base leading-relaxed text-slate-600">
            {mode === 'forgot_password'
              ? 'Enter the email address associated with your Growvia account to receive a secure password recovery link.'
              : 'Sign in or register to manage your business profile, snap and publish product photos, connect with local wholesalers, and promote offers—plus an optional shareable catalog link.'}
          </p>
        </div>

        <div className="border-t border-slate-200 pt-6 space-y-5">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              01. Single Account, Multi-Business Ready
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-slate-600">
              Your Growvia authentication identity connects securely to your
              assigned roles and multiple business profiles without separate logins.
            </p>
          </div>
          <div className="border-t border-slate-200 pt-5">
            <h2 className="text-sm font-semibold text-slate-900">
              02. Public Business Scope &amp; Wholesale Privacy
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-slate-600">
              Your public Growvia business profile and optional shareable catalog
              link stay open to buyers while wholesale pricing, warehouses, and
              B2B buyer terms stay protected.
            </p>
          </div>
        </div>
      </section>

      {/* Authentication Form Card */}
      <section className="lg:col-span-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
          {/* Segmented Switcher */}
          <div
            role="tablist"
            aria-label="Authentication mode"
            className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1 mb-6"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => switchMode('login')}
              className={`min-h-[40px] rounded-lg px-3 py-2 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
                mode === 'login'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'signup'}
              onClick={() => switchMode('signup')}
              className={`min-h-[40px] rounded-lg px-3 py-2 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
                mode === 'signup'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Register
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'forgot_password'}
              onClick={() => switchMode('forgot_password')}
              className={`min-h-[40px] rounded-lg px-3 py-2 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
                mode === 'forgot_password'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Reset
            </button>
          </div>

          <div className="mb-6">
            <h2 className="text-xl font-semibold tracking-tight text-slate-900">
              {mode === 'login'
                ? 'Welcome back'
                : mode === 'signup'
                  ? 'Create your Growvia account'
                  : 'Forgot your password?'}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              {mode === 'login'
                ? 'Enter your email and password to continue.'
                : mode === 'signup'
                  ? 'Start with your display name, email, and a strong password.'
                  : 'We will email you instructions to set a new password.'}
            </p>
          </div>

          {/* Runtime Config Loading Notice */}
          {initializing && (
            <div
              role="status"
              className="mb-6 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700 flex items-center gap-3"
            >
              <Loader2 className="h-4 w-4 animate-spin text-emerald-700 shrink-0" />
              <span>Loading Growvia authentication configuration...</span>
            </div>
          )}

          {/* Missing Supabase Config Notice */}
          {!initializing && !envStatus.isValid && (
            <div
              role="alert"
              className="mb-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950"
            >
              <div className="flex items-start gap-3">
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
                <div className="space-y-1.5">
                  <p className="font-medium">
                    Supabase authentication is not configured yet
                  </p>
                  <p className="text-amber-900 leading-relaxed">
                    Configure{' '}
                    <code className="font-mono text-xs">VITE_SUPABASE_URL</code>{' '}
                    and{' '}
                    <code className="font-mono text-xs">
                      VITE_SUPABASE_ANON_KEY
                    </code>{' '}
                    in your environment or Secrets panel to enable login and
                    registration.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Startup / Connection Error Notice */}
          {isAuthAvailable && authConnectionError && !formError && (
            <div
              role="alert"
              className="mb-6 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900"
            >
              <div className="flex items-start gap-3">
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-700" />
                <p>{authConnectionError}</p>
              </div>
            </div>
          )}

          {/* Success Feedback */}
          {successMessage && (
            <div
              role="status"
              className="mb-6 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950"
            >
              <div className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
                <p className="leading-relaxed">{successMessage}</p>
              </div>
            </div>
          )}

          {/* Form Error Feedback */}
          {formError && (
            <div
              role="alert"
              className="mb-6 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900"
            >
              <div className="flex items-start gap-3">
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-700" />
                <p className="leading-relaxed">{formError}</p>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {mode === 'signup' && (
              <div>
                <label
                  htmlFor="growvia-display-name"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  Display name
                </label>
                <div className="relative">
                  <User
                    aria-hidden="true"
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    id="growvia-display-name"
                    name="displayName"
                    type="text"
                    autoComplete="name"
                    value={displayName}
                    onChange={(e) => {
                      setDisplayName(e.target.value);
                      if (fieldErrors.displayName) {
                        setFieldErrors((prev) => ({
                          ...prev,
                          displayName: undefined,
                        }));
                      }
                    }}
                    disabled={submitting || !isAuthAvailable}
                    placeholder="e.g., Priya Nair"
                    aria-invalid={Boolean(fieldErrors.displayName)}
                    aria-describedby={
                      fieldErrors.displayName ? 'display-name-error' : undefined
                    }
                    className="h-11 w-full rounded-lg border border-slate-300 bg-white pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 disabled:bg-slate-100 disabled:text-slate-500"
                  />
                </div>
                {fieldErrors.displayName && (
                  <p
                    id="display-name-error"
                    className="mt-1.5 text-xs text-rose-700"
                  >
                    {fieldErrors.displayName}
                  </p>
                )}
              </div>
            )}

            <div>
              <label
                htmlFor="growvia-email"
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                Email address
              </label>
              <div className="relative">
                <Mail
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                />
                <input
                  id="growvia-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (fieldErrors.email) {
                      setFieldErrors((prev) => ({ ...prev, email: undefined }));
                    }
                  }}
                  disabled={submitting || !isAuthAvailable}
                  placeholder="you@company.com"
                  aria-invalid={Boolean(fieldErrors.email)}
                  aria-describedby={
                    fieldErrors.email ? 'email-error' : undefined
                  }
                  className="h-11 w-full rounded-lg border border-slate-300 bg-white pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 disabled:bg-slate-100 disabled:text-slate-500"
                />
              </div>
              {fieldErrors.email && (
                <p id="email-error" className="mt-1.5 text-xs text-rose-700">
                  {fieldErrors.email}
                </p>
              )}
            </div>

            {mode !== 'forgot_password' && (
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="growvia-password"
                    className="block text-sm font-medium text-slate-700"
                  >
                    Password
                  </label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => switchMode('forgot_password')}
                      className="text-xs font-medium text-emerald-700 hover:text-emerald-800 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Lock
                    aria-hidden="true"
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    id="growvia-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={
                      mode === 'login' ? 'current-password' : 'new-password'
                    }
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (fieldErrors.password) {
                        setFieldErrors((prev) => ({
                          ...prev,
                          password: undefined,
                        }));
                      }
                    }}
                    disabled={submitting || !isAuthAvailable}
                    placeholder={
                      mode === 'signup'
                        ? 'At least 8 characters'
                        : 'Enter your password'
                    }
                    aria-invalid={Boolean(fieldErrors.password)}
                    aria-describedby={
                      fieldErrors.password ? 'password-error' : undefined
                    }
                    className="h-11 w-full rounded-lg border border-slate-300 bg-white pl-10 pr-11 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 disabled:bg-slate-100 disabled:text-slate-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    disabled={submitting || !isAuthAvailable}
                    className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 disabled:opacity-50"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
                {fieldErrors.password && (
                  <p id="password-error" className="mt-1.5 text-xs text-rose-700">
                    {fieldErrors.password}
                  </p>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || !isAuthAvailable}
              className="mt-2 flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>
                    {mode === 'login'
                      ? 'Signing in...'
                      : mode === 'signup'
                        ? 'Creating account...'
                        : 'Sending reset link...'}
                  </span>
                </>
              ) : (
                <>
                  <span>
                    {mode === 'login'
                      ? 'Sign in'
                      : mode === 'signup'
                        ? 'Create account'
                        : 'Send reset link'}
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          <div className="mt-6 border-t border-slate-200 pt-5 text-center text-sm text-slate-600">
            {mode === 'login' ? (
              <p>
                New to Growvia?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('signup')}
                  className="font-semibold text-emerald-700 hover:text-emerald-800 underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded"
                >
                  Create an account
                </button>
              </p>
            ) : (
              <p>
                Already have a Growvia account?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="font-semibold text-emerald-700 hover:text-emerald-800 underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded"
                >
                  Sign in instead
                </button>
              </p>
            )}
          </div>
        </div>
      </section>
    </div>
  );

  if (embedded) {
    return (
      <div className="mx-auto flex w-full max-w-6xl items-center px-6 py-10 lg:py-16">
        {content}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-6 py-4">
          <a
            href="/"
            className="text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded"
          >
            Growvia
          </a>

          <nav
            aria-label="Authentication navigation"
            className="hidden sm:flex items-center gap-6 text-sm font-medium text-slate-600"
          >
            <button
              type="button"
              onClick={() => switchMode('login')}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded ${
                mode === 'login'
                  ? 'text-slate-900 underline underline-offset-8 decoration-emerald-600 decoration-2'
                  : ''
              }`}
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => switchMode('signup')}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded ${
                mode === 'signup'
                  ? 'text-slate-900 underline underline-offset-8 decoration-emerald-600 decoration-2'
                  : ''
              }`}
            >
              Create account
            </button>
            <button
              type="button"
              onClick={() => switchMode('forgot_password')}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded ${
                mode === 'forgot_password'
                  ? 'text-slate-900 underline underline-offset-8 decoration-emerald-600 decoration-2'
                  : ''
              }`}
            >
              Forgot password
            </button>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => switchMode(mode === 'login' ? 'signup' : 'login')}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
            >
              {mode === 'login' ? 'Create account' : 'Sign in'}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 items-center px-6 py-10 lg:py-16">
        {content}
      </main>
    </div>
  );
}
