import { useEffect, useState, type ChangeEvent } from 'react';
import {
  Activity,
  ArrowLeft,
  Database,
  Download,
  Lock,
  Radio,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Upload,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useMultiTabSync } from '../hooks/useMultiTabSync';
import { usePwaInstall } from '../hooks/usePwaDiagnostics';
import {
  commitVaultImport,
  dryRunImportVault,
  exportWecomVault,
  getDbTableCounts,
  type VaultDryRunReport,
} from '../utils/dbBackup';
import {
  getRuntimeVitalsSnapshot,
  subscribeRuntimeVitals,
  type RuntimeVitalsSnapshot,
} from '../utils/runtimeVitals';
import {
  escapeCsvCell,
  sanitizeExternalUrl,
} from '../utils/securitySanitizer';

function formatBytes(bytes: number | null): string {
  if (bytes === null) return 'N/D';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function DiagnosticsPanel() {
  const pwa = usePwaInstall();
  const sync = useMultiTabSync();
  const [tableCounts, setTableCounts] = useState<Record<string, number>>({});
  const [vitals, setVitals] = useState<RuntimeVitalsSnapshot>(() =>
    getRuntimeVitalsSnapshot()
  );
  const [passphrase, setPassphrase] = useState('');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [dryRunReport, setDryRunReport] = useState<VaultDryRunReport | null>(null);
  const [sanitizerProbe, setSanitizerProbe] = useState<string | null>(null);

  const loadTableCounts = async () => {
    try {
      const counts = await getDbTableCounts();
      setTableCounts(counts);
    } catch {
      // Silencioso si IndexedDB no está disponible
    }
  };

  useEffect(() => {
    loadTableCounts();
    const unsub = subscribeRuntimeVitals(() => {
      setVitals(getRuntimeVitalsSnapshot());
    });
    return unsub;
  }, []);

  const handleExport = async (encrypted: boolean) => {
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      if (encrypted && passphrase.trim().length < 4) {
        setErrorMessage('Ingresa una contraseña de al menos 4 caracteres para cifrar.');
        return;
      }
      const envelope = await exportWecomVault(encrypted ? passphrase : undefined);
      const blob = new Blob([JSON.stringify(envelope, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `wecom-vault-${encrypted ? 'aes256-' : ''}${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setStatusMessage(
        encrypted
          ? 'Respaldo cifrado AES-256-GCM exportado correctamente.'
          : 'Respaldo JSON firmado con SHA-256 exportado correctamente.'
      );
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Error al exportar bóveda.');
    }
  };

  const handleFileSelect = async (e: ChangeEvent<HTMLInputElement>) => {
    setErrorMessage(null);
    setStatusMessage(null);
    setDryRunReport(null);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const report = await dryRunImportVault(text, passphrase || undefined);
      setDryRunReport(report);
      setStatusMessage(
        `Validación previa (Dry-Run) exitosa: ${report.totalRecords} registros listos para restaurar.`
      );
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Archivo inválido.');
    } finally {
      e.target.value = '';
    }
  };

  const handleCommitRestore = async () => {
    if (!dryRunReport) return;
    setErrorMessage(null);
    try {
      const res = await commitVaultImport(dryRunReport, 'replace');
      setDryRunReport(null);
      await loadTableCounts();
      setStatusMessage(`Restauración atómica completada (${res.restoredRecords} registros).`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Error al restaurar.');
    }
  };

  const handleRunSanitizerCheck = () => {
    const blockedUrl = sanitizeExternalUrl('javascript:alert(1)');
    const safeUrl = sanitizeExternalUrl('https://github.com/yormancardona10-bot/wecom');
    const escapedCsv = escapeCsvCell('=SUM(A1:A2)');
    const passed =
      blockedUrl === null &&
      safeUrl !== null &&
      escapedCsv === '"\'=SUM(A1:A2)"';
    setSanitizerProbe(
      passed
        ? 'OK · Bloqueo XSS/javascript: y neutralización CSV Formula Injection activos.'
        : 'ALERTA · Falló la verificación del sanitizador.'
    );
  };

  const returnHref = `${import.meta.env.BASE_URL || './'}`;

  return (
    <div className="min-h-screen bg-[#FFFFFF] text-[#1A1816] px-4 sm:px-8 py-6 sm:py-10">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Cabecera */}
        <header className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-[#E5E5E5]">
          <div className="space-y-1">
            <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#045743] font-semibold">
              Fase 37 · Consola de Resiliencia y Diagnóstico
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#1A1816]">
              Diagnóstico de Producción WECOM · Veloza
            </h1>
          </div>

          <a
            href={returnHref}
            className="min-h-[44px] px-4 rounded-xl border border-[#1A1816]/15 bg-[#FFFFFF] hover:bg-[#F7F7F7] text-xs font-semibold text-[#1A1816] inline-flex items-center gap-2 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Volver a WECOM</span>
          </a>
        </header>

        {statusMessage && (
          <div className="p-3.5 rounded-xl bg-[#E8F3ED] border border-[#045743]/25 text-xs font-medium text-[#045743]">
            {statusMessage}
          </div>
        )}
        {errorMessage && (
          <div className="p-3.5 rounded-xl bg-[#FDECE8] border border-[#C84B28]/30 text-xs font-medium text-[#C84B28]">
            {errorMessage}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* 1. Estado Offline / PWA */}
          <section className="border border-[#E5E5E5] rounded-2xl p-5 bg-[#FFFFFF] space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold uppercase tracking-wider flex items-center gap-2">
                {pwa.isOnline ? (
                  <Wifi className="w-4 h-4 text-[#045743]" aria-hidden="true" />
                ) : (
                  <WifiOff className="w-4 h-4 text-[#C84B28]" aria-hidden="true" />
                )}
                <span>Estado Offline / PWA</span>
              </h2>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-mono font-semibold ${
                  pwa.isOnline
                    ? 'bg-[#E8F3ED] text-[#045743]'
                    : 'bg-[#FDECE8] text-[#C84B28]'
                }`}
              >
                {pwa.isOnline ? 'En línea' : 'Sin conexión'}
              </span>
            </div>

            <dl className="grid grid-cols-2 gap-3 text-xs bg-[#F7F7F7] p-3.5 rounded-xl border border-[#E5E5E5]">
              <div>
                <dt className="text-[#57534E]">Service Worker</dt>
                <dd className="font-mono font-semibold mt-0.5 truncate" title={pwa.swScope ?? ''}>
                  {pwa.swStatus}
                </dd>
              </div>
              <div>
                <dt className="text-[#57534E]">Persistencia IndexedDB</dt>
                <dd className="font-mono font-semibold mt-0.5">
                  {pwa.isPersisted === null
                    ? 'N/D'
                    : pwa.isPersisted
                      ? 'Protegido'
                      : 'Estándar'}
                </dd>
              </div>
              <div>
                <dt className="text-[#57534E]">Uso IndexedDB / Caché</dt>
                <dd className="font-mono font-semibold mt-0.5 tabular-nums">
                  {formatBytes(pwa.storage.usageBytes)}
                </dd>
              </div>
              <div>
                <dt className="text-[#57534E]">Cuota disponible</dt>
                <dd className="font-mono font-semibold mt-0.5 tabular-nums">
                  {formatBytes(pwa.storage.quotaBytes)}
                </dd>
              </div>
            </dl>

            <div className="flex flex-wrap items-center gap-2.5">
              {pwa.canInstall && (
                <button
                  type="button"
                  onClick={() => pwa.promptInstall()}
                  className="min-h-[40px] px-4 rounded-xl bg-[#1A1816] text-[#FFFFFF] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Instalar app</span>
                </button>
              )}
              {pwa.isIosSafari && !pwa.isInstalled && (
                <p className="text-[11px] text-[#57534E]">
                  En iOS Safari: toca <strong>Compartir</strong> →{' '}
                  <strong>Agregar a inicio</strong>.
                </p>
              )}
              {pwa.isPersisted === false && (
                <button
                  type="button"
                  onClick={async () => {
                    const granted = await pwa.requestPersistence();
                    setStatusMessage(
                      granted
                        ? 'Almacenamiento persistente activado para IndexedDB.'
                        : 'El navegador mantuvo el modo estándar de almacenamiento.'
                    );
                  }}
                  className="min-h-[40px] px-3.5 rounded-xl border border-[#045743]/30 bg-[#E8F3ED] text-[#045743] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Proteger almacenamiento</span>
                </button>
              )}
              <button
                type="button"
                onClick={async () => {
                  const count = await pwa.clearSwCaches();
                  setStatusMessage(`Cachés SW limpiados (${count} entradas eliminadas).`);
                }}
                className="min-h-[40px] px-3.5 rounded-xl border border-[#E5E5E5] bg-[#FFFFFF] hover:bg-[#F7F7F7] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5 text-[#C84B28]" aria-hidden="true" />
                <span>Limpiar caché SW</span>
              </button>
              <button
                type="button"
                onClick={() => pwa.refreshDiagnostics()}
                className="min-h-[40px] px-3 rounded-xl border border-[#E5E5E5] bg-[#FFFFFF] hover:bg-[#F7F7F7] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Actualizar</span>
              </button>
            </div>
          </section>

          {/* 2. Monitor Multi-Pestaña (BroadcastChannel) */}
          <section className="border border-[#E5E5E5] rounded-2xl p-5 bg-[#FFFFFF] space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold uppercase tracking-wider flex items-center gap-2">
                <Radio className="w-4 h-4 text-[#C84B28]" aria-hidden="true" />
                <span>Monitor Multi-Pestaña</span>
              </h2>
              <span className="px-2.5 py-0.5 rounded-full bg-[#F7F7F7] border border-[#E5E5E5] text-[11px] font-mono font-semibold tabular-nums">
                {sync.connectedTabs} pestaña(s) abierta(s)
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#57534E]">
              <span className="font-mono truncate">ID: {sync.tabId}</span>
              <button
                type="button"
                onClick={sync.sendPing}
                className="min-h-[38px] px-3.5 rounded-xl bg-[#1A1816] text-[#FFFFFF] text-xs font-semibold cursor-pointer"
              >
                Enviar ping
              </button>
            </div>

            <div className="max-h-40 overflow-y-auto rounded-xl border border-[#E5E5E5] bg-[#F7F7F7] p-3 space-y-1.5 text-[11px] font-mono">
              {sync.recentEvents.length === 0 ? (
                <p className="text-[#57534E]">
                  Sin eventos recientes. Abre otra pestaña o pulsa &ldquo;Enviar ping&rdquo;.
                </p>
              ) : (
                sync.recentEvents.map((evt, idx) => (
                  <div
                    key={`${evt.timestamp}-${idx}`}
                    className="flex items-center justify-between gap-2 border-b border-[#E5E5E5] last:border-b-0 pb-1"
                  >
                    <span className="font-semibold text-[#1A1816]">
                      {evt.type}
                      {evt.table ? ` (${evt.table})` : ''}
                    </span>
                    <span className="text-[#57534E] tabular-nums">
                      {new Date(evt.timestamp).toLocaleTimeString('es-CO')}
                    </span>
                  </div>
                ))
              )}
            </div>
          </section>

          {/* 3. Bóveda de Respaldo (WecomVelozaDB) */}
          <section className="border border-[#E5E5E5] rounded-2xl p-5 bg-[#FFFFFF] space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold uppercase tracking-wider flex items-center gap-2">
                <Database className="w-4 h-4 text-[#045743]" aria-hidden="true" />
                <span>Bóveda de Respaldo (WecomVelozaDB)</span>
              </h2>
              <button
                type="button"
                onClick={loadTableCounts}
                className="text-xs font-mono text-[#57534E] hover:text-[#1A1816] underline cursor-pointer"
              >
                Refrescar conteo
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
              {Object.entries(tableCounts).map(([name, count]) => (
                <div
                  key={name}
                  className="px-3 py-2 rounded-xl bg-[#F7F7F7] border border-[#E5E5E5] flex items-center justify-between"
                >
                  <span className="font-mono text-[11px] truncate">{name}</span>
                  <span className="font-mono font-bold tabular-nums">{count}</span>
                </div>
              ))}
            </div>

            <div className="space-y-3 pt-2 border-t border-[#E5E5E5]">
              <label className="block text-xs font-medium text-[#57534E]">
                Contraseña de bóveda (AES-256-GCM + PBKDF2):
                <input
                  type="password"
                  value={passphrase}
                  onChange={(e) => setPassphrase(e.target.value)}
                  placeholder="Opcional para JSON plano, requerida para cifrado"
                  className="mt-1 w-full min-h-[40px] px-3 rounded-xl border border-[#E5E5E5] bg-[#FFFFFF] text-xs text-[#1A1816]"
                />
              </label>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleExport(false)}
                  className="min-h-[40px] px-3.5 rounded-xl border border-[#E5E5E5] bg-[#FFFFFF] hover:bg-[#F7F7F7] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Exportar JSON</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleExport(true)}
                  className="min-h-[40px] px-3.5 rounded-xl bg-[#045743] text-[#FFFFFF] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Exportar cifrado (AES-256-GCM)</span>
                </button>
                <label className="min-h-[40px] px-3.5 rounded-xl border border-[#1A1816]/20 bg-[#F7F7F7] hover:bg-[#EFEFEF] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Importar con validación previa (Dry-Run)</span>
                  <input
                    type="file"
                    accept="application/json,.json"
                    onChange={handleFileSelect}
                    className="sr-only"
                  />
                </label>
              </div>

              {dryRunReport && (
                <div className="p-3.5 rounded-xl bg-[#F7F7F7] border border-[#045743]/30 space-y-2 text-xs">
                  <p className="font-semibold text-[#045743]">
                    Dry-Run aprobado · {dryRunReport.totalRecords} registros ·{' '}
                    {dryRunReport.encrypted ? 'Cifrado AES-256-GCM' : 'JSON firmado'}
                  </p>
                  <button
                    type="button"
                    onClick={handleCommitRestore}
                    className="min-h-[38px] px-4 rounded-lg bg-[#1A1816] text-[#FFFFFF] text-xs font-semibold cursor-pointer"
                  >
                    Confirmar restauración atómica
                  </button>
                </div>
              )}
            </div>
          </section>

          {/* 4. Salud, Rendimiento y Sanitizador */}
          <section className="border border-[#E5E5E5] rounded-2xl p-5 bg-[#FFFFFF] space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold uppercase tracking-wider flex items-center gap-2">
                <Activity className="w-4 h-4 text-[#C49A45]" aria-hidden="true" />
                <span>Salud y Rendimiento (Local)</span>
              </h2>
              <button
                type="button"
                onClick={handleRunSanitizerCheck}
                className="min-h-[34px] px-3 rounded-lg border border-[#E5E5E5] bg-[#F7F7F7] text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-[#045743]" aria-hidden="true" />
                <span>Probar sanitizador</span>
              </button>
            </div>

            {sanitizerProbe && (
              <p className="text-xs font-mono text-[#045743] bg-[#E8F3ED] px-3 py-2 rounded-lg">
                {sanitizerProbe}
              </p>
            )}

            <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs bg-[#F7F7F7] p-3.5 rounded-xl border border-[#E5E5E5] tabular-nums">
              <div>
                <dt className="text-[#57534E]">LCP</dt>
                <dd className="font-mono font-bold mt-0.5">
                  {vitals.lcpMs !== null ? `${vitals.lcpMs} ms` : '—'}
                </dd>
              </div>
              <div>
                <dt className="text-[#57534E]">CLS</dt>
                <dd className="font-mono font-bold mt-0.5">
                  {vitals.clsScore !== null ? vitals.clsScore : '—'}
                </dd>
              </div>
              <div>
                <dt className="text-[#57534E]">TTFB</dt>
                <dd className="font-mono font-bold mt-0.5">
                  {vitals.ttfbMs !== null ? `${vitals.ttfbMs} ms` : '—'}
                </dd>
              </div>
              <div>
                <dt className="text-[#57534E]">Heap JS</dt>
                <dd className="font-mono font-bold mt-0.5">
                  {vitals.heapUsedMb !== null ? `${vitals.heapUsedMb} MB` : 'N/D'}
                </dd>
              </div>
            </dl>

            <div className="max-h-36 overflow-y-auto rounded-xl border border-[#E5E5E5] bg-[#F7F7F7] p-3 space-y-1 text-[11px] font-mono">
              {vitals.events.length === 0 ? (
                <p className="text-[#57534E]">Sin errores ni eventos de telemetría.</p>
              ) : (
                vitals.events.slice(0, 10).map((evt) => (
                  <div
                    key={evt.id}
                    className="flex items-center justify-between gap-2 border-b border-[#E5E5E5] last:border-b-0 pb-1"
                  >
                    <span className="truncate">
                      <strong>{evt.kind}</strong>
                      {evt.value !== undefined ? `: ${evt.value}` : ''}
                      {evt.message ? ` · ${evt.message}` : ''}
                    </span>
                    <span className="text-[#57534E] shrink-0 tabular-nums">
                      {new Date(evt.timestamp).toLocaleTimeString('es-CO')}
                    </span>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
export default DiagnosticsPanel;
