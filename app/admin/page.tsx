'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, RefreshCw, ShieldCheck } from 'lucide-react';

type Report = {
  id: string;
  target_type: 'post' | 'comment' | 'user' | 'story';
  target_id: string;
  reason: string;
  details: string | null;
  status: 'open' | 'reviewing' | 'resolved' | 'dismissed';
  created_at: string;
  reporter_username: string | null;
  target_preview: string | null;
};

const statuses: Report['status'][] = ['open', 'reviewing', 'resolved', 'dismissed'];

export default function AdminPage() {
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState('');

  const loadReports = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/admin/reports', { cache: 'no-store' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not load moderation reports.');
      setReports(data.reports ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load moderation reports.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

  async function updateStatus(reportId: string, status: Report['status']) {
    setBusyId(reportId);
    setError('');
    try {
      const response = await fetch('/api/admin/reports', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reportId, status }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not update this report.');
      setReports((current) => current.map((report) =>
        report.id === reportId ? { ...report, status: data.report.status } : report
      ));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update this report.');
    } finally {
      setBusyId('');
    }
  }

  const buttonStyle = (active: boolean): React.CSSProperties => ({
    border: '1px solid #d7deeb',
    borderRadius: 10,
    padding: '8px 11px',
    background: active ? '#eaf0ff' : '#fff',
    color: '#24324b',
    fontWeight: 600,
    cursor: 'pointer',
    opacity: busyId ? 0.65 : 1,
  });

  return (
    <main style={{ maxWidth: 920, margin: '0 auto', padding: '22px 16px 48px', color: '#17233b' }}>
      <header style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 22 }}>
        <Link href="/" aria-label="Back to PICCO" style={{ color: 'inherit', display: 'inline-flex' }}><ArrowLeft /></Link>
        <div style={{ flex: 1 }}>
          <h1 style={{ fontSize: 25, fontWeight: 800, margin: 0 }}>PICCO moderation</h1>
          <p style={{ color: '#65738b', margin: '4px 0 0', fontSize: 14 }}>Review reports and update their status.</p>
        </div>
        <button onClick={() => void loadReports()} disabled={loading} aria-label="Refresh reports" style={buttonStyle(false)}>
          <RefreshCw size={16} />
        </button>
      </header>

      <section style={{ display: 'flex', alignItems: 'center', gap: 10, padding: 14, borderRadius: 14, background: '#f1f5ff', marginBottom: 18 }}>
        <ShieldCheck size={22} color="#2864e8" />
        <div>
          <strong style={{ display: 'block' }}>Moderator workspace</strong>
          <span style={{ fontSize: 13, color: '#59677f' }}>{reports.length} report{reports.length === 1 ? '' : 's'} loaded (maximum 100).</span>
        </div>
      </section>

      {error && <p role="alert" style={{ padding: 12, borderRadius: 10, background: '#fff1f0', color: '#a12d24' }}>{error}</p>}
      {loading ? <p style={{ color: '#65738b' }}>Loading reports…</p> : reports.length === 0 && !error ? (
        <section style={{ padding: 28, textAlign: 'center', border: '1px solid #e3e8f1', borderRadius: 16 }}>
          <strong>No reports to review</strong>
          <p style={{ color: '#65738b', marginBottom: 0 }}>New reports will appear here.</p>
        </section>
      ) : (
        <div style={{ display: 'grid', gap: 12 }}>
          {reports.map((report) => (
            <article key={report.id} style={{ border: '1px solid #e3e8f1', borderRadius: 16, padding: 16, background: '#fff' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                <strong style={{ textTransform: 'capitalize' }}>{report.target_type} report · {report.reason}</strong>
                <span style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', color: report.status === 'open' ? '#a05a00' : '#53627b' }}>{report.status}</span>
              </div>
              <p style={{ margin: '10px 0 5px', fontSize: 14 }}>{report.target_preview || 'Reported content is unavailable or has been deleted.'}</p>
              {report.details && <p style={{ margin: '5px 0', color: '#53627b', fontSize: 13 }}>Reporter note: {report.details}</p>}
              <p style={{ margin: '8px 0 12px', color: '#7a879b', fontSize: 12 }}>
                Reported by @{report.reporter_username || 'unknown'} · {new Date(report.created_at).toLocaleString()}
              </p>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {statuses.map((status) => (
                  <button
                    key={status}
                    onClick={() => void updateStatus(report.id, status)}
                    disabled={Boolean(busyId)}
                    aria-label={`Mark report as ${status}`}
                    style={buttonStyle(report.status === status)}
                  >
                    {busyId === report.id && report.status !== status ? 'Saving…' : status[0].toUpperCase() + status.slice(1)}
                  </button>
                ))}
              </div>
            </article>
          ))}
        </div>
      )}
    </main>
  );
}
