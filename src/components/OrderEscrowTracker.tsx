import { useMemo, useState } from 'react';
import {
  AlertOctagon,
  CheckCircle2,
  KeyRound,
  Lock,
  MessageSquare,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import {
  updateOrderEscrowStatus,
  verifyAndReleaseEscrow,
  type DbOrderRecord,
} from '../db/wecomDb';
import type { EscrowStatus } from '../types/store';
import { haptics } from '../utils/haptics';
import {
  buildDeterministicQrMatrix,
  generateDeterministicPin,
} from '../utils/qrSvg';
import { formatEscrowStatusLabel } from '../utils/escrowLabels';
import { ActionButton } from './ui/ActionButton';

interface OrderEscrowTrackerProps {
  order: DbOrderRecord;
  onContactStore?: (orderId: string) => void;
}

const TIMELINE_STEPS: Array<{ status: EscrowStatus; label: string }> = [
  { status: 'HELD_IN_ESCROW', label: 'Pago en custodia' },
  { status: 'IN_TRANSIT', label: 'En camino' },
  { status: 'DELIVERY_PIN_READY', label: 'Listo para entrega (PIN/QR)' },
  { status: 'RELEASED', label: 'Fondos liberados' },
];

function getStepIndex(status: EscrowStatus): number {
  const idx = TIMELINE_STEPS.findIndex((s) => s.status === status);
  return idx >= 0 ? idx : 1;
}

export function OrderEscrowTracker({
  order,
  onContactStore,
}: OrderEscrowTrackerProps) {
  const status: EscrowStatus = order.escrowStatus ?? 'HELD_IN_ESCROW';
  const pin = order.deliveryPin || generateDeterministicPin(order.id);
  const [pinInput, setPinInput] = useState('');
  const [feedback, setFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);

  const qrMatrix = useMemo(
    () => buildDeterministicQrMatrix(`${order.id}:${pin}:WECOM-ESCROW`),
    [order.id, pin]
  );

  const activeIdx = getStepIndex(status);
  const isDispute = status === 'DISPUTE_FROZEN';
  const isReleased = status === 'RELEASED';

  const handleSimulateArrival = async () => {
    setBusy(true);
    setFeedback(null);
    const nextStatus: EscrowStatus =
      status === 'HELD_IN_ESCROW' ? 'IN_TRANSIT' : 'DELIVERY_PIN_READY';
    await updateOrderEscrowStatus(order.id, nextStatus);
    haptics.tick();
    setFeedback({
      ok: true,
      message:
        nextStatus === 'IN_TRANSIT'
          ? 'Orden despachada en ruta nacional.'
          : 'Orden en destino. PIN y QR disponibles para liberar Escrow.',
    });
    setBusy(false);
  };

  const handleReleaseEscrow = async (candidatePin?: string) => {
    setBusy(true);
    setFeedback(null);
    const value = (candidatePin ?? pinInput).trim() || pin;
    const res = await verifyAndReleaseEscrow(order.id, value);
    if (res.ok) {
      haptics.success();
      setPinInput('');
    } else {
      haptics.tick();
    }
    setFeedback({ ok: res.ok, message: res.message });
    setBusy(false);
  };

  const handleToggleDispute = async () => {
    setBusy(true);
    setFeedback(null);
    const nextStatus: EscrowStatus = isDispute
      ? 'HELD_IN_ESCROW'
      : 'DISPUTE_FROZEN';
    await updateOrderEscrowStatus(order.id, nextStatus);
    haptics.tick();
    setFeedback({
      ok: nextStatus !== 'DISPUTE_FROZEN',
      message:
        nextStatus === 'DISPUTE_FROZEN'
          ? 'Disputa de prueba abierta: fondos en revisión y congelados preventivamente.'
          : 'Disputa cerrada: custodia reanudada en Pago en custodia.',
    });
    setBusy(false);
  };

  const statusLabel = formatEscrowStatusLabel(status);

  return (
    <div className="mt-3 p-4 rounded-xl bg-[#F7F7F7] border border-[#E5E7EB] space-y-4 text-[#111827]">
      {/* Estado Actual */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {isDispute ? (
            <AlertOctagon className="w-4 h-4 text-[#9E1B32]" aria-hidden="true" />
          ) : isReleased ? (
            <CheckCircle2 className="w-4 h-4 text-[#1E3528]" aria-hidden="true" />
          ) : (
            <ShieldCheck className="w-4 h-4 text-[#C84B28]" aria-hidden="true" />
          )}
          <span
            className="text-xs font-bold tracking-tight"
            title={`Referencia interna: ${status}`}
          >
            Escrow · {statusLabel}
          </span>
        </div>

        <span className="font-mono text-[11px] px-2.5 py-0.5 rounded-full bg-white border border-[#1C1917]/15">
          PIN: <strong>{pin}</strong>
        </span>
      </div>

      {/* Línea de Tiempo 1px */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {TIMELINE_STEPS.map((step, idx) => {
          const completed = !isDispute && idx <= activeIdx;
          return (
            <div
              key={step.status}
              className={`p-2 rounded-lg border text-[11px] transition-colors ${
                isDispute
                  ? 'border-[#9E1B32]/25 bg-white/60 text-[#57534E]'
                  : completed
                    ? 'border-[#1E3528]/35 bg-white text-[#1C1917] font-semibold'
                    : 'border-[#1C1917]/10 bg-white/40 text-[#57534E]'
              }`}
            >
              <span className="font-mono text-[9px] block opacity-70">
                0{idx + 1}
              </span>
              <span className="truncate block">{step.label}</span>
            </div>
          );
        })}
      </div>

      {/* QR SVG Determinístico + Validación de PIN */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 p-3 rounded-xl bg-white border border-[#1C1917]/10">
        <div
          className="p-2 rounded-lg bg-white border border-[#1C1917]/15 shrink-0"
          aria-label={`Código QR de entrega Escrow para orden ${order.id}`}
        >
          <svg
            width={84}
            height={84}
            viewBox={`0 0 ${qrMatrix.length} ${qrMatrix.length}`}
            shapeRendering="crispEdges"
            role="img"
            aria-label={`QR PIN ${pin}`}
          >
            <rect
              width={qrMatrix.length}
              height={qrMatrix.length}
              fill="#FFFFFF"
            />
            {qrMatrix.map((row, r) =>
              row.map((cell, c) =>
                cell ? (
                  <rect
                    key={`${r}-${c}`}
                    x={c}
                    y={r}
                    width={1}
                    height={1}
                    fill="#1C1917"
                  />
                ) : null
              )
            )}
          </svg>
        </div>

        <div className="flex-1 space-y-2.5 min-w-0 w-full">
          <p className="text-[11px] text-[#57534E] leading-relaxed">
            Escanea este QR determinístico o ingresa el PIN de 6 dígitos al
            recibir para liberar los fondos retenidos en Escrow.
          </p>

          {!isReleased && (
            <div className="flex flex-wrap items-center gap-2.5">
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                placeholder={`PIN (${pin})`}
                aria-label="PIN de entrega de 6 dígitos"
                className="w-36 min-h-[44px] sm:min-h-[36px] px-3.5 py-1.5 text-xs font-mono bg-[#F3F4F6] border border-[#E5E7EB] rounded-md text-[#111827] focus:outline-none focus:border-[#045743]"
              />
              <ActionButton
                variant="primary"
                size="sm"
                disabled={busy}
                onClick={() => void handleReleaseEscrow()}
              >
                <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Validar PIN y liberar Escrow</span>
              </ActionButton>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#1A1816]/10">
            {!isReleased && !isDispute && status !== 'DELIVERY_PIN_READY' && (
              <ActionButton
                variant="secondary"
                size="sm"
                disabled={busy}
                onClick={() => void handleSimulateArrival()}
              >
                <Truck className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Simular llegada</span>
              </ActionButton>
            )}

            {!isReleased && (
              <ActionButton
                variant="danger"
                size="sm"
                disabled={busy}
                onClick={() => void handleToggleDispute()}
              >
                <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {isDispute
                    ? 'Resolver disputa de prueba'
                    : 'Abrir disputa de prueba'}
                </span>
              </ActionButton>
            )}

            {onContactStore && (
              <ActionButton
                variant="ghost"
                size="sm"
                onClick={() => {
                  haptics.tap();
                  onContactStore(order.id);
                }}
              >
                <MessageSquare className="w-3.5 h-3.5 text-[#045743]" aria-hidden="true" />
                <span>Escribir a la tienda</span>
              </ActionButton>
            )}
          </div>

          {feedback && (
            <p
              role="status"
              aria-live="polite"
              className={`text-[11px] font-semibold ${
                feedback.ok ? 'text-[#1E3528]' : 'text-[#9E1B32]'
              }`}
            >
              {feedback.message}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
