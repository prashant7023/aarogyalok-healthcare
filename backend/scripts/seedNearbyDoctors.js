/**
 * Dev-only: seed demo doctors, clinics and OPD sessions around a map point,
 * so "Find doctors nearby" and the OPD queue have something to show.
 *
 * Usage (from backend/):
 *   node scripts/seedNearbyDoctors.js                    -> seed around Kota (default point)
 *   node scripts/seedNearbyDoctors.js --lat 25.14 --lng 75.82
 *   node scripts/seedNearbyDoctors.js --remove           -> delete all demo data again
 *
 * Every account it creates uses an @demo.aarogyalok.in email and the password
 * Test@123. Re-running first deletes ONLY those demo accounts and their
 * sessions/bookings, then recreates them. Real users are never touched.
 *
 * Doctor and clinic names are fictional. Clinic coordinates are placed in real
 * Kota neighbourhoods but are approximate.
 */
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
if (!process.env.TZ) process.env.TZ = process.env.APP_TIMEZONE || 'Asia/Kolkata';

const mongoose = require('mongoose');
const Doctor = require('../src/modules/auth/doctor.model');
const Patient = require('../src/modules/auth/patient.model');
const Appointment = require('../src/modules/queue/appointment.model');
const Booking = require('../src/modules/queue/booking.model');

const DEMO_DOMAIN = '@demo.aarogyalok.in';
const PASSWORD = 'Test@123';

const arg = (name) => {
    const i = process.argv.indexOf(`--${name}`);
    return i > -1 ? process.argv[i + 1] : undefined;
};
const REMOVE = process.argv.includes('--remove');
const CENTER = {
    lat: Number(arg('lat') ?? 25.14526),
    lng: Number(arg('lng') ?? 75.82632),
};

// Offsets (km north, km east) from the centre point. Areas are Kota
// neighbourhoods; with the default centre the pins land roughly in them.
const DOCTORS = [
    { name: 'Dr. Anjali Mathur', spec: 'General Physician', qual: 'MBBS, MD (Medicine)', exp: 14, fee: 400, dur: 8, start: '09:00', end: '13:00', clinic: 'Mathur Family Clinic', area: 'Dadabari', at: [0.8, -0.3] },
    { name: 'Dr. Vikram Singh Hada', spec: 'Cardiologist', qual: 'MBBS, MD, DM (Cardiology)', exp: 19, fee: 900, dur: 15, start: '10:00', end: '14:00', clinic: 'Hada Heart Care', area: 'Talwandi', at: [-0.5, 2.0] },
    { name: 'Dr. Neelam Sharma', spec: 'Pediatrician', qual: 'MBBS, MD (Pediatrics)', exp: 11, fee: 500, dur: 10, start: '09:30', end: '13:30', clinic: 'Little Steps Child Clinic', area: 'Mahaveer Nagar', at: [-1.1, 1.2] },
    { name: 'Dr. Rakesh Meena', spec: 'Orthopedic', qual: 'MBBS, MS (Ortho)', exp: 16, fee: 700, dur: 12, start: '17:00', end: '20:30', clinic: 'Meena Bone & Joint Centre', area: 'Vigyan Nagar', at: [0.2, 2.8] },
    { name: 'Dr. Sana Qureshi', spec: 'Dermatologist', qual: 'MBBS, MD (Dermatology)', exp: 8, fee: 600, dur: 10, start: '11:00', end: '15:00', clinic: 'Clear Skin Clinic', area: 'Jawahar Nagar', at: [0.4, 1.3] },
    { name: 'Dr. Manoj Agarwal', spec: 'ENT Specialist', qual: 'MBBS, MS (ENT)', exp: 21, fee: 550, dur: 10, start: '10:00', end: '13:00', clinic: 'Agarwal ENT Centre', area: 'Gumanpura', at: [3.3, 1.7] },
    { name: 'Dr. Priyanka Jain', spec: 'Gynecologist', qual: 'MBBS, MS (Obs & Gynae)', exp: 13, fee: 650, dur: 15, start: '16:00', end: '19:30', clinic: 'Jain Women’s Clinic', area: 'Indra Vihar', at: [-0.8, 2.6] },
    { name: 'Dr. Arvind Gupta', spec: 'Neurologist', qual: 'MBBS, MD, DM (Neurology)', exp: 17, fee: 1000, dur: 20, start: '11:00', end: '14:00', clinic: 'Kota Neuro Clinic', area: 'Aerodrome Circle', at: [1.4, 2.4] },
    { name: 'Dr. Farhan Ansari', spec: 'Gastroenterologist', qual: 'MBBS, MD, DM (Gastro)', exp: 12, fee: 850, dur: 15, start: '18:00', end: '21:00', clinic: 'Digestive Care Clinic', area: 'Shopping Centre', at: [3.9, 1.9] },
    { name: 'Dr. Kavita Rathore', spec: 'Pulmonologist', qual: 'MBBS, MD (Chest & TB)', exp: 10, fee: 600, dur: 12, start: '09:00', end: '12:00', clinic: 'Breathe Easy Chest Clinic', area: 'Nayapura', at: [3.8, 0.7] },
    { name: 'Dr. Sameer Bhatnagar', spec: 'Psychiatrist', qual: 'MBBS, MD (Psychiatry)', exp: 9, fee: 800, dur: 25, start: '15:00', end: '19:00', clinic: 'MindWell Clinic', area: 'Rangbari', at: [-2.3, -1.2] },
    { name: 'Dr. Ritu Saxena', spec: 'Dentist', qual: 'BDS, MDS', exp: 7, fee: 300, dur: 15, start: '10:00', end: '14:00', clinic: 'Smile Line Dental', area: 'Kunhadi', at: [5.9, -0.2] },
];

const PATIENTS = [
    { name: 'Rohit Verma', age: 34, gender: 'Male' },
    { name: 'Sunita Devi', age: 52, gender: 'Female' },
    { name: 'Aman Choudhary', age: 19, gender: 'Male' },
    { name: 'Meera Kanwar', age: 27, gender: 'Female' },
    { name: 'Harish Soni', age: 61, gender: 'Male' },
    { name: 'Pooja Yadav', age: 31, gender: 'Female' },
    { name: 'Imran Khan', age: 45, gender: 'Male' },
    { name: 'Geeta Bairwa', age: 38, gender: 'Female' },
];

const COMPLAINTS = {
    'General Physician': ['Fever and body ache for 2 days', 'Cough and mild sore throat', 'Feeling weak, low appetite'],
    Cardiologist: ['Chest discomfort while climbing stairs', 'BP follow-up', 'Palpitations at night'],
    Pediatrician: ['Child has fever since yesterday', 'Vaccination visit', 'Loose motions, 1 day'],
    Orthopedic: ['Knee pain while walking', 'Lower back pain', 'Wrist pain after a fall'],
    Dermatologist: ['Itchy rash on arms', 'Acne follow-up', 'Hair fall'],
    'ENT Specialist': ['Ear pain and blocked ear', 'Sinus congestion', 'Sore throat for a week'],
    Gynecologist: ['Irregular periods', 'Routine check-up', 'Pregnancy follow-up'],
    Neurologist: ['Frequent headaches', 'Numbness in fingers', 'Dizziness'],
    Gastroenterologist: ['Acidity after meals', 'Stomach pain', 'Constipation'],
    Pulmonologist: ['Breathlessness on exertion', 'Cough for 3 weeks', 'Asthma follow-up'],
    Psychiatrist: ['Trouble sleeping', 'Anxiety follow-up', 'Low mood for weeks'],
    Dentist: ['Toothache', 'Bleeding gums', 'Cleaning'],
};

const REVIEWS = [
    [5, 'Explained everything clearly and did not rush.'],
    [4, 'Good doctor, the wait was about 20 minutes.'],
    [5, 'Very helpful. The token system saved a lot of time.'],
    [4, 'Treatment worked well.'],
    [3, 'Doctor was fine, the clinic was crowded.'],
];

// km offset -> lat/lng (1 deg lat ~ 110.57 km; 1 deg lng ~ 111.32 km * cos(lat))
const offset = ([north, east]) => {
    const lat = CENTER.lat + north / 110.574;
    const lng = CENTER.lng + east / (111.32 * Math.cos((CENTER.lat * Math.PI) / 180));
    return { lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) };
};

const dayAt = (daysFromToday) => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() + daysFromToday);
    return d;
};

const phoneFor = (i) => `98${String(29000000 + i * 7919).slice(0, 8)}`;
const pick = (arr, i) => arr[i % arr.length];

// Matches only emails ending in @demo.aarogyalok.in (every dot escaped, anchored at the end)
const DEMO_EMAIL = new RegExp(`${DEMO_DOMAIN.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');

async function removeDemoData() {
    const demoDoctors = await Doctor.find({ email: DEMO_EMAIL }).select('_id').lean();
    const doctorIds = demoDoctors.map((d) => d._id);
    const appointmentIds = await Appointment.find({ doctorId: { $in: doctorIds } }).distinct('_id');
    const bookings = await Booking.deleteMany({ appointmentId: { $in: appointmentIds } });
    const appointments = await Appointment.deleteMany({ _id: { $in: appointmentIds } });
    const doctors = await Doctor.deleteMany({ _id: { $in: doctorIds } });
    const patients = await Patient.deleteMany({ email: DEMO_EMAIL });
    return { doctors: doctors.deletedCount, patients: patients.deletedCount, appointments: appointments.deletedCount, bookings: bookings.deletedCount };
}

async function seed() {
    // Demo patients (so bookings and reviews belong to real accounts)
    const patients = [];
    for (const [i, p] of PATIENTS.entries()) {
        const email = `${p.name.toLowerCase().replace(/\s+/g, '.')}${DEMO_DOMAIN}`;
        patients.push(await Patient.create({ name: p.name, email, password: PASSWORD, role: 'patient', phone: phoneFor(i) }));
    }

    const summary = [];
    for (const [i, d] of DOCTORS.entries()) {
        const { lat, lng } = offset(d.at);
        const email = `${d.name.replace(/^Dr\.\s*/, '').toLowerCase().replace(/[^a-z]+/g, '.')}${DEMO_DOMAIN}`.replace('.@', '@');
        const address = `${d.clinic}, ${d.area}, Kota, Rajasthan`;
        const location = { type: 'Point', coordinates: [lng, lat] };

        const doctor = await Doctor.create({
            name: d.name,
            email,
            password: PASSWORD,
            role: 'doctor',
            phone: phoneFor(100 + i),
            specialization: d.spec,
            qualification: d.qual,
            experience: d.exp,
            consultationFee: d.fee,
            patientDuration: d.dur,
            workingDays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
            workingHours: { start: d.start, end: d.end },
            clinicAddress: address,
        });

        const base = {
            doctorId: doctor._id,
            doctorName: d.name,
            title: `${d.spec} OPD`,
            specialization: d.spec,
            scheduleStartTime: d.start,
            consultationDurationMinutes: d.dur,
            price: d.fee,
            address,
            location,
        };

        // 1) Yesterday: finished session with seen patients and reviews -> real ratings
        const past = await Appointment.create({ ...base, appointmentDate: dayAt(-1), status: 'completed' });
        const pastCount = 3 + (i % 3);
        const reviews = [];
        for (let t = 1; t <= pastCount; t++) {
            const pt = pick(patients, i + t);
            const pInfo = pick(PATIENTS, i + t);
            const [rating, comment] = pick(REVIEWS, i + t);
            const booking = await Booking.create({
                appointmentId: past._id,
                patientId: pt._id,
                patientName: pt.name,
                patientPhone: pt.phone,
                patientAge: pInfo.age,
                patientGender: pInfo.gender,
                description: pick(COMPLAINTS[d.spec], t),
                tokenNumber: t,
                status: 'completed',
                markedBy: 'completed',
                patientReview: { rating, comment, reviewedAt: new Date() },
                doctorPrescription: 'Medicines as discussed. Review after 5 days if not better.',
            });
            reviews.push({ bookingId: booking._id, patientId: pt._id, rating, comment, reviewedAt: new Date() });
        }
        past.totalTokensIssued = pastCount;
        await past.save();
        doctor.ratingReviews = reviews;
        doctor.ratingCount = reviews.length;
        doctor.rating = Number((reviews.reduce((s, r) => s + r.rating, 0) / reviews.length).toFixed(2));
        await doctor.save();

        // 2) Today: a live queue. First tokens already seen, the rest waiting,
        //    plus one walk-in added at the desk.
        const today = await Appointment.create({ ...base, appointmentDate: dayAt(0), status: 'active' });
        const seen = i % 3;
        const waiting = 2 + (i % 4);
        let token = 0;
        for (let k = 0; k < seen + waiting; k++) {
            token += 1;
            const pt = pick(patients, i * 2 + k);
            const pInfo = pick(PATIENTS, i * 2 + k);
            const isSeen = k < seen;
            await Booking.create({
                appointmentId: today._id,
                patientId: pt._id,
                patientName: pt.name,
                patientPhone: pt.phone,
                patientAge: pInfo.age,
                patientGender: pInfo.gender,
                description: pick(COMPLAINTS[d.spec], k),
                tokenNumber: token,
                status: isSeen ? 'completed' : 'confirmed',
                markedBy: isSeen ? 'completed' : 'pending',
            });
        }
        token += 1;
        await Booking.create({
            appointmentId: today._id,
            patientId: null,
            patientName: pick(['Ramesh Prajapat', 'Kamla Bai', 'Suresh Nagar', 'Lalita Mehra'], i),
            patientAge: 40 + (i % 25),
            patientGender: i % 2 ? 'Female' : 'Male',
            description: `Walk-in: ${pick(COMPLAINTS[d.spec], i + 1).toLowerCase()}`,
            tokenNumber: token,
            isOfflineEntry: true,
        });
        today.totalTokensIssued = token;
        today.currentTokenNumber = seen + 1;
        await today.save();

        // 3) Next 6 working days: open sessions, a couple already booked
        let created = 0;
        for (let day = 1; created < 6; day++) {
            const date = dayAt(day);
            if (date.getDay() === 0) continue; // closed on Sundays
            const apt = await Appointment.create({ ...base, appointmentDate: date, status: 'active' });
            const pre = created < 2 ? 1 + ((i + created) % 2) : 0;
            for (let t = 1; t <= pre; t++) {
                const pt = pick(patients, i + day + t);
                const pInfo = pick(PATIENTS, i + day + t);
                await Booking.create({
                    appointmentId: apt._id,
                    patientId: pt._id,
                    patientName: pt.name,
                    patientPhone: pt.phone,
                    patientAge: pInfo.age,
                    patientGender: pInfo.gender,
                    description: pick(COMPLAINTS[d.spec], t + day),
                    tokenNumber: t,
                });
            }
            if (pre) {
                apt.totalTokensIssued = pre;
                apt.currentTokenNumber = 1;
                await apt.save();
            }
            created += 1;
        }

        const km = Math.hypot(d.at[0], d.at[1]).toFixed(1);
        summary.push({ doctor: d.name, specialization: d.spec, area: d.area, km_from_point: km, rating: doctor.rating, email });
    }
    return { summary, patients: patients.map((p) => p.email) };
}

(async () => {
    if (process.env.NODE_ENV === 'production') {
        console.error('Refusing to run with NODE_ENV=production');
        process.exit(1);
    }
    if (!Number.isFinite(CENTER.lat) || !Number.isFinite(CENTER.lng)) {
        console.error('Invalid --lat / --lng');
        process.exit(1);
    }

    await mongoose.connect(process.env.MONGO_URI);
    await Appointment.createIndexes(); // only creates missing indexes (2dsphere for $geoNear); never drops any

    const removed = await removeDemoData();
    console.log('Removed previous demo data:', removed);

    if (REMOVE) {
        await mongoose.disconnect();
        return;
    }

    const { summary, patients } = await seed();
    console.log(`\nSeeded ${summary.length} doctors around ${CENTER.lat}, ${CENTER.lng}:`);
    console.table(summary);
    console.log('Demo patients:', patients.join(', '));
    console.log(`\nEvery demo account's password: ${PASSWORD}`);
    await mongoose.disconnect();
})().catch(async (err) => {
    console.error('Failed:', err.message);
    await mongoose.disconnect().catch(() => {});
    process.exit(1);
});
