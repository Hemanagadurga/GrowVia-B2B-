import { type FormEvent, useMemo, useState } from 'react';
import {
  AlertCircle,
  Camera,
  Check,
  CheckCircle2,
  Handshake,
  Image as ImageIcon,
  MessageSquare,
  Plus,
  Search,
  Send,
  Share2,
  Sparkles,
  Star,
  Tag,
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
  offer: 'Offer & Deal',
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

function getInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return 'GV';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0] ?? ''}${words[1][0] ?? ''}`.toUpperCase();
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
  const [searchQuery, setSearchQuery] = useState('');
  const [composerOpen, setComposerOpen] = useState(false);
  const [postType, setPostType] = useState<FeedPostType>('promotion');
  const [postTitle, setPostTitle] = useState('');
  const [postBody, setPostBody] = useState('');
  const [postBadge, setPostBadge] = useState('');
  const [postProduct, setPostProduct] = useState('');
  const [postPhotoDataUrl, setPostPhotoDataUrl] = useState<string | null>(null);
  const [composerError, setComposerError] = useState<string | null>(null);
  const [composerSuccess, setComposerSuccess] = useState<string | null>(null);

  // Story-like Active Offer spotlight modal
  const [spotlightPost, setSpotlightPost] = useState<FeedPost | null>(null);
  const [copiedPostId, setCopiedPostId] = useState<string | null>(null);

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

  const offerHighlights = useMemo(
    () =>
      feedPosts.filter(
        (p) => p.post_type === 'offer' || p.post_type === 'promotion' || Boolean(p.offer_badge)
      ),
    [feedPosts]
  );

  const filteredPosts = useMemo<FeedPost[]>(() => {
    const q = searchQuery.trim().toLowerCase();
    return feedPosts.filter((p) => {
      if (tab === 'promotion' && p.post_type !== 'promotion') return false;
      if (tab === 'offer' && p.post_type !== 'offer') return false;
      if (tab === 'partners') {
        const key = p.business_id ?? p.id;
        if (!partneredBusinessIds.includes(key)) return false;
      }
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.body.toLowerCase().includes(q) ||
        p.business_name.toLowerCase().includes(q) ||
        (p.linked_product_name ?? '').toLowerCase().includes(q) ||
        (p.offer_badge ?? '').toLowerCase().includes(q)
      );
    });
  }, [feedPosts, partneredBusinessIds, searchQuery, tab]);

  async function handleSharePost(post: FeedPost) {
    const shareText = `${post.business_name}: ${post.title}`;
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(
          `${shareText} — ${window.location.origin}`
        );
      }
    } catch {
      // Clipboard may be restricted in iframe previews; still provide inline confirmation
    }
    setCopiedPostId(post.id);
    window.setTimeout(() => {
      setCopiedPostId((curr) => (curr === post.id ? null : curr));
    }, 2000);
  }

  function handleFeedPhotoPick(file: File | null) {
    if (!file) {
      setPostPhotoDataUrl(null);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPostPhotoDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  }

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
      image_url: postPhotoDataUrl,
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
    setPostPhotoDataUrl(null);
    setComposerOpen(false);
    setComposerSuccess('Published to the Growvia Feed.');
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
      {/* Top Feed Header + Active Offers Highlight Strip */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-7 space-y-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
              Affordable Promotion &amp; Business Feed
            </p>
            <h1 className="mt-1 text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
              Product Posts, Offers &amp; Partner Updates
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Promote products, announce deals without expensive ads, collect
              customer reviews, and collaborate with creators from your phone.
            </p>
          </div>

          {canPublishBusinessPosts && (
            <button
              type="button"
              onClick={() => {
                setComposerError(null);
                setComposerOpen((prev) => !prev);
              }}
              className="inline-flex min-h-[44px] sm:min-h-[40px] items-center justify-center gap-1.5 self-start rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              <span>{composerOpen ? 'Close composer' : 'Create Offer'}</span>
            </button>
          )}
        </div>

        {/* Active Offers & Promotions Horizontal Strip */}
        {offerHighlights.length > 0 && (
          <div className="space-y-2.5 border-t border-slate-200 pt-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                <Tag className="h-3.5 w-3.5 text-emerald-700" />
                <span>Active Offers &amp; Promotions</span>
              </div>
              <span className="text-[11px] text-slate-500 tabular-nums">
                {offerHighlights.length} live highlights
              </span>
            </div>

            <div className="no-scrollbar flex gap-3 overflow-x-auto pb-1">
              {offerHighlights.map((offer) => (
                <button
                  key={`highlight-${offer.id}`}
                  type="button"
                  onClick={() => setSpotlightPost(offer)}
                  className="group flex w-60 shrink-0 items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 text-left transition-colors hover:border-emerald-400 hover:bg-emerald-50/40"
                >
                  <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg border-2 border-emerald-600/80 bg-white flex items-center justify-center">
                    {offer.image_url ? (
                      <img
                        src={offer.image_url}
                        alt={offer.business_name}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <span className="text-xs font-bold text-emerald-900">
                        {getInitials(offer.business_name)}
                      </span>
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-[11px] font-semibold text-emerald-800">
                      {offer.business_name}
                    </p>
                    <p className="truncate text-xs font-semibold text-slate-900">
                      {offer.offer_badge || offer.title}
                    </p>
                    <p className="truncate text-[11px] text-slate-500">
                      {offer.location}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Filter Chips + Search */}
        <div className="flex flex-col gap-3 border-t border-slate-200 pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div
            role="tablist"
            aria-label="Business Feed filters"
            className="no-scrollbar flex gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0"
          >
            {(
              [
                { id: 'all', label: `All (${feedPosts.length})` },
                { id: 'promotion', label: 'Promotions' },
                { id: 'offer', label: 'Offers' },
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
                  className={`min-h-[40px] shrink-0 rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap tabular-nums ${
                    active
                      ? 'border-emerald-700 bg-emerald-700 text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          {tab !== 'collaborations' && (
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter feed posts..."
                aria-label="Filter feed posts"
                className="h-11 sm:h-9 w-full rounded-xl sm:rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:bg-white focus:outline-none"
              />
            </div>
          )}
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

        {/* Inline Post Composer */}
        {composerOpen && (
          <form
            onSubmit={handleCreatePost}
            noValidate
            className="rounded-xl border border-slate-200 bg-slate-50/70 p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">
                Share Business Update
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
                  className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
                >
                  <option value="promotion">Product Promotion</option>
                  <option value="offer">Offer &amp; Deal</option>
                  <option value="update">Business Update</option>
                  <option value="collaboration">Collaboration Opportunity</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="growth-post-badge"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Offer or discount note (optional)
                </label>
                <input
                  id="growth-post-badge"
                  type="text"
                  value={postBadge}
                  onChange={(e) => setPostBadge(e.target.value)}
                  placeholder="e.g., 10% early-order rebate · Min 50 units"
                  className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900"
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
                  placeholder="Announce a new product launch, trade slab, or offer..."
                  className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900"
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
                  className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900"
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
                  placeholder="Share availability timelines, offer validity, or partner perks..."
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900"
                />
              </div>

              <div className="sm:col-span-2 space-y-2.5">
                <p className="text-xs font-medium text-slate-700">
                  Attach product photo (optional)
                </p>
                <div className="grid grid-cols-2 gap-2.5 max-w-md">
                  <label className="flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-emerald-700 bg-emerald-700 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-800">
                    <Camera className="h-4 w-4" />
                    <span>Take Photo</span>
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      onChange={(e) => {
                        handleFeedPhotoPick(e.target.files?.[0] ?? null);
                        e.target.value = '';
                      }}
                      className="sr-only"
                    />
                  </label>
                  <label className="flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100">
                    <ImageIcon className="h-4 w-4 text-emerald-700" />
                    <span>Gallery</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      onChange={(e) => {
                        handleFeedPhotoPick(e.target.files?.[0] ?? null);
                        e.target.value = '';
                      }}
                      className="sr-only"
                    />
                  </label>
                </div>
                {postPhotoDataUrl && (
                  <div className="relative overflow-hidden rounded-xl border border-emerald-200 bg-white max-w-md">
                    <img
                      src={postPhotoDataUrl}
                      alt="Attached post preview"
                      className="aspect-[16/9] max-h-40 w-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setPostPhotoDataUrl(null)}
                      aria-label="Remove attached photo"
                      className="absolute right-2 top-2 flex h-9 w-9 items-center justify-center rounded-lg bg-slate-900/75 text-white"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="submit"
                className="flex min-h-[44px] sm:min-h-[40px] items-center gap-1.5 rounded-xl bg-emerald-700 px-5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap"
              >
                <Send className="h-3.5 w-3.5" />
                <span>Share Business Update</span>
              </button>
              <button
                type="button"
                onClick={() => setComposerOpen(false)}
                className="flex min-h-[44px] sm:min-h-[40px] items-center rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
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
          <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-7 space-y-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-lg font-bold tracking-tight text-slate-900">
                  Open Collaboration Briefs
                </h2>
                <p className="mt-1 text-xs text-slate-600">
                  Brands post product storytelling briefs and creators submit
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
          <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-7 space-y-4">
            <h2 className="text-base font-semibold text-slate-900 tabular-nums">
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
        <div className="space-y-5">
          {filteredPosts.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
              {tab === 'partners'
                ? 'No partner updates here yet. Click "Add Partner" on any business post to follow their updates.'
                : 'No feed updates match your current filter.'}
            </div>
          ) : (
            filteredPosts.map((post) => {
              const partnerKey = post.business_id ?? post.id;
              const isPartnered = partneredBusinessIds.includes(partnerKey);
              const isReviewOpen = openReviewPostId === post.id;
              const isCopied = copiedPostId === post.id;

              return (
                <article
                  key={post.id}
                  className="overflow-hidden rounded-2xl border border-slate-200 bg-white"
                >
                  <div className="grid grid-cols-1 lg:grid-cols-12">
                    {post.image_url && (
                      <div className="lg:col-span-4 bg-slate-100 aspect-[4/3] lg:aspect-auto">
                        <img
                          src={post.image_url}
                          alt={post.title}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                      </div>
                    )}

                    <div
                      className={`p-5 sm:p-6 space-y-4 ${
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
                          className={`inline-flex min-h-[36px] items-center gap-1.5 self-start rounded-lg border px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 tabular-nums transition-colors ${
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
                            {post.partners_count}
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

                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setOpenReviewPostId(isReviewOpen ? null : post.id);
                              setReviewError(null);
                            }}
                            className="inline-flex min-h-[40px] sm:min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 tabular-nums whitespace-nowrap"
                          >
                            <Star className="h-3.5 w-3.5 text-amber-600" />
                            <span>Reviews ({post.reviews.length})</span>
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
                            className="inline-flex min-h-[40px] sm:min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap"
                          >
                            <MessageSquare className="h-3.5 w-3.5" />
                            <span>Send Enquiry</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => void handleSharePost(post)}
                            className="inline-flex min-h-[40px] sm:min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                          >
                            {isCopied ? (
                              <Check className="h-3.5 w-3.5 text-emerald-700" />
                            ) : (
                              <Share2 className="h-3.5 w-3.5" />
                            )}
                            <span>{isCopied ? 'Copied' : 'Share'}</span>
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => onNavigate('discover')}
                          className="min-h-[40px] sm:min-h-0 text-xs font-semibold text-emerald-800 hover:underline whitespace-nowrap"
                        >
                          Explore catalog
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

      {/* Offer / Promotion Spotlight Modal */}
      {spotlightPost && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={spotlightPost.title}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          onClick={() => setSpotlightPost(null)}
        >
          <div
            className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            {spotlightPost.image_url && (
              <div className="aspect-[16/9] w-full bg-slate-100">
                <img
                  src={spotlightPost.image_url}
                  alt={spotlightPost.title}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              </div>
            )}
            <div className="p-6 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-emerald-800">
                    {spotlightPost.business_name} · {spotlightPost.location}
                  </p>
                  <h2 className="mt-1 text-lg font-bold text-slate-900">
                    {spotlightPost.title}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setSpotlightPost(null)}
                  aria-label="Close offer highlight"
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {spotlightPost.offer_badge && (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-950">
                  {spotlightPost.offer_badge}
                </div>
              )}

              <p className="text-sm leading-relaxed text-slate-700">
                {spotlightPost.body}
              </p>

              {spotlightPost.linked_product_name && (
                <p className="text-xs text-slate-600">
                  Featured product:{' '}
                  <span className="font-semibold text-slate-900">
                    {spotlightPost.linked_product_name}
                  </span>
                </p>
              )}

              <div className="flex flex-wrap items-center gap-2 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    const key = spotlightPost.business_id ?? spotlightPost.id;
                    startOrOpenConversation({
                      counterparty_id: key,
                      counterparty_name: spotlightPost.business_name,
                      counterparty_role: spotlightPost.author_role,
                      counterparty_location: spotlightPost.location,
                      subject: `Offer inquiry: ${spotlightPost.title}`,
                      sender_role: activeRole,
                    });
                    setSpotlightPost(null);
                    onNavigate('messages');
                  }}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
                >
                  <MessageSquare className="h-3.5 w-3.5" />
                  <span>Message business</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const key = spotlightPost.business_id ?? spotlightPost.id;
                    togglePartner(key, spotlightPost.business_name);
                  }}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  <span>
                    {partneredBusinessIds.includes(
                      spotlightPost.business_id ?? spotlightPost.id
                    )
                      ? 'Partnered'
                      : 'Add Partner'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
