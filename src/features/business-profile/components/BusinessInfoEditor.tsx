import { type FormEvent, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import type { BusinessContactPreferences } from '../../../types/businessProfile';
import type { BusinessProfile } from '../../../types/growvia';
import type {
  CreateBusinessFieldsInput,
} from '../../businesses/BusinessContext';
import type { BusinessMutationResult } from '../../businesses/businessService';
import {
  PUBLIC_LOCATION_SUMMARY_MAX_LENGTH,
  sanitizeHttpUrl,
} from '../businessProfileModulesService';

interface BusinessInfoEditorProps {
  business: BusinessProfile;
  contactPreferences: BusinessContactPreferences;
  updatingCore: boolean;
  onSaveCoreBusiness: (params: {
    businessId: string;
    fields: CreateBusinessFieldsInput;
  }) => Promise<BusinessMutationResult>;
  onSaveContactPreferences: (
    input: Omit<BusinessContactPreferences, 'business_profile_id' | 'owner_id' | 'updated_at'>
  ) => Promise<{ ok: boolean; errorMessage: string | null }>;
}

export function BusinessInfoEditor({
  business,
  contactPreferences,
  updatingCore,
  onSaveCoreBusiness,
  onSaveContactPreferences,
}: BusinessInfoEditorProps) {
  const [businessName, setBusinessName] = useState(business.business_name);
  const [category, setCategory] = useState(business.category ?? '');
  const [location, setLocation] = useState(business.location ?? '');
  const [introduction, setIntroduction] = useState(business.introduction ?? '');
  const [logo, setLogo] = useState(business.logo ?? '');
  const [coverImage, setCoverImage] = useState(business.cover_image ?? '');
  const [contactPublic, setContactPublic] = useState(business.contact_public);
  const [storeFrontEnabled, setStoreFrontEnabled] = useState(
    business.store_front_enabled
  );

  const [businessPhone, setBusinessPhone] = useState(
    contactPreferences.business_phone ?? ''
  );
  const [businessEmail, setBusinessEmail] = useState(
    contactPreferences.business_email ?? ''
  );
  const [websiteUrl, setWebsiteUrl] = useState(
    contactPreferences.website_url ?? ''
  );
  const [whatsappNumber, setWhatsappNumber] = useState(
    contactPreferences.whatsapp_number ?? ''
  );
  const [showPhonePublicly, setShowPhonePublicly] = useState(
    contactPreferences.show_phone_publicly
  );
  const [showEmailPublicly, setShowEmailPublicly] = useState(
    contactPreferences.show_email_publicly
  );
  const [showWebsitePublicly, setShowWebsitePublicly] = useState(
    contactPreferences.show_website_publicly
  );
  const [wholesaleInquiryNote, setWholesaleInquiryNote] = useState(
    contactPreferences.wholesale_inquiry_note ?? ''
  );
  const [publicLocationSummary, setPublicLocationSummary] = useState(
    contactPreferences.public_location_summary ?? ''
  );
  const [isPublicPublished, setIsPublicPublished] = useState(
    contactPreferences.is_public_published
  );

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    setBusinessName(business.business_name);
    setCategory(business.category ?? '');
    setLocation(business.location ?? '');
    setIntroduction(business.introduction ?? '');
    setLogo(business.logo ?? '');
    setCoverImage(business.cover_image ?? '');
    setContactPublic(business.contact_public);
    setStoreFrontEnabled(business.store_front_enabled);
    setErrorMsg(null);
    setSuccessMsg(null);
  }, [business]);

  useEffect(() => {
    setBusinessPhone(contactPreferences.business_phone ?? '');
    setBusinessEmail(contactPreferences.business_email ?? '');
    setWebsiteUrl(contactPreferences.website_url ?? '');
    setWhatsappNumber(contactPreferences.whatsapp_number ?? '');
    setShowPhonePublicly(contactPreferences.show_phone_publicly);
    setShowEmailPublicly(contactPreferences.show_email_publicly);
    setShowWebsitePublicly(contactPreferences.show_website_publicly);
    setWholesaleInquiryNote(contactPreferences.wholesale_inquiry_note ?? '');
    setPublicLocationSummary(contactPreferences.public_location_summary ?? '');
    setIsPublicPublished(contactPreferences.is_public_published);
  }, [contactPreferences]);

  const busy = saving || updatingCore;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const trimmedName = businessName.trim();
    if (trimmedName.length < 2) {
      setErrorMsg('Business name must be at least 2 characters.');
      return;
    }

    if (logo.trim() && !sanitizeHttpUrl(logo.trim())) {
      setErrorMsg('Logo URL must start with http:// or https://.');
      return;
    }

    if (coverImage.trim() && !sanitizeHttpUrl(coverImage.trim())) {
      setErrorMsg('Cover image URL must start with http:// or https://.');
      return;
    }

    if (websiteUrl.trim() && !sanitizeHttpUrl(websiteUrl.trim())) {
      setErrorMsg('Website URL must start with http:// or https://.');
      return;
    }

    const trimmedPublicLocationSummary = publicLocationSummary.trim();
    if (trimmedPublicLocationSummary.length > PUBLIC_LOCATION_SUMMARY_MAX_LENGTH) {
      setErrorMsg(
        `Public city / region summary must be ${PUBLIC_LOCATION_SUMMARY_MAX_LENGTH} characters or fewer.`
      );
      return;
    }

    setSaving(true);

    const coreRes = await onSaveCoreBusiness({
      businessId: business.id,
      fields: {
        business_name: trimmedName,
        category: category.trim() || null,
        location: location.trim() || null,
        introduction: introduction.trim() || null,
        logo: logo.trim() || null,
        cover_image: coverImage.trim() || null,
        contact_public: contactPublic,
        store_front_enabled: storeFrontEnabled,
      },
    });

    if (!coreRes.ok) {
      setSaving(false);
      setErrorMsg(coreRes.errorMessage ?? 'Could not update core business details.');
      return;
    }

    const contactRes = await onSaveContactPreferences({
      business_phone: businessPhone.trim() || null,
      business_email: businessEmail.trim() || null,
      website_url: websiteUrl.trim() || null,
      whatsapp_number: whatsappNumber.trim() || null,
      show_phone_publicly: showPhonePublicly,
      show_email_publicly: showEmailPublicly,
      show_website_publicly: showWebsitePublicly,
      wholesale_inquiry_note: wholesaleInquiryNote.trim() || null,
      public_location_summary: trimmedPublicLocationSummary || null,
      is_public_published: isPublicPublished,
      published_at: isPublicPublished
        ? contactPreferences.published_at ?? new Date().toISOString()
        : null,
    });

    setSaving(false);

    if (!contactRes.ok) {
      setErrorMsg(
        contactRes.errorMessage ??
          'Core business profile saved, but contact preferences could not be saved.'
      );
      return;
    }

    setSuccessMsg('Business information and contact preferences saved.');
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6">
      <div>
        <h3 className="text-base font-semibold text-slate-900">
          Business Information &amp; Contact Preferences
        </h3>
        <p className="mt-1 text-xs text-slate-600">
          Manage your business identity and decide which contact channels appear on
          your Public GrowProfile. Wholesale inquiry notes stay restricted from
          ordinary public visitors.
        </p>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-900"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" />
            <p>{errorMsg}</p>
          </div>
        </div>
      )}

      {!errorMsg && successMsg && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-950"
        >
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
            <p>{successMsg}</p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label
            htmlFor="phase1c-biz-name"
            className="mb-1.5 block text-xs font-medium text-slate-700"
          >
            Business name <span className="text-rose-700">*</span>
          </label>
          <input
            id="phase1c-biz-name"
            type="text"
            required
            value={businessName}
            onChange={(e) => setBusinessName(e.target.value)}
            disabled={busy}
            className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 disabled:bg-slate-100"
          />
        </div>

        <div>
          <label
            htmlFor="phase1c-biz-category"
            className="mb-1.5 block text-xs font-medium text-slate-700"
          >
            Primary category
          </label>
          <input
            id="phase1c-biz-category"
            type="text"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            disabled={busy}
            placeholder="e.g., FMCG & Packaged Foods"
            className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 disabled:bg-slate-100"
          />
        </div>

        <div>
          <label
            htmlFor="phase1c-biz-location"
            className="mb-1.5 block text-xs font-medium text-slate-700"
          >
            Internal profile location (owner-only)
          </label>
          <input
            id="phase1c-biz-location"
            type="text"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            disabled={busy}
            placeholder="e.g., Bengaluru, Karnataka"
            className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 disabled:bg-slate-100"
          />
          <p className="mt-1 text-[11px] text-slate-500">
            Never exposed automatically to public visitors.
          </p>
        </div>

        <div className="sm:col-span-2">
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <label
              htmlFor="phase1c-public-location-summary"
              className="block text-xs font-medium text-slate-700"
            >
              Public city / region summary (optional — shown on Public GrowProfile)
            </label>
            <span className="text-[11px] text-slate-500 tabular-nums">
              {publicLocationSummary.trim().length}/{PUBLIC_LOCATION_SUMMARY_MAX_LENGTH}
            </span>
          </div>
          <input
            id="phase1c-public-location-summary"
            type="text"
            maxLength={PUBLIC_LOCATION_SUMMARY_MAX_LENGTH}
            value={publicLocationSummary}
            onChange={(e) => setPublicLocationSummary(e.target.value)}
            disabled={busy}
            placeholder="e.g., Bengaluru, Karnataka (city/region only — never enter a private warehouse or home address)"
            className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 disabled:bg-slate-100"
          />
          <p className="mt-1 text-[11px] text-slate-500">
            Maximum {PUBLIC_LOCATION_SUMMARY_MAX_LENGTH} characters. Enter city or
            region only; never enter a street or warehouse address.
          </p>
        </div>

        <div className="sm:col-span-2">
          <label
            htmlFor="phase1c-biz-intro"
            className="mb-1.5 block text-xs font-medium text-slate-700"
          >
            Business introduction
          </label>
          <textarea
            id="phase1c-biz-intro"
            rows={3}
            value={introduction}
            onChange={(e) => setIntroduction(e.target.value)}
            disabled={busy}
            placeholder="Describe your wholesale focus, supply capacity, and regions served (keep bulk pricing and MOQ out of public introduction)."
            className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 disabled:bg-slate-100"
          />
        </div>

        <div>
          <label
            htmlFor="phase1c-biz-logo"
            className="mb-1.5 block text-xs font-medium text-slate-700"
          >
            Logo URL
          </label>
          <input
            id="phase1c-biz-logo"
            type="url"
            value={logo}
            onChange={(e) => setLogo(e.target.value)}
            disabled={busy}
            placeholder="https://..."
            className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 disabled:bg-slate-100"
          />
        </div>

        <div>
          <label
            htmlFor="phase1c-biz-cover"
            className="mb-1.5 block text-xs font-medium text-slate-700"
          >
            Cover image URL
          </label>
          <input
            id="phase1c-biz-cover"
            type="url"
            value={coverImage}
            onChange={(e) => setCoverImage(e.target.value)}
            disabled={busy}
            placeholder="https://..."
            className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 disabled:bg-slate-100"
          />
        </div>
      </div>

      <div className="border-t border-slate-200 pt-5 space-y-4">
        <h4 className="text-sm font-semibold text-slate-900">
          Contact Details &amp; Public Visibility
        </h4>

        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2.5">
          <label className="flex items-start gap-2.5 text-xs font-semibold text-slate-900">
            <input
              type="checkbox"
              checked={isPublicPublished}
              onChange={(e) => setIsPublicPublished(e.target.checked)}
              disabled={busy}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
            />
            <span>
              Publish Public GrowProfile to visitors
              <span className="mt-0.5 block font-normal text-slate-600">
                When unchecked, anonymous and public visitors cannot access this
                business via the Public GrowProfile directory. Wholesale-only and
                owner-private fields always remain hidden.
              </span>
            </span>
          </label>
        </div>

        <div className="flex flex-wrap gap-6">
          <label className="flex items-center gap-2.5 text-xs font-medium text-slate-800">
            <input
              type="checkbox"
              checked={contactPublic}
              onChange={(e) => setContactPublic(e.target.checked)}
              disabled={busy}
              className="h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
            />
            <span>Allow public visitors to view approved contact details</span>
          </label>

          <label className="flex items-center gap-2.5 text-xs font-medium text-slate-800">
            <input
              type="checkbox"
              checked={storeFrontEnabled}
              onChange={(e) => setStoreFrontEnabled(e.target.checked)}
              disabled={busy}
              className="h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
            />
            <span>Storefront profile preference enabled</span>
          </label>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="phase1c-biz-phone"
              className="mb-1.5 block text-xs font-medium text-slate-700"
            >
              Business phone
            </label>
            <input
              id="phase1c-biz-phone"
              type="tel"
              value={businessPhone}
              onChange={(e) => setBusinessPhone(e.target.value)}
              disabled={busy}
              placeholder="+91 98..."
              className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 disabled:bg-slate-100"
            />
            <label className="mt-2 flex items-center gap-2 text-xs text-slate-600">
              <input
                type="checkbox"
                checked={showPhonePublicly}
                onChange={(e) => setShowPhonePublicly(e.target.checked)}
                disabled={busy || !contactPublic}
                className="h-3.5 w-3.5 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
              />
              <span>Show phone on Public GrowProfile</span>
            </label>
          </div>

          <div>
            <label
              htmlFor="phase1c-biz-email"
              className="mb-1.5 block text-xs font-medium text-slate-700"
            >
              Business email
            </label>
            <input
              id="phase1c-biz-email"
              type="email"
              value={businessEmail}
              onChange={(e) => setBusinessEmail(e.target.value)}
              disabled={busy}
              placeholder="trade@business.com"
              className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 disabled:bg-slate-100"
            />
            <label className="mt-2 flex items-center gap-2 text-xs text-slate-600">
              <input
                type="checkbox"
                checked={showEmailPublicly}
                onChange={(e) => setShowEmailPublicly(e.target.checked)}
                disabled={busy || !contactPublic}
                className="h-3.5 w-3.5 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
              />
              <span>Show email on Public GrowProfile</span>
            </label>
          </div>

          <div>
            <label
              htmlFor="phase1c-biz-website"
              className="mb-1.5 block text-xs font-medium text-slate-700"
            >
              Business website
            </label>
            <input
              id="phase1c-biz-website"
              type="url"
              value={websiteUrl}
              onChange={(e) => setWebsiteUrl(e.target.value)}
              disabled={busy}
              placeholder="https://yourbusiness.com"
              className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 disabled:bg-slate-100"
            />
            <label className="mt-2 flex items-center gap-2 text-xs text-slate-600">
              <input
                type="checkbox"
                checked={showWebsitePublicly}
                onChange={(e) => setShowWebsitePublicly(e.target.checked)}
                disabled={busy || !contactPublic}
                className="h-3.5 w-3.5 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
              />
              <span>Show website on Public GrowProfile</span>
            </label>
          </div>

          <div>
            <label
              htmlFor="phase1c-biz-whatsapp"
              className="mb-1.5 block text-xs font-medium text-slate-700"
            >
              Wholesale desk / WhatsApp (private to verified trade workflows)
            </label>
            <input
              id="phase1c-biz-whatsapp"
              type="tel"
              value={whatsappNumber}
              onChange={(e) => setWhatsappNumber(e.target.value)}
              disabled={busy}
              placeholder="+91 98..."
              className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 disabled:bg-slate-100"
            />
            <p className="mt-1.5 text-xs text-slate-500">
              Never shown on Public GrowProfile.
            </p>
          </div>

          <div className="sm:col-span-2">
            <label
              htmlFor="phase1c-wholesale-note"
              className="mb-1.5 block text-xs font-medium text-slate-700"
            >
              Wholesale inquiry instructions (wholesale-only — hidden from public visitors)
            </label>
            <textarea
              id="phase1c-wholesale-note"
              rows={2}
              value={wholesaleInquiryNote}
              onChange={(e) => setWholesaleInquiryNote(e.target.value)}
              disabled={busy}
              placeholder="Internal wholesale desk instructions or trade-only contact preferences."
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 disabled:bg-slate-100"
            />
          </div>
        </div>
      </div>

      <div className="flex items-center justify-end border-t border-slate-200 pt-4">
        <button
          type="submit"
          disabled={busy}
          className="flex min-h-[40px] items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 disabled:opacity-60"
        >
          {busy && <Loader2 className="h-4 w-4 animate-spin" />}
          <span>{busy ? 'Saving business info...' : 'Save business info'}</span>
        </button>
      </div>
    </form>
  );
}
