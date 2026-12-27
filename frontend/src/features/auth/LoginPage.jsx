import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import useAuthStore from './authStore';
import AuthAside from './AuthAside';

export default function LoginPage() {
    const [form, setForm] = useState({ email: '', password: '' });
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const { login } = useAuthStore();
    const navigate = useNavigate();

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setLoading(true);
        try {
            await login(form.email, form.password);
            navigate('/');
        } catch (err) {
            setError(err.response?.data?.message || 'Could not sign in. Check your email and password.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="auth-page">
            <AuthAside title="Know your turn before you leave home.">
                Book an OPD token, watch the queue move from your phone, and keep every prescription and report in one place.
            </AuthAside>

            <main className="auth-main">
                <div className="auth-shell">
                    <h2>Sign in</h2>
                    <p style={{ marginBottom: '1.5rem' }}>Use the email you registered with.</p>

                    {error && <div className="alert alert-error" role="alert" style={{ marginBottom: '1rem' }}>{error}</div>}

                    <form onSubmit={handleSubmit} noValidate>
                        <div className="form-group">
                            <label htmlFor="login-email">Email</label>
                            <input
                                id="login-email"
                                className="input"
                                type="email"
                                autoComplete="email"
                                placeholder="name@example.com"
                                value={form.email}
                                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                                required
                            />
                        </div>
                        <div className="form-group">
                            <label htmlFor="login-password">Password</label>
                            <input
                                id="login-password"
                                className="input"
                                type="password"
                                autoComplete="current-password"
                                value={form.password}
                                onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                                required
                            />
                        </div>
                        <button className="btn btn-primary btn-block" type="submit" disabled={loading} style={{ marginTop: '0.5rem', minHeight: 46 }}>
                            {loading ? 'Signing in…' : 'Sign in'}
                        </button>
                    </form>

                    <p className="auth-switch">
                        New to AarogyaLok? <Link to="/register" style={{ fontWeight: 600 }}>Create an account</Link>
                    </p>
                </div>
            </main>
        </div>
    );
}
