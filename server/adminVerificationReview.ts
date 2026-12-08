import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Request, Response } from 'express';
import type {
  BusinessVerificationRecord,
  VerificationTrustLevel,
} from '../src/types/businessProfile';

export type AdminVerificationDecision =
  | 'approved'
  | 'rejected'
  | 'resubmission_required';

export interface AdminVerificationReviewRequest {
  verificationId: string;
  decision: AdminVerificationDecision;
  approvedLevel?: VerificationTrustLevel | null;
  reviewerNotes?: string | null;
}

export interface AdminVerificationReviewResult {
  ok: boolean;
  statusCode: number;
  verification: BusinessVerificationRecord | null;
  errorMessage: string | null;
}

const TRUST_LEVELS: ReadonlySet<string> = new Set([
  'basic_business_verified',
  'wholesale_verified',
  'trusted_wholesale_partner',
]);

const DECISIONS: ReadonlySet<string> = new Set([
  'approved',
  'rejected',
  'resubmission_required',
]);

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * Creates a server-only Supabase admin client using SUPABASE_SERVICE_ROLE_KEY.
 * MUST ONLY run on the server (Node/Express or Edge Function). Never import
 * this file in src/ frontend code or expose SUPABASE_SERVICE_ROLE_KEY via VITE_*.
 */
export function createServerSupabaseAdminClient(): SupabaseClient {
  const supabaseUrl = (process.env.SUPABASE_URL || '').trim();
  const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error(
      'Server verification review requires SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in server environment variables.'
    );
  }

  return createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

function extractBearerToken(authHeader: unknown): string | null {
  if (typeof authHeader !== 'string') return null;
  const trimmed = authHeader.trim();
  if (!trimmed.toLowerCase().startsWith('bearer ')) return null;
  const token = trimmed.slice(7).trim();
  return token.length > 0 ? token : null;
}

/**
 * Verifies the caller's Supabase access token and checks public.platform_admins
 * so arbitrary authenticated users can never act as platform administrators.
 */
export async function reviewBusinessVerificationAsAdmin(params: {
  bearerToken: string | null;
  body: Partial<AdminVerificationReviewRequest>;
  adminClient?: SupabaseClient;
}): Promise<AdminVerificationReviewResult> {
  if (!params.bearerToken) {
    return {
      ok: false,
      statusCode: 401,
      verification: null,
      errorMessage: 'Missing administrator Bearer token.',
    };
  }

  const verificationId =
    typeof params.body.verificationId === 'string'
      ? params.body.verificationId.trim()
      : '';
  if (!UUID_REGEX.test(verificationId)) {
    return {
      ok: false,
      statusCode: 400,
      verification: null,
      errorMessage: 'Valid verificationId UUID is required.',
    };
  }

  const decision =
    typeof params.body.decision === 'string' ? params.body.decision.trim() : '';
  if (!DECISIONS.has(decision)) {
    return {
      ok: false,
      statusCode: 400,
      verification: null,
      errorMessage:
        'decision must be approved, rejected, or resubmission_required.',
    };
  }

  const approvedLevelRaw =
    typeof params.body.approvedLevel === 'string'
      ? params.body.approvedLevel.trim()
      : null;
  if (decision === 'approved' && approvedLevelRaw && !TRUST_LEVELS.has(approvedLevelRaw)) {
    return {
      ok: false,
      statusCode: 400,
      verification: null,
      errorMessage: 'approvedLevel must be a valid Growvia trust level.',
    };
  }

  const reviewerNotes =
    typeof params.body.reviewerNotes === 'string'
      ? params.body.reviewerNotes.trim() || null
      : null;

  let client: SupabaseClient;
  try {
    client = params.adminClient ?? createServerSupabaseAdminClient();
  } catch (err) {
    return {
      ok: false,
      statusCode: 500,
      verification: null,
      errorMessage:
        err instanceof Error
          ? err.message
          : 'Server admin client is not configured.',
    };
  }

  // 1. Verify caller identity via Supabase Auth using the server client
  const { data: userData, error: userError } = await client.auth.getUser(
    params.bearerToken
  );
  const callerUserId = userData.user?.id ?? null;

  if (userError || !callerUserId) {
    return {
      ok: false,
      statusCode: 401,
      verification: null,
      errorMessage: 'Invalid or expired administrator authentication token.',
    };
  }

  // 2. Enforce explicit platform_admins membership (never assume authenticated == admin)
  const { data: adminRows, error: adminError } = await client
    .from('platform_admins')
    .select('user_id, is_active')
    .eq('user_id', callerUserId)
    .eq('is_active', true);

  if (adminError) {
    return {
      ok: false,
      statusCode: 500,
      verification: null,
      errorMessage: 'Unable to verify administrator authorization.',
    };
  }

  if (!adminRows || adminRows.length === 0) {
    return {
      ok: false,
      statusCode: 403,
      verification: null,
      errorMessage:
        'Forbidden: account is not an active Growvia verification administrator.',
    };
  }

  // 3. Execute privileged RPC under service_role with audited reviewer user ID
  const { data: rpcData, error: rpcError } = await client.rpc(
    'admin_review_business_verification',
    {
      p_verification_id: verificationId,
      p_decision: decision,
      p_approved_level: decision === 'approved' ? approvedLevelRaw : null,
      p_reviewer_notes: reviewerNotes,
      p_reviewer_user_id: callerUserId,
    }
  );

  if (rpcError) {
    return {
      ok: false,
      statusCode: 400,
      verification: null,
      errorMessage: rpcError.message || 'Verification review failed.',
    };
  }

  return {
    ok: true,
    statusCode: 200,
    verification: (rpcData ?? null) as BusinessVerificationRecord | null,
    errorMessage: null,
  };
}

/**
 * Express route handler ready to mount at POST /api/admin/verifications/review.
 */
export function createAdminVerificationReviewHandler(adminClient?: SupabaseClient) {
  return async function handleAdminVerificationReview(
    req: Request,
    res: Response
  ): Promise<void> {
    const bearerToken = extractBearerToken(req.headers.authorization);
    const body =
      req.body && typeof req.body === 'object'
        ? (req.body as Partial<AdminVerificationReviewRequest>)
        : {};

    const result = await reviewBusinessVerificationAsAdmin({
      bearerToken,
      body,
      adminClient,
    });

    if (!result.ok) {
      res.status(result.statusCode).json({ error: result.errorMessage });
      return;
    }

    res.status(200).json({ verification: result.verification });
  };
}
