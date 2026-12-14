import type { EscrowStatus } from '../types/store';

export const ESCROW_STATUS_LABELS: Record<EscrowStatus, string> = {
  HELD_IN_ESCROW: 'Pago en custodia',
  IN_TRANSIT: 'En camino',
  DELIVERY_PIN_READY: 'Listo para entrega (PIN/QR)',
  RELEASED: 'Fondos liberados',
  DISPUTE_FROZEN: 'En revisión',
};

export function formatEscrowStatusLabel(
  status?: EscrowStatus | null
): string {
  if (!status) return ESCROW_STATUS_LABELS.HELD_IN_ESCROW;
  return ESCROW_STATUS_LABELS[status] ?? ESCROW_STATUS_LABELS.HELD_IN_ESCROW;
}
