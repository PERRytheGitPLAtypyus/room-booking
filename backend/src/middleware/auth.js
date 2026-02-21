const jwt = require('jsonwebtoken');
const JWT_SECRET = process.env.JWT_SECRET || 'room-booking-secret-2026';

const authenticate = (req, res, next) => {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
        return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
    }
    try {
        const token = header.split(' ')[1];
        req.user = jwt.verify(token, JWT_SECRET);
        next();
    } catch {
        return res.status(401).json({ error: { code: 'TOKEN_INVALID', message: 'Invalid or expired token' } });
    }
};

const requireRole = (...roles) => (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
        return res.status(403).json({ error: { code: 'FORBIDDEN', message: `Requires role: ${roles.join(' or ')}` } });
    }
    next();
};

module.exports = { authenticate, requireRole, JWT_SECRET };
