import React, { useState } from 'react';
import { NavView, Tender } from '../../types';
import { VENDOR_PROFILE } from '../../data/mockData';
import {
  Search,
  Bell,
  Sparkles,
  Building2,
  CheckCircle2,
  AlertTriangle,
  Menu,
  X,
  FileCheck,
  ChevronDown,
  ExternalLink,
  ShieldCheck,
  Upload,
} from 'lucide-react';

interface TopHeaderProps {
  currentView: NavView;
  onNavigate: (view: NavView) => void;
  selectedTender: Tender;
  allTenders: Tender[];
  onSelectTender: (tender: Tender) => void;
  onOpenAnalyseModal: () => void;
  onOpenSearchModal: () => void;
  isMobileMenuOpen: boolean;
  setIsMobileMenuOpen: (open: boolean) => void;
  isRealTender?: boolean;
}

export const TopHeader: React.FC<TopHeaderProps> = ({
  currentView,
  onNavigate,
  selectedTender,
  allTenders,
  onSelectTender,
  onOpenAnalyseModal,
  onOpenSearchModal,
  isMobileMenuOpen,
  setIsMobileMenuOpen,
  isRealTender = false,
}) => {
  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showTenderDropdown, setShowTenderDropdown] = useState(false);

  return (
    <header className="sticky top-0 z-40 h-16 bg-surface-container-lowest border-b border-border-subtle shrink-0">
      <div className="max-w-[1600px] mx-auto px-4 sm:px-8 h-full flex items-center justify-between gap-4">
        {/* Left: Brand & Mobile Toggle */}
        <div className="flex items-center gap-4">
          <button
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            className="md:hidden p-1.5 text-slate-600 hover:bg-slate-100 rounded-md focus:outline-none"
            aria-label="Toggle menu"
          >
            {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>

          <div
            onClick={() => onNavigate('dashboard')}
            className="flex items-center gap-3 cursor-pointer group select-none"
          >
            <div className="w-8 h-8 bg-primary flex items-center justify-center rounded-lg shadow-sm group-hover:bg-primary/90 transition-colors">
              <ShieldCheck className="w-4 h-4 text-on-primary" />
            </div>
            <div className="flex flex-col leading-none">
              <span className="text-lg font-bold tracking-tight text-on-surface uppercase">
                ProcureAI
              </span>
              <span className="text-[10px] text-slate-400 font-medium uppercase tracking-widest mt-0.5">
                Vendor Portal
              </span>
            </div>
          </div>
        </div>

        {/* Center: Search & Active Tender Context Switcher */}
        <div className="hidden lg:flex items-center gap-3 flex-1 max-w-xl mx-4">
          {/* Quick Search */}
          <button
            onClick={onOpenSearchModal}
            className="flex-1 flex items-center justify-between px-3.5 py-2 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-md text-xs text-slate-500 transition-colors text-left"
          >
            <div className="flex items-center gap-2">
              <Search className="w-4 h-4 text-slate-400" />
              <span>Search requirements, clauses, or documents...</span>
            </div>
            <kbd className="hidden xl:inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-mono bg-white border border-slate-300 rounded text-slate-500 shadow-2xs">
              ⌘K
            </kbd>
          </button>

          {/* Active Tender Quick Pill */}
            <div className="relative">
            <button
              onClick={() => setShowTenderDropdown(!showTenderDropdown)}
              className="flex items-center gap-2 px-3 py-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-md text-xs font-mono transition-colors"
            >
              <div className="w-2 h-2 rounded-full bg-blue-600 animate-pulse" />
              <span className="text-slate-800 font-bold max-w-[120px] truncate">
                {selectedTender.refNumber}
              </span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            </button>

            {showTenderDropdown && (
              <div className="absolute right-0 mt-2 w-80 bg-white border border-slate-200 rounded-xl shadow-xl p-2 z-50 animate-in fade-in zoom-in-95 duration-100">
                <div className="px-3 py-2 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                  Active Bidding Tenders ({allTenders.length})
                 </div>
                <div className="space-y-1">
                  {allTenders.map((t) => (
                    <button
                      key={t.id}
                      onClick={() => {
                        onSelectTender(t);
                        setShowTenderDropdown(false);
                      }}
                      className={`w-full text-left p-2.5 rounded-lg text-xs transition-colors flex items-start justify-between gap-2 ${
                        t.id === selectedTender.id ? 'bg-blue-50 text-blue-900 font-semibold' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div>
                        <div className="font-mono font-bold text-slate-900">{t.refNumber}</div>
                        <div className="text-slate-600 truncate max-w-[180px]">{t.title}</div>
                        <div className="text-[10px] text-slate-400 mt-0.5">{t.organization}</div>
                      </div>
                      <div className="text-right flex-shrink-0">
                        <span className="font-mono font-bold text-blue-600">{t.readinessScore}%</span>
                        <div className="text-[10px] text-slate-400">{t.deadlineDisplay.split(' ')[0]}</div>
                      </div>
                    </button>
                  ))}
           </div>
         </div>
            )}
          </div>
        </div>

        {/* Right: Actions, Notifications & Profile */}
        <div className="flex items-center gap-4 sm:gap-6">
          {/* Mobile Search Icon */}
          <button
            onClick={onOpenSearchModal}
            className="lg:hidden p-2 text-slate-600 hover:bg-slate-100 rounded-md"
            aria-label="Search"
          >
            <Search className="w-5 h-5" />
          </button>

          {/* Analyse Tender CTA */}
          <button
            onClick={onOpenAnalyseModal}
            className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary text-on-primary text-sm font-bold hover:bg-primary/90 transition-colors shadow-sm"
          >
            <Upload className="w-4 h-4" />
            <span>Analyse Tender</span>
          </button>

          {/* Notifications Drawer Toggle */}
           {!isRealTender && <div className="relative">
            <button
              onClick={() => setShowNotifications(!showNotifications)}
              className="p-2 text-slate-600 hover:bg-slate-100 rounded-md relative"
              aria-label="Notifications"
            >
              <Bell className="w-5 h-5" />
              <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-rose-500 rounded-full ring-2 ring-white" />
            </button>

            {showNotifications && (
              <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white border border-slate-200 rounded-xl shadow-xl p-3 z-50">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100 mb-2">
                  <span className="font-bold text-xs text-slate-900 uppercase">Urgent Procurement Alerts</span>
                  <span className="text-[10px] font-mono bg-rose-100 text-rose-700 px-2 py-0.5 rounded-full font-bold">
                    2 Action Items
                  </span>
                 </div>
                <div className="space-y-2">
                  <div
                    onClick={() => {
                      onNavigate('corrigendum');
                      setShowNotifications(false);
                    }}
                    className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs cursor-pointer hover:bg-amber-100 transition-colors"
                  >
                    <div className="flex items-center gap-1.5 text-amber-900 font-bold">
                      <AlertTriangle className="w-4 h-4 text-amber-600" />
                       <span>Corrigendum #2 Detected</span>
                     </div>
                    <p className="text-[11px] text-amber-800 mt-1">
                      GEM/2023/B/45892 turnover revised to ₹2.00 Cr. Turnover requirement shifted to FAIL.
                    </p>
                  </div>
                  <div
                    onClick={() => {
                      onNavigate('capability-passport');
                      setShowNotifications(false);
                    }}
                    className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs cursor-pointer hover:bg-rose-100 transition-colors"
                  >
                    <div className="flex items-center gap-1.5 text-rose-900 font-bold">
                      <AlertTriangle className="w-4 h-4 text-rose-600" />
                      <span>Document Expiring in 14 Days</span>
                    </div>
                    <p className="text-[11px] text-rose-800 mt-1">
                      GSTIN Certificate expires 15 Mar 2026. Update document in Capability Passport.
                    </p>
                  </div>
                </div>
              </div>
            )}
           </div>}

           {/* Profile Header (TechMinds Solutions / Avatar) */}
          <div className="relative">
            <button
              onClick={() => setShowProfileMenu(!showProfileMenu)}
              className="flex items-center gap-3 py-1 rounded-md hover:bg-slate-50 transition-colors text-left"
            >
              <div className="flex flex-col items-end leading-tight hidden sm:flex">
                <span className="text-xs font-semibold text-slate-700 underline">
                   {isRealTender ? 'Vendor organization' : VENDOR_PROFILE.companyName}
                </span>
                <span className="text-[10px] text-slate-400 uppercase font-mono">
                     {isRealTender ? 'Organization profile' : `GSTIN: ${VENDOR_PROFILE.gstin}`}
                </span>
              </div>
              <div className="w-8 h-8 rounded-full bg-slate-200 border border-slate-300 flex items-center justify-center text-xs font-bold text-slate-600">
                TM
              </div>
            </button>

            {showProfileMenu && (
              <div className="absolute right-0 mt-2 w-72 bg-white border border-slate-200 rounded-xl shadow-xl p-3 z-50">
                <div className="pb-3 border-b border-slate-100">
                   <div className="font-bold text-xs text-slate-900">{isRealTender ? 'Vendor organization' : VENDOR_PROFILE.companyName}</div>
                   {isRealTender ? <div className="text-[11px] text-slate-500 mt-0.5">Organization profile details are managed in Capability Passport.</div> : <>
                     <div className="text-[11px] text-slate-500 font-mono mt-0.5">GSTIN: {VENDOR_PROFILE.gstin}</div>
                     <div className="text-[11px] text-slate-500 font-mono">Udyam: {VENDOR_PROFILE.udyam}</div>
                     <div className="text-[10px] text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded inline-block mt-2 font-medium">{VENDOR_PROFILE.enterpriseType}</div>
                   </>}
                </div>
                <div className="pt-2 space-y-1 text-xs">
                  <button
                    onClick={() => {
                      onNavigate('capability-passport');
                      setShowProfileMenu(false);
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded hover:bg-slate-100 text-slate-700"
                  >
                    Capability Passport & KYC
                  </button>
                  <button
                    onClick={() => {
                      onNavigate('evidence-vault');
                      setShowProfileMenu(false);
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded hover:bg-slate-100 text-slate-700"
                  >
                    Evidence Vault ({allTenders.length} Active Bids)
                  </button>
                  <button
                    onClick={() => {
                      onNavigate('activity');
                      setShowProfileMenu(false);
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded hover:bg-slate-100 text-slate-700"
                  >
                    Audit & Activity Logs
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
