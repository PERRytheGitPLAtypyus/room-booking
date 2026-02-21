import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';

const TYPE_META = {
    seminar_hall: { icon: '🎤', label: 'Seminar Hall', color: 'var(--accent)' },
    lab: { icon: '💻', label: 'Laboratory', color: 'var(--green)' },
    conference_room: { icon: '🗣️', label: 'Conference Room', color: 'var(--purple)' },
    sports_court: { icon: '🏀', label: 'Sports Court', color: 'var(--amber)' },
    other: { icon: '📦', label: 'Other', color: 'var(--text-secondary)' },
};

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
                <div className="flex gap-1 flex-wrap">
                    <select className="form-select" style={{ width: 'auto' }} value={filter.type} onChange={e => setFilter(f => ({ ...f, type: e.target.value }))}>
                        <option value="">All Types</option>
                        {Object.entries(TYPE_META).map(([k, v]) => <option key={k} value={k}>{v.icon} {v.label}</option>)}
                    </select>
                    <select className="form-select" style={{ width: 'auto' }} value={filter.building} onChange={e => setFilter(f => ({ ...f, building: e.target.value }))}>
                        <option value="">All Buildings</option>
                        {buildings.map(b => <option key={b}>{b}</option>)}
                    </select>
                </div>
            </div>

            {loading ? (
                <div className="loading-spinner" />
            ) : filtered.length === 0 ? (
                <div className="empty-state">
                    <div className="emoji">🏢</div>
                    <h3>No resources found</h3>
                    <p>Try adjusting your filters</p>
                </div>
            ) : (
                <div className="grid-3">
                    {filtered.map(resource => {
                        const meta = TYPE_META[resource.type] || TYPE_META.other;
                        const amenities = Array.isArray(resource.amenities) ? resource.amenities : JSON.parse(resource.amenities || '[]');
                        return (
                            <div key={resource.id} className="card card-hover" onClick={() => navigate(`/resources/${resource.id}/book`)}>
                                <div className="resource-type-icon" style={{ background: meta.color + '22' }}>
                                    {meta.icon}
                                </div>
                                <div style={{ fontWeight: 700, fontSize: '1.05rem', marginBottom: 4 }}>{resource.name}</div>
                                <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: 10 }}>
                                    📍 {resource.building}{resource.floor > 0 ? `, Floor ${resource.floor}` : ', Ground Floor'}
                                </div>
                                <div className="resource-meta">
                                    <span className="tag">👥 {resource.capacity} seats</span>
                                    <span className="tag" style={{ background: meta.color + '15', color: meta.color, borderColor: meta.color + '40' }}>{meta.label}</span>
                                    {amenities.slice(0, 3).map(a => <span key={a} className="tag">{a}</span>)}
                                    {amenities.length > 3 && <span className="tag">+{amenities.length - 3} more</span>}
                                </div>
                                <div style={{ marginTop: 16 }}>
                                    <button className="btn btn-primary btn-sm btn-full" onClick={e => { e.stopPropagation(); navigate(`/resources/${resource.id}/book`); }}>
                                        View Availability →
                                    </button>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
