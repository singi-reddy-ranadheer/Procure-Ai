export type Status = 'PASS' | 'FAIL' | 'REVIEW' | 'PENDING' | 'ERROR' | 'MATCH' | 'CRITICAL_INCONSISTENCY';

export interface Bidder {
  id: string;
  name: string;
  overallStatus: Status;
}

export interface Rule {
  id: string;
  description: string;
  logic: string;
}

export interface Requirement {
  id: string;
  title: string;
  description: string;
  category: string;
  rule: Rule;
}

export interface Evidence {
  extractedValue: string;
  confidence: number;
  sourceDocument: string;
  pageNumber: number;
  hash?: string;
  extractionModel?: string;
  modelVersion?: string;
  boundingBox?: {
    x: number; // percentage (0-100)
    y: number; // percentage (0-100)
    width: number; // percentage (0-100)
    height: number; // percentage (0-100)
  };
  sourceBoundingBox?: [number, number, number, number];
  bboxSpace?: string;
  pageDimensions?: { width: number; height: number };
  sourceDocumentId?: string;
  snippet: string;
}

export interface Finding {
  id: string;
  requirementId: string;
  bidderId: string;
  status: Status;
  evidence?: Evidence;
  deterministicReasoning?: string;
  officerOverride?: {
    isOverridden: boolean;
    decision: Status;
    reason: string;
    timestamp: string;
    actor: string;
  };
}

export interface Tender {
  id: string;
  reference: string;
  title: string;
  description: string;
  requirements: Requirement[];
  bidders: Bidder[];
  findings: Finding[];
}
