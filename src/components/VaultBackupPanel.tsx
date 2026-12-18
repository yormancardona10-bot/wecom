import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Database,
  Download,
  FileText,
  Lock,
  RefreshCw,
  ShieldAlert,
  Upload,
} from 'lucide-react';
import {
  commitVaultImport,
  dryRunImportVault,
  exportWecomVault,
  getDbTableCounts,
  type VaultDryRunReport,
} from '../utils/dbBackup';
import { tabSyncBus, type TabSyncEvent } from '../utils/tabSyncBus';

function downloadJson(json: string, fileName: string): void {
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function formatVaultDate(ts: number): string {
  return new Date(ts).toLocaleString('es-CO', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function VaultBackupPanel() {
  const [tableCounts, setTableCounts] = useState<Record<string, number>>({});
  const [loadingCounts, setLoadingCounts] = useState(false);
  const [passphrase, setPassphrase] = useState('');
  const [importStep, setImportStep] = useState<'idle' | 'preview'>('idle');
  const [report, setReport] = useState<VaultDryRunReport | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [mode, setMode] = useState<'replace' | 'merge'>('replace');
  const [exporting, setExporting] = useState(false);
  const [validating, setValidating] = useState(false);
  const [committing, setCommitting] = useState(false);
  const [status, setStatus] = useState<{ kind: 'success' | 'error'; message: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const refreshCounts = useCallback(async () => {
    setLoadingCounts(true);
    try {
      const counts = await getDbTableCounts();
      setTableCounts(counts);
    } catch {
      // Índice aún no listo; se reintentará en la siguiente mutación.
    } finally {
      setLoadingCounts(false);
    }
  }, []);

  useEffect(() => {
    void refreshCounts();
    const unsubscribe = tabSyncBus.subscribe((event: TabSyncEvent) => {
      if (event.type === 'VAULT_RESTORED' || event.type === 'DB_MUTATION') {
        void refreshCounts();
      }
    });
    return () => unsubscribe();
  }, [refreshCounts]);

  const clearStatus = useCallback(() => setStatus(null), []);

  const handleExportSigned = async () => {
    setStatus(null);
    setExporting(true);
    try {
      const envelope = await exportWecomVault();
      const json = JSON.stringify(envelope, null, 2);
      downloadJson(
        json,
        `wecom-vault-firmado-${new Date().toISOString().slice(0, 10)}.json`
      );
      setStatus({
        kind: 'success',
        message: 'Bóveda firmada (SHA-256) exportada correctamente.',
      });
    } catch (error) {
      setStatus({
        kind: 'error',
        message:
          error instanceof Error
            ? error.message
            : 'No se pudo exportar la bóveda firmada.',
      });
    } finally {
      setExporting(false);
    }
  };

  const handleExportEncrypted = async () => {
    setStatus(null);
    const trimmed = passphrase.trim();
    if (trimmed.length < 4) {
      setStatus({
        kind: 'error',
        message:
          'La contraseña debe tener al menos 4 caracteres para cifrado AES-256-GCM con PBKDF2 (120.000 iteraciones).',
      });
      return;
    }
    setExporting(true);
    try {
      const envelope = await exportWecomVault(trimmed);
      const json = JSON.stringify(envelope, null, 2);
      downloadJson(
        json,
        `wecom-boveda-cifrada-${new Date().toISOString().slice(0, 10)}.json`
      );
      setStatus({
        kind: 'success',
        message:
          'Bóveda cifrada (AES-256-GCM + PBKDF2 120.000) exportada correctamente.',
      });
    } catch (error) {
      setStatus({
        kind: 'error',
        message:
          error instanceof Error ? error.message : 'No se pudo cifrar la bóveda.',
      });
    } finally {
      setExporting(false);
    }
  };

  const handleFileSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const selected = event.target.files?.[0];
    if (!selected) return;
    setSelectedFile(selected);
    setStatus(null);
    setImportStep('idle');
    setReport(null);

    setValidating(true);
    try {
      const text = await selected.text();
      const dryRun = await dryRunImportVault(text, trimmedPassphrase() || undefined);
      setReport(dryRun);
      setImportStep('preview');
    } catch (error) {
      setStatus({
        kind: 'error',
        message:
          error instanceof Error
            ? error.message
            : 'Archivo de bóveda inválido o no pertenece a WECOM · Veloza.',
      });
      setImportStep('idle');
      setReport(null);
    } finally {
      setValidating(false);
    }
  };

  const trimmedPassphrase = (): string => passphrase.trim();

  const handleConfirmRestore = async () => {
    if (!report) return;
    setStatus(null);
    setCommitting(true);
    try {
      const result = await commitVaultImport(report, mode);
      setImportStep('idle');
      setReport(null);
      setSelectedFile(null);
      setMode('replace');
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      setStatus({
        kind: 'success',
        message: `Restauración atómica completada: ${result.restoredRecords} registro(s) restaurado(s).`,
      });
      void refreshCounts();
    } catch (error) {
      setStatus({
        kind: 'error',
        message:
          error instanceof Error
            ? error.message
            : 'No se pudo completar la restauración atómica.',
      });
    } finally {
      setCommitting(false);
    }
  };

  const handleCancelImport = () => {
    setImportStep('idle');
    setReport(null);
    setSelectedFile(null);
    setStatus(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const totalRecords = Object.values(tableCounts).reduce((a, b) => a + b, 0);

  return (
    <section className="bg-[#FFFFFF] text-[#111827] space-y-6">
      {/* Cabecera */}
      <div className="p-5 bg-[#F7F7F7] border border-[#E5E7EB] rounded-2xl space-y-3">
        <div className="flex items-center gap-2">
          <Database className="w-5 h-5 text-[#045743]" aria-hidden="true" />
          <h2 className="text-base font-bold text-[#111827]">Bóveda de Datos WECOM</h2>
        </div>
        <p className="text-xs text-[#525252] leading-relaxed">
          Exporta e importa tu catálogo, órdenes Escrow, favoritos y gamificación en
          formato <span className="font-mono">wecom.vault.v1</span>. Firma SHA-256 o
          cifrado AES-256-GCM con PBKDF2 (120.000 iteraciones).
        </p>
      </div>

      {/* Conteo de tablas */}
      <div className="p-5 bg-[#F7F7F7] border border-[#E5E7EB] rounded-2xl space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <RefreshCw className="w-4 h-4 text-[#525252]" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-[#111827]">
              Tablas de WecomVelozaDB
            </h3>
          </div>
          {loadingCounts && (
            <span className="text-xs text-[#045743] font-medium">
              Actualizando…
            </span>
          )}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {Object.entries(tableCounts).map(([table, count]) => (
            <div key={table} className="p-3 bg-[#FFFFFF] border border-[#E5E7EB] rounded-xl">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#525252]">
                {table}
              </p>
              <p className="text-xl font-bold text-[#111827] tabular-nums">
                {count}
              </p>
            </div>
          ))}
          {Object.keys(tableCounts).length === 0 && !loadingCounts && (
            <div className="col-span-full py-4 text-center text-xs text-[#525252]">
              Cargando conteo de tablas…
            </div>
          )}
        </div>
        <p className="text-[11px] text-[#525252] tabular-nums">
          Total registros: <span className="font-bold text-[#111827] tabular-nums">{totalRecords}</span>
        </p>
      </div>

      {/* Exportación */}
      <div className="p-5 bg-[#F7F7F7] border border-[#E5E7EB] rounded-2xl space-y-4">
        <h3 className="text-sm font-semibold text-[#111827] flex items-center gap-2">
          <Lock className="w-4 h-4 text-[#045743]" aria-hidden="true" />
          Exportar respaldo
        </h3>
        <p className="text-xs text-[#525252]">
          El JSON firmado no requiere contraseña. El cifrado AES-256-GCM requiere
          contraseña de al menos 4 caracteres.
        </p>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            disabled={exporting}
            onClick={handleExportSigned}
            className="min-h-[44px] px-5 py-2.5 rounded-xl border border-[#E5E7EB] bg-[#FFFFFF] text-[#111827] text-sm font-semibold tabular-nums inline-flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed transition-colors hover:bg-[#F3F4F6] cursor-pointer"
          >
            <Download className="w-4 h-4 text-[#045743]" aria-hidden="true" />
            <span>Exportar JSON firmado (SHA-256)</span>
          </button>
          <button
            type="button"
            disabled={exporting}
            onClick={handleExportEncrypted}
            className="min-h-[44px] px-5 py-2.5 rounded-xl border border-[#045743] bg-[#045743] text-[#FFFFFF] text-sm font-semibold tabular-nums inline-flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed transition-colors hover:bg-[#066f53] cursor-pointer"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>Exportar bóveda cifrada (AES-256-GCM)</span>
          </button>
        </div>
        <label
          className="flex items-center gap-3 px-4 py-3 rounded-xl border border-[#E5E7EB] bg-[#FFFFFF] cursor-pointer hover:border-[#045743]/50 transition-colors"
        >
          <Lock className="w-4 h-4 text-[#525252]" aria-hidden="true" />
          <input
            type="password"
            aria-label="Contraseña de cifrado de bóveda"
            value={passphrase}
            onChange={(e) => setPassphrase(e.target.value)}
            placeholder="Contraseña (mín. 4 car.)"
            className="flex-1 min-h-[44px] text-sm text-[#111827] bg-transparent outline-none placeholder-[#525252]/40"
          />
          {trimmedPassphrase().length > 0 && trimmedPassphrase().length < 4 && (
            <span className="text-[10px] text-[#9E1B32] font-medium">
              Mín. 4 caracteres
            </span>
          )}
        </label>
      </div>

      {/* Importación */}
      <div className="p-5 bg-[#F7F7F7] border border-[#E5E7EB] rounded-2xl space-y-4">
        <h3 className="text-sm font-semibold text-[#111827] flex items-center gap-2">
          <Upload className="w-4 h-4 text-[#045743]" aria-hidden="true" />
          Importar respaldo de bóveda
        </h3>

        {importStep === 'idle' && (
          <>
            <p className="text-xs text-[#525252]">
              Selecciona un archivo .json de respaldo. Se validará sin modificar tu
              base local.
            </p>
            <label
              className="flex flex-col items-center justify-center min-h-[44px] px-4 py-3 rounded-xl border border-[#E5E7EB] border-dashed bg-[#FFFFFF] text-[#111827] text-sm font-medium text-center hover:bg-[#F3F4F6] hover:border-[#045743] transition-colors cursor-pointer"
            >
              <Upload className="w-5 h-5 text-[#045743] mb-1.5" aria-hidden="true" />
              <span className="block">Seleccionar archivo de bóveda</span>
              <input
                type="file"
                accept="application/json,.json"
                aria-label="Seleccionar archivo de bóveda"
                ref={fileInputRef}
                onChange={handleFileSelect}
                className="sr-only"
              />
            </label>
            {trimmedPassphrase().length > 0 && (
              <p className="text-[11px] text-[#525252] mt-2">
                Contraseña configurada para desbloquear respaldo cifrado.
              </p>
            )}
          </>
        )}

        {importStep === 'preview' && report && (
          <>
            <div className="p-4 bg-[#FFFFFF] border border-[#E5E7EB] rounded-xl space-y-3">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#525252]">
                Vista previa de restauración
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3 bg-[#F7F7F7] rounded-lg">
                  <p className="text-[10px] text-[#525252] font-semibold">Tipo</p>
                  <p className="text-sm text-[#111827]">
                    {report.encrypted ? 'Cifrado AES-256-GCM' : 'Firmado SHA-256'}
                  </p>
                </div>
                <div className="p-3 bg-[#F7F7F7] rounded-lg">
                  <p className="text-[10px] text-[#525252] font-semibold">Fecha</p>
                  <p className="text-sm text-[#111827] tabular-nums">
                    {formatVaultDate(report.createdAt)}
                  </p>
                </div>
                <div className="p-3 bg-[#F7F7F7] rounded-lg">
                  <p className="text-[10px] text-[#525252] font-semibold">
                    Registros totales
                  </p>
                  <p className="text-sm font-bold text-[#111827] tabular-nums">
                    {report.totalRecords}
                  </p>
                </div>
                <div className="p-3 bg-[#F7F7F7] rounded-lg">
                  <p className="text-[10px] text-[#525252] font-semibold">
                    localStorage
                  </p>
                  <p className="text-sm font-bold text-[#111827] tabular-nums">
                    {report.localStorageCount}
                  </p>
                </div>
              </div>
              <div className="space-y-1">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#525252]">
                  Conteo por tabla
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-2">
                  {Object.entries(report.tableCounts).map(([table, count]) => (
                    <div
                      key={table}
                      className="p-2 bg-[#F7F7F7] rounded border border-[#E5E7EB]/50"
                    >
                      <p className="text-[10px] text-[#525252] truncate">
                        {table}
                      </p>
                      <p className="text-xs font-bold text-[#111827] tabular-nums">
                        {count}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <p className="text-xs font-semibold text-[#111827]">
                  Modo de restauración
                </p>
                <div className="flex gap-2">
                  <label
                    className="flex items-center gap-2 min-h-[44px] px-3 py-2 rounded border border-[#E5E7EB] bg-[#FFFFFF] text-xs font-medium text-[#111827] cursor-pointer transition-colors"
                  >
                    <input
                      type="radio"
                      name="vault-restore-mode"
                      value="replace"
                      checked={mode === 'replace'}
                      onChange={() => setMode('replace')}
                      className="accent-[#045743]"
                    />
                    <span>Reemplazar base local</span>
                  </label>
                  <label
                    className="flex items-center gap-2 min-h-[44px] px-3 py-2 rounded border border-[#E5E7EB] bg-[#FFFFFF] text-xs font-medium text-[#111827] cursor-pointer transition-colors"
                  >
                    <input
                      type="radio"
                      name="vault-restore-mode"
                      value="merge"
                      checked={mode === 'merge'}
                      onChange={() => setMode('merge')}
                      className="accent-[#045743]"
                    />
                    <span>Fusionar registros</span>
                  </label>
                </div>
              </div>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={handleCancelImport}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl border border-[#E5E7EB] bg-[#FFFFFF] text-[#111827] text-sm font-semibold transition-colors hover:bg-[#F3F4F6]"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={committing}
                  onClick={handleConfirmRestore}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl border border-[#045743] bg-[#045743] text-[#FFFFFF] text-sm font-semibold tabular-nums disabled:opacity-50 disabled:cursor-not-allowed transition-colors hover:bg-[#066f53]"
                >
                  {committing ? 'Restaurando…' : 'Confirmar restauración atómica'}
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Mensajes de estado accesibles */}
      {status && (
        <div
          role={status.kind === 'success' ? 'status' : 'alert'}
          aria-live="polite"
          className={`p-4 rounded-xl text-xs font-semibold border ${
            status.kind === 'success'
              ? 'bg-[#E8F3ED] text-[#1E3528] border-[#1E3528]/20'
              : 'bg-[#FDECE8] text-[#9E1B32] border-[#9E1B32]/25'
          }`}
        >
          {status.message}
        </div>
      )}
    </section>
  );
}
