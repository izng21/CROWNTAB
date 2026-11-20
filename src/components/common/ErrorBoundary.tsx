import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
  parsedDetail: {
    error?: string;
    operationType?: string;
    path?: string | null;
  } | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    errorMessage: '',
    parsedDetail: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    let parsedDetail: State['parsedDetail'] = null;
    try {
      const parsed = JSON.parse(error.message);
      if (parsed && typeof parsed === 'object' && 'operationType' in parsed) {
        parsedDetail = parsed;
      }
    } catch {
      // Plain error message
    }

    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected error occurred.',
      parsedDetail,
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Application ErrorBoundary caught an error:', error, errorInfo);
  }

  private handleReset = () => {
    this.setState({ hasError: false, errorMessage: '', parsedDetail: null });
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-slate-900 border border-rose-500/30 rounded-2xl p-6 shadow-2xl space-y-5">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-400 shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h1 className="font-serif text-xl font-bold text-slate-100">
                  Tabulation Sync Error
                </h1>
                <p className="text-sm text-slate-400 mt-1">
                  {this.state.parsedDetail
                    ? 'A Cloud Firestore operation failed security or connectivity validation.'
                    : 'An unexpected application error occurred while rendering CrownTab.'}
                </p>
              </div>
            </div>

            <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 text-xs font-mono text-slate-300 space-y-1.5 overflow-x-auto">
              {this.state.parsedDetail ? (
                <>
                  <div>
                    <span className="text-slate-500">Operation:</span>{' '}
                    <span className="text-amber-300">{this.state.parsedDetail.operationType}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">Path:</span>{' '}
                    <span className="text-slate-200">{this.state.parsedDetail.path || 'N/A'}</span>
                  </div>
                  <div className="pt-1 text-rose-300 break-words">
                    {this.state.parsedDetail.error}
                  </div>
                </>
              ) : (
                <div className="text-rose-300 break-words">{this.state.errorMessage}</div>
              )}
            </div>

            <button
              type="button"
              onClick={this.handleReset}
              className="w-full py-2.5 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              Reload CrownTab
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
