import { Routes, Route, Navigate, NavLink, useNavigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import LoginPage from './pages/LoginPage';
import ResourcesPage from './pages/ResourcesPage';
import BookPage from './pages/BookPage';
import MyBookingsPage from './pages/MyBookingsPage';
import AdminDashboard from './pages/AdminDashboard';
import AuditLogPage from './pages/AuditLogPage';

const Navbar = () => {
    const { user, logout } = useAuth();
    const navigate = useNavigate();

    const handleLogout = () => { logout(); navigate('/login'); };
    const isAdmin = user?.role === 'admin';

    return (
        <nav className={`navbar${isAdmin ? ' admin-mode' : ''}`}>
            <NavLink to="/resources" className="navbar-brand" style={{ textDecoration: 'none' }}>
                <div className="brand-icon">🏛️</div>
                CampusBook
            </NavLink>

            <div className="navbar-nav">
                <NavLink to="/resources" className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>
                    🏢 Resources
                </NavLink>
                <NavLink to="/my-bookings" className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>
                    📋 My Bookings
                </NavLink>
                {(user?.role === 'admin' || user?.role === 'faculty') && (
                    <>
                        <div className="navbar-divider" />
                        <NavLink to="/admin" className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>
                            ⚡ Admin Queue
                        </NavLink>
                    </>
                )}
                {user?.role === 'admin' && (
                    <NavLink to="/audit" className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>
                        🔍 Audit Log
                    </NavLink>
                )}
            </div>

            <div className="navbar-user">
                <span className="text-sm text-muted" style={{ fontWeight: 500 }}>{user?.name}</span>
                <span className={`role-badge ${user?.role}`}>{user?.role}</span>
                <button className="btn btn-ghost btn-sm" onClick={handleLogout}>Sign out</button>
            </div>
        </nav>
    );
};

const ProtectedRoute = ({ children, roles }) => {
    const { user, loading } = useAuth();
    if (loading) return (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
            <div className="loading-spinner" />
        </div>
    );
    if (!user) return <Navigate to="/login" replace />;
    if (roles && !roles.includes(user.role)) return <Navigate to="/resources" replace />;
    return children;
};

const AppLayout = ({ children }) => (
    <div className="app-layout">
        <Navbar />
        <main className="main-content">{children}</main>
    </div>
);

export default function App() {
    return (
        <AuthProvider>
            <Routes>
                <Route path="/login" element={<LoginPage />} />
                <Route path="/resources" element={
                    <ProtectedRoute>
                        <AppLayout><ResourcesPage /></AppLayout>
                    </ProtectedRoute>
                } />
                <Route path="/resources/:id/book" element={
                    <ProtectedRoute>
                        <AppLayout><BookPage /></AppLayout>
                    </ProtectedRoute>
                } />
                <Route path="/my-bookings" element={
                    <ProtectedRoute>
                        <AppLayout><MyBookingsPage /></AppLayout>
                    </ProtectedRoute>
                } />
                <Route path="/admin" element={
                    <ProtectedRoute roles={['admin', 'faculty']}>
                        <AppLayout><AdminDashboard /></AppLayout>
                    </ProtectedRoute>
                } />
                <Route path="/audit" element={
                    <ProtectedRoute roles={['admin']}>
                        <AppLayout><AuditLogPage /></AppLayout>
                    </ProtectedRoute>
                } />
                <Route path="*" element={<Navigate to="/resources" replace />} />
            </Routes>
        </AuthProvider>
    );
}
