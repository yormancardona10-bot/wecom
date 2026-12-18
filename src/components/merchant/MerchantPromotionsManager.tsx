import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { BadgePercent, Plus, Tag, X } from 'lucide-react';
import { formatCOP } from '../../data/catalog';
import { wecomDb } from '../../db/wecomDb';
import { useDialogA11y } from '../../hooks/useDialogA11y';
import type { OfficialStoreId, StorePromotionRecord } from '../../types/store';
import { sanitizePlainText } from '../../utils/securitySanitizer';
import { ActionButton } from '../ui/ActionButton';

export interface MerchantPromotionsManagerProps {
  storeId: OfficialStoreId;
}

interface PromoDraft {
  code: string;
  discountType: 'percent' | 'fixed';
  value: string;
  minOrderCop: string;
  description: string;
}

const INITIAL_DRAFT: PromoDraft = {
  code: '',
  discountType: 'percent',
  value: '',
  minOrderCop: '0',
  description: '',
};

function parsePositiveInt(raw: string): number {
  const digits = raw.replace(/[^\d]/g, '');
  if (!digits) return 0;
  const n = Number(digits);
  return Number.isFinite(n) ? Math.max(0, Math.round(n)) : 0;
}

function normalizePromoCode(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '')
    .replace(/[^A-Z0-9_-]/g, '');
}

export function MerchantPromotionsManager({
  storeId,
}: MerchantPromotionsManagerProps) {
  const [draftOpen, setDraftOpen] = useState(false);
  const [draft, setDraft] = useState<PromoDraft>(INITIAL_DRAFT);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  useDialogA11y(draftOpen, () => setDraftOpen(false));

  const promotions = useLiveQuery(
    async () => {
      const rows = await wecomDb.promotions.where('storeId').equals(storeId).toArray();
      return rows.sort((a, b) => b.createdAt - a.createdAt);
    },
    [storeId],
    [] as StorePromotionRecord[]
  );

  const activeCount = useMemo(
    () => promotions.filter((p) => p.active).length,
    [promotions]
  );

  useEffect(() => {
    if (!feedback) return;
    const timer = window.setTimeout(() => setFeedback(null), 2600);
    return () => window.clearTimeout(timer);
  }, [feedback]);

  const closeDraft = () => {
    setDraftOpen(false);
    setDraft(INITIAL_DRAFT);
    setSaving(false);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = normalizePromoCode(sanitizePlainText(draft.code, 24));
    const value = parsePositiveInt(draft.value);
    const minOrderCop = parsePositiveInt(draft.minOrderCop);
    const description = sanitizePlainText(draft.description, 140);

    if (code.length < 3) {
      setFeedback({
        ok: false,
        message: 'El código debe tener al menos 3 caracteres (A–Z, 0–9, - o _).',
      });
      return;
    }
    if (value <= 0) {
      setFeedback({
        ok: false,
        message:
          draft.discountType === 'percent'
            ? 'El porcentaje debe ser mayor a 0.'
            : 'El valor fijo debe ser mayor a 0 COP.',
      });
      return;
    }
    if (draft.discountType === 'percent' && value > 100) {
      setFeedback({
        ok: false,
        message: 'El porcentaje no puede ser mayor a 100.',
      });
      return;
    }

    const exists = await wecomDb.promotions
      .where('code')
      .equals(code)
      .first();
    if (exists) {
      setFeedback({
        ok: false,
        message: `El código ${code} ya existe en la base de datos.`,
      });
      return;
    }

    setSaving(true);
    try {
      const now = Date.now();
      const record: StorePromotionRecord = {
        id: `${storeId}-${now}-${Math.random().toString(36).slice(2, 8)}`,
        storeId,
        code,
        discountType: draft.discountType,
        value,
        minOrderCop,
        active: true,
        ...(description ? { description } : {}),
        createdAt: now,
      };
      await wecomDb.promotions.add(record);
      setFeedback({
        ok: true,
        message: `Cupón ${code} creado y activo.`,
      });
      closeDraft();
    } catch {
      setFeedback({
        ok: false,
        message: 'No se pudo crear el cupón. Intenta de nuevo.',
      });
      setSaving(false);
    }
  };

  const handleToggleActive = async (promo: StorePromotionRecord) => {
    setTogglingId(promo.id);
    try {
      await wecomDb.promotions.update(promo.id, { active: !promo.active });
      setFeedback({
        ok: true,
        message: !promo.active
          ? `Cupón ${promo.code} activado.`
          : `Cupón ${promo.code} pausado.`,
      });
    } finally {
      setTogglingId(null);
    }
  };

  return (
    <section
      aria-label="Gestión de promociones y cupones"
      className="w-full bg-[#FFFFFF] text-[#111827] border border-[#E5E7EB] rounded-2xl p-4 sm:p-6 space-y-5 tabular-nums"
    >
      <header className="flex flex-col gap-4 border-b border-[#E5E7EB] pb-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#045743] inline-flex items-center gap-1.5">
              <BadgePercent className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Promociones de tienda</span>
            </p>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[#111827]">
              Cupones
            </h2>
            <p className="text-xs text-[#57534E]">
              {promotions.length}{' '}
              {promotions.length === 1 ? 'cupón registrado' : 'cupones registrados'} ·{' '}
              <span className="text-[#045743] font-semibold">{activeCount} activos</span>
            </p>
          </div>

          <ActionButton
            variant="primary"
            size="md"
            onClick={() => {
              setFeedback(null);
              setDraftOpen(true);
            }}
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Nuevo cupón</span>
          </ActionButton>
        </div>

        {feedback && (
          <p
            role="status"
            className={`text-xs font-medium rounded-lg px-3 py-2 border ${
              feedback.ok
                ? 'text-[#045743] bg-[#045743]/[0.08] border-[#045743]/20'
                : 'text-[#9E1B32] bg-[#9E1B32]/[0.08] border-[#9E1B32]/20'
            }`}
          >
            {feedback.message}
          </p>
        )}
      </header>

      {promotions.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#E5E7EB] bg-[#F7F7F7] px-5 py-10 text-center space-y-2">
          <Tag className="w-5 h-5 mx-auto text-[#C84B28]" aria-hidden="true" />
          <p className="text-sm font-semibold text-[#111827]">
            Aún no tienes cupones creados
          </p>
          <p className="text-xs text-[#57534E] max-w-[44ch] mx-auto">
            Crea un cupón de descuento porcentual o fijo en COP para tus clientes.
          </p>
        </div>
      ) : (
        <ul className="grid grid-cols-1 gap-3">
          {promotions.map((promo) => (
            <li
              key={promo.id}
              className={`rounded-xl bg-[#F7F7F7] border border-[#E5E7EB] p-3.5 sm:p-4 ${
                promo.active ? '' : 'opacity-75'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold tracking-wider text-[#111827] bg-[#F7F7F7] border border-[#E5E7EB] px-2 py-0.5 rounded">
                      {promo.code}
                    </span>
                    <span
                      className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded border ${
                        promo.active
                          ? 'text-[#045743] border-[#045743]/25 bg-[#045743]/[0.08]'
                          : 'text-[#57534E] border-[#E5E7EB] bg-[#F7F7F7]'
                      }`}
                    >
                      {promo.active ? 'Activo' : 'Pausado'}
                    </span>
                  </div>
                  <p className="text-sm text-[#111827]">
                    {promo.discountType === 'percent'
                      ? `Descuento ${promo.value}%`
                      : `Descuento fijo ${formatCOP(promo.value)}`}
                    {promo.minOrderCop > 0 && (
                      <span className="text-[#57534E]">
                        {' '}
                        · Mínimo {formatCOP(promo.minOrderCop)}
                      </span>
                    )}
                  </p>
                  <p className="text-[11px] text-[#57534E] tabular-nums">
                    Creado el {new Date(promo.createdAt).toLocaleDateString('es-CO')}
                  </p>
                </div>

                <div className="shrink-0">
                  <ActionButton
                    variant={promo.active ? 'danger' : 'secondary'}
                    size="sm"
                    loading={togglingId === promo.id}
                    onClick={() => void handleToggleActive(promo)}
                  >
                    {promo.active ? 'Pausar' : 'Activar'}
                  </ActionButton>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {draftOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#1A1816]/45 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-4"
          onClick={closeDraft}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-[#E5E7EB] bg-[#FFFFFF] text-[#111827] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <header className="flex items-center justify-between gap-2 border-b border-[#E5E7EB] px-4 sm:px-5 py-4">
              <div className="space-y-0.5">
                <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#045743]">
                  Nuevo cupón
                </p>
                <h3 className="text-base sm:text-lg font-bold tracking-tight">
                  Crear promoción
                </h3>
              </div>
              <ActionButton
                variant="ghost"
                size="icon"
                aria-label="Cerrar"
                onClick={closeDraft}
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </ActionButton>
            </header>

            <form
              className="p-4 sm:p-5 space-y-4"
              onSubmit={handleCreate}
            >
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#111827]">
                  Código (code)
                </span>
                <input
                  value={draft.code}
                  onChange={(e) =>
                    setDraft((d) => ({
                      ...d,
                      code: e.target.value.toUpperCase(),
                    }))
                  }
                  placeholder="EJ: WECOM10"
                  className="w-full min-h-[44px] px-3.5 py-2.5 text-sm rounded-xl bg-[#F7F7F7] border border-[#E5E7EB] text-[#111827] font-mono placeholder:text-[#57534E]/70 focus:outline-none focus:border-[#1A1816]"
                  autoComplete="off"
                  required
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#111827]">
                    Tipo de descuento
                  </span>
                  <select
                    value={draft.discountType}
                    onChange={(e) =>
                      setDraft((d) => ({
                        ...d,
                        discountType: e.target.value as 'percent' | 'fixed',
                      }))
                    }
                    className="w-full min-h-[44px] px-3.5 py-2.5 text-sm rounded-xl bg-[#F7F7F7] border border-[#E5E7EB] text-[#111827] focus:outline-none focus:border-[#1A1816]"
                  >
                    <option value="percent">Porcentaje (%)</option>
                    <option value="fixed">Valor fijo (COP)</option>
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#111827]">
                    Valor
                  </span>
                  <input
                    inputMode="numeric"
                    value={draft.value}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, value: e.target.value }))
                    }
                    placeholder={
                      draft.discountType === 'percent' ? 'Ej: 15' : 'Ej: 10000'
                    }
                    className="w-full min-h-[44px] px-3.5 py-2.5 text-sm rounded-xl bg-[#F7F7F7] border border-[#E5E7EB] text-[#111827] tabular-nums placeholder:text-[#57534E]/70 focus:outline-none focus:border-[#1A1816]"
                    required
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#111827]">
                  Pedido mínimo (minOrderCop)
                </span>
                <input
                  inputMode="numeric"
                  value={draft.minOrderCop}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, minOrderCop: e.target.value }))
                  }
                  placeholder="0"
                  className="w-full min-h-[44px] px-3.5 py-2.5 text-sm rounded-xl bg-[#F7F7F7] border border-[#E5E7EB] text-[#111827] tabular-nums placeholder:text-[#57534E]/70 focus:outline-none focus:border-[#1A1816]"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#111827]">
                  Descripción (opcional)
                </span>
                <input
                  type="text"
                  value={draft.description}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, description: e.target.value }))
                  }
                  maxLength={140}
                  placeholder="Ej. Descuento especial de temporada"
                  className="w-full min-h-[44px] px-3.5 py-2.5 text-sm rounded-xl bg-[#F7F7F7] border border-[#E5E7EB] text-[#111827] placeholder:text-[#57534E]/70 focus:outline-none focus:border-[#1A1816]"
                />
              </label>

              <div className="rounded-xl border border-[#E5E7EB] bg-[#F7F7F7] p-3 text-xs text-[#57534E]">
                <p className="font-semibold text-[#111827] mb-1">
                  Vista previa
                </p>
                <p>
                  {draft.discountType === 'percent'
                    ? `-${parsePositiveInt(draft.value) || 0}% en el total`
                    : `-${formatCOP(parsePositiveInt(draft.value))} en el total`}
                  {parsePositiveInt(draft.minOrderCop) > 0
                    ? ` · Mínimo ${formatCOP(parsePositiveInt(draft.minOrderCop))}`
                    : ' · Sin mínimo'}
                </p>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <ActionButton
                  variant="secondary"
                  size="md"
                  type="button"
                  onClick={closeDraft}
                >
                  Cancelar
                </ActionButton>
                <ActionButton
                  variant="primary"
                  size="md"
                  type="submit"
                  loading={saving}
                >
                  Crear cupón
                </ActionButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
