import { Component, type ReactNode } from 'react';
import { reportError } from '@/lib/errorReport';

export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  componentDidCatch(error: Error) {
    reportError(error);
  }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="flex min-h-full items-center justify-center p-8">
        <div className="card-surface max-w-md p-8 text-center">
          <h1 className="text-[20px] font-semibold">Un imprévu est survenu</h1>
          <p className="mt-2 text-[15px] text-muted">
            Tes cartes sont intactes : elles sont enregistrées sur cet appareil. L’équipe Rhetor a
            été prévenue. Recharge l’écran pour continuer.
          </p>
          <details className="mt-4 text-left text-[12px] text-muted">
            <summary className="cursor-pointer">Détail technique</summary>
            <pre className="mt-2 whitespace-pre-wrap">{this.state.error.message}</pre>
          </details>
          <button className="btn-primary mt-6" onClick={() => location.reload()}>
            Recharger
          </button>
        </div>
      </div>
    );
  }
}
