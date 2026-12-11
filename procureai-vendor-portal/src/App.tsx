import React, { useEffect, useState } from 'react';
import { NavView, Tender, Requirement, CapabilityDocument, CorrigendumItem, ActivityEvent, StatusType } from './types';
import {
  MOCK_TENDERS,
  MOCK_REQUIREMENTS,
  MOCK_CAPABILITY_DOCUMENTS,
  MOCK_CORRIGENDUM_ITEMS,
  MOCK_ACTIVITY_LOGS,
  VENDOR_PROFILE,
} from './data/mockData';
import {
  LayoutDashboard,
  FolderGit2,
  Table2,
  SearchCode,
  ShieldCheck,
  FileBox,
  FileDiff,
  Gauge,
  History,
  UploadCloud,
  X,
  Building2,
} from 'lucide-react';

// Common Components
import { TopHeader } from './components/common/TopHeader';
import { SidebarNav } from './components/common/SidebarNav';
import { BottomNav } from './components/common/BottomNav';
import { SimulatedNoticeBanner } from './components/common/DemoDataBadge';
import { GlobalSearchModal } from './components/common/GlobalSearchModal';
import { AnalyseTenderModal } from './components/analyse/AnalyseTenderModal';
import {
  createVendorCapability,
  getVendorMe,
  getVendorCapabilities,
  getVendorEvidence,
  replaceVendorEvidence,
  uploadVendorEvidence,
  waitForVendorEvidence,
  updateVendorCapability,
  VendorCapability,
  VendorEvidence,
  VendorComplianceMatrix,
  VendorTender,
  getVendorComplianceMatrix,
  getVendorRequirementInvestigation,
  getVendorTenders,
  getVendorTender,
  uploadVendorTender,
  waitForVendorTender,
  acknowledgeVendorCorrigendum,
  getVendorCorrigendum,
  getVendorCorrigendums,
  retryVendorCorrigendum,
  uploadVendorCorrigendum,
  waitForVendorCorrigendum,
  VendorCorrigendum,
  VendorCorrigendumDetail,
  VendorIntelligence,
  getVendorTenderIntelligence,
} from './lib/api';

// Primary Views
import { DashboardView } from './components/dashboard/DashboardView';
import { TenderWorkspaceView } from './components/tender/TenderWorkspaceView';
import { ComplianceMatrixView } from './components/matrix/ComplianceMatrixView';
import { EvidenceInvestigationView } from './components/investigation/EvidenceInvestigationView';
import { CapabilityPassportView } from './components/passport/CapabilityPassportView';
import { EvidenceVaultView } from './components/vault/EvidenceVaultView';
import { CorrigendumView } from './components/corrigendum/CorrigendumView';
import { ReadinessCenterView } from './components/readiness/ReadinessCenterView';
import { ActivityAuditView } from './components/audit/ActivityAuditView';

export default function App() {
  const [currentView, setCurrentView] = useState<NavView>('dashboard');
  const [tenders, setTenders] = useState<Tender[]>(MOCK_TENDERS);
  const [selectedTender, setSelectedTender] = useState<Tender>(MOCK_TENDERS[0]);
  const [requirements, setRequirements] = useState<Requirement[]>(MOCK_REQUIREMENTS);
  const [selectedRequirement, setSelectedRequirement] = useState<Requirement>(MOCK_REQUIREMENTS[0]);
  const [documents, setDocuments] = useState<CapabilityDocument[]>(MOCK_CAPABILITY_DOCUMENTS);
  const [corrigenda, setCorrigenda] = useState<CorrigendumItem[]>(MOCK_CORRIGENDUM_ITEMS);
  const [logs, setLogs] = useState<ActivityEvent[]>(MOCK_ACTIVITY_LOGS);
  const [vendorCapabilities, setVendorCapabilities] = useState<VendorCapability[]>([]);
  const [vendorEvidence, setVendorEvidence] = useState<VendorEvidence[]>([]);
  const [phaseBLoading, setPhaseBLoading] = useState(true);
  const [phaseBError, setPhaseBError] = useState<string | null>(null);
  const [phaseCTender, setPhaseCTender] = useState<VendorTender | null>(null);
  const [phaseCMatrix, setPhaseCMatrix] = useState<VendorComplianceMatrix | null>(null);
  const [phaseCLoading, setPhaseCLoading] = useState(false);
  const [phaseCError, setPhaseCError] = useState<string | null>(null);
  const [selectedInvestigation, setSelectedInvestigation] = useState<any>(null);
  const [phaseDCorrigendums, setPhaseDCorrigendums] = useState<VendorCorrigendum[]>([]);
  const [phaseDCorrigendumDetails, setPhaseDCorrigendumDetails] = useState<Record<string, VendorCorrigendumDetail>>({});
  const [phaseDLoading, setPhaseDLoading] = useState(false);
  const [phaseDError, setPhaseDError] = useState<string | null>(null);
  const [vendorIntelligence, setVendorIntelligence] = useState<VendorIntelligence | null>(null);

  // Modal States
  const [isAnalyseModalOpen, setIsAnalyseModalOpen] = useState(false);
  const [isSearchModalOpen, setIsSearchModalOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const mapVendorTenderToUi = (tender: VendorTender, matrix: VendorComplianceMatrix): Tender => ({
    id: tender.id, refNumber: tender.reference || tender.id.slice(0, 8), title: tender.title,
    organization: tender.authority || 'Procuring authority not provided', department: '', estimatedValue: 'Not extracted', estimatedValueNumber: 0, lifecycle: tender.lifecycle, governmentTenderId: tender.government_tender_id,
    deadlineDate: '', deadlineDisplay: 'Deadline not extracted', daysRemaining: 0, status: tender.lifecycle === 'FAILED' || tender.processing_status === 'FAILED' ? 'DRAFT' : 'ACTIVE', version: tender.version || '1.0',
    readinessScore: matrix.evaluations.length ? Math.round(matrix.evaluations.filter((item) => item.status === 'PASS').length / matrix.evaluations.length * 100) : 0,
    verifiedCount: matrix.evaluations.filter((item) => item.status === 'PASS').length,
    reviewCount: matrix.evaluations.filter((item) => item.status === 'REVIEW').length,
    missingCount: matrix.evaluations.filter((item) => ['MISSING', 'EXPIRED', 'CONFLICT'].includes(item.status)).length,
    totalRequirements: matrix.requirements.length, missingEvidence: [], needsReview: [],
    breakdown: { eligibility: 0, financial: 0, technical: 0, declarations: 0 }, overallAssessment: 'Calculated from deterministic requirement evaluations.',
  });

  useEffect(() => {
    const controller = new AbortController();
    getVendorMe(controller.signal)
      .then(() => Promise.all([getVendorCapabilities(controller.signal), getVendorEvidence(controller.signal), getVendorTenders(controller.signal)]))
      .then(async ([capabilities, evidence, vendorTenders]) => {
        setVendorCapabilities(capabilities);
        setVendorEvidence(evidence);
        const latestTender = vendorTenders[0];
        if (latestTender) {
          const matrix = await getVendorComplianceMatrix(latestTender.id, controller.signal);
          const intelligence = await getVendorTenderIntelligence(latestTender.id, controller.signal);
          setPhaseCTender(latestTender);
          setPhaseCMatrix(matrix);
          setVendorIntelligence(intelligence);
          const restoredTender = mapVendorTenderToUi(latestTender, matrix);
          setTenders((current) => [restoredTender, ...current.filter((item) => item.id !== restoredTender.id)]);
          setSelectedTender(restoredTender);
          setCurrentView('compliance-matrix');
          void loadCorrigendumHistory(latestTender.id);
        }
        setPhaseBError(null);
      })
      .catch((error) => {
        if (error instanceof DOMException && error.name === 'AbortError') return;
        setPhaseBError(error instanceof Error ? error.message : 'Capability Passport data could not be loaded.');
        setVendorCapabilities([]);
        setVendorEvidence([]);
      })
      .finally(() => setPhaseBLoading(false));
    return () => controller.abort();
  }, []);

  const reloadPhaseB = async () => {
    setPhaseBLoading(true);
    try {
      const [capabilities, evidence] = await Promise.all([getVendorCapabilities(), getVendorEvidence()]);
      setVendorCapabilities(capabilities);
      setVendorEvidence(evidence);
      setPhaseBError(null);
    } catch (error) {
      setPhaseBError(error instanceof Error ? error.message : 'Capability Passport data could not be loaded.');
    } finally {
      setPhaseBLoading(false);
    }
  };

  const loadCorrigendumHistory = async (tenderId: string) => {
    setPhaseDLoading(true);
    try {
      const corrigenda = await getVendorCorrigendums(tenderId);
      const details = await Promise.all(corrigenda.filter((item) => item.processing_status === 'COMPLETED').map((item) => getVendorCorrigendum(tenderId, item.id)));
      setPhaseDCorrigendums(corrigenda);
      setPhaseDCorrigendumDetails(Object.fromEntries(details.map((detail) => [detail.corrigendum.id, detail])));
      setPhaseDError(null);
    } catch (error) {
      setPhaseDError(error instanceof Error ? error.message : 'Corrigendum history could not be loaded.');
    } finally {
      setPhaseDLoading(false);
    }
  };

  const reloadIntelligence = async (tenderId: string) => {
    setVendorIntelligence(await getVendorTenderIntelligence(tenderId));
  };

  const phaseBDocuments: CapabilityDocument[] = vendorEvidence.map((evidence) => {
    const capability = vendorCapabilities.find((item) => evidence.capability_ids.includes(item.id));
    const categoryMap: Record<string, CapabilityDocument['category']> = {
      IDENTITY: 'Identity', FINANCIAL: 'Financial', EXPERIENCE: 'Experience',
      CERTIFICATIONS: 'Certifications', TECHNICAL: 'Technical', AUTHORIZATION: 'Authorization',
    };
    const extractedFields = evidence.current_version.extractions.map((item) => ({
      label: item.field.replaceAll('_', ' '), value: item.raw_value,
    }));
    const confidence = evidence.current_version.extractions.length
      ? Math.round(Math.max(...evidence.current_version.extractions.map((item) => item.confidence)) * 100)
      : 0;
    return {
      id: evidence.id,
      title: capability?.name || evidence.document_type,
      category: capability ? categoryMap[capability.category] : 'Technical',
      docNumber: extractedFields.find((field) => /number|pan|gstin|udyam|certificate/i.test(field.label))?.value || evidence.id.slice(0, 8),
      status: evidence.lifecycle_status,
      expiryDisplay: evidence.expiry_date ? `Expires ${evidence.expiry_date}` : 'No expiry date recorded',
      expiryDate: evidence.expiry_date || undefined,
      issueDate: evidence.issue_date || undefined,
      fileName: evidence.filename,
      fileSize: `${(evidence.size / (1024 * 1024)).toFixed(2)} MB`,
      hash: evidence.sha256,
      usedInTendersCount: 0,
      confidence,
      extractedFields,
      verificationDate: evidence.uploaded_at.slice(0, 10),
      capabilityIds: evidence.capability_ids,
    };
  });

  const handleUploadCapabilityEvidence = async (file: File, category: string, name: string, documentNumber: string) => {
    const capability = await createVendorCapability({
      category: category.toUpperCase().replace('CERTIFICATIONS', 'CERTIFICATIONS') as VendorCapability['category'],
      name,
      attributes: documentNumber ? { document_number: documentNumber } : {},
    });
    const uploaded = await uploadVendorEvidence({ file, documentType: category, capabilityId: capability.id });
    const processed = await waitForVendorEvidence(uploaded.id);
    if (processed.processing_status === 'FAILED') throw new Error(processed.processing_error || 'Evidence processing failed.');
    await reloadPhaseB();
  };

  const handleUpdateCapability = async (id: string, name: string, category: VendorCapability['category']) => {
    await updateVendorCapability(id, { name, category });
    await reloadPhaseB();
  };

  const handleReplaceEvidence = async (id: string, file: File) => {
    const replaced = await replaceVendorEvidence(id, { file });
    const processed = await waitForVendorEvidence(replaced.id);
    if (processed.processing_status === 'FAILED') throw new Error(processed.processing_error || 'Evidence replacement processing failed.');
    await reloadPhaseB();
  };

  const mapPhaseCRequirement = (requirement: VendorComplianceMatrix['requirements'][number], evaluation: VendorComplianceMatrix['evaluations'][number]): Requirement => {
    const vendorValue = evaluation.vendor_value as Record<string, unknown> | null;
    const sourceEvidence = evaluation.evidence[0];
    const risk = vendorIntelligence?.risks.find((item) => item.requirement_id === requirement.id);
    return {
      id: requirement.id,
      code: requirement.clause_ref || requirement.requirement_key,
      category: requirement.category,
      categoryCode: requirement.category.toUpperCase().replace(/\s+/g, '_'),
      tenderId: requirement.tender_id,
      title: requirement.text.slice(0, 110),
      tenderText: requirement.text,
      plainExplanation: evaluation.explanation,
      ruleLogic: requirement.rule ? `${requirement.rule.field} ${requirement.rule.operator} ${String(requirement.rule.expected)}` : 'No safe deterministic rule extracted',
      status: evaluation.status,
      extractedValue: vendorValue?.raw_value ? String(vendorValue.raw_value) : 'No matching evidence',
      normalizedValue: vendorValue?.normalized_value ? JSON.stringify(vendorValue.normalized_value) : undefined,
      confidence: typeof vendorValue?.confidence === 'number' ? Math.round(Number(vendorValue.confidence) * 100) : Math.round(requirement.confidence * 100),
      sourceDocName: sourceEvidence?.filename || '',
      sourceDocId: sourceEvidence?.evidence_id || '',
      sourcePage: typeof vendorValue?.page === 'number' ? vendorValue.page : requirement.page,
      sourceMatchPercent: typeof vendorValue?.confidence === 'number' ? Math.round(Number(vendorValue.confidence) * 100) : 0,
      extractionModel: evaluation.provenance.join(' -> '),
      vendorVerified: false,
      mismatchReason: evaluation.status === 'PASS' ? undefined : evaluation.explanation,
      riskSeverity: risk?.severity,
    };
  };

  const activePhaseCRequirements = phaseCMatrix
    ? phaseCMatrix.requirements.map((item) => mapPhaseCRequirement(item, phaseCMatrix.evaluations.find((evaluation) => evaluation.requirement_id === item.id)!))
    : [];

  const handleTenderUpload = async (file: File, metadata: { reference: string; title: string; authority: string; governmentTenderId?: string }) => {
    setPhaseCLoading(true);
    setPhaseCError(null);
    try {
      const uploaded = await uploadVendorTender({ file, ...metadata });
      const processed = await waitForVendorTender(uploaded.id);
      if (processed.processing_status === 'FAILED') throw new Error(processed.processing_error || 'Tender processing failed.');
      const matrix = await getVendorComplianceMatrix(uploaded.id);
      const intelligence = await getVendorTenderIntelligence(uploaded.id);
      setPhaseCTender(processed);
      setPhaseCMatrix(matrix);
      setVendorIntelligence(intelligence);
      const mappedTender = mapVendorTenderToUi(processed, matrix);
      setTenders((current) => [mappedTender, ...current]);
      setSelectedTender(mappedTender);
      setCurrentView('compliance-matrix');
      setPhaseDCorrigendums([]);
      setPhaseDCorrigendumDetails({});
    } catch (failure) {
      setPhaseCError(failure instanceof Error ? failure.message : 'Tender processing failed.');
      throw failure;
    } finally {
      setPhaseCLoading(false);
    }
  };

  const handleCorrigendumUpload = async (file: File) => {
    if (!phaseCTender) throw new Error('Select a processed vendor tender before uploading a corrigendum.');
    const uploaded = await uploadVendorCorrigendum(phaseCTender.id, file);
    const detail = await waitForVendorCorrigendum(phaseCTender.id, uploaded.id);
    if (detail.corrigendum.processing_status === 'FAILED') throw new Error(detail.corrigendum.processing_error || 'Corrigendum processing failed.');
    await loadCorrigendumHistory(phaseCTender.id);
    const matrix = await getVendorComplianceMatrix(phaseCTender.id);
    const intelligence = await getVendorTenderIntelligence(phaseCTender.id);
    const refreshedTender = await getVendorTender(phaseCTender.id);
    setPhaseCMatrix(matrix);
    setVendorIntelligence(intelligence);
    setPhaseCTender(refreshedTender);
    setSelectedTender(mapVendorTenderToUi(refreshedTender, matrix));
  };

  const handleCorrigendumRetry = async (id: string) => {
    if (!phaseCTender) return;
    const retried = await retryVendorCorrigendum(phaseCTender.id, id);
    const detail = await waitForVendorCorrigendum(phaseCTender.id, retried.id);
    if (detail.corrigendum.processing_status === 'FAILED') throw new Error(detail.corrigendum.processing_error || 'Corrigendum retry failed.');
    await loadCorrigendumHistory(phaseCTender.id);
    await reloadIntelligence(phaseCTender.id);
    const refreshedTender = await getVendorTender(phaseCTender.id);
    setPhaseCTender(refreshedTender);
    const matrix = await getVendorComplianceMatrix(refreshedTender.id);
    setPhaseCMatrix(matrix);
    setSelectedTender(mapVendorTenderToUi(refreshedTender, matrix));
  };

  const handleCorrigendumAcknowledge = async (id: string, note: string) => {
    if (!phaseCTender) return;
    await acknowledgeVendorCorrigendum(phaseCTender.id, id, note);
    await loadCorrigendumHistory(phaseCTender.id);
    await reloadIntelligence(phaseCTender.id);
  };

  // Handlers
  const handleNavigate = (view: NavView) => {
    setCurrentView(view);
    setIsMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectTender = (tender: Tender) => {
    setSelectedTender(tender);
    if (!phaseCMatrix || tender.id !== phaseCMatrix.tender.id) {
      setPhaseCTender(null);
      setPhaseCMatrix(null);
      setSelectedInvestigation(null);
    }
    if (tender.id === 't-2' && tender.corrigendumDetected) {
      // If user selects Corrigendum tender, set relevant requirement
      const corrReq = requirements.find((r) => r.tenderId === 't-2') || requirements[0];
      setSelectedRequirement(corrReq);
    }
  };

  const handleInvestigateRequirement = (req: Requirement) => {
    setSelectedRequirement(req);
    setCurrentView('evidence-investigation');
    setPhaseCError(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (phaseCMatrix && req.tenderId === phaseCMatrix.tender.id) {
      setSelectedInvestigation(null);
      void getVendorRequirementInvestigation(phaseCMatrix.tender.id, req.id)
        .then(setSelectedInvestigation)
        .catch((error) => setPhaseCError(error instanceof Error ? error.message : 'Investigation could not be loaded.'));
    }
  };

  const handleUpdateRequirementStatus = (
    reqId: string,
    newStatus: StatusType,
    verified: boolean,
    comment?: string
  ) => {
    if (phaseCMatrix && selectedTender.id === phaseCMatrix.tender.id) return;
    // Update requirement list
    const updated = requirements.map((r) => {
      if (r.id === reqId) {
        return {
          ...r,
          status: newStatus,
          vendorVerified: verified,
          vendorComment: comment || r.vendorComment,
          mismatchReason: newStatus === 'PASS' ? undefined : r.mismatchReason,
        };
      }
      return r;
    });
    setRequirements(updated);

    // If currently investigated req is updated
    if (selectedRequirement && selectedRequirement.id === reqId) {
      setSelectedRequirement((prev) => ({
        ...prev,
        status: newStatus,
        vendorVerified: verified,
        vendorComment: comment || prev.vendorComment,
        mismatchReason: newStatus === 'PASS' ? undefined : prev.mismatchReason,
      }));
    }

    // Append to Audit Trail
    const targetReq = requirements.find((r) => r.id === reqId);
    const newLog: ActivityEvent = {
      id: `act-${Date.now()}`,
      timestamp: 'Just now',
      provenance: 'VENDOR_VERIFIED',
      action: `Vendor self-declaration: marked as ${newStatus}`,
      details: `${VENDOR_PROFILE.officerContact} updated the vendor working status for clause ${targetReq?.code || reqId}. This is a vendor declaration, not a Government officer decision. ${
        comment ? `Note: "${comment}"` : ''
      }`,
      affectedObject: `${targetReq?.code || 'Clause'} (${selectedTender.refNumber})`,
      statusChange: { from: targetReq?.status || 'REVIEW', to: newStatus },
      actor: VENDOR_PROFILE.officerContact,
    };
    setLogs([newLog, ...logs]);

    // Recalculate Tender Readiness
    const tenderReqs = updated.filter((r) => r.tenderId === selectedTender.id);
    const passCount = tenderReqs.filter((r) => r.status === 'PASS').length;
    const revCount = tenderReqs.filter((r) => r.status === 'REVIEW').length;
    const missCount = tenderReqs.filter((r) => r.status === 'MISSING').length;
    const newScore = Math.round((passCount / Math.max(1, tenderReqs.length)) * 100);

    const updatedTenders = tenders.map((t) => {
      if (t.id === selectedTender.id) {
        return {
          ...t,
          readinessScore: newScore,
          verifiedCount: passCount,
          reviewCount: revCount,
          missingCount: missCount,
        };
      }
      return t;
    });
    setTenders(updatedTenders);
    setSelectedTender((prev) => ({
      ...prev,
      readinessScore: newScore,
      verifiedCount: passCount,
      reviewCount: revCount,
      missingCount: missCount,
    }));
  };

  const handleAddDocument = (newDoc: CapabilityDocument) => {
    setDocuments([newDoc, ...documents]);
    const newLog: ActivityEvent = {
      id: `act-${Date.now()}`,
      timestamp: 'Just now',
      provenance: 'AI_EXTRACTION',
      action: 'Document Uploaded & Hashed',
      details: `New document "${newDoc.title}" ingested into Evidence Vault. Automatic VLM metadata extraction completed.`,
      affectedObject: newDoc.fileName,
      hash: newDoc.hash,
      actor: VENDOR_PROFILE.officerContact,
    };
    setLogs([newLog, ...logs]);
  };

  return (
    <div className="vendor-app min-h-screen bg-background text-on-surface flex flex-col antialiased">
      {/* Top Banner Notice */}
      {!phaseCMatrix || selectedTender.id !== phaseCMatrix.tender.id ? <SimulatedNoticeBanner /> : null}

      {/* Top Main Navigation Header */}
      <TopHeader
        currentView={currentView}
        onNavigate={handleNavigate}
        selectedTender={selectedTender}
        allTenders={tenders}
        onSelectTender={handleSelectTender}
        onOpenAnalyseModal={() => setIsAnalyseModalOpen(true)}
        onOpenSearchModal={() => setIsSearchModalOpen(true)}
        isMobileMenuOpen={isMobileMenuOpen}
        setIsMobileMenuOpen={setIsMobileMenuOpen}
        isRealTender={Boolean(phaseCMatrix && selectedTender.id === phaseCMatrix.tender.id)}
      />

      {/* Mobile Drawer (When Open) */}
      {isMobileMenuOpen && (
        <div className="md:hidden fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex">
          <div className="w-4/5 max-w-xs bg-slate-900 text-white p-5 flex flex-col justify-between shadow-2xl animate-in slide-in-from-left duration-200">
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-blue-600 flex items-center justify-center font-bold text-xs text-white">
                    P
                  </div>
                  <div>
                    <div className="font-bold text-xs font-mono tracking-wider">ProcureAI</div>
                    <div className="text-[10px] text-slate-400">Vendor Workspace</div>
                  </div>
                </div>
                <button
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Quick Mobile Action */}
              <button
                onClick={() => {
                  setIsMobileMenuOpen(false);
                  setIsAnalyseModalOpen(true);
                }}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs py-2.5 px-3 rounded-lg flex items-center justify-center gap-2 shadow-sm"
              >
                <UploadCloud className="w-4 h-4 text-blue-200" />
                <span>Analyse New Tender</span>
              </button>

              <div className="space-y-1 text-xs">
                {[
                  { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
                  { id: 'tender-workspace', label: 'Tender Workspace', icon: <FolderGit2 className="w-4 h-4" /> },
                  { id: 'compliance-matrix', label: 'Compliance Matrix', icon: <Table2 className="w-4 h-4" /> },
                  { id: 'evidence-investigation', label: 'Evidence Investigation', icon: <SearchCode className="w-4 h-4" /> },
                  { id: 'capability-passport', label: 'Capability Passport', icon: <ShieldCheck className="w-4 h-4" /> },
                  { id: 'evidence-vault', label: 'Evidence Vault', icon: <FileBox className="w-4 h-4" /> },
                  { id: 'corrigendum', label: 'Corrigendum & Diff', icon: <FileDiff className="w-4 h-4" /> },
                  { id: 'readiness', label: 'Bid Readiness', icon: <Gauge className="w-4 h-4" /> },
                  { id: 'activity', label: 'Activity & Audit', icon: <History className="w-4 h-4" /> },
                ].map((item) => {
                  const isActive = currentView === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => handleNavigate(item.id as NavView)}
                      className={`w-full text-left px-3 py-2 rounded-lg transition-colors flex items-center gap-2.5 ${
                        isActive ? 'bg-blue-600 text-white font-bold' : 'text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      <span className={isActive ? 'text-white' : 'text-slate-400'}>{item.icon}</span>
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-4 border-t border-slate-800 text-[11px] text-slate-400 flex items-center gap-2">
              <Building2 className="w-4 h-4 text-blue-400 flex-shrink-0" />
              <div className="truncate">
                 <div className="font-semibold text-slate-200 truncate">{phaseCMatrix && selectedTender.id === phaseCMatrix.tender.id ? 'Vendor organization' : VENDOR_PROFILE.companyName}</div>
                 <div className="text-[10px] text-slate-400 font-mono">{phaseCMatrix && selectedTender.id === phaseCMatrix.tender.id ? 'Profile context' : `MSME • ${VENDOR_PROFILE.udyam}`}</div>
              </div>
            </div>
          </div>
          <div className="flex-1" onClick={() => setIsMobileMenuOpen(false)} />
        </div>
      )}

      {/* Main Body Layout with Desktop Sidebar */}
      <div className="flex-1 flex max-w-[1700px] w-full mx-auto">
        {/* Desktop Sidebar Navigation */}
        <SidebarNav
          currentView={currentView}
          onNavigate={handleNavigate}
          selectedTender={selectedTender}
          onOpenAnalyseModal={() => setIsAnalyseModalOpen(true)}
          isRealTender={Boolean(phaseCMatrix && selectedTender.id === phaseCMatrix.tender.id)}
        />

        {/* Dynamic Main Workspace Content */}
        <main className="flex-1 p-3 sm:p-6 pb-24 md:pb-8 overflow-y-auto">
          {currentView === 'dashboard' && (
            <DashboardView
              tenders={phaseCMatrix && selectedTender.id === phaseCMatrix.tender.id ? [selectedTender] : tenders}
              selectedTender={selectedTender}
              onSelectTender={handleSelectTender}
              onNavigate={handleNavigate}
              requirements={phaseCMatrix && selectedTender.id === phaseCMatrix.tender.id ? activePhaseCRequirements : requirements}
              documents={phaseCMatrix && selectedTender.id === phaseCMatrix.tender.id ? phaseBDocuments : documents}
              corrigenda={phaseCMatrix && selectedTender.id === phaseCMatrix.tender.id ? [] : corrigenda}
              onOpenAnalyseModal={() => setIsAnalyseModalOpen(true)}
              onInvestigateRequirement={handleInvestigateRequirement}
              intelligence={vendorIntelligence}
              live={Boolean(phaseCMatrix && selectedRequirement.tenderId === phaseCMatrix.tender.id)}
              error={phaseCError}
              isLive={Boolean(phaseCMatrix && selectedTender.id === phaseCMatrix.tender.id)}
            />
          )}

          {currentView === 'tender-workspace' && (
            <TenderWorkspaceView
              tender={selectedTender}
              requirements={phaseCMatrix && selectedTender.id === phaseCMatrix.tender.id ? activePhaseCRequirements : requirements}
              onNavigate={handleNavigate}
              onInvestigateRequirement={handleInvestigateRequirement}
              onUpdateRequirementStatus={handleUpdateRequirementStatus}
              intelligence={vendorIntelligence}
              readOnly={Boolean(phaseCMatrix && selectedTender.id === phaseCMatrix.tender.id)}
            />
          )}

          {currentView === 'compliance-matrix' && (
            <ComplianceMatrixView
              requirements={activePhaseCRequirements}
              onInvestigateRequirement={handleInvestigateRequirement}
              onUpdateRequirementStatus={handleUpdateRequirementStatus}
              onNavigate={handleNavigate}
              readOnly={Boolean(phaseCMatrix)}
            />
          )}

          {currentView === 'evidence-investigation' && (
            <EvidenceInvestigationView
              requirement={selectedRequirement}
              investigation={selectedInvestigation}
              readOnly={Boolean(selectedInvestigation || (phaseCMatrix && selectedRequirement.tenderId === phaseCMatrix.tender.id))}
              intelligence={vendorIntelligence}
              live={Boolean(phaseCMatrix && selectedRequirement.tenderId === phaseCMatrix.tender.id)}
              error={phaseCError}
              onNavigate={handleNavigate}
              onUpdateRequirementStatus={handleUpdateRequirementStatus}
            />
          )}

          {currentView === 'capability-passport' && (
            <CapabilityPassportView
              documents={phaseBDocuments}
              capabilities={vendorCapabilities}
              isLoading={phaseBLoading}
              error={phaseBError}
              onNavigate={handleNavigate}
              onUploadEvidence={handleUploadCapabilityEvidence}
              onUpdateCapability={handleUpdateCapability}
            />
          )}

          {currentView === 'evidence-vault' && (
            <EvidenceVaultView
              documents={phaseBDocuments}
              isLoading={phaseBLoading}
              error={phaseBError}
              onNavigate={handleNavigate}
              onRetry={reloadPhaseB}
              onReplaceEvidence={handleReplaceEvidence}
            />
          )}

          {currentView === 'corrigendum' && (
            <CorrigendumView
              corrigenda={corrigenda}
              onNavigate={handleNavigate}
              live={phaseCMatrix && selectedTender.id === phaseCMatrix.tender.id ? { corrigenda: phaseDCorrigendums, details: phaseDCorrigendumDetails, loading: phaseDLoading, error: phaseDError, onUpload: handleCorrigendumUpload, onRetry: handleCorrigendumRetry, onAcknowledge: handleCorrigendumAcknowledge } : undefined}
            />
          )}

          {currentView === 'readiness' && (
            <ReadinessCenterView
              tender={selectedTender}
              requirements={activePhaseCRequirements}
              onNavigate={handleNavigate}
              onInvestigateRequirement={handleInvestigateRequirement}
              intelligence={vendorIntelligence}
              governmentReviewUrl={phaseCTender?.government_tender_id ? `http://localhost:4174/tenders?tenderId=${encodeURIComponent(phaseCTender.government_tender_id)}` : undefined}
            />
          )}

          {currentView === 'activity' && (
            <ActivityAuditView
              logs={logs}
              onNavigate={handleNavigate}
              demo
            />
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <BottomNav
        currentView={currentView}
        onNavigate={handleNavigate}
      />

      {/* Global Modals */}
      <GlobalSearchModal
        isOpen={isSearchModalOpen}
        onClose={() => setIsSearchModalOpen(false)}
        tenders={tenders}
        requirements={phaseCMatrix && selectedTender.id === phaseCMatrix.tender.id ? activePhaseCRequirements : requirements}
        documents={phaseCMatrix && selectedTender.id === phaseCMatrix.tender.id ? phaseBDocuments : documents}
        corrigenda={phaseCMatrix && selectedTender.id === phaseCMatrix.tender.id ? [] : corrigenda}
        onSelectRequirement={handleInvestigateRequirement}
        onSelectTender={(t) => {
          handleSelectTender(t);
          handleNavigate('tender-workspace');
        }}
        onSelectDocument={(d) => {
          handleNavigate('evidence-vault');
        }}
      />

      <AnalyseTenderModal
        isOpen={isAnalyseModalOpen}
        onClose={() => setIsAnalyseModalOpen(false)}
        onTenderAnalysed={handleTenderUpload}
      />
    </div>
  );
}
