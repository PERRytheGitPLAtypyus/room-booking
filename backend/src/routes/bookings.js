const express = require('express');
const router = express.Router();
const { PrismaClient } = require('@prisma/client');
const { authenticate } = require('../middleware/auth');
const prisma = new PrismaClient();

// POST /api/bookings — submit a booking request
router.post('/', authenticate, async (req, res, next) => {
    try {
        const { resourceId, slotDate, slotStartHour, slotDurationHours = 1, purpose, attendeeCount = 1 } = req.body;

        // Validation
        if (!resourceId || !slotDate || slotStartHour === undefined || !purpose) {
            return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'resourceId, slotDate, slotStartHour, purpose are required' } });
        }
        if (!/^\d{4}-\d{2}-\d{2}$/.test(slotDate)) {
            return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'slotDate must be YYYY-MM-DD' } });
        }
        // Prevent past booking
        const slotStart = new Date(`${slotDate}T${String(slotStartHour).padStart(2, '0')}:00:00`);
        if (slotStart < new Date()) {
            return res.status(400).json({ error: { code: 'PAST_SLOT', message: 'Cannot book a slot in the past' } });
        }

        // Booking horizon check
        const maxDaysAhead = req.user.role === 'student' ? 7 : 30;
        const maxDate = new Date();
        maxDate.setDate(maxDate.getDate() + maxDaysAhead);
        if (slotStart > maxDate) {
            return res.status(400).json({ error: { code: 'HORIZON_EXCEEDED', message: `${req.user.role}s can book at most ${maxDaysAhead} days ahead` } });
        }

        // Check resource exists
        const resource = await prisma.resource.findUnique({ where: { id: resourceId } });
        if (!resource || !resource.isActive) {
            return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Resource not found' } });
        }

        // Check all slots are already locked (fast check before creating)
        const hoursNeeded = [];
        for (let h = slotStartHour; h < slotStartHour + slotDurationHours; h++) hoursNeeded.push(h);
        const existingLocks = await prisma.slotLock.findMany({
            where: { resourceId, slotDate, slotHour: { in: hoursNeeded } }
        });
        if (existingLocks.length > 0) {
            return res.status(409).json({ error: { code: 'SLOT_CONFLICT', message: 'One or more slots are already booked. Please refresh.' } });
        }

        // Create booking + audit log in a transaction
        const booking = await prisma.$transaction(async (tx) => {
            const bk = await tx.booking.create({
                data: { resourceId, requestedById: req.user.id, slotDate, slotStartHour, slotDurationHours, purpose, attendeeCount }
            });
            await tx.auditLog.create({
                data: {
                    bookingId: bk.id, actorId: req.user.id, action: 'submitted',
                    metadata: JSON.stringify({ resourceId, slotDate, slotStartHour, slotDurationHours })
                }
            });
            // Faculty bookings are auto-approved
            if (req.user.role === 'faculty') {
                return bk; // admin route handles approval; faculty auto-approve is done via admin approve endpoint
            }
            return bk;
        });

        res.status(201).json(booking);
    } catch (err) { next(err); }
});

// GET /api/bookings/mine — current user's bookings
router.get('/mine', authenticate, async (req, res, next) => {
    try {
        const bookings = await prisma.booking.findMany({
            where: { requestedById: req.user.id },
            include: {
                resource: { select: { id: true, name: true, building: true, type: true } },
                resolvedBy: { select: { id: true, name: true } },
                auditLogs: { orderBy: { occurredAt: 'asc' } }
            },
            orderBy: { submittedAt: 'desc' }
        });
        res.json(bookings);
    } catch (err) { next(err); }
});

// DELETE /api/bookings/:id — cancel own booking
router.delete('/:id', authenticate, async (req, res, next) => {
    try {
        const booking = await prisma.booking.findUnique({ where: { id: req.params.id } });
        if (!booking) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Booking not found' } });
        if (booking.requestedById !== req.user.id && req.user.role !== 'admin') {
            return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Cannot cancel another user\'s booking' } });
        }
        if (['rejected', 'cancelled'].includes(booking.status)) {
            return res.status(409).json({ error: { code: 'ALREADY_RESOLVED', message: 'Booking is already resolved' } });
        }
        // Enforce 2-hour-before rule for non-admins
        if (req.user.role !== 'admin') {
            const slotStart = new Date(`${booking.slotDate}T${String(booking.slotStartHour).padStart(2, '0')}:00:00`);
            const twoHoursBefore = new Date(slotStart.getTime() - 2 * 60 * 60 * 1000);
            if (new Date() > twoHoursBefore) {
                return res.status(409).json({ error: { code: 'TOO_LATE_TO_CANCEL', message: 'Cancellations must be made at least 2 hours before the slot' } });
            }
        }

        await prisma.$transaction(async (tx) => {
            await tx.booking.update({
                where: { id: booking.id },
                data: { status: 'cancelled', resolvedAt: new Date(), resolvedById: req.user.id }
            });
            // Remove slot lock if existed
            await tx.slotLock.deleteMany({ where: { bookingId: booking.id } });
            await tx.auditLog.create({
                data: { bookingId: booking.id, actorId: req.user.id, action: 'cancelled', metadata: '{}' }
            });
        });

        res.json({ message: 'Booking cancelled successfully' });
    } catch (err) { next(err); }
});

module.exports = router;
