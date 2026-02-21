const express = require('express');
const router = express.Router();
const { PrismaClient } = require('@prisma/client');
const { authenticate, requireRole } = require('../middleware/auth');
const prisma = new PrismaClient();

// GET /api/admin/bookings — all bookings (with filters)
router.get('/bookings', authenticate, requireRole('admin', 'faculty'), async (req, res, next) => {
    try {
        const { status, resourceId } = req.query;
        const where = {};
        if (status) where.status = status;
        if (resourceId) where.resourceId = resourceId;

        const bookings = await prisma.booking.findMany({
            where,
            include: {
                resource: { select: { id: true, name: true, building: true, type: true } },
                requestedBy: { select: { id: true, name: true, email: true, role: true, department: true } },
                resolvedBy: { select: { id: true, name: true } }
            },
            orderBy: { submittedAt: 'asc' }
        });

        // Flag conflicting pending bookings
        const pending = bookings.filter(b => b.status === 'pending');
        const conflictMap = {};
        for (const b of pending) {
            for (let h = b.slotStartHour; h < b.slotStartHour + b.slotDurationHours; h++) {
                const key = `${b.resourceId}|${b.slotDate}|${h}`;
                if (!conflictMap[key]) conflictMap[key] = [];
                conflictMap[key].push(b.id);
            }
        }
        const conflictingIds = new Set(
            Object.values(conflictMap).filter(ids => ids.length > 1).flat()
        );

        res.json(bookings.map(b => ({ ...b, hasConflict: conflictingIds.has(b.id) })));
    } catch (err) { next(err); }
});

// POST /api/admin/bookings/:id/approve — ATOMIC approval with slot locking
router.post('/bookings/:id/approve', authenticate, requireRole('admin', 'faculty'), async (req, res, next) => {
    try {
        const { reason } = req.body;
        const bookingId = req.params.id;

        const result = await prisma.$transaction(async (tx) => {
            // 1. Fetch booking (this is our "select for update" equivalent in SQLite)
            const booking = await tx.booking.findUnique({
                where: { id: bookingId },
                include: { resource: true }
            });

            if (!booking) throw Object.assign(new Error('Booking not found'), { status: 404, code: 'NOT_FOUND' });
            if (booking.status !== 'pending') {
                throw Object.assign(new Error('Booking has already been resolved'), { status: 409, code: 'ALREADY_RESOLVED' });
            }

            // 2. Attempt to insert slot locks for each hour in the booking duration
            const hoursToLock = [];
            for (let h = booking.slotStartHour; h < booking.slotStartHour + booking.slotDurationHours; h++) {
                hoursToLock.push(h);
            }

            // Check for existing locks (UNIQUE constraint guard)
            const existingLocks = await tx.slotLock.findMany({
                where: {
                    resourceId: booking.resourceId,
                    slotDate: booking.slotDate,
                    slotHour: { in: hoursToLock }
                }
            });
            if (existingLocks.length > 0) {
                throw Object.assign(
                    new Error('Slot is already locked by another approved booking'),
                    { status: 409, code: 'SLOT_ALREADY_LOCKED' }
                );
            }

            // 3. Approve the booking
            const updated = await tx.booking.update({
                where: { id: bookingId },
                data: { status: 'approved', resolvedAt: new Date(), resolvedById: req.user.id }
            });

            // 4. Insert slot locks
            for (const h of hoursToLock) {
                await tx.slotLock.create({
                    data: { resourceId: booking.resourceId, bookingId: bookingId, slotDate: booking.slotDate, slotHour: h }
                });
            }

            // 5. Cascade-reject all competing pending bookings for the same slots
            const competingBookings = await tx.booking.findMany({
                where: {
                    id: { not: bookingId },
                    resourceId: booking.resourceId,
                    slotDate: booking.slotDate,
                    status: 'pending',
                    slotStartHour: { lte: booking.slotStartHour + booking.slotDurationHours - 1 }
                }
            });

            const toReject = competingBookings.filter(cb => {
                for (let h = cb.slotStartHour; h < cb.slotStartHour + cb.slotDurationHours; h++) {
                    if (hoursToLock.includes(h)) return true;
                }
                return false;
            });

            for (const cb of toReject) {
                await tx.booking.update({
                    where: { id: cb.id },
                    data: { status: 'rejected', resolvedAt: new Date(), resolvedById: req.user.id }
                });
                await tx.auditLog.create({
                    data: {
                        bookingId: cb.id, actorId: req.user.id, action: 'rejected',
                        reason: 'Slot approved for another request',
                        metadata: JSON.stringify({ approvedBookingId: bookingId })
                    }
                });
            }

            // 6. Audit log for the approved booking
            await tx.auditLog.create({
                data: {
                    bookingId: bookingId, actorId: req.user.id, action: 'approved',
                    reason: reason || null,
                    metadata: JSON.stringify({ rejectedBookings: toReject.map(b => b.id) })
                }
            });

            return { booking: updated, cascadeRejected: toReject.length };
        });

        res.json(result);
    } catch (err) {
        if (err.code === 'P2002') {
            // Prisma unique constraint violation — slot lock conflict
            return res.status(409).json({ error: { code: 'SLOT_ALREADY_LOCKED', message: 'Slot was locked by a concurrent approval. Please refresh.' } });
        }
        next(err);
    }
});

// POST /api/admin/bookings/:id/reject
router.post('/bookings/:id/reject', authenticate, requireRole('admin', 'faculty'), async (req, res, next) => {
    try {
        const { reason } = req.body;
        const bookingId = req.params.id;

        const booking = await prisma.booking.findUnique({ where: { id: bookingId } });
        if (!booking) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Booking not found' } });
        if (booking.status !== 'pending') {
            return res.status(409).json({ error: { code: 'ALREADY_RESOLVED', message: 'Booking has already been resolved' } });
        }

        await prisma.$transaction(async (tx) => {
            await tx.booking.update({
                where: { id: bookingId },
                data: { status: 'rejected', resolvedAt: new Date(), resolvedById: req.user.id }
            });
            await tx.auditLog.create({
                data: { bookingId, actorId: req.user.id, action: 'rejected', reason: reason || null, metadata: '{}' }
            });
        });

        res.json({ message: 'Booking rejected' });
    } catch (err) { next(err); }
});

// GET /api/admin/stats
router.get('/stats', authenticate, requireRole('admin'), async (req, res, next) => {
    try {
        const [total, pending, approved, rejected, resources] = await Promise.all([
            prisma.booking.count(),
            prisma.booking.count({ where: { status: 'pending' } }),
            prisma.booking.count({ where: { status: 'approved' } }),
            prisma.booking.count({ where: { status: 'rejected' } }),
            prisma.resource.count({ where: { isActive: true } }),
        ]);
        res.json({ total, pending, approved, rejected, resources });
    } catch (err) { next(err); }
});

module.exports = router;
