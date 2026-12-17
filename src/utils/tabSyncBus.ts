export type TabSyncEventType =
  | 'DB_MUTATION'
  | 'ORDER_CREATED'
  | 'INVENTORY_CHANGED'
  | 'VAULT_RESTORED'
  | 'CACHE_UPDATED'
  | 'PING'
  | 'PONG';

export interface TabSyncEvent {
  type: TabSyncEventType;
  senderId: string;
  timestamp: number;
  table?: string;
  action?: 'creating' | 'updating' | 'deleting';
  meta?: Record<string, string | number | boolean>;
}

export type TabSyncListener = (event: TabSyncEvent) => void;

const CHANNEL_NAME = 'wecom_veloza_sync_v1';

function createTabId(): string {
  if (
    typeof globalThis.crypto !== 'undefined' &&
    typeof globalThis.crypto.randomUUID === 'function'
  ) {
    return globalThis.crypto.randomUUID();
  }
  return `tab_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

export class TabSyncBus {
  readonly tabId: string;
  private channel: BroadcastChannel | null = null;
  private listeners = new Set<TabSyncListener>();
  private peers = new Map<string, number>();

  constructor(channelName: string = CHANNEL_NAME) {
    this.tabId = createTabId();
    if (typeof globalThis.BroadcastChannel === 'function') {
      try {
        this.channel = new globalThis.BroadcastChannel(channelName);
        this.channel.onmessage = (msg: MessageEvent<TabSyncEvent>) => {
          this.handleIncoming(msg.data);
        };
      } catch {
        this.channel = null;
      }
    }
  }

  get isSupported(): boolean {
    return this.channel !== null;
  }

  /** Número de pestañas activas detectadas (incluyendo la actual). */
  getConnectedTabsCount(ttlMs: number = 30_000): number {
    const cutoff = Date.now() - ttlMs;
    for (const [peerId, seenAt] of this.peers.entries()) {
      if (seenAt < cutoff) this.peers.delete(peerId);
    }
    return 1 + this.peers.size;
  }

  subscribe(listener: TabSyncListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  emit(
    type: TabSyncEventType,
    extra: Omit<TabSyncEvent, 'type' | 'senderId' | 'timestamp'> = {}
  ): TabSyncEvent {
    const event: TabSyncEvent = {
      type,
      senderId: this.tabId,
      timestamp: Date.now(),
      ...extra,
    };

    if (this.channel) {
      try {
        this.channel.postMessage(event);
      } catch {
        // Silencioso si el canal fue cerrado
      }
    }
    return event;
  }

  ping(): TabSyncEvent {
    return this.emit('PING');
  }

  close(): void {
    this.listeners.clear();
    this.peers.clear();
    if (this.channel) {
      try {
        this.channel.close();
      } catch {
        // Silencioso
      }
      this.channel = null;
    }
  }

  private handleIncoming(raw: unknown): void {
    if (!raw || typeof raw !== 'object') return;
    const event = raw as TabSyncEvent;
    if (typeof event.type !== 'string' || typeof event.senderId !== 'string') {
      return;
    }
    // Prevención estricta de ecos propios
    if (event.senderId === this.tabId) return;

    this.peers.set(event.senderId, Date.now());

    if (event.type === 'PING') {
      this.emit('PONG');
    }

    for (const listener of this.listeners) {
      try {
        listener(event);
      } catch {
        // Evitar que un listener rompa el bus
      }
    }
  }
}

export const tabSyncBus = new TabSyncBus();
