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
import { Icon } from "@/components/app/marks";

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
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-fg/30 p-3 backdrop-blur-sm sm:items-center" role="presentation">
      <div data-testid="source-modal" role="dialog" aria-modal="true" aria-label="Source page" className="rise-in flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-[28px] bg-surface shadow-2xl">
        <header className="flex items-center gap-1.5 border-b border-hairline px-5 py-3.5">
          <div className="min-w-0 flex-1">
            <p className="truncate text-[15px] font-black">{data?.title ?? request.title ?? "Course document"}</p>
            <p className="text-sm font-bold text-fg-3">
              Page {page}
              {data ? ` of ${data.pageCount}` : ""}
            </p>
          </div>
          <button type="button" className="grid size-10 place-items-center rounded-xl text-lg font-black text-fg-2 hover:bg-chip" onClick={() => setZoom((value) => Math.max(0.85, Number((value - 0.1).toFixed(2))))} aria-label="Zoom out">
            −
          </button>
          <button type="button" className="grid size-10 place-items-center rounded-xl text-lg font-black text-fg-2 hover:bg-chip" onClick={() => setZoom((value) => Math.min(1.6, Number((value + 0.1).toFixed(2))))} aria-label="Zoom in">
            +
          </button>
          <a className="rounded-xl px-3 py-2 text-sm font-black text-indigo hover:bg-indigo-soft" href={`/api/v1/documents/${request.documentId}/file`}>
            PDF
          </a>
          <button type="button" className="grid size-10 place-items-center rounded-xl text-fg-2 hover:bg-chip" onClick={onClose} aria-label="Close source">
            <Icon name="close" />
          </button>
        </header>
        <div className="min-h-0 flex-1 overflow-auto bg-canvas p-4 sm:p-6">
          <article className="mx-auto min-h-[50vh] max-w-2xl rounded-2xl bg-surface p-7 text-fg shadow-[0_4px_20px_rgba(30,31,51,0.06)] ring-1 ring-hairline" style={{ fontSize: `${zoom}rem` }}>
            {error ? <p>{error}</p> : <p className="whitespace-pre-wrap leading-relaxed">{data?.text ?? "Opening the page…"}</p>}
          </article>
        </div>
        <footer className="flex items-center justify-between border-t border-hairline px-5 py-3.5">
          <button type="button" className="press h-11 rounded-2xl bg-chip px-5 text-sm font-black disabled:opacity-40" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>
            Previous
          </button>
          <button type="button" className="press h-11 rounded-2xl bg-fg px-5 text-sm font-black text-white disabled:opacity-40" disabled={Boolean(data && page >= data.pageCount)} onClick={() => setPage((value) => value + 1)}>
            Next
          </button>
        </footer>
      </div>
    </div>
  );
}
