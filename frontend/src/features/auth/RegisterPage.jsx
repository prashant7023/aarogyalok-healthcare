import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import useAuthStore from './authStore';
import AuthAside from './AuthAside';
import api from '../../shared/utils/api';

const ROLES = [
    { value: 'patient', label: 'I am a patient' },
    { value: 'doctor', label: 'I am a doctor' },
];

const SPECIALIZATIONS = [
    'General Physician', 'Cardiologist', 'Dermatologist', 'ENT Specialist', 'Gastroenterologist',
    'Gynecologist', 'Neurologist', 'Orthopedic', 'Pediatrician', 'Psychiatrist', 'Pulmonologist', 'Urologist',
];

export default function RegisterPage() {
    const [form, setForm] = useState({
        name: '', email: '', password: '', role: 'patient',
        // Doctor-only fields. These were in state before but never rendered, so
        // doctors signed up without a specialization and the symptom checker
        // could never route patients to them.
        phone: '', specialization: '', qualification: '', experience: '', consultationFee: '', clinicAddress: '',
    });
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const navigate = useNavigate();
    const isDoctor = form.role === 'doctor';

    const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        if (isDoctor && !form.specialization) {
            setError('Choose your specialization so patients can find you.');
            return;
        }
        setLoading(true);
        try {
            const { name, email, password, role, ...extra } = form;
            const extraData = isDoctor
                ? Object.fromEntries(
                    Object.entries(extra)
                        .filter(([, v]) => v !== '')
                        .map(([k, v]) => [k, ['experience', 'consultationFee'].includes(k) ? Number(v) : v])
                )
                : {};
            const res = await api.post('/auth/register', { name, email, password, role, ...extraData });
            const { user, token } = res.data.data;
            useAuthStore.getState().setAuth(user, token);
            navigate('/');
        } catch (err) {
            setError(err.response?.data?.message || 'Could not create the account. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="auth-page">
            <AuthAside title={isDoctor ? 'Run your OPD without the crowd at the door.' : 'Know your turn before you leave home.'}>
                {isDoctor
                    ? 'Open a session, let patients take tokens online, add walk-ins at the desk, and see each patient’s history before they sit down.'
                    : 'Book an OPD token, watch the queue move from your phone, and keep every prescription and report in one place.'}
            </AuthAside>

            <main className="auth-main">
                <div className="auth-shell" style={{ maxWidth: isDoctor ? 480 : 400 }}>
                    <h2>Create an account</h2>
                    <p style={{ marginBottom: '1.25rem' }}>Takes about a minute.</p>

                    <div className="segmented" role="group" aria-label="Account type" style={{ marginBottom: '1.25rem' }}>
                        {ROLES.map((r) => (
                            <button
                                key={r.value}
                                type="button"
                                aria-pressed={form.role === r.value}
                                onClick={() => setForm((f) => ({ ...f, role: r.value }))}
                            >
                                {r.label}
                            </button>
                        ))}
                    </div>

                    {error && <div className="alert alert-error" role="alert" style={{ marginBottom: '1rem' }}>{error}</div>}

                    <form onSubmit={handleSubmit}>
                        <div className="form-group">
                            <label htmlFor="reg-name">Full name</label>
                            <input id="reg-name" className="input" autoComplete="name" placeholder={isDoctor ? 'Dr. Ramesh Kumar' : 'Ramesh Kumar'} value={form.name} onChange={set('name')} required />
                        </div>
                        <div className="form-group">
                            <label htmlFor="reg-email">Email</label>
                            <input id="reg-email" className="input" type="email" autoComplete="email" placeholder="name@example.com" value={form.email} onChange={set('email')} required />
                        </div>
                        <div className="form-group">
                            <label htmlFor="reg-password">Password</label>
                            <input id="reg-password" className="input" type="password" autoComplete="new-password" value={form.password} onChange={set('password')} required minLength={6} />
                            <div className="form-hint">At least 6 characters.</div>
                        </div>

                        {isDoctor && (
                            <fieldset style={{ border: 0, borderTop: '1px solid var(--line)', paddingTop: '1rem', marginTop: '0.25rem' }}>
                                <legend style={{ fontFamily: 'var(--font-display)', fontWeight: 700, color: 'var(--ink)', padding: '0 0.5rem 0 0' }}>Practice details</legend>
                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 0.75rem', marginTop: '0.5rem' }}>
                                    <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                                        <label htmlFor="reg-spec">Specialization</label>
                                        <select id="reg-spec" className="select" value={form.specialization} onChange={set('specialization')} required>
                                            <option value="">Choose one</option>
                                            {SPECIALIZATIONS.map((s) => <option key={s} value={s}>{s}</option>)}
                                        </select>
                                    </div>
                                    <div className="form-group">
                                        <label htmlFor="reg-qual">Qualification</label>
                                        <input id="reg-qual" className="input" placeholder="MBBS, MD" value={form.qualification} onChange={set('qualification')} />
                                    </div>
                                    <div className="form-group">
                                        <label htmlFor="reg-exp">Experience (years)</label>
                                        <input id="reg-exp" className="input num" type="number" min="0" max="70" value={form.experience} onChange={set('experience')} />
                                    </div>
                                    <div className="form-group">
                                        <label htmlFor="reg-fee">Consultation fee (₹)</label>
                                        <input id="reg-fee" className="input num" type="number" min="0" placeholder="400" value={form.consultationFee} onChange={set('consultationFee')} />
                                    </div>
                                    <div className="form-group">
                                        <label htmlFor="reg-phone">Clinic phone</label>
                                        <input id="reg-phone" className="input num" type="tel" inputMode="numeric" placeholder="98XXXXXXXX" value={form.phone} onChange={set('phone')} />
                                    </div>
                                    <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                                        <label htmlFor="reg-addr">Clinic address</label>
                                        <input id="reg-addr" className="input" placeholder="12 MI Road, Jaipur" value={form.clinicAddress} onChange={set('clinicAddress')} />
                                    </div>
                                </div>
                            </fieldset>
                        )}

                        <button className="btn btn-primary btn-block" type="submit" disabled={loading} style={{ marginTop: '0.5rem', minHeight: 46 }}>
                            {loading ? 'Creating account…' : isDoctor ? 'Create doctor account' : 'Create account'}
                        </button>
                    </form>

                    <p className="auth-switch">
                        Already have an account? <Link to="/login" style={{ fontWeight: 600 }}>Sign in</Link>
                    </p>
                </div>
            </main>
        </div>
    );
}
