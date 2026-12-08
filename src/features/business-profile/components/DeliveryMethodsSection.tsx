import { type FormEvent, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  Truck,
} from 'lucide-react';
import type {
  BusinessDeliveryMethod,
  DeliveryMethodType,
  DeliveryVisibility,
} from '../../../types/businessProfile';
import {
  DELIVERY_METHOD_TYPE_LABELS,
  DELIVERY_VISIBILITY_LABELS,
} from '../businessProfileModulesService';

interface DeliveryMethodsSectionProps {
  deliveryMethods: readonly BusinessDeliveryMethod[];
  onSaveMethod: (params: {
    methodId?: string;
    input: {
      method_type: DeliveryMethodType;
      title: string;
      description?: string | null;
      coverage_area?: string | null;
      estimated_timeline?: string | null;
      is_active: boolean;
      visibility: DeliveryVisibility;
    };
  }) => Promise<{ ok: boolean; errorMessage: string | null }>;
  onDeleteMethod: (
    methodId: string
  ) => Promise<{ ok: boolean; errorMessage: string | null }>;
}

const DELIVERY_TYPES: readonly DeliveryMethodType[] = [
  'local_delivery',
  'courier_transport',
  'pickup',
  'pan_india',
  'custom',
];

const VISIBILITY_OPTIONS: readonly DeliveryVisibility[] = [
  'public',
  'wholesale_only',
];

export function DeliveryMethodsSection({
  deliveryMethods,
  onSaveMethod,
  onDeleteMethod,
}: DeliveryMethodsSectionProps) {
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [methodType, setMethodType] =
    useState<DeliveryMethodType>('local_delivery');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [coverageArea, setCoverageArea] = useState('');
  const [estimatedTimeline, setEstimatedTimeline] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [visibility, setVisibility] = useState<DeliveryVisibility>('wholesale_only');

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  function resetForm() {
    setFormOpen(false);
    setEditingId(null);
    setMethodType('local_delivery');
    setTitle('');
    setDescription('');
    setCoverageArea('');
    setEstimatedTimeline('');
    setIsActive(true);
    setVisibility('wholesale_only');
  }

  function startCreate() {
    setErrorMsg(null);
    setSuccessMsg(null);
    resetForm();
    setFormOpen(true);
  }

  function startEdit(method: BusinessDeliveryMethod) {
    setErrorMsg(null);
    setSuccessMsg(null);
    setEditingId(method.id);
    setMethodType(method.method_type);
    setTitle(method.title);
    setDescription(method.description ?? '');
    setCoverageArea(method.coverage_area ?? '');
    setEstimatedTimeline(method.estimated_timeline ?? '');
    setIsActive(method.is_active);
    setVisibility(method.visibility);
    setFormOpen(true);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!title.trim()) {
      setErrorMsg('Enter a title for this delivery method.');
      return;
    }

    setSaving(true);
    const res = await onSaveMethod({
      methodId: editingId ?? undefined,
      input: {
        method_type: methodType,
        title: title.trim(),
        description: description.trim() || null,
        coverage_area: coverageArea.trim() || null,
        estimated_timeline: estimatedTimeline.trim() || null,
        is_active: isActive,
        visibility,
      },
    });
    setSaving(false);

    if (!res.ok) {
      setErrorMsg(res.errorMessage ?? 'Could not save delivery method.');
      return;
    }

    setSuccessMsg(editingId ? 'Delivery method updated.' : 'Delivery method added.');
    resetForm();
  }

  async function handleDelete(method: BusinessDeliveryMethod) {
    setErrorMsg(null);
    setSuccessMsg(null);
    setSaving(true);
    const res = await onDeleteMethod(method.id);
    setSaving(false);

    if (!res.ok) {
      setErrorMsg(res.errorMessage ?? 'Could not remove delivery method.');
      return;
    }
    setSuccessMsg(`Removed delivery method "${method.title}".`);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            Delivery Information
          </h3>
          <p className="mt-1 text-xs text-slate-600">
            Describe how this business supports fulfillment (local delivery, courier/transport,
            pickup, Pan-India, or custom options). This informational profile data is
            separate from order and shipment execution.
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
            <span>Add delivery method</span>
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

      {deliveryMethods.length === 0 && !formOpen && (
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-5 flex items-start gap-3">
          <Truck className="mt-0.5 h-5 w-5 shrink-0 text-slate-500" />
          <div>
            <p className="text-sm font-medium text-slate-900">
              No delivery methods configured yet
            </p>
            <p className="mt-1 text-xs text-slate-600">
              Add one or more delivery methods such as local delivery, courier/transport,
              pickup, Pan-India, or custom dispatch.
            </p>
          </div>
        </div>
      )}

      {deliveryMethods.length > 0 && (
        <ul className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
          {deliveryMethods.map((method) => (
            <li
              key={method.id}
              className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between"
            >
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900">
                  {method.title}
                  {!method.is_active ? ' · Inactive' : ''}
                </p>
                <p className="mt-0.5 text-xs text-slate-600">
                  {DELIVERY_METHOD_TYPE_LABELS[method.method_type]}{' '}
                  <span aria-hidden="true">·</span>{' '}
                  <span className="font-medium text-slate-800">
                    {DELIVERY_VISIBILITY_LABELS[method.visibility]}
                  </span>
                </p>
                {(method.coverage_area || method.estimated_timeline) && (
                  <p className="mt-1 text-xs text-slate-700">
                    {[method.coverage_area, method.estimated_timeline]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                )}
                {method.description && (
                  <p className="mt-1 text-xs text-slate-600">{method.description}</p>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => startEdit(method)}
                  disabled={saving}
                  className="flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  <span>Edit</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleDelete(method)}
                  disabled={saving}
                  className="flex min-h-[36px] items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50"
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
            {editingId ? 'Edit delivery method' : 'Add delivery method'}
          </h4>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="del-type"
                className="mb-1.5 block text-xs font-medium text-slate-700"
              >
                Method type
              </label>
              <select
                id="del-type"
                value={methodType}
                onChange={(e) =>
                  setMethodType(e.target.value as DeliveryMethodType)
                }
                disabled={saving}
                className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
              >
                {DELIVERY_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {DELIVERY_METHOD_TYPE_LABELS[t]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="del-visibility"
                className="mb-1.5 block text-xs font-medium text-slate-700"
              >
                Visibility
              </label>
              <select
                id="del-visibility"
                value={visibility}
                onChange={(e) =>
                  setVisibility(e.target.value as DeliveryVisibility)
                }
                disabled={saving}
                className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
              >
                {VISIBILITY_OPTIONS.map((v) => (
                  <option key={v} value={v}>
                    {DELIVERY_VISIBILITY_LABELS[v]}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="del-title"
                className="mb-1.5 block text-xs font-medium text-slate-700"
              >
                Delivery option title <span className="text-rose-700">*</span>
              </label>
              <input
                id="del-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                disabled={saving}
                placeholder="e.g., Same-city tempo dispatch / Pan-India surface freight"
                className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
              />
            </div>

            <div>
              <label
                htmlFor="del-coverage"
                className="mb-1.5 block text-xs font-medium text-slate-700"
              >
                Coverage area (optional)
              </label>
              <input
                id="del-coverage"
                type="text"
                value={coverageArea}
                onChange={(e) => setCoverageArea(e.target.value)}
                disabled={saving}
                placeholder="e.g., Bengaluru Metro / All India PIN codes"
                className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
              />
            </div>

            <div>
              <label
                htmlFor="del-timeline"
                className="mb-1.5 block text-xs font-medium text-slate-700"
              >
                Estimated timeline (optional)
              </label>
              <input
                id="del-timeline"
                type="text"
                value={estimatedTimeline}
                onChange={(e) => setEstimatedTimeline(e.target.value)}
                disabled={saving}
                placeholder="e.g., 2–5 business days"
                className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
              />
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="del-desc"
                className="mb-1.5 block text-xs font-medium text-slate-700"
              >
                Notes (optional — avoid wholesale pricing/MOQ in public methods)
              </label>
              <textarea
                id="del-desc"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                disabled={saving}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
              />
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-xs font-medium text-slate-800">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              disabled={saving}
              className="h-4 w-4 rounded border-slate-300 text-emerald-700"
            />
            <span>Active delivery option</span>
          </label>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="submit"
              disabled={saving}
              className="flex min-h-[40px] items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{editingId ? 'Save delivery method' : 'Add delivery method'}</span>
            </button>
            <button
              type="button"
              onClick={resetForm}
              disabled={saving}
              className="flex min-h-[40px] items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50"
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
