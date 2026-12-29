import { Component, Suspense, type ReactNode } from "react";
import { RotateCcw, ServerOff } from "lucide-react";

/** Plain-language failure card with the raw error kept as small print. */
export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="mx-auto mt-16 max-w-md animate-rise px-6">
      <div className="frost rounded-2xl p-6 text-center">
        <span className="mx-auto grid size-11 place-items-center rounded-xl border border-rose-200 bg-rose-50 text-rose-600">
          <ServerOff className="size-5" />
        </span>
        <h2 className="mt-4 text-base font-semibold text-slate-900">Data belum bisa dimuat</h2>
        <p className="mt-1.5 text-sm leading-relaxed text-slate-500">
          Server backend belum berjalan atau tidak merespons. Jalankan backend lalu coba lagi.
        </p>
        <p className="mt-2.5 rounded-lg bg-[var(--inset-bg)] px-2.5 py-1.5 font-mono text-[11px] text-slate-500">
          {message}
        </p>
        {onRetry && (
          <button type="button" onClick={onRetry} className="btn-primary mt-5 h-9 text-xs">
            <RotateCcw className="size-3.5" /> Coba lagi
          </button>
        )}
      </div>
    </div>
  );
}

/** Keep the chat draft and other workspaces available if a handbook chunk fails. */
export class HandbookBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (this.state.failed) {
      return <p role="alert" className="p-5 text-sm">Buku panduan gagal dimuat. Simpan pekerjaan Anda sebelum memuat ulang halaman.</p>;
    }
    return (
      <Suspense fallback={<p role="status" className="p-5 text-sm text-slate-500">Memuat buku panduan…</p>}>
        {this.props.children}
      </Suspense>
    );
  }
}
