const asyncHandler = require('../../../shared/utils/asyncHandler');
const medicationService = require('../services/medication.service');
const { sendSuccess } = require('../../../shared/utils/response');

/* ---- CRUD -------------------------------------------------------- */

// Fields a patient may set on their own medication. userId, prescribedByDoctorId,
// prescribedByDoctorName, adherenceHistory are server-controlled: accepting them
// from req.body let a user create reminders in someone else's account, move a
// medication to another user, or fake a "prescribed by Dr X" label.
const PATIENT_EDITABLE_FIELDS = ['medicineName', 'dosage', 'scheduleTimes', 'startDate', 'endDate'];
const pickEditable = (body = {}) =>
    PATIENT_EDITABLE_FIELDS.reduce((acc, key) => {
        if (body[key] !== undefined) acc[key] = body[key];
        return acc;
    }, {});

const createMedication = asyncHandler(async (req, res) => {
    const med = await medicationService.createMedication(req.user._id, pickEditable(req.body));
    sendSuccess(res, med, 'Medication created', 201);
});

const getMedications = asyncHandler(async (req, res) => {
    const meds = await medicationService.getMedications(req.user._id);
    sendSuccess(res, meds, 'Medications fetched');
});

const getMedication = asyncHandler(async (req, res) => {
    const med = await medicationService.getMedicationById(req.params.id, req.user._id);
    if (!med) return res.status(404).json({ success: false, message: 'Not found' });
    sendSuccess(res, med, 'Medication fetched');
});

const updateMedication = asyncHandler(async (req, res) => {
    const med = await medicationService.updateMedication(req.params.id, req.user._id, pickEditable(req.body));
    if (!med) return res.status(404).json({ success: false, message: 'Not found' });
    sendSuccess(res, med, 'Medication updated');
});

const deleteMedication = asyncHandler(async (req, res) => {
    await medicationService.deleteMedication(req.params.id, req.user._id);
    sendSuccess(res, null, 'Medication deactivated');
});

/* ---- Reminders --------------------------------------------------- */

const getTodayReminders = asyncHandler(async (req, res) => {
    const reminders = await medicationService.getTodayReminders(req.user._id);
    sendSuccess(res, reminders, "Today's reminders");
});

const respondToReminder = asyncHandler(async (req, res) => {
    const { status } = req.body; // 'taken' or 'skipped'
    const log = await medicationService.respondToReminder(req.params.id, req.user._id, status);
    if (!log) {
        return res.status(404).json({
            success: false,
            message: 'Reminder not found or already responded',
        });
    }
    sendSuccess(res, log, `Reminder marked as ${status}`);
});

const getAdherenceStats = asyncHandler(async (req, res) => {
    const days = parseInt(req.query.days, 10) || 7;
    const stats = await medicationService.getAdherenceStats(req.user._id, days);
    sendSuccess(res, stats, 'Adherence stats');
});

const getDoctorMedicationSummary = asyncHandler(async (req, res) => {
    const days = parseInt(req.query.days, 10) || 30;
    const summary = await medicationService.getDoctorMedicationSummary(req.user._id, days);
    sendSuccess(res, summary, 'Doctor medication summary');
});

module.exports = {
    createMedication,
    getMedications,
    getMedication,
    updateMedication,
    deleteMedication,
    getTodayReminders,
    respondToReminder,
    getAdherenceStats,
    getDoctorMedicationSummary,
};
