import { useState, useEffect } from 'react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';

const formatDateTime = (iso) => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const formatHour = (h) => { const s = h >= 12 ? 'PM' : 'AM'; const d = h % 12 === 0 ? 12 : h % 12; return `${d}:00 ${s}`; };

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

    return (
        <div>
            <div className="page-header">
                <h1 className="page-title">My Bookings</h1>
                <p className="page-subtitle">Track your booking requests and their status</p>
            </div>

            {message && <div className={`alert ${message.includes('cancel') || message.includes('Cancel') ? 'alert-success' : 'alert-error'}`}>{message}</div>}

            {/* Status filter tabs */}
            <div style={{ display: 'flex', gap: 6, marginBottom: 24, flexWrap: 'wrap' }}>
                {[['all', 'All'], ['pending', 'Pending'], ['approved', 'Approved'], ['rejected', 'Rejected'], ['cancelled', 'Cancelled']].map(([k, label]) => (
                    <button key={k} className={`btn ${filter === k ? 'btn-primary' : 'btn-secondary'} btn-sm`}
                        onClick={() => setFilter(k)}>
                        {label} {k !== 'all' && counts[k] ? `(${counts[k]})` : ''}
                    </button>
                ))}
            </div>

            {loading ? (
                <div className="loading-spinner" />
            ) : filtered.length === 0 ? (
                <div className="empty-state">
                    <div className="emoji">📋</div>
                    <h3>No bookings found</h3>
                    <p>Head to Resources to make your first booking</p>
                </div>
            ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    {filtered.map(b => (
                        <div key={b.id} className="card" style={{ borderLeft: `3px solid ${b.status === 'approved' ? 'var(--green)' : b.status === 'pending' ? 'var(--amber)' : b.status === 'rejected' ? 'var(--red)' : 'var(--border)'}` }}>
                            <div className="flex-between" style={{ flexWrap: 'wrap', gap: 10 }}>
                                <div>
                                    <div style={{ fontWeight: 700, fontSize: '1rem' }}>{b.resource?.name}</div>
                                    <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginTop: 2 }}>
                                        📍 {b.resource?.building}
                                    </div>
                                </div>
                                <span className={`status-badge ${b.status}`}>{b.status}</span>
                            </div>

                            <div className="divider" style={{ margin: '12px 0' }} />

                            <div className="grid-3" style={{ gap: '0.5rem' }}>
                                <div>
                                    <div className="text-xs text-muted uppercase" style={{ letterSpacing: 0.5, marginBottom: 2 }}>Date & Time</div>
                                    <div style={{ fontWeight: 600, fontSize: '0.95rem' }}>
                                        {new Date(b.slotDate + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}
                                    </div>
                                    <div style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
                                        {formatHour(b.slotStartHour)} – {formatHour(b.slotStartHour + b.slotDurationHours)}
                                    </div>
                                </div>
                                <div>
                                    <div className="text-xs text-muted uppercase" style={{ letterSpacing: 0.5, marginBottom: 2 }}>Purpose</div>
                                    <div style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>{b.purpose}</div>
                                </div>
                                <div>
                                    <div className="text-xs text-muted uppercase" style={{ letterSpacing: 0.5, marginBottom: 2 }}>Submitted</div>
                                    <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>{formatDateTime(b.submittedAt)}</div>
                                    {b.resolvedAt && (
                                        <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                                            Resolved: {formatDateTime(b.resolvedAt)}
                                            {b.resolvedBy && ` by ${b.resolvedBy.name}`}
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Audit trail */}
                            {b.auditLogs?.length > 0 && (
                                <div style={{ marginTop: 12, padding: '10px 12px', background: 'var(--bg-secondary)', borderRadius: 'var(--radius-sm)' }}>
                                    <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.5 }}>Status History</div>
                                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                                        {b.auditLogs.map((l, i) => (
                                            <div key={l.id} style={{ fontSize: '0.78rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 4 }}>
                                                {i > 0 && <span>→</span>}
                                                <span className={`status-badge ${l.action === 'submitted' ? 'pending' : l.action}`} style={{ fontSize: '0.7rem' }}>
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
                                    <button className="btn btn-ghost btn-sm" style={{ color: 'var(--red)', borderColor: 'var(--red-border)' }}
                                        disabled={cancelling === b.id}
                                        onClick={() => handleCancel(b.id)}>
                                        {cancelling === b.id ? 'Cancelling…' : '✕ Cancel Booking'}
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
