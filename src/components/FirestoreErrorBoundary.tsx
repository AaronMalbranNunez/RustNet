import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class FirestoreErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'Se produjo un error inesperado al sincronizar con la nube.',
    };
  }

  componentDidCatch(error: Error): void {
    console.error('RustNet ErrorBoundary caught:', error);
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    let friendly = this.state.message;
    try {
      const parsed = JSON.parse(this.state.message) as { error?: string; operationType?: string; path?: string };
      if (parsed && parsed.error) {
        friendly = `${parsed.error}${parsed.path ? ` (${parsed.path})` : ''}`;
      }
    } catch {
      // keep plain message
    }

    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-dark-background text-dark-on-background">
        <div className="w-full max-w-md rounded-2xl bg-dark-surface-container border border-dark-outline-variant p-6 space-y-4 shadow-2xl">
          <div className="flex items-center gap-3">
            <span className="material-symbols-outlined text-[28px] text-amber-400" aria-hidden="true">
              warning
            </span>
            <div>
              <h2 className="text-[18px] font-bold font-headline">Error de sincronización</h2>
              <p className="text-[12px] text-dark-on-surface-variant">
                Podés continuar navegando localmente o reintentar.
              </p>
            </div>
          </div>
          <p className="text-[12.5px] font-mono p-3 rounded-xl bg-dark-surface-container-low border border-dark-outline-variant/60 break-words">
            {friendly}
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, message: '' })}
              className="h-9 px-4 rounded-lg bg-electric-blue text-dark-on-primary text-[13px] font-semibold cursor-pointer"
            >
              Reintentar
            </button>
          </div>
        </div>
      </div>
    );
  }
}
