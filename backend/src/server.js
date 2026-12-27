require('dotenv').config();

// Medication reminder times ("09:00") are interpreted in the server's local
// timezone. Cloud hosts run in UTC, which would fire a 9 AM IST dose at 2:30 PM.
// Pin the process timezone before any Date is created.
if (!process.env.TZ) process.env.TZ = process.env.APP_TIMEZONE || 'Asia/Kolkata';

if (!process.env.JWT_SECRET) {
    console.error('❌ JWT_SECRET is not set — refusing to start.');
    process.exit(1);
}

const http = require('http');
const { Server } = require('socket.io');
const app = require('./app');
const connectDB = require('./config/db');
const medicationModule = require('./modules/medication');
const { initFirebaseAdmin } = require('./config/firebase.admin');
require('dotenv').config();

const PORT = process.env.PORT || 5001;

connectDB();

// Initialise Firebase Admin at startup so auth errors surface immediately
initFirebaseAdmin();

const server = http.createServer(app);

const io = new Server(server, {
    cors: { origin: '*', methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'] },
});

app.set('io', io);

// Socket.IO handler — queue & doctor booking rooms
io.on('connection', (socket) => {
    console.log(`🔌 Client connected: ${socket.id}`);

    // Join hospital queue room (original)
    socket.on('join-hospital', (hospitalId) => {
        socket.join(`hospital-${hospitalId}`);
        console.log(`Socket ${socket.id} joined hospital-${hospitalId}`);
    });

    // Join doctor room for real-time booking updates
    // This room receives full booking details (name, phone, symptoms), so only
    // the authenticated doctor themself may join it.
    socket.on('join-doctor', (doctorId) => {
        if (!socket.userId || String(socket.userId) !== String(doctorId)) return;
        socket.join(`doctor-${doctorId}`);
        console.log(`Socket ${socket.id} joined doctor-${doctorId}`);
    });

    // Join slots room for specific doctor and date
    socket.on('join-slots', ({ doctorId, date }) => {
        const room = `slots-${doctorId}-${date}`;
        socket.join(room);
        console.log(`Socket ${socket.id} joined ${room}`);
    });

    // Join appointment queue room for live token updates
    socket.on('join-appointment-queue', (appointmentId) => {
        const room = `appointment-${appointmentId}`;
        socket.join(room);
        console.log(`Socket ${socket.id} joined ${room}`);
    });

    socket.on('disconnect', () => {
        console.log(`❌ Client disconnected: ${socket.id}`);
    });
});

// Medication module handles its own Socket.IO setup + reminder scheduler
medicationModule.init(io);

server.listen(PORT, () => {
    console.log(`🚀 ArogyaLok server running on port ${PORT}`);
    console.log(`📡 Environment: ${process.env.NODE_ENV}`);
});
