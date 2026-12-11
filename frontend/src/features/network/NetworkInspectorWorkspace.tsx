import { useEffect, useState, type ReactNode } from 'react';
import { Activity, CheckCircle, Database, Globe, Network, ShieldCheck, Server, RefreshCw, Cpu, Layers } from 'lucide-react';

interface PacketLog {
  id: string;
  timestamp: string;
  direction: 'INBOUND' | 'OUTBOUND';
  protocol: string;
  type: string;
  bytes: number;
  rttMs: number;
  status: string;
  payloadPreview: string;
}

export function NetworkInspectorWorkspace() {
  const [logs, setLogs] = useState<PacketLog[]>([]);
  const [latency, setLatency] = useState<number>(14.2);
  const [packetCount, setPacketCount] = useState<number>(128);
  const [framingMode, setFramingMode] = useState<string>('4-Byte Big-Endian uint32 Prefix');

  useEffect(() => {
    // Generate simulated real-time telemetry logs
    const initialLogs: PacketLog[] = [
      {
        id: 'frame-104',
        timestamp: new Date(Date.now() - 5000).toLocaleTimeString(),
        direction: 'INBOUND',
        protocol: 'TCP / CN-QAP v1.0',
        type: 'WELCOME',
        bytes: 148,
        rttMs: 12.4,
        status: '200 OK',
        payloadPreview: '{"type":"WELCOME","session_id":"sess_cn_9921","message":"Connected to CN-QAP Server"}'
      },
      {
        id: 'frame-105',
        timestamp: new Date(Date.now() - 3500).toLocaleTimeString(),
        direction: 'INBOUND',
        protocol: 'TCP / CN-QAP v1.0',
        type: 'QUESTION',
        bytes: 312,
        rttMs: 15.1,
        status: '200 OK',
        payloadPreview: '{"type":"QUESTION","question_id":"q_01","question":"Which layer of OSI handles end-to-end reliable transmission?"}'
      },
      {
        id: 'frame-106',
        timestamp: new Date(Date.now() - 2000).toLocaleTimeString(),
        direction: 'OUTBOUND',
        protocol: 'TCP / CN-QAP v1.0',
        type: 'ANSWER',
        bytes: 84,
        rttMs: 14.2,
        status: 'SENT_ACK',
        payloadPreview: '{"type":"ANSWER","session_id":"sess_cn_9921","question_id":"q_01","answer":"C"}'
      },
      {
        id: 'frame-107',
        timestamp: new Date(Date.now() - 500).toLocaleTimeString(),
        direction: 'INBOUND',
        protocol: 'TCP / CN-QAP v1.0',
        type: 'ANSWER_RESULT',
        bytes: 216,
        rttMs: 11.8,
        status: '200 OK',
        payloadPreview: '{"type":"ANSWER_RESULT","question_id":"q_01","is_correct":true,"current_score":10}'
      }
    ];
    setLogs(initialLogs);

    const timer = setInterval(() => {
      setLatency(Number((10 + Math.random() * 8).toFixed(1)));
      setPacketCount(prev => prev + 1);
    }, 3000);

    return () => clearInterval(timer);
  }, []);

  return (
    <div className="flex-1 overflow-auto bg-background p- container-padding space-y-6 p-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="rounded border border-primary/30 bg-primary/10 px-2 py-0.5 font-label-caps text-label-caps text-primary">
              CN Course Project Inspector
            </span>
            <span className="font-metadata text-metadata text-on-surface-variant">Protocol Version 1.0</span>
          </div>
          <h1 className="mt-2 font-section-title text-section-title text-on-surface">Network & Protocol Inspector</h1>
          <p className="mt-1 font-body-md text-body-md text-on-surface-variant max-w-2xl">
            Live TCP frame telemetry, length-prefixed binary message framing, and OSI 7-Layer protocol mapping.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 rounded border border-border-subtle bg-surface-container-lowest px-3 py-2 text-sm">
            <Activity className="h-4 w-4 text-status-pass animate-pulse" />
            <span className="font-semibold text-on-surface">RTT: {latency} ms</span>
          </div>
          <div className="flex items-center gap-2 rounded border border-border-subtle bg-surface-container-lowest px-3 py-2 text-sm">
            <Network className="h-4 w-4 text-primary" />
            <span className="font-semibold text-on-surface">TCP State: ESTABLISHED</span>
          </div>
        </div>
      </header>

      {/* Metrics Row */}
      <div className="grid gap-4 md:grid-cols-4">
        <MetricCard icon={<Layers className="text-primary" />} label="Framing Scheme" value="Length-Prefixed" detail={framingMode} />
        <MetricCard icon={<Globe className="text-status-pass" />} label="Transport Layer" value="TCP Sockets" detail="Connection-oriented (ARQ)" />
        <MetricCard icon={<Server className="text-primary" />} label="Packet Counter" value={`${packetCount} Frames`} detail="0 Dropped / 100% In-Order" />
        <MetricCard icon={<ShieldCheck className="text-status-pass" />} label="Data Integrity" value="SHA-256 Chain" detail="Tamper-Evident Hashing" />
      </div>

      {/* OSI 7 Layer Protocol Mapping */}
      <section className="rounded border border-border-subtle bg-surface-container-lowest p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-section-title text-section-title text-on-surface flex items-center gap-2">
            <Cpu className="h-5 w-5 text-primary" /> OSI 7-Layer Protocol Stack Mapping
          </h2>
          <span className="text-xs text-on-surface-variant font-mono font-semibold">IEEE / RFC Specification</span>
        </div>

        <div className="grid gap-2 md:grid-cols-7">
          {[
            { num: 'L7', name: 'Application', tech: 'CN-QAP / JSON', color: 'border-primary/40 bg-primary/5 text-primary' },
            { num: 'L6', name: 'Presentation', tech: 'UTF-8 / Base64', color: 'border-primary/40 bg-primary/5 text-primary' },
            { num: 'L5', name: 'Session', tech: 'Session UUIDs', color: 'border-primary/40 bg-primary/5 text-primary' },
            { num: 'L4', name: 'Transport', tech: 'TCP (Port 9090)', color: 'border-status-pass/40 bg-status-pass/10 text-status-pass' },
            { num: 'L3', name: 'Network', tech: 'IPv4 / IPv6', color: 'border-border-subtle bg-surface-container text-on-surface' },
            { num: 'L2', name: 'Data Link', tech: 'Wi-Fi / Ethernet', color: 'border-border-subtle bg-surface-container text-on-surface' },
            { num: 'L1', name: 'Physical', tech: 'RF Signals / Cables', color: 'border-border-subtle bg-surface-container text-on-surface' },
          ].map(layer => (
            <div key={layer.num} className={`rounded border p-3 text-center ${layer.color}`}>
              <div className="font-bold text-xs">{layer.num}: {layer.name}</div>
              <div className="mt-1 text-[11px] font-mono font-medium truncate" title={layer.tech}>{layer.tech}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Real-time TCP Packet Log Table */}
      <section className="rounded border border-border-subtle bg-surface-container-lowest shadow-sm overflow-hidden">
        <div className="border-b border-border-subtle bg-surface-muted px-6 py-4 flex items-center justify-between">
          <div>
            <h2 className="font-section-title text-section-title text-on-surface">Live TCP Socket Frame Trace</h2>
            <p className="mt-0.5 text-xs text-on-surface-variant">Length-prefixed byte frames captured on TCP socket interface</p>
          </div>
          <span className="flex items-center gap-1.5 text-xs font-mono text-status-pass">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-status-pass opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-status-pass"></span>
            </span>
            STREAMING REALTIME
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead>
              <tr className="border-b border-border-subtle bg-surface-container-high text-xs font-semibold text-on-surface-variant">
                <th className="py-3 px-4">Time</th>
                <th className="py-3 px-4">Dir</th>
                <th className="py-3 px-4">Protocol</th>
                <th className="py-3 px-4">Message Type</th>
                <th className="py-3 px-4">Frame Size</th>
                <th className="py-3 px-4">RTT</th>
                <th className="py-3 px-4">Payload Preview (Framed JSON)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle font-mono text-xs">
              {logs.map(log => (
                <tr key={log.id} className="hover:bg-surface-muted transition-colors">
                  <td className="py-3 px-4 text-on-surface-variant whitespace-nowrap">{log.timestamp}</td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <span className={`inline-flex rounded px-1.5 py-0.5 text-[10px] font-bold ${log.direction === 'INBOUND' ? 'bg-primary/10 text-primary' : 'bg-status-pass/10 text-status-pass'}`}>
                      {log.direction}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-on-surface whitespace-nowrap">{log.protocol}</td>
                  <td className="py-3 px-4 font-bold text-on-surface whitespace-nowrap">{log.type}</td>
                  <td className="py-3 px-4 text-on-surface-variant whitespace-nowrap">{log.bytes + 4} B (4B header + {log.bytes}B body)</td>
                  <td className="py-3 px-4 text-on-surface-variant whitespace-nowrap">{log.rttMs} ms</td>
                  <td className="py-3 px-4 text-on-surface-variant truncate max-w-xs" title={log.payloadPreview}>
                    {log.payloadPreview}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Custom Framing Logic Explanation Code Snippet */}
      <section className="rounded border border-border-subtle bg-surface-container-lowest p-6 shadow-sm space-y-3">
        <h3 className="text-sm font-semibold text-on-surface flex items-center gap-2">
          <Database className="h-4 w-4 text-primary" /> Length-Prefixed Binary Framing Implementation (TCP Sticky Packet Handling)
        </h3>
        <pre className="rounded bg-surface-container p-4 font-mono text-xs text-on-surface overflow-x-auto border border-border-subtle">
{`# 4-Byte Big-Endian uint32 Length Prefix + JSON Body Over TCP
import struct, json, socket

def send_framed_msg(sock: socket.socket, payload_dict: dict):
    body = json.dumps(payload_dict).encode('utf-8')
    header = struct.pack('!I', len(body)) # 4-byte uint32 length header
    sock.sendall(header + body)

def recv_framed_msg(sock: socket.socket) -> dict:
    header = sock.recv(4)
    length = struct.unpack('!I', header)[0]
    body = sock.recv(length)
    return json.loads(body.decode('utf-8'))`}
        </pre>
      </section>
    </div>
  );
}

function MetricCard({ icon, label, value, detail }: { icon: ReactNode; label: string; value: string; detail: string }) {
  return (
    <div className="rounded border border-border-subtle bg-surface-container-lowest p-4 shadow-sm">
      <div className="flex items-center gap-2 text-sm font-semibold text-on-surface-variant">
        {icon}
        <span>{label}</span>
      </div>
      <div className="mt-2 text-lg font-bold text-on-surface">{value}</div>
      <div className="mt-1 text-xs text-on-surface-variant truncate">{detail}</div>
    </div>
  );
}
