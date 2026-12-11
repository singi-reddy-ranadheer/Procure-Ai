import React, { useState } from 'react';
import { ActivityEvent, NavView } from '../../types';
import { ProvenanceTag } from '../common/ProvenanceTag';
import { DemoDataBadge } from '../common/DemoDataBadge';
import {
  History,
  ShieldCheck,
  Search,
  ArrowRight,
  Filter,
  CheckCircle2,
  Clock,
  Hash,
} from 'lucide-react';

interface ActivityAuditViewProps {
  logs: ActivityEvent[];
  onNavigate: (view: NavView) => void;
  /** True when the log contains demo fixture events rather than backend records. */
  demo?: boolean;
}

export const ActivityAuditView: React.FC<ActivityAuditViewProps> = ({
  logs,
  onNavigate,
  demo = false,
}) => {
  const [filterType, setFilterType] = useState<string>('ALL');
  const [searchTerm, setSearchTerm] = useState('');

  const filteredLogs = logs.filter((log) => {
    const matchType = filterType === 'ALL' || log.provenance === filterType;
    const matchSearch =
      log.action.toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.details.toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.affectedObject.toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.actor.toLowerCase().includes(searchTerm.toLowerCase());
    return matchType && matchSearch;
  });

  return (
    <div className="space-y-6 max-w-[1400px] mx-auto pb-16">
      {/* Header */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-xl font-bold font-mono text-slate-900">
              Activity & Provenance Log
            </h1>
            {demo ? (
              <DemoDataBadge label="DEMO FIXTURE EVENTS" />
            ) : (
              <span className="text-xs font-mono bg-slate-100 text-slate-700 px-2 py-0.5 rounded font-bold">
                Backend records
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Chronological provenance log for AI extractions, deterministic evaluations, vendor self-declarations, and corrigendum impacts. {demo ? 'Fixture entries are illustrative only and are not cryptographically hashed.' : 'Vendor entries are self-declarations; Government officer decisions are recorded on the Government portal audit chain.'}
          </p>
        </div>
      </div>

      {/* Search & Filter Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Search audit trail by actor, action, or document..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-black"
          />
        </div>

        <div className="flex items-center gap-2">
          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 outline-none"
          >
            <option value="ALL">All Provenance Types</option>
            <option value="VENDOR_VERIFIED">Vendor / Human Verified</option>
            <option value="AI_EXTRACTION">AI Extractions</option>
            <option value="RULE_ENGINE">Rule Evaluations</option>
            <option value="CORRIGENDUM">Corrigendum Updates</option>
            <option value="SYSTEM">System Ingestions</option>
          </select>
        </div>
      </div>

      {/* Chronological Timeline */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6">
        <div className="space-y-6 relative before:absolute before:inset-0 before:left-3.5 before:w-0.5 before:bg-slate-200">
          {filteredLogs.map((log) => (
            <div key={log.id} className="relative flex items-start gap-4 pl-8">
              {/* Timeline Dot */}
              <div className="absolute left-2 top-1.5 w-3.5 h-3.5 rounded-full bg-slate-900 border-2 border-white ring-2 ring-slate-200" />

              <div className="bg-slate-50 hover:bg-slate-100/70 p-4 rounded-xl border border-slate-200 flex-1 space-y-2 transition-colors">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <ProvenanceTag type={log.provenance} />
                    <span className="font-bold text-xs text-slate-900 font-mono">
                      {log.action}
                    </span>
                  </div>
                  <span className="text-[11px] font-mono text-slate-400">{log.timestamp}</span>
                </div>

                <p className="text-xs text-slate-700 leading-relaxed">{log.details}</p>

                {/* Audit Context Details */}
                <div className="pt-2 border-t border-slate-200/70 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-500">
                  <div>
                    <span className="text-slate-400">ACTOR: </span>
                    <strong className="text-slate-800">{log.actor}</strong>
                  </div>

                  <div>
                    <span className="text-slate-400">TARGET: </span>
                    <span className="text-slate-700">{log.affectedObject}</span>
                  </div>

                  {log.hash && (
                    <div className="text-[10px] text-slate-400 truncate max-w-[180px]">
                      {log.hash}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
