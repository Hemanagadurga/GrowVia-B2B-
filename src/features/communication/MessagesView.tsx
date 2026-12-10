import { type FormEvent, useMemo, useState } from 'react';
import {
  ArrowLeft,
  MessageSquare,
  Plus,
  Search,
  Send,
} from 'lucide-react';
import { type GrowviaRole, parseGrowviaRole } from '../../types/growvia';
import { useGrowviaApp } from '../app-state/GrowviaAppContext';
import { useAuth } from '../auth/AuthContext';
import { useDemoMarketplace } from '../marketplace/DemoMarketplaceContext';
import { GROWVIA_ROLE_LABELS } from '../onboarding/activityDefinitions';

function formatMessageTime(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return 'Now';
  return parsed.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function MessagesView() {
  const { profile } = useAuth();
  const { discoverSuppliers } = useDemoMarketplace();
  const {
    conversations,
    activeThreadId,
    setActiveThreadId,
    startOrOpenConversation,
    sendThreadMessage,
    markThreadRead,
  } = useGrowviaApp();

  const activeRole: GrowviaRole =
    parseGrowviaRole(profile?.active_role) ?? 'retailer';

  const [searchQuery, setSearchQuery] = useState('');
  const [composerText, setComposerText] = useState('');
  const [composerError, setComposerError] = useState<string | null>(null);
  const [mobileShowChat, setMobileShowChat] = useState(false);
  const [newChatOpen, setNewChatOpen] = useState(false);
  const [newRecipientId, setNewRecipientId] = useState(
    discoverSuppliers[0]?.id ?? ''
  );
  const [newSubject, setNewSubject] = useState('');
  const [newInitialMessage, setNewInitialMessage] = useState('');

  const filteredConversations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter(
      (c) =>
        c.counterparty_name.toLowerCase().includes(q) ||
        c.subject.toLowerCase().includes(q) ||
        c.counterparty_location.toLowerCase().includes(q)
    );
  }, [conversations, searchQuery]);

  const activeThread =
    conversations.find((c) => c.id === activeThreadId) ??
    filteredConversations[0] ??
    null;

  function handleSelectThread(id: string) {
    setActiveThreadId(id);
    markThreadRead(id);
    setComposerError(null);
    setMobileShowChat(true);
  }

  function handleSend(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!activeThread) return;
    setComposerError(null);
    const res = sendThreadMessage({
      threadId: activeThread.id,
      body: composerText,
      sender_role: activeRole,
    });
    if (!res.ok) {
      setComposerError(res.errorMessage ?? 'Unable to send message.');
      return;
    }
    setComposerText('');
  }

  function handleStartNewChat(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const supplier = discoverSuppliers.find((s) => s.id === newRecipientId);
    if (!supplier) return;
    const threadId = startOrOpenConversation({
      counterparty_id: supplier.id,
      counterparty_name: supplier.business_name,
      counterparty_role: 'wholesaler',
      counterparty_location: supplier.location,
      subject: newSubject.trim() || `Trade inquiry for ${supplier.business_name}`,
      initial_message: newInitialMessage,
      sender_role: activeRole,
    });
    setActiveThreadId(threadId);
    setMobileShowChat(true);
    setNewChatOpen(false);
    setNewSubject('');
    setNewInitialMessage('');
  }

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        {/* Header Bar */}
        <div className="flex flex-col gap-3 border-b border-slate-200 px-5 sm:px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-medium text-emerald-700">
              Direct B2B &amp; Storefront Inquiries
            </p>
            <h1 className="text-xl font-bold tracking-tight text-slate-900">
              Messages &amp; Trade Conversations
            </h1>
          </div>

          <button
            type="button"
            onClick={() => setNewChatOpen((p) => !p)}
            className="inline-flex min-h-[40px] items-center gap-1.5 self-start rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{newChatOpen ? 'Close new message' : 'New inquiry'}</span>
          </button>
        </div>

        {newChatOpen && (
          <form
            onSubmit={handleStartNewChat}
            className="border-b border-slate-200 bg-slate-50/70 p-5 sm:p-6 space-y-4"
          >
            <h2 className="text-sm font-semibold text-slate-900">
              Start a conversation with a supplier
            </h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="new-chat-supplier"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Business recipient
                </label>
                <select
                  id="new-chat-supplier"
                  value={newRecipientId}
                  onChange={(e) => setNewRecipientId(e.target.value)}
                  className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900"
                >
                  {discoverSuppliers.map((sup) => (
                    <option key={sup.id} value={sup.id}>
                      {sup.business_name} ({sup.location})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="new-chat-subject"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Subject
                </label>
                <input
                  id="new-chat-subject"
                  type="text"
                  value={newSubject}
                  onChange={(e) => setNewSubject(e.target.value)}
                  placeholder="e.g., Sample order & lead time inquiry"
                  className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900"
                />
              </div>
              <div className="sm:col-span-2">
                <label
                  htmlFor="new-chat-body"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Initial message
                </label>
                <input
                  id="new-chat-body"
                  type="text"
                  value={newInitialMessage}
                  onChange={(e) => setNewInitialMessage(e.target.value)}
                  placeholder="Write your question..."
                  className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900"
                />
              </div>
            </div>
            <button
              type="submit"
              className="inline-flex min-h-[38px] items-center rounded-lg bg-emerald-700 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
            >
              Open conversation
            </button>
          </form>
        )}

        {/* Split Pane (Responsive Mobile List/Chat Toggle) */}
        <div className="grid grid-cols-1 md:grid-cols-12 min-h-[520px]">
          {/* Thread List */}
          <aside
            className={`${
              mobileShowChat && activeThread ? 'hidden md:flex' : 'flex'
            } md:col-span-5 lg:col-span-4 border-b md:border-b-0 md:border-r border-slate-200 flex-col`}
          >
            <div className="p-3 border-b border-slate-200">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search conversations..."
                  aria-label="Search conversations"
                  className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-3 text-xs text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div className="divide-y divide-slate-100 overflow-y-auto flex-1">
              {filteredConversations.length === 0 ? (
                <p className="p-6 text-xs text-slate-500 text-center">
                  No matching conversations.
                </p>
              ) : (
                filteredConversations.map((thread) => {
                  const selected = activeThread?.id === thread.id;
                  const lastMsg = thread.messages[thread.messages.length - 1];
                  return (
                    <button
                      key={thread.id}
                      type="button"
                      onClick={() => handleSelectThread(thread.id)}
                      className={`w-full p-4 text-left transition-colors ${
                        selected
                          ? 'bg-emerald-50/70'
                          : 'bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-xs font-semibold text-slate-900 truncate">
                          {thread.counterparty_name}
                        </p>
                        {thread.unread_count > 0 && (
                          <span className="text-[11px] font-bold text-emerald-800 tabular-nums shrink-0">
                            {thread.unread_count} new
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        {GROWVIA_ROLE_LABELS[thread.counterparty_role]} ·{' '}
                        {thread.counterparty_location}
                      </p>
                      <p className="mt-1 text-xs font-medium text-slate-800 truncate">
                        {thread.subject}
                      </p>
                      {lastMsg && (
                        <p className="mt-0.5 text-xs text-slate-500 truncate">
                          {lastMsg.body}
                        </p>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </aside>

          {/* Active Thread */}
          <div
            className={`${
              mobileShowChat && activeThread ? 'flex' : 'hidden md:flex'
            } md:col-span-7 lg:col-span-8 flex-col justify-between bg-slate-50/40`}
          >
            {!activeThread ? (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-2">
                <MessageSquare className="h-8 w-8 text-slate-400" />
                <p className="text-sm font-semibold text-slate-900">
                  Select a conversation
                </p>
                <p className="text-xs text-slate-500">
                  Choose a thread from the left or start a new business inquiry.
                </p>
              </div>
            ) : (
              <>
                <div className="border-b border-slate-200 bg-white px-5 sm:px-6 py-4 flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setMobileShowChat(false)}
                    className="md:hidden inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 shrink-0"
                    aria-label="Back to conversations list"
                  >
                    <ArrowLeft className="h-4 w-4" />
                  </button>
                  <div className="min-w-0">
                    <p className="text-xs text-slate-500 truncate">
                      {GROWVIA_ROLE_LABELS[activeThread.counterparty_role]} ·{' '}
                      {activeThread.counterparty_location}
                    </p>
                    <h2 className="text-sm font-bold text-slate-900 truncate">
                      {activeThread.counterparty_name}
                    </h2>
                    <p className="text-xs text-slate-600 truncate">
                      {activeThread.subject}
                    </p>
                  </div>
                </div>

                <div className="flex-1 space-y-3 overflow-y-auto p-5 sm:p-6">
                  {activeThread.messages.length === 0 ? (
                    <p className="text-xs text-slate-500 text-center py-8">
                      No messages in this thread yet. Write your first message
                      below.
                    </p>
                  ) : (
                    activeThread.messages.map((msg) => (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${
                          msg.is_own ? 'items-end' : 'items-start'
                        }`}
                      >
                        <div
                          className={`max-w-lg rounded-2xl px-4 py-3 text-xs leading-relaxed ${
                            msg.is_own
                              ? 'bg-emerald-700 text-white'
                              : 'border border-slate-200 bg-white text-slate-800'
                          }`}
                        >
                          <p className="font-semibold opacity-90 mb-1">
                            {msg.sender_name} ·{' '}
                            <span className="font-normal tabular-nums">
                              {formatMessageTime(msg.sent_at)}
                            </span>
                          </p>
                          <p>{msg.body}</p>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <form
                  onSubmit={handleSend}
                  className="border-t border-slate-200 bg-white p-4 space-y-2"
                >
                  {composerError && (
                    <p className="text-xs text-rose-700">{composerError}</p>
                  )}
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={composerText}
                      onChange={(e) => setComposerText(e.target.value)}
                      placeholder={`Reply to ${activeThread.counterparty_name}...`}
                      aria-label="Message reply"
                      className="h-11 flex-1 rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                    />
                    <button
                      type="submit"
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap"
                    >
                      <Send className="h-3.5 w-3.5" />
                      <span>Send</span>
                    </button>
                  </div>
                </form>
              </>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
