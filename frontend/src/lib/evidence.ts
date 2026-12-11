import type { Evidence } from '../types';
import type { ApiEvidence } from './api';

export interface PageDimensions {
  width: number;
  height: number;
}

export interface RenderedBbox {
  left: number;
  top: number;
  width: number;
  height: number;
}

// The mock extractor reports PDF-space coordinates. These defaults match a US-letter
// page and keep the conversion in one place until page dimensions are returned by API.
const DEFAULT_PAGE_WIDTH = 612;
const DEFAULT_PAGE_HEIGHT = 792;

export function bboxToPercent(bbox: [number, number, number, number], pageWidth = DEFAULT_PAGE_WIDTH, pageHeight = DEFAULT_PAGE_HEIGHT) {
  const [left, top, right, bottom] = bbox;
  return {
    x: Math.max(0, Math.min(100, (left / pageWidth) * 100)),
    y: Math.max(0, Math.min(100, (top / pageHeight) * 100)),
    width: Math.max(0, Math.min(100, ((right - left) / pageWidth) * 100)),
    height: Math.max(0, Math.min(100, ((bottom - top) / pageHeight) * 100)),
  };
}

export function scaleBboxToRendered(
  bbox: [number, number, number, number],
  source: PageDimensions,
  rendered: PageDimensions,
): RenderedBbox | undefined {
  if (source.width <= 0 || source.height <= 0 || rendered.width <= 0 || rendered.height <= 0) return undefined;
  const [left, top, right, bottom] = bbox;
  return {
    left: (left / source.width) * rendered.width,
    top: (top / source.height) * rendered.height,
    width: ((right - left) / source.width) * rendered.width,
    height: ((bottom - top) / source.height) * rendered.height,
  };
}

export function mapApiEvidence(payload: ApiEvidence): Evidence | undefined {
  if (!payload.evidence) return undefined;
  const item = payload.evidence;
  const normalized = typeof item.normalized_value === 'object' && item.normalized_value !== null
    ? `${item.normalized_value.amount} ${item.normalized_value.currency}`
    : item.normalized_value || 'Unavailable';
  return {
    extractedValue: item.raw_value,
    confidence: item.confidence,
    sourceDocument: payload.document.filename,
    pageNumber: item.page,
    hash: payload.document.sha256,
    extractionModel: 'Deterministic extractor',
    modelVersion: item.extractor_version,
    ...(item.bbox ? { boundingBox: bboxToPercent(item.bbox, item.page_width, item.page_height), sourceBoundingBox: item.bbox } : {}),
    bboxSpace: item.bbox_space || 'pdf_points_top_left',
    pageDimensions: { width: item.page_width || DEFAULT_PAGE_WIDTH, height: item.page_height || DEFAULT_PAGE_HEIGHT },
    snippet: `${item.raw_value} (normalized: ${normalized})`,
  };
}

export function mapEvaluationReason(payload: ApiEvidence): string {
  const normalized = payload.evidence?.normalized_value;
  const normalizedText = typeof normalized === 'object' && normalized !== null
    ? `${normalized.amount} ${normalized.currency}`
    : normalized || 'unavailable';
  return `${payload.evaluation.reason} Normalized value: ${normalizedText}.`;
}
