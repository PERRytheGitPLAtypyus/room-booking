const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');
const prisma = new PrismaClient();

async function main() {
    console.log('🌱 Seeding database...');

    // Users
    const adminHash = await bcrypt.hash('admin123', 10);
    const facultyHash = await bcrypt.hash('faculty123', 10);
    const studentHash = await bcrypt.hash('student123', 10);

    const admin = await prisma.user.upsert({
        where: { email: 'admin@college.edu' },
        update: {},
        create: { name: 'Dr. Admin Singh', email: 'admin@college.edu', password: adminHash, role: 'admin', department: 'Administration' }
    });

    const faculty1 = await prisma.user.upsert({
        where: { email: 'faculty.cs@college.edu' },
        update: {},
        create: { name: 'Prof. Ravi Kumar', email: 'faculty.cs@college.edu', password: facultyHash, role: 'faculty', department: 'Computer Science' }
    });

    const faculty2 = await prisma.user.upsert({
        where: { email: 'faculty.ec@college.edu' },
        update: {},
        create: { name: 'Prof. Meera Iyer', email: 'faculty.ec@college.edu', password: facultyHash, role: 'faculty', department: 'Electronics' }
    });

    const student1 = await prisma.user.upsert({
        where: { email: 'student1@college.edu' },
        update: {},
        create: { name: 'Arjun Sharma', email: 'student1@college.edu', password: studentHash, role: 'student', department: 'Computer Science' }
    });

    const student2 = await prisma.user.upsert({
        where: { email: 'student2@college.edu' },
        update: {},
        create: { name: 'Priya Nair', email: 'student2@college.edu', password: studentHash, role: 'student', department: 'Electronics' }
    });

    const student3 = await prisma.user.upsert({
        where: { email: 'student3@college.edu' },
        update: {},
        create: { name: 'Karthik Raj', email: 'student3@college.edu', password: studentHash, role: 'student', department: 'Mechanical' }
    });

    // Resources
    const resources = await Promise.all([
        prisma.resource.upsert({
            where: { name: 'Seminar Hall A' },
            update: {},
            create: { name: 'Seminar Hall A', type: 'seminar_hall', building: 'Main Block', floor: 1, capacity: 120, amenities: JSON.stringify(['Projector', 'AC', 'Microphone', 'Whiteboard']) }
        }),
        prisma.resource.upsert({
            where: { name: 'Seminar Hall B' },
            update: {},
            create: { name: 'Seminar Hall B', type: 'seminar_hall', building: 'Main Block', floor: 2, capacity: 80, amenities: JSON.stringify(['Projector', 'AC', 'Whiteboard']) }
        }),
        prisma.resource.upsert({
            where: { name: 'CS Lab 1' },
            update: {},
            create: { name: 'CS Lab 1', type: 'lab', building: 'Tech Block', floor: 0, capacity: 40, amenities: JSON.stringify(['40 PCs', 'AC', 'Projector', 'High-Speed Internet']) }
        }),
        prisma.resource.upsert({
            where: { name: 'CS Lab 2' },
            update: {},
            create: { name: 'CS Lab 2', type: 'lab', building: 'Tech Block', floor: 0, capacity: 40, amenities: JSON.stringify(['40 PCs', 'AC', 'Projector']) }
        }),
        prisma.resource.upsert({
            where: { name: 'Electronics Lab' },
            update: {},
            create: { name: 'Electronics Lab', type: 'lab', building: 'Tech Block', floor: 1, capacity: 30, amenities: JSON.stringify(['Oscilloscopes', 'Soldering Stations', 'AC']) }
        }),
        prisma.resource.upsert({
            where: { name: 'Conference Room 1' },
            update: {},
            create: { name: 'Conference Room 1', type: 'conference_room', building: 'Admin Block', floor: 1, capacity: 20, amenities: JSON.stringify(['Smart TV', 'AC', 'Video Conferencing', 'Whiteboard']) }
        }),
        prisma.resource.upsert({
            where: { name: 'Conference Room 2' },
            update: {},
            create: { name: 'Conference Room 2', type: 'conference_room', building: 'Admin Block', floor: 2, capacity: 12, amenities: JSON.stringify(['Smart TV', 'AC', 'Whiteboard']) }
        }),
        prisma.resource.upsert({
            where: { name: 'Basketball Court' },
            update: {},
            create: { name: 'Basketball Court', type: 'sports_court', building: 'Sports Complex', floor: 0, capacity: 20, amenities: JSON.stringify(['Floodlights', 'Scoreboards']) }
        }),
        prisma.resource.upsert({
            where: { name: 'Badminton Court A' },
            update: {},
            create: { name: 'Badminton Court A', type: 'sports_court', building: 'Sports Complex', floor: 0, capacity: 4, amenities: JSON.stringify(['Floodlights', 'Net']) }
        }),
        prisma.resource.upsert({
            where: { name: 'AV Equipment Room' },
            update: {},
            create: { name: 'AV Equipment Room', type: 'other', building: 'Main Block', floor: 0, capacity: 1, amenities: JSON.stringify(['Cameras', 'Tripods', 'Lighting Kits', 'Microphones']) }
        }),
    ]);

    console.log(`✅ Created ${resources.length} resources`);
    console.log('');
    console.log('👤 Demo Accounts:');
    console.log('  Admin:   admin@college.edu       / admin123');
    console.log('  Faculty: faculty.cs@college.edu  / faculty123');
    console.log('  Faculty: faculty.ec@college.edu  / faculty123');
    console.log('  Student: student1@college.edu    / student123');
    console.log('  Student: student2@college.edu    / student123');
    console.log('  Student: student3@college.edu    / student123');
    console.log('');
    console.log('🎉 Seed complete!');
}

main().catch(console.error).finally(() => prisma.$disconnect());
