import { useCallback, useEffect, useRef, useState } from 'react';
import { FileText, Fingerprint, ZoomIn, ZoomOut } from 'lucide-react';
import { Document as PdfDocument, Page, pdfjs } from 'react-pdf';
import 'react-pdf/dist/Page/AnnotationLayer.css';
import 'react-pdf/dist/Page/TextLayer.css';
import { ProvenanceTag } from '../../components/ui/ProvenanceTag';
import { Evidence } from '../../types';
import { documentContentUrl } from '../../lib/api';
import { scaleBboxToRendered } from '../../lib/evidence';

pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString();

interface DocumentViewerProps {
  evidence?: Evidence;
  previewState?: string;
  documentId?: string;
  pageCount?: number;
  pageNumber?: number;
  onPageChange?: (page: number) => void;
}

export function DocumentViewer({ evidence, previewState, documentId, pageCount, pageNumber, onPageChange }: DocumentViewerProps) {
  const isRealDocument = Boolean(documentId);
  const [currentPage, setCurrentPage] = useState(evidence?.pageNumber || 1);
  const [numPages, setNumPages] = useState(pageCount || 1);
  const [zoom, setZoom] = useState(1);
  const [renderedSize, setRenderedSize] = useState({ width: 0, height: 0 });
  const pageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (evidence?.pageNumber) setCurrentPage(evidence.pageNumber);
  }, [evidence?.pageNumber]);

  useEffect(() => {
    if (pageNumber) setCurrentPage(pageNumber);
  }, [pageNumber]);

  const selectPage = (page: number) => {
    const nextPage = Math.max(1, Math.min(numPages, page));
    setCurrentPage(nextPage);
    onPageChange?.(nextPage);
  };

  const measurePage = useCallback(() => {
    const canvas = pageRef.current?.querySelector('canvas');
    if (canvas) setRenderedSize({ width: canvas.getBoundingClientRect().width, height: canvas.getBoundingClientRect().height });
  }, []);

  useEffect(() => {
    if (!pageRef.current || !isRealDocument || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measurePage);
    observer.observe(pageRef.current);
    return () => observer.disconnect();
  }, [isRealDocument, measurePage]);

  const scaledBbox = isRealDocument && evidence?.sourceBoundingBox && evidence.pageDimensions
    ? scaleBboxToRendered(evidence.sourceBoundingBox, evidence.pageDimensions, renderedSize)
    : undefined;

  return <section className="flex-1 bg-[#525659] h-full flex flex-col overflow-hidden">
    <div className="bg-surface-container-lowest border-b border-border-subtle flex flex-col z-10 shadow-sm">
      <div className="p-3 flex justify-between items-center gap-3">
        <div className="flex items-center gap-3 min-w-0"><FileText className="w-5 h-5 text-on-surface-variant" aria-hidden="true" /><span className="font-data-tabular text-data-tabular text-on-surface font-semibold truncate">{evidence?.sourceDocument || 'Document Viewer'}</span></div>
        <div className="flex items-center gap-3 bg-surface-container px-3 py-1 rounded border border-border-subtle shrink-0">
          <button aria-label="Zoom out" onClick={() => setZoom(value => Math.max(0.7, value - 0.1))} className="text-on-surface-variant hover:text-on-surface"><ZoomOut className="w-[18px] h-[18px]" aria-hidden="true" /></button>
          <span className="font-metadata text-metadata text-on-surface w-10 text-center">{Math.round(zoom * 100)}%</span>
          <button aria-label="Zoom in" onClick={() => setZoom(value => Math.min(2, value + 0.1))} className="text-on-surface-variant hover:text-on-surface"><ZoomIn className="w-[18px] h-[18px]" aria-hidden="true" /></button>
          <div className="w-px h-4 bg-border-subtle mx-1" />
          <button aria-label="Previous page" disabled={currentPage <= 1} onClick={() => selectPage(currentPage - 1)} className="text-xs disabled:opacity-40">‹</button>
          <span className="font-metadata text-metadata text-on-surface whitespace-nowrap">Page {currentPage} / {numPages}</span>
          <button aria-label="Next page" disabled={currentPage >= numPages} onClick={() => selectPage(currentPage + 1)} className="text-xs disabled:opacity-40">›</button>
        </div>
      </div>
      {evidence && <div className="px-4 py-1.5 bg-surface-muted border-t border-border-subtle flex gap-6 text-xs text-on-surface-variant font-code-evidence overflow-x-auto">
        <span className="flex items-center gap-1.5 whitespace-nowrap" title="SHA-256 Hash"><Fingerprint className="w-3.5 h-3.5" />{evidence.hash || 'Hash unavailable'}</span>
        <span className="whitespace-nowrap"><span className="font-medium text-on-surface">Model:</span> {evidence.extractionModel || 'Unknown'} ({evidence.modelVersion || 'Unknown'})</span>
        <span className="whitespace-nowrap">Confidence: {Math.round(evidence.confidence * 100)}%</span>
      </div>}
    </div>

    <div className="flex-1 overflow-auto p-8 flex justify-center evidence-scrollbar">
      {isRealDocument ? <PdfDocument file={documentContentUrl(documentId!)} onLoadSuccess={({ numPages: loadedPages }) => setNumPages(loadedPages)} loading={<ViewerMessage>Loading uploaded PDF…</ViewerMessage>} error={<ViewerMessage>Unable to render the uploaded PDF.</ViewerMessage>}>
        <div ref={pageRef} className="relative flex-shrink-0 bg-white shadow-lg">
          <Page pageNumber={currentPage} width={612 * zoom} renderTextLayer renderAnnotationLayer={false} onLoadSuccess={measurePage} onRenderSuccess={measurePage} />
          {scaledBbox && currentPage === evidence?.pageNumber && <EvidenceOverlay bbox={scaledBbox} snippet={evidence.snippet} />}
          {evidence && !evidence.sourceBoundingBox && currentPage === evidence.pageNumber && <UnavailableBbox />}
        </div>
      </PdfDocument> : <SimulatedPage evidence={evidence} previewState={previewState} />}
    </div>
  </section>;
}

function SimulatedPage({ evidence, previewState }: { evidence?: Evidence; previewState?: string }) {
  return <div className="bg-white w-[850px] shadow-lg border border-border-subtle relative flex-shrink-0" style={{ minHeight: '1100px' }}>
    <div className="p-12 font-[Times_New_Roman,serif] text-[15px] leading-relaxed text-gray-800 space-y-6">
      <h3 className="text-xl font-bold border-b border-gray-300 pb-2 mb-4">Document source preview</h3>
      <p className="text-gray-400 italic">Mock investigation route. The uploaded document viewer is enabled for real backend evidence.</p>
      {previewState === 'processing' && <p className="text-gray-500">The document is being processed.</p>}
    </div>
    {evidence?.boundingBox && <div className="absolute group border-2 border-yellow-400 bg-yellow-200/40 rounded-sm pointer-events-none" style={{ left: `${evidence.boundingBox.x}%`, top: `${evidence.boundingBox.y}%`, width: `${evidence.boundingBox.width}%`, height: `${evidence.boundingBox.height}%` }}><div className="absolute -right-40 top-1/2 -translate-y-1/2 pointer-events-auto"><ProvenanceTag type="SOURCE_EVIDENCE" /></div></div>}
  </div>;
}

function EvidenceOverlay({ bbox, snippet }: { bbox: { left: number; top: number; width: number; height: number }; snippet: string }) {
  return <div className="absolute group border-2 border-yellow-400 bg-yellow-200/40 rounded-sm pointer-events-none" style={{ left: bbox.left, top: bbox.top, width: bbox.width, height: bbox.height }}><div className="absolute -right-40 top-1/2 -translate-y-1/2 pointer-events-auto"><ProvenanceTag type="SOURCE_EVIDENCE" /></div><p className="relative z-10 bg-yellow-100/90 inline-block px-1 m-1 text-sm text-black font-[Times_New_Roman,serif] opacity-0 group-hover:opacity-100 transition-opacity pointer-events-auto">{snippet}</p></div>;
}

function UnavailableBbox() { return <div className="absolute left-2 top-2 rounded bg-slate-900/80 px-2 py-1 text-xs text-white">Evidence coordinates unavailable</div>; }
function ViewerMessage({ children }: { children: string }) { return <div className="bg-white p-8 text-sm text-gray-600 shadow-lg">{children}</div>; }
