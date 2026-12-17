import { useCallback, useEffect, useState } from 'react';
import { attachDbSyncBridge } from '../utils/dbSyncBridge';
import {
  tabSyncBus,
  type TabSyncEvent,
  type TabSyncEventType,
} from '../utils/tabSyncBus';

export interface UseMultiTabSyncReturn {
  tabId: string;
  isSupported: boolean;
  connectedTabs: number;
  lastEvent: TabSyncEvent | null;
  recentEvents: TabSyncEvent[];
  broadcast: (
    type: TabSyncEventType,
    extra?: Omit<TabSyncEvent, 'type' | 'senderId' | 'timestamp'>
  ) => TabSyncEvent;
  sendPing: () => void;
}

const MAX_RECENT_EVENTS = 15;

export function useMultiTabSync(): UseMultiTabSyncReturn {
  const [connectedTabs, setConnectedTabs] = useState<number>(() =>
    tabSyncBus.getConnectedTabsCount()
  );
  const [lastEvent, setLastEvent] = useState<TabSyncEvent | null>(null);
  const [recentEvents, setRecentEvents] = useState<TabSyncEvent[]>([]);

  useEffect(() => {
    const detachBridge = attachDbSyncBridge();
    const unsubscribe = tabSyncBus.subscribe((event) => {
      setLastEvent(event);
      setConnectedTabs(tabSyncBus.getConnectedTabsCount());
      setRecentEvents((prev) => [event, ...prev].slice(0, MAX_RECENT_EVENTS));
    });

    tabSyncBus.ping();
    const heartbeat = window.setInterval(() => {
      setConnectedTabs(tabSyncBus.getConnectedTabsCount());
    }, 10_000);

    return () => {
      window.clearInterval(heartbeat);
      unsubscribe();
      detachBridge();
    };
  }, []);

  const broadcast = useCallback(
    (
      type: TabSyncEventType,
      extra?: Omit<TabSyncEvent, 'type' | 'senderId' | 'timestamp'>
    ) => tabSyncBus.emit(type, extra),
    []
  );

  const sendPing = useCallback(() => {
    const evt = tabSyncBus.ping();
    setLastEvent(evt);
    setRecentEvents((prev) => [evt, ...prev].slice(0, MAX_RECENT_EVENTS));
    setConnectedTabs(tabSyncBus.getConnectedTabsCount());
  }, []);

  return {
    tabId: tabSyncBus.tabId,
    isSupported: tabSyncBus.isSupported,
    connectedTabs,
    lastEvent,
    recentEvents,
    broadcast,
    sendPing,
  };
}
