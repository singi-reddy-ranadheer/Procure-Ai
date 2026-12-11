import { describe, expect, it } from 'vitest';
import { bboxToPercent, mapApiEvidence, scaleBboxToRendered } from './evidence';
import type { ApiEvidence } from './api';

const payload: ApiEvidence = {
  document: { id: 'doc-1', filename: 'CA_Certificate.pdf', sha256: 'a'.repeat(64), pages: 1 },
  evidence: {
    field: 'annual_turnover', raw_value: 'Rs. 1,42,00,000/-',
    normalized_value: { amount: '14200000', currency: 'INR' }, page: 1,
    bbox: [110, 290, 430, 320], confidence: 0.99,
    extraction_status: 'HIGH', extractor_version: 'mock-extractor/1.0',
  },
  evaluation: {
    status: 'PASS', reason: 'annual_turnover >= 1 Cr evaluated to true', actual: '14200000',
    rule: { field: 'annual_turnover', operator: '>=', expected: '1 Cr' }, evidence: [],
  },
};

describe('evidence mapping', () => {
  it('converts PDF bbox coordinates to viewer percentages', () => {
    expect(bboxToPercent([0, 0, 306, 396])).toEqual({ x: 0, y: 0, width: 50, height: 50 });
  });

  it('preserves source and normalized evidence metadata', () => {
    const result = mapApiEvidence(payload);
    expect(result?.extractedValue).toBe('Rs. 1,42,00,000/-');
    expect(result?.hash).toHaveLength(64);
    expect(result?.pageNumber).toBe(1);
    expect(result?.snippet).toContain('14200000 INR');
  });

  it('returns no evidence for an empty extraction response', () => {
    expect(mapApiEvidence({ ...payload, evidence: null })).toBeUndefined();
  });

  it('scales PDF-point bbox coordinates to rendered page pixels', () => {
    expect(scaleBboxToRendered([100, 200, 300, 400], { width: 600, height: 800 }, { width: 900, height: 1200 })).toEqual({
      left: 150, top: 300, width: 300, height: 300,
    });
  });

  it('rejects invalid page dimensions instead of inventing a highlight', () => {
    expect(scaleBboxToRendered([0, 0, 10, 10], { width: 0, height: 800 }, { width: 900, height: 1200 })).toBeUndefined();
  });
});
