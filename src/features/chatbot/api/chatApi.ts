import { apiClient, endRejectedSession, refreshSessionAccess } from '@/lib/axios';
import { authQueryScope, syncAuthSession, useAuthStore } from '@/stores/useAuthStore';
import { ChatError, readChatStream } from './stream';
import type { ChatStatus } from './stream';

export interface ChatRoom { id: number; title?: string; created_at: string; expires_at: string | null }
export interface ChatMessage { id: number; role: 'user' | 'assistant'; content: string; created_at: string; references?: unknown; clarification_yes_no?: boolean }
export interface ChatQuota {
  window_started_at?: string | null;
  limit: number;
  used: number;
  remaining: number;
  resets_at?: string | null;
  can_start: boolean;
  required_reservation: number;
  unlimited?: boolean;
  maintenance?: boolean;
  dev_unlimited?: boolean;
}
export interface ChatSettings {
  maintenance: boolean;
  pro_window_tokens: number;
}
export interface ChatStat { date: string; state: string; outcome: string | null; feature: string | null; clarification_reason: string | null; count: number; tokens: number; unconfirmed_reserved_tokens: number; average_duration_ms: number | null }
export interface ChatStats { data: ChatStat[]; cache_stats_available: boolean; clarification_stats_available: boolean }

type Envelope<T> = { data: T };
function roomId(id: number): number {
  if (!Number.isSafeInteger(id) || id <= 0) throw new ChatError('Identitas percakapan tidak valid.');
  return id;
}
export const chatApi = {
  async rooms() { return (await apiClient.get<Envelope<ChatRoom[]>>('/chat/rooms')).data.data; },
  async createRoom() { const room = (await apiClient.post<Envelope<ChatRoom>>('/chat/rooms')).data.data; roomId(room.id); return room; },
  async messages(id: number) { return (await apiClient.get<Envelope<ChatMessage[]>>(`/chat/rooms/${roomId(id)}/messages`)).data.data; },
  async removeRoom(id: number) { await apiClient.delete(`/chat/rooms/${roomId(id)}`); },
  async renameRoom(id: number, title: string) { return (await apiClient.put<Envelope<ChatRoom>>(`/chat/rooms/${roomId(id)}`, { title })).data.data; },
  async quota() { return (await apiClient.get<Envelope<ChatQuota>>('/chat/quota')).data.data; },
  async settings() { return (await apiClient.get<Envelope<ChatSettings>>('/admin/chat/settings')).data.data; },
  async saveSettings(settings: ChatSettings) {
    return (
      await apiClient.put<Envelope<ChatSettings>>('/admin/chat/settings', {
        maintenance: settings.maintenance,
        pro_window_tokens: settings.pro_window_tokens,
      })
    ).data.data;
  },
  async stats() { return (await apiClient.get<ChatStats>('/admin/chat/stats')).data; },
};

// Fetch diperlukan karena Axios browser tidak menyediakan stream POST yang dapat dibaca bertahap.
export async function sendChat(
  id: number,
  operationId: string,
  message: string,
  signal: AbortSignal,
  onStatus: (status: ChatStatus) => void,
  devUnlimited = false,
  onDelta?: (text: string) => void,
) {
  const session = syncAuthSession();
  const { sessionId, token } = session;
  if (!sessionId || !token) throw new ChatError('Silakan masuk terlebih dahulu.', 'AUTH_REQUIRED', 401);
  const scope = authQueryScope(session);
  const controller = new AbortController();
  const cancel = () => controller.abort(signal.reason);
  if (signal.aborted) cancel(); else signal.addEventListener('abort', cancel, { once: true });
  const checkScope = (current: typeof session) => {
    if (authQueryScope(current) !== scope) controller.abort(new DOMException('Sesi atau hak akses berubah.', 'AbortError'));
  };
  const unsubscribe = useAuthStore.subscribe(checkScope);
  const assertCurrent = () => {
    checkScope(syncAuthSession());
    controller.signal.throwIfAborted();
  };
  const timer = devUnlimited ? undefined : setTimeout(() => controller.abort(new DOMException('Waktu tunggu habis.', 'TimeoutError')), 55000);
  try {
    const base = (apiClient.defaults.baseURL || '/api/v1').replace(/\/$/, '');
    const body = JSON.stringify({ room_id: roomId(id), operation_id: operationId, message });
    const request = (accessToken: string) => {
      assertCurrent();
      return fetch(`${base}/chat`, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream', Authorization: `Bearer ${accessToken}` }, body, signal: controller.signal, cache: 'no-store' });
    };
    let response = await request(token);
    assertCurrent();
    if (response.status === 401) {
      // Go checks authentication before reserving the turn. Reuse the operation ID for the single retry.
      let rejectOnAbort: () => void = () => {};
      const cancelled = new Promise<never>((_resolve, reject) => {
        rejectOnAbort = () => reject(controller.signal.reason);
        controller.signal.addEventListener('abort', rejectOnAbort, { once: true });
      });
      const refreshed = await Promise.race([refreshSessionAccess(sessionId, token), cancelled])
        .finally(() => controller.signal.removeEventListener('abort', rejectOnAbort));
      assertCurrent();
      if (refreshed) {
        void response.body?.cancel().catch(() => {});
        response = await request(refreshed);
        assertCurrent();
        if (response.status === 401) endRejectedSession(sessionId, refreshed);
      }
    }
    if (!response.ok) {
      let errorBody: { code?: string; error?: string } = {};
      try { errorBody = await response.json() ?? {}; } catch { /* Gunakan pesan umum saat server tidak mengirim JSON. */ }
      assertCurrent();
      throw new ChatError(typeof errorBody.error === 'string' ? errorBody.error : 'Sistem sedang mengalami masalah. Silakan coba lagi.', errorBody.code, response.status);
    }
    if (!response.body || !response.headers.get('content-type')?.toLowerCase().startsWith('text/event-stream')) throw new ChatError('Respons chatbot tidak valid.');
    const result = await readChatStream(
      response.body,
      (status) => {
        assertCurrent();
        onStatus(status);
      },
      (text) => {
        assertCurrent();
        onDelta?.(text);
      },
    );
    assertCurrent();
    return result;
  } catch (error) {
    if (controller.signal.reason?.name === 'TimeoutError') throw new ChatError('Waktu tunggu habis. Periksa histori sebelum mencoba lagi.');
    if (controller.signal.aborted) throw controller.signal.reason;
    if (error instanceof ChatError) throw error;
    throw new ChatError('Koneksi ke chatbot gagal. Silakan periksa jaringan dan coba lagi.');
  } finally {
    clearTimeout(timer);
    signal.removeEventListener('abort', cancel);
    unsubscribe();
  }
}
