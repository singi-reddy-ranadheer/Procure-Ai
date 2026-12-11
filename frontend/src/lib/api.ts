export interface ApiTender {
  id: string;
  title: string;
  created_at: string;
  documents: string[];
  status?: 'UPLOADED' | 'PROCESSING' | 'EVALUATED' | 'CORRIGENDUM_UPDATED' | string;
  version?: string;
}

export interface SharedVendorTenderLink {
  vendor_tender_id: string;
  organization_id: string;
  title: string;
  reference: string;
  processing_status: string;
  lifecycle: string;
  version: string;
  requirement_count: number;
  evaluation_counts: Record<string, number>;
}

export interface SharedTenderProjection {
  government_tender: ApiTender;
  vendor_links: SharedVendorTenderLink[];
}

export interface ApiDocument {
  id: string;
  tender_id: string;
  filename: string;
  sha256: string;
  size: number;
  pages: number;
  state: string;
  created_at: string;
}

export interface ApiJob {
  id: string;
  document_id: string;
  status: 'QUEUED' | 'PROCESSING' | 'COMPLETED' | 'FAILED' | string;
  created_at: string;
  error: string | null;
}

export interface ApiEvidence {
  document: Pick<ApiDocument, 'id' | 'filename' | 'sha256' | 'pages'>;
  evidence: {
    field: string;
    raw_value: string;
    normalized_value: { amount: string; currency: string } | string | null;
    page: number;
    bbox: [number, number, number, number] | null;
    bbox_space?: string;
    page_width?: number;
    page_height?: number;
    confidence: number;
    extraction_status: string;
    extractor_version: string;
  } | null;
  evaluation: {
    status: 'PASS' | 'FAIL' | 'REVIEW' | string;
    reason: string;
    actual: string | number | null;
    rule: { field: string; operator: string; expected: string | number | null };
    evidence: Array<{ path: string; source?: string | null }>;
  };
}

export type EntityStatus = 'MATCH' | 'REVIEW' | 'CRITICAL_INCONSISTENCY';

export interface ApiEntityEvidence {
  kind: string;
  raw_value: string;
  normalized_value: string;
  source_document: string;
  page: number;
  bbox: [number, number, number, number] | null;
  confidence: number;
  extractor_version: string;
  document_id: string | null;
  sha256: string | null;
  page_width: number;
  page_height: number;
}

export interface ApiEntityComparison {
  kind: string;
  status: EntityStatus;
  reason: string;
  compared_values: string[];
  evidence: ApiEntityEvidence[];
}

export interface ApiEntityForensics {
  status: EntityStatus;
  comparisons: ApiEntityComparison[];
}

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

export const DEMO_IDENTITY = {
  officerId: 'demo-officer-7',
  officerName: 'Demo Procurement Officer',
  role: 'PROCUREMENT_OFFICER',
};

export class ApiError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
    this.name = 'ApiError';
  }
}

async function request<T>(path: string, init?: RequestInit, signal?: AbortSignal): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, { ...init, signal });
  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const body = await response.json() as { detail?: string };
      if (body.detail) message = body.detail;
    } catch {
      // Keep the status-based message for non-JSON error responses.
    }
    throw new ApiError(response.status, message);
  }
  return response.json() as Promise<T>;
}

export function createTender(title: string, signal?: AbortSignal) {
  return request<ApiTender>('/api/v1/tenders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title }),
  }, signal);
}

export function getTender(tenderId: string, signal?: AbortSignal) {
  return request<ApiTender>(`/api/v1/tenders/${encodeURIComponent(tenderId)}`, undefined, signal);
}

export function getSharedTenderProjection(tenderId: string, signal?: AbortSignal) {
  return request<SharedTenderProjection>(`/api/v1/tenders/${encodeURIComponent(tenderId)}/vendor-links`, undefined, signal);
}

export function uploadDocument(tenderId: string, file: File, signal?: AbortSignal) {
  const form = new FormData();
  form.append('file', file);
  return request<ApiDocument>(`/api/v1/tenders/${encodeURIComponent(tenderId)}/documents`, {
    method: 'POST',
    body: form,
  }, signal);
}

export function processTender(tenderId: string, signal?: AbortSignal) {
  return request<ApiJob>(`/api/v1/tenders/${encodeURIComponent(tenderId)}/process`, {
    method: 'POST',
  }, signal);
}

export function getJob(jobId: string, signal?: AbortSignal) {
  return request<ApiJob>(`/api/v1/jobs/${encodeURIComponent(jobId)}`, undefined, signal);
}

export function getEvidence(documentId: string, signal?: AbortSignal) {
  return request<ApiEvidence>(`/api/v1/documents/${encodeURIComponent(documentId)}/evidence`, undefined, signal);
}

export function documentContentUrl(documentId: string): string {
  return `${API_BASE}/api/v1/documents/${encodeURIComponent(documentId)}/content`;
}

export function getEntityForensics(tenderId: string, signal?: AbortSignal) {
  return request<ApiEntityForensics>(`/api/v1/tenders/${encodeURIComponent(tenderId)}/entity-forensics`, undefined, signal);
}

export function getCorrigendumAnalyses(tenderId: string, signal?: AbortSignal) {
  return request<Array<Record<string, unknown>>>(`/api/v1/tenders/${encodeURIComponent(tenderId)}/corrigendums`, undefined, signal);
}

export function approveCorrigendum(tenderId: string, analysisId: string, officer: string, note: string, role = 'PROCUREMENT_OFFICER', signal?: AbortSignal) {
  return request<Record<string, unknown>>(`/api/v1/tenders/${encodeURIComponent(tenderId)}/corrigendums/${encodeURIComponent(analysisId)}/approve`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ officer, note, role }),
  }, signal);
}

export function getAuditEvents(tenderId: string, signal?: AbortSignal) {
  return request<Array<Record<string, unknown>>>(`/api/v1/audit/events?tender_id=${encodeURIComponent(tenderId)}`, undefined, signal);
}

export function verifyAuditChain(tenderId: string, signal?: AbortSignal) {
  return request<{ valid: boolean; reason: string; event_count?: number }>(`/api/v1/audit/verify?tender_id=${encodeURIComponent(tenderId)}`, undefined, signal);
}

export interface OfficerDecisionRecord {
  id: string;
  tender_id: string;
  target_type: string;
  target_id: string;
  action: 'CONFIRM' | 'OVERRIDE';
  system_status: string;
  officer_status: string;
  officer_id: string;
  role: string;
  reason: string;
  created_at: string;
}

export function getDecisions(tenderId: string, targetType: string, targetId: string, signal?: AbortSignal) {
  return request<OfficerDecisionRecord[]>(`/api/v1/decisions/${encodeURIComponent(targetType)}/${encodeURIComponent(targetId)}?tender_id=${encodeURIComponent(tenderId)}`, undefined, signal);
}

export function createOfficerDecision(payload: Omit<OfficerDecisionRecord, 'id' | 'created_at' | 'tender_id'> & { tender_id: string }, signal?: AbortSignal) {
  return request<OfficerDecisionRecord>('/api/v1/decisions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) }, signal);
}

export function apiErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 413) return 'That PDF is larger than the configured upload limit.';
    if (error.status === 415) return 'Only PDF documents can be uploaded.';
    if (error.status === 404) return 'The tender or document could not be found.';
    return error.message;
  }
  return error instanceof Error ? error.message : 'The request could not be completed.';
}

export async function waitForJob(
  jobId: string,
  options: { signal?: AbortSignal; onUpdate?: (job: ApiJob) => void; maxAttempts?: number } = {},
): Promise<ApiJob> {
  const maxAttempts = options.maxAttempts ?? 30;
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const job = await getJob(jobId, options.signal);
    options.onUpdate?.(job);
    if (job.status === 'COMPLETED' || job.status === 'FAILED') return job;
    await new Promise<void>((resolve, reject) => {
      const timeout = window.setTimeout(resolve, Math.min(250 + attempt * 100, 1000));
      options.signal?.addEventListener('abort', () => {
        window.clearTimeout(timeout);
        reject(new DOMException('The request was aborted.', 'AbortError'));
      }, { once: true });
    });
  }
  throw new Error('Processing timed out. Retry the document when the backend is available.');
}
