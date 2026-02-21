import { useState, useEffect } from 'react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';

const formatDateTime = (iso) => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const formatHour = (h) => { const s = h >= 12 ? 'PM' : 'AM'; const d = h % 12 === 0 ? 12 : h % 12; return `${d}:00 ${s}`; };

const STATUS_BORDER = {
    pending: 'border-status-pending',
    approved: 'border-status-approved',
    rejected: 'border-status-rejected',
    cancelled: 'border-status-cancelled',
};

export default function MyBookingsPage() {
    const { user } = useAuth();
    const [bookings, setBookings] = useState([]);
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState('all');
    const [cancelling, setCancelling] = useState(null);
    const [message, setMessage] = useState('');

    const load = () => {
        setLoading(true);
        api.getMyBookings().then(setBookings).catch(console.error).finally(() => setLoading(false));
    };

    useEffect(() => { load(); }, []);

    const handleCancel = async (id) => {
        if (!confirm('Cancel this booking request?')) return;
        setCancelling(id);
        try {
            await api.cancelBooking(id);
            setMessage('Booking cancelled.');
            load();
        } catch (err) {
            setMessage(err.message || 'Failed to cancel');
        } finally {
            setCancelling(null);
        }
    };

    const filtered = filter === 'all' ? bookings : bookings.filter(b => b.status === filter);
    const counts = bookings.reduce((acc, b) => ({ ...acc, [b.status]: (acc[b.status] || 0) + 1 }), {});

    const FILTER_TABS = [
        { k: 'all', label: 'All' },
        { k: 'pending', label: 'Pending' },
        { k: 'approved', label: 'Approved' },
        { k: 'rejected', label: 'Rejected' },
        { k: 'cancelled', label: 'Cancelled' },
    ];

    return (
        <div>
            <div className="page-header">
                <h1 className="page-title">My Bookings</h1>
                <p className="page-subtitle">Track your booking requests and their status</p>
            </div>

            {message && (
                <div className={`alert ${message.toLowerCase().includes('cancel') ? 'alert-success' : 'alert-error'}`}>
                    {message}
                </div>
            )}

            {/* Status filter — segmented control */}
            <div style={{ marginBottom: 20 }}>
                <div className="segmented-control">
                    {FILTER_TABS.map(({ k, label }) => (
                        <button
                            key={k}
                            className={`seg-btn ${filter === k ? 'active' : ''}`}
                            onClick={() => setFilter(k)}
                        >
                            {label}
                            {k !== 'all' && counts[k] ? (
                                <span style={{
                                    display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                                    background: filter === k ? 'var(--accent-dim)' : 'var(--border)',
                                    color: filter === k ? 'var(--accent)' : 'var(--text-muted)',
                                    borderRadius: 99, fontSize: '0.68rem', fontWeight: 700,
                                    minWidth: 18, height: 18, padding: '0 5px', marginLeft: 5,
                                }}>
                                    {counts[k]}
                                </span>
                            ) : null}
                        </button>
                    ))}
                </div>
            </div>

            {loading ? (
                <div className="loading-spinner" />
            ) : filtered.length === 0 ? (
                <div className="empty-state">
                    <span className="emoji">📋</span>
                    <h3>No bookings found</h3>
                    <p>Head to <a href="/resources">Resources</a> to make your first booking</p>
                </div>
            ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    {filtered.map(b => (
                        <div key={b.id} className={`card ${STATUS_BORDER[b.status] || ''}`}>
                            {/* Header row */}
                            <div className="flex-between" style={{ flexWrap: 'wrap', gap: 10 }}>
                                <div>
                                    <div style={{ fontWeight: 700, fontSize: '1rem', color: 'var(--text-primary)' }}>
                                        {b.resource?.name}
                                    </div>
                                    <div style={{ color: 'var(--text-muted)', fontSize: '0.82rem', marginTop: 2 }}>
                                        📍 {b.resource?.building}
                                    </div>
                                </div>
                                <span className={`status-badge ${b.status}`}>{b.status}</span>
                            </div>

                            <div className="divider" style={{ margin: '12px 0' }} />

                            {/* Details grid */}
                            <div className="grid-3" style={{ gap: '0.75rem' }}>
                                <div>
                                    <div className="text-xs text-muted uppercase" style={{ marginBottom: 3 }}>Date &amp; Time</div>
                                    <div style={{ fontWeight: 600, fontSize: '0.92rem', color: 'var(--text-primary)' }}>
                                        {new Date(b.slotDate + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}
                                    </div>
                                    <div style={{ color: 'var(--text-secondary)', fontSize: '0.82rem' }}>
                                        {formatHour(b.slotStartHour)} – {formatHour(b.slotStartHour + b.slotDurationHours)}
                                    </div>
                                </div>
                                <div>
                                    <div className="text-xs text-muted uppercase" style={{ marginBottom: 3 }}>Purpose</div>
                                    <div style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>{b.purpose}</div>
                                </div>
                                <div>
                                    <div className="text-xs text-muted uppercase" style={{ marginBottom: 3 }}>Submitted</div>
                                    <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', fontVariantNumeric: 'tabular-nums' }}>
                                        {formatDateTime(b.submittedAt)}
                                    </div>
                                    {b.resolvedAt && (
                                        <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 2 }}>
                                            Resolved: {formatDateTime(b.resolvedAt)}
                                            {b.resolvedBy && ` by ${b.resolvedBy.name}`}
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Audit trail */}
                            {b.auditLogs?.length > 0 && (
                                <div style={{
                                    marginTop: 12,
                                    padding: '10px 12px',
                                    background: 'var(--bg-secondary)',
                                    borderRadius: 'var(--radius-sm)',
                                    border: '1px solid var(--border-subtle)',
                                }}>
                                    <div className="text-xs text-muted uppercase" style={{ marginBottom: 7 }}>Status History</div>
                                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
                                        {b.auditLogs.map((l, i) => (
                                            <div key={l.id} style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                                                {i > 0 && <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>→</span>}
                                                <span
                                                    className={`status-badge ${l.action === 'submitted' ? 'pending' : l.action}`}
                                                    style={{ fontSize: '0.68rem' }}
                                                >
                                                    {l.action}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Cancel action */}
                            {['pending', 'approved'].includes(b.status) && (
                                <div style={{ marginTop: 12 }}>
                                    <button
                                        className="btn btn-ghost btn-sm"
                                        style={{
                                            color: 'var(--red-text)',
                                            borderColor: 'var(--red-border)',
                                            background: 'var(--red-dim)',
                                        }}
                                        disabled={cancelling === b.id}
                                        onClick={() => handleCancel(b.id)}
                                    >
                                        {cancelling === b.id ? '⏳ Cancelling…' : '✕ Cancel Booking'}
                                    </button>
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
