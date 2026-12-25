import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bot, Check, Crown, MessageCircle, Pencil, Plus, Send, Square, Trash2, Wrench, X } from 'lucide-react';
import { AppDialog } from '@/components/ui/AppDialog';
import { hasActivePro } from '@/lib/subscription';
import { authQueryScope, syncAuthSession, useAuthStore } from '@/stores/useAuthStore';
import { chatApi, sendChat } from '../api/chatApi';
import type { ChatMessage, ChatQuota, ChatRoom } from '../api/chatApi';
import { ChatError } from '../api/stream';
import { relatedLinks } from '../api/relatedLinks';
import type { RelatedLink } from '../api/relatedLinks';
import { ChatMessageContent } from '../components/ChatMessageContent';
import { CHAT_MAX_MESSAGE_LENGTH, getChatCounterState } from '../utils/chatCounter';

const primary = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#0e9f90] px-5 text-sm font-bold text-white transition-colors hover:bg-[#0c8a7d] disabled:cursor-not-allowed disabled:opacity-50';
const secondary = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-bold text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50';
const suggestions = ['Apa itu Pancawara?', 'Jelaskan arti Saptawara', 'Apa yang dimaksud dengan wuku?'];
const progress: Record<string, string> = { processing: 'Memahami pertanyaan Anda…', searching: 'Mencari informasi Kalender Bali…', composing: 'Menyusun jawaban untuk Anda…' };
type DisplayMessage = Pick<ChatMessage, 'role' | 'content' | 'clarification_yes_no'> & { id: string; keterangan?: boolean; links?: RelatedLink[]; clarification?: boolean };

function messageText(error: unknown) { return error instanceof Error ? error.message : 'Sistem sedang mengalami masalah. Silakan coba lagi.'; }
function roomLabel(room: ChatRoom) {
  const custom = room.title?.trim();
  if (custom) return custom;
  const date = new Date(room.created_at);
  return Number.isNaN(date.getTime()) ? 'Percakapan' : `Percakapan ${new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'Asia/Makassar' }).format(date)}`;
}

function formatWitaDateTime(iso?: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'Asia/Makassar',
  }).format(date);
}

export default function ChatbotPage() {
  const session = useAuthStore();
  const { user, isAuthenticated } = session;
  const scope = authQueryScope(session);
  const isAdmin = Boolean(
    user && (user.role.trim().toLowerCase() === 'admin' || user.proSource === 'admin')
  );
  const canAccessChat = Boolean(user && (isAdmin || hasActivePro(user)));
  return <div className="space-y-4 pb-2">
    <header className="space-y-1">
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs font-semibold text-slate-400"><span>Wargabali</span><span>/</span><span>Layanan</span><span>/</span><span className="font-bold text-teal-700">Asisten Kalender Bali</span></nav>
      <h1 className="text-2xl font-extrabold tracking-tight text-[#0f172a] dark:text-slate-100 sm:text-3xl lg:text-4xl">Asisten Kalender Bali</h1>
      <p className="max-w-2xl text-xs font-medium leading-relaxed text-slate-500 dark:text-slate-400 sm:text-sm">Tanyakan istilah dan keterangan yang tersedia di Kalender Bali dengan bahasa sehari-hari.</p>
    </header>
    {!isAuthenticated || !user ? (
      <section className="rounded-2xl border border-slate-200/90 bg-white p-7 text-center shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <Bot className="mx-auto text-teal-600 dark:text-teal-400" size={32} />
        <h2 className="mt-3 text-lg font-extrabold text-slate-900 dark:text-slate-100">Masuk untuk menggunakan asisten</h2>
        <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          Asisten tersedia khusus untuk <strong>Member Pro</strong> aktif.
        </p>
        <Link className={`${primary} mt-5`} to="/login" state={{ from: { pathname: '/chatbot' } }}>Masuk ke akun</Link>
      </section>
    ) : !canAccessChat ? (
      <section className="rounded-2xl border border-slate-200/90 bg-white p-7 text-center shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-teal-200/70 bg-[#e6f7f5] text-[#0d9488] dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-400">
          <Crown size={26} />
        </div>
        <span className="mt-4 inline-flex items-center rounded-full border border-teal-200/70 bg-teal-50 px-3 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-teal-700 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-300">
          Khusus Member Pro
        </span>
        <h2 className="mt-3 text-lg font-extrabold text-slate-900 dark:text-slate-100">Akses Asisten AI Khusus Member Pro</h2>
        <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          Asisten AI Kalender Bali hanya tersedia untuk <strong>Member Pro</strong> aktif.
        </p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          <Link className={primary} to="/premium">Upgrade ke Paket Pro</Link>
        </div>
      </section>
    ) : (
      <ChatSession
        key={scope}
        scope={scope}
        isPro={user.isPro}
        proSource={user.proSource}
        premiumExpiresAt={user.premiumExpiresAt}
        isAdmin={isAdmin}
      />
    )}
  </div>;
}

function ChatSession({
  scope,
  isPro,
  proSource,
  premiumExpiresAt,
  isAdmin,
}: {
  scope: string;
  isPro?: boolean;
  proSource?: string;
  premiumExpiresAt?: string | null;
  isAdmin: boolean;
}) {
  const [rooms, setRooms] = useState<ChatRoom[]>([]);
  const [room, setRoom] = useState<number | null>(null);
  const [messages, setMessages] = useState<DisplayMessage[]>([]);
  const [pendingChoice, setPendingChoice] = useState<DisplayMessage | null>(null);
  const [quota, setQuota] = useState<ChatQuota | null>(null);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(true);
  const [roomLoading, setRoomLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [streamingText, setStreamingText] = useState('');
  const [error, setError] = useState('');
  const [errorCode, setErrorCode] = useState('');
  const [choiceNeedsHistory, setChoiceNeedsHistory] = useState(false);
  const [dismissedChoiceId, setDismissedChoiceId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ item: ChatRoom; trigger: HTMLButtonElement } | null>(null);
  const [deleteError, setDeleteError] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [editingRoomId, setEditingRoomId] = useState<number | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [renaming, setRenaming] = useState(false);
  const [clock, setClock] = useState(() => Date.now());
  const active = useRef(true);
  const newRoomButton = useRef<HTMLButtonElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const shouldAutoScrollRef = useRef(true);
  const streamBufferRef = useRef('');
  const streamRafRef = useRef<number | null>(null);
  const controller = useRef<AbortController | null>(null);
	const sending = useRef(false);
  const loadVersion = useRef(0);
  const isExpired = !isAdmin && !hasActivePro({ isPro, proSource, premiumExpiresAt }, clock);
  const counter = getChatCounterState(draft);
  const lastMessage = messages.at(-1);
  const requiresChoice = lastMessage?.role === 'assistant' && lastMessage.clarification_yes_no === true && lastMessage.id !== dismissedChoiceId;
  const visibleMessages = pendingChoice ? [...messages, pendingChoice] : messages;
  const isCurrentScope = () => authQueryScope(syncAuthSession()) === scope;

  function cancelStreamFrame() {
    if (streamRafRef.current !== null && typeof window !== 'undefined' && typeof window.cancelAnimationFrame === 'function') {
      window.cancelAnimationFrame(streamRafRef.current);
    }
    streamRafRef.current = null;
  }

  function clearStreaming() {
    cancelStreamFrame();
    streamBufferRef.current = '';
    setStreamingText('');
  }

  function appendStreamDelta(chunk: string) {
    if (!active.current || !chunk) return;
    if (streamBufferRef.current === '') {
      streamBufferRef.current = chunk;
      setStreamingText(chunk);
      return;
    }
    streamBufferRef.current += chunk;
    if (streamRafRef.current === null) {
      if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
        streamRafRef.current = window.requestAnimationFrame(() => {
          streamRafRef.current = null;
          if (active.current) setStreamingText(streamBufferRef.current);
        });
      } else {
        setStreamingText(streamBufferRef.current);
      }
    }
  }

  useEffect(() => {
    if (!shouldAutoScrollRef.current) return;
    const container = messagesContainerRef.current;
    if (streamingText && container) {
      container.scrollTop = container.scrollHeight;
      return;
    }
    if (typeof messagesEndRef.current?.scrollIntoView === 'function') {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, pendingChoice, busy, status, streamingText]);

  // Batalkan permintaan dan abaikan respons lama saat akun atau halaman berubah.
  useEffect(() => {
    active.current = true;
    void Promise.all([chatApi.rooms(), chatApi.quota()]).then(([items, balance]) => { if (active.current) { setRooms(items); setQuota(balance); setError(''); } }).catch((cause: unknown) => { if (active.current) setError(messageText(cause)); }).finally(() => { if (active.current) setLoading(false); });
    return () => { active.current = false; cancelStreamFrame(); controller.current?.abort(); };
  }, []);
  useEffect(() => {
    if (!premiumExpiresAt || isAdmin) return;
    const expires = Date.parse(premiumExpiresAt);
    if (!Number.isFinite(expires) || expires <= Date.now()) return;
    const timer = window.setTimeout(() => setClock(Date.now()), Math.min(expires - Date.now() + 50, 2147483647));
    return () => window.clearTimeout(timer);
  }, [premiumExpiresAt, isAdmin, clock]);
  useEffect(() => {
    if (!quota || quota.can_start || quota.unlimited || quota.dev_unlimited || !quota.resets_at) return;
    const reset = Date.parse(quota.resets_at);
    if (!Number.isFinite(reset)) return;
    let timer: number | undefined;
    const scheduleNext = () => {
      const remainingMs = reset - Date.now();
      if (remainingMs <= 0) return;
      if (remainingMs > 2147483647) {
        timer = window.setTimeout(scheduleNext, 2147483647);
        return;
      }
      // Setelah siklus 30 hari berakhir, ambil saldo baru tanpa menunggu pengguna mengirim pesan.
      timer = window.setTimeout(() => {
        void chatApi.quota().then(value => { if (active.current) setQuota(value); }).catch(() => { if (active.current) setError('Kuota belum dapat diperiksa. Silakan muat ulang.'); });
      }, remainingMs + 1000);
    };
    scheduleNext();
    return () => { if (timer !== undefined) window.clearTimeout(timer); };
  }, [quota]);

  async function refresh() {
    if (!isCurrentScope()) return;
    setLoading(true); setError(''); setErrorCode('');
    try { const [items, balance] = await Promise.all([chatApi.rooms(), chatApi.quota()]); if (active.current) { setRooms(items); setQuota(balance); } }
    catch (cause) { if (active.current) { setQuota(null); setError(messageText(cause)); } }
    finally { if (active.current) setLoading(false); }
  }
  async function openRoom(id: number) {
    if (busy || !isCurrentScope()) return;
    const version = ++loadVersion.current;
    clearStreaming();
    shouldAutoScrollRef.current = true;
    setRoom(id); setMessages([]); setPendingChoice(null); setRoomLoading(true); setError(''); setErrorCode('');
    try {
      const data = await chatApi.messages(id);
      if (active.current && version === loadVersion.current) {
        setMessages(data.map(m => ({ ...m, id: String(m.id), links: relatedLinks(m.references) })));
        setChoiceNeedsHistory(false);
      }
    }
    catch (cause) { if (active.current && version === loadVersion.current) setError(messageText(cause)); }
    finally { if (active.current && version === loadVersion.current) setRoomLoading(false); }
  }
  function newRoom() { if (busy) return; ++loadVersion.current; clearStreaming(); shouldAutoScrollRef.current = true; setRoom(null); setMessages([]); setPendingChoice(null); setRoomLoading(false); setError(''); setErrorCode(''); setDraft(''); setChoiceNeedsHistory(false); }
  function requestRoomDeletion(item: ChatRoom, trigger: HTMLButtonElement) {
    setDeleteError('');
    setDeleteTarget({ item, trigger });
  }
  function closeDeleteDialog() {
    if (!deleting) setDeleteTarget(null);
  }
  async function removeRoom() {
    if (!deleteTarget || deleting || busy || roomLoading || !isCurrentScope()) return;
    const { item } = deleteTarget;
    setDeleting(true);
    setDeleteError('');
    try {
      await chatApi.removeRoom(item.id);
      if (!active.current) return;
      setRooms(previous => previous.filter(value => value.id !== item.id));
      if (room === item.id) newRoom();
      setDeleteTarget(null);
      newRoomButton.current?.focus({ preventScroll: true });
    } catch (cause) {
      if (active.current) setDeleteError(messageText(cause));
    } finally {
      if (active.current) setDeleting(false);
    }
  }
  function startRename(item: ChatRoom) {
    setEditingRoomId(item.id);
    setEditTitle(roomLabel(item));
  }
  function cancelRename() {
    setEditingRoomId(null);
    setEditTitle('');
  }
  async function saveRename(id: number) {
    const trimmed = editTitle.trim();
    if (!trimmed || !isCurrentScope()) return;
    setRenaming(true);
    try {
      const updated = await chatApi.renameRoom(id, trimmed);
      if (active.current) {
        setRooms(previous => previous.map(r => r.id === id ? { ...r, title: updated.title || trimmed } : r));
        setEditingRoomId(null);
        setEditTitle('');
      }
    } catch (cause) {
      if (active.current) setError(messageText(cause));
    } finally {
      if (active.current) setRenaming(false);
    }
  }
  async function submit(value: string) {
    const message = value.trim();
    if (!message || sending.current || disabled) return;
    if (
      Array.from(value).length > CHAT_MAX_MESSAGE_LENGTH ||
      Array.from(message).length > CHAT_MAX_MESSAGE_LENGTH
    ) {
      setError(`Pesan maksimal ${CHAT_MAX_MESSAGE_LENGTH} karakter.`);
      return;
    }
    if (!isCurrentScope() || (!isAdmin && !hasActivePro({ isPro, proSource, premiumExpiresAt }))) return;
	// Kunci segera agar dua klik cepat tidak membuat dua permintaan berbayar.
	sending.current = true;
    shouldAutoScrollRef.current = true;
    clearStreaming();
    setBusy(true); setError(''); setErrorCode(''); setStatus('Memahami pertanyaan Anda…'); setDraft('');
    const abort = new AbortController(); controller.current = abort;
    let selected = room;
    let searched = false;
    try {
      if (selected === null) {
        const created = await chatApi.createRoom();
        if (!active.current || !isCurrentScope() || abort.signal.aborted) { if (active.current) setDraft(message); return; }
        selected = created.id; setRoom(selected); setRooms(previous => [created, ...previous]);
      }
      const operation = crypto.randomUUID();
      const userMessage = { id: operation, role: 'user', content: message } as const;
      // Pilihan tampil segera, tetapi klarifikasi baru dianggap dijawab setelah disimpan oleh server.
      setPendingChoice(requiresChoice ? userMessage : null);
      if (!requiresChoice) setMessages(previous => [...previous, userMessage]);
      const result = await sendChat(selected, operation, message, abort.signal, update => {
        if (!active.current) return;
        if (update.feature === 'keterangan') searched = true;
        setStatus(progress[update.stage] || 'Memproses permintaan Anda…');
      }, quota?.dev_unlimited === true, appendStreamDelta);
      if (active.current) {
        clearStreaming();
        setMessages(previous => [
          ...previous,
          ...(requiresChoice ? [userMessage] : []),
          { id: `${operation}-answer`, role: 'assistant', content: result.answer, keterangan: searched, links: relatedLinks(result.references), clarification: Boolean(result.clarification_reason), clarification_yes_no: Boolean(result.clarification_reason) && result.clarification_yes_no === true },
        ]);
        setPendingChoice(null);
        if (!rooms.find(item => item.id === selected)?.title?.trim()) {
          void chatApi.rooms().then(items => {
            const title = items.find(item => item.id === selected)?.title?.trim();
            if (active.current && title) {
              setRooms(previous => previous.map(item => item.id === selected && !item.title?.trim() ? { ...item, title } : item));
            }
          }).catch(() => { /* Judul bisa dimuat lagi setelah jawaban berikutnya. */ });
        }
      }
    } catch (cause) {
      if (active.current) {
        clearStreaming();
        if (!requiresChoice) setDraft(message);
        // Jika stream terputus, Go bisa sudah menyimpan jawaban sebelum browser menerimanya.
        if (requiresChoice && (abort.signal.aborted || !(cause instanceof ChatError && cause.code) || cause.code === 'CHAT_CONFLICT')) setChoiceNeedsHistory(true);
        if (abort.signal.aborted) setError('Permintaan dihentikan. Periksa kembali histori sebelum mengirim ulang.');
        else { setError(messageText(cause)); setErrorCode((cause as ChatError)?.code || ''); }
      }
    } finally {
	  sending.current = false;
      if (active.current) {
        setBusy(false); setStatus(''); controller.current = null; setClock(Date.now());
		setQuota(null);
        void chatApi.quota().then(value => { if (active.current) setQuota(value); }).catch(() => { if (active.current) setError('Kuota belum dapat diperiksa. Silakan muat ulang.'); });
      }
    }
  }

  const isMaintenance = !isAdmin && (quota?.maintenance === true || errorCode === 'CHAT_MAINTENANCE');
  const requiresPro = isExpired || errorCode === 'PRO_REQUIRED' || errorCode === 'PREMIUM_REQUIRED';
  const resetDateTime = formatWitaDateTime(quota?.resets_at);
  const disabled = busy || loading || roomLoading || choiceNeedsHistory || !quota?.can_start || requiresPro || isMaintenance;
  return <div className="space-y-4">
    {isMaintenance && (
      <div role="alert" className="flex items-center gap-3 rounded-2xl border border-amber-300/80 bg-amber-50 p-4 text-amber-900 shadow-xs dark:border-amber-700/80 dark:bg-amber-950/50 dark:text-amber-200">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700 dark:bg-amber-900/60 dark:text-amber-400">
          <Wrench size={20} />
        </div>
        <div>
          <h2 className="text-sm font-bold">Chatbot Sedang Dalam Pemeliharaan</h2>
          <p className="text-xs text-amber-800 dark:text-amber-300">Layanan asisten Kalender Bali saat ini sedang tidak dapat digunakan karena sedang dalam pemeliharaan sistem. Silakan coba beberapa saat lagi.</p>
        </div>
      </div>
    )}
    {isAdmin && quota?.maintenance && (
      <div role="status" className="flex items-center justify-between gap-3 rounded-2xl border border-teal-300/80 bg-teal-50 p-4 text-teal-900 shadow-xs dark:border-teal-700/80 dark:bg-teal-950/50 dark:text-teal-200">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-100 text-teal-700 dark:bg-teal-900/60 dark:text-teal-400">
            <Wrench size={20} />
          </div>
          <div>
            <h2 className="text-sm font-bold">Mode Pemeliharaan Aktif (Akses Khusus Admin)</h2>
            <p className="text-xs text-teal-800 dark:text-teal-300">Pengguna umum saat ini melihat peringatan pemeliharaan. Anda tetap dapat menggunakan chatbot untuk pengujian dan perbaikan.</p>
          </div>
        </div>
      </div>
    )}
    <div className="grid gap-5 lg:grid-cols-[260px_minmax(0,1fr)]">
      <aside className="flex flex-col rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs sm:p-5 h-[560px] min-h-[560px] lg:h-[calc(100vh-20.5rem)] lg:min-h-[560px]">
        <div className="shrink-0">
          <div className="flex items-center justify-between gap-2"><h2 className="text-base font-extrabold tracking-tight text-slate-900">Percakapan</h2><button type="button" className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl text-teal-700 hover:bg-teal-50 disabled:opacity-50" ref={newRoomButton} title="Percakapan baru" aria-label="Percakapan baru" disabled={busy || roomLoading || isMaintenance} onClick={newRoom}><Plus size={20} /></button></div>
          <p className="mt-1 text-xs leading-relaxed text-slate-500">Histori tersimpan di akun selama satu bulan.</p>
        </div>
        <div className="mt-4 max-h-56 flex-1 min-h-0 space-y-1 overflow-y-auto lg:max-h-none">
          {loading ? (
            <div aria-label="Memuat percakapan" className="h-12 animate-pulse rounded-xl bg-slate-100" />
          ) : rooms.length === 0 ? (
            <p className="rounded-xl bg-slate-50 p-3 text-xs text-slate-500">Belum ada percakapan tersimpan.</p>
          ) : (
            rooms.map(item =>
              editingRoomId === item.id ? (
                <form
                  key={item.id}
                  onSubmit={e => { e.preventDefault(); void saveRename(item.id); }}
                  className="flex items-center gap-1 rounded-xl border border-teal-300 bg-white p-1 shadow-2xs"
                >
                  <input
                    type="text"
                    value={editTitle}
                    onChange={e => setEditTitle(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Escape') cancelRename(); }}
                    autoFocus
                    maxLength={100}
                    disabled={renaming}
                    className="min-h-9 min-w-0 flex-1 rounded-lg border-0 bg-transparent px-2 text-xs font-semibold text-slate-800 focus:outline-none"
                    aria-label="Nama percakapan"
                  />
                  <button
                    type="submit"
                    disabled={renaming || !editTitle.trim()}
                    className="flex min-h-9 min-w-9 items-center justify-center rounded-lg text-teal-700 hover:bg-teal-50 disabled:opacity-50"
                    aria-label="Simpan nama"
                    title="Simpan nama"
                  >
                    <Check size={16} />
                  </button>
                  <button
                    type="button"
                    disabled={renaming}
                    onClick={cancelRename}
                    className="flex min-h-9 min-w-9 items-center justify-center rounded-lg text-slate-400 hover:text-slate-600 disabled:opacity-50"
                    aria-label="Batal ubah nama"
                    title="Batal ubah nama"
                  >
                    <X size={16} />
                  </button>
                </form>
              ) : (
                <div
                  key={item.id}
                  className={`flex items-center rounded-xl border ${room === item.id ? 'border-teal-200 bg-teal-50' : 'border-transparent hover:bg-slate-50'}`}
                >
                  <button
                    type="button"
                    disabled={busy || roomLoading}
                    onClick={() => void openRoom(item.id)}
                    className="min-h-11 min-w-0 flex-1 truncate px-3 text-left text-xs font-semibold text-slate-700 disabled:opacity-50"
                    aria-current={room === item.id ? 'true' : undefined}
                    title={roomLabel(item)}
                  >
                    {roomLabel(item)}
                  </button>
                  <div className="flex shrink-0 items-center">
                    <button
                      type="button"
                      disabled={busy || roomLoading}
                      onClick={() => startRename(item)}
                      className="flex min-h-11 min-w-8 items-center justify-center rounded-xl text-slate-400 hover:text-teal-600 disabled:opacity-50"
                      aria-label={`Ubah nama ${roomLabel(item)}`}
                      title="Ubah nama"
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      type="button"
                      disabled={busy || roomLoading}
                      onClick={event => requestRoomDeletion(item, event.currentTarget)}
                      className="flex min-h-11 min-w-8 items-center justify-center rounded-xl text-slate-400 hover:text-rose-600 disabled:opacity-50"
                      aria-label={`Hapus ${roomLabel(item)}`}
                      title="Hapus percakapan"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              )
            )
          )}
        </div>
        {quota && <div className="mt-4 shrink-0 rounded-xl border border-teal-200/60 bg-[#e6f7f5] p-3 dark:border-teal-800 dark:bg-teal-950/50">
          {quota.unlimited || quota.dev_unlimited ? (
            <p className="text-xs font-bold text-teal-700 dark:text-teal-300">Kuota tidak terbatas (Admin)</p>
          ) : <>
            <span className="text-[11px] font-extrabold uppercase tracking-widest text-teal-700 dark:text-teal-300">Sisa kuota (30 hari)</span>
            <p className="mt-1 text-xl font-extrabold tabular-nums text-slate-900 dark:text-slate-100">{quota.remaining.toLocaleString('id-ID')} <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">token</span></p>
            <p className="mt-1 text-xs tabular-nums text-slate-500 dark:text-slate-400">
              {resetDateTime ? `Diperbarui ${resetDateTime} WITA` : 'Diperbarui otomatis setiap 30 hari masa langganan Pro'}
            </p>
          </>}
        </div>}
      </aside>
      <section className="flex h-[560px] min-h-[560px] lg:h-[calc(100vh-20.5rem)] lg:min-h-[560px] lg:max-h-none min-w-0 flex-col rounded-2xl border border-slate-200/90 bg-white shadow-xs" aria-label="Chatbot Kalender Bali">
        <div className="flex shrink-0 items-center justify-between border-b border-slate-100 p-4 sm:p-5">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#e6f7f5] text-teal-700"><Bot size={22} /></div>
            <div><h2 className="text-base font-extrabold text-slate-900">Asisten Kalender Bali</h2><p className="text-xs text-slate-500">Siap membantu menjelaskan keterangan</p></div>
          </div>
          {isAdmin && quota?.maintenance && (
            <span className="hidden items-center gap-1 rounded-lg bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-800 dark:bg-amber-900/60 dark:text-amber-300 sm:inline-flex">
              <Wrench size={13} /> Maintenance Aktif
            </span>
          )}
        </div>
        <div
          ref={messagesContainerRef}
          onScroll={event => {
            const el = event.currentTarget;
            shouldAutoScrollRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
          }}
          className="flex flex-1 min-h-0 flex-col space-y-4 overflow-y-auto p-4 sm:p-6"
          aria-live="polite"
          aria-relevant="additions text"
        >
          {roomLoading ? (
            <div aria-label="Memuat pesan" className="m-auto h-20 w-full max-w-md animate-pulse rounded-xl bg-slate-100" />
          ) : messages.length === 0 && !busy ? (
            isMaintenance ? (
              <div className="my-auto mx-auto max-w-lg py-12 text-center">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-400">
                  <Wrench size={28} />
                </div>
                <h3 className="mt-4 text-lg font-extrabold text-slate-900 dark:text-slate-100">Chatbot Sedang Dalam Pemeliharaan</h3>
                <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-500 dark:text-slate-400">
                  Layanan asisten Kalender Bali saat ini sedang tidak dapat digunakan karena sedang pemeliharaan sistem. Silakan coba kembali beberapa saat lagi.
                </p>
              </div>
            ) : (
              <div className="my-auto mx-auto max-w-lg py-8 text-center">
                <MessageCircle className="mx-auto text-teal-600" size={30} />
                <h3 className="mt-3 text-lg font-extrabold text-slate-900">Apa yang ingin Anda ketahui?</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-500">Mulai dengan pertanyaan tentang keterangan Kalender Bali.</p>
                <div className="mt-5 flex flex-wrap justify-center gap-2">
                  {suggestions.map(text => <button key={text} type="button" disabled={disabled} onClick={() => void submit(text)} className="rounded-xl border border-teal-200/60 bg-teal-50 px-3 py-2 text-xs font-semibold text-teal-700 hover:bg-teal-100 disabled:opacity-50">{text}</button>)}
                </div>
              </div>
            )
          ) : visibleMessages.map(item => <div key={item.id} className={`flex ${item.role === 'user' ? 'justify-end' : 'justify-start'}`}><div className={`max-w-[90%] rounded-2xl px-4 py-3 text-sm leading-relaxed sm:max-w-[80%] ${item.role === 'user' ? 'bg-[#0e9f90] text-white' : 'border border-slate-200/70 bg-slate-50 text-slate-700'}`}>
            {item.role === 'assistant' ? (
              <ChatMessageContent content={item.content} />
            ) : (
              <p className="whitespace-pre-wrap break-words text-white">{item.content}</p>
            )}
            {item.id === pendingChoice?.id && !busy && <p className="mt-1 text-xs text-white">Belum terkonfirmasi</p>}{Boolean(item.links?.length) && <div className="mt-3 flex flex-wrap gap-2">{item.links?.map(link => <div key={link.to} className="flex flex-wrap gap-1">{!requiresChoice && (item.clarification || (item.links?.length || 0) > 1) && <button type="button" disabled={disabled} onClick={() => void submit(link.choice)} className="rounded-lg border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-bold text-teal-700 hover:bg-teal-100 disabled:opacity-50">Pilih {link.label}</button>}<Link to={link.to} className="rounded-lg border border-teal-200 bg-white px-3 py-2 text-xs font-bold text-teal-700 hover:bg-teal-50">Lihat {link.label}</Link></div>)}</div>}{!requiresChoice && item.links && item.links.length > 1 && <p className="mt-2 text-xs text-slate-500">Pilih salah satu keterangan atau tuliskan jawaban Anda di bawah.</p>}{item.keterangan && !item.links?.length && <Link to="/keterangan" className="mt-3 inline-block font-bold text-teal-700 underline underline-offset-2">Lihat halaman Keterangan</Link>}</div></div>)}
          {busy && (streamingText ? (
            <div className="flex justify-start">
              <div className="max-w-[90%] rounded-2xl border border-slate-200/70 bg-slate-50 px-4 py-3 text-sm leading-relaxed text-slate-700 sm:max-w-[80%]">
                <ChatMessageContent content={streamingText} isStreaming />
              </div>
            </div>
          ) : (
            <p role="status" className="inline-flex items-center gap-2 rounded-xl bg-teal-50 px-3 py-2 text-xs font-semibold text-teal-700"><span aria-hidden="true" className="h-2 w-2 animate-pulse rounded-full bg-teal-600" />{status}</p>
          ))}
          <div ref={messagesEndRef} />
        </div>
        <div className="shrink-0 border-t border-slate-100 p-4 sm:p-5">
          {isMaintenance ? (
            <div role="alert" className="mb-3 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-200">
              <div className="flex items-center gap-2 font-bold">
                <Wrench size={16} className="text-amber-600 dark:text-amber-400" /> Chatbot sedang tidak bisa digunakan karena sedang pemeliharaan.
              </div>
              <p className="mt-0.5 text-xs text-amber-800 dark:text-amber-300">Mohon menunggu hingga administrator selesai melakukan pemeliharaan.</p>
            </div>
          ) : requiresPro ? (
            <div role="alert" className="mb-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200">
              Langganan <strong>Member Pro</strong> aktif diperlukan untuk mengirim pesan.{' '}
              <Link to="/premium" className="font-bold underline">Upgrade ke Paket Pro</Link>
            </div>
          ) : quota && !quota.can_start ? (
            <div role="alert" className="mb-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200">
              Sisa kuota periode 30 hari ini sudah habis.
              {resetDateTime ? <span className="tabular-nums"> Diperbarui {resetDateTime} WITA.</span> : ''}{' '}
              <button type="button" onClick={() => void refresh()} className="font-bold underline">Periksa kembali</button>
            </div>
          ) : null}
          {error && !isMaintenance && <div role="alert" className="mb-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error} {(loading || !quota) && <button type="button" onClick={() => void refresh()} className="ml-2 font-bold underline">Coba lagi</button>}</div>}
          {choiceNeedsHistory && room !== null && <button type="button" className={`${secondary} mb-3`} disabled={roomLoading} onClick={() => void openRoom(room)}>Periksa histori</button>}
          <form onSubmit={event => { event.preventDefault(); if (!requiresChoice) void submit(draft); }} className="flex items-end gap-2">
            {requiresChoice && !busy ? (
              <div role="group" aria-label="Pilih jawaban klarifikasi" className="grid min-w-0 flex-1 grid-cols-2 gap-2">
                {['Iya', 'Tidak'].map(choice => <button key={choice} type="button" className={`${secondary} max-sm:px-2`} disabled={disabled} onClick={() => void submit(choice)}>{choice}</button>)}
              </div>
            ) : <>
              <label className="sr-only" htmlFor="chat-message">Pesan Anda</label>
              <textarea
                id="chat-message"
                value={draft}
                onChange={event => setDraft(event.target.value)}
                onKeyDown={event => {
                  if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return;
                  event.preventDefault();
                  event.currentTarget.form?.requestSubmit();
                }}
                enterKeyHint="send"
                rows={1}
                disabled={disabled}
                placeholder={isMaintenance ? 'Chatbot sedang dalam pemeliharaan…' : 'Tulis pertanyaan Anda…'}
                className="h-11 min-w-0 flex-1 resize-none rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 disabled:bg-slate-50"
              />
            </>}
            {busy || requiresChoice ? (
              <button
                type="button"
                className="inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl bg-rose-700 px-4 text-sm font-bold text-white transition-colors hover:bg-rose-800"
                onClick={() => {
                  if (busy) controller.current?.abort();
                  else setDismissedChoiceId(lastMessage?.id ?? null);
                }}
              >
                <Square size={16} aria-hidden="true" /> Hentikan
              </button>
            ) : <button type="submit" className={primary} disabled={disabled || !draft.trim() || counter.isOverLimit} aria-label="Kirim pesan"><Send size={16} /><span className="hidden sm:inline">Kirim</span></button>}
          </form>
          <div className="mt-2 flex items-center justify-between gap-2 text-xs text-slate-400">
            <p>Jawaban menggunakan informasi yang tersedia di Kalender Bali.</p>
            {!requiresChoice && counter.visible && (
              <span
                aria-live="polite"
                aria-label={counter.ariaLabel}
                className={`tabular-nums shrink-0 font-bold ${
                  counter.tone === 'error'
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-amber-600 dark:text-amber-400'
                }`}
              >
                {counter.remaining}
              </span>
            )}
          </div>
        </div>
      </section>
    </div>
    {deleteTarget && (
      <AppDialog
        title="Hapus percakapan?"
        description={`${roomLabel(deleteTarget.item)} beserta seluruh pesannya akan dihapus.`}
        onClose={closeDeleteDialog}
        returnFocus={deleteTarget.trigger}
        footer={<>
          <button type="button" onClick={closeDeleteDialog} disabled={deleting} className={secondary}>Batal</button>
          <button type="button" onClick={() => void removeRoom()} disabled={deleting} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-rose-700 px-5 text-sm font-bold text-white hover:bg-rose-800 disabled:opacity-50">
            <Trash2 aria-hidden="true" size={16} /> {deleting ? 'Menghapus…' : 'Hapus percakapan'}
          </button>
        </>}
      >
        <p className="text-sm text-slate-600 dark:text-slate-300">Percakapan yang dihapus tidak dapat dipulihkan.</p>
        {deleteError && <p role="alert" className="mt-3 text-sm text-rose-700 dark:text-rose-300">{deleteError}</p>}
      </AppDialog>
    )}
  </div>;
}
