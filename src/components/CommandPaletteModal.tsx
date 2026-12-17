import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from 'react';
import {
  ArrowRight,
  Camera,
  Clock,
  Flame,
  ImagePlus,
  Search,
  ShieldCheck,
  Sparkles,
  Tag,
  X,
} from 'lucide-react';
import {
  CATEGORIES,
  COUPONS,
  formatCOP,
  PRODUCTS,
  QUICK_SEARCH_SUGGESTIONS,
} from '../data/catalog';
import { dbRecordToProduct, wecomDb } from '../db/wecomDb';
import { useDialogA11y } from '../hooks/useDialogA11y';
import type { CategoryId, Product } from '../types/store';
import { trackEvent, trackSearchLog } from '../utils/analytics';
import { formatEditorialTitle } from '../utils/catalogFormatters';
import { haptics } from '../utils/haptics';
import type {
  VisualSearchMatch,
  VisualSearchResponse,
} from '../workers/visualSearch.worker';
import { ResilientImage } from './ResilientImage';
import { ActionButton } from './ui/ActionButton';

interface CommandPaletteModalProps {
  isOpen: boolean;
  catalogProducts?: Product[];
  recentSearches: string[];
  unlockedCoupons: string[];
  onClose: () => void;
  onSelectSearch: (term: string) => void;
  onSelectProduct: (categoryId: CategoryId, productId: string) => void;
  onSelectCategory: (categoryId: CategoryId) => void;
  onOpenOfficialStores: () => void;
  onApplyCoupon: (code: string) => void;
}

export function CommandPaletteModal({
  isOpen,
  catalogProducts = PRODUCTS,
  recentSearches,
  unlockedCoupons,
  onClose,
  onSelectSearch,
  onSelectProduct,
  onSelectCategory,
  onOpenOfficialStores,
  onApplyCoupon,
}: CommandPaletteModalProps) {
  const [inputValue, setInputValue] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const [dexieMatches, setDexieMatches] = useState<Product[] | null>(null);
  const [visualLoading, setVisualLoading] = useState(false);
  const [visualProgress, setVisualProgress] = useState(0);
  const [visualStage, setVisualStage] = useState('');
  const [visualBackend, setVisualBackend] = useState<string | null>(null);
  const [visualPreviewUrl, setVisualPreviewUrl] = useState<string | null>(null);
  const [visualMatches, setVisualMatches] = useState<VisualSearchMatch[] | null>(
    null
  );
  const [visualError, setVisualError] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const workerRef = useRef<Worker | null>(null);
  const previewObjectUrlRef = useRef<string | null>(null);
  const searchSeqRef = useRef(0);

  useDialogA11y(isOpen, onClose, inputRef);

  useEffect(() => {
    if (!isOpen) return;
    setInputValue('');
    setActiveIndex(0);
  }, [isOpen]);

  useEffect(() => {
    return () => {
      workerRef.current?.terminate();
      workerRef.current = null;
      if (previewObjectUrlRef.current?.startsWith('blob:')) {
        URL.revokeObjectURL(previewObjectUrlRef.current);
        previewObjectUrlRef.current = null;
      }
    };
  }, []);

  const clearVisualSearch = () => {
    searchSeqRef.current += 1;
    if (previewObjectUrlRef.current?.startsWith('blob:')) {
      URL.revokeObjectURL(previewObjectUrlRef.current);
      previewObjectUrlRef.current = null;
    }
    setVisualMatches(null);
    setVisualPreviewUrl(null);
    setVisualError(null);
    setVisualLoading(false);
  };

  const runVisualSearchFile = (file: File) => {
    if (!file.type.startsWith('image/')) {
      setVisualError('Selecciona una imagen válida (JPG, PNG o WebP).');
      return;
    }

    haptics.tap();
    const reqSeq = ++searchSeqRef.current;
    setVisualError(null);
    setVisualMatches(null);
    setVisualLoading(true);
    setVisualProgress(8);
    setVisualStage('Preparando imagen en Worker local...');

    if (previewObjectUrlRef.current?.startsWith('blob:')) {
      URL.revokeObjectURL(previewObjectUrlRef.current);
    }
    const previewUrl = URL.createObjectURL(file);
    previewObjectUrlRef.current = previewUrl;
    setVisualPreviewUrl(previewUrl);

    if (!workerRef.current) {
      workerRef.current = new Worker(
        new URL('../workers/visualSearch.worker.ts', import.meta.url),
        { type: 'module' }
      );
    }

    const worker = workerRef.current;
    worker.onmessage = (event: MessageEvent<VisualSearchResponse>) => {
      if (searchSeqRef.current !== reqSeq) return;
      const msg = event.data;
      if (msg.type === 'PROGRESS') {
        setVisualProgress(msg.progress);
        setVisualStage(msg.stage);
        setVisualBackend(msg.backend);
      } else if (msg.type === 'RESULTS') {
        setVisualLoading(false);
        setVisualProgress(100);
        setVisualMatches(msg.matches);
        setVisualBackend(msg.backend);
        haptics.success();
        trackEvent({ type: 'visual_search', meta: msg.backend });
        trackSearchLog(file.name || 'Foto', 'visual', msg.matches.length);
      } else if (msg.type === 'ERROR') {
        setVisualLoading(false);
        setVisualError(msg.message);
      }
    };

    worker.postMessage({
      type: 'SEARCH_BY_IMAGE',
      imageBlob: file,
      origin: window.location.origin,
      catalog: catalogProducts.slice(0, 48).map((p) => ({
        id: p.id,
        imageUrl: p.image,
        categoryId: p.categoryId,
      })),
    });
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) runVisualSearchFile(file);
    e.target.value = '';
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) runVisualSearchFile(file);
  };

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    const q = inputValue.trim().toLowerCase();

    void (async () => {
      try {
        const records = q
          ? await wecomDb.products
              .orderBy('priceCop')
              .filter((rec) => {
                const pd = rec.productData;
                const seg = pd?.segment ? `${pd.segment} ${pd.segment.replace(/-/g, ' ')}` : '';
                const hay = `${rec.name} ${rec.shortLabel} ${rec.code} ${rec.category} ${pd?.brand ?? ''} ${pd?.department ?? ''} ${seg} ${(pd?.specs ?? []).join(' ')} ${pd?.description ?? ''}`.toLowerCase();
                return hay.includes(q);
              })
              .limit(6)
              .toArray()
          : await wecomDb.products.limit(4).toArray();

        if (!cancelled && records.length > 0) {
          setDexieMatches(records.map(dbRecordToProduct));
        } else if (!cancelled && q) {
          setDexieMatches([]);
        }
      } catch {
        if (!cancelled) setDexieMatches(null);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isOpen, inputValue, catalogProducts.length]);

  const matchingProducts = useMemo(() => {
    if (dexieMatches !== null) return dexieMatches;
    const q = inputValue.trim().toLowerCase();
    if (!q) return catalogProducts.slice(0, 4);
    return catalogProducts
      .filter((p) => {
        const seg = p.segment ? `${p.segment} ${p.segment.replace(/-/g, ' ')}` : '';
        return `${p.brand ?? ''} ${p.name} ${p.shortLabel} ${p.department ?? ''} ${seg} ${p.specs.join(' ')} ${p.description} ${p.code}`
          .toLowerCase()
          .includes(q);
      })
      .slice(0, 6);
  }, [dexieMatches, inputValue, catalogProducts]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) =>
          matchingProducts.length > 0 ? (prev + 1) % matchingProducts.length : 0
        );
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) =>
          matchingProducts.length > 0
            ? (prev - 1 + matchingProducts.length) % matchingProducts.length
            : 0
        );
      } else if (e.key === 'Enter') {
        if (inputValue.trim() && matchingProducts[activeIndex]) {
          const prod = matchingProducts[activeIndex];
          trackSearchLog(inputValue.trim(), 'text', matchingProducts.length);
          onSelectProduct(prod.categoryId, prod.id);
          onClose();
        } else if (inputValue.trim()) {
          onSelectSearch(inputValue.trim());
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    isOpen,
    matchingProducts,
    activeIndex,
    inputValue,
    onClose,
    onSelectProduct,
    onSelectSearch,
  ]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center sm:items-start justify-center p-2 sm:p-4 sm:pt-16"
      role="dialog"
      aria-modal="true"
      aria-labelledby="command-palette-title"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[90dvh] flex flex-col bg-[#FFFFFF] border border-[#E6E6E2] rounded-2xl shadow-2xl overflow-hidden text-[#1A1816]"
      >
        <h2 id="command-palette-title" className="sr-only">
          Buscador rápido y búsqueda visual WECOM
        </h2>
        {/* Barra de entrada */}
        <div className="px-3 sm:px-4 py-2.5 bg-[#FFFFFF] border-b border-[#E6E6E2] flex items-center gap-2 shrink-0">
          <div className="flex-1 min-w-0 h-10 px-3 rounded-xl bg-[#F8F9FA] focus-within:bg-[#FFFFFF] border border-[#E6E6E2] focus-within:border-[#1A1816] flex items-center gap-2 transition-colors">
            <Search className="w-4 h-4 text-[#E84A27] shrink-0" aria-hidden="true" />
            <input
              ref={inputRef}
              type="text"
              value={inputValue}
              onChange={(e) => {
                setInputValue(e.target.value);
                setActiveIndex(0);
              }}
              placeholder="Busca productos, tiendas o escribe un término..."
              className="flex-1 min-w-0 w-0 bg-transparent text-xs sm:text-sm text-[#1A1816] placeholder:text-[#57534E] focus:outline-none"
            />
            {inputValue && (
              <button
                type="button"
                onClick={() => {
                  setInputValue('');
                  setActiveIndex(0);
                  inputRef.current?.focus();
                }}
                aria-label="Limpiar término de búsqueda"
                className="w-6 h-6 rounded-full hover:bg-[#E6E6E2]/70 text-[#57534E] hover:text-[#1A1816] inline-flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
          {inputValue && (
            <ActionButton
              variant="primary"
              size="sm"
              onClick={() => {
                trackSearchLog(inputValue.trim(), 'text', matchingProducts.length);
                onSelectSearch(inputValue.trim());
              }}
              className="h-10 px-3 rounded-xl"
            >
              Ver grilla
            </ActionButton>
          )}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
          />
          <ActionButton
            variant="secondary"
            size="sm"
            onClick={() => fileInputRef.current?.click()}
            title="Buscar productos similares subiendo una foto"
            aria-label="Buscar productos similares subiendo una foto"
            className="h-10 px-2.5 sm:px-3.5 rounded-xl"
          >
            <Camera className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Buscar por foto</span>
          </ActionButton>
          <ActionButton
            variant="ghost"
            size="icon"
            onClick={onClose}
            aria-label="Cerrar buscador"
            className="h-10 w-10 min-h-[40px] min-w-[40px] p-0 rounded-xl hover:no-underline"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </ActionButton>
        </div>

        {/* Contenido */}
        <div
          data-lenis-prevent
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragOver(true);
          }}
          onDragLeave={() => setIsDragOver(false)}
          onDrop={handleDrop}
          className={`flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-5 transition-colors ${
            isDragOver ? 'bg-[#F8F9FA]' : ''
          }`}
        >
          {/* Acceso rápido destacado a Tiendas Oficiales Verificadas */}
          <div className="p-3 rounded-2xl bg-[#F8F9FA] border border-[#E6E6E2] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <ShieldCheck className="w-4 h-4 text-[#045743] shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#1A1816]">
                  Directorio de Tiendas Oficiales Verificadas
                </p>
                <p className="text-[11px] text-[#57534E] truncate">
                  Atelier Bogotá · Studio Medellín · Optics Lab CO · Botanic House (Envío 24–48h)
                </p>
              </div>
            </div>
            <ActionButton
              variant="secondary"
              size="sm"
              onClick={() => {
                onClose();
                onOpenOfficialStores();
              }}
              className="h-9 px-3 rounded-xl"
            >
              <span>Tiendas Oficiales</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </ActionButton>
          </div>

          {/* Zona Discreta de Búsqueda Visual por Foto */}
          {(visualLoading || visualMatches || visualError || isDragOver) && (
            <div className="p-3.5 rounded-2xl bg-[#FFFFFF] border border-[#E6E6E2] space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  {visualPreviewUrl ? (
                    <img
                      src={visualPreviewUrl}
                      alt="Foto de búsqueda visual"
                      className="w-10 h-10 rounded-lg object-cover border border-[#E6E6E2] shrink-0"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-lg bg-[#F8F9FA] border border-[#E6E6E2] flex items-center justify-center shrink-0">
                      <ImagePlus className="w-4 h-4 text-[#E84A27]" aria-hidden="true" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-xs font-bold flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-[#E84A27]" aria-hidden="true" />
                      <span>Búsqueda Visual Local</span>
                      {visualBackend && (
                        <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-[#F8F9FA] border border-[#E6E6E2] uppercase">
                          {visualBackend}
                        </span>
                      )}
                    </p>
                    <p className="text-[11px] text-[#57534E] truncate">
                      {visualLoading
                        ? visualStage
                        : visualError
                          ? visualError
                          : `Top ${visualMatches?.length ?? 0} coincidencias por similitud visual`}
                    </p>
                  </div>
                </div>

                <ActionButton
                  variant="ghost"
                  size="sm"
                  onClick={clearVisualSearch}
                >
                  Limpiar
                </ActionButton>
              </div>

              {/* Barra de Progreso Editorial 1px */}
              {visualLoading && (
                <div className="space-y-1">
                  <div className="w-full h-[2px] bg-[#E6E6E2] overflow-hidden">
                    <div
                      style={{ width: `${visualProgress}%` }}
                      className="h-full bg-[#E84A27] transition-all duration-200"
                    />
                  </div>
                  <p className="font-mono text-[10px] text-[#57534E] text-right tabular-nums">
                    {visualProgress}%
                  </p>
                </div>
              )}

              {visualMatches && visualMatches.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {visualMatches.map((match) => {
                    const prod = catalogProducts.find((p) => p.id === match.productId);
                    if (!prod) return null;
                    return (
                      <button
                        key={prod.id}
                        type="button"
                        onClick={() => {
                          haptics.tap();
                          onSelectProduct(prod.categoryId, prod.id);
                          onClose();
                        }}
                        className="p-2 min-h-[52px] rounded-xl border border-[#E6E6E2] bg-[#F8F9FA] hover:bg-[#FFFFFF] flex items-center justify-between gap-2.5 text-left cursor-pointer transition-colors"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-10 h-10 rounded-lg overflow-hidden bg-[#F5F5F2] border border-[#E6E6E2] shrink-0">
                            <ResilientImage
                              src={prod.image}
                              alt={prod.name}
                              fallbackTitle={prod.shortLabel}
                              fallbackBrand={prod.brand}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-semibold truncate">
                              {prod.shortLabel}
                            </p>
                            <p className="font-mono text-[10px] text-[#045743] font-bold">
                              {match.similarityPct}% afinidad
                            </p>
                          </div>
                        </div>
                        <span className="text-xs font-bold tabular-nums shrink-0">
                          {formatCOP(prod.price)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Productos coincidentes o destacados */}
          <div className="space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#57534E]">
              {inputValue.trim()
                ? `Coincidencias (${matchingProducts.length})`
                : 'Piezas destacadas'}
            </p>
            {matchingProducts.length === 0 ? (
              <p className="text-xs text-[#57534E] py-3">
                No hay coincidencias directas. Presiona Enter para filtrar en la tienda.
              </p>
            ) : (
              <ul className="space-y-1.5">
                {matchingProducts.map((prod, idx) => {
                  const { cleanTitle } = formatEditorialTitle(prod.name);
                  return (
                    <li key={prod.id}>
                      <button
                        type="button"
                        onClick={() => {
                          if (inputValue.trim()) {
                            trackSearchLog(inputValue.trim(), 'text', matchingProducts.length);
                          }
                          onSelectProduct(prod.categoryId, prod.id);
                          onClose();
                        }}
                        className={`w-full min-h-[56px] p-2.5 rounded-xl flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                          idx === activeIndex
                            ? 'bg-[#F8F9FA] border border-[#E6E6E2] shadow-xs'
                            : 'hover:bg-[#F8F9FA]'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-10 h-10 rounded-lg overflow-hidden bg-[#F5F5F2] border border-[#E6E6E2] shrink-0">
                            <ResilientImage
                              src={prod.image}
                              alt={cleanTitle}
                              fallbackTitle={prod.shortLabel}
                              fallbackBrand={prod.brand}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-semibold truncate">
                              {cleanTitle}
                            </p>
                            <p className="text-[11px] text-[#57534E] tabular-nums">
                              -{prod.discountPercent}% hoy · Envío 24–48h
                            </p>
                          </div>
                        </div>
                        <span className="text-xs font-bold tabular-nums shrink-0">
                          {formatCOP(prod.price)}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* Tendencias + Historial reciente */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-[#E6E6E2]">
            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#57534E] flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5 text-[#E84A27]" aria-hidden="true" />
                <span>Búsquedas en tendencia</span>
              </p>
              <div className="flex flex-wrap gap-2">
                {QUICK_SEARCH_SUGGESTIONS.map((term) => (
                  <ActionButton
                    key={term}
                    variant="pill-filter"
                    onClick={() => {
                      onSelectSearch(term);
                      onClose();
                    }}
                  >
                    {term}
                  </ActionButton>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#57534E] flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#57534E]" aria-hidden="true" />
                <span>Historial reciente</span>
              </p>
              <div className="flex flex-wrap gap-2">
                {recentSearches.map((term) => (
                  <ActionButton
                    key={term}
                    variant="pill-filter"
                    onClick={() => {
                      onSelectSearch(term);
                      onClose();
                    }}
                  >
                    {term}
                  </ActionButton>
                ))}
              </div>
            </div>
          </div>

          {/* Cupones desbloqueados + Categorías */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-[#E6E6E2]">
            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#57534E] flex items-center gap-1.5">
                <Tag className="w-3.5 h-3.5 text-[#045743]" aria-hidden="true" />
                <span>Cupones listos para aplicar</span>
              </p>
              <div className="flex flex-wrap gap-2">
                {unlockedCoupons.slice(0, 4).map((code) => {
                  const def = COUPONS[code];
                  if (!def) return null;
                  return (
                    <ActionButton
                      key={code}
                      variant="pill-filter"
                      onClick={() => {
                        onApplyCoupon(code);
                        onClose();
                      }}
                      className="font-mono"
                    >
                      {code}
                    </ActionButton>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#57534E]">
                Acceso rápido a colecciones
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                {CATEGORIES.slice(0, 4).map((cat) => (
                  <ActionButton
                    key={cat.id}
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      onSelectCategory(cat.id);
                      onClose();
                    }}
                    className="justify-between bg-[#F8F9FA] hover:bg-[#FFFFFF] px-3"
                  >
                    <span className="truncate">{cat.name}</span>
                    <ArrowRight className="w-3 h-3 shrink-0" aria-hidden="true" />
                  </ActionButton>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="px-4 py-2 bg-[#F8F9FA] border-t border-[#E6E6E2] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#57534E] shrink-0">
          <span>Usa ↑ ↓ para navegar · Enter para abrir</span>
          <span>Esc para cerrar</span>
        </div>
      </div>
    </div>
  );
}
