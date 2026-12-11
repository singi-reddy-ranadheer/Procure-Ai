import { useState } from "react";
import { useLocation } from "react-router-dom";
import { Smartphone, QrCode, X, Check } from "lucide-react";

/**
 * The app bar shows the active tender/module context so navigating between
 * workspaces never loses track of which tender is open.
 */
function routeContext(pathname: string): string {
  const segments = pathname.split("/").filter(Boolean);
  if (segments[0] === "investigate" && segments[1]) return `Tender ${segments[1]}`;
  if (segments[0] === "audit" && segments[1]) return `Tender ${segments[1]}`;
  if (segments[0] === "forensics" && segments[1]) return `Tender ${segments[1]}`;
  switch (segments[0]) {
    case "tenders": return "Tender compliance matrix";
    case "forensics": return "Entity forensics — demo fixtures";
    case "processing": return "Tender intake";
    case "audit": return "Corrigendum & audit trail";
    case "network": return "Network & TCP Protocol Inspector";
    default: return "Investigation workspace";
  }
}

export function TopAppBar() {
  const location = useLocation();
  const context = routeContext(location.pathname);
  const [showMobileModal, setShowMobileModal] = useState(false);
  const [copied, setCopied] = useState(false);

  const localIp = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
    ? '192.168.1.15'
    : window.location.hostname;
  const mobileUrl = `http://${localIp}:3000`;

  const copyUrl = () => {
    navigator.clipboard.writeText(mobileUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <>
      <header className="fixed w-[calc(100%-16rem)] ml-64 top-0 flex justify-between items-center h-16 px-6 bg-surface-container-lowest border-b border-border-subtle z-40">
        <div className="flex items-center gap-3 min-w-0">
          <span className="px-2 py-0.5 rounded-lg bg-primary/10 text-primary font-label-caps text-label-caps uppercase border border-primary/20 whitespace-nowrap">
            Government Portal
          </span>
          <span className="px-2 py-0.5 rounded bg-surface-container text-on-surface-variant font-label-caps text-label-caps uppercase border border-border-subtle whitespace-nowrap">
            Context
          </span>
          <span className="font-body-sm text-body-sm text-on-surface truncate" title={context}>
            {context}
          </span>
        </div>

        <button
          onClick={() => setShowMobileModal(true)}
          className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-primary/30 bg-primary/10 text-primary text-xs font-semibold hover:bg-primary/20 transition-all"
        >
          <Smartphone className="w-4 h-4" />
          <span>Connect Phone (CN Demo)</span>
        </button>
      </header>

      {showMobileModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-xl border border-border-subtle bg-surface-container-lowest p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="rounded-lg bg-primary p-2 text-on-primary">
                  <Smartphone className="h-5 w-5" />
                </div>
                <h3 className="font-section-title text-section-title text-on-surface">Mobile Access (CN Multi-User)</h3>
              </div>
              <button onClick={() => setShowMobileModal(false)} className="rounded p-1 hover:bg-surface-muted text-on-surface-variant">
                <X className="h-5 w-5" />
              </button>
            </div>

            <p className="text-sm text-on-surface-variant leading-relaxed">
              Connect your phone to the same Wi-Fi network as your laptop to test concurrent multi-user HTTP/TCP interaction live!
            </p>

            <div className="rounded-lg border border-border-subtle bg-surface-container p-4 flex flex-col items-center justify-center space-y-3">
              <div className="p-3 bg-white rounded-lg shadow-sm">
                <QrCode className="w-32 h-32 text-slate-900" />
              </div>
              <p className="text-xs font-mono text-on-surface font-semibold">{mobileUrl}</p>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={copyUrl}
                className="flex-1 flex items-center justify-center gap-2 rounded bg-primary px-4 py-2.5 text-sm font-semibold text-on-primary hover:opacity-90"
              >
                {copied ? <Check className="h-4 w-4" /> : <QrCode className="h-4 w-4" />}
                {copied ? 'Copied URL!' : 'Copy Mobile URL'}
              </button>
              <button
                onClick={() => setShowMobileModal(false)}
                className="rounded border border-border-subtle px-4 py-2.5 text-sm font-semibold text-on-surface hover:bg-surface-muted"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
