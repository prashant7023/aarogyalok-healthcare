/**
 * Dev-only: move the existing (non-demo) doctors and their OPD sessions to Kota,
 * so they show up in "Find doctors nearby" next to the demo clinics.
 *
 * Usage (from backend/):
 *   node scripts/relocateDoctorsToKota.js            -> back up current values, then relocate
 *   node scripts/relocateDoctorsToKota.js --restore  -> put the original addresses/coordinates back
 *
 * Before changing anything it writes every original value (appointment address +
 * location, doctor clinicAddress) to a JSON backup next to the project:
 *   d:\hack\_backup_before_claude_fixes\db_doctor_locations_backup.json
 * An existing backup is never overwritten, so --restore always returns to the
 * very first state. Demo accounts (@demo.aarogyalok.in) are skipped.
 *
 * Areas are real Kota neighbourhoods; coordinates are approximate.
 */
const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const mongoose = require('mongoose');
const Appointment = require('../src/modules/queue/appointment.model');
const Doctor = require('../src/modules/auth/doctor.model');

const BACKUP_FILE = path.resolve(__dirname, '../../../_backup_before_claude_fixes/db_doctor_locations_backup.json');
const DEMO_EMAIL = /@demo\.aarogyalok\.in$/i;
const CENTER = { lat: 25.14526, lng: 75.82632 };

// km north, km east from the centre. Chosen so they don't sit on top of the demo clinics.
const AREAS = [
    { area: 'Keshavpura', at: [-1.6, 2.2] },
    { area: 'Sri Nathpuram', at: [-2.0, 0.6] },
    { area: 'Rajeev Gandhi Nagar', at: [0.6, 3.6] },
    { area: 'Borkhera', at: [2.0, -1.5] },
    { area: 'Swami Vivekanand Nagar', at: [-1.8, -0.4] },
    { area: 'Rawatbhata Road', at: [-3.0, -2.5] },
    { area: 'Chhawni', at: [4.6, 2.6] },
    { area: 'Ballabhbari', at: [5.0, 1.2] },
    { area: 'Baran Road', at: [-3.5, 4.5] },
    { area: 'DCM Road', at: [-4.2, 3.0] },
    { area: 'Bhimganj Mandi', at: [6.5, 3.5] },
    { area: 'Kota Junction', at: [7.5, 4.2] },
    { area: 'Kaithoon Road', at: [-5.0, 1.0] },
];

const toLatLng = ([north, east]) => ({
    lat: Number((CENTER.lat + north / 110.574).toFixed(6)),
    lng: Number((CENTER.lng + east / (111.32 * Math.cos((CENTER.lat * Math.PI) / 180))).toFixed(6)),
});

async function backup(appointments, doctors) {
    if (fs.existsSync(BACKUP_FILE)) {
        console.log(`Backup already exists, keeping the original: ${BACKUP_FILE}`);
        return;
    }
    fs.mkdirSync(path.dirname(BACKUP_FILE), { recursive: true });
    const data = {
        createdAt: new Date().toISOString(),
        appointments: appointments.map((a) => ({ _id: String(a._id), address: a.address, location: a.location ?? null })),
        doctors: doctors.map((d) => ({ _id: String(d._id), clinicAddress: d.clinicAddress ?? null })),
    };
    fs.writeFileSync(BACKUP_FILE, JSON.stringify(data, null, 2));
    console.log(`Backed up ${data.appointments.length} sessions and ${data.doctors.length} doctors to ${BACKUP_FILE}`);
}

async function restore() {
    if (!fs.existsSync(BACKUP_FILE)) throw new Error(`No backup found at ${BACKUP_FILE}`);
    const data = JSON.parse(fs.readFileSync(BACKUP_FILE, 'utf-8'));
    for (const a of data.appointments) {
        const update = a.location
            ? { $set: { address: a.address, location: a.location } }
            : { $set: { address: a.address }, $unset: { location: 1 } };
        await Appointment.updateOne({ _id: a._id }, update);
    }
    for (const d of data.doctors) {
        const update = d.clinicAddress == null ? { $unset: { clinicAddress: 1 } } : { $set: { clinicAddress: d.clinicAddress } };
        await Doctor.updateOne({ _id: d._id }, update);
    }
    console.log(`Restored ${data.appointments.length} sessions and ${data.doctors.length} doctors from backup.`);
}

async function relocate() {
    const demoDoctorIds = (await Doctor.find({ email: DEMO_EMAIL }).distinct('_id')).map(String);
    const appointments = (await Appointment.find({}).lean()).filter((a) => !demoDoctorIds.includes(String(a.doctorId)));
    const doctors = await Doctor.find({ email: { $not: DEMO_EMAIL } }).select('name clinicAddress').lean();

    await backup(appointments, doctors);

    // One area per doctor: doctors with sessions first (stable order), then the rest.
    const idsWithSessions = [...new Set(appointments.map((a) => String(a.doctorId)))];
    const otherIds = doctors.map((d) => String(d._id)).filter((id) => !idsWithSessions.includes(id));
    const order = [...idsWithSessions, ...otherIds];
    const areaFor = new Map(order.map((id, i) => [id, AREAS[i % AREAS.length]]));

    const rows = [];
    for (const id of order) {
        const { area, at } = areaFor.get(id);
        const { lat, lng } = toLatLng(at);
        const address = `${area}, Kota, Rajasthan`;
        const sessions = appointments.filter((a) => String(a.doctorId) === id);

        if (sessions.length) {
            await Appointment.updateMany(
                { _id: { $in: sessions.map((a) => a._id) } },
                { $set: { address, location: { type: 'Point', coordinates: [lng, lat] } } }
            );
        }
        const doctor = doctors.find((d) => String(d._id) === id);
        if (doctor) await Doctor.updateOne({ _id: id }, { $set: { clinicAddress: address } });

        rows.push({
            doctor: doctor?.name || sessions[0]?.doctorName || id,
            area,
            km_from_point: Math.hypot(at[0], at[1]).toFixed(1),
            sessions_moved: sessions.length,
            was: sessions[0]?.address || doctor?.clinicAddress || '(none)',
        });
    }
    console.table(rows);
}

(async () => {
    if (process.env.NODE_ENV === 'production') {
        console.error('Refusing to run with NODE_ENV=production');
        process.exit(1);
    }
    await mongoose.connect(process.env.MONGO_URI);
    if (process.argv.includes('--restore')) await restore();
    else await relocate();
    await mongoose.disconnect();
})().catch(async (err) => {
    console.error('Failed:', err.message);
    await mongoose.disconnect().catch(() => {});
    process.exit(1);
});
