export type ComplianceStatus =
  | 'PASS'
  | 'MISSING'
  | 'REVIEW'
  | 'EXPIRED'
  | 'CONFLICT'
  | 'NOT_APPLICABLE';

export type DocumentLifecycle = 'VALID' | 'EXPIRING_SOON' | 'EXPIRED' | 'INVALID' | 'PROCESSING';

export type Provenance =
  | 'AI_EXTRACTED'
  | 'DETERMINISTIC_EVALUATED'
  | 'VENDOR_VERIFIED'
  | 'OFFICER_VERIFIED';

export interface VendorOrganization {
  id: string;
  legal_name: string;
  trade_name: string;
  pan: string;
  gstin: string;
  udyam: string;
  enterprise_type: string;
  location: string;
  updated_at: string;
}

export interface VendorPrincipal {
  subject: string;
  role: 'OWNER' | 'ADMIN' | 'BID_MANAGER' | 'COMPLIANCE_REVIEWER' | 'CONTRIBUTOR' | 'VIEWER' | string;
  organization: VendorOrganization;
}

export type CapabilityCategory = 'IDENTITY' | 'FINANCIAL' | 'EXPERIENCE' | 'CERTIFICATIONS' | 'TECHNICAL' | 'AUTHORIZATION';

export interface VendorCapability {
  id: string;
  organization_id: string;
  category: CapabilityCategory;
  name: string;
  attributes: Record<string, unknown>;
  created_at: string;
  updated_at: string;
  evidence: VendorEvidence[];
}

export interface VendorExtraction {
  id?: string;
  field: string;
  raw_value: string;
  normalized_value: unknown;
  page: number;
  bbox: [number, number, number, number] | null;
  bbox_space: string | null;
  page_width: number | null;
  page_height: number | null;
  confidence: number;
  extraction_status: string;
  extractor_version: string;
  source_document: string;
  provenance: 'AI_EXTRACTED';
}

export interface VendorEvidenceVersion {
  id: string;
  evidence_id: string;
  version_number: number;
  filename: string;
  mime_type: string;
  size: number;
  sha256: string;
  issue_date: string | null;
  expiry_date: string | null;
  created_at: string;
  is_current: boolean;
  extractions: VendorExtraction[];
}

export interface VendorEvidence {
  id: string;
  organization_id: string;
  document_type: string;
  filename: string;
  mime_type: string;
  size: number;
  sha256: string;
  issue_date: string | null;
  expiry_date: string | null;
  lifecycle_status: DocumentLifecycle;
  processing_status: 'PROCESSING' | 'COMPLETED' | 'FAILED' | string;
  processing_error: string | null;
  uploaded_at: string;
  current_version_id: string;
  capability_ids: string[];
  current_version: VendorEvidenceVersion;
  versions: VendorEvidenceVersion[];
}

export interface VendorTender {
  id: string;
  organization_id: string;
  government_tender_id: string | null;
  reference: string;
  title: string;
  authority: string;
  filename: string;
  mime_type: string;
  size: number;
  sha256: string;
  processing_status: 'PROCESSING' | 'COMPLETED' | 'FAILED' | string;
  lifecycle: 'UPLOADED' | 'PROCESSING' | 'READY' | 'EVALUATED' | 'CORRIGENDUM_UPDATED' | 'FAILED' | string;
  version: string;
  processing_error: string | null;
  created_at: string;
  processed_at: string | null;
}

export interface VendorTenderRequirement {
  id: string;
  tender_id: string;
  requirement_key: string;
  category: string;
  clause_ref: string;
  text: string;
  normalized_value: unknown;
  mandatory: boolean;
  expected_evidence_type: string;
  rule: { field: string; operator: string; expected: unknown } | null;
  confidence: number;
  extraction_status: string;
  source_document: string;
  page: number;
  bbox: [number, number, number, number] | null;
}

export interface VendorEvaluation {
  id?: string;
  requirement_id: string;
  status: ComplianceStatus;
  required_value: unknown;
  vendor_value: unknown;
  rule: { field: string; operator: string; expected: unknown } | null;
  evidence: { evidence_id: string; filename: string; sha256: string; version_id: string }[];
  explanation: string;
  provenance: string[];
}

export interface VendorComplianceMatrix {
  tender: VendorTender;
  requirements: VendorTenderRequirement[];
  evaluations: VendorEvaluation[];
}

export interface VendorCorrigendum {
  id: string;
  organization_id: string;
  tender_id: string;
  filename: string;
  mime_type: string;
  size: number;
  sha256: string;
  processing_status: 'PROCESSING' | 'COMPLETED' | 'FAILED' | string;
  processing_error: string | null;
  created_at: string;
  processed_at: string | null;
  acknowledged_at: string | null;
  acknowledged_by: string | null;
  acknowledgement_note: string | null;
}

export interface VendorCorrigendumChange {
  id: string;
  corrigendum_id: string;
  affected_requirement_id: string | null;
  change_type: string;
  clause_ref: string;
  original_text: string | null;
  revised_text: string | null;
  original_value: unknown;
  revised_value: unknown;
  confidence: number;
  extraction_status: string;
  source_document: string;
  page: number;
  bbox: [number, number, number, number] | null;
  requires_recalculation: boolean;
  impact_status: string;
  affected_evidence: { evidence_id?: string; filename?: string; sha256?: string }[];
  before_evaluation: VendorEvaluation | null;
  after_evaluation: VendorEvaluation | null;
}

export interface VendorCorrigendumDetail {
  corrigendum: VendorCorrigendum;
  changes: VendorCorrigendumChange[];
  evaluations: { requirement_id: string; before_evaluation: VendorEvaluation; after_evaluation: VendorEvaluation }[];
}

export interface VendorIntelligence {
  tender_dates: { bid_deadline: string | null; bid_validity_end: string | null };
  benefits: { id: string; type: string; requirement_id: string; clause: string; meaning: string; applicability: 'POTENTIALLY_APPLICABLE' | 'REVIEW_REQUIRED' | string; evidence_required: string; evidence_status: 'AVAILABLE' | 'MISSING' | string; evidence_ids: string[]; confidence: number; provenance: string[]; disclaimer: string }[];
  risks: { severity: 'CRITICAL' | 'ATTENTION' | 'SATISFIED'; requirement_id: string | null; clause: string | null; title: string; why: string; vendor_evidence: string; status: string; action: string }[];
  expiry: { evidence_id: string; filename: string; expiry_date: string; state: string; explanation: string; provenance: string[] }[];
  readiness: { status: 'READY' | 'ACTION_REQUIRED' | 'REVIEW_REQUIRED' | string; satisfied: number; missing: number; review: number; expired: number; conflict: number; actions: { rank: number; requirement_id: string | null; title: string; action: string; status: string; severity: string }[]; action_count: number };
}

export type VendorOrganizationPatch = Partial<Pick<
  VendorOrganization,
  'legal_name' | 'trade_name' | 'pan' | 'gstin' | 'udyam' | 'enterprise_type' | 'location'
>>;

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

export class VendorApiError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
    this.name = 'VendorApiError';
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
      // Keep the status-based message when the API does not return JSON.
    }
    throw new VendorApiError(response.status, message);
  }
  return response.json() as Promise<T>;
}

export function getVendorMe(signal?: AbortSignal) {
  return request<VendorPrincipal>('/api/v1/vendor/me', undefined, signal);
}

export function getVendorOrganization(signal?: AbortSignal) {
  return request<VendorOrganization>('/api/v1/vendor/organization', undefined, signal);
}

export function updateVendorOrganization(payload: VendorOrganizationPatch, signal?: AbortSignal) {
  return request<VendorOrganization>('/api/v1/vendor/organization', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  }, signal);
}

export function getVendorCapabilities(signal?: AbortSignal) {
  return request<VendorCapability[]>('/api/v1/vendor/capabilities', undefined, signal);
}

export function uploadVendorTender(payload: { file: File; reference: string; title: string; authority: string; governmentTenderId?: string }, signal?: AbortSignal) {
  const form = new FormData();
  form.append('file', payload.file);
  form.append('reference', payload.reference);
  form.append('title', payload.title);
  form.append('authority', payload.authority);
  if (payload.governmentTenderId) form.append('government_tender_id', payload.governmentTenderId);
  return request<VendorTender>('/api/v1/vendor/tenders', { method: 'POST', body: form }, signal);
}

export function getVendorTenders(signal?: AbortSignal) {
  return request<VendorTender[]>('/api/v1/vendor/tenders', undefined, signal);
}

export function getVendorTender(id: string, signal?: AbortSignal) {
  return request<VendorTender>(`/api/v1/vendor/tenders/${encodeURIComponent(id)}`, undefined, signal);
}

export function getVendorComplianceMatrix(id: string, signal?: AbortSignal) {
  return request<VendorComplianceMatrix>(`/api/v1/vendor/tenders/${encodeURIComponent(id)}/compliance-matrix`, undefined, signal);
}

export function getVendorTenderIntelligence(id: string, signal?: AbortSignal) {
  return request<VendorIntelligence>(`/api/v1/vendor/tenders/${encodeURIComponent(id)}/intelligence`, undefined, signal);
}

export function retryVendorTender(id: string, signal?: AbortSignal) {
  return request<VendorTender>(`/api/v1/vendor/tenders/${encodeURIComponent(id)}/retry`, { method: 'POST' }, signal);
}

export function getVendorCorrigendums(tenderId: string, signal?: AbortSignal) {
  return request<VendorCorrigendum[]>(`/api/v1/vendor/tenders/${encodeURIComponent(tenderId)}/corrigendums`, undefined, signal);
}

export function getVendorCorrigendum(tenderId: string, id: string, signal?: AbortSignal) {
  return request<VendorCorrigendumDetail>(`/api/v1/vendor/tenders/${encodeURIComponent(tenderId)}/corrigendums/${encodeURIComponent(id)}`, undefined, signal);
}

export function uploadVendorCorrigendum(tenderId: string, file: File, signal?: AbortSignal) {
  const form = new FormData();
  form.append('file', file);
  return request<VendorCorrigendum>(`/api/v1/vendor/tenders/${encodeURIComponent(tenderId)}/corrigendums`, { method: 'POST', body: form }, signal);
}

export function retryVendorCorrigendum(tenderId: string, id: string, signal?: AbortSignal) {
  return request<VendorCorrigendum>(`/api/v1/vendor/tenders/${encodeURIComponent(tenderId)}/corrigendums/${encodeURIComponent(id)}/retry`, { method: 'POST' }, signal);
}

export function acknowledgeVendorCorrigendum(tenderId: string, id: string, note: string, signal?: AbortSignal) {
  return request<VendorCorrigendum>(`/api/v1/vendor/tenders/${encodeURIComponent(tenderId)}/corrigendums/${encodeURIComponent(id)}/acknowledge`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ note }) }, signal);
}

export async function waitForVendorCorrigendum(tenderId: string, id: string, options: { signal?: AbortSignal; maxAttempts?: number } = {}) {
  const maxAttempts = options.maxAttempts ?? 30;
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const detail = await getVendorCorrigendum(tenderId, id, options.signal);
    if (detail.corrigendum.processing_status === 'COMPLETED' || detail.corrigendum.processing_status === 'FAILED') return detail;
    await new Promise<void>((resolve, reject) => {
      const timeout = window.setTimeout(resolve, Math.min(250 + attempt * 100, 1000));
      options.signal?.addEventListener('abort', () => { window.clearTimeout(timeout); reject(new DOMException('The request was aborted.', 'AbortError')); }, { once: true });
    });
  }
  throw new Error('Corrigendum processing timed out. Retry the stored corrigendum.');
}

export function getVendorRequirementInvestigation(tenderId: string, requirementId: string, signal?: AbortSignal) {
  return request<{ requirement: VendorTenderRequirement; evaluation: VendorEvaluation; evidence: VendorEvidence[] }>(`/api/v1/vendor/tenders/${encodeURIComponent(tenderId)}/requirements/${encodeURIComponent(requirementId)}/investigation`, undefined, signal);
}

export async function waitForVendorTender(id: string, options: { signal?: AbortSignal; maxAttempts?: number } = {}) {
  const maxAttempts = options.maxAttempts ?? 30;
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const tender = await getVendorTender(id, options.signal);
    if (tender.processing_status === 'COMPLETED' || tender.processing_status === 'FAILED') return tender;
    await new Promise<void>((resolve, reject) => {
      const timeout = window.setTimeout(resolve, Math.min(250 + attempt * 100, 1000));
      options.signal?.addEventListener('abort', () => { window.clearTimeout(timeout); reject(new DOMException('The request was aborted.', 'AbortError')); }, { once: true });
    });
  }
  throw new Error('Tender processing timed out. Retry the upload from the tender workspace.');
}

export function createVendorCapability(payload: { category: CapabilityCategory; name: string; attributes?: Record<string, unknown> }, signal?: AbortSignal) {
  return request<VendorCapability>('/api/v1/vendor/capabilities', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
  }, signal);
}

export function updateVendorCapability(id: string, payload: Partial<Pick<VendorCapability, 'category' | 'name' | 'attributes'>>, signal?: AbortSignal) {
  return request<VendorCapability>(`/api/v1/vendor/capabilities/${encodeURIComponent(id)}`, {
    method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
  }, signal);
}

export function getVendorEvidence(signal?: AbortSignal) {
  return request<VendorEvidence[]>('/api/v1/vendor/evidence', undefined, signal);
}

export function uploadVendorEvidence(payload: {
  file: File;
  documentType: string;
  issueDate?: string;
  expiryDate?: string;
  capabilityId?: string;
}, signal?: AbortSignal) {
  const form = new FormData();
  form.append('file', payload.file);
  form.append('document_type', payload.documentType);
  if (payload.issueDate) form.append('issue_date', payload.issueDate);
  if (payload.expiryDate) form.append('expiry_date', payload.expiryDate);
  if (payload.capabilityId) form.append('capability_id', payload.capabilityId);
  return request<VendorEvidence>('/api/v1/vendor/evidence', { method: 'POST', body: form }, signal);
}

export function replaceVendorEvidence(id: string, payload: { file: File; issueDate?: string; expiryDate?: string }, signal?: AbortSignal) {
  const form = new FormData();
  form.append('file', payload.file);
  if (payload.issueDate) form.append('issue_date', payload.issueDate);
  if (payload.expiryDate) form.append('expiry_date', payload.expiryDate);
  return request<VendorEvidence>(`/api/v1/vendor/evidence/${encodeURIComponent(id)}/replace`, { method: 'POST', body: form }, signal);
}

export function linkVendorEvidence(id: string, capabilityId: string, signal?: AbortSignal) {
  return request<VendorEvidence>(`/api/v1/vendor/evidence/${encodeURIComponent(id)}/capabilities?capability_id=${encodeURIComponent(capabilityId)}`, { method: 'POST' }, signal);
}

export function vendorEvidenceContentUrl(id: string): string {
  return `${API_BASE}/api/v1/vendor/evidence/${encodeURIComponent(id)}/content`;
}

export async function waitForVendorEvidence(id: string, options: { signal?: AbortSignal; maxAttempts?: number } = {}) {
  const maxAttempts = options.maxAttempts ?? 30;
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const evidence = await request<VendorEvidence>(`/api/v1/vendor/evidence/${encodeURIComponent(id)}`, undefined, options.signal);
    if (evidence.processing_status === 'COMPLETED' || evidence.processing_status === 'FAILED') return evidence;
    await new Promise<void>((resolve, reject) => {
      const timeout = window.setTimeout(resolve, Math.min(250 + attempt * 100, 1000));
      options.signal?.addEventListener('abort', () => {
        window.clearTimeout(timeout);
        reject(new DOMException('The request was aborted.', 'AbortError'));
      }, { once: true });
    });
  }
  throw new Error('Evidence processing timed out. The document remains available in the vault for retry.');
}

export function vendorApiErrorMessage(error: unknown): string {
  if (error instanceof VendorApiError) {
    if (error.status === 401) return 'Vendor authentication is not configured for this environment.';
    if (error.status === 403) return 'Your vendor role cannot perform this action.';
    return error.message;
  }
  return error instanceof Error ? error.message : 'The vendor request could not be completed.';
}
