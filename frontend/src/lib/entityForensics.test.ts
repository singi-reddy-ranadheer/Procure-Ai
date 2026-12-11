import { describe, expect, it } from 'vitest';
import { mapEntityForensics } from './entityForensics';
import type { ApiEntityForensics } from './api';

function payload(status: ApiEntityForensics['status']): ApiEntityForensics {
  return {
    status,
    comparisons: [{
      kind: 'PAN_GSTIN_LINK', status, reason: 'Conflicting PAN and GSTIN values across documents',
      compared_values: ['ABCDE1234F', 'ZZZZZ9999Z'],
      evidence: [{ kind: 'PAN', raw_value: 'ABCDE1234F', normalized_value: 'ABCDE1234F', source_document: 'pan.pdf', page: 2, bbox: [10, 20, 50, 30], confidence: 0.98, extractor_version: 'gemini/test', document_id: 'doc-1', sha256: 'hash', page_width: 612, page_height: 792 }],
    }],
  };
}

describe('entity forensics API mapping', () => {
  it.each(['MATCH', 'REVIEW', 'CRITICAL_INCONSISTENCY'] as const)('preserves %s status', status => {
    const result = mapEntityForensics('tender-1', payload(status));
    expect(result.nodes[0].data.status).toBe(status);
    expect(result.nodes[1].data.status).toBe(status);
  });

  it('maps evidence provenance and source document identity', () => {
    const result = mapEntityForensics('tender-1', payload('REVIEW'));
    const evidence = result.nodes[1].data.evidence;
    expect(evidence?.sourceDocument).toBe('pan.pdf');
    expect(evidence?.pageNumber).toBe(2);
    expect(evidence?.sourceDocumentId).toBe('doc-1');
    expect(evidence?.sourceBoundingBox).toEqual([10, 20, 50, 30]);
    expect(evidence?.modelVersion).toBe('gemini/test');
  });

  it('maps no-identifier comparisons without inventing evidence', () => {
    const result = mapEntityForensics('tender-1', { status: 'REVIEW', comparisons: [{ kind: 'PAN', status: 'REVIEW', reason: 'Missing PAN evidence', compared_values: [], evidence: [] }] });
    expect(result.nodes[1].data.value).toBe('Not found');
    expect(result.nodes[1].data.evidence).toBeUndefined();
  });
});
