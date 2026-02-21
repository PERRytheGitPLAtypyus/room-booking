import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const ROLE_DOT_COLORS = {
    Admin: '#D97706',
    Faculty: '#0D9488',
    Student: '#7C3AED',
};

export default function LoginPage() {
    const [tab, setTab] = useState('login');
    const [form, setForm] = useState({ name: '', email: '', password: '', role: 'student', department: 'Computer Science' });
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const { login, register } = useAuth();
    const navigate = useNavigate();

    const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setLoading(true);
        try {
            if (tab === 'login') {
                await login(form.email, form.password);
            } else {
                await register(form);
            }
            navigate('/resources');
        } catch (err) {
            setError(err.message || 'An error occurred');
        } finally {
            setLoading(false);
        }
    };

    const fillDemo = (email, pass) => {
        setForm(f => ({ ...f, email, password: pass }));
        setTab('login');
    };

    const DEMO_USERS = [
        { label: 'Admin', email: 'admin@college.edu', pass: 'admin123' },
        { label: 'Faculty', email: 'faculty.cs@college.edu', pass: 'faculty123' },
        { label: 'Student', email: 'student1@college.edu', pass: 'student123' },
    ];

    return (
        <div className="auth-page">
            <div className="auth-card">
                <div className="auth-logo">
                    <div className="brand-icon" style={{ width: 52, height: 52, fontSize: '1.5rem', margin: '0 auto 1rem' }}>🏛️</div>
                    <h1>CampusBook</h1>
                    <p>Room &amp; Resource Booking System</p>
                </div>

                {/* Tab toggle — styled as pill segmented control */}
                <div className="auth-tabs">
                    <button className={`auth-tab ${tab === 'login' ? 'active' : ''}`} onClick={() => setTab('login')}>Sign In</button>
                    <button className={`auth-tab ${tab === 'register' ? 'active' : ''}`} onClick={() => setTab('register')}>Register</button>
                </div>

                {error && <div className="alert alert-error">⚠️ {error}</div>}

                <form onSubmit={handleSubmit}>
                    {tab === 'register' && (
                        <>
                            <div className="form-group">
                                <label className="form-label">Full Name</label>
                                <input className="form-input" value={form.name} onChange={e => set('name', e.target.value)} placeholder="Your full name" required />
                            </div>
                            <div className="form-group">
                                <label className="form-label">Role</label>
                                <select className="form-select" value={form.role} onChange={e => set('role', e.target.value)}>
                                    <option value="student">Student</option>
                                    <option value="faculty">Faculty</option>
                                </select>
                            </div>
                            <div className="form-group">
                                <label className="form-label">Department</label>
                                <select className="form-select" value={form.department} onChange={e => set('department', e.target.value)}>
                                    {['Computer Science', 'Electronics', 'Mechanical', 'Civil', 'Electrical', 'Management', 'Other'].map(d =>
                                        <option key={d}>{d}</option>
                                    )}
                                </select>
                            </div>
                        </>
                    )}
                    <div className="form-group">
                        <label className="form-label">Email</label>
                        <input className="form-input" type="email" value={form.email} onChange={e => set('email', e.target.value)} placeholder="you@college.edu" required />
                    </div>
                    <div className="form-group" style={{ marginBottom: '1.4rem' }}>
                        <label className="form-label">Password</label>
                        <input className="form-input" type="password" value={form.password} onChange={e => set('password', e.target.value)} placeholder="••••••••" required />
                    </div>
                    <button className="btn btn-primary btn-full btn-lg" type="submit" disabled={loading}>
                        {loading ? '⏳ Please wait…' : tab === 'login' ? 'Sign In →' : 'Create Account →'}
                    </button>
                </form>

                <div className="demo-creds mt-2">
                    <div style={{ fontWeight: 700, marginBottom: 10, color: 'var(--text-secondary)', fontSize: '0.78rem', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                        🔑 Quick Demo Login
                    </div>
                    {DEMO_USERS.map(d => (
                        <div key={d.label} className="demo-cred-row">
                            <span>
                                <span className="demo-cred-dot" style={{ background: ROLE_DOT_COLORS[d.label] }} />
                                <strong>{d.label}</strong>
                                <span style={{ color: 'var(--text-muted)', marginLeft: 4, fontSize: '0.78rem' }}>{d.email}</span>
                            </span>
                            <button className="btn btn-ghost btn-sm" style={{ fontSize: '0.72rem', padding: '2px 8px' }}
                                onClick={() => fillDemo(d.email, d.pass)}>Use</button>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}
