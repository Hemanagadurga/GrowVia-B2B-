import { type FormEvent, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import type {
  BusinessLocation,
  BusinessLocationType,
  LocationVisibility,
} from '../../../types/businessProfile';
import {
  BUSINESS_LOCATION_TYPE_LABELS,
  LOCATION_VISIBILITY_LABELS,
} from '../businessProfileModulesService';

interface BusinessLocationsSectionProps {
  locations: readonly BusinessLocation[];
  onSaveLocation: (params: {
    locationId?: string;
    input: {
      location_type: BusinessLocationType;
      label: string;
      address_line1: string;
      address_line2?: string | null;
      city: string;
      state: string;
      postal_code?: string | null;
      country?: string;
      phone?: string | null;
      is_primary?: boolean;
      visibility: LocationVisibility;
    };
  }) => Promise<{ ok: boolean; errorMessage: string | null }>;
  onDeleteLocation: (
    locationId: string
  ) => Promise<{ ok: boolean; errorMessage: string | null }>;
}

const LOCATION_TYPES: readonly BusinessLocationType[] = [
  'head_office',
  'branch',
  'warehouse',
  'manufacturing_unit',
  'pickup_point',
];

const VISIBILITY_OPTIONS: readonly LocationVisibility[] = [
  'public',
  'wholesale_only',
  'owner_private',
];

export function BusinessLocationsSection({
  locations,
  onSaveLocation,
  onDeleteLocation,
}: BusinessLocationsSectionProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);

  const [locationType, setLocationType] =
    useState<BusinessLocationType>('head_office');
  const [label, setLabel] = useState('');
  const [address1, setAddress1] = useState('');
  const [address2, setAddress2] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [country, setCountry] = useState('India');
  const [phone, setPhone] = useState('');
  const [isPrimary, setIsPrimary] = useState(false);
  const [visibility, setVisibility] = useState<LocationVisibility>('owner_private');

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  function resetForm() {
    setEditingId(null);
    setFormOpen(false);
    setLocationType('head_office');
    setLabel('');
    setAddress1('');
    setAddress2('');
    setCity('');
    setStateName('');
    setPostalCode('');
    setCountry('India');
    setPhone('');
    setIsPrimary(false);
    setVisibility('owner_private');
  }

  function startCreate() {
    setErrorMsg(null);
    setSuccessMsg(null);
    resetForm();
    setIsPrimary(locations.length === 0);
    setFormOpen(true);
  }

  function startEdit(loc: BusinessLocation) {
    setErrorMsg(null);
    setSuccessMsg(null);
    setEditingId(loc.id);
    setLocationType(loc.location_type);
    setLabel(loc.label);
    setAddress1(loc.address_line1);
    setAddress2(loc.address_line2 ?? '');
    setCity(loc.city);
    setStateName(loc.state);
    setPostalCode(loc.postal_code ?? '');
    setCountry(loc.country);
    setPhone(loc.phone ?? '');
    setIsPrimary(loc.is_primary);
    setVisibility(loc.visibility);
    setFormOpen(true);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!label.trim() || !address1.trim() || !city.trim() || !stateName.trim()) {
      setErrorMsg('Label, street address, city, and state are required.');
      return;
    }

    setSaving(true);
    const res = await onSaveLocation({
      locationId: editingId ?? undefined,
      input: {
        location_type: locationType,
        label: label.trim(),
        address_line1: address1.trim(),
        address_line2: address2.trim() || null,
        city: city.trim(),
        state: stateName.trim(),
        postal_code: postalCode.trim() || null,
        country: country.trim() || 'India',
        phone: phone.trim() || null,
        is_primary: isPrimary,
        visibility,
      },
    });
    setSaving(false);

    if (!res.ok) {
      setErrorMsg(res.errorMessage ?? 'Could not save location.');
      return;
    }

    setSuccessMsg(editingId ? 'Location updated.' : 'Business location added.');
    resetForm();
  }

  async function handleDelete(loc: BusinessLocation) {
    setErrorMsg(null);
    setSuccessMsg(null);
    setSaving(true);
    const res = await onDeleteLocation(loc.id);
    setSaving(false);

    if (!res.ok) {
      setErrorMsg(res.errorMessage ?? 'Could not remove location.');
      return;
    }
    setSuccessMsg(`Removed location "${loc.label}".`);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            Business Locations
          </h3>
          <p className="mt-1 text-xs text-slate-600">
            Add head offices, branches, warehouses, manufacturing units, or pickup
            points. Only locations marked Public GrowProfile appear to general
            visitors.
          </p>
        </div>

        {!formOpen && (
          <button
            type="button"
            onClick={startCreate}
            disabled={saving}
            className="flex min-h-[40px] items-center gap-2 self-start rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-800 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add location</span>
          </button>
        )}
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

      {locations.length === 0 && !formOpen && (
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-5 flex items-start gap-3">
          <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-slate-500" />
          <div>
            <p className="text-sm font-medium text-slate-900">
              No business locations added yet
            </p>
            <p className="mt-1 text-xs text-slate-600">
              Add your warehouse, head office, branch, or pickup point with explicit
              public or wholesale-only visibility.
            </p>
          </div>
        </div>
      )}

      {locations.length > 0 && (
        <ul className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
          {locations.map((loc) => (
            <li
              key={loc.id}
              className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between"
            >
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900">
                  {loc.label}
                  {loc.is_primary ? ' · Primary' : ''}
                </p>
                <p className="mt-0.5 text-xs text-slate-600">
                  {BUSINESS_LOCATION_TYPE_LABELS[loc.location_type]}{' '}
                  <span aria-hidden="true">·</span>{' '}
                  <span className="font-medium text-slate-800">
                    {LOCATION_VISIBILITY_LABELS[loc.visibility]}
                  </span>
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
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => startEdit(loc)}
                  disabled={saving}
                  className="flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  <span>Edit</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleDelete(loc)}
                  disabled={saving}
                  className="flex min-h-[36px] items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Remove</span>
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {formOpen && (
        <form
          onSubmit={handleSubmit}
          noValidate
          className="rounded-xl border border-slate-200 bg-slate-50/50 p-5 space-y-4"
        >
          <h4 className="text-sm font-semibold text-slate-900">
            {editingId ? 'Edit business location' : 'Add business location'}
          </h4>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="loc-type"
                className="mb-1.5 block text-xs font-medium text-slate-700"
              >
                Location type
              </label>
              <select
                id="loc-type"
                value={locationType}
                onChange={(e) =>
                  setLocationType(e.target.value as BusinessLocationType)
                }
                disabled={saving}
                className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              >
                {LOCATION_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {BUSINESS_LOCATION_TYPE_LABELS[t]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="loc-visibility"
                className="mb-1.5 block text-xs font-medium text-slate-700"
              >
                Visibility
              </label>
              <select
                id="loc-visibility"
                value={visibility}
                onChange={(e) =>
                  setVisibility(e.target.value as LocationVisibility)
                }
                disabled={saving}
                className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              >
                {VISIBILITY_OPTIONS.map((v) => (
                  <option key={v} value={v}>
                    {LOCATION_VISIBILITY_LABELS[v]}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="loc-label"
                className="mb-1.5 block text-xs font-medium text-slate-700"
              >
                Location label <span className="text-rose-700">*</span>
              </label>
              <input
                id="loc-label"
                type="text"
                required
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                disabled={saving}
                placeholder="e.g., Peenya Central Warehouse"
                className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="loc-addr1"
                className="mb-1.5 block text-xs font-medium text-slate-700"
              >
                Street address <span className="text-rose-700">*</span>
              </label>
              <input
                id="loc-addr1"
                type="text"
                required
                value={address1}
                onChange={(e) => setAddress1(e.target.value)}
                disabled={saving}
                className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="loc-addr2"
                className="mb-1.5 block text-xs font-medium text-slate-700"
              >
                Address line 2 (optional)
              </label>
              <input
                id="loc-addr2"
                type="text"
                value={address2}
                onChange={(e) => setAddress2(e.target.value)}
                disabled={saving}
                className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
            </div>

            <div>
              <label
                htmlFor="loc-city"
                className="mb-1.5 block text-xs font-medium text-slate-700"
              >
                City <span className="text-rose-700">*</span>
              </label>
              <input
                id="loc-city"
                type="text"
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                disabled={saving}
                className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
            </div>

            <div>
              <label
                htmlFor="loc-state"
                className="mb-1.5 block text-xs font-medium text-slate-700"
              >
                State <span className="text-rose-700">*</span>
              </label>
              <input
                id="loc-state"
                type="text"
                required
                value={stateName}
                onChange={(e) => setStateName(e.target.value)}
                disabled={saving}
                className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
            </div>

            <div>
              <label
                htmlFor="loc-postal"
                className="mb-1.5 block text-xs font-medium text-slate-700"
              >
                Postal code
              </label>
              <input
                id="loc-postal"
                type="text"
                value={postalCode}
                onChange={(e) => setPostalCode(e.target.value)}
                disabled={saving}
                className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
            </div>

            <div>
              <label
                htmlFor="loc-phone"
                className="mb-1.5 block text-xs font-medium text-slate-700"
              >
                Location phone (optional)
              </label>
              <input
                id="loc-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                disabled={saving}
                className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-xs font-medium text-slate-800">
            <input
              type="checkbox"
              checked={isPrimary}
              onChange={(e) => setIsPrimary(e.target.checked)}
              disabled={saving}
              className="h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
            />
            <span>Set as primary business location</span>
          </label>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="submit"
              disabled={saving}
              className="flex min-h-[40px] items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 disabled:opacity-60"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{editingId ? 'Save location' : 'Add location'}</span>
            </button>
            <button
              type="button"
              onClick={resetForm}
              disabled={saving}
              className="flex min-h-[40px] items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
