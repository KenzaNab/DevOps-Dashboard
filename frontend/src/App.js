import React, { useState, useEffect, useRef } from 'react';

const WS_URL = 'ws://localhost:8095/ws';

const STATUS_COLORS = {
  success: '#22c55e', running: '#3b82f6', failed: '#ef4444',
  pending: '#f97316', stopped: '#6b7280', restarting: '#f97316',
};

const STATUS_BG = {
  success: '#dcfce7', running: '#dbeafe', failed: '#fee2e2',
  pending: '#ffedd5', stopped: '#f3f4f6', restarting: '#ffedd5',
};

const STATUS_TEXT = {
  success: '#166534', running: '#1e40af', failed: '#991b1b',
  pending: '#9a3412', stopped: '#374151', restarting: '#9a3412',
};

const s = {
  app: { background: '#0f172a', minHeight: '100vh', color: '#e2e8f0', fontFamily: '-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif', padding: '1.5rem' },
  nav: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 },
  logo: { fontSize: 20, fontWeight: 700, color: '#f1f5f9', display: 'flex', alignItems: 'center', gap: 8 },
  dot: (c) => ({ width: 8, height: 8, borderRadius: '50%', background: c }),
  statusLabel: { fontSize: 13, color: '#94a3b8' },
  statsRow: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(160px,1fr))', gap: 12, marginBottom: 24 },
  statCard: { background: '#1e293b', borderRadius: 12, padding: '1rem', border: '1px solid #334155' },
  statLabel: { fontSize: 12, color: '#64748b', marginBottom: 4 },
  statVal: { fontSize: 24, fontWeight: 700, color: '#f1f5f9' },
  section: { background: '#1e293b', borderRadius: 12, padding: '1.25rem', border: '1px solid #334155', marginBottom: 16 },
  sectionTitle: { fontSize: 15, fontWeight: 600, color: '#94a3b8', marginBottom: 14 },
  table: { width: '100%', borderCollapse: 'collapse' },
  th: { textAlign: 'left', padding: '8px 12px', fontSize: 11, color: '#475569', fontWeight: 500, textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: '1px solid #334155' },
  td: { padding: '10px 12px', fontSize: 13, borderBottom: '1px solid #1e293b', color: '#cbd5e1' },
  badge: (status) => ({ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '3px 10px', borderRadius: 20, fontSize: 11, fontWeight: 600, background: STATUS_BG[status] || '#f3f4f6', color: STATUS_TEXT[status] || '#374151' }),
  dot2: (status) => ({ width: 6, height: 6, borderRadius: '50%', background: STATUS_COLORS[status] || '#94a3b8' }),
  grid: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 },
  containerCard: { background: '#0f172a', borderRadius: 8, padding: '12px 14px', border: '1px solid #334155', marginBottom: 8 },
  containerName: { fontWeight: 600, fontSize: 14, color: '#f1f5f9', marginBottom: 4 },
  containerMeta: { fontSize: 12, color: '#64748b', marginBottom: 6 },
  containerStats: { display: 'flex', gap: 16 },
  containerStat: { fontSize: 12, color: '#94a3b8' },
};

export default function App() {
  const [data, setData] = useState(null);
  const [connected, setConnected] = useState(false);
  const [lastUpdate, setLastUpdate] = useState(null);
  const wsRef = useRef(null);

  useEffect(() => {
    const connect = () => {
      const ws = new WebSocket(WS_URL);
      wsRef.current = ws;
      ws.onopen = () => setConnected(true);
      ws.onclose = () => { setConnected(false); setTimeout(connect, 3000); };
      ws.onmessage = (e) => {
        const msg = JSON.parse(e.data);
        if (msg.pipelines || msg.containers) {
          setData(msg);
          setLastUpdate(new Date().toLocaleTimeString());
        }
      };
    };
    connect();
    return () => wsRef.current?.close();
  }, []);

  const pipelines = data?.pipelines || [];
  const containers = data?.containers || [];
  const stats = data?.stats || {};

  const successCount = pipelines.filter(p => p.status === 'success').length;
  const failedCount = pipelines.filter(p => p.status === 'failed').length;
  const runningCount = pipelines.filter(p => p.status === 'running').length;

  return (
    <div style={s.app}>
      <div style={s.nav}>
        <div style={s.logo}>
          <span>⚙️</span> DevOps Dashboard
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div style={s.dot(connected ? '#22c55e' : '#ef4444')} />
          <span style={s.statusLabel}>{connected ? 'Live' : 'Reconnecting...'}</span>
          {lastUpdate && <span style={{ ...s.statusLabel, marginLeft: 8 }}>Updated {lastUpdate}</span>}
        </div>
      </div>

      <div style={s.statsRow}>
        {[
          ['Total Runs', stats.totalRuns || 1247, '#6366f1'],
          ['Success Rate', stats.successRate || `${Math.round(successCount / Math.max(pipelines.length, 1) * 100)}%`, '#22c55e'],
          ['Avg Duration', stats.avgDuration || '4m 32s', '#38bdf8'],
          ['Active Containers', stats.activeContainers || containers.filter(c => c.status === 'running').length, '#f97316'],
        ].map(([label, val, color]) => (
          <div key={label} style={s.statCard}>
            <p style={s.statLabel}>{label}</p>
            <p style={{ ...s.statVal, color }}>{val}</p>
          </div>
        ))}
      </div>

      <div style={s.grid}>
        <div style={s.section}>
          <h3 style={s.sectionTitle}>
            CI/CD Pipelines
            <span style={{ marginLeft: 8, fontSize: 12 }}>
              {successCount > 0 && <span style={{ color: '#22c55e', marginRight: 8 }}>✓ {successCount}</span>}
              {runningCount > 0 && <span style={{ color: '#3b82f6', marginRight: 8 }}>⟳ {runningCount}</span>}
              {failedCount > 0 && <span style={{ color: '#ef4444' }}>✗ {failedCount}</span>}
            </span>
          </h3>
          <table style={s.table}>
            <thead>
              <tr>
                {['Service', 'Branch', 'Author', 'Status', 'Duration'].map(h => <th key={h} style={s.th}>{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {pipelines.map(p => (
                <tr key={p.id}>
                  <td style={s.td}><span style={{ fontWeight: 500, color: '#f1f5f9' }}>{p.name}</span></td>
                  <td style={{ ...s.td, fontSize: 12 }}><code style={{ background: '#0f172a', padding: '2px 6px', borderRadius: 4, color: '#94a3b8' }}>{p.branch}</code></td>
                  <td style={{ ...s.td, fontSize: 12 }}>{p.author}</td>
                  <td style={s.td}>
                    <span style={s.badge(p.status)}>
                      <span style={s.dot2(p.status)} />
                      {p.status}
                    </span>
                  </td>
                  <td style={{ ...s.td, color: '#64748b', fontSize: 12 }}>{p.duration}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div style={s.section}>
          <h3 style={s.sectionTitle}>Containers</h3>
          {containers.map(c => (
            <div key={c.id} style={s.containerCard}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <p style={s.containerName}>🐳 {c.name}</p>
                <span style={s.badge(c.status)}>
                  <span style={s.dot2(c.status)} />
                  {c.status}
                </span>
              </div>
              <p style={s.containerMeta}>{c.image} · {c.id}</p>
              {c.status === 'running' && (
                <div style={s.containerStats}>
                  <span style={s.containerStat}>CPU: <span style={{ color: '#f1f5f9' }}>{c.cpu}</span></span>
                  <span style={s.containerStat}>MEM: <span style={{ color: '#f1f5f9' }}>{c.memory}</span></span>
                  <span style={s.containerStat}>UP: <span style={{ color: '#f1f5f9' }}>{c.uptime}</span></span>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {pipelines.length === 0 && !connected && (
        <div style={{ textAlign: 'center', color: '#475569', padding: '3rem' }}>
          <p style={{ fontSize: 24, marginBottom: 8 }}>🔌</p>
          <p>Connecting to Go backend on ws://localhost:8095...</p>
          <p style={{ fontSize: 13, marginTop: 8 }}>Run: <code style={{ background: '#1e293b', padding: '2px 8px', borderRadius: 4 }}>go run ./cmd/server</code></p>
        </div>
      )}
    </div>
  );
}
