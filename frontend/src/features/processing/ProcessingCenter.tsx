import { FormEvent, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LoaderCircle, Plus, ShieldCheck } from 'lucide-react';
import { apiErrorMessage, createTender } from '../../lib/api';

export function ProcessingCenter() {
  const navigate = useNavigate();
  const [title, setTitle] = useState('Hydraulic Pump Procurement / 2026');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true); setError(null);
    try {
      const tender = await createTender(title);
      sessionStorage.setItem('procureai.activeTenderId', tender.id);
      navigate(`/investigate/${tender.id}/annual_turnover/bidder`);
    } catch (caught) {
      setError(apiErrorMessage(caught)); setBusy(false);
    }
  }

  return <section className="flex-1 overflow-auto bg-background p-8">
    <div className="mx-auto max-w-2xl rounded border border-border-subtle bg-surface-container-lowest p-8 shadow-sm">
      <div className="flex items-center gap-3"><div className="rounded-full bg-primary p-2 text-on-primary"><ShieldCheck className="h-5 w-5" /></div><div><p className="font-label-caps text-label-caps text-on-surface-variant">Real intake</p><h1 className="font-page-title text-page-title text-on-surface">Process a new tender document</h1></div></div>
      <p className="mt-5 max-w-xl font-body-md text-body-md text-on-surface-variant">Create a live tender workspace, upload the sample RFP, and let the AI evidence pipeline extract and evaluate eligibility. Seeded matrix and forensics views remain explicitly labeled as demo data.</p>
      <form onSubmit={submit} className="mt-8 space-y-4"><label className="block font-label-caps text-label-caps text-on-surface-variant">Tender name<input required minLength={1} maxLength={240} value={title} onChange={event => setTitle(event.target.value)} className="mt-2 block w-full rounded border border-border-subtle bg-surface-container px-3 py-3 text-on-surface outline-none focus:border-primary" /></label><button disabled={busy} className="flex items-center gap-2 rounded bg-primary px-4 py-3 font-body-md text-body-md font-medium text-on-primary disabled:opacity-50">{busy ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />} Create tender workspace</button></form>
      {error && <p role="alert" className="mt-4 text-sm text-status-fail">{error}</p>}
    </div>
  </section>;
}
