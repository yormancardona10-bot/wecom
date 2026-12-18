import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Check,
  Pencil,
  Search,
  Sparkles,
  Store,
  X,
  Zap,
} from 'lucide-react';
import { CATEGORIES, formatCOP } from '../../data/catalog';
import {
  getOfficialStoreById,
  getOfficialStoreForProduct,
} from '../../data/officialStores';
import {
  dbRecordToProduct,
  productToDbRecord,
  wecomDb,
  type DbProductRecord,
} from '../../db/wecomDb';
import { useDialogA11y } from '../../hooks/useDialogA11y';
import type {
  CategoryId,
  OfficialStoreId,
  Product,
  ProductVariant,
} from '../../types/store';
import { sanitizePlainText } from '../../utils/securitySanitizer';
import { ActionButton } from '../ui/ActionButton';

export interface MerchantProductsManagerProps {
  storeId: OfficialStoreId;
  onOpenNewProduct: () => void;
}

interface EditDraft {
  name: string;
  shortLabel: string;
  categoryId: CategoryId;
  price: string;
  originalPrice: string;
  isFlashDeal: boolean;
  variants: ProductVariant[];
}

function parseCop(raw: string): number {
  const digits = raw.replace(/[^\d]/g, '');
  if (!digits) return 0;
  const value = Number(digits);
  return Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0;
}

function formatCopInput(value: number): string {
  return String(Math.max(0, Math.round(value)));
}

function buildDraft(product: Product): EditDraft {
  return {
    name: product.name,
    shortLabel: product.shortLabel,
    categoryId: product.categoryId,
    price: formatCopInput(product.price),
    originalPrice: formatCopInput(
      product.originalPrice > 0 ? product.originalPrice : product.price
    ),
    isFlashDeal: product.isFlashDeal,
    variants: product.variants.map((variant) => ({ ...variant })),
  };
}

function totalStock(variants: ProductVariant[]): number {
  return variants.reduce((sum, v) => sum + Math.max(0, v.stock), 0);
}

export function MerchantProductsManager({
  storeId,
  onOpenNewProduct,
}: MerchantProductsManagerProps) {
  const store = getOfficialStoreById(storeId);
  const [query, setQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<EditDraft | null>(null);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const storeRecords = useLiveQuery(
    async () => {
      const all = await wecomDb.products.toArray();
      return all.filter(
        (record) =>
          getOfficialStoreForProduct({
            categoryId: record.category,
            officialStoreId: record.officialStoreId,
          }).id === storeId
      );
    },
    [storeId],
    [] as DbProductRecord[]
  );

  const products = useMemo(
    () =>
      storeRecords
        .map((record) => ({
          record,
          product: dbRecordToProduct(record),
        }))
        .sort((a, b) => b.record.updatedAt - a.record.updatedAt),
    [storeRecords]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return products;
    return products.filter(({ record, product }) => {
      const categoryName =
        CATEGORIES.find((c) => c.id === product.categoryId)?.name ?? '';
      return (
        product.name.toLowerCase().includes(q) ||
        product.shortLabel.toLowerCase().includes(q) ||
        record.code.toLowerCase().includes(q) ||
        categoryName.toLowerCase().includes(q)
      );
    });
  }, [products, query]);

  const activeCount = useMemo(
    () => products.filter(({ record }) => record.isActive !== false).length,
    [products]
  );

  const pausedCount = products.length - activeCount;

  const closeEditor = () => {
    setEditingId(null);
    setDraft(null);
    setSaving(false);
  };

  useDialogA11y(editingId !== null, closeEditor);

  useEffect(() => {
    if (!feedback) return;
    const timer = window.setTimeout(() => setFeedback(null), 2400);
    return () => window.clearTimeout(timer);
  }, [feedback]);

  const openEditor = (record: DbProductRecord, product: Product) => {
    setEditingId(record.id);
    setDraft(buildDraft(product));
    setFeedback(null);
  };

  const handleToggleActive = async (
    record: DbProductRecord,
    nextActive: boolean
  ) => {
    setTogglingId(record.id);
    try {
      await wecomDb.products.update(record.id, {
        isActive: nextActive,
        updatedAt: Date.now(),
      });
      setFeedback(
        nextActive
          ? `${record.shortLabel || record.name} quedó Activo en el escaparate.`
          : `${record.shortLabel || record.name} quedó Pausado.`
      );
    } finally {
      setTogglingId(null);
    }
  };

  const updateVariantStock = (variantId: string, raw: string) => {
    const stock = parseCop(raw);
    setDraft((prev) =>
      prev
        ? {
            ...prev,
            variants: prev.variants.map((v) =>
              v.id === variantId ? { ...v, stock } : v
            ),
          }
        : prev
    );
  };

  const handleSave = async () => {
    if (!draft || !editingId) return;
    const record = storeRecords.find((r) => r.id === editingId);
    if (!record) {
      closeEditor();
      return;
    }
    const currentProduct = dbRecordToProduct(record);
    const price = parseCop(draft.price);
    const originalRaw = parseCop(draft.originalPrice);
    const originalPrice = originalRaw > 0 ? originalRaw : price;
    const discountPercent =
      originalPrice > price && originalPrice > 0
        ? Math.round(((originalPrice - price) / originalPrice) * 100)
        : 0;

    const sanitizedName =
      sanitizePlainText(draft.name, 120) ||
      sanitizePlainText(currentProduct.name, 120);
    const sanitizedShortLabel =
      sanitizePlainText(draft.shortLabel, 60) ||
      sanitizedName ||
      sanitizePlainText(currentProduct.shortLabel, 60);

    const merged: Product = {
      ...currentProduct,
      name: sanitizedName,
      shortLabel: sanitizedShortLabel,
      categoryId: draft.categoryId,
      price,
      originalPrice,
      discountPercent,
      isFlashDeal: draft.isFlashDeal,
      variants: draft.variants.map((v) => ({
        ...v,
        label: sanitizePlainText(v.label, 40),
        stock: Math.max(0, Math.round(v.stock)),
      })),
    };

    const nextRecord = productToDbRecord(merged, Date.now());
    setSaving(true);
    try {
      await wecomDb.products.put({
        ...nextRecord,
        officialStoreId: storeId,
        isActive: record.isActive !== false,
      });
      setFeedback(`Cambios guardados en ${merged.shortLabel || merged.name}.`);
      closeEditor();
    } finally {
      setSaving(false);
    }
  };

  const previewPrice = draft ? parseCop(draft.price) : 0;
  const previewOriginal = draft ? parseCop(draft.originalPrice) : 0;

  return (
    <section
      aria-label="Gestor de piezas de la tienda"
      className="w-full bg-[#FFFFFF] text-[#111827] border border-[#E5E7EB] rounded-2xl p-4 sm:p-6 space-y-5 tabular-nums"
    >
      {/* Cabecera editorial */}
      <header className="flex flex-col gap-4 border-b border-[#E5E7EB] pb-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#045743] inline-flex items-center gap-1.5">
              <Store className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Inventario de tienda oficial</span>
            </p>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[#111827]">
              {store?.name ?? 'Mi tienda'}
            </h2>
            <p className="text-xs text-[#57534E]">
              {products.length}{' '}
              {products.length === 1 ? 'pieza publicada' : 'piezas publicadas'} ·{' '}
              <span className="text-[#045743] font-semibold">
                {activeCount} activas
              </span>{' '}
              ·{' '}
              <span className="text-[#C84B28] font-semibold">
                {pausedCount} pausadas
              </span>
            </p>
          </div>

          <ActionButton
            variant="primary"
            size="md"
            onClick={onOpenNewProduct}
          >
            <span>+ Nueva pieza</span>
          </ActionButton>
        </div>

        {/* Buscador interno */}
        <div className="relative">
          <Search
            className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#57534E] pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar por título, SKU o categoría…"
            aria-label="Buscar piezas de la tienda"
            className="w-full min-h-[44px] pl-10 pr-10 py-2.5 rounded-xl bg-[#F7F7F7] border border-[#E5E7EB] text-sm text-[#111827] placeholder:text-[#57534E]/70 focus:outline-none focus:border-[#1A1816] transition-colors"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Limpiar búsqueda"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full inline-flex items-center justify-center text-[#57534E] hover:text-[#111827] hover:bg-[#1A1816]/[0.06] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        {feedback && (
          <p
            role="status"
            className="text-xs font-medium text-[#045743] bg-[#045743]/[0.08] border border-[#045743]/20 rounded-lg px-3 py-2"
          >
            {feedback}
          </p>
        )}
      </header>

      {/* Listado */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#E5E7EB] bg-[#F7F7F7] px-5 py-10 text-center space-y-2">
          <Sparkles
            className="w-5 h-5 mx-auto text-[#C84B28]"
            aria-hidden="true"
          />
          <p className="text-sm font-semibold text-[#111827]">
            {products.length === 0
              ? 'Aún no tienes piezas en esta tienda'
              : 'Sin resultados para tu búsqueda'}
          </p>
          <p className="text-xs text-[#57534E] max-w-[44ch] mx-auto">
            {products.length === 0
              ? 'Publica tu primera pieza para que aparezca en el escaparate orbital de WECOM.'
              : 'Prueba con otro título, SKU o categoría.'}
          </p>
        </div>
      ) : (
        <ul className="grid grid-cols-1 gap-3">
          {filtered.map(({ record, product }) => {
            const isActive = record.isActive !== false;
            const stock = totalStock(product.variants);
            const categoryName =
              CATEGORIES.find((c) => c.id === product.categoryId)?.name ??
              product.categoryId;

            return (
              <li
                key={record.id}
                className={`rounded-xl bg-[#F7F7F7] border border-[#E5E7EB] p-3.5 sm:p-4 transition-opacity ${
                  isActive ? '' : 'opacity-70'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                  <div className="flex items-start gap-3.5 min-w-0 flex-1">
                    <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-lg overflow-hidden bg-[#F7F7F7] border border-[#E5E7EB] shrink-0">
                      <img
                        src={product.image}
                        alt={product.imageAlt || product.name}
                        loading="lazy"
                        className={`w-full h-full object-cover ${
                          isActive ? '' : 'grayscale'
                        }`}
                      />
                    </div>

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-[10px] uppercase tracking-wider text-[#57534E]">
                          {record.code}
                        </span>
                        <span className="font-mono text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#F7F7F7] border border-[#E5E7EB] text-[#111827]">
                          {categoryName}
                        </span>
                        {product.isFlashDeal && (
                          <span className="font-mono text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#C84B28]/12 text-[#C84B28] border border-[#C84B28]/25 inline-flex items-center gap-1">
                            <Zap className="w-2.5 h-2.5" aria-hidden="true" />
                            Oferta Relámpago
                          </span>
                        )}
                      </div>
                      <h3 className="text-sm font-bold text-[#111827] leading-snug truncate">
                        {product.name}
                      </h3>
                      <p className="text-xs text-[#57534E] truncate">
                        {product.shortLabel}
                      </p>
                      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 pt-0.5">
                        <span className="text-sm font-bold text-[#111827] tabular-nums">
                          {formatCOP(product.price)}
                        </span>
                        {product.originalPrice > product.price && (
                          <span className="text-[11px] text-[#57534E] line-through tabular-nums">
                            {formatCOP(product.originalPrice)}
                          </span>
                        )}
                        {product.discountPercent > 0 && (
                          <span className="text-[11px] font-bold text-[#C84B28] tabular-nums">
                            -{product.discountPercent}%
                          </span>
                        )}
                        <span className="text-[11px] text-[#57534E] tabular-nums">
                          · {stock}{' '}
                          {stock === 1 ? 'unidad' : 'unidades'} en stock
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 border-t border-[#E5E7EB] pt-3 sm:border-t-0 sm:pt-0">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={isActive}
                        aria-label={`${isActive ? 'Pausar' : 'Activar'} ${product.name}`}
                        disabled={togglingId === record.id}
                        onClick={() =>
                          void handleToggleActive(record, !isActive)
                        }
                        className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A1816] ${
                          isActive
                            ? 'bg-[#045743] border-[#045743]'
                            : 'bg-[#E5E7EB] border-[#E5E7EB]'
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className={`inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
                            isActive ? 'translate-x-6' : 'translate-x-1'
                          }`}
                        />
                      </button>
                      <span
                        className={`font-mono text-[10px] font-bold uppercase tracking-wider ${
                          isActive ? 'text-[#045743]' : 'text-[#57534E]'
                        }`}
                      >
                        {isActive ? 'Activo' : 'Pausado'}
                      </span>
                    </div>

                    <ActionButton
                      variant="secondary"
                      size="sm"
                      onClick={() => openEditor(record, product)}
                    >
                      <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Editar pieza</span>
                    </ActionButton>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {/* Modal de edición */}
      {editingId && draft && (
        <div
          className="fixed inset-0 z-50 bg-[#1A1816]/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="merchant-edit-product-title"
          onClick={closeEditor}
        >
          <div
            data-lenis-prevent
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-2xl max-h-[92vh] overflow-y-auto bg-[#FFFFFF] text-[#111827] border border-[#E5E7EB] rounded-t-2xl sm:rounded-2xl shadow-2xl p-5 sm:p-6 space-y-5 tabular-nums"
          >
            <div className="flex items-start justify-between gap-4 border-b border-[#E5E7EB] pb-4">
              <div className="space-y-1">
                <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#C84B28] inline-flex items-center gap-1.5">
                  <Pencil className="w-3 h-3" aria-hidden="true" />
                  <span>Edición de catálogo</span>
                </p>
                <h3
                  id="merchant-edit-product-title"
                  className="text-lg sm:text-xl font-bold tracking-tight"
                >
                  Editar pieza
                </h3>
              </div>
              <ActionButton
                variant="ghost"
                size="icon"
                onClick={closeEditor}
                aria-label="Cerrar edición de pieza"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </ActionButton>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block space-y-1.5 sm:col-span-2">
                <span className="text-xs font-semibold text-[#111827]">
                  Título de la pieza
                </span>
                <input
                  type="text"
                  value={draft.name}
                  onChange={(e) =>
                    setDraft({ ...draft, name: e.target.value })
                  }
                  placeholder="Ej. Audífonos de titanio WECOM"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-lg bg-[#F7F7F7] border border-[#E5E7EB] text-sm focus:outline-none focus:border-[#1A1816]"
                />
              </label>

              <label className="block space-y-1.5 sm:col-span-2">
                <span className="text-xs font-semibold text-[#111827]">
                  Etiqueta corta
                </span>
                <input
                  type="text"
                  value={draft.shortLabel}
                  onChange={(e) =>
                    setDraft({ ...draft, shortLabel: e.target.value })
                  }
                  placeholder="Nombre breve para tarjetas y riel"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-lg bg-[#F7F7F7] border border-[#E5E7EB] text-sm focus:outline-none focus:border-[#1A1816]"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[#111827]">
                  Categoría
                </span>
                <select
                  value={draft.categoryId}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      categoryId: e.target.value as CategoryId,
                    })
                  }
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-lg bg-[#F7F7F7] border border-[#E5E7EB] text-sm focus:outline-none focus:border-[#1A1816]"
                >
                  {CATEGORIES.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#111827]">
                    Precio COP
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={draft.price}
                    onChange={(e) =>
                      setDraft({ ...draft, price: e.target.value })
                    }
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-lg bg-[#F7F7F7] border border-[#E5E7EB] text-sm tabular-nums focus:outline-none focus:border-[#1A1816]"
                  />
                  <span className="block text-[11px] text-[#57534E] tabular-nums">
                    {formatCOP(previewPrice)}
                  </span>
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#111827]">
                    Precio anterior
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={draft.originalPrice}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        originalPrice: e.target.value,
                      })
                    }
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-lg bg-[#F7F7F7] border border-[#E5E7EB] text-sm tabular-nums focus:outline-none focus:border-[#1A1816]"
                  />
                  <span className="block text-[11px] text-[#57534E] tabular-nums">
                    {formatCOP(previewOriginal)}
                  </span>
                </label>
              </div>
            </div>

            {/* Stock por variante */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-semibold text-[#111827]">
                  Stock por variante
                </span>
                <span className="text-[11px] text-[#57534E] tabular-nums">
                  Total: {totalStock(draft.variants)}{' '}
                  {totalStock(draft.variants) === 1 ? 'unidad' : 'unidades'}
                </span>
              </div>

              {draft.variants.length === 0 ? (
                <p className="text-xs text-[#57534E] rounded-lg border border-dashed border-[#E5E7EB] bg-[#F7F7F7] px-3 py-3">
                  Esta pieza no tiene variantes registradas.
                </p>
              ) : (
                <ul className="space-y-2">
                  {draft.variants.map((variant) => (
                    <li
                      key={variant.id}
                      className="flex items-center justify-between gap-3 rounded-lg bg-[#F7F7F7] border border-[#E5E7EB] px-3 py-2.5"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-4 h-4 rounded-full border border-[#E5E7EB] shrink-0"
                          style={{ backgroundColor: variant.colorHex }}
                          aria-hidden="true"
                        />
                        <span className="text-xs font-medium text-[#111827] truncate">
                          {variant.label}
                        </span>
                      </div>
                      <label className="flex items-center gap-2 shrink-0">
                        <span className="text-[11px] text-[#57534E]">
                          Unidades
                        </span>
                        <input
                          type="number"
                          min={0}
                          step={1}
                          inputMode="numeric"
                          value={variant.stock}
                          onChange={(e) =>
                            updateVariantStock(variant.id, e.target.value)
                          }
                          aria-label={`Stock de ${variant.label}`}
                          className="w-20 min-h-[40px] px-2.5 py-1.5 rounded-lg bg-[#F7F7F7] border border-[#E5E7EB] text-sm text-right tabular-nums focus:outline-none focus:border-[#1A1816]"
                        />
                      </label>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Oferta Relámpago */}
            <div className="flex items-center justify-between gap-4 rounded-xl bg-[#F7F7F7] border border-[#E5E7EB] px-4 py-3">
              <div className="space-y-0.5">
                <p className="text-xs font-bold text-[#111827] inline-flex items-center gap-1.5">
                  <Zap
                    className="w-3.5 h-3.5 text-[#C84B28]"
                    aria-hidden="true"
                  />
                  <span>Oferta Relámpago</span>
                </p>
                <p className="text-[11px] text-[#57534E]">
                  Destaca la pieza en el módulo de ofertas por tiempo limitado.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={draft.isFlashDeal}
                aria-label="Activar Oferta Relámpago"
                onClick={() =>
                  setDraft({ ...draft, isFlashDeal: !draft.isFlashDeal })
                }
                className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A1816] ${
                  draft.isFlashDeal
                    ? 'bg-[#C84B28] border-[#C84B28]'
                    : 'bg-[#E5E7EB] border-[#E5E7EB]'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
                    draft.isFlashDeal ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 border-t border-[#E5E7EB] pt-4">
              <ActionButton
                variant="ghost"
                size="md"
                onClick={closeEditor}
                disabled={saving}
              >
                Cancelar
              </ActionButton>
              <ActionButton
                variant="primary"
                size="md"
                loading={saving}
                disabled={saving || parseCop(draft.price) <= 0}
                onClick={() => void handleSave()}
              >
                <Check className="w-4 h-4" aria-hidden="true" />
                <span>Guardar cambios</span>
              </ActionButton>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

export default MerchantProductsManager;
