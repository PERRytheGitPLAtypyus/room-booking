import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';

const formatDate = (d) => d.toISOString().split('T')[0];
const addDays = (d, n) => { const r = new Date(d); r.setDate(r.getDate() + n); return r; };

const formatHour = (h) => {
    const suffix = h >= 12 ? 'PM' : 'AM';
    const display = h % 12 === 0 ? 12 : h % 12;
    return `${display}:00 ${suffix}`;
};

export default function BookPage() {
    const { id } = useParams();
    const { user } = useAuth();
    const navigate = useNavigate();

    const [resource, setResource] = useState(null);
    const [selectedDate, setSelectedDate] = useState(formatDate(addDays(new Date(), 1)));
    const [availability, setAvailability] = useState(null);
    const [selectedSlots, setSelectedSlots] = useState([]);
    const [loadingAvail, setLoadingAvail] = useState(false);
    const [showModal, setShowModal] = useState(false);
    const [form, setForm] = useState({ purpose: '', attendeeCount: 1 });
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');

    useEffect(() => {
        api.getResource(id).then(setResource).catch(() => navigate('/resources'));
    }, [id]);

    const loadAvailability = useCallback(() => {
        setLoadingAvail(true);
        setSelectedSlots([]);
        api.getAvailability(id, selectedDate)
            .then(data => setAvailability(data))
            .catch(console.error)
            .finally(() => setLoadingAvail(false));
    }, [id, selectedDate]);

    useEffect(() => { loadAvailability(); }, [loadAvailability]);

    const maxDays = user?.role === 'student' ? 7 : 30;
    const dates = Array.from({ length: maxDays }, (_, i) => formatDate(addDays(new Date(), i + 1)));

    const isContiguous = (slots) => {
        if (slots.length <= 1) return true;
        const sorted = [...slots].sort((a, b) => a - b);
        for (let i = 1; i < sorted.length; i++) {
            if (sorted[i] - sorted[i - 1] !== 1) return false;
        }
        return true;
    };

    const handleSlotClick = (hour, state) => {
        if (state !== 'available') return;
        const next = selectedSlots.includes(hour)
            ? selectedSlots.filter(h => h !== hour)
            : [...selectedSlots, hour].sort((a, b) => a - b);
        if (!isContiguous(next)) {
            setError('Please select contiguous time slots only.');
            return;
        }
        setError('');
        setSelectedSlots(next);
    };

    const handleSubmitBooking = async () => {
        if (!form.purpose.trim()) { setError('Please enter a purpose'); return; }
        if (selectedSlots.length === 0) { setError('Please select at least one time slot'); return; }
        setError('');
        setSubmitting(true);
        try {
            await api.submitBooking({
                resourceId: id,
                slotDate: selectedDate,
                slotStartHour: Math.min(...selectedSlots),
                slotDurationHours: selectedSlots.length,
                purpose: form.purpose,
                attendeeCount: parseInt(form.attendeeCount),
            });
            setSuccess('Booking request submitted! Awaiting admin approval.');
            setShowModal(false);
            setSelectedSlots([]);
            setForm({ purpose: '', attendeeCount: 1 });
            loadAvailability();
        } catch (err) {
            setError(err.message || 'Failed to submit booking');
        } finally {
            setSubmitting(false);
        }
    };

    const slotState = (slot) => {
        if (selectedSlots.includes(slot.hour)) return slot.state === 'available' ? 'available selected' : slot.state;
        if (slot.myBooking) return 'my-pending';
        return slot.state;
    };

    const slotLabel = (slot) => {
        if (selectedSlots.includes(slot.hour)) return '✓ Selected';
        if (slot.state === 'available') return 'Free';
        if (slot.state === 'approved') return '🔒 Booked';
        if (slot.state === 'pending') return `⏳ ${slot.pendingCount} pending`;
        if (slot.state === 'past') return '—';
        return slot.state;
    };

    const slotTooltip = (slot) => {
        if (slot.state === 'approved' && slot.approvedInfo) {
            return `${slot.approvedInfo.department}\n${slot.approvedInfo.purpose}`;
        }
        if (slot.state === 'pending' && user?.role === 'admin' && slot.pendingBookings?.length) {
            return slot.pendingBookings.map(b => `${b.requestedBy.name}: ${b.purpose}`).join('\n');
        }
        return null;
    };

    if (!resource) return (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '4rem' }}>
            <div className="loading-spinner" />
        </div>
    );

    const amenities = Array.isArray(resource.amenities)
        ? resource.amenities
        : JSON.parse(resource.amenities || '[]');

    return (
        <div>
            {/* Breadcrumb + header */}
            <div className="page-header">
                <Link to="/resources" style={{ color: 'var(--text-muted)', fontSize: '0.82rem', display: 'inline-flex', alignItems: 'center', gap: 4, marginBottom: 8 }}>
                    ← Back to Resources
                </Link>
                <h1 className="page-title">{resource.name}</h1>
                <div className="flex gap-1 flex-wrap mt-1">
                    <span className="tag">📍 {resource.building}{resource.floor > 0 ? `, Floor ${resource.floor}` : ''}</span>
                    <span className="tag">👥 {resource.capacity} capacity</span>
                    {amenities.map(a => <span key={a} className="tag">{a}</span>)}
                </div>
            </div>

            {success && <div className="alert alert-success">✅ {success}</div>}
            {error && <div className="alert alert-error">⚠️ {error}</div>}

            <div className="grid-2">
                {/* Date selector */}
                <div className="card">
                    <h3 style={{ fontWeight: 700, marginBottom: 14, fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.6px' }}>
                        Select Date
                    </h3>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7 }}>
                        {dates.map(d => {
                            const dateObj = new Date(d + 'T00:00:00');
                            return (
                                <button
                                    key={d}
                                    className={`date-pill ${selectedDate === d ? 'active' : ''}`}
                                    onClick={() => setSelectedDate(d)}
                                >
                                    <span className="day-name">
                                        {dateObj.toLocaleDateString('en-IN', { weekday: 'short' })}
                                    </span>
                                    <span className="day-num">{dateObj.getDate()}</span>
                                    <span className="month-name">
                                        {dateObj.toLocaleDateString('en-IN', { month: 'short' })}
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                </div>

                {/* Legend + selection summary */}
                <div className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                    <div>
                        <h3 style={{ fontWeight: 700, marginBottom: 14, fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.6px' }}>
                            Legend
                        </h3>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
                            {[
                                { cls: 'available', label: 'Available — click to select' },
                                { cls: 'pending', label: 'Pending approval' },
                                { cls: 'approved', label: 'Booked / Locked' },
                                { cls: 'past', label: 'Past (read-only)' },
                                { cls: 'my-pending', label: 'Your pending request' },
                            ].map(({ cls, label }) => (
                                <div key={cls} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                    <div
                                        className={`slot-cell ${cls}`}
                                        style={{ width: 56, height: 24, flex: 'none', fontSize: '0.65rem', borderRadius: 4 }}
                                    />
                                    <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>{label}</span>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Selected slot summary */}
                    {selectedSlots.length > 0 && (
                        <div style={{
                            marginTop: 18,
                            padding: '14px',
                            background: 'var(--green-dim)',
                            borderRadius: 'var(--radius-sm)',
                            border: '1.5px solid var(--green-border)',
                        }}>
                            <div style={{ color: 'var(--green-text)', fontWeight: 700, fontSize: '0.92rem' }}>
                                ✓ {selectedSlots.length} slot{selectedSlots.length > 1 ? 's' : ''} selected
                            </div>
                            <div style={{ color: 'var(--text-secondary)', fontSize: '0.82rem', marginTop: 2 }}>
                                {formatHour(Math.min(...selectedSlots))} – {formatHour(Math.max(...selectedSlots) + 1)}
                            </div>
                            <button
                                className="btn btn-success btn-sm btn-full"
                                style={{ marginTop: 10 }}
                                onClick={() => setShowModal(true)}
                            >
                                Book This Slot →
                            </button>
                        </div>
                    )}
                </div>
            </div>

            {/* Availability Grid */}
            <div className="card mt-3">
                <div className="flex-between mb-2">
                    <h3 style={{ fontWeight: 700, fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.6px' }}>
                        Availability — {new Date(selectedDate + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'long', month: 'long', day: 'numeric' })}
                    </h3>
                    <button className="btn btn-ghost btn-sm" onClick={loadAvailability}>🔄 Refresh</button>
                </div>

                {loadingAvail ? (
                    <div className="loading-spinner" />
                ) : availability ? (
                    <div className="slot-grid">
                        {availability.slots.map(slot => {
                            const tip = slotTooltip(slot);
                            return (
                                <div key={slot.hour} className="slot-row">
                                    <div className="slot-time-label">{formatHour(slot.hour)}</div>
                                    <div className="tooltip-wrap">
                                        <div
                                            className={`slot-cell ${slotState(slot)}`}
                                            onClick={() => handleSlotClick(slot.hour, slot.state)}
                                        >
                                            {slotLabel(slot)}
                                        </div>
                                        {tip && <div className="tooltip">{tip}</div>}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                ) : (
                    <div className="empty-state" style={{ padding: '2rem' }}>
                        <span className="emoji">📅</span>
                        <h3>No availability data</h3>
                        <p>Failed to load slots — try refreshing</p>
                    </div>
                )}
            </div>

            {/* Booking Modal */}
            {showModal && (
                <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setShowModal(false)}>
                    <div className="modal-box">
                        <div className="modal-title">📅 Confirm Booking Request</div>

                        {/* Booking summary panel */}
                        <div className="modal-summary-panel">
                            <div style={{ fontWeight: 700, color: 'var(--text-primary)', marginBottom: 4 }}>{resource.name}</div>
                            <div style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>
                                {new Date(selectedDate + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}
                            </div>
                            <div style={{ color: 'var(--accent)', fontWeight: 700, marginTop: 4 }}>
                                🕐 {formatHour(Math.min(...selectedSlots))} – {formatHour(Math.max(...selectedSlots) + 1)}
                                <span style={{ fontWeight: 400, color: 'var(--text-muted)', marginLeft: 6 }}>
                                    ({selectedSlots.length} hr{selectedSlots.length > 1 ? 's' : ''})
                                </span>
                            </div>
                        </div>

                        {error && <div className="alert alert-error">⚠️ {error}</div>}

                        <div className="form-group">
                            <label className="form-label">Purpose / Event Description *</label>
                            <textarea className="form-textarea" rows={3}
                                placeholder="e.g., Project presentation for ML course, Group study session..."
                                value={form.purpose}
                                onChange={e => setForm(f => ({ ...f, purpose: e.target.value }))} />
                        </div>
                        <div className="form-group">
                            <label className="form-label">Expected Attendees</label>
                            <input className="form-input" type="number" min={1} max={resource.capacity}
                                value={form.attendeeCount}
                                onChange={e => setForm(f => ({ ...f, attendeeCount: e.target.value }))} />
                            <div className="form-hint">Max capacity: {resource.capacity}</div>
                        </div>

                        {user?.role === 'student' && (
                            <div className="alert alert-info" style={{ marginBottom: 0 }}>
                                ℹ️ Student bookings require admin approval. Track status in "My Bookings".
                            </div>
                        )}

                        <div className="modal-actions">
                            <button className="btn btn-ghost" onClick={() => setShowModal(false)} disabled={submitting}>Cancel</button>
                            <button className="btn btn-primary" onClick={handleSubmitBooking} disabled={submitting}>
                                {submitting ? '⏳ Submitting…' : 'Submit Request'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
