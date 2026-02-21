const BASE = '/api';

const getToken = () => localStorage.getItem('token');

const request = async (method, path, body) => {
    const headers = { 'Content-Type': 'application/json' };
    const token = getToken();
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const res = await fetch(`${BASE}${path}`, {
        method,
        headers,
        body: body ? JSON.stringify(body) : undefined,
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw { status: res.status, ...data.error };
    return data;
};

export const api = {
    // Auth
    login: (body) => request('POST', '/auth/login', body),
    register: (body) => request('POST', '/auth/register', body),
    me: () => request('GET', '/auth/me'),

    // Resources
    getResources: (params = {}) => {
        const q = new URLSearchParams(params).toString();
        return request('GET', `/resources${q ? '?' + q : ''}`);
    },
    getResource: (id) => request('GET', `/resources/${id}`),
    getAvailability: (id, date) => request('GET', `/resources/${id}/availability?date=${date}`),
    createResource: (body) => request('POST', '/resources', body),

    // Bookings
    submitBooking: (body) => request('POST', '/bookings', body),
    getMyBookings: () => request('GET', '/bookings/mine'),
    cancelBooking: (id) => request('DELETE', `/bookings/${id}`),

    // Admin
    getAllBookings: (params = {}) => {
        const q = new URLSearchParams(params).toString();
        return request('GET', `/admin/bookings${q ? '?' + q : ''}`);
    },
    approveBooking: (id, body = {}) => request('POST', `/admin/bookings/${id}/approve`, body),
    rejectBooking: (id, body = {}) => request('POST', `/admin/bookings/${id}/reject`, body),
    getStats: () => request('GET', '/admin/stats'),

    // Audit
    getAuditLog: (params = {}) => {
        const q = new URLSearchParams(params).toString();
        return request('GET', `/audit${q ? '?' + q : ''}`);
    },
};
