import { Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ModuleErrorBoundary } from './components/ModuleErrorBoundary.tsx';
import { initRuntimeVitals } from './utils/runtimeVitals.ts';
import './index.css';

initRuntimeVitals();

const DiagnosticsPanel = lazy(() =>
  import('./components/DiagnosticsPanel.tsx').then((m) => ({
    default: m.DiagnosticsPanel,
  }))
);

function RootEntry() {
  const isDiagnostics =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('view') === 'diagnostics';

  if (isDiagnostics) {
    return (
      <ModuleErrorBoundary moduleName="DiagnosticsPanel">
        <Suspense
          fallback={
            <div className="min-h-screen bg-[#FFFFFF] flex items-center justify-center font-mono text-xs text-[#57534E]">
              Cargando consola de diagnóstico...
            </div>
          }
        >
          <DiagnosticsPanel />
        </Suspense>
      </ModuleErrorBoundary>
    );
  }

  return (
    <ModuleErrorBoundary moduleName="WecomRoot">
      <App />
    </ModuleErrorBoundary>
  );
}

const rootEl = document.getElementById('root');
if (rootEl) {
  (window as Window & { __WECOM_MOUNTED__?: boolean }).__WECOM_MOUNTED__ = true;
  createRoot(rootEl).render(<RootEntry />);
}
