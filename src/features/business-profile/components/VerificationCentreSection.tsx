import { type FormEvent, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Plus,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import type {
  BusinessVerificationEvidenceItem,
  BusinessVerificationRecord,
  VerificationEvidenceType,
  VerificationTrustLevel,
} from '../../../types/businessProfile';
import {
  VERIFICATION_EVIDENCE_LABELS,
  VERIFICATION_STATUS_LABELS,
  VERIFICATION_TRUST_LABELS,
  VERIFICATION_TRUST_LEVELS,
} from '../businessProfileModulesService';

interface VerificationCentreSectionProps {
  verification: BusinessVerificationRecord;
  onSubmitVerification: (input: {
    requested_level: VerificationTrustLevel;
    gstin_number?: string | null;
    uses_alternative_evidence: boolean;
    evidence_items: BusinessVerificationEvidenceItem[];
    submission_notes?: string | null;
  }) => Promise<{ ok: boolean; errorMessage: string | null }>;
}

const EVIDENCE_TYPES: readonly VerificationEvidenceType[] = [
  'registration_evidence',
  'address_proof',
  'authorized_representative',
  'wholesale_activity_evidence',
  'gstin',
  'alternative_document',
];

export function VerificationCentreSection({
  verification,
  onSubmitVerification,
}: VerificationCentreSectionProps) {
  const [requestedLevel, setRequestedLevel] = useState<VerificationTrustLevel>(
    verification.requested_level
  );
  const [gstinNumber, setGstinNumber] = useState(verification.gstin_number ?? '');
  const [usesAlternativeEvidence, setUsesAlternativeEvidence] = useState(
    verification.uses_alternative_evidence
  );
  const [evidenceItems, setEvidenceItems] = useState<
    BusinessVerificationEvidenceItem[]
  >(verification.evidence_items);
  const [submissionNotes, setSubmissionNotes] = useState(
    verification.submission_notes ?? ''
  );

  const [newEvidenceType, setNewEvidenceType] =
    useState<VerificationEvidenceType>('registration_evidence');
  const [newDocLabel, setNewDocLabel] = useState('');
  const [newDocRef, setNewDocRef] = useState('');
  const [newDocNote, setNewDocNote] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    setRequestedLevel(verification.requested_level);
    setGstinNumber(verification.gstin_number ?? '');
    setUsesAlternativeEvidence(verification.uses_alternative_evidence);
    setEvidenceItems(verification.evidence_items);
    setSubmissionNotes(verification.submission_notes ?? '');
    setErrorMsg(null);
    setSuccessMsg(null);
  }, [verification]);

  const isApproved =
    verification.status === 'approved' && Boolean(verification.approved_level);

  function addEvidenceItem() {
    setErrorMsg(null);
    const trimmedLabel = newDocLabel.trim();
    if (!trimmedLabel) {
      setErrorMsg('Enter a document or evidence title before adding it.');
      return;
    }

    const item: BusinessVerificationEvidenceItem = {
      id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      evidence_type: newEvidenceType,
      document_label: trimmedLabel,
      reference_number: newDocRef.trim() || null,
      document_url_or_note: newDocNote.trim() || null,
      submitted_at: new Date().toISOString(),
    };

    setEvidenceItems((prev) => [...prev, item]);
    setNewDocLabel('');
    setNewDocRef('');
    setNewDocNote('');
  }

  function removeEvidenceItem(id: string) {
    setEvidenceItems((prev) => prev.filter((item) => item.id !== id));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (isApproved) {
      setErrorMsg(
        'Approved verification records are locked and cannot be modified by business owners.'
      );
      return;
    }

    if (evidenceItems.length === 0) {
      setErrorMsg(
        'Add at least one business registration, address, representative, wholesale activity, GSTIN, or alternative document before submitting.'
      );
      return;
    }

    setSubmitting(true);
    const res = await onSubmitVerification({
      requested_level: requestedLevel,
      gstin_number: gstinNumber.trim() || null,
      uses_alternative_evidence: usesAlternativeEvidence,
      evidence_items: evidenceItems,
      submission_notes: submissionNotes.trim() || null,
    });
    setSubmitting(false);

    if (!res.ok) {
      setErrorMsg(
        res.errorMessage ?? 'Unable to submit verification evidence.'
      );
      return;
    }

    setSuccessMsg(
      'Verification evidence submitted for Growvia review. Status is Pending review until verified.'
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-base font-semibold text-slate-900">
          Verification Centre
        </h3>
        <p className="mt-1 text-xs leading-relaxed text-slate-600">
          Build buyer confidence with Growvia trust levels. These are Growvia
          platform trust levels, not government certifications. Verification
          documents remain private to the owner and reviewers and are never
          exposed on your Public GrowProfile.
        </p>
      </div>

      {/* Current Verification Status Summary */}
      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <ShieldCheck
              className={`h-5 w-5 shrink-0 ${
                isApproved ? 'text-emerald-700' : 'text-slate-600'
              }`}
            />
            <div>
              <p className="text-sm font-semibold text-slate-900">
                Current verification status:{' '}
                <span>{VERIFICATION_STATUS_LABELS[verification.status]}</span>
              </p>
              <p className="text-xs text-slate-600">
                {isApproved && verification.approved_level
                  ? `Approved Growvia tier: ${VERIFICATION_TRUST_LABELS[verification.approved_level]}`
                  : verification.status === 'pending'
                    ? `Submitted for ${VERIFICATION_TRUST_LABELS[verification.requested_level]} · Awaiting review (not yet approved)`
                    : verification.status === 'rejected' ||
                        verification.status === 'resubmission_required'
                      ? 'Update your supporting evidence and resubmit for review.'
                      : 'No verified badge is shown publicly until an application is reviewed and approved.'}
              </p>
            </div>
          </div>

          {verification.submitted_at && (
            <span className="text-xs text-slate-500 tabular-nums">
              Submitted {new Date(verification.submitted_at).toLocaleDateString()}
            </span>
          )}
        </div>

        {verification.reviewer_notes && (
          <p className="mt-3 border-t border-slate-200 pt-3 text-xs text-slate-700">
            <span className="font-semibold text-slate-900">Reviewer note:</span>{' '}
            {verification.reviewer_notes}
          </p>
        )}

        {isApproved && (
          <p className="mt-3 border-t border-emerald-200 pt-3 text-xs font-medium text-emerald-900">
            This approved Growvia verification record is locked against owner
            edits. Only authorized server-side Growvia administrators can modify
            verification decisions.
          </p>
        )}
      </div>

      {/* Trust Levels Overview */}
      <div className="space-y-3">
        <h4 className="text-sm font-semibold text-slate-900">
          01. Choose target Growvia trust level
        </h4>
        <div
          role="radiogroup"
          aria-label="Growvia verification trust level"
          className="grid grid-cols-1 gap-3 sm:grid-cols-3"
        >
          {VERIFICATION_TRUST_LEVELS.map((tier) => {
            const selected = requestedLevel === tier.id;
            const approvedTier =
              isApproved && verification.approved_level === tier.id;
            return (
              <button
                key={tier.id}
                type="button"
                role="radio"
                aria-checked={selected}
                disabled={submitting || isApproved}
                onClick={() => setRequestedLevel(tier.id)}
                className={`flex flex-col justify-between rounded-xl border p-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
                  selected
                    ? 'border-emerald-700 bg-emerald-50/50'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    {tier.label}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    {tier.summary}
                  </p>
                </div>
                <p className="mt-3 text-xs font-medium text-slate-600">
                  {approvedTier
                    ? 'Approved tier'
                    : selected
                      ? 'Selected for submission'
                      : 'Select tier'}
                </p>
              </button>
            );
          })}
        </div>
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

      <form onSubmit={handleSubmit} noValidate className="space-y-5 border-t border-slate-200 pt-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="phase1c-gstin"
              className="mb-1.5 block text-xs font-medium text-slate-700"
            >
              GSTIN (optional — not required for every business)
            </label>
            <input
              id="phase1c-gstin"
              type="text"
              value={gstinNumber}
              onChange={(e) => setGstinNumber(e.target.value)}
              disabled={submitting || isApproved}
              placeholder="Optional 15-character GSTIN"
              className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 disabled:bg-slate-100"
            />
          </div>

          <div className="flex items-end pb-2">
            <label className="flex items-center gap-2.5 text-xs font-medium text-slate-800">
              <input
                type="checkbox"
                checked={usesAlternativeEvidence}
                onChange={(e) => setUsesAlternativeEvidence(e.target.checked)}
                disabled={submitting || isApproved}
                className="h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
              />
              <span>
                Using alternative registration / trade documents instead of GSTIN
              </span>
            </label>
          </div>
        </div>

        {/* Add Evidence Item */}
        <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 space-y-3">
          <h4 className="text-xs font-semibold text-slate-900">
            02. Attach supporting business evidence
          </h4>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="phase1c-ev-type"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Evidence category
              </label>
              <select
                id="phase1c-ev-type"
                value={newEvidenceType}
                onChange={(e) =>
                  setNewEvidenceType(e.target.value as VerificationEvidenceType)
                }
                disabled={submitting}
                className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              >
                {EVIDENCE_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {VERIFICATION_EVIDENCE_LABELS[t]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="phase1c-ev-label"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Document title
              </label>
              <input
                id="phase1c-ev-label"
                type="text"
                value={newDocLabel}
                onChange={(e) => setNewDocLabel(e.target.value)}
                disabled={submitting}
                placeholder="e.g., Shop & Establishment Certificate / Warehouse Lease"
                className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
            </div>

            <div>
              <label
                htmlFor="phase1c-ev-ref"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Reference / ID number (optional)
              </label>
              <input
                id="phase1c-ev-ref"
                type="text"
                value={newDocRef}
                onChange={(e) => setNewDocRef(e.target.value)}
                disabled={submitting}
                placeholder="Certificate or invoice reference"
                className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
            </div>

            <div>
              <label
                htmlFor="phase1c-ev-note"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Document link or verification note (optional)
              </label>
              <input
                id="phase1c-ev-note"
                type="text"
                value={newDocNote}
                onChange={(e) => setNewDocNote(e.target.value)}
                disabled={submitting}
                placeholder="Private reference URL or context"
                className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={addEvidenceItem}
            disabled={submitting || isApproved}
            className="flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 disabled:opacity-60"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add evidence item</span>
          </button>

          {evidenceItems.length > 0 && (
            <ul className="divide-y divide-slate-200 border-t border-slate-200 pt-2">
              {evidenceItems.map((item) => (
                <li
                  key={item.id}
                  className="flex items-start justify-between gap-3 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-900">
                      {item.document_label}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-600">
                      {VERIFICATION_EVIDENCE_LABELS[item.evidence_type]}
                      {item.reference_number ? ` · Ref: ${item.reference_number}` : ''}
                      {item.document_url_or_note
                        ? ` · ${item.document_url_or_note}`
                        : ''}
                    </p>
                  </div>

                  {!isApproved && (
                    <button
                      type="button"
                      onClick={() => removeEvidenceItem(item.id)}
                      aria-label={`Remove ${item.document_label}`}
                      className="flex min-h-[36px] items-center gap-1 rounded-md px-2.5 py-1.5 text-xs text-rose-700 hover:bg-rose-50 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Remove</span>
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <label
            htmlFor="phase1c-ver-notes"
            className="mb-1.5 block text-xs font-medium text-slate-700"
          >
            Additional verification notes (optional)
          </label>
          <textarea
            id="phase1c-ver-notes"
            rows={2}
            value={submissionNotes}
            onChange={(e) => setSubmissionNotes(e.target.value)}
            disabled={submitting || isApproved}
            placeholder="Share context for reviewers (e.g., alternative documents provided)."
            className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 disabled:bg-slate-100"
          />
        </div>

        {!isApproved && (
          <div className="flex items-center justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="flex min-h-[40px] items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>
                {submitting
                  ? 'Submitting evidence...'
                  : verification.status === 'rejected' ||
                      verification.status === 'resubmission_required'
                    ? 'Resubmit for verification'
                    : verification.status === 'pending'
                      ? 'Update pending verification'
                      : 'Submit for verification'}
              </span>
            </button>
          </div>
        )}
      </form>
    </div>
  );
}
