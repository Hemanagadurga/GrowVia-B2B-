import type { AppSection } from '../../types/growviaApp';
import type { GrowviaRole } from '../../types/growvia';

/**
 * Root path of the signed-in application shell.
 *
 * Growvia keeps its existing `AppSection` architecture: sections are still the
 * single source of truth for what is rendered. The URL is a *reflection* of
 * that state so the browser Back/Forward buttons, refresh and deep links work.
 */
export const APP_BASE_PATH = '/app';

/** Stable, human readable URL slug for every section. */
const SECTION_SLUGS: Record<AppSection, string> = {
  dashboard: '',
  workspace: 'workspace',
  discover: 'explore',
  create: 'create',
  products: 'products',
  connections: 'connections',
  growth: 'growth',
  messages: 'enquiries',
  notifications: 'notifications',
  account: 'account',
  profile: 'profile',
};

const SLUG_TO_SECTION: Record<string, AppSection> = {
  workspace: 'workspace',
  explore: 'discover',
  create: 'create',
  products: 'products',
  connections: 'connections',
  growth: 'growth',
  enquiries: 'messages',
  notifications: 'notifications',
  account: 'account',
  profile: 'profile',
};

/** Query parameter used by transient detail overlays (product modal, etc.). */
export const DETAIL_QUERY_PARAM = 'detail';

export interface NavEntry {
  section: AppSection;
  /** Sub-view inside a section, e.g. the workspace tab. */
  tab: string | null;
  /** Nested record id: business profile id or message thread id. */
  detailId: string | null;
  /** Opaque key for a transient overlay opened from the current screen. */
  detailParam: string | null;
  /** Canonical path (with query) for this entry. */
  path: string;
}

export interface NavTarget {
  tab?: string | null;
  detailId?: string | null;
  detailParam?: string | null;
}

const DASHBOARD_ENTRY: NavEntry = {
  section: 'dashboard',
  tab: null,
  detailId: null,
  detailParam: null,
  path: APP_BASE_PATH,
};

/** Build the canonical URL for a section plus its nested screen. */
export function buildPath(section: AppSection, target: NavTarget = {}): string {
  const slug = SECTION_SLUGS[section] ?? '';
  let path = slug ? `${APP_BASE_PATH}/${slug}` : APP_BASE_PATH;

  if (section === 'workspace' && target.tab) {
    path += `/${encodeURIComponent(target.tab)}`;
  } else if (section === 'messages' && target.detailId) {
    path += `/${encodeURIComponent(target.detailId)}`;
  } else if (section === 'discover' && target.detailId) {
    path += `/business/${encodeURIComponent(target.detailId)}`;
  }

  if (target.detailParam) {
    path += `?${DETAIL_QUERY_PARAM}=${encodeURIComponent(target.detailParam)}`;
  }

  return path;
}

/**
 * Parse a URL into a navigation entry.
 *
 * Anything outside `/app` (the public site, `/store/:slug`, auth screens)
 * resolves to the dashboard, which keeps the shell in a valid state.
 */
export function parseLocation(pathname: string, search = ''): NavEntry {
  const detailParam = readDetailParam(search);
  const trimmed = pathname.replace(/\/+$/, '');

  if (trimmed !== APP_BASE_PATH && !trimmed.startsWith(`${APP_BASE_PATH}/`)) {
    return { ...DASHBOARD_ENTRY, detailParam };
  }

  const rest = trimmed.slice(APP_BASE_PATH.length);
  const segments = rest.split('/').filter(Boolean);
  if (segments.length === 0) {
    return { ...DASHBOARD_ENTRY, detailParam };
  }

  const section = SLUG_TO_SECTION[segments[0]] ?? 'dashboard';
  let tab: string | null = null;
  let detailId: string | null = null;

  if (section === 'workspace') {
    tab = segments[1] ? decodeURIComponent(segments[1]) : null;
  } else if (section === 'messages') {
    detailId = segments[1] ? decodeURIComponent(segments[1]) : null;
  } else if (section === 'discover') {
    // /app/explore/business/<id>
    detailId =
      segments[1] === 'business' && segments[2]
        ? decodeURIComponent(segments[2])
        : segments[1]
          ? decodeURIComponent(segments[1])
          : null;
  }

  return {
    section,
    tab,
    detailId,
    detailParam,
    path: buildPath(section, { tab, detailId, detailParam }),
  };
}

function readDetailParam(search: string): string | null {
  if (!search) return null;
  try {
    const value = new URLSearchParams(search).get(DETAIL_QUERY_PARAM);
    return value ? value : null;
  } catch {
    return null;
  }
}

/** Build an entry whose `path` always matches what will be written to the URL. */
export function createEntry(section: AppSection, target: NavTarget = {}): NavEntry {
  const path = buildPath(section, target);
  const queryIndex = path.indexOf('?');
  return queryIndex === -1
    ? parseLocation(path, '')
    : parseLocation(path.slice(0, queryIndex), path.slice(queryIndex));
}

/**
 * Sections whose content is role specific. Used only when the active role
 * changes, so a role switch cannot leave the user on a screen they cannot use.
 */
export function isSectionAvailableForRole(section: AppSection, role: GrowviaRole): boolean {
  if (section === 'products') {
    return role === 'wholesaler' || role === 'seller' || role === 'manufacturer';
  }
  if (section === 'connections') {
    return role === 'retailer';
  }
  return true;
}
