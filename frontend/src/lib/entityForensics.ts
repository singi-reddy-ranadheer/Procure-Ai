import type { Edge } from '@xyflow/react';
import type { Evidence } from '../types';
import type { ApiEntityComparison, ApiEntityEvidence, ApiEntityForensics } from './api';
import type { BidderForensics, ForensicNode, ForensicNodeData } from '../data/mockForensics';
import { bboxToPercent } from './evidence';

function evidenceFromApi(item: ApiEntityEvidence): Evidence {
  return {
    extractedValue: item.raw_value,
    confidence: item.confidence,
    sourceDocument: item.source_document,
    pageNumber: item.page,
    hash: item.sha256 || undefined,
    extractionModel: 'AI extracted evidence',
    modelVersion: item.extractor_version,
    ...(item.bbox ? {
      sourceBoundingBox: item.bbox,
      boundingBox: bboxToPercent(item.bbox, item.page_width, item.page_height),
      pageDimensions: { width: item.page_width, height: item.page_height },
    } : {}),
    sourceDocumentId: item.document_id || undefined,
    snippet: `${item.raw_value} → ${item.normalized_value}`,
  };
}

function nodeForComparison(comparison: ApiEntityComparison, index: number): ForensicNode {
  const firstEvidence = comparison.evidence[0];
  const data: ForensicNodeData = {
    label: comparison.kind.replace('_', ' '),
    type: comparison.kind,
    value: comparison.compared_values.join(' / ') || 'Not found',
    status: comparison.status,
    reasoning: comparison.reason,
    evidence: firstEvidence ? evidenceFromApi(firstEvidence) : undefined,
    comparison: {
      comparedField: comparison.kind,
      values: comparison.evidence.map(item => ({ value: item.raw_value, sourceDocument: item.source_document, page: item.page })),
      explanation: comparison.reason,
    },
  };
  return { id: `entity-comparison-${index}`, type: 'forensicNode', position: { x: index % 2 ? 500 : 100, y: 180 + Math.floor(index / 2) * 170 }, data };
}

export function mapEntityForensics(tenderId: string, payload: ApiEntityForensics): BidderForensics {
  const nodes = payload.comparisons.map(nodeForComparison);
  const root: ForensicNode = {
    id: 'entity-resolution-root', type: 'forensicNode', position: { x: 300, y: 20 },
    data: {
      label: 'Entity Resolution', type: 'ENTITY', value: `Tender ${tenderId}`, status: payload.status,
      reasoning: 'Status is produced by deterministic identifier comparison. AI-extracted values are evidence only.',
    },
  };
  const edges: Edge[] = nodes.map(node => ({ id: `entity-edge-${node.id}`, source: root.id, target: node.id, animated: node.data.status === 'REVIEW', style: { stroke: node.data.status === 'CRITICAL_INCONSISTENCY' ? '#ef4444' : node.data.status === 'REVIEW' ? '#f59e0b' : '#475569' } }));
  return { bidderId: tenderId, name: `Tender ${tenderId}`, nodes: [root, ...nodes], edges };
}
