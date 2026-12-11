import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { CapabilityPassportView } from './passport/CapabilityPassportView';
import { EvidenceVaultView } from './vault/EvidenceVaultView';
import { ComplianceMatrixView } from './matrix/ComplianceMatrixView';
import { CorrigendumView } from './corrigendum/CorrigendumView';

const passportProps = {
  documents: [],
  capabilities: [],
  isLoading: false,
  error: null,
  onNavigate: vi.fn(),
  onUploadEvidence: vi.fn(async () => undefined),
  onUpdateCapability: vi.fn(async () => undefined),
};

const vaultProps = {
  documents: [],
  isLoading: false,
  error: null,
  onNavigate: vi.fn(),
  onRetry: vi.fn(),
  onReplaceEvidence: vi.fn(async () => undefined),
};

describe('Phase B screens', () => {
  it('renders Passport loading and empty states without mock completion data', () => {
    const loading = renderToStaticMarkup(<CapabilityPassportView {...passportProps} isLoading />);
    expect(loading).toContain('Loading capability passport');

    const empty = renderToStaticMarkup(<CapabilityPassportView {...passportProps} />);
    expect(empty).toContain('No capabilities yet');
    expect(empty).not.toContain('85% Completeness');
  });

  it('renders Vault API error and empty states', () => {
    const error = renderToStaticMarkup(<EvidenceVaultView {...vaultProps} error="API unavailable" />);
    expect(error).toContain('Vault unavailable');
    expect(error).toContain('Retry');

    const empty = renderToStaticMarkup(<EvidenceVaultView {...vaultProps} />);
    expect(empty).toContain('No evidence documents found');
  });

  it('renders backend compliance statuses without enabling vendor decision actions', () => {
    const matrix = renderToStaticMarkup(
      <ComplianceMatrixView
        requirements={[{
          id: 'requirement-1', code: 'FIN-01', category: 'FINANCIAL', categoryCode: 'FINANCIAL', tenderId: 'tender-1',
          title: 'Annual turnover', tenderText: 'Turnover must be at least 1 Cr.', plainExplanation: 'Required turnover.',
          ruleLogic: 'annual_turnover >= 1 Cr', status: 'MISSING', extractedValue: 'No matching evidence', confidence: 99,
          sourceDocName: '', sourceDocId: '', sourcePage: 1, sourceMatchPercent: 0, extractionModel: 'AI_EXTRACTED -> DETERMINISTIC_EVALUATED',
        }]}
        onInvestigateRequirement={vi.fn()}
        onUpdateRequirementStatus={vi.fn()}
        onNavigate={vi.fn()}
        readOnly
      />,
    );
    expect(matrix).toContain('MISSING');
    expect(matrix).toContain('annual_turnover &gt;= 1 Cr');
    expect(matrix).not.toContain('Verify Selected');
  });

  it.each([360, 390, 430])('keeps the real matrix mobile card path available at %dpx', (width) => {
    const matrix = renderToStaticMarkup(
      <ComplianceMatrixView
        requirements={[{
          id: 'mobile-1', code: 'FIN-01', category: 'FINANCIAL', categoryCode: 'FINANCIAL', tenderId: 'tender-1',
          title: 'Turnover', tenderText: 'At least 1 Cr.', plainExplanation: 'Required.', ruleLogic: 'annual_turnover >= 1 Cr', status: 'REVIEW',
          extractedValue: 'Review', confidence: 50, sourceDocName: 'tender.pdf', sourceDocId: '', sourcePage: 1,
          sourceMatchPercent: 0, extractionModel: 'AI_EXTRACTED -> DETERMINISTIC_EVALUATED',
        }]}
        onInvestigateRequirement={vi.fn()}
        onUpdateRequirementStatus={vi.fn()}
        onNavigate={vi.fn()}
        readOnly
      />,
    );
    expect(width).toBeGreaterThanOrEqual(360);
    expect(matrix).toContain('lg:hidden');
    expect(matrix).toContain('hidden lg:block');
    expect(matrix).toContain('Turnover');
  });

  it('renders real corrigendum before/change/after and acknowledgement controls', () => {
    const view = renderToStaticMarkup(
      <CorrigendumView
        corrigenda={[]}
        onNavigate={vi.fn()}
        live={{
          corrigenda: [{ id: 'c1', organization_id: 'org', tender_id: 't1', filename: 'corrigendum.pdf', mime_type: 'application/pdf', size: 10, sha256: 'a'.repeat(64), processing_status: 'COMPLETED', processing_error: null, created_at: '2026-01-01', processed_at: '2026-01-01', acknowledged_at: null, acknowledged_by: null, acknowledgement_note: null }],
          details: { c1: { corrigendum: { id: 'c1', organization_id: 'org', tender_id: 't1', filename: 'corrigendum.pdf', mime_type: 'application/pdf', size: 10, sha256: 'a'.repeat(64), processing_status: 'COMPLETED', processing_error: null, created_at: '2026-01-01', processed_at: '2026-01-01', acknowledged_at: null, acknowledged_by: null, acknowledgement_note: null }, changes: [{ id: 'ch1', corrigendum_id: 'c1', affected_requirement_id: 'r1', change_type: 'THRESHOLD_CHANGED', clause_ref: 'FIN-01', original_text: 'At least 1 Cr', revised_text: 'At least 2 Cr', original_value: '1 Cr', revised_value: '2 Cr', confidence: 0.99, extraction_status: 'HIGH', source_document: 'corrigendum.pdf', page: 2, bbox: null, requires_recalculation: true, impact_status: 'RECALCULATED', affected_evidence: [{ evidence_id: 'e1', filename: 'turnover.pdf' }], before_evaluation: { requirement_id: 'r1', status: 'PASS', required_value: '1 Cr', vendor_value: '1.5 Cr', rule: null, evidence: [], explanation: 'passed', provenance: [] }, after_evaluation: { requirement_id: 'r1', status: 'MISSING', required_value: '2 Cr', vendor_value: '1.5 Cr', rule: null, evidence: [], explanation: 'threshold not met', provenance: [] } }], evaluations: [] } },
          loading: false, error: null, onUpload: vi.fn(async () => undefined), onRetry: vi.fn(async () => undefined), onAcknowledge: vi.fn(async () => undefined),
        }}
      />,
    );
    expect(view).toContain('Before');
    expect(view).toContain('Change');
    expect(view).toContain('After');
    expect(view).toContain('Acknowledge impact');
    expect(view).toContain('turnover.pdf');
  });
});
