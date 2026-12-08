import type { Session, User } from '@supabase/supabase-js';
import type { GrowviaRole } from './growvia';

export type AuthScreenMode = 'login' | 'signup' | 'forgot_password';

/**
 * Read-only representation of a row in public.profiles.
 * Preserves existing fields for compatibility while aligning with verified
 * profile_photo and onboarding_complete columns.
 */
export interface UserProfile {
  id: string;
  display_name?: string | null;
  active_role?: GrowviaRole | (string & {}) | null;
  profile_photo?: string | null;
  onboarding_complete?: boolean | null;
  avatar_url?: string | null;
  email?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface AuthActionResult<T = void> {
  ok: boolean;
  data?: T;
  errorMessage?: string;
}

export interface SignUpOutcome {
  user: User | null;
  session: Session | null;
  requiresEmailConfirmation: boolean;
}

export interface ProfileFetchResult {
  profile: UserProfile | null;
  errorMessage: string | null;
  notFound: boolean;
}
