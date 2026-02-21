import { useState, useEffect, useCallback } from 'react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';

const formatHour = (h) => { const s = h >= 12 ? 'PM' : 'AM'; const d = h % 12 === 0 ? 12 : h % 12; return `${d}:00 ${s}`; };
const formatDate = (iso) => new Date(iso + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
const formatDT = (iso) => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

const STAT_CONFIGS = [
    { key: 'total', label: 'Total Requests', icon: '📊', cls: 'stat-total', colorStart: 'rgba(37,99,235,0.07)' },
    { key: 'pending', label: 'Pending', icon: '⏳', cls: 'stat-pending', colorStart: 'rgba(217,119,6,0.07)' },
    { key: 'approved', label: 'Approved', icon: '✅', cls: 'stat-approved', colorStart: 'rgba(22,163,74,0.07)' },
    { key: 'rejected', label: 'Rejected', icon: '✕', cls: 'stat-rejected', colorStart: 'rgba(220,38,38,0.07)' },
];

export default function AdminDashboard() {
    const { user } = useAuth();
    const [bookings, setBookings] = useState([]);
    const [stats, setStats] = useState(null);
    const [loading, setLoading] = useState(true);
    const [statusFilter, setStatusFilter] = useState('pending');
    const [actionLoading, setActionLoading] = useState(null);
    const [message, setMessage] = useState({ type: '', text: '' });
    const [rejectModal, setRejectModal] = useState(null);
    const [rejectReason, setRejectReason] = useState('');

    const load = useCallback(() => {
        setLoading(true);
        Promise.all([
            api.getAllBookings(statusFilter ? { status: statusFilter } : {}),
            user?.role === 'admin' ? api.getStats() : Promise.resolve(null)
        ]).then(([bks, st]) => {
            setBookings(bks);
            if (st) setStats(st);
        }).catch(console.error).finally(() => setLoading(false));
    }, [statusFilter, user]);

    useEffect(() => { load(); }, [load]);

    const handleApprove = async (id) => {
        setActionLoading(id + '_approve');
        try {
            const result = await api.approveBooking(id);
            setMessage({ type: 'success', text: `✅ Approved! ${result.cascadeRejected} competing request(s) auto-rejected.` });
            load();
        } catch (err) {
            setMessage({ type: 'error', text: `⚠️ ${err.message}` });
        } finally {
            setActionLoading(null);
        }
    };

    const handleReject = async () => {
        const id = rejectModal;
        setActionLoading(id + '_reject');
        try {
            await api.rejectBooking(id, { reason: rejectReason });
            setMessage({ type: 'success', text: '✅ Booking rejected.' });
            setRejectModal(null);
            setRejectReason('');
            load();
        } catch (err) {
            setMessage({ type: 'error', text: `⚠️ ${err.message}` });
        } finally {
            setActionLoading(null);
        }
    };

    const FILTER_TABS = [
        { k: 'pending', label: 'Pending' },
        { k: 'approved', label: 'Approved' },
        { k: 'rejected', label: 'Rejected' },
        { k: '', label: 'All' },
    ];

    return (
        <div>
            <div className="page-header">
                {user?.role === 'admin' && (
                    <div className="admin-header-banner">⚡ Admin Control Panel</div>
                )}
                {user?.role === 'faculty' && (
                    <div className="admin-header-banner" style={{ color: 'var(--teal)', background: 'var(--teal-dim)', borderColor: 'rgba(13,148,136,0.2)' }}>
                        📋 Faculty Review Queue
                    </div>
                )}
                <h1 className="page-title">Admin Queue</h1>
                <p className="page-subtitle">Review and resolve booking requests</p>
            </div>

            {/* Stats — admin only */}
            {user?.role === 'admin' && stats && (
                <div className="grid-4 mb-2">
                    {STAT_CONFIGS.map(s => (
                        <div key={s.key} className={`stat-card ${s.cls}`} style={{ '--color-start': s.colorStart }}>
                            <div className="stat-value">{stats[s.key] ?? 0}</div>
                            <div className="stat-label">{s.icon} {s.label}</div>
                        </div>
                    ))}
                </div>
            )}

            {message.text && (
                <div className={`alert alert-${message.type === 'error' ? 'error' : 'success'}`}>
                    <span>{message.text}</span>
                    <button
                        style={{ marginLeft: 'auto', background: 'none', border: 'none', cursor: 'pointer', color: 'inherit', fontSize: '1rem', lineHeight: 1, padding: '0 2px', opacity: 0.7 }}
                        onClick={() => setMessage({ type: '', text: '' })}
                    >✕</button>
                </div>
            )}

            {/* Filter row */}
            <div style={{ display: 'flex', alignItems: 'center', marginBottom: 20, gap: 12, flexWrap: 'wrap' }}>
                <div className="segmented-control">
                    {FILTER_TABS.map(({ k, label }) => (
                        <button
                            key={k}
                            className={`seg-btn ${statusFilter === k ? 'active' : ''}`}
                            onClick={() => setStatusFilter(k)}
                        >
                            {label}
                        </button>
                    ))}
                </div>
                <button className="btn btn-ghost btn-sm" style={{ marginLeft: 'auto' }} onClick={load}>🔄 Refresh</button>
            </div>

            {loading ? (
                <div className="loading-spinner" />
            ) : bookings.length === 0 ? (
                <div className="empty-state">
                    <span className="emoji">⚡</span>
                    <h3>Queue is clear</h3>
                    <p>No {statusFilter || ''} booking requests at this time</p>
                </div>
            ) : (
                <div className="table-wrapper">
                    <table>
                        <thead>
                            <tr>
                                <th>Resource</th>
                                <th>Requestor</th>
                                <th>Date &amp; Time</th>
                                <th>Purpose</th>
                                <th>Submitted</th>
                                <th>Status</th>
                                {statusFilter === 'pending' && <th>Actions</th>}
                            </tr>
                        </thead>
                        <tbody>
                            {bookings.map(b => (
                                <tr key={b.id}>
                                    <td>
                                        <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{b.resource?.name}</div>
                                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 2 }}>{b.resource?.building}</div>
                                    </td>
                                    <td>
                                        <div style={{ fontWeight: 500, color: 'var(--text-primary)' }}>{b.requestedBy?.name}</div>
                                        <div style={{ display: 'flex', gap: 5, alignItems: 'center', marginTop: 3 }}>
                                            <span className={`role-badge ${b.requestedBy?.role}`}>{b.requestedBy?.role}</span>
                                            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{b.requestedBy?.department}</span>
                                        </div>
                                    </td>
                                    <td>
                                        <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{formatDate(b.slotDate)}</div>
                                        <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: 1 }}>
                                            {formatHour(b.slotStartHour)} – {formatHour(b.slotStartHour + b.slotDurationHours)}
                                        </div>
                                    </td>
                                    <td>
                                        <div style={{ maxWidth: 190, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: 'var(--text-secondary)' }}
                                            title={b.purpose}>
                                            {b.purpose}
                                        </div>
                                    </td>
                                    <td style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
                                        {formatDT(b.submittedAt)}
                                    </td>
                                    <td>
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                                            <span className={`status-badge ${b.status}`}>{b.status}</span>
                                            {b.hasConflict && b.status === 'pending' && (
                                                <span className="conflict-badge">⚡ Conflict</span>
                                            )}
                                        </div>
                                    </td>
                                    {statusFilter === 'pending' && (
                                        <td>
                                            {b.status === 'pending' ? (
                                                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                                                    <button
                                                        className="btn btn-success btn-sm"
                                                        disabled={!!actionLoading}
                                                        onClick={() => handleApprove(b.id)}
                                                    >
                                                        {actionLoading === b.id + '_approve' ? '⏳' : '✓ Approve'}
                                                    </button>
                                                    <button
                                                        className="btn btn-danger btn-sm"
                                                        disabled={!!actionLoading}
                                                        onClick={() => { setRejectModal(b.id); setRejectReason(''); }}
                                                    >
                                                        {actionLoading === b.id + '_reject' ? '⏳' : '✕ Reject'}
                                                    </button>
                                                </div>
                                            ) : (
                                                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Resolved</span>
                                            )}
                                        </td>
                                    )}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            {/* Reject Modal */}
            {rejectModal && (
                <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setRejectModal(null)}>
                    <div className="modal-box" style={{ maxWidth: 420 }}>
                        <div className="modal-title" style={{ color: 'var(--red-text)' }}>
                            ✕ Reject Booking
                        </div>
                        <div className="form-group">
                            <label className="form-label">Reason (optional)</label>
                            <textarea
                                className="form-textarea"
                                rows={3}
                                placeholder="e.g., Conflicting institutional event, resource under maintenance..."
                                value={rejectReason}
                                onChange={e => setRejectReason(e.target.value)}
                            />
                        </div>
                        <div className="modal-actions">
                            <button className="btn btn-ghost" onClick={() => setRejectModal(null)}>Cancel</button>
                            <button className="btn btn-danger" onClick={handleReject} disabled={!!actionLoading}>
                                {actionLoading ? '⏳ Rejecting…' : 'Reject Booking'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
