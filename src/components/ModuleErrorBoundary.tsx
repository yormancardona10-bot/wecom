import { Component, type ErrorInfo, type ReactNode } from 'react';
import { recordRuntimeEvent } from '../utils/runtimeVitals';

interface ModuleErrorBoundaryProps {
  children: ReactNode;
  moduleName?: string;
}

interface ModuleErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  showDetails: boolean;
}

export class ModuleErrorBoundary extends Component<
  ModuleErrorBoundaryProps,
  ModuleErrorBoundaryState
> {
  state: ModuleErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
    showDetails: false,
  };

  static getDerivedStateFromError(error: Error): Partial<ModuleErrorBoundaryState> {
    return {
      hasError: true,
      errorMessage: error?.message || 'Error inesperado en la interfaz.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    const label = this.props.moduleName
      ? `[${this.props.moduleName}] ${error.message}`
      : error.message;
    recordRuntimeEvent({
      kind: 'ERROR',
      message: `${label}${info.componentStack ? ' · Render' : ''}`,
    });
  }

  private handleRetry = (): void => {
    this.setState({
      hasError: false,
      errorMessage: '',
      showDetails: false,
    });
  };

  private handleReload = (): void => {
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
  };

  render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        role="alert"
        className="min-h-screen bg-[#FFFFFF] text-[#1A1816] flex items-center justify-center p-6"
      >
        <div className="w-full max-w-lg border border-[#E5E5E5] rounded-2xl bg-[#FFFFFF] p-6 sm:p-8 shadow-sm space-y-5">
          <div className="space-y-1.5">
            <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#C84B28] font-semibold">
              Recuperación Segura · WECOM
            </p>
            <h1 className="text-xl font-bold text-[#1A1816]">
              Ocurrió una interrupción temporal en este módulo
            </h1>
            <p className="text-sm text-[#57534E] leading-relaxed">
              Tus datos locales y tu bolsa permanecen intactos en IndexedDB. Puedes
              reintentar el renderizado o recargar la aplicación.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={this.handleRetry}
              className="min-h-[44px] px-5 rounded-xl bg-[#1A1816] text-[#FFFFFF] text-xs font-semibold hover:bg-[#33302C] transition-colors cursor-pointer"
            >
              Reintentar
            </button>
            <button
              type="button"
              onClick={this.handleReload}
              className="min-h-[44px] px-5 rounded-xl border border-[#1A1816]/20 bg-[#FFFFFF] text-[#1A1816] text-xs font-semibold hover:bg-[#F7F7F7] transition-colors cursor-pointer"
            >
              Recargar aplicación
            </button>
          </div>

          <div className="pt-2 border-t border-[#E5E5E5]">
            <button
              type="button"
              onClick={() =>
                this.setState((prev) => ({ showDetails: !prev.showDetails }))
              }
              className="text-xs font-mono text-[#57534E] hover:text-[#1A1816] underline cursor-pointer"
            >
              {this.state.showDetails
                ? 'Ocultar detalle técnico'
                : 'Ver detalle técnico'}
            </button>
            {this.state.showDetails && (
              <pre className="mt-2 p-3 rounded-xl bg-[#F7F7F7] border border-[#E5E5E5] text-[11px] font-mono text-[#1A1816] whitespace-pre-wrap break-words">
                {this.state.errorMessage}
              </pre>
            )}
          </div>
        </div>
      </div>
    );
  }
}
