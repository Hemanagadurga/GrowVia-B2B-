import { type FormEvent, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Handshake,
  MessageSquare,
  Plus,
  Send,
  Sparkles,
  Star,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import { type GrowviaRole, parseGrowviaRole } from '../../types/growvia';
import type {
  AppSection,
  CollaborationOpportunity,
  FeedPost,
  FeedPostType,
} from '../../types/growviaApp';
import { useGrowviaApp } from '../app-state/GrowviaAppContext';
import { useAuth } from '../auth/AuthContext';
import { useBusinesses } from '../businesses/BusinessContext';
import { GROWVIA_ROLE_LABELS } from '../onboarding/activityDefinitions';

interface BusinessGrowthViewProps {
  onNavigate: (section: AppSection) => void;
}

type GrowthTab =
  | 'all'
  | 'promotion'
  | 'offer'
  | 'collaborations'
  | 'partners';

const POST_TYPE_LABELS: Record<FeedPostType, string> = {
  update: 'Business Update',
  promotion: 'Product Promotion',
  offer: 'Offer & Announcement',
  collaboration: 'Collaboration Brief',
};

function formatPostDate(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return 'Recent';
  return parsed.toLocaleDateString('en-IN', {
    month: 'short',
    day: 'numeric',
  });
}

export function BusinessGrowthView({ onNavigate }: BusinessGrowthViewProps) {
  const { profile } = useAuth();
  const { activeBusiness } = useBusinesses();
  const {
    feedPosts,
    partneredBusinessIds,
    collaborationOpportunities,
    collaborationRequests,
    togglePartner,
    createFeedPost,
    addReviewToPost,
    createCollaborationOpportunity,
    sendCollaborationRequest,
    respondCollaborationRequest,
    startOrOpenConversation,
  } = useGrowviaApp();

  const activeRole: GrowviaRole =
    parseGrowviaRole(profile?.active_role) ?? 'retailer';
  const canPublishBusinessPosts = activeRole !== 'customer';
  const canCreateCollabBrief =
    activeRole === 'seller' ||
    activeRole === 'wholesaler' ||
    activeRole === 'manufacturer' ||
    activeRole === 'retailer';

  const [tab, setTab] = useState<GrowthTab>('all');
  const [composerOpen, setComposerOpen] = useState(false);
  const [postType, setPostType] = useState<FeedPostType>('promotion');
  const [postTitle, setPostTitle] = useState('');
  const [postBody, setPostBody] = useState('');
  const [postBadge, setPostBadge] = useState('');
  const [postProduct, setPostProduct] = useState('');
  const [composerError, setComposerError] = useState<string | null>(null);
  const [composerSuccess, setComposerSuccess] = useState<string | null>(null);

  // Review state per post
  const [openReviewPostId, setOpenReviewPostId] = useState<string | null>(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewText, setReviewText] = useState('');
  const [reviewError, setReviewError] = useState<string | null>(null);

  // Collaboration composer & pitch state
  const [briefModalOpen, setBriefModalOpen] = useState(false);
  const [briefTitle, setBriefTitle] = useState('');
  const [briefCategory, setBriefCategory] = useState('Home & Kitchenware');
  const [briefDeliverables, setBriefDeliverables] = useState('');
  const [briefComp, setBriefComp] = useState('');
  const [briefNiche, setBriefNiche] = useState('');
  const [briefError, setBriefError] = useState<string | null>(null);

  const [pitchTarget, setPitchTarget] =
    useState<CollaborationOpportunity | null>(null);
  const [pitchMessage, setPitchMessage] = useState('');
  const [pitchDeliverables, setPitchDeliverables] = useState('');
  const [pitchError, setPitchError] = useState<string | null>(null);
  const [pitchSuccess, setPitchSuccess] = useState<string | null>(null);

  const filteredPosts = useMemo<FeedPost[]>(() => {
    if (tab === 'all') return feedPosts;
    if (tab === 'promotion') {
      return feedPosts.filter((p) => p.post_type === 'promotion');
    }
    if (tab === 'offer') {
      return feedPosts.filter((p) => p.post_type === 'offer');
    }
    if (tab === 'partners') {
      return feedPosts.filter((p) => {
        const key = p.business_id ?? p.id;
        return partneredBusinessIds.includes(key);
      });
    }
    return feedPosts.filter((p) => p.post_type === 'collaboration');
  }, [feedPosts, partneredBusinessIds, tab]);

  function handleCreatePost(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setComposerError(null);
    setComposerSuccess(null);

    const res = createFeedPost({
      post_type: postType,
      title: postTitle,
      body: postBody,
      offer_badge: postBadge,
      linked_product_name: postProduct,
      business_id: activeBusiness?.id ?? null,
      business_name:
        activeBusiness?.business_name ??
        `${GROWVIA_ROLE_LABELS[activeRole]} Studio`,
      location: activeBusiness?.location ?? 'India',
      author_role: activeRole,
    });

    if (!res.ok) {
      setComposerError(res.errorMessage ?? 'Unable to publish update.');
      return;
    }

    setPostTitle('');
    setPostBody('');
    setPostBadge('');
    setPostProduct('');
    setComposerOpen(false);
    setComposerSuccess('Published to the Business Growth feed.');
  }

  function handleAddReview(postId: string, event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setReviewError(null);
    const res = addReviewToPost({
      postId,
      rating: reviewRating,
      text: reviewText,
      author_role: activeRole,
    });
    if (!res.ok) {
      setReviewError(res.errorMessage ?? 'Unable to submit review.');
      return;
    }
    setReviewText('');
    setReviewRating(5);
  }

  function handleCreateBrief(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBriefError(null);
    const res = createCollaborationOpportunity({
      brand_name:
        activeBusiness?.business_name ??
        `${GROWVIA_ROLE_LABELS[activeRole]} Partner`,
      brand_role: activeRole,
      location: activeBusiness?.location ?? 'India',
      category: briefCategory,
      title: briefTitle,
      deliverables: briefDeliverables,
      compensation: briefComp,
      preferred_creator_niche: briefNiche,
    });
    if (!res.ok) {
      setBriefError(res.errorMessage ?? 'Unable to publish collaboration brief.');
      return;
    }
    setBriefTitle('');
    setBriefDeliverables('');
    setBriefComp('');
    setBriefNiche('');
    setBriefModalOpen(false);
    setPitchSuccess('Published new creator collaboration brief.');
  }

  function handleSendPitch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!pitchTarget) return;
    setPitchError(null);
    const res = sendCollaborationRequest({
      opportunity: pitchTarget,
      pitch_message: pitchMessage,
      proposed_deliverables: pitchDeliverables,
    });
    if (!res.ok) {
      setPitchError(res.errorMessage ?? 'Unable to submit pitch.');
      return;
    }
    setPitchTarget(null);
    setPitchMessage('');
    setPitchDeliverables('');
    setPitchSuccess(`Sent collaboration pitch to ${pitchTarget.brand_name}.`);
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 space-y-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-emerald-700">
              Business Growth &amp; Collaboration Network · Demo State
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
              Product Promotions, Offers &amp; Creator Collaborations
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
              Follow commercial updates from Growvia Partners, publish trade
              offers, collect partner Reviews, and match creators with brand
              campaigns.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {canPublishBusinessPosts && (
              <button
                type="button"
                onClick={() => {
                  setComposerError(null);
                  setComposerOpen((prev) => !prev);
                }}
                className="flex min-h-[40px] items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{composerOpen ? 'Close composer' : 'Create post'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Navigation Tabs */}
        <div
          role="tablist"
          aria-label="Business Growth sections"
          className="flex flex-wrap gap-2 border-t border-slate-200 pt-5"
        >
          {(
            [
              { id: 'all', label: `All Feed (${feedPosts.length})` },
              { id: 'promotion', label: 'Promotions' },
              { id: 'offer', label: 'Offers & Announcements' },
              {
                id: 'collaborations',
                label: `Collaborations (${collaborationOpportunities.length})`,
              },
              {
                id: 'partners',
                label: `My Partners (${partneredBusinessIds.length})`,
              },
            ] as const
          ).map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(item.id)}
                className={`min-h-[38px] rounded-lg border px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap tabular-nums ${
                  active
                    ? 'border-emerald-700 bg-emerald-50 text-emerald-950'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {composerSuccess && (
          <div
            role="status"
            className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-950 flex items-center gap-2"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
            <span>{composerSuccess}</span>
          </div>
        )}

        {pitchSuccess && (
          <div
            role="status"
            className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-950 flex items-center gap-2"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
            <span>{pitchSuccess}</span>
          </div>
        )}

        {/* Create Post Composer */}
        {composerOpen && (
          <form
            onSubmit={handleCreatePost}
            noValidate
            className="rounded-xl border border-slate-200 bg-slate-50/70 p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">
                Publish to Business Growth
              </h2>
              <span className="text-xs text-slate-500">
                Posting as{' '}
                {activeBusiness?.business_name ??
                  GROWVIA_ROLE_LABELS[activeRole]}
              </span>
            </div>

            {composerError && (
              <div
                role="alert"
                className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900 flex items-center gap-2"
              >
                <AlertCircle className="h-4 w-4 shrink-0 text-rose-700" />
                <span>{composerError}</span>
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="growth-post-type"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Update type
                </label>
                <select
                  id="growth-post-type"
                  value={postType}
                  onChange={(e) => setPostType(e.target.value as FeedPostType)}
                  className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
                >
                  <option value="promotion">Product Promotion</option>
                  <option value="offer">Offer &amp; Announcement</option>
                  <option value="update">Business Update</option>
                  <option value="collaboration">Collaboration Opportunity</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="growth-post-badge"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Offer or highlight summary (optional)
                </label>
                <input
                  id="growth-post-badge"
                  type="text"
                  value={postBadge}
                  onChange={(e) => setPostBadge(e.target.value)}
                  placeholder="e.g., 10% early-order rebate · Min 50 units"
                  className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900"
                />
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="growth-post-title"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Headline <span className="text-rose-700">*</span>
                </label>
                <input
                  id="growth-post-title"
                  type="text"
                  value={postTitle}
                  onChange={(e) => setPostTitle(e.target.value)}
                  placeholder="Announce a new product launch, trade slab, or creator campaign..."
                  className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900"
                />
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="growth-post-product"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Linked product name (optional)
                </label>
                <input
                  id="growth-post-product"
                  type="text"
                  value={postProduct}
                  onChange={(e) => setPostProduct(e.target.value)}
                  placeholder="e.g., Organic Salem Turmeric Powder"
                  className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900"
                />
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="growth-post-body"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Details <span className="text-rose-700">*</span>
                </label>
                <textarea
                  id="growth-post-body"
                  rows={3}
                  value={postBody}
                  onChange={(e) => setPostBody(e.target.value)}
                  placeholder="Share availability timelines, campaign notes, or partner perks..."
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900"
                />
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="submit"
                className="flex min-h-[40px] items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap"
              >
                <Send className="h-3.5 w-3.5" />
                <span>Publish post</span>
              </button>
              <button
                type="button"
                onClick={() => setComposerOpen(false)}
                className="flex min-h-[40px] items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Collaborations Tab */}
      {tab === 'collaborations' ? (
        <div className="space-y-6">
          <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 space-y-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-lg font-bold tracking-tight text-slate-900">
                  Open Collaboration Opportunities
                </h2>
                <p className="mt-1 text-xs text-slate-600">
                  Brands post product storytelling briefs and creators send
                  deliverable pitches.
                </p>
              </div>
              {canCreateCollabBrief && (
                <button
                  type="button"
                  onClick={() => setBriefModalOpen((p) => !p)}
                  className="inline-flex min-h-[40px] items-center gap-1.5 self-start rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>
                    {briefModalOpen ? 'Close brief form' : 'Post collaboration brief'}
                  </span>
                </button>
              )}
            </div>

            {briefModalOpen && (
              <form
                onSubmit={handleCreateBrief}
                className="rounded-xl border border-slate-200 bg-slate-50/70 p-5 space-y-4"
              >
                {briefError && (
                  <p className="text-xs text-rose-700 font-medium">{briefError}</p>
                )}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="collab-brief-title"
                      className="block text-xs font-medium text-slate-700 mb-1"
                    >
                      Campaign title
                    </label>
                    <input
                      id="collab-brief-title"
                      type="text"
                      value={briefTitle}
                      onChange={(e) => setBriefTitle(e.target.value)}
                      placeholder="e.g., Festive Tableware Lookbook & Unboxing"
                      className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="collab-brief-cat"
                      className="block text-xs font-medium text-slate-700 mb-1"
                    >
                      Category
                    </label>
                    <input
                      id="collab-brief-cat"
                      type="text"
                      value={briefCategory}
                      onChange={(e) => setBriefCategory(e.target.value)}
                      className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="collab-brief-comp"
                      className="block text-xs font-medium text-slate-700 mb-1"
                    >
                      Compensation / Sample terms
                    </label>
                    <input
                      id="collab-brief-comp"
                      type="text"
                      value={briefComp}
                      onChange={(e) => setBriefComp(e.target.value)}
                      placeholder="e.g., ₹15,000 + product kit"
                      className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="collab-brief-deliv"
                      className="block text-xs font-medium text-slate-700 mb-1"
                    >
                      Deliverables
                    </label>
                    <input
                      id="collab-brief-deliv"
                      type="text"
                      value={briefDeliverables}
                      onChange={(e) => setBriefDeliverables(e.target.value)}
                      placeholder="e.g., 2 short product reels + 4 photos"
                      className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="collab-brief-niche"
                      className="block text-xs font-medium text-slate-700 mb-1"
                    >
                      Preferred creator niche
                    </label>
                    <input
                      id="collab-brief-niche"
                      type="text"
                      value={briefNiche}
                      onChange={(e) => setBriefNiche(e.target.value)}
                      placeholder="e.g., Home & Lifestyle"
                      className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="inline-flex min-h-[38px] items-center rounded-lg bg-emerald-700 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                >
                  Publish brief
                </button>
              </form>
            )}

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {collaborationOpportunities.map((opp) => (
                <article
                  key={opp.id}
                  className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <p className="text-xs text-slate-500">
                      {opp.brand_name} · {GROWVIA_ROLE_LABELS[opp.brand_role]} ·{' '}
                      {opp.location}
                    </p>
                    <h3 className="text-base font-semibold text-slate-900">
                      {opp.title}
                    </h3>
                    <dl className="space-y-1 text-xs text-slate-600 pt-1">
                      <div>
                        <dt className="inline font-medium text-slate-800">
                          Deliverables:{' '}
                        </dt>
                        <dd className="inline">{opp.deliverables}</dd>
                      </div>
                      <div>
                        <dt className="inline font-medium text-slate-800">
                          Compensation:{' '}
                        </dt>
                        <dd className="inline text-emerald-800 font-semibold">
                          {opp.compensation}
                        </dd>
                      </div>
                      <div>
                        <dt className="inline font-medium text-slate-800">
                          Creator Niche:{' '}
                        </dt>
                        <dd className="inline">{opp.preferred_creator_niche}</dd>
                      </div>
                    </dl>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                    <button
                      type="button"
                      onClick={() => {
                        setPitchTarget(opp);
                        setPitchDeliverables(opp.deliverables);
                        setPitchError(null);
                      }}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap"
                    >
                      <Handshake className="h-3.5 w-3.5" />
                      <span>Send collaboration pitch</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        startOrOpenConversation({
                          counterparty_id: opp.owner_id,
                          counterparty_name: opp.brand_name,
                          counterparty_role: opp.brand_role,
                          counterparty_location: opp.location,
                          subject: `Collaboration inquiry: ${opp.title}`,
                          sender_role: activeRole,
                        });
                        onNavigate('messages');
                      }}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap"
                    >
                      <MessageSquare className="h-3.5 w-3.5" />
                      <span>Message brand</span>
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </section>

          {/* Pitch Drawer / Inline Form */}
          {pitchTarget && (
            <form
              onSubmit={handleSendPitch}
              className="rounded-2xl border border-emerald-700 bg-white p-6 space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-emerald-700">
                    Pitching {pitchTarget.brand_name}
                  </p>
                  <h3 className="text-base font-semibold text-slate-900">
                    {pitchTarget.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setPitchTarget(null)}
                  className="text-xs font-medium text-slate-500 hover:text-slate-900"
                >
                  Close
                </button>
              </div>
              {pitchError && (
                <p className="text-xs text-rose-700 font-medium">{pitchError}</p>
              )}
              <div>
                <label
                  htmlFor="collab-pitch-deliv"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Proposed deliverables
                </label>
                <input
                  id="collab-pitch-deliv"
                  type="text"
                  value={pitchDeliverables}
                  onChange={(e) => setPitchDeliverables(e.target.value)}
                  className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
                />
              </div>
              <div>
                <label
                  htmlFor="collab-pitch-msg"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Pitch message
                </label>
                <textarea
                  id="collab-pitch-msg"
                  rows={3}
                  value={pitchMessage}
                  onChange={(e) => setPitchMessage(e.target.value)}
                  placeholder="Share your relevant product work, audience fit, and timeline..."
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
              >
                <Send className="h-3.5 w-3.5" />
                <span>Submit collaboration request</span>
              </button>
            </form>
          )}

          {/* Collaboration Requests Tracker */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 space-y-4">
            <h2 className="text-base font-semibold text-slate-900">
              Collaboration Requests ({collaborationRequests.length})
            </h2>
            <div className="space-y-3">
              {collaborationRequests.map((req) => (
                <article
                  key={req.id}
                  className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 space-y-2.5"
                >
                  <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="text-xs text-slate-500">
                        {req.brand_name} · Creator: {req.creator_name}
                      </p>
                      <h3 className="text-sm font-semibold text-slate-900">
                        {req.opportunity_title}
                      </h3>
                    </div>
                    <span
                      className={`text-xs font-semibold capitalize ${
                        req.status === 'accepted'
                          ? 'text-emerald-800'
                          : req.status === 'declined'
                            ? 'text-rose-700'
                            : 'text-amber-800'
                      }`}
                    >
                      Status: {req.status}
                    </span>
                  </div>
                  <p className="text-xs text-slate-700">“{req.pitch_message}”</p>
                  <p className="text-xs text-slate-500">
                    Deliverables: {req.proposed_deliverables}
                  </p>
                  {req.response_note && (
                    <p className="text-xs text-slate-600">
                      Response: {req.response_note}
                    </p>
                  )}
                  {req.status === 'pending' && canCreateCollabBrief && (
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() =>
                          respondCollaborationRequest({
                            requestId: req.id,
                            status: 'accepted',
                          })
                        }
                        className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-800"
                      >
                        <Check className="h-3.5 w-3.5" />
                        <span>Accept brief</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          respondCollaborationRequest({
                            requestId: req.id,
                            status: 'declined',
                          })
                        }
                        className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <X className="h-3.5 w-3.5" />
                        <span>Decline</span>
                      </button>
                    </div>
                  )}
                </article>
              ))}
            </div>
          </section>
        </div>
      ) : (
        /* Feed Posts List */
        <div className="space-y-6">
          {filteredPosts.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
              {tab === 'partners'
                ? 'You have not added any Partners in this view yet. Click "Add Partner" on any business post to follow their updates.'
                : 'No updates match this filter yet.'}
            </div>
          ) : (
            filteredPosts.map((post) => {
              const partnerKey = post.business_id ?? post.id;
              const isPartnered = partneredBusinessIds.includes(partnerKey);
              const isReviewOpen = openReviewPostId === post.id;

              return (
                <article
                  key={post.id}
                  className="overflow-hidden rounded-2xl border border-slate-200 bg-white"
                >
                  <div className="grid grid-cols-1 lg:grid-cols-12">
                    {post.image_url && (
                      <div className="lg:col-span-4 bg-slate-100">
                        <img
                          src={post.image_url}
                          alt={post.title}
                          className="h-56 w-full object-cover lg:h-full"
                        />
                      </div>
                    )}

                    <div
                      className={`p-6 space-y-4 ${
                        post.image_url ? 'lg:col-span-8' : 'lg:col-span-12'
                      }`}
                    >
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div className="space-y-1">
                          <p className="text-xs text-slate-500">
                            {POST_TYPE_LABELS[post.post_type]} ·{' '}
                            {GROWVIA_ROLE_LABELS[post.author_role]} ·{' '}
                            {post.location} · {formatPostDate(post.created_at)}
                          </p>
                          <p className="text-sm font-semibold text-emerald-800">
                            {post.business_name}
                          </p>
                          <h2 className="text-lg font-bold tracking-tight text-slate-900">
                            {post.title}
                          </h2>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            togglePartner(partnerKey, post.business_name)
                          }
                          aria-pressed={isPartnered}
                          className={`inline-flex min-h-[38px] items-center gap-1.5 self-start rounded-lg border px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 tabular-nums transition-colors ${
                            isPartnered
                              ? 'border-emerald-700 bg-emerald-50 text-emerald-900'
                              : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                          }`}
                        >
                          {isPartnered ? (
                            <UserCheck className="h-3.5 w-3.5 text-emerald-700" />
                          ) : (
                            <UserPlus className="h-3.5 w-3.5" />
                          )}
                          <span>
                            {isPartnered ? 'Partnered' : 'Add Partner'} ·{' '}
                            {post.partners_count} Partners
                          </span>
                        </button>
                      </div>

                      <p className="text-sm leading-relaxed text-slate-700">
                        {post.body}
                      </p>

                      {(post.offer_badge || post.linked_product_name) && (
                        <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-xs text-slate-700 space-y-1">
                          {post.offer_badge && (
                            <p className="font-semibold text-emerald-900">
                              Offer Highlight: {post.offer_badge}
                            </p>
                          )}
                          {post.linked_product_name && (
                            <p>Featured item: {post.linked_product_name}</p>
                          )}
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setOpenReviewPostId(isReviewOpen ? null : post.id);
                              setReviewError(null);
                            }}
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 tabular-nums whitespace-nowrap"
                          >
                            <Star className="h-3.5 w-3.5 text-amber-600" />
                            <span>
                              Reviews ({post.reviews.length})
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              startOrOpenConversation({
                                counterparty_id: partnerKey,
                                counterparty_name: post.business_name,
                                counterparty_role: post.author_role,
                                counterparty_location: post.location,
                                subject: `Regarding: ${post.title}`,
                                sender_role: activeRole,
                              });
                              onNavigate('messages');
                            }}
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap"
                          >
                            <MessageSquare className="h-3.5 w-3.5" />
                            <span>Message business</span>
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => onNavigate('discover')}
                          className="text-xs font-semibold text-emerald-800 hover:underline whitespace-nowrap"
                        >
                          Explore in Discover
                        </button>
                      </div>

                      {/* Reviews Drawer */}
                      {isReviewOpen && (
                        <div className="border-t border-slate-200 pt-4 space-y-4">
                          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                            Partner &amp; Buyer Reviews
                          </h3>

                          <form
                            onSubmit={(e) => handleAddReview(post.id, e)}
                            className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3"
                          >
                            {reviewError && (
                              <p className="text-xs text-rose-700 font-medium">
                                {reviewError}
                              </p>
                            )}
                            <div className="flex flex-wrap items-center gap-3">
                              <label
                                htmlFor={`review-rating-${post.id}`}
                                className="text-xs font-medium text-slate-700"
                              >
                                Rating
                              </label>
                              <select
                                id={`review-rating-${post.id}`}
                                value={reviewRating}
                                onChange={(e) =>
                                  setReviewRating(Number(e.target.value))
                                }
                                className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-900"
                              >
                                <option value={5}>5 / 5 — Excellent</option>
                                <option value={4}>4 / 5 — Reliable</option>
                                <option value={3}>3 / 5 — Good</option>
                                <option value={2}>2 / 5 — Fair</option>
                                <option value={1}>1 / 5 — Needs work</option>
                              </select>
                            </div>
                            <div className="flex flex-col gap-2 sm:flex-row">
                              <input
                                type="text"
                                value={reviewText}
                                onChange={(e) => setReviewText(e.target.value)}
                                placeholder="Write a business or product review..."
                                aria-label="Write a review"
                                className="h-10 flex-1 rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900"
                              />
                              <button
                                type="submit"
                                className="inline-flex min-h-[40px] items-center justify-center rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap"
                              >
                                Post Review
                              </button>
                            </div>
                          </form>

                          {post.reviews.length === 0 ? (
                            <p className="text-xs text-slate-500">
                              No reviews yet. Be the first partner to leave a
                              review.
                            </p>
                          ) : (
                            <ul className="space-y-2.5">
                              {post.reviews.map((rev) => (
                                <li
                                  key={rev.id}
                                  className="rounded-xl border border-slate-200 bg-white p-3.5 text-xs space-y-1"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-semibold text-slate-900">
                                      {rev.author_name} ·{' '}
                                      <span className="font-normal text-slate-500">
                                        {GROWVIA_ROLE_LABELS[rev.author_role]}
                                      </span>
                                    </span>
                                    <span className="font-semibold text-amber-700 tabular-nums">
                                      {rev.rating}/5 ★
                                    </span>
                                  </div>
                                  <p className="text-slate-700 leading-relaxed">
                                    {rev.text}
                                  </p>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
