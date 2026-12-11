export type StatusType = 
  | 'PASS'
  | 'FAIL'
  | 'MISSING'
  | 'REVIEW'
  | 'EXPIRED'
  | 'CONFLICT'
  | 'NOT_APPLICABLE'
  | 'VALID'
   | 'EXPIRING_SOON'
   | 'PROCESSING'
   | 'INVALID';

export type ProvenanceType = 
  | 'AI_EXTRACTION'
  | 'RULE_ENGINE'
  | 'VENDOR_VERIFIED'
  | 'SYSTEM'
  | 'CORRIGENDUM';

export type NavView = 
  | 'dashboard'
  | 'tenders'
  | 'tender-workspace'
  | 'compliance-matrix'
  | 'evidence-investigation'
  | 'capability-passport'
  | 'evidence-vault'
  | 'corrigendum'
  | 'readiness'
  | 'activity';

export interface Tender {
  id: string;
  refNumber: string;
  title: string;
  organization: string;
  department: string;
  estimatedValue: string;
  estimatedValueNumber: number;
  deadlineDate: string;
  deadlineDisplay: string;
  daysRemaining: number;
  isUrgent?: boolean;
  status: 'ACTIVE' | 'DRAFT' | 'SUBMITTED' | 'CLOSED';
  lifecycle?: string;
  governmentTenderId?: string | null;
  version: string;
  corrigendumDetected?: boolean;
  corrigendumSummary?: string;
  readinessScore: number;
  verifiedCount: number;
  reviewCount: number;
  missingCount: number;
  totalRequirements: number;
  missingEvidence: string[];
  needsReview: string[];
  breakdown: {
    eligibility: number;
    financial: number;
    technical: number;
    declarations: number;
  };
  overallAssessment: string;
}

export interface Requirement {
  id: string;
  code: string;
  category: string;
  categoryCode: string;
  tenderId: string;
  title: string;
  tenderText: string;
  plainExplanation: string;
  ruleLogic: string;
  status: StatusType;
  extractedValue: string;
  normalizedValue?: string;
  confidence: number;
  sourceDocName: string;
  sourceDocId: string;
  sourcePage: number;
  sourceMatchPercent: number;
  extractionModel: string;
  vendorVerified?: boolean;
  vendorComment?: string;
  assignedTo?: {
    name: string;
    role: string;
    initials: string;
  };
  mismatchReason?: string;
  corrigendumAffected?: boolean;
  riskSeverity?: 'CRITICAL' | 'ATTENTION' | 'SATISFIED';
}

export interface CapabilityDocument {
  id: string;
  title: string;
  category: 'Identity' | 'Financial' | 'Experience' | 'Certifications' | 'Technical' | 'Authorization';
  docNumber: string;
  status: StatusType;
  expiryDisplay?: string;
  expiryDate?: string;
  issueDate?: string;
  fileName: string;
  fileSize: string;
  hash: string;
  usedInTendersCount: number;
  confidence: number;
  extractedFields: { label: string; value: string }[];
  verificationDate?: string;
  capabilityIds?: string[];
}

export interface CorrigendumItem {
  id: string;
  tenderId: string;
  section: string;
  clause: string;
  v1Previous: string;
  v2Current: string;
  diffType: 'MODIFIED' | 'ADDED' | 'REMOVED';
  statusBefore: StatusType;
  statusAfter: StatusType;
  impactNote: string;
  affectedRequirementId: string;
  teamAction?: {
    assignedName: string;
    assignedRole: string;
    initials: string;
    task: string;
    status: 'PENDING' | 'IN_PROGRESS' | 'RESOLVED';
  };
}

export interface ActivityEvent {
  id: string;
  timestamp: string;
  provenance: ProvenanceType;
  action: string;
  details: string;
  affectedObject: string;
  statusChange?: {
    from: string;
    to: string;
  };
  hash?: string;
  actor: string;
}
