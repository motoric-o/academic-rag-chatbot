import { RotateCcw, ServerOff } from "lucide-react";

/** Plain-language failure card with the raw error kept as small print. */
export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="mx-auto mt-16 max-w-md animate-rise text-center">
      <span className="frost mx-auto grid size-14 place-items-center rounded-2xl text-rose-500">
        <ServerOff className="size-6" />
      </span>
      <h2 className="mt-4 text-lg font-semibold text-slate-900">Data belum bisa dimuat</h2>
      <p className="mt-1.5 text-sm leading-relaxed text-slate-500">
        Server backend sepertinya belum berjalan atau sedang bermasalah. Jalankan backend lalu coba lagi.
      </p>
      <p className="mt-2 font-mono text-[11px] text-slate-400">{message}</p>
      {onRetry && (
        <button type="button" onClick={onRetry} className="btn-primary mt-5">
          <RotateCcw className="size-4" /> Coba lagi
        </button>
      )}
    </div>
  );
}
