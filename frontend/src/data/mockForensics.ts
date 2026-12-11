import { Edge, Node } from '@xyflow/react';
import { Status, Evidence } from '../types';

export interface ForensicNodeData {
  label: string;
  type: string; // e.g., 'COMPANY', 'PAN', 'GST', 'DIRECTOR'
  value: string;
  status: Status;
  evidence?: Evidence;
  reasoning?: string;
  comparison?: {
    comparedField: string;
    values: Array<{ value: string; sourceDocument: string; page: number }>;
    explanation: string;
  };
  [key: string]: unknown;
}

export type ForensicNode = Node<ForensicNodeData>;

export interface BidderForensics {
  bidderId: string;
  name: string;
  nodes: ForensicNode[];
  edges: Edge[];
}

export const mockForensicsData: BidderForensics[] = [
  {
    bidderId: 'b1',
    name: 'InfraStruct Ltd',
    nodes: [
      {
        id: 'n-company-1',
        type: 'forensicNode',
        position: { x: 300, y: 50 },
        data: {
          label: 'Primary Entity',
          type: 'COMPANY',
          value: 'InfraStruct Ltd',
          status: 'MATCH',
          evidence: {
            extractedValue: 'InfraStruct Ltd',
            confidence: 0.99,
            sourceDocument: 'Incorporation_Cert.pdf',
            pageNumber: 1,
            hash: '7a8b9c0d...1e2f',
            extractionModel: 'Gemini 1.5 Pro',
            modelVersion: 'v1.5-0409',
            boundingBox: { x: 30, y: 15, width: 40, height: 5 },
            snippet: 'Certificate of Incorporation: InfraStruct Ltd'
          }
        }
      },
      {
        id: 'n-pan-1',
        type: 'forensicNode',
        position: { x: 100, y: 250 },
        data: {
          label: 'Permanent Account Number',
          type: 'PAN',
          value: 'ABCDE1234F',
          status: 'MATCH',
          evidence: {
            extractedValue: 'ABCDE1234F',
            confidence: 0.98,
            sourceDocument: 'PAN_Card_Scanned.pdf',
            pageNumber: 1,
            hash: 'f5e4d3c2...b1a0',
            extractionModel: 'Gemini 1.5 Pro',
            modelVersion: 'v1.5-0409',
            boundingBox: { x: 10, y: 40, width: 30, height: 6 },
            snippet: 'Permanent Account Number: ABCDE1234F'
          }
        }
      },
      {
        id: 'n-gst-1',
        type: 'forensicNode',
        position: { x: 500, y: 250 },
        data: {
          label: 'GST Registration',
          type: 'GST',
          value: '07ABCDE1234F1Z5',
          status: 'MATCH',
          evidence: {
            extractedValue: '07ABCDE1234F1Z5',
            confidence: 0.99,
            sourceDocument: 'GST_Reg_Certificate.pdf',
            pageNumber: 2,
            hash: '1a2b3c4d...5e6f',
            extractionModel: 'Gemini 1.5 Pro',
            modelVersion: 'v1.5-0409',
            boundingBox: { x: 20, y: 30, width: 60, height: 4 },
            snippet: 'Registration Number: 07ABCDE1234F1Z5'
          }
        }
      }
    ],
    edges: [
      { id: 'e-comp-pan-1', source: 'n-company-1', target: 'n-pan-1', animated: true, style: { stroke: '#475569' } },
      { id: 'e-comp-gst-1', source: 'n-company-1', target: 'n-gst-1', animated: true, style: { stroke: '#475569' } }
    ]
  },
  {
    bidderId: 'b2',
    name: 'Global Build Corp',
    nodes: [
      {
        id: 'n-company-2',
        type: 'forensicNode',
        position: { x: 300, y: 50 },
        data: {
          label: 'Primary Entity',
          type: 'COMPANY',
          value: 'Global Build Corp',
          status: 'MATCH',
          evidence: {
            extractedValue: 'Global Build Corp',
            confidence: 0.99,
            sourceDocument: 'GlobalBuild_Incorporation.pdf',
            pageNumber: 1,
            hash: 'c3d4e5f6...a2b1',
            extractionModel: 'Gemini 1.5 Pro',
            modelVersion: 'v1.5-0409',
            boundingBox: { x: 25, y: 18, width: 50, height: 5 },
            snippet: 'Certificate of Incorporation of Global Build Corp issued under the Companies Act.'
          }
        }
      },
      {
        id: 'n-pan-2',
        type: 'forensicNode',
        position: { x: 100, y: 250 },
        data: {
          label: 'Permanent Account Number',
          type: 'PAN',
          value: 'FGHIJ9012K',
          status: 'MATCH',
          evidence: {
            extractedValue: 'FGHIJ9012K',
            confidence: 0.97,
            sourceDocument: 'GlobalBuild_PAN.pdf',
            pageNumber: 1,
            hash: 'b2c3d4e5...0a9f',
            extractionModel: 'Gemini 1.5 Pro',
            modelVersion: 'v1.5-0409',
            boundingBox: { x: 12, y: 42, width: 28, height: 6 },
            snippet: 'Permanent Account Number: FGHIJ9012K'
          }
        }
      },
      {
        id: 'n-gst-2',
        type: 'forensicNode',
        position: { x: 500, y: 250 },
        data: {
          label: 'GST Registration',
          type: 'GST',
          value: '06FGHIJ9012K1Z1',
          status: 'MATCH',
          evidence: {
            extractedValue: '06FGHIJ9012K1Z1',
            confidence: 0.99,
            sourceDocument: 'GlobalBuild_GST.pdf',
            pageNumber: 2,
            hash: '9a8b7c6d...5e4f',
            extractionModel: 'Gemini 1.5 Pro',
            modelVersion: 'v1.5-0409',
            boundingBox: { x: 20, y: 28, width: 58, height: 4 },
            snippet: 'Registration Number: 06FGHIJ9012K1Z1'
          }
        }
      }
    ],
    edges: [
      { id: 'e-comp-pan-2', source: 'n-company-2', target: 'n-pan-2', animated: true, style: { stroke: '#475569' } },
      { id: 'e-comp-gst-2', source: 'n-company-2', target: 'n-gst-2', animated: true, style: { stroke: '#475569' } }
    ]
  },
{
    bidderId: 'b3',
    name: 'NexGen Tech',
    nodes: [
      {
        id: 'n-company-3',
        type: 'forensicNode',
        position: { x: 300, y: 50 },
        data: {
          label: 'Primary Entity',
          type: 'COMPANY',
          value: 'NexGen Tech',
          status: 'MATCH'
        }
      },
      {
        id: 'n-pan-3',
        type: 'forensicNode',
        position: { x: 100, y: 250 },
        data: {
          label: 'Permanent Account Number',
          type: 'PAN',
          value: 'XYZPQ5678R',
          status: 'MATCH'
        }
      },
      {
        id: 'n-gst-3',
        type: 'forensicNode',
        position: { x: 500, y: 250 },
        data: {
          label: 'GST Registration',
          type: 'GST',
          value: '09XYZPQ5678R2Z3',
          status: 'REVIEW',
          reasoning: 'Address discrepancy detected between GST registration and Udyam certificate. Requires manual review of principal place of business.',
          evidence: {
            extractedValue: '123 Tech Park, Sector 4, UP',
            confidence: 0.82,
            sourceDocument: 'NexGen_GST_Cert.pdf',
            pageNumber: 1,
            hash: '9f8e7d6c...5b4a',
            extractionModel: 'Gemini 1.5 Flash',
            modelVersion: 'v1.5-0409',
            boundingBox: { x: 15, y: 60, width: 70, height: 10 },
            snippet: 'Principal Place of Business: 123 Tech Park, Sector 4, UP'
          }
        }
      }
    ],
    edges: [
      { id: 'e-comp-pan-3', source: 'n-company-3', target: 'n-pan-3', animated: true, style: { stroke: '#475569' } },
      { id: 'e-comp-gst-3', source: 'n-company-3', target: 'n-gst-3', animated: true, style: { stroke: '#f59e0b' } }
    ]
  },
{
    bidderId: 'b4',
    name: 'Urban Dev Partners',
    nodes: [
      {
        id: 'n-company-4',
        type: 'forensicNode',
        position: { x: 300, y: 50 },
        data: {
          label: 'Primary Entity',
          type: 'COMPANY',
          value: 'Urban Dev Partners',
          status: 'MATCH'
        }
      },
      {
        id: 'n-pan-4',
        type: 'forensicNode',
        position: { x: 100, y: 250 },
        data: {
          label: 'Permanent Account Number',
          type: 'PAN',
           value: 'AACCH1234K',
           status: 'CRITICAL_INCONSISTENCY',
           reasoning: 'PAN AACCH1234K is registered to blacklisted entity "Urban Dev Ltd". Possible shell company or overlapping directors.',
           comparison: {
             comparedField: 'PAN',
             values: [
               { value: 'AACCH1234K', sourceDocument: 'Urban_Dev_Tax_Filing.pdf', page: 3 },
               { value: 'AABCU1234K', sourceDocument: 'Urban_Dev_GST.pdf', page: 2 },
             ],
             explanation: 'Two source documents contain different PAN values. The GST-linked PAN also fails the expected entity relationship and requires officer verification.',
           },
          evidence: {
            extractedValue: 'AACCH1234K',
            confidence: 0.96,
            sourceDocument: 'Urban_Dev_Tax_Filing.pdf',
            pageNumber: 3,
            hash: '3a4b5c6d...7e8f',
            extractionModel: 'Gemini 1.5 Pro',
            modelVersion: 'v1.5-0409',
            boundingBox: { x: 40, y: 80, width: 25, height: 4 },
            snippet: 'PAN: AACCH1234K'
          }
        }
      },
  {
        id: 'n-director-4',
        type: 'forensicNode',
        position: { x: 500, y: 250 },
        data: {
          label: 'Managing Director',
          type: 'DIRECTOR',
          value: 'Rajesh Kumar',
          status: 'CRITICAL_INCONSISTENCY',
          reasoning: 'Director name matches watchlist database for prior debarment.',
          evidence: {
            extractedValue: 'Rajesh Kumar',
            confidence: 0.99,
            sourceDocument: 'Urban_Dev_Board_Res.pdf',
            pageNumber: 1,
            hash: '0f1e2d3c...4b5a',
            extractionModel: 'Gemini 1.5 Pro',
            modelVersion: 'v1.5-0409',
            boundingBox: { x: 25, y: 45, width: 35, height: 5 },
            snippet: 'Resolved that Mr. Rajesh Kumar be appointed as MD.'
          }
        }
      }
    ],
    edges: [
      { id: 'e-comp-pan-4', source: 'n-company-4', target: 'n-pan-4', animated: true, style: { stroke: '#ef4444' } },
      { id: 'e-comp-director-4', source: 'n-company-4', target: 'n-director-4', animated: true, style: { stroke: '#ef4444' } }
    ]
  },
{
    bidderId: 'b5',
    name: 'Prime Solutions',
    nodes: [
      {
        id: 'n-company-5',
        type: 'forensicNode',
        position: { x: 300, y: 50 },
        data: {
          label: 'Primary Entity',
          type: 'COMPANY',
          value: 'Prime Solutions',
          status: 'MATCH',
          evidence: {
            extractedValue: 'Prime Solutions',
            confidence: 0.99,
            sourceDocument: 'Prime_Incorporation.pdf',
            pageNumber: 1,
            hash: 'd4e5f6a7...b3c2',
            extractionModel: 'Gemini 1.5 Pro',
            modelVersion: 'v1.5-0409',
            boundingBox: { x: 28, y: 16, width: 44, height: 5 },
            snippet: 'Certificate of Incorporation: Prime Solutions'
          }
        }
      },
      {
        id: 'n-pan-5',
        type: 'forensicNode',
        position: { x: 100, y: 250 },
        data: {
          label: 'Permanent Account Number',
          type: 'PAN',
          value: 'KLMNO3456P',
          status: 'MATCH',
          evidence: {
            extractedValue: 'KLMNO3456P',
            confidence: 0.98,
            sourceDocument: 'Prime_PAN.pdf',
            pageNumber: 1,
            hash: 'c1d2e3f4...6a5b',
            extractionModel: 'Gemini 1.5 Pro',
            modelVersion: 'v1.5-0409',
            boundingBox: { x: 11, y: 38, width: 30, height: 6 },
            snippet: 'Permanent Account Number: KLMNO3456P'
          }
        }
      },
      {
        id: 'n-gst-5',
        type: 'forensicNode',
        position: { x: 500, y: 250 },
        data: {
          label: 'GST Registration',
          type: 'GST',
          value: '27KLMNO3456P1Z2',
          status: 'MATCH',
          evidence: {
            extractedValue: '27KLMNO3456P1Z2',
            confidence: 0.99,
            sourceDocument: 'Prime_GST.pdf',
            pageNumber: 2,
            hash: '1f2e3d4c...5b6a',
            extractionModel: 'Gemini 1.5 Pro',
            modelVersion: 'v1.5-0409',
            boundingBox: { x: 22, y: 26, width: 56, height: 4 },
            snippet: 'Registration Number: 27KLMNO3456P1Z2'
          }
        }
      }
    ],
    edges: [
      { id: 'e-comp-pan-5', source: 'n-company-5', target: 'n-pan-5', animated: true, style: { stroke: '#475569' } },
      { id: 'e-comp-gst-5', source: 'n-company-5', target: 'n-gst-5', animated: true, style: { stroke: '#475569' } }
    ]
  },
  {
    bidderId: 'b6',
    name: 'Meridian Systems',
    nodes: [
      {
        id: 'n-company-6', type: 'forensicNode', position: { x: 300, y: 50 },
        data: {
          label: 'Bidder Name', type: 'COMPANY', value: 'Meridian Systems', status: 'REVIEW',
          reasoning: 'Name similarity to "Meridian Industrial Systems Private Limited" is uncertain and no authoritative identifier was extracted.',
          comparison: {
            comparedField: 'BIDDER_NAME',
            values: [
              { value: 'Meridian Systems', sourceDocument: 'Meridian_Bid_Form.pdf', page: 1 },
              { value: 'Meridian Industrial Systems Private Limited', sourceDocument: 'Meridian_Incorporation.pdf', page: 1 },
            ],
            explanation: 'Explainable similarity is below the exact-match threshold. Treat as REVIEW, not fraud or mismatch, until an officer verifies the legal entity.',
          },
        },
      },
      {
        id: 'n-pan-6', type: 'forensicNode', position: { x: 100, y: 250 },
        data: {
          label: 'Permanent Account Number', type: 'PAN', value: 'Not found', status: 'REVIEW',
          reasoning: 'PAN evidence is missing from the submitted procurement documents.',
          comparison: { comparedField: 'PAN', values: [{ value: 'Not found', sourceDocument: 'Meridian_Bid_Form.pdf', page: 1 }], explanation: 'Missing identifiers remain REVIEW and require officer follow-up.' },
        },
      },
      {
        id: 'n-gst-6', type: 'forensicNode', position: { x: 500, y: 250 },
        data: {
          label: 'GST Registration', type: 'GST', value: 'Not found', status: 'REVIEW',
          reasoning: 'No GSTIN was extracted. No government verification was attempted.',
        },
      },
    ],
    edges: [
      { id: 'e-company-pan-6', source: 'n-company-6', target: 'n-pan-6', animated: true, style: { stroke: '#f59e0b' } },
      { id: 'e-company-gst-6', source: 'n-company-6', target: 'n-gst-6', animated: true, style: { stroke: '#f59e0b' } },
    ],
  }
];
