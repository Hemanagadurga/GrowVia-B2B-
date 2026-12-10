import { type FormEvent, useState } from 'react';
import heroShowroomImg from '../../assets/images/wholesale_brass_kitchenware_1796727125938.jpg';
import manufacturingHubImg from '../../assets/images/wholesale_led_lighting_1796727125501.jpg';
import retailBoutiqueImg from '../../assets/images/wholesale_cotton_apparel_1796727123980.jpg';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Globe,
  Handshake,
  Layers,
  Lock,
  Mail,
  Menu,
  MessageSquare,
  Package,
  ShieldCheck,
  Sparkles,
  Store,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import type { AuthScreenMode } from '../../types/auth';
import type { GrowviaRole } from '../../types/growvia';
import type { PublicRoute } from '../../types/growviaApp';
import { AuthForm } from '../auth/AuthForm';

const ROLE_SHOWCASE_DATA: ReadonlyArray<{
  role: GrowviaRole;
  label: string;
  headline: string;
  summary: string;
  capabilities: readonly string[];
  outcome: string;
}> = [
  {
    role: 'retailer',
    label: 'Retailer',
    headline: 'Source bulk inventory directly from verified wholesale suppliers',
    summary:
      'Compare wholesale pricing and minimum order quantities, send trade connection requests, and unlock private warehouse & dispatch terms once accepted.',
    capabilities: [
      'Discover wholesale catalogs with category, city, and MOQ filtering',
      'Side-by-side wholesale product comparison across suppliers',
      'Track pending, accepted, and declined supplier connections',
      'Manage multiple retail store locations under one Growvia account',
    ],
    outcome: 'Streamlined wholesale procurement with direct supplier relationships',
  },
  {
    role: 'wholesaler',
    label: 'Wholesaler',
    headline: 'Publish your GrowProfile while keeping wholesale trade terms gated',
    summary:
      'Showcase your public business identity to visitors while protecting bulk pricing, warehouse hubs, and trade WhatsApp contacts for accepted retailers.',
    capabilities: [
      'Separate Owner View and visitor-safe Public GrowProfile preview',
      'Publish wholesale catalogs with transparent pricing and MOQ rules',
      'Review, accept, or decline incoming retailer connection requests',
      'Manage wholesale-only delivery methods, locations, and verification centre',
    ],
    outcome: 'Controlled B2B expansion without exposing private trade channels publicly',
  },
  {
    role: 'seller',
    label: 'Seller',
    headline: 'Snap products, promote daily offers, and sell locally from your phone',
    summary:
      'Upload product photos directly from your phone camera or gallery, post promotions on the Business Growth feed, and optionally share a public catalog link.',
    capabilities: [
      'Add product listings straight from your phone camera or gallery',
      'Launch offers and product promotions in the Business Growth feed',
      'Manage multiple business profiles and optional shareable catalog links',
      'Respond directly to customer inquiries and creator collaboration pitches',
    ],
    outcome: 'Everyday digital selling and promotion without website or ad costs',
  },
  {
    role: 'manufacturer',
    label: 'Manufacturer',
    headline: 'Present production capacity, specifications, and supply MOQs',
    summary:
      'Connect factories and producers with bulk wholesalers and retailers through structured product specs, lead times, and verified facility details.',
    capabilities: [
      'Display production specifications, lead times, and bulk MOQ tiers',
      'Publish multi-unit facility locations and dispatch capabilities',
      'Connect directly with wholesalers and institutional retail buyers',
      'Share manufacturing updates and capability posts on Business Growth',
    ],
    outcome: 'Direct factory-to-trade visibility without fragmented spreadsheets',
  },
  {
    role: 'customer',
    label: 'Customer',
    headline: 'Explore trusted local businesses, products, and daily offers',
    summary:
      'Discover nearby businesses, check opening hours and product catalogs, read business reviews, and message sellers directly from your phone.',
    capabilities: [
      'Browse local business profiles, product categories, and city directories',
      'Check verified business availability, holidays, and delivery coverage',
      'Save favorite businesses as partners and leave verified-format reviews',
      'Contact businesses directly through built-in inquiry conversations',
    ],
    outcome: 'Confident product discovery backed by transparent business schedules',
  },
  {
    role: 'creator',
    label: 'Creator',
    headline: 'Discover brand collaborations and showcase campaign outcomes',
    summary:
      'Maintain a creator media kit, pitch product collaboration briefs from wholesalers and sellers, and manage active partnerships.',
    capabilities: [
      'Curate a creator portfolio, niche focus, deliverables, and rate summary',
      'Browse open collaboration opportunities from Growvia businesses',
      'Send collaboration requests and track acceptance in Connections',
      'Publish promotional reviews and campaign highlights in Business Growth',
    ],
    outcome: 'Structured commercial partnerships with real product businesses',
  },
];

export function PublicSite() {
  const [route, setRoute] = useState<PublicRoute>('landing');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [selectedShowcaseRole, setSelectedShowcaseRole] =
    useState<GrowviaRole>('retailer');

  // Contact page form state
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactInterest, setContactInterest] = useState('Wholesaler / B2B Trade');
  const [contactMessage, setContactMessage] = useState('');
  const [contactError, setContactError] = useState<string | null>(null);
  const [contactSuccess, setContactSuccess] = useState<string | null>(null);

  const activeShowcase =
    ROLE_SHOWCASE_DATA.find((item) => item.role === selectedShowcaseRole) ??
    ROLE_SHOWCASE_DATA[0];

  function navigateTo(next: PublicRoute) {
    setRoute(next);
    setMobileNavOpen(false);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  function handleContactSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setContactError(null);
    setContactSuccess(null);

    if (contactName.trim().length < 2) {
      setContactError('Please enter your full name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail.trim())) {
      setContactError('Please enter a valid work or personal email address.');
      return;
    }
    if (contactMessage.trim().length < 10) {
      setContactError('Please enter at least 10 characters in your message.');
      return;
    }

    setContactSuccess(
      `Inquiry recorded locally for ${contactName.trim()} (${contactInterest}). In this frontend preview stage, contact submissions are demonstrated in local state without sending backend emails.`
    );
    setContactName('');
    setContactEmail('');
    setContactMessage('');
  }

  const isAuthRoute =
    route === 'login' || route === 'signup' || route === 'forgot_password';

  const navItems: ReadonlyArray<{ id: PublicRoute; label: string }> = [
    { id: 'about', label: 'About' },
    { id: 'how_it_works', label: 'How It Works' },
    { id: 'features', label: 'Features' },
    { id: 'contact', label: 'Contact' },
    { id: 'login', label: 'Sign In' },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Top Bar Contract: [Brand] — [5 concise nav links] — [1 primary CTA] */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-6 py-4">
          <button
            type="button"
            onClick={() => navigateTo('landing')}
            className="text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded"
          >
            Growvia
          </button>

          <nav
            aria-label="Primary public navigation"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
          >
            {navItems.map((item) => {
              const active =
                route === item.id ||
                (item.id === 'login' && route === 'forgot_password');
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateTo(item.id)}
                  className={`py-1 transition-colors whitespace-nowrap shrink-0 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded ${
                    active
                      ? 'text-slate-900 font-semibold underline underline-offset-8 decoration-emerald-700 decoration-2'
                      : ''
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() =>
                navigateTo(route === 'signup' ? 'login' : 'signup')
              }
              className="hidden sm:inline-flex min-h-[40px] items-center justify-center rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-800 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
            >
              {route === 'signup' ? 'Sign In' : 'Get Started'}
            </button>

            <button
              type="button"
              onClick={() => setMobileNavOpen((prev) => !prev)}
              aria-label={mobileNavOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={mobileNavOpen}
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 md:hidden hover:bg-slate-50"
            >
              {mobileNavOpen ? (
                <X className="h-5 w-5" />
              ) : (
                <Menu className="h-5 w-5" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileNavOpen && (
          <div className="border-t border-slate-200 bg-white px-6 py-4 md:hidden space-y-2">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateTo(item.id)}
                className={`flex min-h-[44px] w-full items-center rounded-lg px-3 text-left text-sm font-medium ${
                  route === item.id
                    ? 'bg-emerald-50 text-emerald-900 font-semibold'
                    : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                {item.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => navigateTo('signup')}
              className="mt-2 flex min-h-[44px] w-full items-center justify-center rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-800"
            >
              Create Growvia Account
            </button>
          </div>
        )}
      </header>

      <main className="flex-1">
        {isAuthRoute && (
          <AuthForm
            embedded
            initialMode={
              route === 'signup'
                ? 'signup'
                : route === 'forgot_password'
                  ? 'forgot_password'
                  : 'login'
            }
            onModeChange={(nextMode: AuthScreenMode) => setRoute(nextMode)}
            onBackToSite={() => navigateTo('landing')}
          />
        )}

        {route === 'landing' && (
          <div className="space-y-16 pb-16">
            {/* Hero Split */}
            <section className="border-b border-slate-200 bg-white">
              <div className="mx-auto max-w-6xl px-6 py-12 lg:py-16">
                <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12 lg:gap-12">
                  <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
                    <p className="text-xs font-semibold text-emerald-700">
                      Mobile-First Business Growth · Local Wholesale · Direct Trade
                    </p>
                    <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-5xl leading-[1.1] text-balance">
                      Run and grow your small business from your phone
                    </h1>
                    <p className="text-base leading-relaxed text-slate-600 max-w-xl">
                      Growvia helps wholesalers, retailers, sellers, manufacturers,
                      customers, and creators upload products with a smartphone
                      camera, share offers, discover local suppliers, and message
                      partners—without costly websites, ads, or a laptop.
                    </p>
                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <button
                        type="button"
                        onClick={() => navigateTo('signup')}
                        className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
                      >
                        <span>Create free account</span>
                        <ArrowRight className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => navigateTo('how_it_works')}
                        className="inline-flex min-h-[44px] items-center rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
                      >
                        See how Growvia works
                      </button>
                    </div>
                  </div>

                  <div className="lg:col-span-6">
                    <div className="relative h-full min-h-[280px] overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
                      <img
                        src={heroShowroomImg}
                        alt="Modern Growvia wholesale and retail trade showroom"
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    </div>
                  </div>
                </div>

                {/* 4-column Foundation Strip */}
                <div className="mt-12 grid grid-cols-1 gap-6 border-t border-slate-200 pt-8 sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
                      6 Roles
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      Retailer, Wholesaler, Seller, Manufacturer, Customer, and
                      Creator on one unified login.
                    </p>
                  </div>
                  <div>
                    <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
                      1 Identity
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      Switch active roles and manage multiple business profiles
                      without creating separate accounts.
                    </p>
                  </div>
                  <div>
                    <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
                      2-Tier Scope
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      Public GrowProfiles remain discoverable while wholesale-only
                      pricing, MOQ, and hubs unlock on approval.
                    </p>
                  </div>
                  <div>
                    <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
                      Direct Trade
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      Built-in connection requests, Business Growth updates,
                      verified-format reviews, and partner messaging.
                    </p>
                  </div>
                </div>
              </div>
            </section>

            {/* Interactive 6-Role Architecture Explorer */}
            <section className="mx-auto max-w-6xl px-6 space-y-8">
              <div className="max-w-2xl">
                <p className="text-xs font-semibold text-emerald-700">
                  Built For Every Commerce Participant
                </p>
                <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl text-balance">
                  One account adapts its workspace to each role you operate
                </h2>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 space-y-6">
                <div
                  role="tablist"
                  aria-label="Explore Growvia roles"
                  className="flex flex-wrap gap-1.5 rounded-xl bg-slate-100 p-1.5"
                >
                  {ROLE_SHOWCASE_DATA.map((item) => {
                    const active = item.role === selectedShowcaseRole;
                    return (
                      <button
                        key={item.role}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setSelectedShowcaseRole(item.role)}
                        className={`min-h-[38px] flex-1 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 gap-8 border-t border-slate-200 pt-6 lg:grid-cols-12 lg:items-start">
                  <div className="lg:col-span-7 space-y-4">
                    <p className="text-xs font-medium text-emerald-700">
                      Role Workspace · {activeShowcase.label}
                    </p>
                    <h3 className="text-xl font-bold tracking-tight text-slate-900">
                      {activeShowcase.headline}
                    </h3>
                    <p className="text-sm leading-relaxed text-slate-600">
                      {activeShowcase.summary}
                    </p>
                    <p className="text-xs font-medium text-slate-800 pt-1">
                      Outcome: {activeShowcase.outcome}
                    </p>
                  </div>

                  <div className="lg:col-span-5 space-y-3 border-t border-slate-200 pt-4 lg:border-t-0 lg:border-l lg:pl-8 lg:pt-0">
                    <p className="text-xs font-semibold text-slate-900">
                      Included in {activeShowcase.label} workspace
                    </p>
                    <ul className="space-y-2.5 text-xs leading-relaxed text-slate-700">
                      {activeShowcase.capabilities.map((cap) => (
                        <li key={cap} className="flex items-start gap-2">
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-700" />
                          <span>{cap}</span>
                        </li>
                      ))}
                    </ul>
                    <div className="pt-2">
                      <button
                        type="button"
                        onClick={() => navigateTo('signup')}
                        className="inline-flex min-h-[38px] items-center gap-1.5 text-xs font-semibold text-emerald-800 hover:underline"
                      >
                        <span>Start as {activeShowcase.label}</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Two-Column Visual Proof & Platform Highlights */}
            <section className="mx-auto max-w-6xl px-6 grid grid-cols-1 gap-8 lg:grid-cols-2">
              <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white flex flex-col">
                <div className="aspect-[4/3] w-full overflow-hidden bg-slate-100">
                  <img
                    src={manufacturingHubImg}
                    alt="Growvia manufacturing quality inspection and bulk supply setup"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="p-6 sm:p-8 space-y-3 flex-1 flex flex-col">
                  <p className="text-xs font-medium text-slate-500">
                    Supply Chain · Manufacturer &amp; Wholesaler
                  </p>
                  <h3 className="text-xl font-bold tracking-tight text-slate-900">
                    Structured wholesale terms, verification, and dispatch clarity
                  </h3>
                  <p className="text-sm leading-relaxed text-slate-600">
                    Publish factory specs, regional warehouses, weekly operating
                    schedules, and delivery methods while keeping private trade
                    pricing restricted to approved retail partners.
                  </p>
                  <div className="pt-2 mt-auto">
                    <button
                      type="button"
                      onClick={() => navigateTo('features')}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800 hover:underline"
                    >
                      <span>Explore business workspace modules</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </article>

              <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white flex flex-col">
                <div className="aspect-[4/3] w-full overflow-hidden bg-slate-100">
                  <img
                    src={retailBoutiqueImg}
                    alt="Independent retail storefront and digital catalog display"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="p-6 sm:p-8 space-y-3 flex-1 flex flex-col">
                  <p className="text-xs font-medium text-slate-500">
                    Growth &amp; Promotion · Seller, Customer &amp; Creator
                  </p>
                  <h3 className="text-xl font-bold tracking-tight text-slate-900">
                    Business Growth feed built around Partners and Reviews
                  </h3>
                  <p className="text-sm leading-relaxed text-slate-600">
                    Post product updates, offers, and creator collaboration
                    briefs from your phone, plus an optional shareable catalog
                    link for WhatsApp or social bio.
                  </p>
                  <div className="pt-2 mt-auto">
                    <button
                      type="button"
                      onClick={() => navigateTo('about')}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800 hover:underline"
                    >
                      <span>Read why Growvia works differently</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            </section>
          </div>
        )}

        {route === 'about' && (
          <div className="mx-auto max-w-5xl px-6 py-12 lg:py-16 space-y-12">
            <div className="space-y-4 max-w-3xl">
              <p className="text-xs font-semibold text-emerald-700">
                About Growvia
              </p>
              <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl text-balance">
                Built for real commerce where one operator wears multiple hats
              </h1>
              <p className="text-base leading-relaxed text-slate-600">
                Real businesses rarely fit into a single rigid label. A regional
                distributor buys from manufacturers as a retailer, supplies shops
                as a wholesaler, and promotes directly to buyers as a seller—all
                from one mobile-first workspace.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-8 border-t border-slate-200 pt-10 md:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3">
                <Users className="h-5 w-5 text-emerald-700" />
                <h2 className="text-lg font-semibold text-slate-900">
                  01. Role access vs. business verification
                </h2>
                <p className="text-sm leading-relaxed text-slate-600">
                  Selecting roles during onboarding configures which workspaces and
                  tools you use. Trust tiers—Basic Business Verified, Wholesale
                  Verified, and Trusted Wholesale Partner—are granted only after
                  dedicated Verification Centre review.
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3">
                <Lock className="h-5 w-5 text-emerald-700" />
                <h2 className="text-lg font-semibold text-slate-900">
                  02. Public GrowProfile vs. Wholesale Privacy
                </h2>
                <p className="text-sm leading-relaxed text-slate-600">
                  Every business profile maintains a single source of truth while
                  filtering visibility per audience. Wholesale-only warehouses,
                  trade WhatsApp lines, and bulk terms stay locked until a
                  wholesaler accepts a retailer connection.
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3">
                <Building2 className="h-5 w-5 text-emerald-700" />
                <h2 className="text-lg font-semibold text-slate-900">
                  03. Multiple businesses under one account
                </h2>
                <p className="text-sm leading-relaxed text-slate-600">
                  Operators can manage separate storefronts, regional depots, or
                  brand lines under the same login—each with independent locations,
                  opening hours, catalogs, and connection inboxes.
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3">
                <Handshake className="h-5 w-5 text-emerald-700" />
                <h2 className="text-lg font-semibold text-slate-900">
                  04. Partners &amp; Reviews over vanity metrics
                </h2>
                <p className="text-sm leading-relaxed text-slate-600">
                  Growvia replaces consumer social terminology with commercial
                  accountability: businesses build lasting Partner lists and
                  collect structured Reviews tied to real trade activity.
                </p>
              </div>
            </div>
          </div>
        )}

        {route === 'how_it_works' && (
          <div className="mx-auto max-w-5xl px-6 py-12 lg:py-16 space-y-10">
            <div className="space-y-3 max-w-2xl">
              <p className="text-xs font-semibold text-emerald-700">
                How Growvia Works
              </p>
              <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl text-balance">
                From account onboarding to verified B2B partnerships
              </h1>
              <p className="text-base leading-relaxed text-slate-600">
                Start with the activities that fit your operation today, then
                expand into new roles or additional business profiles anytime.
              </p>
            </div>

            <div className="space-y-4">
              {[
                {
                  step: '01. Choose your roles & onboarding setup',
                  detail:
                    'Register once, select any combination of Retailer, Wholesaler, Seller, Manufacturer, Customer, or Creator, and set your starting workspace.',
                },
                {
                  step: '02. Configure your Business Profile & GrowProfile',
                  detail:
                    'Add business details, locations (public, wholesale-only, or owner-private), opening schedules, vacation windows, delivery methods, and verification evidence.',
                },
                {
                  step: '03. Publish products & discover partners',
                  detail:
                    'Wholesalers, sellers, and manufacturers publish catalogs to Discover. Retailers compare products side-by-side and send tailored trade connection requests.',
                },
                {
                  step: '04. Accept connections, unlock terms & grow',
                  detail:
                    'Wholesalers review incoming inquiries per business profile. Accepted connections unlock wholesale buyer terms, direct messaging threads, and Partner status.',
                },
              ].map((item) => (
                <div
                  key={item.step}
                  className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-7 space-y-2"
                >
                  <h2 className="text-base font-bold text-slate-900">
                    {item.step}
                  </h2>
                  <p className="text-sm leading-relaxed text-slate-600">
                    {item.detail}
                  </p>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => navigateTo('signup')}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800"
              >
                <span>Start your Growvia setup</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => navigateTo('login')}
                className="inline-flex min-h-[44px] items-center rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-50"
              >
                Sign in to existing account
              </button>
            </div>
          </div>
        )}

        {route === 'features' && (
          <div className="mx-auto max-w-6xl px-6 py-12 lg:py-16 space-y-10">
            <div className="space-y-3 max-w-2xl">
              <p className="text-xs font-semibold text-emerald-700">
                Platform Capabilities
              </p>
              <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl text-balance">
                Every tool needed to manage products, local trade, and growth on mobile
              </h1>
            </div>

            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {[
                {
                  icon: Layers,
                  title: 'Multi-Role Switcher',
                  desc: 'Switch cleanly between assigned Retailer, Wholesaler, Seller, Manufacturer, Customer, and Creator workspaces.',
                },
                {
                  icon: Store,
                  title: 'Public GrowProfile & Privacy Scope',
                  desc: 'Live preview of what visitors see vs. what remains locked for accepted wholesale buyers or owners only.',
                },
                {
                  icon: Package,
                  title: 'Catalog, Wholesale Price & MOQ',
                  desc: 'Manage wholesale & retail SKUs, minimum order quantities, unit labels, and side-by-side retailer comparisons.',
                },
                {
                  icon: ShieldCheck,
                  title: 'Verification Centre',
                  desc: 'Submit GSTIN or alternative registration evidence toward Basic, Wholesale, or Trusted Partner tiers.',
                },
                {
                  icon: TrendingUp,
                  title: 'Business Growth Feed & Collaborations',
                  desc: 'Publish offers, promotions, and creator briefs; manage Partner networks and structured business Reviews.',
                },
                {
                  icon: MessageSquare,
                  title: 'Inquiries, Messaging & Notifications',
                  desc: 'Context-aware trade conversations and configurable notifications across connections, reviews, and collaborations.',
                },
              ].map((feat) => {
                const Icon = feat.icon;
                return (
                  <div
                    key={feat.title}
                    className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3"
                  >
                    <Icon className="h-5 w-5 text-emerald-700" />
                    <h2 className="text-base font-semibold text-slate-900">
                      {feat.title}
                    </h2>
                    <p className="text-sm leading-relaxed text-slate-600">
                      {feat.desc}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {route === 'contact' && (
          <div className="mx-auto max-w-5xl px-6 py-12 lg:py-16">
            <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
              <div className="lg:col-span-5 space-y-5">
                <p className="text-xs font-semibold text-emerald-700">
                  Contact Growvia
                </p>
                <h1 className="text-3xl font-bold tracking-tight text-slate-900">
                  Questions about onboarding, wholesale verification, or partnerships?
                </h1>
                <p className="text-sm leading-relaxed text-slate-600">
                  Reach out with your business role and inquiry details. In this
                  frontend build, submitted inquiries confirm locally in the
                  browser.
                </p>
                <div className="border-t border-slate-200 pt-5 space-y-3 text-sm text-slate-700">
                  <div className="flex items-center gap-2.5">
                    <Mail className="h-4 w-4 text-emerald-700" />
                    <span>support@growvia.example</span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <Globe className="h-4 w-4 text-emerald-700" />
                    <span>Pan-India B2B &amp; Retail Network</span>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-7">
                <form
                  onSubmit={handleContactSubmit}
                  noValidate
                  className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 space-y-4"
                >
                  <h2 className="text-lg font-semibold text-slate-900">
                    Send an inquiry
                  </h2>

                  {contactError && (
                    <div
                      role="alert"
                      className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-900"
                    >
                      {contactError}
                    </div>
                  )}

                  {contactSuccess && (
                    <div
                      role="status"
                      className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-950"
                    >
                      {contactSuccess}
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="contact-name"
                        className="block text-xs font-medium text-slate-700 mb-1.5"
                      >
                        Your name
                      </label>
                      <input
                        id="contact-name"
                        type="text"
                        value={contactName}
                        onChange={(e) => setContactName(e.target.value)}
                        placeholder="e.g., Arjun Mehta"
                        className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="contact-email"
                        className="block text-xs font-medium text-slate-700 mb-1.5"
                      >
                        Email address
                      </label>
                      <input
                        id="contact-email"
                        type="email"
                        value={contactEmail}
                        onChange={(e) => setContactEmail(e.target.value)}
                        placeholder="you@company.com"
                        className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="contact-interest"
                      className="block text-xs font-medium text-slate-700 mb-1.5"
                    >
                      Primary role or topic
                    </label>
                    <select
                      id="contact-interest"
                      value={contactInterest}
                      onChange={(e) => setContactInterest(e.target.value)}
                      className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                    >
                      <option>Wholesaler / B2B Trade</option>
                      <option>Retailer Procurement</option>
                      <option>Seller Promotion &amp; Catalog</option>
                      <option>Manufacturer Partnership</option>
                      <option>Creator Collaborations</option>
                      <option>General Support</option>
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="contact-message"
                      className="block text-xs font-medium text-slate-700 mb-1.5"
                    >
                      Message
                    </label>
                    <textarea
                      id="contact-message"
                      rows={4}
                      value={contactMessage}
                      onChange={(e) => setContactMessage(e.target.value)}
                      placeholder="Tell us about your business or question..."
                      className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                    />
                  </div>

                  <button
                    type="submit"
                    className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-emerald-700 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
                  >
                    <Sparkles className="h-4 w-4" />
                    <span>Submit inquiry</span>
                  </button>
                </form>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-6 py-8 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-xs text-slate-600">
            <span className="font-semibold text-slate-900">Growvia</span> ·
            Mobile-first smart business growth, local wholesale, and direct
            trade platform.
          </div>

          <div className="flex flex-wrap items-center gap-5 text-xs font-medium text-slate-600">
            <button
              type="button"
              onClick={() => navigateTo('about')}
              className="hover:text-slate-900"
            >
              About
            </button>
            <button
              type="button"
              onClick={() => navigateTo('how_it_works')}
              className="hover:text-slate-900"
            >
              How It Works
            </button>
            <button
              type="button"
              onClick={() => navigateTo('features')}
              className="hover:text-slate-900"
            >
              Features
            </button>
            <button
              type="button"
              onClick={() => navigateTo('contact')}
              className="hover:text-slate-900"
            >
              Contact
            </button>
            <button
              type="button"
              onClick={() => navigateTo('login')}
              className="hover:text-slate-900"
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => navigateTo('forgot_password')}
              className="hover:text-slate-900"
            >
              Forgot Password
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
