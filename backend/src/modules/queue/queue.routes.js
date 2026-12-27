const { Router } = require('express');
const { issueToken, getQueueStatus, callNext, getMyToken } = require('./queue.controller');
const appointmentController = require('./appointment.controller');
const { protect, restrict } = require('../../shared/middleware/auth.middleware');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const router = Router();

const UPLOADS_DIR = path.join(__dirname, '../../../uploads');
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const storage = multer.diskStorage({
	destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
	filename: (_req, file, cb) => {
		const ext = path.extname(file.originalname);
		cb(null, `${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`);
	},
});

const upload = multer({
	storage,
	limits: { fileSize: Number(process.env.MAX_FILE_SIZE) || 10 * 1024 * 1024 },
	fileFilter: (_req, file, cb) => {
		const valid = /pdf|jpg|jpeg|png/.test(path.extname(file.originalname).toLowerCase());
		cb(null, valid);
	},
});

// ===== Original Queue Routes (Hospital Token System) =====
router.post('/token', protect, issueToken);
router.get('/my-token', protect, getMyToken);
router.get('/status/:hospitalId', getQueueStatus);
router.patch('/next', protect, restrict('doctor', 'admin'), callNext);

// ===== DOCTOR ROUTES =====
// Create appointment session
router.post('/appointments', protect, restrict('doctor'), appointmentController.createAppointment);

// Get doctor's appointments (dashboard)
router.get('/doctor/appointments', protect, restrict('doctor'), appointmentController.getDoctorAppointments);
router.get('/doctor/bookings', protect, restrict('doctor'), appointmentController.getDoctorBookings);

// Doctor dashboard analytics trend
router.get('/doctor/analytics', protect, restrict('doctor'), appointmentController.getDoctorAnalytics);

// Doctor CRM - consulted patients list
router.get('/doctor/consulted-patients', protect, restrict('doctor'), appointmentController.getDoctorConsultedPatients);

// Doctor CRM - consulted patient full details
router.get('/doctor/patients/:patientId', protect, restrict('doctor'), appointmentController.getDoctorPatientDetails);

// Get appointment details with patient list
router.get('/doctor/appointments/:appointmentId', protect, restrict('doctor'), appointmentController.getAppointmentDetails);

// Mark patient (present/absent/completed)
router.patch('/doctor/bookings/:bookingId/mark', protect, restrict('doctor'), upload.single('prescriptionFile'), appointmentController.markPatient);

// Doctor can add walk-in/offline patient directly to queue
router.post('/doctor/appointments/:appointmentId/offline-bookings', protect, restrict('doctor'), appointmentController.addOfflinePatientToQueue);

// ===== PATIENT ROUTES =====
// Browse all appointments
router.get('/appointments', appointmentController.getAllAppointments);

// Browse nearby appointments by map location
router.get('/appointments/nearby', appointmentController.getNearbyAppointments);

// Get specific appointment with queue summary
router.get('/appointments/:appointmentId', appointmentController.getAppointmentWithSlots);

// Book a queue token
router.post('/bookings', protect, appointmentController.bookSlot);

// Get my bookings
router.get('/my-bookings', protect, appointmentController.getPatientBookings);

// Submit or update my review for a completed booking
router.patch('/bookings/:bookingId/review', protect, appointmentController.submitBookingReview);

// Cancel booking
router.delete('/bookings/:bookingId', protect, appointmentController.cancelBooking);

// ===== DELETE ROUTES (For clearing data) =====
// These wipe the whole queue. Previously ANY logged-in patient could call them.
// 'admin' cannot be self-registered, so in practice these are disabled; use
// scripts/clearQueueData.js locally instead.
router.delete('/admin/appointments/all', protect, restrict('admin'), appointmentController.deleteAllAppointments);
router.delete('/admin/bookings/all', protect, restrict('admin'), appointmentController.deleteAllBookings);
router.delete('/admin/appointments/:appointmentId', protect, restrict('admin'), appointmentController.deleteAppointmentById);
router.delete('/admin/clear-all', protect, restrict('admin'), appointmentController.clearAllQueueData);

module.exports = router;
