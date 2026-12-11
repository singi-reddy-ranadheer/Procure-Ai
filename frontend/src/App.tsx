/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { WorkspaceLayout } from './components/layout/WorkspaceLayout';

/**
 * Route modules are lazy-loaded so the PDF viewer (react-pdf) and graph
 * (@xyflow/react) bundles are only fetched when their workspace is opened.
 */
const ComplianceMatrix = lazy(() => import('./features/matrix/ComplianceMatrix').then(m => ({ default: m.ComplianceMatrix })));
const InvestigationWorkspace = lazy(() => import('./features/investigation/InvestigationWorkspace').then(m => ({ default: m.InvestigationWorkspace })));
const EntityForensicsWorkspace = lazy(() => import('./features/forensics/EntityForensicsWorkspace').then(m => ({ default: m.EntityForensicsWorkspace })));
const ProcessingCenter = lazy(() => import('./features/processing/ProcessingCenter').then(m => ({ default: m.ProcessingCenter })));
const CorrigendumWorkspace = lazy(() => import('./features/audit/CorrigendumWorkspace').then(m => ({ default: m.CorrigendumWorkspace })));
const NetworkInspectorWorkspace = lazy(() => import('./features/network/NetworkInspectorWorkspace').then(m => ({ default: m.NetworkInspectorWorkspace })));
const IntroDemo = lazy(() => import('./features/demo/IntroDemo').then(m => ({ default: m.IntroDemo })));

function RouteFallback() {
  return (
    <div className="flex-1 flex items-center justify-center p-8">
      <p className="font-body-md text-body-md text-on-surface-variant">Loading workspace module…</p>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          <Route path="/demo" element={<IntroDemo />} />
          <Route element={<WorkspaceLayout />}>
            <Route path="/" element={<Navigate to="/processing" replace />} />
            <Route path="/tenders" element={<ComplianceMatrix />} />
            <Route path="/investigate/:tenderId/:reqId/:bidderId" element={<InvestigationWorkspace />} />
            <Route path="/forensics" element={<EntityForensicsWorkspace />} />
            <Route path="/forensics/:tenderId" element={<EntityForensicsWorkspace />} />
            <Route path="/processing" element={<ProcessingCenter />} />
            <Route path="/network" element={<NetworkInspectorWorkspace />} />
            <Route path="/audit" element={<CorrigendumWorkspace />} />
            <Route path="/audit/:tenderId" element={<CorrigendumWorkspace />} />
            <Route path="*" element={<div className="p-8 font-body-md text-body-md text-on-surface-variant">Page not found. Use the sidebar to open a working module.</div>} />
          </Route>
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
