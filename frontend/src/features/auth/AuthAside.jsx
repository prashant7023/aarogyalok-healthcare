import { Plus } from 'lucide-react';

// Left panel of the auth screens. Shows a real OPD token slip, the object the
// product is built around, instead of a decorative illustration.
export default function AuthAside({ title, children }) {
    return (
        <aside className="auth-aside">
            <div className="auth-brand">
                <span className="sidebar-logo-icon" aria-hidden="true"><Plus size={18} strokeWidth={3} /></span>
                AarogyaLok
            </div>

            <div>
                <h1>{title}</h1>
                <p style={{ marginTop: '0.9rem', maxWidth: '46ch' }}>{children}</p>
            </div>

            <div className="token-slip" aria-label="Example OPD token">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.6rem' }}>
                    <div>
                        <div style={{ fontSize: '0.8rem', color: 'var(--ink-3)' }}>Your token</div>
                        <div className="token-slip-big">14</div>
                    </div>
                    <span className="badge badge-green">In queue</span>
                </div>
                <div className="token-slip-row"><span>Doctor</span><strong>Dr. Priya Sharma</strong></div>
                <div className="token-slip-row"><span>Now serving</span><strong className="mono">11</strong></div>
                <div className="token-slip-row"><span>Your turn, about</span><strong className="mono">10:40 am</strong></div>
            </div>

            <p className="auth-aside-detail" style={{ fontSize: '0.85rem', color: '#8e968f' }}>
                Not for emergencies. If someone has chest pain, trouble breathing or has fainted, call 108.
            </p>
        </aside>
    );
}
