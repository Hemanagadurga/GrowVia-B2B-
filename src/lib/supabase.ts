import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export type SupabaseEnvVarName = 'VITE_SUPABASE_URL' | 'VITE_SUPABASE_ANON_KEY';

export interface SupabaseEnvValidationResult {
  isValid: boolean;
  missingVariables: SupabaseEnvVarName[];
  invalidVariables: SupabaseEnvVarName[];
  errorMessage: string | null;
}

export class SupabaseConfigurationError extends Error {
  readonly missingVariables: SupabaseEnvVarName[];
  readonly invalidVariables: SupabaseEnvVarName[];

  constructor(
    message: string,
    missingVariables: SupabaseEnvVarName[] = [],
    invalidVariables: SupabaseEnvVarName[] = []
  ) {
    super(message);
    this.name = 'SupabaseConfigurationError';
    this.missingVariables = missingVariables;
    this.invalidVariables = invalidVariables;
  }
}

const PLACEHOLDER_VALUES = new Set([
  'MY_SUPABASE_URL',
  'MY_SUPABASE_ANON_OR_PUBLISHABLE_KEY',
  'https://your-project-ref.supabase.co',
]);

function isValidHttpUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function isDisallowedSecretKey(rawKey: string): boolean {
  if (rawKey.startsWith('sb_secret_')) {
    return true;
  }

  const parts = rawKey.split('.');
  if (parts.length !== 3) {
    return false;
  }

  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const payload = JSON.parse(atob(padded)) as { role?: unknown };
    return payload.role === 'service_role';
  } catch {
    return false;
  }
}

function readSupabaseEnv(): { url: string; anonKey: string } {
  const rawUrl = import.meta.env.VITE_SUPABASE_URL;
  const rawAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

  return {
    url: typeof rawUrl === 'string' ? rawUrl.trim() : '',
    anonKey: typeof rawAnonKey === 'string' ? rawAnonKey.trim() : '',
  };
}

/**
 * Validates required frontend Supabase environment variables without ever
 * exposing or logging their values.
 */
export function validateSupabaseEnv(): SupabaseEnvValidationResult {
  const { url, anonKey } = readSupabaseEnv();
  const missingVariables: SupabaseEnvVarName[] = [];
  const invalidVariables: SupabaseEnvVarName[] = [];

  if (!url || PLACEHOLDER_VALUES.has(url)) {
    missingVariables.push('VITE_SUPABASE_URL');
  } else if (!isValidHttpUrl(url)) {
    invalidVariables.push('VITE_SUPABASE_URL');
  }

  if (!anonKey || PLACEHOLDER_VALUES.has(anonKey)) {
    missingVariables.push('VITE_SUPABASE_ANON_KEY');
  } else if (isDisallowedSecretKey(anonKey)) {
    invalidVariables.push('VITE_SUPABASE_ANON_KEY');
  }

  if (missingVariables.length === 0 && invalidVariables.length === 0) {
    return {
      isValid: true,
      missingVariables: [],
      invalidVariables: [],
      errorMessage: null,
    };
  }

  const messages: string[] = [];
  if (missingVariables.length > 0) {
    messages.push(
      `Missing required Supabase environment variable(s): ${missingVariables.join(', ')}.`
    );
  }
  if (invalidVariables.includes('VITE_SUPABASE_URL')) {
    messages.push('VITE_SUPABASE_URL must be a valid http:// or https:// URL.');
  }
  if (invalidVariables.includes('VITE_SUPABASE_ANON_KEY')) {
    messages.push(
      'VITE_SUPABASE_ANON_KEY must be a public/anon key, never a service-role or secret key.'
    );
  }
  messages.push(
    'Configure these variables in your environment or AI Studio Secrets before calling Supabase.'
  );

  return {
    isValid: false,
    missingVariables,
    invalidVariables,
    errorMessage: messages.join(' '),
  };
}

let supabaseInstance: SupabaseClient | null = null;

/**
 * Returns the single shared Supabase browser client configured with the
 * publishable/anon key. Throws SupabaseConfigurationError if misconfigured.
 */
export function getSupabaseClient(): SupabaseClient {
  if (supabaseInstance) {
    return supabaseInstance;
  }

  const validation = validateSupabaseEnv();
  if (!validation.isValid) {
    throw new SupabaseConfigurationError(
      validation.errorMessage ?? 'Invalid Supabase frontend configuration.',
      validation.missingVariables,
      validation.invalidVariables
    );
  }

  const { url, anonKey } = readSupabaseEnv();
  supabaseInstance = createClient(url, anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });

  return supabaseInstance;
}

/**
 * Optional non-throwing accessor for startup and preview checks.
 * Returns the shared Supabase client when configured, or null if missing/invalid.
 */
export function getOptionalSupabaseClient(): SupabaseClient | null {
  const validation = validateSupabaseEnv();
  if (!validation.isValid) {
    return null;
  }

  return getSupabaseClient();
}

/**
 * Reusable singleton Supabase client proxy.
 * Defers validation until accessed so importing configuration helpers never
 * crashes the app shell prior to environment setup, while guaranteeing a
 * single underlying SupabaseClient instance.
 */
export const supabase: SupabaseClient = new Proxy({} as SupabaseClient, {
  get(_target, prop) {
    const client = getSupabaseClient();
    const value = Reflect.get(client, prop, client);
    return typeof value === 'function' ? value.bind(client) : value;
  },
});
