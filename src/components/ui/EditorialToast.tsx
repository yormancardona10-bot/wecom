import { useEffect, useState } from 'react';
import { Check, Info, Lock, Tag, X } from 'lucide-react';
import { AnimatePresence, m, type PanInfo } from 'motion/react';
import { ActionButton } from './ActionButton';

export type EditorialToastTone = 'success' | 'info' | 'warning';

export interface EditorialToastInput {
  id?: string;
  title: string;
  description?: string;
  tone?: EditorialToastTone;
  actionLabel?: string;
  onAction?: () => void;
  durationMs?: number;
}

export interface EditorialToastItem {
  id: string;
  title: string;
  description?: string;
  tone: EditorialToastTone;
  actionLabel?: string;
  onAction?: () => void;
  durationMs: number;
  createdAt: number;
}

export const MAX_EDITORIAL_TOASTS = 4;

let toastSeq = 0;

export function enqueueToastItem(
  queue: EditorialToastItem[],
  input: EditorialToastInput,
  now = Date.now()
): EditorialToastItem[] {
  const id = input.id ?? `toast-${now}-${++toastSeq}`;
  const nextItem: EditorialToastItem = {
    id,
    title: input.title,
    description: input.description,
    tone: input.tone ?? 'success',
    actionLabel: input.actionLabel,
    onAction: input.onAction,
    durationMs: input.durationMs ?? 3600,
    createdAt: now,
  };

  const deduped = queue.filter(
    (item) =>
      !(
        item.title === nextItem.title &&
        item.description === nextItem.description &&
        now - item.createdAt < 700
      )
  );

  return [...deduped, nextItem].slice(-MAX_EDITORIAL_TOASTS);
}

export function dismissToastItem(
  queue: EditorialToastItem[],
  id: string
): EditorialToastItem[] {
  return queue.filter((item) => item.id !== id);
}

type ToastListener = (items: EditorialToastItem[]) => void;

let currentQueue: EditorialToastItem[] = [];
const listeners = new Set<ToastListener>();
const timers = new Map<string, number>();

function notifyListeners(): void {
  listeners.forEach((cb) => cb(currentQueue));
}

export function dismissEditorialToast(id: string): void {
  const timerId = timers.get(id);
  if (timerId !== undefined && typeof window !== 'undefined') {
    window.clearTimeout(timerId);
    timers.delete(id);
  }
  currentQueue = dismissToastItem(currentQueue, id);
  notifyListeners();
}

export function clearEditorialToasts(): void {
  if (typeof window !== 'undefined') {
    for (const timerId of timers.values()) {
      window.clearTimeout(timerId);
    }
  }
  timers.clear();
  currentQueue = [];
  notifyListeners();
}

export function pushEditorialToast(input: EditorialToastInput): string {
  const now = Date.now();
  const nextQueue = enqueueToastItem(currentQueue, input, now);
  const created = nextQueue[nextQueue.length - 1];
  currentQueue = nextQueue;
  notifyListeners();

  if (typeof window !== 'undefined' && created && created.durationMs > 0) {
    const prevTimer = timers.get(created.id);
    if (prevTimer !== undefined) {
      window.clearTimeout(prevTimer);
    }
    const timerId = window.setTimeout(() => {
      dismissEditorialToast(created.id);
    }, created.durationMs);
    timers.set(created.id, timerId);
  }

  return created?.id ?? '';
}

export function getEditorialToastQueueSnapshot(): EditorialToastItem[] {
  return currentQueue;
}

function subscribeEditorialToasts(listener: ToastListener): () => void {
  listeners.add(listener);
  listener(currentQueue);
  return () => {
    listeners.delete(listener);
  };
}

function ToastToneIcon({ tone }: { tone: EditorialToastTone }) {
  if (tone === 'warning') {
    return (
      <span className="w-7 h-7 rounded-full bg-[#C84B28] text-white flex items-center justify-center shrink-0">
        <Lock className="w-3.5 h-3.5" aria-hidden="true" />
      </span>
    );
  }
  if (tone === 'info') {
    return (
      <span className="w-7 h-7 rounded-full bg-[#1A1816] text-[#F5F1E8] flex items-center justify-center shrink-0">
        <Info className="w-3.5 h-3.5" aria-hidden="true" />
      </span>
    );
  }
  return (
    <span className="w-7 h-7 rounded-full bg-[#1E3528] text-white flex items-center justify-center shrink-0">
      <Check className="w-3.5 h-3.5" aria-hidden="true" />
    </span>
  );
}

export function EditorialToastViewport() {
  const [items, setItems] = useState<EditorialToastItem[]>(() => currentQueue);

  useEffect(() => {
    return subscribeEditorialToasts(setItems);
  }, []);

  if (items.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-relevant="additions removals"
      aria-label="Notificaciones de tienda WECOM"
      className="fixed bottom-24 md:bottom-6 right-4 sm:right-6 z-50 flex flex-col gap-2.5 w-[min(calc(100vw-2rem),390px)] pointer-events-none"
    >
      <AnimatePresence initial={false}>
        {items.map((item) => {
          const handleDragEnd = (
            _event: MouseEvent | TouchEvent | PointerEvent,
            info: PanInfo
          ) => {
            if (info.offset.x > 70 || info.velocity.x > 350) {
              dismissEditorialToast(item.id);
            }
          };

          return (
            <m.div
              key={item.id}
              layout
              drag="x"
              dragDirectionLock
              dragConstraints={{ left: 0, right: 220 }}
              dragElastic={{ left: 0, right: 0.2 }}
              onDragEnd={handleDragEnd}
              initial={{ opacity: 0, y: 12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.98 }}
              transition={{ duration: 0.18, ease: 'easeOut' }}
              role="status"
              className="pointer-events-auto bg-[#F5F1E8]/96 backdrop-blur-md text-[#1A1816] border border-[#1A1816]/18 rounded-2xl shadow-[0_14px_34px_rgba(26,24,22,0.14)] px-3.5 py-3 flex items-center gap-3"
            >
              <ToastToneIcon tone={item.tone} />

              <div className="min-w-0 flex-1 text-xs">
                <p className="font-semibold text-[#1A1816] leading-snug">
                  {item.title}
                </p>
                {item.description && (
                  <p className="text-[11px] text-[#57534E] leading-snug mt-0.5 truncate">
                    {item.description}
                  </p>
                )}
              </div>

              {item.actionLabel && item.onAction && (
                <ActionButton
                  variant="primary"
                  surface="light"
                  size="sm"
                  onClick={() => {
                    item.onAction?.();
                    dismissEditorialToast(item.id);
                  }}
                >
                  <Tag className="w-3 h-3 hidden" aria-hidden="true" />
                  <span>{item.actionLabel}</span>
                </ActionButton>
              )}

              <button
                type="button"
                onClick={() => dismissEditorialToast(item.id)}
                aria-label={`Cerrar notificación: ${item.title}`}
                className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-md text-[#57534E] hover:text-[#1A1816] hover:bg-[#1A1816]/[0.06] transition-colors cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-[#1A1816]"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </m.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
