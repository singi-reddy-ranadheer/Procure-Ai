"use client";

import { FormEvent, useEffect, useState } from "react";
import { CheckCircle2, FileText, LoaderCircle, ShieldCheck, UploadCloud } from "lucide-react";

const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
type Tender = { id: string; title: string; documents: string[] };
type Document = { id: string; filename: string; sha256: string; state: string; pages: number };
type Evidence = { document: Document; evidence: { raw_value: string; normalized_value: { amount: string; currency: string }; page: number; bbox: number[]; confidence: number; extractor_version: string } | null; evaluation: { status: string; reason: string; actual: string; rule: { expected: string } } };

export default function Home() {
  const [title, setTitle] = useState("Hydraulic Pump Procurement / 2026");
  const [tender, setTender] = useState<Tender | null>(null);
  const [document, setDocument] = useState<Document | null>(null);
  const [evidence, setEvidence] = useState<Evidence | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("Create a tender to begin the evidence-first review.");

  async function createTender(event: FormEvent) {
    event.preventDefault(); setBusy(true); setMessage("Creating tender workspace...");
    const response = await fetch(`${API}/api/v1/tenders`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title }) });
    const data = await response.json(); setTender(data); setBusy(false); setMessage("Tender ready. Upload a PDF certificate to start processing.");
  }

  async function upload(file: File) {
    if (!tender) return; setBusy(true); setMessage("Hashing and storing the original document...");
    const form = new FormData(); form.append("file", file);
    const response = await fetch(`${API}/api/v1/tenders/${tender.id}/documents`, { method: "POST", body: form });
    if (!response.ok) { setMessage((await response.json()).detail || "Upload failed"); setBusy(false); return; }
    const data = await response.json(); setDocument(data); setMessage("Document stored. Queueing deterministic extraction...");
    const jobResponse = await fetch(`${API}/api/v1/tenders/${tender.id}/process`, { method: "POST" }); const job = await jobResponse.json();
    await poll(job.id); setBusy(false);
  }

  async function poll(jobId: string) {
    for (let attempt = 0; attempt < 30; attempt++) {
      const response = await fetch(`${API}/api/v1/jobs/${jobId}`); const job = await response.json();
      if (job.status === "COMPLETED") { setMessage("Validated. Every finding below links back to source evidence."); const result = await fetch(`${API}/api/v1/documents/${job.document_id}/evidence`); setEvidence(await result.json()); return; }
      if (job.status === "FAILED") { setMessage(job.error || "Processing failed"); return; }
      setMessage(`Processing document: ${job.status.toLowerCase()}...`); await new Promise(resolve => setTimeout(resolve, 250));
    }
    setMessage("Processing is taking longer than expected. Retry from the API job endpoint.");
  }

  return <main className="min-h-screen grid-lines">
    <header className="mx-auto flex max-w-7xl items-center justify-between px-6 py-7"><div><span className="text-xs font-bold uppercase tracking-[0.28em] text-signal">ProcureAI / evidence desk</span><h1 className="mt-2 font-display text-2xl">A decision layer for procurement teams.</h1></div><div className="rounded-full border border-ink/20 bg-paper/80 px-4 py-2 text-xs font-bold uppercase tracking-widest">Local deterministic mode</div></header>
    <section className="mx-auto max-w-7xl px-6 pb-16 pt-12"><div className="max-w-3xl"><p className="text-sm font-bold uppercase tracking-[0.22em] text-moss">Tender intake / 01</p><h2 className="mt-4 font-display text-5xl leading-[1.05] md:text-7xl">See the proof behind the pass.</h2><p className="mt-6 max-w-xl text-lg leading-8 text-ink/70">Upload one certificate, normalize its values, and inspect the exact page region used for an objective compliance decision.</p></div>
      <div className="mt-14 grid gap-8 lg:grid-cols-[0.8fr_1.2fr]">
        <div className="rounded-2xl border border-ink/15 bg-paper p-6 shadow-[8px_8px_0_#d8d7ce]"><div className="mb-8 flex items-center gap-3"><div className="rounded-full bg-ink p-2 text-paper"><ShieldCheck size={18}/></div><div><p className="font-bold">Start a review</p><p className="text-sm text-ink/60">One organization / officer workspace</p></div></div><form onSubmit={createTender}><label className="text-xs font-bold uppercase tracking-widest text-ink/60">Tender name</label><input className="mt-2 w-full border-b-2 border-ink/20 bg-transparent px-0 py-3 text-lg outline-none focus:border-signal" value={title} onChange={e => setTitle(e.target.value)} /><button disabled={busy} className="mt-7 flex w-full items-center justify-center gap-2 rounded-lg bg-ink px-4 py-3 font-bold text-paper disabled:opacity-50">{busy ? <LoaderCircle className="animate-spin" size={18}/> : <ShieldCheck size={18}/>} {tender ? "Tender created" : "Create tender"}</button></form>{tender && <label className="mt-5 flex cursor-pointer items-center justify-center gap-2 rounded-lg border-2 border-dashed border-moss/50 px-4 py-5 text-sm font-bold text-moss"><UploadCloud size={18}/> Upload CA_Certificate.pdf<input type="file" accept="application/pdf" className="hidden" onChange={e => e.target.files?.[0] && upload(e.target.files[0])}/></label>}<p className="mt-5 text-sm text-ink/60">{message}</p></div>
        <EvidencePanel evidence={evidence} document={document}/>
      </div>
    </section>
  </main>;
}

function EvidencePanel({ evidence, document }: { evidence: Evidence | null; document: Document | null }) {
  if (!evidence) return <div className="flex min-h-[390px] flex-col justify-between rounded-2xl bg-ink p-8 text-paper"><div><p className="text-xs font-bold uppercase tracking-[0.25em] text-signal">Evidence workspace / 02</p><h3 className="mt-5 max-w-lg font-display text-4xl leading-tight">A finding is only useful when its source is visible.</h3></div><div className="flex items-end justify-between border-t border-paper/20 pt-5 text-sm text-paper/60"><span>PDF page + bounding box</span><FileText size={32} strokeWidth={1}/></div></div>;
  const item = evidence.evidence; const passed = evidence.evaluation.status === "PASS";
  return <div className="rounded-2xl border border-ink/15 bg-white p-6"><div className="flex items-start justify-between"><div><p className="text-xs font-bold uppercase tracking-widest text-ink/50">Annual turnover / source finding</p><h3 className="mt-2 font-display text-3xl">{item?.raw_value || "No value extracted"}</h3></div><div className={`flex items-center gap-2 rounded-full px-3 py-2 text-sm font-bold ${passed ? "bg-moss/15 text-moss" : "bg-signal/15 text-signal"}`}><CheckCircle2 size={17}/>{evidence.evaluation.status}</div></div><div className="mt-6 grid gap-5 md:grid-cols-2"><div className="relative aspect-[0.74] overflow-hidden border border-ink/10 bg-[#fbfaf5] p-5 shadow-inner"><div className="absolute left-[13%] top-[25%] h-[14%] w-[68%] border-2 border-signal bg-signal/15"/><div className="text-[7px] leading-3 text-ink/40">CERTIFICATE OF ANNUAL TURNOVER<br/><br/>This is to certify that the entity has achieved<br/><br/><span className="font-bold text-ink">Rs. 1,42,00,000/-</span><br/><br/>For the purpose of tender evaluation.</div><span className="absolute bottom-2 right-3 text-[10px] text-ink/50">PAGE 1 / 1</span></div><div className="space-y-4 text-sm"><Info label="Normalized value" value={`${item?.normalized_value.amount || "-"} ${item?.normalized_value.currency || ""}`}/><Info label="Rule calculation" value={`${evidence.evaluation.actual} >= ${evidence.evaluation.rule.expected} → ${evidence.evaluation.status}`}/><Info label="Source geometry" value={item ? `Page ${item.page} / bbox [${item.bbox.join(", ")}]` : "Unavailable"}/><Info label="Provenance" value={item ? `${item.extractor_version} / confidence ${Math.round(item.confidence * 100)}%` : "Unavailable"}/><p className="border-t border-ink/10 pt-4 leading-6 text-ink/60">{evidence.evaluation.reason}</p></div></div><div className="mt-6 border-t border-ink/10 pt-4 text-xs text-ink/50">SHA-256: {evidence.document.sha256}</div></div>;
}
function Info({ label, value }: { label: string; value: string }) { return <div><p className="text-xs font-bold uppercase tracking-widest text-ink/45">{label}</p><p className="mt-1 font-medium">{value}</p></div>; }
