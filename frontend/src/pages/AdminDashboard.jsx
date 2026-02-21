import { useState, useEffect, useCallback } from 'react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';

const formatHour = (h) => { const s = h >= 12 ? 'PM' : 'AM'; const d = h % 12 === 0 ? 12 : h % 12; return `${d}:00 ${s}`; };
const formatDate = (iso) => new Date(iso + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
const formatDT = (iso) => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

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

    const STAT_COLORS = {
        pending: 'rgba(245,158,11,0.15)',
        approved: 'rgba(34,197,94,0.15)',
        rejected: 'rgba(239,68,68,0.15)',
        resources: 'rgba(59,130,246,0.15)'
    };

    return (
        <div>
            <div className="page-header">
                <h1 className="page-title">Admin Queue</h1>
                <p className="page-subtitle">Review and resolve booking requests</p>
            </div>

            {/* Stats row — admin only */}
            {user?.role === 'admin' && stats && (
                <div className="grid-4 mb-2">
                    {[
                        { label: 'Total Requests', value: stats.total, key: 'total', color: STAT_COLORS.resources },
                        { label: 'Pending', value: stats.pending, key: 'pending', color: STAT_COLORS.pending },
                        { label: 'Approved', value: stats.approved, key: 'approved', color: STAT_COLORS.approved },
                        { label: 'Rejected', value: stats.rejected, key: 'rejected', color: STAT_COLORS.rejected },
                    ].map(s => (
                        <div key={s.key} className="stat-card" style={{ '--color-start': s.color }}>
                            <div className="stat-value">{s.value}</div>
                            <div className="stat-label">{s.label}</div>
                        </div>
                    ))}
                </div>
            )}

            {message.text && (
                <div className={`alert alert-${message.type === 'error' ? 'error' : 'success'}`}>
                    {message.text}
                    <button style={{ marginLeft: 'auto', background: 'none', border: 'none', cursor: 'pointer', color: 'inherit', fontSize: '1rem' }}
                        onClick={() => setMessage({ type: '', text: '' })}>✕</button>
                </div>
            )}

            {/* Filter */}
            <div style={{ display: 'flex', gap: 6, marginBottom: 20, flexWrap: 'wrap', alignItems: 'center' }}>
                <span style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>Filter:</span>
                {[['pending', 'Pending'], ['approved', 'Approved'], ['rejected', 'Rejected'], ['', 'All']].map(([k, label]) => (
                    <button key={k} className={`btn ${statusFilter === k ? 'btn-primary' : 'btn-secondary'} btn-sm`}
                        onClick={() => setStatusFilter(k)}>{label}</button>
                ))}
                <button className="btn btn-ghost btn-sm" style={{ marginLeft: 'auto' }} onClick={load}>🔄 Refresh</button>
            </div>

            {loading ? (
                <div className="loading-spinner" />
            ) : bookings.length === 0 ? (
                <div className="empty-state">
                    <div className="emoji">⚡</div>
                    <h3>Queue is clear</h3>
                    <p>No {statusFilter} booking requests</p>
                </div>
            ) : (
                <div className="table-wrapper">
                    <table>
                        <thead>
                            <tr>
                                <th>Resource</th>
                                <th>Requestor</th>
                                <th>Date & Time</th>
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
                                        <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{b.resource?.building}</div>
                                    </td>
                                    <td>
                                        <div style={{ fontWeight: 500, color: 'var(--text-primary)' }}>{b.requestedBy?.name}</div>
                                        <div style={{ display: 'flex', gap: 4, alignItems: 'center', marginTop: 2 }}>
                                            <span className={`role-badge ${b.requestedBy?.role}`} style={{ fontSize: '0.68rem' }}>{b.requestedBy?.role}</span>
                                            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{b.requestedBy?.department}</span>
                                        </div>
                                    </td>
                                    <td>
                                        <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{formatDate(b.slotDate)}</div>
                                        <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                                            {formatHour(b.slotStartHour)} – {formatHour(b.slotStartHour + b.slotDurationHours)}
                                        </div>
                                    </td>
                                    <td>
                                        <div style={{ maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={b.purpose}>
                                            {b.purpose}
                                        </div>
                                    </td>
                                    <td style={{ fontSize: '0.82rem' }}>
                                        {formatDT(b.submittedAt)}
                                    </td>
                                    <td>
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                                            <span className={`status-badge ${b.status}`}>{b.status}</span>
                                            {b.hasConflict && b.status === 'pending' && (
                                                <span className="conflict-badge">⚡ Conflict</span>
                                            )}
                                        </div>
                                    </td>
                                    {statusFilter === 'pending' && (
                                        <td>
                                            {b.status === 'pending' ? (
                                                <div style={{ display: 'flex', gap: 6 }}>
                                                    <button className="btn btn-success btn-sm"
                                                        disabled={!!actionLoading}
                                                        onClick={() => handleApprove(b.id)}>
                                                        {actionLoading === b.id + '_approve' ? '…' : '✓ Approve'}
                                                    </button>
                                                    <button className="btn btn-danger btn-sm"
                                                        disabled={!!actionLoading}
                                                        onClick={() => { setRejectModal(b.id); setRejectReason(''); }}>
                                                        {actionLoading === b.id + '_reject' ? '…' : '✕ Reject'}
                                                    </button>
                                                </div>
                                            ) : (
                                                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Resolved</span>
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
                        <div className="modal-title" style={{ color: 'var(--red)' }}>✕ Reject Booking</div>
                        <div className="form-group">
                            <label className="form-label">Reason (optional)</label>
                            <textarea className="form-textarea" rows={3}
                                placeholder="e.g., Conflicting institutional event, resource under maintenance..."
                                value={rejectReason}
                                onChange={e => setRejectReason(e.target.value)} />
                        </div>
                        <div className="modal-actions">
                            <button className="btn btn-ghost" onClick={() => setRejectModal(null)}>Cancel</button>
                            <button className="btn btn-danger" onClick={handleReject} disabled={!!actionLoading}>
                                {actionLoading ? 'Rejecting…' : 'Reject Booking'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
