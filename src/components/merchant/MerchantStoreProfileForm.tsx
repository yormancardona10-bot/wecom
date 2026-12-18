import { useCallback, useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Phone, Store, TrendingUp } from 'lucide-react';
import { ensureStoresSeeded, wecomDb } from '../../db/wecomDb';
import type {
  AntioquiaMunicipality,
  OfficialStoreId,
  StoreProfileRecord,
} from '../../types/store';
import {
  sanitizeExternalUrl,
  sanitizePlainText,
} from '../../utils/securitySanitizer';
import { ActionButton } from '../ui/ActionButton';
import { pushEditorialToast } from '../ui/EditorialToast';

const MUNICIPIOS: AntioquiaMunicipality[] = [
  'Medellín',
  'Itagüí',
  'Envigado',
  'Sabaneta',
  'Bello',
];

const FIELD_LABELS: Record<keyof Pick<StoreProfileRecord, 'name' | 'description' | 'municipality' | 'neighborhood' | 'whatsapp' | 'schedule' | 'dispatchPromise'>, string> = {
  name: 'Nombre comercial',
  description: 'Descripción',
  municipality: 'Municipio de Antioquia',
  neighborhood: 'Barrio',
  whatsapp: 'WhatsApp',
  schedule: 'Horario de atención',
  dispatchPromise: 'Promesa de despacho',
};

export function MerchantStoreProfileForm({
  storeId,
}: {
  storeId: OfficialStoreId;
}) {
  const store = useLiveQuery(
    () => wecomDb.stores.get(storeId),
    [storeId],
    undefined
  );

  useEffect(() => {
    ensureStoresSeeded();
  }, [storeId]);

  const [draft, setDraft] = useState<StoreProfileRecord | null>(null);
  const [saving, setSaving] = useState(false);
  const [websiteError, setWebsiteError] = useState<string | null>(null);

  useEffect(() => {
    if (store) setDraft(store);
  }, [store]);

  const setField = useCallback(
    <K extends keyof StoreProfileRecord>(
      field: K,
      value: StoreProfileRecord[K]
    ) => {
      setDraft((prev) => (prev ? { ...prev, [field]: value } : null));
    },
    []
  );

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!draft) return;

    const trimmedWebsite = (draft.websiteUrl ?? '').trim();
    let safeWebsiteUrl: string | undefined;
    if (trimmedWebsite) {
      const validated = sanitizeExternalUrl(draft.websiteUrl ?? '');
      if (!validated) {
        setWebsiteError('La URL externa no es segura. Usa https:// o http://');
        return;
      }
      safeWebsiteUrl = validated;
    }

    setWebsiteError(null);
    setSaving(true);
    try {
      await wecomDb.stores.put({
        ...draft,
        name: sanitizePlainText(draft.name, 80),
        description: sanitizePlainText(draft.description, 400),
        neighborhood: sanitizePlainText(draft.neighborhood, 80),
        whatsapp: sanitizePlainText(draft.whatsapp, 32),
        schedule: sanitizePlainText(draft.schedule, 80),
        dispatchPromise: sanitizePlainText(draft.dispatchPromise, 120),
        websiteUrl: safeWebsiteUrl,
        updatedAt: Date.now(),
      });
      pushEditorialToast({
        title: 'Perfil guardado',
        description: 'Los cambios de la tienda se guardaron correctamente.',
        tone: 'success',
      });
    } catch {
      pushEditorialToast({
        title: 'Error al guardar',
        description: 'No se pudo actualizar el perfil de la tienda.',
        tone: 'warning',
      });
    } finally {
      setSaving(false);
    }
  };

  if (!draft) return null;

  return (
    <section
      className="bg-[#FFFFFF] text-[#111827] border border-[#E5E7EB] rounded-2xl p-6 md:p-8 shadow-sm"
    >
      <div className="flex items-center gap-2 mb-6">
        <Store className="w-5 h-5 text-[#045743]" />
        <h2 className="text-base font-semibold tracking-tight">Perfil de la tienda</h2>
      </div>

      <form onSubmit={handleSave} className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
        <div className="col-span-full">
          <label className="block text-xs font-semibold text-[#111827]/85 mb-1.5">
            {FIELD_LABELS.name}
          </label>
          <input
            name="name"
            value={draft.name}
            onChange={(e) => setField('name', e.target.value)}
            className="w-full rounded border border-[#E5E7EB] bg-[#F7F7F7] text-[#111827] px-3 py-2.5 text-sm focus:border-[#045743] focus:ring-1 focus:ring-[#045743] outline-none"
            required
          />
        </div>

        <div className="col-span-full">
          <label className="block text-xs font-semibold text-[#111827]/85 mb-1.5">
            {FIELD_LABELS.description}
          </label>
          <textarea
            name="description"
            value={draft.description}
            onChange={(e) => setField('description', e.target.value)}
            rows={3}
            className="w-full rounded border border-[#E5E7EB] bg-[#F7F7F7] text-[#111827] px-3 py-2.5 text-sm focus:border-[#045743] focus:ring-1 focus:ring-[#045743] outline-none resize-none"
            required
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#111827]/85 mb-1.5">
            {FIELD_LABELS.municipality}
          </label>
          <select
            name="municipality"
            value={draft.municipality}
            onChange={(e) => setField('municipality', e.target.value as AntioquiaMunicipality)}
            className="w-full rounded border border-[#E5E7EB] bg-[#F7F7F7] text-[#111827] px-3 py-2.5 text-sm focus:border-[#045743] focus:ring-1 focus:ring-[#045743] outline-none"
          >
            {MUNICIPIOS.map((municipio) => (
              <option key={municipio} value={municipio}>
                {municipio}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#111827]/85 mb-1.5">
            {FIELD_LABELS.neighborhood}
          </label>
          <input
            name="neighborhood"
            value={draft.neighborhood}
            onChange={(e) => setField('neighborhood', e.target.value)}
            className="w-full rounded border border-[#E5E7EB] bg-[#F7F7F7] text-[#111827] px-3 py-2.5 text-sm focus:border-[#045743] focus:ring-1 focus:ring-[#045743] outline-none"
            required
          />
        </div>

        <div className="col-span-full">
          <div className="flex items-center gap-2 mb-1.5">
            <Phone className="w-4 h-4 text-[#111827]/60 shrink-0" />
            <label className="text-xs font-semibold text-[#111827]/85">
              {FIELD_LABELS.whatsapp}
            </label>
          </div>
          <input
            name="whatsapp"
            type="tel"
            value={draft.whatsapp}
            onChange={(e) => setField('whatsapp', e.target.value)}
            placeholder="+57 300 000 0000"
            className="w-full rounded border border-[#E5E7EB] bg-[#F7F7F7] text-[#111827] px-3 py-2.5 text-sm focus:border-[#045743] focus:ring-1 focus:ring-[#045743] outline-none"
            required
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#111827]/85 mb-1.5">
            {FIELD_LABELS.schedule}
          </label>
          <input
            name="schedule"
            value={draft.schedule}
            onChange={(e) => setField('schedule', e.target.value)}
            placeholder="Lun–Sáb 9:00 a.m. – 6:00 p.m."
            className="w-full rounded border border-[#E5E7EB] bg-[#F7F7F7] text-[#111827] px-3 py-2.5 text-sm focus:border-[#045743] focus:ring-1 focus:ring-[#045743] outline-none"
            required
          />
        </div>

        <div className="col-span-full">
          <label className="block text-xs font-semibold text-[#111827]/85 mb-1.5">
            {FIELD_LABELS.dispatchPromise}
          </label>
          <input
            name="dispatchPromise"
            value={draft.dispatchPromise}
            onChange={(e) => setField('dispatchPromise', e.target.value)}
            placeholder="Despacho mismo día en Valle de Aburrá (2–4 h)"
            className="w-full rounded border border-[#E5E7EB] bg-[#F7F7F7] text-[#111827] px-3 py-2.5 text-sm focus:border-[#045743] focus:ring-1 focus:ring-[#045743] outline-none"
            required
          />
        </div>

        <div className="col-span-full">
          <label className="block text-xs font-semibold text-[#111827]/85 mb-1.5">
            Sitio web o catálogo externo (opcional)
          </label>
          <input
            name="websiteUrl"
            type="text"
            value={draft.websiteUrl ?? ''}
            onChange={(e) => {
              setField('websiteUrl', e.target.value);
              if (websiteError) setWebsiteError(null);
            }}
            aria-label="Sitio web o catálogo externo"
            placeholder="https://tutienda.com"
            className="w-full rounded border border-[#E5E7EB] bg-[#F7F7F7] text-[#111827] px-3 py-2.5 text-sm focus:border-[#045743] focus:ring-1 focus:ring-[#045743] outline-none"
          />
          {websiteError && (
            <p
              role="alert"
              className="mt-2 text-xs font-medium text-[#9E1B32] bg-[#9E1B32]/10 border border-[#9E1B32]/20 rounded px-3 py-2"
            >
              {websiteError}
            </p>
          )}
        </div>

        <div className="col-span-full pt-2 border-t border-[#E5E7EB]">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-[#045743] shrink-0" />
            <span className="text-xs text-[#111827]/60">
              Los cambios se persisten en la base de la tienda
            </span>
          </div>
          <ActionButton
            type="submit"
            variant="primary"
            surface="light"
            size="md"
            fullWidth
            loading={saving}
            className="mt-4 bg-[#045743] border-[#045743] text-[#FFFFFF] hover:bg-[#034736] hover:border-[#034736]"
          >
            Guardar perfil
          </ActionButton>
        </div>
      </form>
    </section>
  );
}
