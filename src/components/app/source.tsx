/**
 * In-app source viewer.
 *
 * Responsibility: open an extracted PDF page in a modal, jumped to the cited
 * page, with zoom and previous/next. The text comes from
 * `GET /api/v1/documents/:id/pages/:page`. The original file stays downloadable.
 *
 * Pages call `useSource().open(...)`. The provider lives in the app shell.
 */
"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

import { api } from "@/components/app/api";

type Request = { documentId: string; page: number; title?: string };

type Page = { documentId: string; title: string; page: number; pageCount: number; text: string };

const SourceContext = createContext<(request: Request) => void>(() => {});

export function useSource() {
  return useContext(SourceContext);
}

export function SourceProvider({ children }: { children: ReactNode }) {
  const [request, setRequest] = useState<Request | null>(null);
  const open = useCallback((next: Request) => setRequest(next), []);
  return (
    <SourceContext.Provider value={open}>
      {children}
      {request ? <SourceModal request={request} onClose={() => setRequest(null)} /> : null}
    </SourceContext.Provider>
  );
}

function SourceModal({ request, onClose }: { request: Request; onClose: () => void }) {
  const [page, setPage] = useState(request.page);
  const [zoom, setZoom] = useState(1);
  const [data, setData] = useState<Page | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void api<Page>(`/api/v1/documents/${request.documentId}/pages/${page}`)
      .then((row) => {
        if (!cancelled) {
          setData(row);
          setError(null);
        }
      })
      .catch((reason: Error) => {
        if (!cancelled) setError(reason.message);
      });
    return () => {
      cancelled = true;
    };
  }, [request.documentId, page]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/70 p-3 sm:items-center" role="presentation">
      <div data-testid="source-modal" role="dialog" aria-modal="true" aria-label="Source page" className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl bg-[#1b1b1b] shadow-2xl">
        <header className="flex items-center gap-2 border-b border-white/10 px-4 py-3">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-extrabold">{data?.title ?? request.title ?? "Course document"}</p>
            <p className="text-xs text-white/50">
              Page {page}
              {data ? ` of ${data.pageCount}` : ""}
            </p>
          </div>
          <button type="button" className="rounded-full px-2 py-1 text-sm font-bold text-white/70 hover:bg-white/10" onClick={() => setZoom((value) => Math.max(0.85, Number((value - 0.1).toFixed(2))))} aria-label="Zoom out">
            −
          </button>
          <button type="button" className="rounded-full px-2 py-1 text-sm font-bold text-white/70 hover:bg-white/10" onClick={() => setZoom((value) => Math.min(1.6, Number((value + 0.1).toFixed(2))))} aria-label="Zoom in">
            +
          </button>
          <a className="rounded-full px-3 py-1 text-xs font-bold text-[#f0a020] hover:bg-white/10" href={`/api/v1/documents/${request.documentId}/file`}>
            PDF
          </a>
          <button type="button" className="rounded-full px-3 py-1 text-sm font-bold hover:bg-white/10" onClick={onClose} aria-label="Close source">
            ✕
          </button>
        </header>
        <div className="min-h-0 flex-1 overflow-auto bg-[#111] p-4">
          <article className="mx-auto min-h-[50vh] max-w-2xl rounded-sm bg-[#f7f4ea] p-6 text-[#1c1c1c] shadow-lg" style={{ fontSize: `${zoom}rem` }}>
            {error ? <p>{error}</p> : <p className="whitespace-pre-wrap leading-relaxed">{data?.text ?? "Opening the page…"}</p>}
          </article>
        </div>
        <footer className="flex items-center justify-between border-t border-white/10 px-4 py-3">
          <button type="button" className="rounded-full bg-white/10 px-4 py-2 text-sm font-bold disabled:opacity-40" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>
            Previous
          </button>
          <button type="button" className="rounded-full bg-white px-4 py-2 text-sm font-extrabold text-black disabled:opacity-40" disabled={Boolean(data && page >= data.pageCount)} onClick={() => setPage((value) => value + 1)}>
            Next
          </button>
        </footer>
      </div>
    </div>
  );
}
