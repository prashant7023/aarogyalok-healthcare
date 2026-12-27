/**
 * Dev-only: reset a user's password.
 *
 * Usage (from backend/):
 *   node scripts/resetPassword.js                      -> ps@gmail.com / Test@123
 *   node scripts/resetPassword.js <email> <newPassword>
 *
 * Uses doc.save() so the model's pre-save hook hashes the password (once).
 */
const path = require('path');
// Load backend/.env regardless of the folder the script is run from.
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const mongoose = require('mongoose');
const Patient = require('../src/modules/auth/patient.model');
const Doctor = require('../src/modules/auth/doctor.model');

const email = (process.argv[2] || 'kavyapatel@gmail.com').toLowerCase().trim();
const newPassword = process.argv[3] || 'Test@123';

(async () => {
    if (process.env.NODE_ENV === 'production') {
        console.error('Refusing to run with NODE_ENV=production');
        process.exit(1);
    }

    await mongoose.connect(process.env.MONGO_URI);
    console.log(`Connected to MongoDB host: ${mongoose.connection.host}`);

    const user =
        (await Patient.findOne({ email }).select('+password')) ||
        (await Doctor.findOne({ email }).select('+password'));

    if (!user) {
        console.error(`No patient or doctor found with email ${email}`);
        await mongoose.disconnect();
        process.exit(1);
    }

    user.password = newPassword;
    await user.save();
    console.log(`Password updated for ${email} (${user.role}).`);

    await mongoose.disconnect();
})().catch((err) => {
    console.error('Failed:', err.message);
    process.exit(1);
});
