import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import useAuthStore from '../auth/authStore';

const prefKey = (role) => `aarogyalok-settings-${role}`;

const DEFAULTS = {
    emailNotifications: true,
    pushNotifications: true,
    language: 'en',
    privacyMode: false,
    clinicAlerts: true,
    medicationAlerts: true,
};

// Accessible on/off switch: a button with role="switch", labelled by its row.
function Switch({ id, checked, onChange, labelId, descId }) {
    return (
        <button
            id={id}
            type="button"
            role="switch"
            aria-checked={checked}
            aria-labelledby={labelId}
            aria-describedby={descId}
            className="switch"
            onClick={() => onChange(!checked)}
        >
            <span className="switch-thumb" aria-hidden="true" />
        </button>
    );
}

function ToggleRow({ id, label, description, checked, onChange }) {
    return (
        <div className="setting-row">
            <div className="setting-row-text">
                <div id={`${id}-label`} className="setting-row-label">{label}</div>
                <div id={`${id}-desc`} className="setting-row-desc">{description}</div>
            </div>
            <Switch id={id} checked={checked} onChange={onChange} labelId={`${id}-label`} descId={`${id}-desc`} />
        </div>
    );
}

function Section({ title, description, children }) {
    return (
        <section className="settings-section">
            <div className="settings-section-intro">
                <h2>{title}</h2>
                {description && <p>{description}</p>}
            </div>
            <div className="settings-section-body">{children}</div>
        </section>
    );
}

export default function SettingsPage() {
    const { user } = useAuthStore();
    const role = String(user?.role || 'patient').toLowerCase();
    const isDoctor = role === 'doctor';

    const initial = useMemo(() => {
        try {
            const raw = localStorage.getItem(prefKey(role));
            if (raw) return { ...DEFAULTS, ...JSON.parse(raw) };
        } catch {
            // storage blocked or malformed: fall back to defaults
        }
        return DEFAULTS;
    }, [role]);

    const [settings, setSettings] = useState(initial);
    const [savedAt, setSavedAt] = useState(null);

    // Switches act immediately, so every change is saved right away.
    const update = (key, value) => {
        setSettings((prev) => {
            const next = { ...prev, [key]: value };
            try {
                localStorage.setItem(prefKey(role), JSON.stringify(next));
                setSavedAt(new Date());
            } catch {
                setSavedAt(null);
            }
            return next;
        });
    };

    return (
        <div className="fade-in">
            <div className="page-header">
                <div>
                    <h1>Settings</h1>
                    <p>{isDoctor ? 'How AarogyaLok alerts you about your clinic and patients.' : 'How AarogyaLok reminds you and what it shows on screen.'}</p>
                </div>
                <span className="setting-saved" role="status" aria-live="polite">
                    {savedAt
                        ? `Saved at ${savedAt.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}`
                        : 'Changes save automatically'}
                </span>
            </div>

            <div className="card settings-card" style={{ padding: 0 }}>
                <Section title="Account" description="Details from your sign-up.">
                    <div className="setting-row">
                        <div className="setting-row-label">Name</div>
                        <div className="setting-row-value">{user?.name || 'Not set'}</div>
                    </div>
                    <div className="setting-row">
                        <div className="setting-row-label">Email</div>
                        <div className="setting-row-value">{user?.email || 'Not set'}</div>
                    </div>
                    <div className="setting-row">
                        <div className="setting-row-label">Account type</div>
                        <div className="setting-row-value" style={{ textTransform: 'capitalize' }}>{role}</div>
                    </div>
                    <div className="setting-row">
                        <div className="setting-row-label">Plan</div>
                        <Link to="/subscription" className="btn btn-secondary btn-sm">See plans</Link>
                    </div>
                </Section>

                <Section title="Notifications" description="Choose how we reach you.">
                    {isDoctor ? (
                        <ToggleRow
                            id="clinic-alerts"
                            label="New bookings and queue changes"
                            description="Alert me when a patient takes or cancels a token in my session."
                            checked={settings.clinicAlerts}
                            onChange={(v) => update('clinicAlerts', v)}
                        />
                    ) : (
                        <ToggleRow
                            id="med-alerts"
                            label="Medicine reminders"
                            description="Notify me when a dose is due, even if the app is closed."
                            checked={settings.medicationAlerts}
                            onChange={(v) => update('medicationAlerts', v)}
                        />
                    )}
                    <ToggleRow
                        id="push"
                        label="Push notifications"
                        description="Show alerts on this device through the browser."
                        checked={settings.pushNotifications}
                        onChange={(v) => update('pushNotifications', v)}
                    />
                    <ToggleRow
                        id="email"
                        label="Email"
                        description={isDoctor ? 'A daily summary of your sessions.' : 'Token confirmations and visit summaries.'}
                        checked={settings.emailNotifications}
                        onChange={(v) => update('emailNotifications', v)}
                    />
                </Section>

                <Section title="Display" description="Language and what appears on screen.">
                    <div className="setting-row">
                        <div className="setting-row-text">
                            <label htmlFor="language" className="setting-row-label" style={{ marginBottom: 0 }}>Language</label>
                            <div className="setting-row-desc">Used for labels and messages.</div>
                        </div>
                        <select id="language" className="select" style={{ width: 'auto', minWidth: 160 }} value={settings.language} onChange={(e) => update('language', e.target.value)}>
                            <option value="en">English</option>
                            <option value="hi">हिन्दी (Hindi)</option>
                        </select>
                    </div>
                    <ToggleRow
                        id="privacy"
                        label="Hide health details in previews"
                        description="Notifications say 'You have a reminder' instead of naming the medicine or diagnosis."
                        checked={settings.privacyMode}
                        onChange={(v) => update('privacyMode', v)}
                    />
                </Section>
            </div>
        </div>
    );
}
