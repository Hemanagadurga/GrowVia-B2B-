import { useEffect, useState } from 'react';
import {
  CalendarClock,
  Globe,
  Lock,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import type { PublicGrowProfile } from '../../../types/businessProfile';
import { GROWVIA_ROLE_LABELS } from '../../onboarding/activityDefinitions';
import {
  AVAILABILITY_STATUS_LABELS,
  BUSINESS_LOCATION_TYPE_LABELS,
  DAY_OF_WEEK_LABELS,
  DAY_OF_WEEK_ORDER,
  DELIVERY_METHOD_TYPE_LABELS,
  VERIFICATION_TRUST_LABELS,
} from '../businessProfileModulesService';

interface PublicGrowProfileViewProps {
  profile: PublicGrowProfile;
}

function getBusinessInitials(name: string): string {
  const words = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return 'GV';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0] ?? ''}${words[1][0] ?? ''}`.toUpperCase();
}

export function PublicGrowProfileView({ profile }: PublicGrowProfileViewProps) {
  const [coverFailed, setCoverFailed] = useState(false);
  const [logoFailed, setLogoFailed] = useState(false);

  useEffect(() => {
    setCoverFailed(false);
  }, [profile.cover_image]);

  useEffect(() => {
    setLogoFailed(false);
  }, [profile.logo]);

  const roleLabel = GROWVIA_ROLE_LABELS[profile.role] ?? 'Wholesaler';
  const showCoverImage = Boolean(profile.cover_image) && !coverFailed;
  const showLogoImage = Boolean(profile.logo) && !logoFailed;

  const hasPublicContact =
    profile.contact_public &&
    Boolean(
      profile.public_contact.phone ||
        profile.public_contact.email ||
        profile.public_contact.website_url
    );

  const operating = profile.operating_summary;
  const hoursByDay = new Map(
    operating.daily_hours.map((entry) => [entry.day, entry] as const)
  );

  if (!profile.is_public_published) {
    return null;
  }

  return (
    <article
      aria-label={`${profile.business_name} Public GrowProfile`}
      className="overflow-hidden rounded-2xl border border-slate-200 bg-white"
    >
      {/* Cover Header */}
      <div className="relative h-40 w-full bg-gradient-to-br from-emerald-900 via-emerald-800 to-slate-900 sm:h-48">
        {showCoverImage && profile.cover_image && (
          <img
            src={profile.cover_image}
            alt={`${profile.business_name} cover`}
            referrerPolicy="no-referrer"
            onError={() => setCoverFailed(true)}
            className="h-full w-full object-cover"
          />
        )}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-slate-950/55 via-slate-950/15 to-transparent"
        />
      </div>

      {/* Business Identity Bar */}
      <div className="px-5 pb-6 sm:px-6">
        <div className="-mt-10 relative flex flex-col gap-4 sm:-mt-12 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex items-end gap-4">
            <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-4 border-white bg-emerald-50 text-lg font-bold tracking-tight text-emerald-900 shadow-sm sm:h-24 sm:w-24">
              {showLogoImage && profile.logo ? (
                <img
                  src={profile.logo}
                  alt={`${profile.business_name} logo`}
                  referrerPolicy="no-referrer"
                  onError={() => setLogoFailed(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span aria-hidden="true">
                  {getBusinessInitials(profile.business_name)}
                </span>
              )}
            </div>

            <div className="min-w-0 pt-2">
              <p className="text-xs font-medium text-slate-600">
                Public GrowProfile · Published · {roleLabel}
                {profile.category ? ` · ${profile.category}` : ''}
                {profile.primary_location_summary
                  ? ` · ${profile.primary_location_summary}`
                  : ''}
              </p>
              <h3 className="mt-1 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
                {profile.business_name}
              </h3>
            </div>
          </div>

          {profile.verified_trust_level && (
            <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-950 shrink-0">
              <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-700" />
              <div>
                <p className="font-semibold">
                  {VERIFICATION_TRUST_LABELS[profile.verified_trust_level]}
                </p>
                <p className="text-[11px] text-emerald-800">
                  Growvia platform trust level
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Availability & Notices */}
        <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <CalendarClock className="h-4 w-4 shrink-0 text-emerald-700" />
              <span>
                Availability: {AVAILABILITY_STATUS_LABELS[operating.availability_status]}
              </span>
            </div>
            <span className="text-xs text-slate-500">
              Same Growvia business identity
            </span>
          </div>

          {operating.temporary_closure_active && (
            <p className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
              <span className="font-semibold">Temporary closure notice:</span>{' '}
              {operating.temporary_closure_reason ?? 'Temporarily closed.'}
              {operating.temporary_closure_until ? (
                <span className="tabular-nums">
                  {' '}
                  · Expected reopen: {operating.temporary_closure_until}
                </span>
              ) : null}
            </p>
          )}

          {operating.vacation_mode_enabled && (
            <p className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
              <span className="font-semibold">Scheduled vacation:</span>{' '}
              <span className="tabular-nums">
                {operating.vacation_start_date ?? '—'} to{' '}
                {operating.vacation_end_date ?? '—'}
              </span>
              {operating.vacation_message ? ` · ${operating.vacation_message}` : ''}
            </p>
          )}
        </div>

        {/* Business Introduction */}
        <section aria-labelledby="public-intro-heading" className="mt-6">
          <h4
            id="public-intro-heading"
            className="text-xs font-semibold uppercase tracking-wider text-slate-500"
          >
            About this business
          </h4>
          <p className="mt-2 text-sm leading-relaxed text-slate-700 whitespace-pre-line">
            {profile.introduction ??
              'This wholesaler has not added a public introduction yet.'}
          </p>
        </section>

        {/* Public Contact + Delivery + Locations Grid */}
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Public Contact */}
          <section
            aria-labelledby="public-contact-heading"
            className="rounded-xl border border-slate-200 p-4 space-y-3"
          >
            <h4
              id="public-contact-heading"
              className="text-sm font-semibold text-slate-900"
            >
              Public Contact
            </h4>

            {!profile.contact_public ? (
              <p className="flex items-start gap-2 text-xs text-slate-600">
                <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500" />
                <span>
                  Public contact channels are kept private by this business.
                </span>
              </p>
            ) : !hasPublicContact ? (
              <p className="text-xs text-slate-600">
                No public phone, email, or website listed.
              </p>
            ) : (
              <dl className="space-y-2.5 text-sm">
                {profile.public_contact.phone && (
                  <div className="flex items-center gap-2.5 text-slate-800">
                    <Phone className="h-4 w-4 shrink-0 text-slate-500" />
                    <dt className="sr-only">Phone</dt>
                    <dd className="tabular-nums">{profile.public_contact.phone}</dd>
                  </div>
                )}
                {profile.public_contact.email && (
                  <div className="flex items-center gap-2.5 text-slate-800">
                    <Mail className="h-4 w-4 shrink-0 text-slate-500" />
                    <dt className="sr-only">Email</dt>
                    <dd className="break-all">{profile.public_contact.email}</dd>
                  </div>
                )}
                {profile.public_contact.website_url && (
                  <div className="flex items-center gap-2.5 text-slate-800">
                    <Globe className="h-4 w-4 shrink-0 text-slate-500" />
                    <dt className="sr-only">Website</dt>
                    <dd className="truncate">
                      <a
                        href={profile.public_contact.website_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-medium text-emerald-800 underline underline-offset-2 hover:text-emerald-900"
                      >
                        {profile.public_contact.website_url}
                      </a>
                    </dd>
                  </div>
                )}
              </dl>
            )}
          </section>

          {/* Public Delivery Information */}
          <section
            aria-labelledby="public-delivery-heading"
            className="rounded-xl border border-slate-200 p-4 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <h4
                id="public-delivery-heading"
                className="text-sm font-semibold text-slate-900"
              >
                Delivery Information
              </h4>
              <Truck className="h-4 w-4 text-slate-400" />
            </div>

            {profile.public_delivery_methods.length === 0 ? (
              <p className="text-xs text-slate-600">
                No public delivery options listed.
              </p>
            ) : (
              <ul className="divide-y divide-slate-200">
                {profile.public_delivery_methods.map((method) => (
                  <li key={method.id} className="py-2.5 first:pt-0 last:pb-0">
                    <p className="text-xs font-semibold text-slate-900">
                      {method.title} ·{' '}
                      <span className="font-normal text-slate-600">
                        {DELIVERY_METHOD_TYPE_LABELS[method.method_type]}
                      </span>
                    </p>
                    {(method.coverage_area || method.estimated_timeline) && (
                      <p className="mt-0.5 text-xs text-slate-600">
                        {[method.coverage_area, method.estimated_timeline]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    )}
                    {method.description && (
                      <p className="mt-1 text-xs text-slate-600">
                        {method.description}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {/* Public Locations */}
        <section
          aria-labelledby="public-locations-heading"
          className="mt-6 rounded-xl border border-slate-200 p-4 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <h4
              id="public-locations-heading"
              className="text-sm font-semibold text-slate-900"
            >
              Public Locations
            </h4>
            <MapPin className="h-4 w-4 text-slate-400" />
          </div>

          {profile.public_locations.length === 0 ? (
            <p className="text-xs text-slate-600">
              No public locations published on this GrowProfile.
            </p>
          ) : (
            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {profile.public_locations.map((loc) => (
                <li
                  key={loc.id}
                  className="rounded-lg border border-slate-200 bg-slate-50/50 p-3.5"
                >
                  <p className="text-xs font-semibold text-slate-900">
                    {loc.label}
                    {loc.is_primary ? ' · Primary' : ''}
                  </p>
                  <p className="mt-0.5 text-[11px] font-medium text-slate-500">
                    {BUSINESS_LOCATION_TYPE_LABELS[loc.location_type]}
                  </p>
                  <p className="mt-1.5 text-xs text-slate-700">
                    {[
                      loc.address_line1,
                      loc.address_line2,
                      loc.city,
                      loc.state,
                      loc.postal_code,
                      loc.country,
                    ]
                      .filter(Boolean)
                      .join(', ')}
                  </p>
                  {loc.phone && (
                    <p className="mt-1 text-xs text-slate-600 tabular-nums">
                      Phone: {loc.phone}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Operating Hours & Special Holidays */}
        <section
          aria-labelledby="public-hours-heading"
          className="mt-6 rounded-xl border border-slate-200 p-4 space-y-4"
        >
          <h4
            id="public-hours-heading"
            className="text-sm font-semibold text-slate-900"
          >
            Operating Hours &amp; Holidays
          </h4>

          <dl className="grid grid-cols-1 gap-x-6 gap-y-2 sm:grid-cols-2">
            {DAY_OF_WEEK_ORDER.map((day) => {
              const entry = hoursByDay.get(day);
              const isHoliday = operating.weekly_holidays.includes(day);
              const isOpen = entry ? entry.is_open && !isHoliday : !isHoliday;
              return (
                <div
                  key={day}
                  className="flex items-center justify-between border-b border-slate-100 py-1.5 text-xs"
                >
                  <dt className="font-medium text-slate-800">
                    {DAY_OF_WEEK_LABELS[day]}
                  </dt>
                  <dd className="text-slate-600 tabular-nums">
                    {isOpen && entry
                      ? `${entry.open_time} – ${entry.close_time}`
                      : isHoliday
                        ? 'Closed · Weekly holiday'
                        : 'Closed'}
                  </dd>
                </div>
              );
            })}
          </dl>

          {operating.special_holidays.length > 0 && (
            <div className="border-t border-slate-200 pt-3">
              <p className="text-xs font-semibold text-slate-800">
                Special holiday dates
              </p>
              <ul className="mt-2 space-y-1.5">
                {operating.special_holidays.map((holiday) => (
                  <li
                    key={holiday.id}
                    className="text-xs text-slate-600 tabular-nums"
                  >
                    <span className="font-medium text-slate-800">
                      {holiday.date} · {holiday.label}
                    </span>{' '}
                    — {holiday.is_closed ? 'Closed' : 'Modified hours'}
                    {holiday.note ? ` · ${holiday.note}` : ''}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        {/* Privacy Notice */}
        <footer className="mt-6 border-t border-slate-200 pt-4 text-xs text-slate-500">
          Public GrowProfile projection · Wholesale pricing, minimum order
          quantities, bulk discounts, restricted inventory, wholesale-only
          locations or delivery options, and verification documents are never
          exposed to general public visitors.
        </footer>
      </div>
    </article>
  );
}
