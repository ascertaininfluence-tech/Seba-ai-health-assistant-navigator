'use client';

import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export default class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Unexpected application error',
    };
  }

  componentDidCatch(error: Error): void {
    const msg = `${error?.name || ''} ${error?.message || ''}`;
    const isChunkError =
      msg.includes('ChunkLoadError') ||
      msg.includes('Loading chunk') ||
      msg.includes('Failed to fetch dynamically imported module');

    if (isChunkError && typeof window !== 'undefined') {
      try {
        const key = 'aha_chunk_reload_attempted';
        if (!window.sessionStorage.getItem(key)) {
          window.sessionStorage.setItem(key, '1');
          window.location.reload();
        }
      } catch {
        // Ignore sessionStorage restrictions
      }
    }
  }

  componentDidMount(): void {
    if (typeof window === 'undefined') return;
    const handleRejection = (event: PromiseRejectionEvent) => {
      const reason = event?.reason;
      const msg = `${reason?.name || ''} ${reason?.message || String(reason || '')}`;
      if (msg.includes('ChunkLoadError') || msg.includes('Loading chunk')) {
        try {
          const key = 'aha_chunk_reload_attempted';
          if (!window.sessionStorage.getItem(key)) {
            window.sessionStorage.setItem(key, '1');
            window.location.reload();
          }
        } catch {
          // Ignore storage errors
        }
      }
    };
    window.addEventListener('unhandledrejection', handleRejection);
    this.cleanupRejectionListener = () => {
      window.removeEventListener('unhandledrejection', handleRejection);
    };
  }

  private cleanupRejectionListener: (() => void) | null = null;

  componentWillUnmount(): void {
    if (this.cleanupRejectionListener) {
      this.cleanupRejectionListener();
      this.cleanupRejectionListener = null;
    }
  }

  render() {
    if (this.state.hasError) {
      let friendlyMsg = this.state.errorMessage;
      const isChunkError =
        friendlyMsg.includes('ChunkLoadError') || friendlyMsg.includes('Loading chunk');
      if (isChunkError) {
        friendlyMsg =
          'অ্যাপটি আপডেট বা সার্ভার রিস্টার্ট হওয়ার কারণে পুরোনো ফাইল লোড হয়নি। দয়া করে নিচের বাটনে ক্লিক করে পুনরায় লোড করুন। (A new version is ready — please reload.)';
      } else {
        try {
          const parsed = JSON.parse(this.state.errorMessage);
          if (parsed?.error) {
            friendlyMsg = `${parsed.operationType || 'Firestore'} (${parsed.path || 'unknown'}): ${parsed.error}`;
          }
        } catch {
          // Keep raw error message
        }
      }

      return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-white rounded-2xl border border-rose-200 shadow-lg p-6 space-y-4 text-center">
            <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h2 className="text-base font-bold text-slate-900">
              অ্যাপ্লিকেশন রিকভারি (Application Recovery)
            </h2>
            <p className="text-xs text-slate-600 leading-relaxed break-words">
              {friendlyMsg}
            </p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, errorMessage: '' });
                if (typeof window !== 'undefined') {
                  window.location.reload();
                }
              }}
              className="w-full py-2.5 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2"
            >
              <RefreshCw className="w-4 h-4" />
              <span>পুনরায় লোড করুন (Reload App)</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
