import { type FormEvent, useState } from 'react';
import {
  CheckCircle2,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { AppSection } from '../../types/growviaApp';
import { useGrowviaApp } from '../app-state/GrowviaAppContext';

interface CreatorWorkspaceViewProps {
  onNavigate: (section: AppSection) => void;
}

export function CreatorWorkspaceView({ onNavigate }: CreatorWorkspaceViewProps) {
  const {
    creatorPortfolio,
    updateCreatorPortfolio,
    collaborationOpportunities,
    collaborationRequests,
  } = useGrowviaApp();

  const [form, setForm] = useState(creatorPortfolio);
  const [formatsInput, setFormatsInput] = useState(
    creatorPortfolio.formats.join(', ')
  );
  const [newHighlightTitle, setNewHighlightTitle] = useState('');
  const [newHighlightBrand, setNewHighlightBrand] = useState('');
  const [newHighlightOutcome, setNewHighlightOutcome] = useState('');
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsedFormats = formatsInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const updated = {
      ...form,
      formats: parsedFormats.length > 0 ? parsedFormats : ['Product Reels'],
    };
    updateCreatorPortfolio(updated);
    setForm(updated);
    setSavedMsg('Creator media kit & portfolio saved to your browser demo.');
  }

  function handleAddHighlight() {
    if (!newHighlightTitle.trim() || !newHighlightBrand.trim()) return;
    const next = {
      ...form,
      portfolio_highlights: [
        {
          id: `hl-${Date.now()}`,
          title: newHighlightTitle.trim(),
          brand: newHighlightBrand.trim(),
          outcome: newHighlightOutcome.trim() || 'Showcase highlight',
        },
        ...form.portfolio_highlights,
      ],
    };
    setForm(next);
    updateCreatorPortfolio(next);
    setNewHighlightTitle('');
    setNewHighlightBrand('');
    setNewHighlightOutcome('');
    setSavedMsg('Added portfolio highlight.');
  }

  function handleRemoveHighlight(id: string) {
    const next = {
      ...form,
      portfolio_highlights: form.portfolio_highlights.filter((h) => h.id !== id),
    };
    setForm(next);
    updateCreatorPortfolio(next);
  }

  const openBriefs = collaborationOpportunities.filter(
    (opp) => opp.status === 'open'
  ).length;
  const activePitches = collaborationRequests.length;

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-xs font-medium text-emerald-700">
              Creator Portfolio &amp; Media Kit · Frontend Demo State
            </p>
            <h2 className="mt-1 text-xl font-bold tracking-tight text-slate-900">
              Creator Collaboration Profile
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-600 max-w-2xl">
              Creator accounts collaborate directly with Sellers, Wholesalers, and
              Manufacturers without needing a commercial business_profiles row.
            </p>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('growth')}
            className="flex min-h-[40px] items-center gap-1.5 self-start rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap shrink-0"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Browse {openBriefs} open briefs</span>
          </button>
        </div>

        <dl className="grid grid-cols-1 gap-4 border-y border-slate-200 py-4 sm:grid-cols-3 tabular-nums">
          <div>
            <dt className="text-xs font-medium text-slate-500">Creator Handle</dt>
            <dd className="mt-0.5 text-sm font-semibold text-slate-900">
              {form.handle}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-slate-500">Open Brand Briefs</dt>
            <dd className="mt-0.5 text-sm font-semibold text-slate-900">
              {openBriefs} available
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-slate-500">Collaboration Requests</dt>
            <dd className="mt-0.5 text-sm font-semibold text-slate-900">
              {activePitches} tracked
            </dd>
          </div>
        </dl>

        {savedMsg && (
          <div
            role="status"
            className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-950 flex items-center gap-2"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
            <span>{savedMsg}</span>
          </div>
        )}

        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="creator-handle"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Creator handle
              </label>
              <input
                id="creator-handle"
                type="text"
                value={form.handle}
                onChange={(e) => setForm((p) => ({ ...p, handle: e.target.value }))}
                className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
            </div>

            <div>
              <label
                htmlFor="creator-location"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                City / Base location
              </label>
              <input
                id="creator-location"
                type="text"
                value={form.location}
                onChange={(e) =>
                  setForm((p) => ({ ...p, location: e.target.value }))
                }
                className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
            </div>

            <div>
              <label
                htmlFor="creator-niche"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Primary content niche
              </label>
              <input
                id="creator-niche"
                type="text"
                value={form.niche}
                onChange={(e) => setForm((p) => ({ ...p, niche: e.target.value }))}
                className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
            </div>

            <div>
              <label
                htmlFor="creator-rate"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Indicative rate summary
              </label>
              <input
                id="creator-rate"
                type="text"
                value={form.rate_summary}
                onChange={(e) =>
                  setForm((p) => ({ ...p, rate_summary: e.target.value }))
                }
                className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="creator-formats"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Deliverable formats (comma-separated)
              </label>
              <input
                id="creator-formats"
                type="text"
                value={formatsInput}
                onChange={(e) => setFormatsInput(e.target.value)}
                className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="creator-bio"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Media kit bio &amp; audience summary
              </label>
              <textarea
                id="creator-bio"
                rows={3}
                value={form.bio}
                onChange={(e) => setForm((p) => ({ ...p, bio: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="flex min-h-[40px] items-center rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap"
            >
              Save creator profile
            </button>
          </div>
        </form>

        {/* Portfolio Highlights */}
        <div className="border-t border-slate-200 pt-6 space-y-4">
          <h3 className="text-sm font-semibold text-slate-900">
            Campaign &amp; Portfolio Highlights
          </h3>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {form.portfolio_highlights.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 flex items-start justify-between gap-3"
              >
                <div className="space-y-1">
                  <p className="text-xs font-medium text-emerald-800">
                    {item.brand}
                  </p>
                  <p className="text-sm font-semibold text-slate-900">
                    {item.title}
                  </p>
                  <p className="text-xs text-slate-600">{item.outcome}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleRemoveHighlight(item.id)}
                  aria-label={`Remove ${item.title}`}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-white hover:text-rose-700"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-4 rounded-xl border border-slate-200 bg-white p-4">
            <input
              type="text"
              value={newHighlightTitle}
              onChange={(e) => setNewHighlightTitle(e.target.value)}
              placeholder="Campaign title"
              aria-label="Campaign title"
              className="h-10 rounded-lg border border-slate-300 px-3 text-xs text-slate-900"
            />
            <input
              type="text"
              value={newHighlightBrand}
              onChange={(e) => setNewHighlightBrand(e.target.value)}
              placeholder="Brand name"
              aria-label="Brand name"
              className="h-10 rounded-lg border border-slate-300 px-3 text-xs text-slate-900"
            />
            <input
              type="text"
              value={newHighlightOutcome}
              onChange={(e) => setNewHighlightOutcome(e.target.value)}
              placeholder="Outcome (e.g., 45K views)"
              aria-label="Campaign outcome"
              className="h-10 rounded-lg border border-slate-300 px-3 text-xs text-slate-900"
            />
            <button
              type="button"
              onClick={handleAddHighlight}
              className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add highlight</span>
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
