import { Tender } from "../types";

export const mockTender: Tender = {
  id: "TND-2024-SCIU-992",
  reference: "TND-2024-SCIU-992",
  title: "Nationwide Smart City Infrastructure Upgrade",
  description: "Procurement of smart city infrastructure components including servers, sensors, and support services.",
  bidders: [
    { id: "b1", name: "InfraStruct Ltd", overallStatus: "PASS" },
    { id: "b2", name: "Global Build Corp", overallStatus: "PASS" },
    { id: "b3", name: "NexGen Tech", overallStatus: "REVIEW" },
    { id: "b4", name: "Urban Dev Partners", overallStatus: "FAIL" },
    { id: "b5", name: "Prime Solutions", overallStatus: "PASS" }
  ],
  requirements: [
    {
      id: "req-fin-01",
      title: "Minimum Annual Turnover (3 yrs)",
      description: "Bidder must have a minimum annual turnover of $10M over the last 3 financial years.",
      category: "Financial",
      rule: {
        id: "rule-fin-01",
        description: "Annual turnover for Y1, Y2, Y3 must each be >= $10,000,000",
        logic: "turnover_y1 >= 10000000 AND turnover_y2 >= 10000000 AND turnover_y3 >= 10000000"
      }
    },
    {
      id: "req-cert-01",
      title: "ISO 9001 Certification",
      description: "Valid ISO 9001 certification required for quality management.",
      category: "Certification",
      rule: {
        id: "rule-cert-01",
        description: "Document type must be ISO 9001 and valid_until > current_date",
        logic: "doc.type == 'ISO_9001' AND doc.valid_until > CURRENT_DATE"
      }
    },
    {
      id: "req-ins-01",
      title: "Cybersecurity Insurance (Min $5M)",
      description: "Active cybersecurity insurance policy covering at least $5,000,000.",
      category: "Insurance",
      rule: {
        id: "rule-ins-01",
        description: "Insurance coverage amount must be >= 5000000",
        logic: "cyber_insurance_coverage >= 5000000"
      }
    },
    {
      id: "req-exp-01",
      title: "Previous Govt Project Experience (Min 5)",
      description: "Bidder must demonstrate completion of at least 5 government infrastructure projects.",
      category: "Experience",
      rule: {
        id: "rule-exp-01",
        description: "Count of valid government reference projects >= 5",
        logic: "count(valid_govt_projects) >= 5"
      }
    },
    {
      id: "req-hrd-004",
      title: "Warranty Support (60 months)",
      description: "Support & Warranty duration must be at least 60 months.",
      category: "Technical",
      rule: {
        id: "rule-hrd-004",
        description: "Hardware warranty period >= 60 months",
        logic: "warranty_period_months >= 60"
      }
    }
  ],
  findings: [
    // NexGen Tech Failing Warranty (from design mock)
    {
      id: "fnd-nexgen-warranty",
      bidderId: "b3",
      requirementId: "req-hrd-004",
      status: "FAIL",
      evidence: {
        extractedValue: "24 months",
        confidence: 0.98,
        sourceDocument: "NexGen_Technical_Bid_Final.pdf",
        hash: "a4f8b9c2d1e5...7f3a",
        extractionModel: "Gemini 1.5 Pro",
        modelVersion: "v1.5-0409",
        pageNumber: 42,
        boundingBox: { x: 12, y: 55, width: 75, height: 4 },
        snippet: "The standard warranty period for all hardware provided shall be 24 months from the date of installation."
      },
      deterministicReasoning: "The bidder's document explicitly states a 24-month coverage on page 42, which is below the mandatory 60-month threshold."
    },
    // Random generated states for Matrix table view
    { 
      id: "f1", bidderId: "b1", requirementId: "req-fin-01", status: "PASS",
      officerOverride: {
        isOverridden: true,
        decision: "PASS",
        reason: "Reviewed financial addendum provided in clarifying response. Bidder meets threshold.",
        timestamp: "2026-08-25T14:22:00Z",
        actor: "Officer Jane Doe"
      }
    },
    { id: "f2", bidderId: "b2", requirementId: "req-fin-01", status: "PASS" },
    { 
      id: "f3", bidderId: "b3", requirementId: "req-fin-01", status: "ERROR",
      deterministicReasoning: "OCR failure: Scanned document resolution is too low to extract financial tables."
    },
    { id: "f4", bidderId: "b4", requirementId: "req-fin-01", status: "FAIL" },
    { id: "f5", bidderId: "b5", requirementId: "req-fin-01", status: "PENDING" },
    
    { id: "f6", bidderId: "b1", requirementId: "req-cert-01", status: "PASS" },
    { id: "f7", bidderId: "b2", requirementId: "req-cert-01", status: "PASS" },
    { id: "f8", bidderId: "b3", requirementId: "req-cert-01", status: "PASS" },
    { 
      id: "f9", bidderId: "b4", requirementId: "req-cert-01", status: "REVIEW",
      evidence: {
        extractedValue: "ISO 9001 (Expired)",
        confidence: 0.85,
        sourceDocument: "Urban_Dev_Certs.pdf",
        hash: "b7x2n9k4...0m1p",
        extractionModel: "Gemini 1.5 Flash",
        modelVersion: "v1.5-0409",
        pageNumber: 2,
        boundingBox: { x: 20, y: 30, width: 60, height: 5 },
        snippet: "Valid until: 2024-12-31"
      },
      deterministicReasoning: "Certificate expiration date is in the past."
    },
    { id: "f10", bidderId: "b5", requirementId: "req-cert-01", status: "PASS" },

    { id: "f11", bidderId: "b1", requirementId: "req-ins-01", status: "PASS" },
    { id: "f12", bidderId: "b2", requirementId: "req-ins-01", status: "PASS" },
    { id: "f13", bidderId: "b3", requirementId: "req-ins-01", status: "PASS" },
    { id: "f14", bidderId: "b4", requirementId: "req-ins-01", status: "REVIEW" },
    { id: "f15", bidderId: "b5", requirementId: "req-ins-01", status: "PASS" },

    { id: "f16", bidderId: "b1", requirementId: "req-exp-01", status: "PASS" },
    { id: "f17", bidderId: "b2", requirementId: "req-exp-01", status: "PASS" },
    { id: "f18", bidderId: "b3", requirementId: "req-exp-01", status: "FAIL" },
    { id: "f19", bidderId: "b4", requirementId: "req-exp-01", status: "FAIL" },
    { id: "f20", bidderId: "b5", requirementId: "req-exp-01", status: "PASS" },

    // Warranty Support (60 months) — remaining matrix cells
    { id: "f21", bidderId: "b1", requirementId: "req-hrd-004", status: "PASS" },
    { id: "f22", bidderId: "b2", requirementId: "req-hrd-004", status: "PASS" },
    { id: "f23", bidderId: "b4", requirementId: "req-hrd-004", status: "FAIL" },
    { id: "f24", bidderId: "b5", requirementId: "req-hrd-004", status: "PASS" }
  ]
};
