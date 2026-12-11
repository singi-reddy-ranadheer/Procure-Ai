import { useEffect, useMemo, useState } from 'react';
import type { MouseEvent as ReactMouseEvent } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { ReactFlow, Controls, Background, useNodesState, useEdgesState, MiniMap, NodeTypes } from '@xyflow/react';
import '@xyflow/react/dist/style.css';

import { mockForensicsData, ForensicNode, ForensicNodeData, BidderForensics } from '../../data/mockForensics';
import { EntityNode } from './EntityNode';
import { ForensicsDetailsPanel } from './ForensicsDetailsPanel';
import { DocumentViewer } from '../investigation/DocumentViewer';
import { apiErrorMessage, getEntityForensics } from '../../lib/api';
import { mapEntityForensics } from '../../lib/entityForensics';

const nodeTypes: NodeTypes = { forensicNode: EntityNode };

export function EntityForensicsWorkspace() {
  const { tenderId } = useParams<{ tenderId?: string }>();
  const [searchParams] = useSearchParams();
  return tenderId ? <RealForensics tenderId={tenderId} /> : <ForensicsCanvas datasets={mockForensicsData} demo initialBidderId={searchParams.get('bidderId') || undefined} />;
}

function RealForensics({ tenderId }: { tenderId: string }) {
  const [data, setData] = useState<BidderForensics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError(null);
    getEntityForensics(tenderId, controller.signal)
      .then(payload => setData(mapEntityForensics(tenderId, payload)))
      .catch(caught => {
        if (caught instanceof DOMException && caught.name === 'AbortError') return;
        setError(apiErrorMessage(caught));
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [tenderId, retry]);

  if (loading) return <ForensicsState title="Loading entity evidence" detail="Comparing identifiers across uploaded documents…" />;
  if (error) return <ForensicsState title="Unable to load entity forensics" detail={error} error onRetry={() => setRetry(value => value + 1)} />;
  if (!data || data.nodes.length <= 1) return <ForensicsState title="No identifier evidence" detail="No PAN, GSTIN, Udyam, or bidder-name evidence was extracted for this tender." />;
  return <ForensicsCanvas datasets={[data]} />;
}

function ForensicsCanvas({ datasets, demo = false, initialBidderId }: { datasets: BidderForensics[]; demo?: boolean; initialBidderId?: string }) {
  const [selectedBidderId, setSelectedBidderId] = useState<string>(initialBidderId || datasets[0]?.bidderId || '');
  const [selectedNodeData, setSelectedNodeData] = useState<ForensicNodeData | null>(null);
  const bidderData = useMemo(() => datasets.find(item => item.bidderId === selectedBidderId) || datasets[0], [datasets, selectedBidderId]);
  const [nodes, setNodes, onNodesChange] = useNodesState(bidderData?.nodes || []);
  const [edges, setEdges, onEdgesChange] = useEdgesState(bidderData?.edges || []);

  useEffect(() => {
    if (!bidderData) return;
    setNodes(bidderData.nodes); setEdges(bidderData.edges);
    setSelectedNodeData(bidderData.nodes.find(node => node.data.status !== 'MATCH' || node.data.evidence)?.data || bidderData.nodes[0]?.data || null);
  }, [bidderData, setNodes, setEdges]);

  if (!bidderData) return <ForensicsState title="No entity graph" detail="No entity data is available." />;
  const onNodeClick = (_event: ReactMouseEvent, node: ForensicNode) => setSelectedNodeData(node.data);
  return <div className="flex-1 flex overflow-hidden bg-border-subtle gap-panel-gap p-panel-gap h-full">
    <section className="w-[240px] bg-surface-container-lowest flex flex-col h-full rounded shadow-sm border border-border-subtle overflow-hidden">
      <div className="p-4 border-b border-border-subtle bg-surface-muted"><div className="flex items-center gap-2 flex-wrap"><h2 className="font-section-title text-section-title text-on-surface">Target Entities</h2>{demo && <span className="rounded bg-status-review/10 px-1.5 py-0.5 font-label-caps text-[10px] text-status-review">DEMO DATA</span>}</div><p className="font-metadata text-metadata text-on-surface-variant mt-1">{demo ? 'Fixture evidence — use the Processing Center for real intake' : 'Uploaded-document evidence'}</p></div>
      <div className="flex-1 overflow-y-auto custom-scrollbar">{datasets.map(item => <button key={item.bidderId} onClick={() => setSelectedBidderId(item.bidderId)} className={`w-full text-left px-4 py-3 border-b border-border-subtle transition-colors hover:bg-surface-muted ${selectedBidderId === item.bidderId ? 'bg-surface-variant/50 border-l-4 border-l-primary' : 'border-l-4 border-l-transparent'}`}><div className="font-body-md text-body-md text-on-surface font-medium truncate">{item.name}</div><div className="font-metadata text-metadata text-on-surface-variant mt-1 flex gap-2"><span>{item.nodes.length} Nodes</span>{item.nodes.some(node => node.data.status === 'CRITICAL_INCONSISTENCY') && <span className="text-error font-bold">• Issues Detected</span>}</div></button>)}</div>
    </section>
    <section className="flex-1 bg-surface-container-lowest rounded shadow-sm border border-border-subtle overflow-hidden flex flex-col relative"><div className="absolute top-4 left-4 z-10 bg-surface-container/80 backdrop-blur-sm px-3 py-1.5 rounded border border-border-subtle pointer-events-none"><h3 className="font-section-title text-section-title text-on-surface">{bidderData.name}</h3><p className="font-metadata text-metadata text-on-surface-variant">Entity Relationship Graph</p></div><ReactFlow nodes={nodes} edges={edges} onNodesChange={onNodesChange} onEdgesChange={onEdgesChange} onNodeClick={onNodeClick} nodeTypes={nodeTypes} fitView fitViewOptions={{ padding: 0.2 }} minZoom={0.5} maxZoom={1.5}><Background color="#cbd5e1" gap={16} /><Controls className="!bg-surface-container-lowest !border-border-subtle !shadow-sm" /><MiniMap className="!bg-surface-container-lowest !border-border-subtle" maskColor="rgba(248, 250, 252, 0.6)" nodeColor={node => node.data.status === 'CRITICAL_INCONSISTENCY' ? '#ef4444' : node.data.status === 'REVIEW' ? '#f59e0b' : '#475569'} /></ReactFlow></section>
    <section className="w-[450px] bg-surface-container-lowest rounded shadow-sm border border-border-subtle flex flex-col overflow-hidden">{selectedNodeData ? <><ForensicsDetailsPanel nodeData={selectedNodeData} /><DocumentViewer evidence={selectedNodeData.evidence} documentId={selectedNodeData.evidence?.sourceDocumentId} pageNumber={selectedNodeData.evidence?.pageNumber} /></> : <div className="flex-1 flex items-center justify-center p-8 text-center text-on-surface-variant">Select a node in the entity graph to view forensic details and source evidence.</div>}</section>
  </div>;
}

function ForensicsState({ title, detail, error = false, onRetry }: { title: string; detail: string; error?: boolean; onRetry?: () => void }) {
  return <div className="flex-1 flex items-center justify-center bg-border-subtle p-8"><div className={`max-w-md rounded border p-6 bg-surface-container-lowest shadow-sm ${error ? 'border-error/40' : 'border-border-subtle'}`}><h2 className="font-section-title text-section-title text-on-surface">{title}</h2><p className="mt-2 font-body-md text-body-md text-on-surface-variant">{detail}</p>{onRetry && <button onClick={onRetry} className="mt-4 rounded bg-primary px-3 py-2 text-sm font-semibold text-on-primary">Retry</button>}</div></div>;
}
