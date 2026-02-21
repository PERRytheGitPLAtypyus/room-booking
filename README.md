o# CampusBook — Room & Resource Booking System

A production-grade, full-stack college room booking system built for ForgeAscend V1.0.

## Quick Start

### Prerequisites
- Node.js 18+
- npm 9+

### 1. Backend Setup

```bash
cd backend
npm install
npx prisma db push
node src/seed.js
npm run dev
# API runs at http://localhost:3001
```

### 2. Frontend Setup

```bash
cd frontend
npm install
npm run dev
# App runs at http://localhost:5173
```

## Demo Accounts

| Role    | Email                      | Password    |
|---------|----------------------------|-------------|
| Admin   | admin@college.edu          | admin123    |
| Faculty | faculty.cs@college.edu     | faculty123  |
| Faculty | faculty.ec@college.edu     | faculty123  |
| Student | student1@college.edu       | student123  |
| Student | student2@college.edu       | student123  |
| Student | student3@college.edu       | student123  |

## Demo Scenario (5-minute walkthrough)

1. **Login as Student** → Browse Resources → Select "Seminar Hall A" → Pick tomorrow's date → Select 10:00 AM slot → Submit booking request
2. **Open new tab, login as Student 2** → Same resource & slot → Submit another request (conflict scenario created)
3. **Login as Admin** → Admin Queue → See both requests with ⚡ Conflict badge → Approve one → Observe the other auto-rejected with cascade message
4. **Admin → Audit Log** → See full trail: submitted → submitted → approved → rejected
5. **Student 1 → My Bookings** → Status: ✅ Approved with audit history visible
6. **Student 2 → My Bookings** → Status: ✕ Rejected (slot approved for another request)

## Architecture

```
frontend/  (React + Vite)
  src/
    pages/        LoginPage, ResourcesPage, BookPage, MyBookingsPage, AdminDashboard, AuditLogPage
    context/      AuthContext (JWT session management)
    api.js        Typed API client

backend/  (Node.js + Express)
  src/
    routes/       auth, resources, bookings, admin, audit
    middleware/   JWT authentication + role guard
    seed.js       Demo data
  prisma/
    schema.prisma Users, Resources, Bookings, SlotLocks, AuditLog
```

## Key Technical Points (for demo defense)

- **Double-booking prevention**: `UNIQUE(resource_id, slot_date, slot_hour)` on `SlotLocks` table
- **Atomic approval**: Admin approval runs in a single DB transaction — approve + lock slots + cascade-reject competitors
- **Audit trail**: Every state change recorded in `AuditLog` (insert-only)
- **Slot locking model**: `SlotLocks` is separate from `Bookings` — pending requests don't hold locks
- **Role-scoped visibility**: Pending request details visible only to admin; students see aggregate count
- **Past-slot guard**: Backend rejects booking attempts for past dates/hours
- **Booking horizons**: Students: 7 days ahead; Faculty: 30 days ahead
