import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { AppSection } from '../../types/growviaApp';
import {
  APP_BASE_PATH,
  createEntry,
  parseLocation,
  type NavEntry,
  type NavTarget,
} from './navigationRoutes';

interface GrowviaHistoryState {
  growvia: true;
  index: number;
}

interface NavigationContextValue {
  entry: NavEntry;
  section: AppSection;
  /** Sub-view of the current section (workspace tab). */
  tab: string | null;
  /** Business profile currently open inside Explore, if any. */
  businessId: string | null;
  /** Message thread currently open, if any. */
  threadId: string | null;
  canGoBack: boolean;
  navigate: (section: AppSection, target?: NavTarget & { replace?: boolean }) => void;
  goBack: () => void;
  goForward: () => void;
}

const NavigationContext = createContext<NavigationContextValue | null>(null);

/** Detail payloads are kept in memory: they survive back/forward, not a refresh. */
const DETAIL_PAYLOAD_LIMIT = 50;
const detailPayloads = new Map<string, unknown>();
let detailSequence = 0;

const SCREEN_STATE_PREFIX = 'growvia.screen.';
const screenStateCache = new Map<string, unknown>();

function isGrowviaState(value: unknown): value is GrowviaHistoryState {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as { growvia?: unknown; index?: unknown };
  return candidate.growvia === true && typeof candidate.index === 'number';
}

function readLocation(): NavEntry {
  return parseLocation(window.location.pathname, window.location.search);
}

function currentUrl(): string {
  return `${window.location.pathname}${window.location.search}`;
}

function readScreenState<T>(key: string, fallback: T): T {
  if (screenStateCache.has(key)) return screenStateCache.get(key) as T;
  try {
    const raw = window.sessionStorage.getItem(SCREEN_STATE_PREFIX + key);
    if (raw !== null) {
      const parsed = JSON.parse(raw) as T;
      screenStateCache.set(key, parsed);
      return parsed;
    }
  } catch {
    // Session storage may be unavailable (private mode); fall back to memory.
  }
  return fallback;
}

function clearScreenState(): void {
  screenStateCache.clear();
  try {
    const keys = Object.keys(window.sessionStorage);
    for (const key of keys) {
      if (key.startsWith(SCREEN_STATE_PREFIX)) {
        window.sessionStorage.removeItem(key);
      }
    }
  } catch {
    // Ignore storage failures.
  }
}

/**
 * Owns the Growvia navigation history.
 *
 * The `AppSection` architecture is unchanged: this provider keeps the current
 * section in sync with the browser history so Back/Forward, refresh and deep
 * links behave predictably. No routing library is required.
 */
export function NavigationProvider({ children }: { children: ReactNode }) {
  const [entry, setEntry] = useState<NavEntry>(readLocation);
  const [historyIndex, setHistoryIndex] = useState(0);
  const indexRef = useRef(0);

  const setIndex = useCallback((next: number) => {
    indexRef.current = next;
    setHistoryIndex(next);
  }, []);

  // Anchor the first Growvia history entry so Back cannot drop the user out.
  useEffect(() => {
    const initial = readLocation();
    if (isGrowviaState(window.history.state)) {
      setIndex(window.history.state.index);
    } else {
      setIndex(0);
      const state: GrowviaHistoryState = { growvia: true, index: 0 };
      window.history.replaceState(state, '', initial.path);
    }
    setEntry(initial);

    return () => {
      detailPayloads.clear();
      clearScreenState();
    };
  }, [setIndex]);

  // Browser Back / Forward.
  useEffect(() => {
    function handlePopState(event: PopStateEvent) {
      if (isGrowviaState(event.state)) {
        setIndex(event.state.index);
        setEntry(readLocation());
        return;
      }

      // The user went back past Growvia's first entry. Re-anchor instead of
      // letting the app disappear onto the previous website.
      const fallback = createEntry('dashboard');
      setIndex(0);
      const state: GrowviaHistoryState = { growvia: true, index: 0 };
      window.history.pushState(state, '', fallback.path);
      setEntry(fallback);
    }

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [setIndex]);

  const commit = useCallback(
    (next: NavEntry, mode: 'push' | 'replace') => {
      const state: GrowviaHistoryState = { growvia: true, index: indexRef.current };
      if (mode === 'replace' || next.path === currentUrl()) {
        window.history.replaceState(state, '', next.path);
      } else {
        setIndex(indexRef.current + 1);
        const pushed: GrowviaHistoryState = { growvia: true, index: indexRef.current };
        window.history.pushState(pushed, '', next.path);
      }
      setEntry(next);
    },
    [setIndex]
  );

  const navigate = useCallback<NavigationContextValue['navigate']>(
    (section, target = {}) => {
      commit(createEntry(section, target), target.replace ? 'replace' : 'push');
    },
    [commit]
  );

  const goBack = useCallback(() => {
    if (indexRef.current > 0) {
      window.history.back();
      return;
    }
    // Already at the first entry: fall back to the home screen, never leave.
    commit(createEntry('dashboard'), 'replace');
  }, [commit]);

  const goForward = useCallback(() => {
    window.history.forward();
  }, []);

  const value = useMemo<NavigationContextValue>(
    () => ({
      entry,
      section: entry.section,
      tab: entry.tab,
      businessId: entry.section === 'discover' ? entry.detailId : null,
      threadId: entry.section === 'messages' ? entry.detailId : null,
      canGoBack: historyIndex > 0 || entry.section !== 'dashboard',
      navigate,
      goBack,
      goForward,
    }),
    [entry, goBack, goForward, historyIndex, navigate]
  );

  return <NavigationContext.Provider value={value}>{children}</NavigationContext.Provider>;
}

export function useAppNavigation(): NavigationContextValue {
  const context = useContext(NavigationContext);
  if (!context) {
    throw new Error('useAppNavigation must be used inside a NavigationProvider');
  }
  return context;
}

/**
 * Keeps screen-level UI state (search text, filters, lens) alive across
 * navigation, including Back to a previously visited screen.
 */
export function useScreenState<T>(
  key: string,
  initialValue: T
): [T, (next: T | ((previous: T) => T)) => void] {
  const [value, setValue] = useState<T>(() => readScreenState(key, initialValue));

  const setScreenState = useCallback(
    (next: T | ((previous: T) => T)) => {
      setValue((previous) => {
        const resolved =
          typeof next === 'function' ? (next as (previousValue: T) => T)(previous) : next;
        screenStateCache.set(key, resolved);
        try {
          window.sessionStorage.setItem(SCREEN_STATE_PREFIX + key, JSON.stringify(resolved));
        } catch {
          // Ignore quota or availability errors; the in-memory cache still works.
        }
        return resolved;
      });
    },
    [key]
  );

  return [value, setScreenState];
}

export interface DetailRoute<T> {
  isOpen: boolean;
  payload: T | null;
  open: (payload: T) => void;
  close: () => void;
}

/**
 * Backs a transient detail view (product modal, business preview) with a real
 * history entry, so Back closes it and returns to the exact parent screen.
 */
export function useDetailRoute<T>(namespace: string): DetailRoute<T> {
  const { entry, navigate, goBack } = useAppNavigation();
  const prefix = `${namespace}.`;
  const activeKey =
    entry.detailParam && entry.detailParam.startsWith(prefix) ? entry.detailParam : null;
  const isOpen = activeKey !== null;
  const payload = activeKey ? ((detailPayloads.get(activeKey) as T | undefined) ?? null) : null;

  const { detailId, section, tab } = entry;

  const open = useCallback(
    (next: T) => {
      detailSequence += 1;
      const key = `${prefix}${detailSequence}`;
      detailPayloads.set(key, next);
      if (detailPayloads.size > DETAIL_PAYLOAD_LIMIT) {
        const oldest = detailPayloads.keys().next();
        if (!oldest.done) detailPayloads.delete(oldest.value);
      }
      navigate(section, { tab, detailId, detailParam: key });
    },
    [detailId, navigate, prefix, section, tab]
  );

  const close = useCallback(() => {
    if (isOpen) goBack();
  }, [goBack, isOpen]);

  return { isOpen, payload, open, close };
}

export { APP_BASE_PATH };
