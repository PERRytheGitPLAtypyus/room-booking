import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';

const TYPE_META = {
    seminar_hall: { icon: '🎤', label: 'Seminar Hall', color: '#2563EB' },
    lab: { icon: '💻', label: 'Laboratory', color: '#16A34A' },
    conference_room: { icon: '🗣️', label: 'Conference Room', color: '#7C3AED' },
    sports_court: { icon: '🏀', label: 'Sports Court', color: '#D97706' },
    other: { icon: '📦', label: 'Other', color: '#8A97B0' },
};

function SkeletonCard() {
    return (
        <div className="skeleton-card">
            <div className="skeleton skeleton-icon" />
            <div className="skeleton skeleton-title" />
            <div className="skeleton skeleton-line" style={{ width: '80%' }} />
            <div className="skeleton skeleton-line" style={{ width: '50%' }} />
            <div className="skeleton skeleton-line" style={{ width: '90%', marginTop: 16 }} />
        </div>
    );
}

export default function ResourcesPage() {
    const [resources, setResources] = useState([]);
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState({ type: '', building: '' });
    const navigate = useNavigate();

    useEffect(() => {
        setLoading(true);
        api.getResources(Object.fromEntries(Object.entries(filter).filter(([, v]) => v)))
            .then(setResources)
            .catch(console.error)
            .finally(() => setLoading(false));
    }, [filter]);

    const buildings = [...new Set(resources.map(r => r.building))];
    const filtered = resources.filter(r =>
        (!filter.type || r.type === filter.type) &&
        (!filter.building || r.building === filter.building)
    );

    return (
        <div>
            <div className="page-header-row page-header">
                <div>
                    <h1 className="page-title">Campus Resources</h1>
                    <p className="page-subtitle">Browse and book spaces across campus</p>
                </div>
            </div>

            {/* Filter toolbar */}
            <div className="filter-toolbar">
                <label>Filter by:</label>
                <select
                    className="form-select"
                    style={{ width: 'auto', padding: '6px 12px', fontSize: '0.85rem' }}
                    value={filter.type}
                    onChange={e => setFilter(f => ({ ...f, type: e.target.value }))}
                >
                    <option value="">All Types</option>
                    {Object.entries(TYPE_META).map(([k, v]) =>
                        <option key={k} value={k}>{v.icon} {v.label}</option>
                    )}
                </select>
                <select
                    className="form-select"
                    style={{ width: 'auto', padding: '6px 12px', fontSize: '0.85rem' }}
                    value={filter.building}
                    onChange={e => setFilter(f => ({ ...f, building: e.target.value }))}
                >
                    <option value="">All Buildings</option>
                    {buildings.map(b => <option key={b}>{b}</option>)}
                </select>
                {(filter.type || filter.building) && (
                    <button
                        className="btn btn-ghost btn-sm"
                        onClick={() => setFilter({ type: '', building: '' })}
                        style={{ marginLeft: 'auto', color: 'var(--red-text)' }}
                    >
                        ✕ Clear
                    </button>
                )}
            </div>

            {loading ? (
                <div className="grid-3">
                    {[1, 2, 3, 4, 5, 6].map(n => <SkeletonCard key={n} />)}
                </div>
            ) : filtered.length === 0 ? (
                <div className="empty-state">
                    <span className="emoji">🏢</span>
                    <h3>No resources found</h3>
                    <p>Try adjusting your filters</p>
                </div>
            ) : (
                <div className="grid-3">
                    {filtered.map(resource => {
                        const meta = TYPE_META[resource.type] || TYPE_META.other;
                        const amenities = Array.isArray(resource.amenities)
                            ? resource.amenities
                            : JSON.parse(resource.amenities || '[]');
                        return (
                            <div
                                key={resource.id}
                                className="card card-hover"
                                style={{ padding: 0, overflow: 'hidden' }}
                                onClick={() => navigate(`/resources/${resource.id}/book`)}
                            >
                                {/* Colored top strip */}
                                <div style={{
                                    height: 4,
                                    background: meta.color,
                                    borderRadius: 'var(--radius-lg) var(--radius-lg) 0 0',
                                }} />
                                <div style={{ padding: '1.25rem 1.5rem 1.5rem' }}>
                                    <div className="resource-type-icon" style={{ background: meta.color + '18' }}>
                                        {meta.icon}
                                    </div>
                                    <div style={{ fontWeight: 700, fontSize: '1rem', marginBottom: 4, color: 'var(--text-primary)' }}>
                                        {resource.name}
                                    </div>
                                    <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: 12 }}>
                                        📍 {resource.building}{resource.floor > 0 ? `, Floor ${resource.floor}` : ', Ground Floor'}
                                    </div>
                                    <div className="resource-meta">
                                        <span className="tag">👥 {resource.capacity} seats</span>
                                        <span className="tag" style={{ background: meta.color + '14', color: meta.color, borderColor: meta.color + '30' }}>
                                            {meta.label}
                                        </span>
                                        {amenities.slice(0, 2).map(a => <span key={a} className="tag">{a}</span>)}
                                        {amenities.length > 2 && <span className="tag">+{amenities.length - 2} more</span>}
                                    </div>
                                    <div style={{ marginTop: 16 }}>
                                        <button
                                            className="btn btn-primary btn-sm btn-full"
                                            onClick={e => { e.stopPropagation(); navigate(`/resources/${resource.id}/book`); }}
                                        >
                                            View Availability →
                                        </button>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
