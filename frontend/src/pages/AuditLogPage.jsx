import { useState, useEffect } from 'react';
import { api } from '../api';

const formatDT = (iso) => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const formatHour = (h) => { const s = h >= 12 ? 'PM' : 'AM'; const d = h % 12 === 0 ? 12 : h % 12; return `${d}:00 ${s}`; };

const ACTION_META = {
    submitted: { icon: '📥', label: 'Submitted' },
    approved: { icon: '✅', label: 'Approved' },
    rejected: { icon: '✕', label: 'Rejected' },
    cancelled: { icon: '⊘', label: 'Cancelled' },
    overridden: { icon: '⚡', label: 'Overridden' },
};

const FILTER_TABS = ['', 'submitted', 'approved', 'rejected', 'cancelled'];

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
                <div className="segmented-control">
                    {FILTER_TABS.map(k => {
                        const meta = ACTION_META[k];
                        return (
                            <button
                                key={k}
                                className={`seg-btn ${filter === k ? 'active' : ''}`}
                                onClick={() => setFilter(k)}
                            >
                                {meta ? `${meta.icon} ${meta.label}` : 'All'}
                            </button>
                        );
                    })}
                </div>
            </div>

            {loading ? (
                <div className="loading-spinner" />
            ) : logs.length === 0 ? (
                <div className="empty-state">
                    <span className="emoji">🔍</span>
                    <h3>No audit entries found</h3>
                    <p>Try changing the filter above</p>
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
                                <th>Booking (Date &amp; Slot)</th>
                                <th>Requestor</th>
                                <th>Reason</th>
                            </tr>
                        </thead>
                        <tbody>
                            {logs.map(l => {
                                const meta = ACTION_META[l.action] || {};
                                return (
                                    <tr key={l.id} className={`audit-row-${l.action}`}>
                                        <td style={{
                                            fontSize: '0.78rem',
                                            whiteSpace: 'nowrap',
                                            color: 'var(--text-muted)',
                                            fontVariantNumeric: 'tabular-nums',
                                        }}>
                                            {formatDT(l.occurredAt)}
                                        </td>
                                        <td>
                                            <span className={`action-badge ${l.action}`}>
                                                {meta.icon} {meta.label || l.action}
                                            </span>
                                        </td>
                                        <td>
                                            <div style={{ fontWeight: 500, color: 'var(--text-primary)', fontSize: '0.875rem' }}>
                                                {l.actor?.name}
                                            </div>
                                            <span className={`role-badge ${l.actor?.role}`} style={{ marginTop: 3, display: 'inline-block' }}>
                                                {l.actor?.role}
                                            </span>
                                        </td>
                                        <td>
                                            <div style={{ fontWeight: 500, fontSize: '0.875rem', color: 'var(--text-primary)' }}>
                                                {l.booking?.resource?.name}
                                            </div>
                                            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: 2 }}>
                                                {l.booking?.resource?.building}
                                            </div>
                                        </td>
                                        <td>
                                            <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', fontWeight: 500 }}>
                                                {l.booking?.slotDate && new Date(l.booking.slotDate + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                                            </div>
                                            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontVariantNumeric: 'tabular-nums' }}>
                                                {l.booking?.slotStartHour !== undefined && `${formatHour(l.booking.slotStartHour)} – ${formatHour(l.booking.slotStartHour + l.booking.slotDurationHours)}`}
                                            </div>
                                        </td>
                                        <td>
                                            <div style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
                                                {l.booking?.requestedBy?.name}
                                            </div>
                                            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: 2 }}>
                                                {l.booking?.requestedBy?.department}
                                            </div>
                                        </td>
                                        <td style={{ fontSize: '0.78rem', color: 'var(--text-muted)', maxWidth: 160 }}>
                                            {l.reason || <span style={{ opacity: 0.35 }}>—</span>}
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
