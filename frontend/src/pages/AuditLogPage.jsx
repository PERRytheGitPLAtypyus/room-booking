import { useState, useEffect } from 'react';
import { api } from '../api';

const formatDT = (iso) => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const formatHour = (h) => { const s = h >= 12 ? 'PM' : 'AM'; const d = h % 12 === 0 ? 12 : h % 12; return `${d}:00 ${s}`; };

const ACTION_STYLE = {
    submitted: { color: 'var(--accent)', icon: '📥' },
    approved: { color: 'var(--green)', icon: '✅' },
    rejected: { color: 'var(--red)', icon: '✕' },
    cancelled: { color: 'var(--text-muted)', icon: '⊘' },
    overridden: { color: 'var(--amber)', icon: '⚡' },
};

export default function AuditLogPage() {
    const [logs, setLogs] = useState([]);
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState('');

    useEffect(() => {
        setLoading(true);
        api.getAuditLog(filter ? { action: filter } : {})
            .then(setLogs)
            .catch(console.error)
            .finally(() => setLoading(false));
    }, [filter]);

    return (
        <div>
            <div className="page-header-row page-header">
                <div>
                    <h1 className="page-title">Audit Log</h1>
                    <p className="page-subtitle">Immutable record of all booking state transitions</p>
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                    {['', 'submitted', 'approved', 'rejected', 'cancelled'].map(k => (
                        <button key={k} className={`btn ${filter === k ? 'btn-primary' : 'btn-secondary'} btn-sm`}
                            onClick={() => setFilter(k)}>
                            {k ? ACTION_STYLE[k]?.icon + ' ' + k : 'All'}
                        </button>
                    ))}
                </div>
            </div>

            {loading ? (
                <div className="loading-spinner" />
            ) : logs.length === 0 ? (
                <div className="empty-state">
                    <div className="emoji">🔍</div>
                    <h3>No audit entries found</h3>
                </div>
            ) : (
                <div className="table-wrapper">
                    <table>
                        <thead>
                            <tr>
                                <th>Timestamp</th>
                                <th>Action</th>
                                <th>Actor</th>
                                <th>Resource</th>
                                <th>Booking (Date & Slot)</th>
                                <th>Requestor</th>
                                <th>Reason</th>
                            </tr>
                        </thead>
                        <tbody>
                            {logs.map(l => {
                                const style = ACTION_STYLE[l.action] || {};
                                return (
                                    <tr key={l.id}>
                                        <td style={{ fontSize: '0.82rem', whiteSpace: 'nowrap', color: 'var(--text-muted)' }}>
                                            {formatDT(l.occurredAt)}
                                        </td>
                                        <td>
                                            <span style={{ color: style.color, fontWeight: 700, fontSize: '0.85rem' }}>
                                                {style.icon} {l.action.toUpperCase()}
                                            </span>
                                        </td>
                                        <td>
                                            <div style={{ fontWeight: 500, color: 'var(--text-primary)' }}>{l.actor?.name}</div>
                                            <span className={`role-badge ${l.actor?.role}`} style={{ fontSize: '0.65rem' }}>{l.actor?.role}</span>
                                        </td>
                                        <td>
                                            <div style={{ fontWeight: 500 }}>{l.booking?.resource?.name}</div>
                                            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{l.booking?.resource?.building}</div>
                                        </td>
                                        <td>
                                            <div style={{ fontSize: '0.85rem' }}>
                                                {l.booking?.slotDate && new Date(l.booking.slotDate + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                                            </div>
                                            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                                                {l.booking?.slotStartHour !== undefined && `${formatHour(l.booking.slotStartHour)} – ${formatHour(l.booking.slotStartHour + l.booking.slotDurationHours)}`}
                                            </div>
                                        </td>
                                        <td>
                                            <div>{l.booking?.requestedBy?.name}</div>
                                            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{l.booking?.requestedBy?.department}</div>
                                        </td>
                                        <td style={{ fontSize: '0.82rem', color: 'var(--text-muted)', maxWidth: 160 }}>
                                            {l.reason || <span style={{ opacity: 0.4 }}>—</span>}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}
