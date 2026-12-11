import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ColumnDef,
  createColumnHelper, 
  flexRender, 
  getCoreRowModel, 
  useReactTable 
} from '@tanstack/react-table';
import { mockTender } from '../../data/mock';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { Finding, Requirement } from '../../types';
import { apiErrorMessage, getSharedTenderProjection, type SharedTenderProjection } from '../../lib/api';

const columnHelper = createColumnHelper<Requirement>();

export function ComplianceMatrix() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const sharedTenderId = searchParams.get('tenderId');
  const [shared, setShared] = useState<SharedTenderProjection | null>(null);
  const [sharedError, setSharedError] = useState<string | null>(null);
  const [sharedLoading, setSharedLoading] = useState(Boolean(sharedTenderId));
  const [sharedReload, setSharedReload] = useState(0);

  useEffect(() => {
    if (!sharedTenderId) return;
    const controller = new AbortController();
    setSharedLoading(true); setSharedError(null);
    getSharedTenderProjection(sharedTenderId, controller.signal).then(setShared).catch(error => {
      if (!(error instanceof DOMException && error.name === 'AbortError')) setSharedError(apiErrorMessage(error));
    }).finally(() => setSharedLoading(false));
    return () => controller.abort();
  }, [sharedTenderId, sharedReload]);

  if (sharedTenderId && sharedLoading) return <div className="flex-1 p-container-padding bg-background"><div className="rounded border border-border-subtle bg-surface-container-lowest p-6 text-sm text-on-surface-variant">Loading shared tender projection...</div></div>;
  if (sharedTenderId && sharedError) return <div className="flex-1 p-container-padding bg-background"><div className="rounded border border-status-fail/30 bg-status-fail/10 p-6 text-sm text-status-fail"><strong>Shared tender unavailable.</strong> {sharedError}<div><button onClick={() => setSharedReload(value => value + 1)} className="mt-3 rounded bg-primary px-3 py-2 text-xs font-semibold text-on-primary">Retry</button></div></div></div>;
  if (shared) return <SharedTenderMatrix projection={shared} />;
  const tender = mockTender;

  const getFinding = (reqId: string, bidderId: string): Finding | undefined => {
    return tender.findings.find(f => f.requirementId === reqId && f.bidderId === bidderId);
  };

  const passCount = tender.findings.filter(f => f.status === 'PASS').length;
  const reviewCount = tender.findings.filter(f => f.status === 'REVIEW').length;
  const failCount = tender.findings.filter(f => f.status === 'FAIL').length;

  const columns = useMemo(() => {
    const cols: ColumnDef<Requirement, unknown>[] = [
      columnHelper.accessor('title', {
        id: 'requirement',
        header: 'Compliance Requirement',
        cell: info => <span className="font-medium">{info.getValue()}</span>,
        meta: { sticky: true }
      })
    ];

    tender.bidders.forEach(bidder => {
      cols.push(
        columnHelper.display({
          id: bidder.id,
          header: () => (
            <div className="flex items-center gap-2">
              <div className={`w-2 h-2 rounded-full ${
                bidder.overallStatus === 'PASS' ? 'bg-status-pass' :
                bidder.overallStatus === 'FAIL' ? 'bg-status-fail' : 'bg-status-review'
              }`} />
              {bidder.name}
            </div>
          ),
          cell: info => {
            const req = info.row.original;
            const finding = getFinding(req.id, bidder.id);
            return finding ? (
              <StatusBadge status={finding.status} />
            ) : (
              <span className="text-on-surface-variant italic text-xs">Processing...</span>
            );
          }
        })
      );
    });

    return cols;
  }, [tender]);

  const table = useReactTable({
    data: tender.requirements,
    columns,
    getCoreRowModel: getCoreRowModel(),
  });

  return (
    <div className="flex-1 p-container-padding flex flex-col bg-background h-full overflow-hidden">
      {/* Page Header */}
      <div className="mb-6 flex justify-between items-end flex-shrink-0">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2 py-0.5 rounded bg-surface-container text-on-surface-variant font-label-caps text-label-caps uppercase border border-border-subtle">
              Tender Matrix
            </span>
            <span className="font-metadata text-metadata text-on-surface-variant">
              Ref: {tender.reference}
            </span>
            <span className="rounded bg-status-review/10 px-2 py-0.5 font-label-caps text-[10px] text-status-review">DEMO DATA</span>
          </div>
          <h2 className="font-section-title text-section-title text-on-surface tracking-tight">
            {tender.title}
          </h2>
        </div>
      </div>

      {/* Matrix Container */}
      <div className="flex-1 bg-surface-container-lowest border border-border-subtle rounded-lg flex flex-col shadow-sm overflow-hidden">
        <div className="overflow-auto flex-1 custom-scrollbar">
          <table className="w-full text-left border-collapse min-w-max">
            <thead className="sticky top-0 bg-surface-muted border-b border-border-subtle z-10 shadow-[0_1px_0_0_#E2E8F0]">
              {table.getHeaderGroups().map(headerGroup => (
                <tr key={headerGroup.id}>
                  {headerGroup.headers.map(header => (
                    <th 
                      key={header.id}
                      scope="col"
                      className={`px-table-cell-x py-table-cell-y font-data-tabular text-data-tabular font-semibold border-r border-border-subtle bg-surface-muted
                        ${header.column.columnDef.meta?.sticky ? 'sticky left-0 z-20 text-on-surface-variant shadow-[1px_0_0_0_#E2E8F0] min-w-[280px]' : 'text-on-surface min-w-[180px]'}
                      `}
                    >
                      {flexRender(
                        header.column.columnDef.header,
                        header.getContext()
                      )}
                    </th>
                  ))}
                </tr>
              ))}
            </thead>
            <tbody className="divide-y divide-border-subtle font-body-sm text-body-sm bg-surface-container-lowest">
              {table.getRowModel().rows.map(row => (
                <tr key={row.id} className="hover:bg-surface-muted transition-colors group">
                  {row.getVisibleCells().map(cell => {
                    const isSticky = cell.column.columnDef.meta?.sticky;
                    const isInteractive = !isSticky;
                    const reqId = row.original.id;
                    const bidderId = cell.column.id; // bidder id is used as column id
                    
                    return (
                      <td 
                        key={cell.id}
                        onClick={() => {
                          if (isInteractive && getFinding(reqId, bidderId)) {
                            navigate(`/investigate/${tender.id}/${reqId}/${bidderId}`);
                          }
                        }}
                        className={`px-table-cell-x py-table-cell-y border-r border-border-subtle 
                          ${isSticky ? 'sticky left-0 bg-surface-container-lowest group-hover:bg-surface-muted text-on-surface font-medium' : 'cursor-pointer hover:bg-surface-variant/50 transition-colors'}
                        `}
                      >
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Table Footer / Summary */}
        <div className="border-t border-border-subtle bg-surface-muted px-4 py-3 flex justify-between items-center text-sm flex-shrink-0">
          <span className="font-metadata text-metadata text-on-surface-variant">
            Showing {tender.requirements.length} requirements across {tender.bidders.length} bidders.
          </span>
          <div className="flex gap-4 font-metadata text-metadata">
            <span className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-status-pass" /> Pass: {passCount}</span>
            <span className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-status-review" /> Review: {reviewCount}</span>
            <span className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-status-fail" /> Fail: {failCount}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function SharedTenderMatrix({ projection }: { projection: SharedTenderProjection }) {
  return <div className="flex-1 p-container-padding flex flex-col bg-background h-full overflow-hidden"><div className="mb-6 flex flex-col gap-2"><div className="flex flex-wrap items-center gap-2"><span className="px-2 py-0.5 rounded bg-status-pass/10 text-status-pass font-label-caps text-label-caps border border-status-pass/20">SHARED LIVE TENDER</span><span className="font-metadata text-metadata text-on-surface-variant">Tender ID: {projection.government_tender.id}</span><span className="font-metadata text-metadata text-on-surface-variant">Version {projection.government_tender.version || '1.0'}</span><span className="font-metadata text-metadata text-on-surface-variant">{projection.government_tender.status || 'UPLOADED'}</span></div><h2 className="font-section-title text-section-title text-on-surface">{projection.government_tender.title}</h2><p className="text-sm text-on-surface-variant">Read-only vendor evaluation projections linked to this Government tender. Refresh this view after Vendor corrigendum processing.</p></div><div className="grid gap-4 md:grid-cols-2">{projection.vendor_links.length ? projection.vendor_links.map(link => <section key={link.vendor_tender_id} className="rounded border border-border-subtle bg-surface-container-lowest p-5 shadow-sm"><div className="flex items-center justify-between"><div><h3 className="font-semibold text-on-surface">{link.title}</h3><p className="text-xs text-on-surface-variant mt-1">Vendor tender {link.vendor_tender_id} · v{link.version}</p></div><span className="rounded-full bg-status-pass/10 text-status-pass px-2 py-1 text-xs font-bold">{link.lifecycle}</span></div><p className="mt-4 text-sm text-on-surface-variant">{link.requirement_count} requirements evaluated</p><div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">{['PASS', 'MISSING', 'REVIEW', 'EXPIRED', 'CONFLICT', 'NOT_APPLICABLE'].map(status => <div key={status} className="rounded bg-surface-muted p-2"><div className="font-bold text-on-surface">{link.evaluation_counts[status] || 0}</div><div className="text-[10px] text-on-surface-variant">{status}</div></div>)}</div></section>) : <div className="rounded border border-border-subtle bg-surface-container-lowest p-6 text-sm text-on-surface-variant">No Vendor tender is linked to this Government tender yet.</div>}</div></div>;
}
