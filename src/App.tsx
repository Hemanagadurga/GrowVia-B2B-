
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
import PublicStorefrontPage from './features/storefront/PublicStorefrontPage';
import PublicRoleWebsitePage from './features/website/PublicRoleWebsitePage';
import { parseRoleWebsiteRoute } from './features/website/roleWebsiteService';
interface ErrorBoundaryState {
  hasError: boolean;
}

class AppErrorBoundary extends Component<
  { children: ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Growvia application error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
          <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 text-center shadow-sm">
            <AlertCircle className="mx-auto h-10 w-10 text-red-500" />
            <h1 className="mt-4 text-xl font-bold text-slate-900">
              Something went wrong
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              Growvia encountered an unexpected error.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-semibold text-white"
            >
              <RefreshCw className="h-4 w-4" />
              Reload application
            </button>
          </section>
        </main>
      );
    }

    return this.props.children;
  }
}

function LoadingScreen() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50">
      <div className="flex items-center gap-3 text-sm font-medium text-slate-600">
        <Loader2 className="h-5 w-5 animate-spin text-emerald-700" />
        Loading Growvia...
      </div>
    </main>
  );
}

function ProfileRecoveryScreen({
  message,
  signingOut,
  onRetry,
  onSignOut,
}: {
  message: string;
  signingOut: boolean;
  onRetry: () => void;
  onSignOut: () => void;
}) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
      <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 text-center shadow-sm">
        <AlertCircle className="mx-auto h-10 w-10 text-amber-500" />
        <h1 className="mt-4 text-xl font-bold text-slate-900">
          Unable to load your profile
        </h1>
        <p className="mt-2 text-sm text-slate-600">{message}</p>

        <div className="mt-6 flex flex-col gap-3">
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-semibold text-white"
          >
            <RefreshCw className="h-4 w-4" />
            Try again
          </button>

          <button
            type="button"
            disabled={signingOut}
            onClick={onSignOut}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-700 disabled:opacity-50"
          >
            <LogOut className="h-4 w-4" />
            {signingOut ? 'Signing out...' : 'Sign out'}
          </button>
        </div>
      </section>
    </main>
  );
}

/**
 * Handles public role marketplace and storefront URLs before normal authentication routing.
 * This allows public visitors to browse without signing in.
 */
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

  const pathname = window.location.pathname;
  const roleWebsiteRoute = parseRoleWebsiteRoute(pathname);
  if (roleWebsiteRoute) {
    return (
      <PublicRoleWebsitePage
        role={roleWebsiteRoute.role}
        initialProductId={roleWebsiteRoute.productId}
      />
    );
  }

  const storefrontMatch = pathname.match(/^\/store\/([^/]+)\/?$/);

  if (storefrontMatch) {
    let slug: string;

    try {
      slug = decodeURIComponent(storefrontMatch[1]);
    } catch {
      slug = storefrontMatch[1];
    }

    return <PublicStorefrontPage slug={slug} />;
  }

  if (initializing) {
    return <LoadingScreen />;
  }

  if (!session) {
    return <PublicSite />;
  }

  if (!profile && profileLoading) {
    return <LoadingScreen />;
  }

  if (!profile) {
    return (
      <ProfileRecoveryScreen
        message={
          profileError ??
          (profileNotFound
            ? 'Your account profile could not be found.'
            : 'Please try loading your profile again.')
        }
        signingOut={signingOut}
        onRetry={() => void refreshProfile()}
        onSignOut={() => void signOut()}
      />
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
