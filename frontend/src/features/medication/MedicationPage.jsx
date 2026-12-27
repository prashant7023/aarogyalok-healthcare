/**
 * MedicationPage.jsx
 *
 * Entry page for the medication feature.
 * All socket + API logic is contained within this feature folder:
 *   hooks/useMedications.js        — REST API calls
 *   hooks/useMedicationSocket.js   — Socket.IO real-time reminders
 *   components/ReminderToast.jsx   — Floating reminder popup
 *   components/TodayReminders.jsx  — Today's reminder list
 *   components/AdherenceStats.jsx  — 7-day adherence ring chart
 *
 * Nothing is added to App.jsx, main.jsx, or AppLayout.jsx.
 */
import { useState, useCallback } from 'react';
import { Pill, Clock, X, Plus, Activity, Trash2, Bell, Pencil } from 'lucide-react';

import { useMedications } from './hooks/useMedications';
import { useMedicationSocket } from './hooks/useMedicationSocket';
import ReminderToast from './components/ReminderToast';
import TodayReminders from './components/TodayReminders';
import AdherenceStats from './components/AdherenceStats';
import AddMedicationModal from './components/AddMedicationModal';
import EditScheduleModal from './components/EditScheduleModal';
import './medication.css';


/* ---------- Single medication card ---------- */
function MedCard({ med, onDelete, onEdit }) {
    return (
        <div className="card" style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap', padding: '1.25rem 1.5rem' }}>
            <div style={{ background: 'var(--primary-soft)', width: 44, height: 44, borderRadius: 'var(--r)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <Pill size={22} color="var(--primary)" />
            </div>
            <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 700, fontSize: '1rem', color: 'var(--text-dark)', marginBottom: '3px' }}>{med.medicineName}</div>
                <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', fontSize: '0.85rem', color: 'var(--text-mid)' }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}><Clock size={14} color="var(--text-light)" /> {med.scheduleTimes?.join(', ')}</span>
                    <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}><Activity size={14} color="var(--text-light)" /> {med.dosage}</span>
                    {med.prescribedByDoctorName && (
                        <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                            <Pill size={14} color="var(--text-light)" /> Added by Dr. {med.prescribedByDoctorName}
                        </span>
                    )}
                </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                <button
                    onClick={() => onEdit(med)}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '6px', borderRadius: 'var(--r)', color: 'var(--primary)' }}
                    title="Edit schedule"
                >
                    <Pencil size={18} />
                </button>
                <button
                    onClick={() => onDelete(med._id)}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '6px', borderRadius: 'var(--r)', color: 'var(--danger)' }}
                    title="Remove medication"
                >
                    <Trash2 size={18} />
                </button>
            </div>
        </div>
    );
}

/* ---------- Main page ---------- */
export default function MedicationPage() {
    const {
        meds, todayReminders, adherence, loading, error,
        addMedication, deleteMedication, updateMedicationSchedule, respondToReminder,
        addIncomingReminder, refetchReminders,
    } = useMedications();

    // Active toasts (real-time reminders from socket)
    const [toasts, setToasts] = useState([]);

    // Called when socket fires a reminder
    const handleSocketReminder = useCallback((data) => {
        addIncomingReminder(data);
        setToasts((prev) => {
            const exists = prev.find((t) => t.reminderId === data.reminderId);
            if (exists) return prev;
            return [...prev.slice(-4), data]; // max 5 stacked
        });
    }, [addIncomingReminder]);

    // Socket connection — self-contained, no parent changes needed
    useMedicationSocket({ onReminder: handleSocketReminder });

    const [showForm, setShowForm] = useState(false);
    const [editingMed, setEditingMed] = useState(null);
    const [activeTab, setActiveTab] = useState('today'); // 'today' | 'active'

    const handleRespond = async (reminderId, status) => {
        await respondToReminder(reminderId, status);
        setToasts((prev) => prev.filter((t) => (t.reminderId || t._id) !== reminderId));
    };

    const dismissToast = (reminderId) => {
        setToasts((prev) => prev.filter((t) => (t.reminderId || t._id) !== reminderId));
    };

    // Snooze: remove from queue now, re-add after SNOOZE_MINUTES
    const handleSnooze = useCallback((reminder) => {
        const id = reminder.reminderId || reminder._id;
        setToasts((prev) => prev.filter((t) => (t.reminderId || t._id) !== id));
        const snoozeMs = parseInt(import.meta.env.VITE_SNOOZE_MINUTES || '5', 10) * 60 * 1000;
        setTimeout(() => {
            setToasts((prev) => {
                // Only re-add if not already responded
                const exists = prev.find((t) => (t.reminderId || t._id) === id);
                if (exists) return prev;
                return [...prev.slice(-4), { ...reminder, _snoozed: true }];
            });
        }, snoozeMs);
    }, []);

    // Summary counts from today's reminders
    const counts = {
        total: meds.length,
        taken: todayReminders.filter((r) => r.status === 'taken').length,
        pending: todayReminders.filter((r) => r.status === 'pending').length,
        missed: todayReminders.filter((r) => r.status === 'missed').length,
    };

    return (
        <div className="fade-in med-page">
            <div className="page-header">
                <div>
                    <h1>Medicines</h1>
                    <p>Today's doses, what you have taken, and anything you missed.</p>
                </div>
                <div className="med-header-actions">
                    {toasts.length > 0 && (
                        <span style={{ background: 'var(--danger-soft)', color: 'var(--danger)', borderRadius: 'var(--r-sm)', padding: '0.25rem 0.65rem', fontSize: '0.75rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '4px', border: '1px solid var(--danger-line)' }}>
                            <Bell size={12} /> {toasts.length}
                        </span>
                    )}
                    <button className="btn btn-primary btn-sm" onClick={() => setShowForm((v) => !v)}>
                        {showForm ? <><X size={15} /> Close</> : <><Plus size={15} /> Add medicine</>}
                    </button>
                </div>
            </div>

            {/* Error */}
            {error && (
                <div style={{ background: 'var(--danger-soft)', color: 'var(--danger)', padding: '0.75rem 1rem', borderRadius: 'var(--r)', marginBottom: '1rem', fontSize: '0.875rem' }}>
                    ⚠️ {error}
                </div>
            )}

            {/* Adherence ring */}
            <AdherenceStats adherence={adherence} />

            {/* Today's numbers: the shared hairline ledger strip */}
            <div className="stats-grid">
                {[
                    { label: 'Active medicines', val: counts.total },
                    { label: 'Taken today', val: counts.taken, tone: 'var(--ok)' },
                    { label: 'Still due today', val: counts.pending, tone: counts.pending ? 'var(--warn)' : undefined },
                    { label: 'Missed today', val: counts.missed, tone: counts.missed ? 'var(--danger)' : undefined },
                ].map((st) => (
                    <div key={st.label} className="stat-card">
                        <div className="stat-label">{st.label}</div>
                        <div className="stat-value" style={st.tone ? { color: st.tone } : undefined}>{st.val}</div>
                    </div>
                ))}
            </div>

            {/* Slide-in drawer modal */}
            <AddMedicationModal
                open={showForm}
                onClose={() => setShowForm(false)}
                onAdd={addMedication}
                loading={loading}
            />

            <EditScheduleModal
                open={Boolean(editingMed)}
                medication={editingMed}
                loading={loading}
                onClose={() => setEditingMed(null)}
                onSave={updateMedicationSchedule}
            />

            <div className="segmented" role="group" aria-label="View" style={{ width: 'fit-content', marginBottom: '1rem' }}>
                {[
                    { key: 'today', label: 'Today' },
                    { key: 'active', label: 'All active medicines' },
                ].map((tab) => (
                    <button key={tab.key} type="button" aria-pressed={activeTab === tab.key} onClick={() => setActiveTab(tab.key)} style={{ padding: '0 1rem' }}>
                        {tab.label}
                    </button>
                ))}
            </div>

            {activeTab === 'today' && (
                <TodayReminders
                    reminders={todayReminders}
                    onRespond={handleRespond}
                    onRefresh={refetchReminders}
                />
            )}

            {activeTab === 'active' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                    {meds.length === 0 ? (
                        <div className="med-empty">
                            <Pill size={40} style={{ margin: '0 auto 1rem', opacity: 0.3 }} />
                            <div style={{ fontWeight: 600 }}>No active medications</div>
                            <p>Click "Add Medication" to create your first schedule.</p>
                        </div>
                    ) : (
                        meds.map((med) => (
                            <MedCard
                                key={med._id}
                                med={med}
                                onDelete={deleteMedication}
                                onEdit={setEditingMed}
                            />
                        ))
                    )}
                </div>
            )}

            {/* Real-time reminder toasts — fixed bottom-right */}
            <ReminderToast
                reminders={toasts}
                onRespond={handleRespond}
                onDismiss={dismissToast}
                onSnooze={handleSnooze}
            />
        </div>
    );
}
