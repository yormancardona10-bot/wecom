import { useMemo, useState, type ChangeEvent } from 'react';
import { Check, ImagePlus, Plus, Sparkles, Upload, X } from 'lucide-react';
import { CATEGORIES, formatCOP, PRODUCTS } from '../data/catalog';
import { upsertPublishedProduct } from '../db/wecomDb';
import { useDialogA11y } from '../hooks/useDialogA11y';
import type { CategoryId, Product } from '../types/store';
import { haptics } from '../utils/haptics';
import { processSnapPhotoFile, type ProcessedSnapPhoto } from '../utils/imageProcessor';
import { computeMarketPriceBand } from '../utils/negotiation';
import { ActionButton } from './ui/ActionButton';

interface SellerPublishModalProps {
  isOpen: boolean;
  catalogProducts?: Product[];
  onPublished: (product: Product) => void;
  onClose: () => void;
}

export function SellerPublishModal({
  isOpen,
  catalogProducts = PRODUCTS,
  onPublished,
  onClose,
}: SellerPublishModalProps) {
  const [photos, setPhotos] = useState<ProcessedSnapPhoto[]>([]);
  const [processing, setProcessing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [categoryId, setCategoryId] = useState<CategoryId>('tech-core');
  const [priceCop, setPriceCop] = useState('89900');
  const [originalPriceCop, setOriginalPriceCop] = useState('129900');
  const [variantLabel, setVariantLabel] = useState('Edición Estudio');
  const [description, setDescription] = useState('');
  const [previewHovered, setPreviewHovered] = useState(false);

  useDialogA11y(isOpen, onClose);

  const categoryBand = useMemo(() => {
    const items = catalogProducts.filter((p) => p.categoryId === categoryId);
    const pool = items.length > 0 ? items : catalogProducts;
    const avgPrice =
      pool.reduce((acc, p) => acc + p.price, 0) / Math.max(1, pool.length);
    const avgOriginal =
      pool.reduce((acc, p) => acc + p.originalPrice, 0) /
      Math.max(1, pool.length);
    return computeMarketPriceBand(
      Math.round(avgPrice / 100) * 100,
      Math.round(avgOriginal / 100) * 100
    );
  }, [catalogProducts, categoryId]);

  if (!isOpen) return null;

  const selectedCategory =
    CATEGORIES.find((c) => c.id === categoryId) ?? CATEGORIES[0];
  const dominantColor = photos[0]?.dominantHex ?? selectedCategory.accentColor;

  const handleFilesSelected = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []).slice(0, 3);
    if (files.length === 0) return;

    setProcessing(true);
    setErrorMsg(null);
    try {
      const processed = await Promise.all(files.map(processSnapPhotoFile));
      setPhotos(processed);
      if (processed[0]) {
        setCategoryId(processed[0].suggestedCategoryId);
      }
      haptics.tap();
    } catch {
      setErrorMsg('No pudimos procesar una de las fotografías. Prueba con JPG, PNG o WebP.');
    } finally {
      setProcessing(false);
      e.target.value = '';
    }
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericPrice = Math.max(5000, Math.round(Number(priceCop) || 0));
    const numericOriginal = Math.max(
      numericPrice + 5000,
      Math.round(Number(originalPriceCop) || numericPrice * 1.35)
    );

    if (!name.trim()) {
      setErrorMsg('Ingresa un título para tu pieza editorial.');
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    try {
      const now = Date.now();
      const shortWords = name.trim().split(/\s+/).slice(0, 3).join(' ');
      const discountPercent = Math.max(
        5,
        Math.min(75, Math.round(((numericOriginal - numericPrice) / numericOriginal) * 100))
      );

      const newId = `snap-${now.toString(36)}`;
      const newProduct: Product = {
        id: newId,
        code: `SNP-${String(now).slice(-4)}`,
        categoryId,
        name: name.trim(),
        shortLabel: shortWords,
        price: numericPrice,
        originalPrice: numericOriginal,
        discountPercent,
        rating: 4.9,
        reviewCount: 1,
        soldCount: 1,
        viewsCount: 18,
        image: photos[0]?.dataUrl ?? selectedCategory.heroImage,
        imageAlt: name.trim(),
        description:
          description.trim() ||
          `${name.trim()} publicado localmente con compresión WebP sin EXIF y protección Escrow WECOM.`,
        specs: [
          'Publicado vía Snap-to-List local',
          'Foto optimizada WebP (sin metadatos EXIF)',
          'Garantía de custodia Escrow WECOM',
        ],
        isFlashDeal: discountPercent >= 25,
        isTopSeller: false,
        variants: [
          {
            id: `${newId}-v1`,
            label: variantLabel.trim() || 'Edición Única',
            colorHex: dominantColor,
            stock: 6,
          },
        ],
      };

      await upsertPublishedProduct(newProduct);
      haptics.reward();
      onPublished(newProduct);
      setName('');
      setDescription('');
      setPhotos([]);
      onClose();
    } catch {
      setErrorMsg('No se pudo guardar el producto en IndexedDB.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="seller-publish-title"
      onClick={onClose}
    >
      <div
        data-lenis-prevent
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl max-h-[92vh] bg-[#F5F1E8] text-[#1C1917] border border-[#1C1917]/15 rounded-3xl shadow-2xl flex flex-col overflow-hidden"
      >
        <div className="px-5 sm:px-6 py-4 border-b border-[#1C1917]/10 flex items-center justify-between gap-4 bg-white/75">
          <div>
            <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#C84B28] inline-flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Snap-to-List Local · WebP sin EXIF</span>
            </p>
            <h2
              id="seller-publish-title"
              className="text-xl font-bold tracking-tight mt-0.5"
            >
              Publicar nueva pieza en WECOM
            </h2>
          </div>

          <ActionButton
            variant="ghost"
            size="icon"
            onClick={onClose}
            aria-label="Cerrar publicador"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </ActionButton>
        </div>

        <form
          onSubmit={(e) => void handlePublish(e)}
          className="flex-1 overflow-y-auto p-5 sm:p-6 grid grid-cols-1 md:grid-cols-12 gap-6"
        >
          {/* Izquierda: Subida de fotos + Preview difuminada/hover */}
          <div className="md:col-span-5 space-y-4">
            <label className="block p-4 rounded-2xl border border-dashed border-[#1C1917]/25 bg-white hover:bg-[#ECE6DA]/50 text-center space-y-2 cursor-pointer transition-colors">
              <Upload className="w-5 h-5 mx-auto text-[#C84B28]" aria-hidden="true" />
              <p className="text-xs font-bold">
                {processing
                  ? 'Comprimiendo WebP y limpiando EXIF...'
                  : 'Subir 1–3 fotos del producto'}
              </p>
              <p className="text-[11px] text-[#57534E]">
                Máx 1200px · Extracción automática de color
              </p>
              <input
                type="file"
                accept="image/*"
                multiple
                onChange={(e) => void handleFilesSelected(e)}
                className="hidden"
              />
            </label>

            {photos.length > 0 && (
              <div className="flex gap-2">
                {photos.map((ph, idx) => (
                  <div
                    key={`${ph.dominantHex}-${idx}`}
                    className="w-16 h-16 rounded-xl overflow-hidden border border-[#1C1917]/15 bg-white shrink-0"
                  >
                    <img
                      src={ph.dataUrl}
                      alt={`Foto ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                  </div>
                ))}
              </div>
            )}

            {/* Previsualización Editorial (Reposo difuminado / Hover) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold text-[#57534E]">
                  Previsualización de tarjeta
                </span>
                <ActionButton
                  variant="ghost"
                  size="sm"
                  onClick={() => setPreviewHovered((p) => !p)}
                  className="text-[#C84B28] hover:text-[#C84B28] px-2"
                >
                  {previewHovered ? 'Ver en reposo' : 'Simular hover'}
                </ActionButton>
              </div>

              <div
                onMouseEnter={() => setPreviewHovered(true)}
                onMouseLeave={() => setPreviewHovered(false)}
                style={{
                  backgroundColor: previewHovered
                    ? selectedCategory.bgColor
                    : '#F5F1E8',
                }}
                className="p-5 rounded-2xl border border-[#1C1917]/12 transition-colors duration-300 flex flex-col items-center justify-center gap-3 min-h-[210px]"
              >
                <div
                  className={`w-28 h-28 rounded-xl overflow-hidden border transition-all duration-300 ${
                    previewHovered
                      ? 'blur-none opacity-100 scale-100 -rotate-3 border-white/30 shadow-xl'
                      : 'blur-[5px] opacity-55 scale-95 border-[#1C1917]/10'
                  }`}
                >
                  <img
                    src={photos[0]?.dataUrl ?? selectedCategory.heroImage}
                    alt="Previsualización de pieza"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="text-center">
                  <p
                    className={`text-xs font-bold ${
                      previewHovered ? 'text-white' : 'text-[#1C1917]'
                    }`}
                  >
                    {name.trim() || 'Nombre de tu pieza'}
                  </p>
                  <p
                    className={`font-mono text-[10px] mt-0.5 ${
                      previewHovered ? 'text-white/80' : 'text-[#57534E]'
                    }`}
                  >
                    {selectedCategory.name} · Color {dominantColor}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Derecha: Formulario + Banda de Liquidez */}
          <div className="md:col-span-7 space-y-3.5">
            {errorMsg && (
              <p className="p-3 rounded-xl bg-[#9E1B32]/10 text-[#9E1B32] text-xs font-semibold">
                {errorMsg}
              </p>
            )}

            <div className="space-y-1">
              <label className="block text-xs font-semibold">
                Nombre del producto
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ej. Lámpara Mineral Bronce Plegable"
                className="w-full px-3.5 py-2.5 text-xs bg-white border border-[#1C1917]/15 rounded-xl focus:outline-none focus:border-[#1C1917]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="block text-xs font-semibold">
                  Colección sugerida
                </label>
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value as CategoryId)}
                  className="w-full px-3 py-2.5 text-xs bg-white border border-[#1C1917]/15 rounded-xl focus:outline-none focus:border-[#1C1917]"
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.number} · {cat.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold">
                  Acabado / Variante
                </label>
                <input
                  type="text"
                  value={variantLabel}
                  onChange={(e) => setVariantLabel(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs bg-white border border-[#1C1917]/15 rounded-xl focus:outline-none focus:border-[#1C1917]"
                />
              </div>
            </div>

            {/* Banda P25 / P50 / P75 de liquidez */}
            <div className="p-3 rounded-xl bg-white border border-[#1C1917]/10 space-y-2">
              <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#57534E] flex items-center gap-1.5">
                <ImagePlus className="w-3.5 h-3.5 text-[#C84B28]" aria-hidden="true" />
                <span>Liquidez sugerida en {selectedCategory.name}</span>
              </p>
              <div className="grid grid-cols-3 gap-2.5 text-center font-mono text-[10px]">
                {[
                  { label: 'P25 Rápido', val: categoryBand.p25 },
                  { label: 'P50 Óptimo', val: categoryBand.p50 },
                  { label: 'P75 Tope', val: categoryBand.p75 },
                ].map((b) => (
                  <ActionButton
                    key={b.label}
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      haptics.tick();
                      setPriceCop(String(b.val));
                      setOriginalPriceCop(String(Math.round((b.val * 1.35) / 100) * 100));
                    }}
                    className="flex-col gap-0.5 py-2 px-2 bg-[#F5F1E8]/80 font-mono text-[11px]"
                  >
                    <span className="block opacity-75">{b.label}</span>
                    <strong className="tabular-nums">{formatCOP(b.val)}</strong>
                  </ActionButton>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="block text-xs font-semibold">
                  Precio WECOM (COP)
                </label>
                <input
                  type="number"
                  min={5000}
                  step={500}
                  required
                  value={priceCop}
                  onChange={(e) => setPriceCop(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs font-mono bg-white border border-[#1C1917]/15 rounded-xl focus:outline-none focus:border-[#1C1917]"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-semibold">
                  Precio lista tachado
                </label>
                <input
                  type="number"
                  min={5000}
                  step={500}
                  value={originalPriceCop}
                  onChange={(e) => setOriginalPriceCop(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs font-mono bg-white border border-[#1C1917]/15 rounded-xl focus:outline-none focus:border-[#1C1917]"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold">
                Nota editorial breve
              </label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Materiales, medidas o detalle de diseño..."
                className="w-full px-3.5 py-2 text-xs bg-white border border-[#1C1917]/15 rounded-xl focus:outline-none focus:border-[#1C1917]"
              />
            </div>

            <ActionButton
              type="submit"
              variant="primary"
              size="md"
              fullWidth
              loading={saving}
              disabled={saving || processing}
            >
              {saving ? (
                <span>Guardando en IndexedDB...</span>
              ) : (
                <>
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>Publicar al instante en WECOM</span>
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                </>
              )}
            </ActionButton>
          </div>
        </form>
      </div>
    </div>
  );
}
