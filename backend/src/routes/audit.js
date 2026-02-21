const express = require('express');
const router = express.Router();
const { PrismaClient } = require('@prisma/client');
const { authenticate, requireRole } = require('../middleware/auth');
const prisma = new PrismaClient();

// GET /api/audit?bookingId=&actorId=&action=
router.get('/', authenticate, requireRole('admin'), async (req, res, next) => {
    try {
        const { bookingId, actorId, action } = req.query;
        const where = {};
        if (bookingId) where.bookingId = bookingId;
        if (actorId) where.actorId = actorId;
        if (action) where.action = action;

        const logs = await prisma.auditLog.findMany({
            where,
            include: {
                actor: { select: { id: true, name: true, role: true } },
                booking: {
                    include: {
                        resource: { select: { name: true, building: true } },
                        requestedBy: { select: { name: true, department: true } }
                    }
                }
            },
            orderBy: { occurredAt: 'desc' },
            take: 200
        });

        res.json(logs.map(l => ({ ...l, metadata: JSON.parse(l.metadata || '{}') })));
    } catch (err) { next(err); }
});

module.exports = router;
