const express = require('express');
const router = express.Router();
const { PrismaClient } = require('@prisma/client');
const { authenticate, requireRole } = require('../middleware/auth');
const prisma = new PrismaClient();

// GET /api/resources — list all active resources
router.get('/', authenticate, async (req, res, next) => {
    try {
        const { type, building } = req.query;
        const where = { isActive: true };
        if (type) where.type = type;
        if (building) where.building = { contains: building };
        const resources = await prisma.resource.findMany({ where, orderBy: [{ building: 'asc' }, { name: 'asc' }] });
        res.json(resources.map(r => ({ ...r, amenities: JSON.parse(r.amenities) })));
    } catch (err) { next(err); }
});

// GET /api/resources/:id — single resource
router.get('/:id', authenticate, async (req, res, next) => {
    try {
        const resource = await prisma.resource.findUnique({ where: { id: req.params.id } });
        if (!resource || !resource.isActive) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Resource not found' } });
        res.json({ ...resource, amenities: JSON.parse(resource.amenities) });
    } catch (err) { next(err); }
});

// GET /api/resources/:id/availability?date=YYYY-MM-DD
// Returns slot states for a given resource and date
router.get('/:id/availability', authenticate, async (req, res, next) => {
    try {
        const { date } = req.query;
        if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
            return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'date query param (YYYY-MM-DD) required' } });
        }
        const resourceId = req.params.id;

        // Fetch all bookings for this resource+date
        const bookings = await prisma.booking.findMany({
            where: { resourceId, slotDate: date, status: { in: ['pending', 'approved'] } },
            include: { requestedBy: { select: { id: true, name: true, role: true, department: true } } }
        });

        // Fetch locked slots
        const locks = await prisma.slotLock.findMany({ where: { resourceId, slotDate: date } });
        const lockedHours = new Set(locks.map(l => l.slotHour));

        const now = new Date();
        const slots = [];
        for (let hour = 8; hour <= 21; hour++) {
            const isPast = new Date(`${date}T${String(hour).padStart(2, '0')}:00:00`) < now;
            const isLocked = lockedHours.has(hour);
            const hourBookings = bookings.filter(b => {
                for (let h = b.slotStartHour; h < b.slotStartHour + b.slotDurationHours; h++) {
                    if (h === hour) return true;
                }
                return false;
            });

            const pendingBookings = hourBookings.filter(b => b.status === 'pending');
            const approvedBooking = hourBookings.find(b => b.status === 'approved');

            let state = 'available';
            if (isPast) state = 'past';
            else if (isLocked || approvedBooking) state = 'approved';
            else if (pendingBookings.length > 0) state = 'pending';

            const slot = { hour, state, isPast };

            // Role-based details
            if (req.user.role === 'admin') {
                slot.pendingBookings = pendingBookings.map(b => ({
                    id: b.id, requestedBy: b.requestedBy, purpose: b.purpose,
                    attendeeCount: b.attendeeCount, submittedAt: b.submittedAt
                }));
                slot.approvedBooking = approvedBooking ? {
                    id: approvedBooking.id, requestedBy: approvedBooking.requestedBy,
                    purpose: approvedBooking.purpose, attendeeCount: approvedBooking.attendeeCount
                } : null;
                slot.pendingCount = pendingBookings.length;
            } else {
                slot.pendingCount = pendingBookings.length;
                const myPending = pendingBookings.find(b => b.requestedById === req.user.id);
                slot.myBooking = myPending ? { id: myPending.id, status: 'pending' } : null;
                if (approvedBooking) {
                    slot.approvedInfo = { department: approvedBooking.requestedBy.department, purpose: approvedBooking.purpose };
                }
            }
            slots.push(slot);
        }
        res.json({ resourceId, date, slots });
    } catch (err) { next(err); }
});

// POST /api/resources — admin only
router.post('/', authenticate, requireRole('admin'), async (req, res, next) => {
    try {
        const { name, type, building, floor = 0, capacity, amenities = [] } = req.body;
        if (!name || !type || !building || !capacity) {
            return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'name, type, building, capacity required' } });
        }
        const resource = await prisma.resource.create({
            data: { name, type, building, floor, capacity, amenities: JSON.stringify(amenities) }
        });
        res.status(201).json({ ...resource, amenities: JSON.parse(resource.amenities) });
    } catch (err) { next(err); }
});

module.exports = router;
