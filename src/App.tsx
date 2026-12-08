/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertCircle, Loader2, LogOut, RefreshCw } from 'lucide-react';
import { GrowviaAppProvider } from './features/app-state/GrowviaAppContext';
import { AuthProvider, useAuth } from './features/auth/AuthContext';
import { AuthenticatedHome } from './features/auth/AuthenticatedHome';
import { BusinessProvider } from './features/businesses/BusinessContext';
import { DemoMarketplaceProvider } from './features/marketplace/DemoMarketplaceContext';
import { OnboardingScreen } from './features/onboarding/OnboardingScreen';
import { PublicSite } from './features/public/PublicSite';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string | null;
}

class AppErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: null,
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected application error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Growvia startup error:', error.message, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-50 text-slate-900 flex items-center justify-center p-6">
          <div className="w-full max-w-lg rounded-2xl border border-rose-200 bg-white p-8">
            <div className="flex items-center gap-3 text-rose-700 mb-3">
              <AlertCircle className="h-6 w-6 shrink-0" />
              <h1 className="text-lg font-semibold">Growvia encountered a startup issue</h1>
            </div>
            <p className="text-sm text-slate-600 leading-relaxed">
              {this.state.errorMessage}
            </p>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

function GrowviaAppContent() {
  const {
    initializing,
    session,
    profile,
    profileLoading,
    profileError,
    profileNotFound,
    signingOut,
    refreshProfile,
    signOut,
  } = useAuth();

  if (initializing) {
    return (
      <div className="min-h-screen bg-slate-50 text-slate-900 flex items-center justify-center p-6">
        <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-5 py-4 text-sm font-medium text-slate-700">
          <Loader2 className="h-4 w-4 animate-spin text-emerald-700" />
          <span>Restoring Growvia session...</span>
        </div>
      </div>
    );
  }

  if (!session) {
    return <PublicSite />;
  }

  if (!profile && profileLoading) {
    return (
      <div className="min-h-screen bg-slate-50 text-slate-900 flex items-center justify-center p-6">
        <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-5 py-4 text-sm font-medium text-slate-700">
          <Loader2 className="h-4 w-4 animate-spin text-emerald-700" />
          <span>Loading your Growvia profile...</span>
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="min-h-screen bg-slate-50 text-slate-900 flex items-center justify-center p-6">
        <div
          role="alert"
          className="w-full max-w-lg rounded-2xl border border-amber-200 bg-white p-6 sm:p-8"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
            <div className="space-y-2">
              <h1 className="text-lg font-semibold text-slate-900">
                {profileError
                  ? 'Unable to load your Growvia profile'
                  : 'Your Growvia profile is still syncing'}
              </h1>
              <p className="text-sm leading-relaxed text-slate-600">
                {profileError ??
                  (profileNotFound
                    ? 'Your authentication session is active, and your database profile is not yet readable. Retry in a moment; no roles will be assigned automatically.'
                    : 'Your profile could not be verified right now. Please retry before continuing.')}
              </p>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => void refreshProfile()}
              disabled={profileLoading || signingOut}
              className="flex min-h-[40px] items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 disabled:opacity-60"
            >
              <RefreshCw
                className={`h-4 w-4 ${profileLoading ? 'animate-spin' : ''}`}
              />
              <span>Retry loading profile</span>
            </button>
            <button
              type="button"
              onClick={() => void signOut()}
              disabled={signingOut}
              className="flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 disabled:opacity-60"
            >
              <LogOut className="h-4 w-4" />
              <span>{signingOut ? 'Signing out...' : 'Sign out'}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (profile.onboarding_complete === true) {
    return <AuthenticatedHome />;
  }

  return <OnboardingScreen />;
}

export default function App() {
  return (
    <AppErrorBoundary>
      <AuthProvider>
        <BusinessProvider>
          <DemoMarketplaceProvider>
            <GrowviaAppProvider>
              <GrowviaAppContent />
            </GrowviaAppProvider>
          </DemoMarketplaceProvider>
        </BusinessProvider>
      </AuthProvider>
    </AppErrorBoundary>
  );
}
