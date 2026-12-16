import {
  lazy,
  Suspense,
  useEffect,
  useMemo,
  useState,
  type ChangeEvent,
  type DragEvent,
} from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Box,
  Camera,
  Check,
  CheckCircle2,
  Eye,
  Layers,
  Megaphone,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import { CATEGORIES, formatCOP, PRODUCTS } from '../data/catalog';
import { upsertPublishedProduct } from '../db/wecomDb';
import { useDialogA11y } from '../hooks/useDialogA11y';
import type {
  CategoryId,
  Product,
  ProductDepthMapData,
  ProductDerivedView,
} from '../types/store';
import { haptics } from '../utils/haptics';
import { processSnapPhotoFile, type ProcessedSnapPhoto } from '../utils/imageProcessor';
import {
  formatCopInputDisplay,
  generateDepthMapForImage,
  generateMultiViewsFromImage,
  nameColorInSpanish,
  parseCopInputValue,
  PRODUCT_TRUTH_REAR_HINT,
  suggestCategoryByTextAndColor,
  validateSellerPricing,
} from '../utils/multiViewGenerator';
import { computeMarketPriceBand } from '../utils/negotiation';
import {
  analyzePhotoQualityFromSource,
  type PhotoQualityReport,
} from '../utils/photoQualityGate';
import { soundFx } from '../utils/soundFx';
import { reconstructGlbFromSingleImage } from '../utils/ai3dAdapter';
import {
  requestAiProductStaging,
  type AiProductStagingMode,
} from '../utils/aiProductStagingAdapter';
import {
  autoCatalogFromPhoto,
  type PromoBadgeOption,
} from '../utils/autoCataloger';
import { CameraCaptureOverlay } from './CameraCaptureOverlay';
import { InteractiveDepth25DView } from './InteractiveDepth25DView';
import { ActionButton } from './ui/ActionButton';

import { EditorialProductShowroom } from './EditorialProductShowroom';

interface SellerPublishModalProps {
  isOpen: boolean;
  catalogProducts?: Product[];
  onPublished: (product: Product) => void;
  onOpenPromoStudio?: (product: Product) => void;
  onClose: () => void;
}

const FINISH_CHIPS = [
  'Edición Estudio',
  'Mate',
  'Texturizado',
  'Personalizado',
] as const;

const ANGLE_SHORT_LABELS: Record<ProductDerivedView['id'], string> = {
  front: 'Frontal',
  'left-34': '3/4 Izq',
  'right-34': '3/4 Der',
  rear: 'Atrás',
  macro: 'Macro',
  'scene-marble': 'Mármol',
  'scene-terracotta': 'Terracota',
  'scene-obsidian': 'Nocturno',
  'scene-botanic': 'Natural',
  params: 'Medidas',
  lifestyle: 'En uso',
};

export function SellerPublishModal({
  isOpen,
  catalogProducts = PRODUCTS,
  onPublished,
  onOpenPromoStudio,
  onClose,
}: SellerPublishModalProps) {
  const [step, setStep] = useState<1 | 2>(1);
  const [photos, setPhotos] = useState<ProcessedSnapPhoto[]>([]);
  const [rearPhoto, setRearPhoto] = useState<ProcessedSnapPhoto | null>(null);
  const [frontQuality, setFrontQuality] = useState<PhotoQualityReport | null>(null);
  const [rearQuality, setRearQuality] = useState<PhotoQualityReport | null>(null);
  const [customGlbUrl, setCustomGlbUrl] = useState<string | null>(null);
  const [customGlbName, setCustomGlbName] = useState<string | null>(null);
  const [ai3dBusy, setAi3dBusy] = useState(false);
  const [ai3dNotice, setAi3dNotice] = useState<string | null>(null);
  const [stagingBusy, setStagingBusy] = useState(false);
  const [stagingMode, setStagingMode] = useState<AiProductStagingMode | null>(
    null
  );
  const [cameraTarget, setCameraTarget] = useState<'front' | 'rear' | null>(null);
  const [generatedViews, setGeneratedViews] = useState<ProductDerivedView[]>([]);
  const [selectedViewIdx, setSelectedViewIdx] = useState(0);
  const [depthMap, setDepthMap] = useState<ProductDepthMapData | null>(null);
  const [relief25D, setRelief25D] = useState(false);
  const [previewCatalogRest, setPreviewCatalogRest] = useState(false);
  const [processedPulse, setProcessedPulse] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [publishedProduct, setPublishedProduct] = useState<Product | null>(null);

  const [name, setName] = useState('');
  const [nameTouched, setNameTouched] = useState(false);
  const [categoryId, setCategoryId] = useState<CategoryId>('tech-core');
  const [manualCategory, setManualCategory] = useState(false);
  const [priceDisplay, setPriceDisplay] = useState('89.900');
  const [originalPriceDisplay, setOriginalPriceDisplay] = useState('129.900');
  const [selectedFinish, setSelectedFinish] = useState<string>('Edición Estudio');
  const [customVariant, setCustomVariant] = useState('');
  const [description, setDescription] = useState('');
  const [promoBadge, setPromoBadge] = useState<PromoBadgeOption>('Oferta Relámpago');
  const [promoHooks, setPromoHooks] = useState<string[]>([
    'Acabado de alta durabilidad y diseño editorial',
    'Despacho prioritario 24–48h en Colombia',
    'Pago protegido con custodia Escrow WECOM',
  ]);
  const [autoCataloged, setAutoCataloged] = useState(false);

  useDialogA11y(isOpen, onClose);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg(null);
  }, [isOpen]);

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

  const selectedCategory =
    CATEGORIES.find((c) => c.id === categoryId) ?? CATEGORIES[0];
  const dominantColor = photos[0]?.dominantHex ?? selectedCategory.accentColor;
  const friendlyColorName = nameColorInSpanish(dominantColor);

  const numericPrice = parseCopInputValue(priceDisplay);
  const numericOriginal = parseCopInputValue(originalPriceDisplay);
  const pricingCheck = validateSellerPricing(numericPrice, numericOriginal);

  const nameError =
    nameTouched && name.trim().length < 3
      ? 'Escribe un nombre descriptivo de al menos 3 caracteres.'
      : null;

  const basePhotoSrc = photos[0]?.dataUrl ?? selectedCategory.heroImage;
  const hasAuthenticRear = Boolean(rearPhoto?.dataUrl || customGlbUrl);
  const activeViewId: ProductDerivedView['id'] =
    generatedViews[selectedViewIdx]?.id ?? 'front';
  const activePreviewImage =
    generatedViews[selectedViewIdx]?.image ?? basePhotoSrc;
  const rearPreviewImage = rearPhoto?.dataUrl;

  // Sugiere categoría por palabras clave del título si el vendedor no eligió otra manualmente
  useEffect(() => {
    if (manualCategory || !name.trim()) return;
    const suggested = suggestCategoryByTextAndColor(
      name,
      photos[0]?.suggestedCategoryId ?? categoryId
    );
    if (suggested !== categoryId) {
      setCategoryId(suggested);
    }
  }, [name, manualCategory, photos, categoryId]);

  if (!isOpen) return null;

  const processIncomingFiles = async (incomingFiles: File[]) => {
    const files = incomingFiles
      .filter((f) => f.type.startsWith('image/') || /\.(png|jpe?g|webp)$/i.test(f.name))
      .slice(0, 2);
    if (files.length === 0) {
      setErrorMsg('Selecciona una imagen en formato JPG, PNG o WebP.');
      return;
    }

    setProcessing(true);
    setErrorMsg(null);
    try {
      const [processed, fQuality, rQuality] = await Promise.all([
        Promise.all(files.map(processSnapPhotoFile)),
        analyzePhotoQualityFromSource(files[0]),
        files[1] ? analyzePhotoQualityFromSource(files[1]) : Promise.resolve(null),
      ]);

      setPhotos(processed);
      setFrontQuality(fQuality);

      const nextRear = processed[1] ?? rearPhoto;
      if (processed[1]) {
        setRearPhoto(processed[1]);
        setRearQuality(rQuality);
      }

      if (processed[0]) {
        const [suggestion, dMap] = await Promise.all([
          autoCatalogFromPhoto({
            imageDataUrl: processed[0].dataUrl,
            fileName: files[0]?.name,
            dominantHex: processed[0].dominantHex,
            suggestedCategoryId: processed[0].suggestedCategoryId,
            catalogProducts,
          }),
          generateDepthMapForImage(processed[0].dataUrl),
        ]);

        const effectiveTitle = nameTouched && name.trim() ? name.trim() : suggestion.cleanTitle;
        if (!nameTouched || !name.trim()) {
          setName(suggestion.cleanTitle);
        }
        if (!manualCategory) {
          setCategoryId(suggestion.categoryId);
        }
        setPromoHooks(suggestion.promoHooks);
        setPromoBadge(suggestion.promoBadge);
        setPriceDisplay(formatCopInputDisplay(String(suggestion.suggestedPriceCop)));
        setOriginalPriceDisplay(
          formatCopInputDisplay(String(suggestion.suggestedOriginalCop))
        );
        if (!description.trim()) {
          setDescription(suggestion.description);
        }
        setAutoCataloged(true);

        const views = await generateMultiViewsFromImage(
          processed[0].dataUrl,
          nextRear?.dataUrl,
          effectiveTitle
        );
        setGeneratedViews(views);
        setDepthMap(dMap);
        setSelectedViewIdx(0);
        setStagingMode(null);
        setProcessedPulse((n) => n + 1);
      }
      soundFx.playDrop();
      haptics.success();
    } catch {
      setErrorMsg(
        'No pudimos procesar la fotografía. Intenta con otro archivo JPG, PNG o WebP.'
      );
    } finally {
      setProcessing(false);
    }
  };

  const processRearPhotoFile = async (file: File) => {
    if (!file.type.startsWith('image/') && !/\.(png|jpe?g|webp)$/i.test(file.name)) {
      setErrorMsg('La foto trasera debe ser JPG, PNG o WebP.');
      return;
    }

    setProcessing(true);
    setErrorMsg(null);
    try {
      const [processedRear, quality] = await Promise.all([
        processSnapPhotoFile(file),
        analyzePhotoQualityFromSource(file),
      ]);
      setRearPhoto(processedRear);
      setRearQuality(quality);

      const frontSrc = photos[0]?.dataUrl ?? selectedCategory.heroImage;
      const views = await generateMultiViewsFromImage(
        frontSrc,
        processedRear.dataUrl,
        name.trim() || undefined
      );
      setGeneratedViews(views);
      setStagingMode(null);
      const rearIdx = views.findIndex((v) => v.id === 'rear');
      if (rearIdx >= 0) {
        setRelief25D(false);
        setPreviewCatalogRest(false);
        setSelectedViewIdx(rearIdx);
      }
      setProcessedPulse((n) => n + 1);
      soundFx.playDrop();
      haptics.success();
    } catch {
      setErrorMsg('No pudimos procesar la foto trasera. Intenta con otro archivo.');
    } finally {
      setProcessing(false);
    }
  };

  const handleAiReconstructGlb = async () => {
    setAi3dBusy(true);
    setAi3dNotice(null);
    setErrorMsg(null);
    try {
      const res = await reconstructGlbFromSingleImage({
        imageDataUrl: basePhotoSrc,
        engine: 'tripo3d-v3.1',
        productName: name.trim() || selectedCategory.name,
        dominantHex: dominantColor,
      });
      setCustomGlbUrl(res.glbDataUrl);
      setCustomGlbName(
        res.mode === 'gateway' ? 'Reconstrucción IA (.glb)' : 'Malla 3D Estudio (.glb)'
      );
      setAi3dNotice(res.message);
      setProcessedPulse((n) => n + 1);
      soundFx.playDrop();
      haptics.success();
    } catch {
      setErrorMsg('No se pudo generar el modelo .glb desde la fotografía.');
    } finally {
      setAi3dBusy(false);
    }
  };

  /**
   * Ambienta la lámina `lifestyle` (En Uso) en una escena real con el adapter
   * de staging IA: gateway opcional `VITE_AI_STAGING_GATEWAY_URL` o modo local
   * inmediato sin API keys en el cliente.
   */
  const handleAmbientInRealScene = async () => {
    if (stagingBusy || processing) return;
    setStagingBusy(true);
    setErrorMsg(null);

    const lifestyleIdx = generatedViews.findIndex((v) => v.id === 'lifestyle');
    const sourceImage =
      (lifestyleIdx >= 0 ? generatedViews[lifestyleIdx].image : '') ||
      photos[0]?.dataUrl ||
      basePhotoSrc;

    try {
      const res = await requestAiProductStaging({
        imageUrl: sourceImage,
        scene: 'lifestyle-in-use',
        categoryId,
        productName: name.trim() || selectedCategory.name,
      });

      setGeneratedViews((prev) =>
        prev.map((view) =>
          view.id === 'lifestyle' ? { ...view, image: res.imageUrl } : view
        )
      );
      setStagingMode(res.mode);
      setProcessedPulse((n) => n + 1);
      soundFx.playDrop();
      haptics.success();
    } catch {
      setErrorMsg(
        'No se pudo ambientar la lámina En Uso en escena real. Intenta de nuevo.'
      );
    } finally {
      setStagingBusy(false);
    }
  };

  const handleGlbFileSelected = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!/\.glb$/i.test(file.name)) {
      setErrorMsg('Por favor selecciona un modelo 3D válido en formato .glb.');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setErrorMsg('El archivo .glb supera 8 MB. Usa un modelo optimizado.');
      return;
    }

    try {
      const buf = await file.arrayBuffer();
      if (buf.byteLength < 12) {
        setErrorMsg('El archivo .glb está vacío o dañado.');
        return;
      }
      const magic = new DataView(buf).getUint32(0, true);
      if (magic !== 0x46546c67) {
        setErrorMsg('El archivo no tiene cabecera binaria glTF (.glb) válida.');
        return;
      }

      const bytes = new Uint8Array(buf);
      let binary = '';
      const chunk = 0x8000;
      for (let i = 0; i < bytes.length; i += chunk) {
        binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
      }
      const dataUrl = `data:model/gltf-binary;base64,${btoa(binary)}`;
      setCustomGlbUrl(dataUrl);
      setCustomGlbName(file.name);
      setErrorMsg(null);
      setRelief25D(false);
      setPreviewCatalogRest(false);
      setProcessedPulse((n) => n + 1);
      soundFx.playDrop();
      haptics.success();
    } catch {
      setErrorMsg('No se pudo leer el modelo .glb. Verifica el archivo.');
    }
  };

  const handleFilesSelected = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;
    await processIncomingFiles(files);
  };

  const handleRearFileSelected = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await processRearPhotoFile(file);
  };

  const handleDrop = async (e: DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const files = Array.from(e.dataTransfer.files ?? []);
    if (files.length === 0) return;
    await processIncomingFiles(files);
  };

  const handleContinueToStep2 = () => {
    soundFx.playTick();
    haptics.tap();
    setErrorMsg(null);
    setCameraTarget(null);
    setStep(2);
  };

  const resetForm = () => {
    setStep(1);
    setPhotos([]);
    setRearPhoto(null);
    setFrontQuality(null);
    setRearQuality(null);
    setCustomGlbUrl(null);
    setCustomGlbName(null);
    setAi3dNotice(null);
    setStagingBusy(false);
    setStagingMode(null);
    setCameraTarget(null);
    setGeneratedViews([]);
    setSelectedViewIdx(0);
    setDepthMap(null);
    setRelief25D(false);
    setPreviewCatalogRest(false);
    setProcessedPulse(0);
    setName('');
    setNameTouched(false);
    setManualCategory(false);
    setDescription('');
    setSelectedFinish('Edición Estudio');
    setCustomVariant('');
    setPromoBadge('Oferta Relámpago');
    setAutoCataloged(false);
    setPublishedProduct(null);
    setErrorMsg(null);
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    setNameTouched(true);

    if (step === 1) {
      handleContinueToStep2();
      return;
    }

    if (name.trim().length < 3) {
      setErrorMsg('Escribe un nombre claro de al menos 3 caracteres.');
      return;
    }

    if (!pricingCheck.valid) {
      setErrorMsg(pricingCheck.error);
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    try {
      const now = Date.now();
      const shortWords = name.trim().split(/\s+/).slice(0, 3).join(' ');
      const finalVariant =
        selectedFinish === 'Personalizado'
          ? customVariant.trim() || 'Edición Personalizada'
          : selectedFinish;

      const finalViews =
        generatedViews.length >= 5
          ? generatedViews
          : await generateMultiViewsFromImage(
              basePhotoSrc,
              rearPhoto?.dataUrl,
              name.trim()
            );
      const finalDepth =
        depthMap ?? (await generateDepthMapForImage(basePhotoSrc));

      const cleanHooks = promoHooks
        .map((h) => h.trim())
        .filter((h) => h.length > 0)
        .slice(0, 3);

      const newId = `snap-${now.toString(36)}`;
      const newProduct: Product = {
        id: newId,
        code: `WCM-${String(now).slice(-4)}`,
        categoryId,
        name: name.trim(),
        shortLabel: shortWords,
        price: numericPrice,
        originalPrice: numericOriginal,
        discountPercent: pricingCheck.discountPercent,
        rating: 4.9,
        reviewCount: 1,
        soldCount: 1,
        viewsCount: 18,
        image: basePhotoSrc,
        imageAlt: name.trim(),
        description:
          description.trim() ||
          `${name.trim()} curado para WECOM con ${finalViews.length} puntos de vista, giro 360° y compra protegida por Escrow.`,
        specs:
          cleanHooks.length > 0
            ? cleanHooks
            : [
                `Acabado ${finalVariant} · Color ${friendlyColorName}`,
                customGlbUrl
                  ? 'Modelo 3D .glb real + Relieve 2.5D verificado'
                  : rearPhoto
                    ? 'Vista posterior 180° real + Relieve 2.5D'
                    : 'Vista 3D · 1 Foto con giro 360° completo',
                'Pago protegido con custodia Escrow WECOM',
              ],
        promoHooks: cleanHooks,
        promoBadge,
        isFlashDeal: pricingCheck.discountPercent >= 25 || promoBadge === 'Oferta Relámpago',
        isTopSeller: promoBadge === 'Top Curaduría',
        variants: [
          {
            id: `${newId}-v1`,
            label: `${finalVariant} · ${friendlyColorName}`,
            colorHex: dominantColor,
            stock: 6,
          },
        ],
        model3dUrl: customGlbUrl ?? undefined,
        galleryViews: finalViews,
        depthMap: finalDepth,
      };

      await upsertPublishedProduct(newProduct);
      soundFx.playReward();
      haptics.reward();
      onPublished(newProduct);
      if (onOpenPromoStudio) {
        setPublishedProduct(newProduct);
      } else {
        resetForm();
        onClose();
      }
    } catch {
      setErrorMsg('No se pudo guardar el producto localmente. Intenta de nuevo.');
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
        className="w-full max-w-4xl max-h-[92vh] bg-[#F5F1E8] text-[#1A1816] border border-[#1A1816]/15 rounded-3xl shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Cabecera humana + Indicador de Privacidad + Progreso 2 pasos */}
        <div className="px-5 sm:px-7 pt-4 pb-3.5 border-b border-[#1A1816]/10 bg-white/80 space-y-3">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#045743]">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Privacidad activa: metadatos GPS eliminados</span>
              </div>
              <h2
                id="seller-publish-title"
                className="text-xl sm:text-2xl font-bold tracking-tight text-[#1A1816] mt-0.5"
              >
                Publicar nueva pieza
              </h2>
              <p className="text-xs sm:text-[13px] text-[#57534E] mt-0.5">
                Sube 1 foto y creamos Estudio 3D, 5 ángulos y relieve 2.5D automático
              </p>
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

          {/* Barra superior de progreso en 2 pasos */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs">
              <button
                type="button"
                onClick={() => setStep(1)}
                className={`text-left transition-colors cursor-pointer ${
                  step === 1
                    ? 'font-bold text-[#1A1816]'
                    : 'font-medium text-[#57534E] hover:text-[#1A1816]'
                }`}
              >
                Paso 1 de 2 · Fotos y Puntos de Vista
              </button>
              <button
                type="button"
                onClick={() => setStep(2)}
                className={`text-right transition-colors cursor-pointer ${
                  step === 2
                    ? 'font-bold text-[#1A1816]'
                    : 'font-medium text-[#57534E] hover:text-[#1A1816]'
                }`}
              >
                Paso 2 de 2 · Nombre y Precio en COP
              </button>
            </div>
            <div
              aria-hidden="true"
              className="w-full h-1.5 rounded-full bg-[#E8E1D3] overflow-hidden"
            >
              <div
                className={`h-full rounded-full bg-[#C84B28] transition-all duration-300 ${
                  step === 1 ? 'w-1/2' : 'w-full'
                }`}
              />
            </div>
          </div>
        </div>

        <form
          onSubmit={(e) => void handlePublish(e)}
          className="flex-1 flex flex-col overflow-hidden"
        >
          <div className="flex-1 overflow-y-auto overflow-x-hidden p-5 sm:p-7">
            {errorMsg && (
              <div
                role="alert"
                className="mb-4 p-3 rounded-xl bg-[#9E1B32]/10 border border-[#9E1B32]/20 text-[#9E1B32] text-xs font-semibold"
              >
                {errorMsg}
              </div>
            )}

            {step === 1 ? (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
                {/* Columna Izquierda: Cámara guiada / Carga + Foto Trasera / .glb + Tira Puntos de Vista */}
                <div className="md:col-span-6 space-y-4">
                  {cameraTarget ? (
                    <CameraCaptureOverlay
                      targetSide={cameraTarget}
                      onCaptureFile={(file) => {
                        if (cameraTarget === 'rear') {
                          void processRearPhotoFile(file);
                        } else {
                          void processIncomingFiles([file]);
                        }
                      }}
                      onClose={() => setCameraTarget(null)}
                    />
                  ) : (
                    <>
                      <label
                        onDragOver={(e) => {
                          e.preventDefault();
                          setIsDragging(true);
                        }}
                        onDragLeave={() => setIsDragging(false)}
                        onDrop={(e) => void handleDrop(e)}
                        className={`block min-h-[138px] p-5 rounded-2xl border-2 border-dashed text-center flex flex-col items-center justify-center gap-2 cursor-pointer transition-colors ${
                          isDragging
                            ? 'border-[#C84B28] bg-[#FDECE8]/60'
                            : 'border-[#1A1816]/20 bg-white/80 hover:bg-[#ECE6DA]/60'
                        }`}
                      >
                        <span className="w-10 h-10 rounded-full bg-[#F5F1E8] border border-[#1A1816]/10 inline-flex items-center justify-center text-[#C84B28]">
                          <Upload className="w-5 h-5" aria-hidden="true" />
                        </span>
                        <span className="text-sm font-bold text-[#1A1816]">
                          {processing
                            ? 'Analizando nitidez y generando estudio 3D...'
                            : photos.length > 0
                              ? 'Cambiar foto frontal principal'
                              : 'Arrastra tu foto frontal o toca para subir'}
                        </span>
                        <span className="text-xs text-[#57534E]">
                          Fondo claro y buena luz · También puedes arrastrar frontal + trasera
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          multiple
                          onChange={(e) => void handleFilesSelected(e)}
                          className="sr-only"
                        />
                      </label>

                      {/* Acciones rápidas de captura + mejoras opcionales Pro */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            soundFx.playTick();
                            haptics.tick();
                            setCameraTarget('front');
                          }}
                          className="min-h-[38px] px-2.5 rounded-xl bg-white border border-[#1A1816]/15 hover:bg-[#ECE6DA] text-xs font-semibold text-[#1A1816] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <Camera className="w-3.5 h-3.5 text-[#C84B28]" aria-hidden="true" />
                          <span>Tomar foto</span>
                        </button>

                        {rearPhoto ? (
                          <div className="min-h-[38px] px-2.5 rounded-xl bg-[#045743]/10 border border-[#045743]/25 text-xs font-semibold text-[#045743] flex items-center justify-between gap-1.5">
                            <span className="truncate">Trasera lista</span>
                            <button
                              type="button"
                              aria-label="Quitar foto trasera"
                              onClick={() => {
                                setRearPhoto(null);
                                setRearQuality(null);
                                  void generateMultiViewsFromImage(basePhotoSrc).then(
                                    (views) => {
                                      setGeneratedViews(views);
                                      setSelectedViewIdx(0);
                                      setStagingMode(null);
                                    }
                                  );
                              }}
                              className="p-1 hover:text-[#9E1B32] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        ) : (
                          <label className="min-h-[38px] px-2.5 rounded-xl bg-white border border-[#1A1816]/15 hover:bg-[#ECE6DA] text-xs font-semibold text-[#1A1816] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer">
                            <Upload className="w-3.5 h-3.5 text-[#C84B28]" aria-hidden="true" />
                            <span>Foto trasera opcional</span>
                            <input
                              type="file"
                              accept="image/*"
                              onChange={(e) => void handleRearFileSelected(e)}
                              className="sr-only"
                            />
                          </label>
                        )}

                        {customGlbUrl ? (
                          <div className="min-h-[38px] px-2.5 rounded-xl bg-[#045743]/10 border border-[#045743]/25 text-xs font-semibold text-[#045743] flex items-center justify-between gap-1.5">
                            <span>{customGlbName ?? 'Modelo .glb'}</span>
                            <button
                              type="button"
                              aria-label="Quitar modelo .glb"
                              onClick={() => {
                                setCustomGlbUrl(null);
                                setCustomGlbName(null);
                              }}
                              className="p-1 hover:text-[#9E1B32] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        ) : (
                          <label className="min-h-[38px] px-2.5 rounded-xl bg-white border border-[#1A1816]/15 hover:bg-[#ECE6DA] text-xs font-semibold text-[#1A1816] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer">
                            <Box className="w-3.5 h-3.5 text-[#C49A45]" aria-hidden="true" />
                            <span>Modelo .glb</span>
                            <input
                              type="file"
                              accept=".glb,model/gltf-binary"
                              onChange={(e) => void handleGlbFileSelected(e)}
                              className="sr-only"
                            />
                          </label>
                        )}

                        <button
                          type="button"
                          disabled={ai3dBusy || processing}
                          onClick={() => void handleAiReconstructGlb()}
                          title="Reconstrucción opcional .glb desde 1 sola foto"
                          className="min-h-[38px] px-2.5 rounded-xl bg-white border border-[#C49A45]/40 hover:bg-[#ECE6DA] text-xs font-semibold text-[#1A1816] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                        >
                          <Wand2 className="w-3.5 h-3.5 text-[#C49A45]" aria-hidden="true" />
                          <span>
                            {ai3dBusy ? 'Creando...' : '3D .glb IA'}
                          </span>
                        </button>
                      </div>
                      {ai3dNotice && (
                        <p className="text-[11px] font-medium text-[#045743]">
                          {ai3dNotice}
                        </p>
                      )}
                    </>
                  )}

                  {/* Diagnóstico instantáneo de calidad fotográfica (nitidez + exposición) */}
                  {(frontQuality || rearQuality) && (
                    <div
                      className={`p-3 rounded-xl border text-xs flex items-start gap-2.5 ${
                        (frontQuality?.status === 'warn' || rearQuality?.status === 'warn')
                          ? 'bg-[#FFF7ED] border-[#C84B28]/35 text-[#7C2D12]'
                          : 'bg-white/85 border-[#045743]/20 text-[#045743]'
                      }`}
                    >
                      {frontQuality?.status === 'warn' || rearQuality?.status === 'warn' ? (
                        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#C84B28]" aria-hidden="true" />
                      ) : (
                        <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#045743]" aria-hidden="true" />
                      )}
                      <div className="space-y-0.5 min-w-0">
                        {frontQuality && (
                          <p className="font-semibold">
                            Frontal: {frontQuality.guidanceLabel}
                          </p>
                        )}
                        {rearQuality && (
                          <p className="font-medium text-[#57534E]">
                            Trasera: {rearQuality.guidanceLabel}
                          </p>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Tira de 5 puntos de vista desbloqueados desde 1 sola foto */}
                  <div className="p-4 rounded-2xl bg-white/75 border border-[#1A1816]/10 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="text-xs font-bold text-[#1A1816]">
                            {generatedViews.length > 0
                              ? `${generatedViews.length} láminas editoriales generadas (5 / 5)`
                              : '5 vistas 360° desde 1 foto'}
                          </p>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-[#1A1816]/8 text-[#1A1816] border border-[#1A1816]/15">
                            {hasAuthenticRear
                              ? 'Foto Real Verificada'
                              : 'Vista 3D · 1 Foto'}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#57534E]">
                          {hasAuthenticRear
                            ? 'Vista frontal, 3/4, trasera real Pro y macro listas'
                            : PRODUCT_TRUTH_REAR_HINT}
                        </p>
                      </div>

                      <button
                        type="button"
                        aria-pressed={relief25D}
                        disabled={generatedViews.length === 0 && photos.length === 0}
                        onClick={() => {
                          soundFx.playTick();
                          haptics.tap();
                          setPreviewCatalogRest(false);
                          setRelief25D((prev) => !prev);
                        }}
                        className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold border inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                          relief25D
                            ? 'bg-[#1A1816] text-[#F5F1E8] border-[#1A1816]'
                            : 'bg-[#F5F1E8] text-[#1A1816] border-[#1A1816]/15 hover:bg-[#ECE6DA]'
                        }`}
                      >
                        <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Relieve 2.5D interactivo</span>
                      </button>
                    </div>

                    {generatedViews.length > 0 ? (
                      <div className="grid grid-cols-5 gap-1.5">
                        {(['front', 'params', 'lifestyle', 'rear', 'macro'] as const).map(
                          (slotId) => {
                            const matchedIdx = generatedViews.findIndex(
                              (v) => v.id === slotId
                            );
                            const matchedView =
                              matchedIdx >= 0 ? generatedViews[matchedIdx] : null;

                            if (!matchedView) {
                              return (
                                <div
                                  key={slotId}
                                  className="rounded-xl border border-dashed border-[#1A1816]/15 bg-[#F5F1E8]/60 aspect-square flex flex-col items-center justify-center p-1.5 text-center"
                                >
                                  <span className="text-[10px] font-medium text-[#57534E]">
                                    {ANGLE_SHORT_LABELS[slotId]}
                                  </span>
                                </div>
                              );
                            }

                            const isSelected = !relief25D && selectedViewIdx === matchedIdx;
                            return (
                              <button
                                key={matchedView.id}
                                type="button"
                                aria-pressed={isSelected}
                                onClick={() => {
                                  soundFx.playTick();
                                  haptics.tick();
                                  setRelief25D(false);
                                  setPreviewCatalogRest(false);
                                  setSelectedViewIdx(matchedIdx);
                                }}
                                className={`rounded-xl overflow-hidden border text-left transition-all cursor-pointer bg-[#F5F1E8] ${
                                  isSelected
                                    ? 'border-[#C84B28] ring-2 ring-[#C84B28]/30'
                                    : 'border-[#1A1816]/12 hover:border-[#1A1816]/35'
                                }`}
                              >
                                <div className="relative aspect-square w-full overflow-hidden bg-white">
                                  <img
                                    src={matchedView.image}
                                    alt={matchedView.label}
                                    className="w-full h-full object-cover"
                                  />
                                  {slotId === 'lifestyle' && stagingMode && (
                                    <span
                                      aria-label={`Lámina En Uso generada en ${
                                        stagingMode === 'gateway'
                                          ? 'Gateway IA'
                                          : 'Modo local'
                                      }`}
                                      className="absolute top-1 left-1 max-w-[calc(100%-0.5rem)] truncate px-1 py-px rounded text-[9px] leading-tight font-mono font-semibold bg-[#1A1816]/85 text-[#F5F1E8] border border-white/15"
                                    >
                                      {stagingMode === 'gateway'
                                        ? 'Gateway IA'
                                        : 'Modo local'}
                                    </span>
                                  )}
                                </div>
                                <span className="block px-1 py-1 text-[10px] font-semibold text-[#1A1816] truncate text-center">
                                  {ANGLE_SHORT_LABELS[matchedView.id]}
                                </span>
                              </button>
                            );
                          }
                        )}
                      </div>
                    ) : (
                      <div className="grid grid-cols-5 gap-1.5">
                        {(
                          ['Frontal', '3/4 Izq', '3/4 Der', 'Atrás', 'Macro'] as const
                        ).map((lbl) => (
                          <div
                            key={lbl}
                            className="rounded-xl border border-dashed border-[#1A1816]/15 bg-[#F5F1E8]/60 aspect-square flex flex-col items-center justify-center p-1.5 text-center"
                          >
                            <Sparkles
                              className="w-3.5 h-3.5 text-[#78716C] mb-1"
                              aria-hidden="true"
                            />
                            <span className="text-[10px] font-medium text-[#57534E]">
                              {lbl}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Columna Derecha: Estudio 3D PBR + Relieve 2.5D + Toggle Catálogo */}
                <div className="md:col-span-6 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#57534E]">
                      <Box className="w-3.5 h-3.5 text-[#C84B28]" aria-hidden="true" />
                      <span>Previo de imagen</span>
                    </span>
                    <button
                      type="button"
                      aria-pressed={previewCatalogRest}
                      onClick={() => {
                        soundFx.playTick();
                        haptics.tick();
                        setRelief25D(false);
                        setPreviewCatalogRest((prev) => !prev);
                      }}
                      className="min-h-[34px] px-2.5 rounded-lg text-[11px] font-semibold text-[#C84B28] hover:bg-[#ECE6DA] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        {previewCatalogRest
                          ? 'Cambiar a Vista nítida'
                          : 'Vista catálogo (reposo)'}
                      </span>
                    </button>
                  </div>

                  {/* Ambientación IA opcional de la lámina En Uso en escena real */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <ActionButton
                      type="button"
                      variant="secondary"
                      size="sm"
                      loading={stagingBusy}
                      disabled={stagingBusy || processing}
                      title="Genera la lámina En Uso en una escena real: gateway IA opcional o modo local sin claves"
                      onClick={() => void handleAmbientInRealScene()}
                    >
                      <Sparkles className="w-3.5 h-3.5 text-[#C84B28]" aria-hidden="true" />
                      <span>Ambientar en escena real</span>
                    </ActionButton>

                    {stagingMode && (
                      <span
                        aria-live="polite"
                        className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold border ${
                          stagingMode === 'gateway'
                            ? 'bg-[#045743]/10 border-[#045743]/30 text-[#045743]'
                            : 'bg-[#1A1816]/8 border-[#1A1816]/20 text-[#57534E]'
                        }`}
                      >
                        {stagingMode === 'gateway' ? 'Gateway IA' : 'Modo local'}
                      </span>
                    )}
                  </div>

                  {(() => {
                    const card2dPreview = (
                      <div
                        style={{
                          backgroundColor: previewCatalogRest
                            ? '#F5F1E8'
                            : selectedCategory.bgColor,
                        }}
                        className="p-6 rounded-2xl border border-[#1A1816]/12 transition-colors duration-300 flex flex-col items-center justify-center gap-4 min-h-[310px]"
                      >
                        <div
                          className={`w-44 h-44 rounded-2xl overflow-hidden border transition-all duration-300 bg-white ${
                            previewCatalogRest
                              ? 'blur-[4px] opacity-60 scale-95 border-[#1A1816]/10'
                              : 'blur-none opacity-100 scale-100 border-white/30 shadow-xl'
                          }`}
                        >
                          <img
                            src={activePreviewImage}
                            alt="Previsualización de pieza"
                            className="w-full h-full object-cover"
                          />
                        </div>

                        <div className="text-center space-y-1">
                          <p
                            className={`text-sm font-bold ${
                              previewCatalogRest ? 'text-[#1A1816]' : 'text-white'
                            }`}
                          >
                            {name.trim() || 'Tu pieza editorial en WECOM'}
                          </p>
                          <div
                            className={`inline-flex items-center gap-2 text-xs ${
                              previewCatalogRest
                                ? 'text-[#57534E]'
                                : 'text-white/85'
                            }`}
                          >
                            <span>{selectedCategory.name}</span>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1.5">
                              <span
                                className="w-2.5 h-2.5 rounded-full border border-white/50 shrink-0"
                                style={{ backgroundColor: dominantColor }}
                                aria-hidden="true"
                              />
                              <span>Color {friendlyColorName}</span>
                            </span>
                          </div>
                        </div>
                      </div>
                    );

                    if (relief25D) {
                      return (
                        <div className="p-4 rounded-2xl border border-[#1A1816]/12 bg-white/75 flex flex-col items-center justify-center min-h-[310px] gap-3">
                          <InteractiveDepth25DView
                            imageSrc={basePhotoSrc}
                            alt={name.trim() || 'Pieza en relieve 2.5D'}
                            depthMap={depthMap}
                            surface="light"
                          />
                        </div>
                      );
                    }

                    const stageOverlay = (
                      <div className="h-full flex flex-col justify-between p-3">
                        <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-[#F5F1E8]/90">
                          <span className="bg-[#1A1816]/85 px-2 py-0.5 rounded border border-[#C49A45]/35">
                            {ANGLE_SHORT_LABELS[activeViewId]} · {selectedFinish}
                          </span>
                          <span className="inline-flex items-center gap-1.5 bg-[#1A1816]/85 px-2 py-0.5 rounded border border-white/10">
                            <span
                              className="w-2 h-2 rounded-full border border-white/60 shrink-0"
                              style={{ backgroundColor: dominantColor }}
                              aria-hidden="true"
                            />
                            <span>{friendlyColorName}</span>
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2 text-[11px] text-[#F5F1E8]/85">
                          <span className="truncate font-semibold">
                            {name.trim() || 'Tu pieza editorial en WECOM'}
                          </span>
                          <span className="shrink-0 font-mono text-[10px] text-[#C49A45]">
                            {hasAuthenticRear
                              ? 'Arrastra 360° · Foto Real Verificada'
                              : 'Arrastra 360° · Reverso 180° + 3 pines'}
                          </span>
                        </div>
                      </div>
                    );

                    if (previewCatalogRest) {
                      return card2dPreview;
                    }

                    if (photos.length === 0 && generatedViews.length === 0) {
                      return (
                        <div className="min-h-[280px] sm:min-h-[340px] rounded-2xl border border-[#1A1816]/12 bg-[#F5F1E8] p-4 sm:p-5 flex flex-col justify-between gap-4">
                          <div className="flex items-center justify-between border-b border-[#1A1816]/12 pb-2.5">
                            <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#57534E]">
                              Previo de imagen · Esperando foto
                            </span>
                            <span className="font-mono text-[10px] text-[#045743] font-semibold">
                              5 láminas automáticas
                            </span>
                          </div>
                          <div className="grid grid-cols-5 gap-2 flex-1 items-center">
                            {[
                              '01 · Estudio',
                              '02 · Cotas',
                              '03 · En Uso',
                              '04 · Confianza',
                              '05 · Macro',
                            ].map((title) => (
                              <div
                                key={title}
                                className="h-28 sm:h-36 rounded-lg border border-dashed border-[#1A1816]/25 bg-white/70 flex flex-col items-center justify-center p-1.5 text-center"
                              >
                                <span className="font-mono text-[9px] font-semibold text-[#1A1816]/80 leading-tight">
                                  {title}
                                </span>
                              </div>
                            ))}
                          </div>
                          <p className="text-[11px] text-[#57534E] text-center">
                            Sube 1 fotografía frontal para generar tus 5 láminas editoriales sobre #F5F1E8.
                          </p>
                        </div>
                      );
                    }

                    return (
                      <EditorialProductShowroom
                        views={generatedViews}
                        activeViewId={activeViewId}
                        onSelectView={(id) => {
                          const idx = generatedViews.findIndex((v) => v.id === id);
                          if (idx >= 0) setSelectedViewIdx(idx);
                        }}
                        productName={name.trim() || 'WECOM Studio'}
                        activeImageUrl={
                          generatedViews.find((v) => v.id === activeViewId)?.image ||
                          basePhotoSrc
                        }
                        compact
                      />
                    );
                  })()}
                </div>
              </div>
            ) : (
              /* PASO 2: Detalles, Guía de Precio en Lenguaje Natural y Ganancia Transparente */
              <div className="max-w-2xl mx-auto space-y-5">
                <div className="p-3 rounded-2xl bg-white/80 border border-[#1A1816]/10 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={activePreviewImage}
                      alt={name.trim() || 'Resumen de pieza'}
                      className="w-12 h-12 rounded-xl object-cover border border-[#1A1816]/12 shrink-0 bg-white"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#1A1816] truncate">
                        {name.trim() || 'Tu pieza editorial en WECOM'}
                      </p>
                      <p className="text-[11px] text-[#57534E] truncate">
                        {selectedFinish} · {selectedCategory.name} · {friendlyColorName}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="block text-xs font-mono font-bold text-[#1A1816] tabular-nums">
                      {pricingCheck.valid ? formatCOP(numericPrice) : '—'}
                    </span>
                    <span className="block text-[10px] text-[#045743] font-semibold">
                      Estudio 3D + 5 vistas
                    </span>
                  </div>
                </div>

                {autoCataloged && (
                  <div className="p-3 rounded-xl bg-[#045743]/10 border border-[#045743]/20 flex items-center justify-between gap-2 text-xs text-[#045743]">
                    <span className="inline-flex items-center gap-1.5 font-semibold">
                      <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Auto-catalogado desde tu foto · Ajusta lo que quieras</span>
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-[#C84B28] text-white text-[10px] font-bold">
                      {promoBadge}
                    </span>
                  </div>
                )}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="seller-product-name"
                      className="block text-xs font-bold text-[#1A1816]"
                    >
                      Nombre del producto
                    </label>
                    <span className="text-[11px] font-mono text-[#57534E] tabular-nums">
                      {name.length}/70
                    </span>
                  </div>
                  <input
                    id="seller-product-name"
                    type="text"
                    maxLength={70}
                    required
                    value={name}
                    onBlur={() => setNameTouched(true)}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ej. Lámpara Mineral Bronce Plegable"
                    aria-invalid={Boolean(nameError)}
                    className={`w-full min-h-[44px] px-4 py-2.5 text-sm bg-white border rounded-xl focus:outline-none ${
                      nameError
                        ? 'border-[#9E1B32] focus:border-[#9E1B32]'
                        : 'border-[#1A1816]/15 focus:border-[#1A1816]'
                    }`}
                  />
                  {nameError && (
                    <p className="text-xs font-medium text-[#9E1B32]">
                      {nameError}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="seller-category-select"
                      className="block text-xs font-bold text-[#1A1816]"
                    >
                      Categoría sugerida
                    </label>
                    <select
                      id="seller-category-select"
                      value={categoryId}
                      onChange={(e) => {
                        setManualCategory(true);
                        setCategoryId(e.target.value as CategoryId);
                      }}
                      className="w-full min-h-[44px] px-3.5 py-2.5 text-xs font-medium bg-white border border-[#1A1816]/15 rounded-xl focus:outline-none focus:border-[#1A1816]"
                    >
                      {CATEGORIES.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.number} · {cat.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <span className="block text-xs font-bold text-[#1A1816]">
                      Acabado / Variante
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {FINISH_CHIPS.map((chip) => {
                        const active = selectedFinish === chip;
                        return (
                          <button
                            key={chip}
                            type="button"
                            aria-pressed={active}
                            onClick={() => {
                              soundFx.playTick();
                              haptics.tick();
                              setSelectedFinish(chip);
                            }}
                            className={`min-h-[36px] px-3 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                              active
                                ? 'bg-[#1A1816] text-[#F5F1E8] border-[#1A1816]'
                                : 'bg-white text-[#1A1816] border-[#1A1816]/15 hover:bg-[#ECE6DA]'
                            }`}
                          >
                            {chip}
                          </button>
                        );
                      })}
                    </div>
                    {selectedFinish === 'Personalizado' && (
                      <input
                        type="text"
                        value={customVariant}
                        onChange={(e) => setCustomVariant(e.target.value)}
                        placeholder="Ej. Edición Numerada Nogal"
                        className="mt-2 w-full min-h-[40px] px-3.5 py-2 text-xs bg-white border border-[#1A1816]/15 rounded-xl focus:outline-none focus:border-[#1A1816]"
                      />
                    )}
                  </div>
                </div>

                {/* Guía de Precio en Lenguaje Natural (Venta Rápida / Precio Recomendado / Edición Premium) */}
                <div className="p-4 rounded-2xl bg-white border border-[#1A1816]/10 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold text-[#1A1816]">
                      Guía de precio en {selectedCategory.name}
                    </p>
                    <span className="text-[11px] text-[#57534E]">
                      Toca una opción para aplicarla
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {[
                      {
                        title: 'Venta Rápida',
                        hint: 'Se vende en ~24–48h',
                        val: categoryBand.p25,
                        recommended: false,
                      },
                      {
                        title: 'Precio Recomendado',
                        hint: 'Mejor equilibrio',
                        val: categoryBand.p50,
                        recommended: true,
                      },
                      {
                        title: 'Edición Premium',
                        hint: 'Mayor margen',
                        val: categoryBand.p75,
                        recommended: false,
                      },
                    ].map((tier) => {
                      const isSelected = numericPrice === tier.val;
                      return (
                        <button
                          key={tier.title}
                          type="button"
                          onClick={() => {
                            soundFx.playTick();
                            haptics.tick();
                            setPriceDisplay(formatCopInputDisplay(String(tier.val)));
                            const suggestedList =
                              Math.round((tier.val * 1.38) / 100) * 100;
                            setOriginalPriceDisplay(
                              formatCopInputDisplay(String(suggestedList))
                            );
                          }}
                          className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-1.5 ${
                            isSelected
                              ? 'bg-[#1A1816] text-[#F5F1E8] border-[#1A1816] shadow-sm'
                              : 'bg-[#F5F1E8]/70 text-[#1A1816] border-[#1A1816]/12 hover:bg-[#ECE6DA]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-xs font-bold">{tier.title}</span>
                            {tier.recommended && (
                              <span
                                className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                  isSelected
                                    ? 'bg-[#C84B28] text-white'
                                    : 'bg-[#045743]/15 text-[#045743]'
                                }`}
                              >
                                Óptimo
                              </span>
                            )}
                          </div>
                          <strong className="text-sm font-mono tabular-nums">
                            {formatCOP(tier.val)}
                          </strong>
                          <span
                            className={`text-[11px] ${
                              isSelected ? 'text-[#F5F1E8]/80' : 'text-[#57534E]'
                            }`}
                          >
                            {tier.hint}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Inputs cómodos en COP con prefijo $ y validación en vivo */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="seller-price-cop"
                      className="block text-xs font-bold text-[#1A1816]"
                    >
                      Precio WECOM (COP)
                    </label>
                    <div className="relative flex items-center">
                      <span
                        aria-hidden="true"
                        className="absolute left-3.5 text-sm font-mono font-bold text-[#57534E]"
                      >
                        $
                      </span>
                      <input
                        id="seller-price-cop"
                        type="text"
                        inputMode="numeric"
                        required
                        value={priceDisplay}
                        onChange={(e) =>
                          setPriceDisplay(formatCopInputDisplay(e.target.value))
                        }
                        className="w-full min-h-[44px] pl-7 pr-14 py-2.5 text-sm font-mono font-bold bg-white border border-[#1A1816]/15 rounded-xl focus:outline-none focus:border-[#1A1816] tabular-nums"
                      />
                      <span
                        aria-hidden="true"
                        className="absolute right-3.5 text-[11px] font-mono text-[#57534E]"
                      >
                        COP
                      </span>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="seller-original-price-cop"
                      className="block text-xs font-bold text-[#1A1816]"
                    >
                      Precio anterior (tachado)
                    </label>
                    <div className="relative flex items-center">
                      <span
                        aria-hidden="true"
                        className="absolute left-3.5 text-sm font-mono font-bold text-[#57534E]"
                      >
                        $
                      </span>
                      <input
                        id="seller-original-price-cop"
                        type="text"
                        inputMode="numeric"
                        value={originalPriceDisplay}
                        onChange={(e) =>
                          setOriginalPriceDisplay(
                            formatCopInputDisplay(e.target.value)
                          )
                        }
                        className="w-full min-h-[44px] pl-7 pr-14 py-2.5 text-sm font-mono font-bold bg-white border border-[#1A1816]/15 rounded-xl focus:outline-none focus:border-[#1A1816] tabular-nums"
                      />
                      <span
                        aria-hidden="true"
                        className="absolute right-3.5 text-[11px] font-mono text-[#57534E]"
                      >
                        COP
                      </span>
                    </div>
                  </div>
                </div>

                {/* Píldora automática de ahorro y ganancia transparente Escrow */}
                {pricingCheck.valid ? (
                  <div className="p-3.5 rounded-xl bg-[#045743]/10 border border-[#045743]/20 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-[#C84B28]">
                      -{pricingCheck.discountPercent}% visible para el comprador
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#045743]">
                      <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>
                        Recibes {formatCOP(pricingCheck.netEscrowCop)} protegidos por
                        Escrow al entregar
                      </span>
                    </span>
                  </div>
                ) : (
                  <p className="p-3 rounded-xl bg-[#9E1B32]/10 text-xs font-semibold text-[#9E1B32]">
                    {pricingCheck.error}
                  </p>
                )}

                <div className="p-4 rounded-2xl bg-white border border-[#1A1816]/10 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#1A1816]">
                      Ganchos comerciales e insignia (estilo Temu)
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {(
                        ['Oferta Relámpago', 'Top Curaduría', 'Envío Gratis'] as const
                      ).map((badge) => (
                        <button
                          key={badge}
                          type="button"
                          aria-pressed={promoBadge === badge}
                          onClick={() => {
                            haptics.tick();
                            setPromoBadge(badge);
                          }}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                            promoBadge === badge
                              ? 'bg-[#C84B28] text-white border-[#C84B28]'
                              : 'bg-[#F5F1E8] text-[#1A1816] border-[#1A1816]/15 hover:bg-[#ECE6DA]'
                          }`}
                        >
                          {badge}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {promoHooks.map((hook, idx) => (
                      <input
                        key={idx}
                        type="text"
                        value={hook}
                        maxLength={70}
                        aria-label={`Gancho comercial ${idx + 1}`}
                        onChange={(e) =>
                          setPromoHooks((prev) =>
                            prev.map((item, i) => (i === idx ? e.target.value : item))
                          )
                        }
                        className="w-full px-3 py-2 text-[11px] bg-[#F5F1E8]/65 border border-[#1A1816]/12 rounded-xl focus:outline-none focus:border-[#1A1816]"
                      />
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="seller-product-description"
                    className="block text-xs font-bold text-[#1A1816]"
                  >
                    Nota breve de diseño (opcional)
                  </label>
                  <textarea
                    id="seller-product-description"
                    rows={2}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Materiales, medidas o detalle especial de la pieza..."
                    className="w-full px-3.5 py-2.5 text-xs bg-white border border-[#1A1816]/15 rounded-xl focus:outline-none focus:border-[#1A1816]"
                  />
                </div>
              </div>
            )}
          </div>

          {publishedProduct ? (
            <div className="p-6 sm:p-8 bg-white/90 border-t border-[#1A1816]/10 flex flex-col items-center text-center gap-4">
              <div className="w-12 h-12 rounded-full bg-[#045743]/12 text-[#045743] flex items-center justify-center">
                <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
              </div>
              <div className="space-y-1 max-w-md">
                <p className="text-base font-bold text-[#1A1816]">
                  ¡{publishedProduct.shortLabel} ya está en vivo con 360° completo!
                </p>
                <p className="text-xs text-[#57534E]">
                  Crea ahora su Reel vertical 9:16 con audio o Flyer PNG con QR para vender por WhatsApp e Instagram.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <ActionButton
                  type="button"
                  variant="secondary"
                  size="md"
                  onClick={() => {
                    resetForm();
                    onClose();
                  }}
                >
                  <span>Ver pieza en catálogo</span>
                </ActionButton>
                <ActionButton
                  type="button"
                  variant="primary"
                  size="md"
                  onClick={() => {
                    const target = publishedProduct;
                    resetForm();
                    onClose();
                    onOpenPromoStudio?.(target);
                  }}
                >
                  <Megaphone className="w-4 h-4" aria-hidden="true" />
                  <span>Crear Publicidad Ahora</span>
                </ActionButton>
              </div>
            </div>
          ) : (
            /* Pie fijo con 1 solo CTA primario (ActionButton) */
            <div className="px-5 sm:px-7 py-4 border-t border-[#1A1816]/10 bg-white/85 flex items-center justify-between gap-3">
              {step === 1 ? (
                <>
                  <span className="text-xs text-[#57534E] hidden sm:inline">
                    Color detectado: <strong className="text-[#1A1816]">{friendlyColorName}</strong>
                  </span>
                  <ActionButton
                    type="button"
                    variant="primary"
                    size="md"
                    onClick={handleContinueToStep2}
                    disabled={processing}
                    className="ml-auto"
                  >
                    <span>Continuar a Nombre y Precio</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </ActionButton>
                </>
              ) : (
                <>
                  <ActionButton
                    type="button"
                    variant="secondary"
                    size="md"
                    onClick={() => {
                      haptics.tick();
                      setStep(1);
                    }}
                  >
                    <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                    <span>Volver a fotos</span>
                  </ActionButton>

                  <ActionButton
                    type="submit"
                    variant="primary"
                    size="md"
                    loading={saving}
                    disabled={saving || processing}
                  >
                    {saving ? (
                      <span>Publicando en WECOM...</span>
                    ) : (
                      <>
                        <span>Publicar en WECOM ahora</span>
                        <Check className="w-4 h-4" aria-hidden="true" />
                      </>
                    )}
                  </ActionButton>
                </>
              )}
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
