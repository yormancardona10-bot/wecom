import { useEffect, useRef, type RefObject } from 'react';

export function useDialogA11y(
  isOpen: boolean,
  onClose: () => void,
  initialFocusRef?: RefObject<HTMLElement | null>
): void {
  const previousFocusedRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    previousFocusedRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    const focusTimer = window.setTimeout(() => {
      initialFocusRef?.current?.focus();
    }, 30);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', handleKeyDown);
      if (
        previousFocusedRef.current &&
        typeof previousFocusedRef.current.focus === 'function'
      ) {
        previousFocusedRef.current.focus();
      }
    };
  }, [isOpen, onClose, initialFocusRef]);
}
