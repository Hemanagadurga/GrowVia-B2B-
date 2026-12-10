import { useEffect, useState } from 'react';
import { getOptionalSupabaseClient } from '../../lib/supabase';
import type { BusinessProfile } from '../../types/growvia';

export function buildStoreSlugFallback(name: string, businessId: string): string {
  const base = name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 45);

  return `${base || 'business'}-${businessId.slice(0, 8)}`;
}

export function useStorefrontSlug(business: BusinessProfile | null): {
  slug: string | null;
  enabled: boolean;
} {
  const [slug, setSlug] = useState<string | null>(
    business ? buildStoreSlugFallback(business.business_name, business.id) : null
  );
  const [enabled, setEnabled] = useState<boolean>(
    business?.store_front_enabled ?? false
  );

  useEffect(() => {
    if (!business?.id) {
      setSlug(null);
      setEnabled(false);
      return;
    }

    const fallbackSlug = buildStoreSlugFallback(
      business.business_name,
      business.id
    );
    setSlug(fallbackSlug);
    setEnabled(business.store_front_enabled);

    const client = getOptionalSupabaseClient();
    if (!client) return;

    let cancelled = false;
    void client
      .from('storefronts')
      .select('slug, enabled')
      .eq('business_profile_id', business.id)
      .maybeSingle()
      .then(({ data }) => {
        if (cancelled || !data) return;
        if (typeof data.slug === 'string' && data.slug.trim()) {
          setSlug(data.slug.trim());
        }
        if (typeof data.enabled === 'boolean') {
          setEnabled(data.enabled);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [business?.business_name, business?.id, business?.store_front_enabled]);

  return { slug, enabled };
}
