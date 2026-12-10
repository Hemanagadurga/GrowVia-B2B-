
import type { AuthChangeEvent, Session } from '@supabase/supabase-js';
import {
  ensureSupabaseConfigLoaded,
  getOptionalSupabaseClient,
  SupabaseConfigurationError,
  type SupabaseEnvValidationResult,
  validateSupabaseEnv,
} from '../../lib/supabase';
import type {
  AuthActionResult,
  ProfileFetchResult,
  SignUpOutcome,
  UserProfile,
} from '../../types/auth';

const PROFILE_RETRY_DELAYS_MS = [350, 750];

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function formatSupabaseAuthError(
  error: unknown,
  fallbackMessage: string
): string {
  if (error instanceof SupabaseConfigurationError) {
    return error.message;
  }

  if (error && typeof error === 'object' && 'message' in error) {
    const rawMessage = String(
      (error as { message: unknown }).message || ''
    ).trim();
    const normalized = rawMessage.toLowerCase();

    if (normalized.includes('invalid login credentials')) {
      return 'Incorrect email or password. Please check your credentials and try again.';
    }

    if (normalized.includes('email not confirmed')) {
      return 'Your email address has not been confirmed yet. Please check your inbox for the confirmation link.';
    }

    if (normalized.includes('user already registered')) {
      return 'An account with this email already exists. Try signing in instead.';
    }

    if (normalized.includes('password should be at least')) {
      return rawMessage;
    }

    if (
      normalized.includes('failed to fetch') ||
      normalized.includes('network')
    ) {
      return 'Unable to reach Growvia authentication services. Check your connection and try again.';
    }

    if (rawMessage) {
      return rawMessage;
    }
  }

  return fallbackMessage;
}

/**
 * Returns the current Supabase environment configuration status.
 */
export function getAuthEnvironmentStatus(): SupabaseEnvValidationResult {
  return validateSupabaseEnv();
}

/**
 * Resolves build-time or server-provided runtime Supabase public configuration.
 */
export function initializeAuthEnvironment(): Promise<SupabaseEnvValidationResult> {
  return ensureSupabaseConfigLoaded();
}

/**
 * Restores the existing authenticated session.
 */
export async function getInitialAuthSession(): Promise<
  AuthActionResult<Session | null>
> {
  const client = getOptionalSupabaseClient();

  if (!client) {
    return {
      ok: false,
      data: null,
      errorMessage:
        validateSupabaseEnv().errorMessage ??
        'Supabase environment variables are not configured.',
    };
  }

  try {
    const { data, error } = await client.auth.getSession();

    if (error) {
      return {
        ok: false,
        data: null,
        errorMessage: formatSupabaseAuthError(
          error,
          'Could not restore your session.'
        ),
      };
    }

    return {
      ok: true,
      data: data.session ?? null,
    };
  } catch (err) {
    return {
      ok: false,
      data: null,
      errorMessage: formatSupabaseAuthError(
        err,
        'Unable to reach Supabase Auth.'
      ),
    };
  }
}

/**
 * Subscribes to authentication state changes.
 */
export function subscribeToAuthState(
  onChange: (event: AuthChangeEvent, session: Session | null) => void
): () => void {
  const client = getOptionalSupabaseClient();

  if (!client) {
    return () => {};
  }

  const {
    data: { subscription },
  } = client.auth.onAuthStateChange((event, session) => {
    onChange(event, session);
  });

  return () => {
    subscription.unsubscribe();
  };
}

/**
 * Creates a new Growvia account.
 */
export async function signUpAccount(params: {
  displayName: string;
  email: string;
  password: string;
}): Promise<AuthActionResult<SignUpOutcome>> {
  const client = getOptionalSupabaseClient();

  if (!client) {
    return {
      ok: false,
      errorMessage:
        'Authentication is unavailable because Supabase environment variables are not configured.',
    };
  }

  const cleanDisplayName = params.displayName.trim();
  const cleanEmail = params.email.trim().toLowerCase();

  try {
    const { data, error } = await client.auth.signUp({
      email: cleanEmail,
      password: params.password,
      options: {
        data: {
          display_name: cleanDisplayName,
        },
      },
    });

    if (error) {
      return {
        ok: false,
        errorMessage: formatSupabaseAuthError(
          error,
          'Unable to create your account.'
        ),
      };
    }

    const session = data.session ?? null;
    const user = data.user ?? null;

    return {
      ok: true,
      data: {
        user,
        session,
        requiresEmailConfirmation: Boolean(user && !session),
      },
    };
  } catch (err) {
    return {
      ok: false,
      errorMessage: formatSupabaseAuthError(
        err,
        'Unable to create your account.'
      ),
    };
  }
}

/**
 * Signs in using email and password.
 */
export async function signInWithPassword(params: {
  email: string;
  password: string;
}): Promise<AuthActionResult<Session | null>> {
  const client = getOptionalSupabaseClient();

  if (!client) {
    return {
      ok: false,
      errorMessage:
        'Authentication is unavailable because Supabase environment variables are not configured.',
    };
  }

  try {
    const { data, error } = await client.auth.signInWithPassword({
      email: params.email.trim().toLowerCase(),
      password: params.password,
    });

    if (error) {
      return {
        ok: false,
        errorMessage: formatSupabaseAuthError(
          error,
          'Unable to sign in.'
        ),
      };
    }

    return {
      ok: true,
      data: data.session ?? null,
    };
  } catch (err) {
    return {
      ok: false,
      errorMessage: formatSupabaseAuthError(
        err,
        'Unable to sign in.'
      ),
    };
  }
}

/**
 * Signs out the current account.
 */
export async function signOutAccount(): Promise<AuthActionResult> {
  const client = getOptionalSupabaseClient();

  if (!client) {
    return { ok: true };
  }

  try {
    const { error } = await client.auth.signOut();

    if (error) {
      return {
        ok: false,
        errorMessage: formatSupabaseAuthError(
          error,
          'Unable to sign out cleanly.'
        ),
      };
    }

    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      errorMessage: formatSupabaseAuthError(
        err,
        'Unable to sign out cleanly.'
      ),
    };
  }
}

/**
 * Sends a password reset email.
 */
export async function sendPasswordResetEmail(
  email: string
): Promise<AuthActionResult> {
  const client = getOptionalSupabaseClient();

  if (!client) {
    return {
      ok: false,
      errorMessage:
        'Password reset is unavailable because Supabase environment variables are not configured.',
    };
  }

  const cleanEmail = email.trim().toLowerCase();

  if (!cleanEmail) {
    return {
      ok: false,
      errorMessage: 'Please enter your account email address.',
    };
  }

  try {
    const redirectTo =
      typeof window !== 'undefined' && window.location
        ? window.location.origin
        : undefined;

    const { error } = await client.auth.resetPasswordForEmail(
      cleanEmail,
      { redirectTo }
    );

    if (error) {
      return {
        ok: false,
        errorMessage: formatSupabaseAuthError(
          error,
          'Unable to send a password reset email right now.'
        ),
      };
    }

    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      errorMessage: formatSupabaseAuthError(
        err,
        'Unable to send a password reset email right now.'
      ),
    };
  }
}

/**
 * Reads the authenticated user's existing profile.
 * Retries briefly when a new signup session is settling.
 */
export async function fetchUserProfile(
  userId: string,
  options: { retryIfMissing?: boolean } = {}
): Promise<ProfileFetchResult> {
  const client = getOptionalSupabaseClient();

  if (!client) {
    return {
      profile: null,
      errorMessage: 'Supabase is not configured.',
      notFound: false,
    };
  }

  const maxAttempts = options.retryIfMissing
    ? PROFILE_RETRY_DELAYS_MS.length + 1
    : 1;

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    try {
      const { data, error } = await client
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle();

      if (error) {
        return {
          profile: null,
          errorMessage: formatSupabaseAuthError(
            error,
            'Could not load your Growvia profile.'
          ),
          notFound: false,
        };
      }

      if (data) {
        return {
          profile: data as UserProfile,
          errorMessage: null,
          notFound: false,
        };
      }

      if (attempt < maxAttempts - 1) {
        await wait(PROFILE_RETRY_DELAYS_MS[attempt]);
      }
    } catch (err) {
      return {
        profile: null,
        errorMessage: formatSupabaseAuthError(
          err,
          'Could not reach your Growvia profile.'
        ),
        notFound: false,
      };
    }
  }

  return {
    profile: null,
    errorMessage: null,
    notFound: true,
  };
}

/**
 * Uploads a profile or cover image and saves its public URL.
 */
export async function uploadProfileImage(params: {
  userId: string;
  file: File;
  imageType: 'profile' | 'cover';
}): Promise<AuthActionResult<string>> {
  const client = getOptionalSupabaseClient();

  if (!client) {
    return {
      ok: false,
      errorMessage: 'Supabase is not configured.',
    };
  }

  const { userId, file, imageType } = params;

  if (!file.type.startsWith('image/')) {
    return {
      ok: false,
      errorMessage: 'Please select an image file.',
    };
  }

  if (file.size > 5 * 1024 * 1024) {
    return {
      ok: false,
      errorMessage: 'Image size must be below 5 MB.',
    };
  }

  const extension = file.name.split('.').pop()?.toLowerCase() || 'jpg';
  const path = `${userId}/${imageType}-${Date.now()}.${extension}`;

  try {
    const { data: uploaded, error: uploadError } = await client.storage
      .from('profile-images')
      .upload(path, file, {
        cacheControl: '3600',
        upsert: false,
        contentType: file.type,
      });

    if (uploadError) {
      return {
        ok: false,
        errorMessage: uploadError.message,
      };
    }

    const { data: publicUrlData } = client.storage
      .from('profile-images')
      .getPublicUrl(uploaded.path);

    const imageUrl = publicUrlData.publicUrl;

    const column =
      imageType === 'profile' ? 'profile_photo' : 'cover_photo';

    const { error: updateError } = await client
      .from('profiles')
      .update({ [column]: imageUrl })
      .eq('id', userId);

    if (updateError) {
      return {
        ok: false,
        errorMessage: updateError.message,
      };
    }

    return {
      ok: true,
      data: imageUrl,
    };
  } catch (error) {
    return {
      ok: false,
      errorMessage:
        error instanceof Error
          ? error.message
          : 'Image upload failed.',
    };
  }
}
