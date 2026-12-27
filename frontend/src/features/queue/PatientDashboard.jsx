import { useState, useEffect, useMemo } from 'react';
import { Clock, MapPin, Users, RefreshCw, Navigation, Star, Search } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import api from '../../shared/utils/api';

export default function PatientDashboard() {
    const navigate = useNavigate();
    const [appointments, setAppointments] = useState([]);
    const [loading, setLoading] = useState(false);
    const [filter, setFilter] = useState({ specialization: '', fromDate: '', doctorSearch: '' });

    useEffect(() => {
        fetchAppointments();
    }, [filter]);

    const fetchAppointments = async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams();
            if (filter.specialization) params.append('specialization', filter.specialization);
            if (filter.fromDate) params.append('fromDate', filter.fromDate);
            if (filter.doctorSearch?.trim()) params.append('doctorSearch', filter.doctorSearch.trim());
            
            const res = await api.get(`/queue/appointments?${params.toString()}`);
            setAppointments(res.data.data || []);
        } catch (e) {
            console.error('Failed to fetch appointments:', e);
        } finally {
            setLoading(false);
        }
    };

    const handleBookSlot = (appointment) => {
        navigate('/queue/book', { state: { appointment } });
    };

    // Group appointments by date
    const groupedAppointments = appointments.reduce((acc, apt) => {
        const date = new Date(apt.appointmentDate).toLocaleDateString();
        if (!acc[date]) acc[date] = [];
        acc[date].push(apt);
        return acc;
    }, {});

    // Stats
    const stats = {
        total: appointments.length,
        specializations: [...new Set(appointments.map(a => a.specialization))].length,
        totalIssuedTokens: appointments.reduce((sum, apt) => sum + (apt.totalTokensIssued || 0), 0)
    };

    const specializationOptions = useMemo(() => {
        return [...new Set(appointments.map((a) => String(a.specialization || '').trim()).filter(Boolean))]
            .sort((a, b) => a.localeCompare(b));
    }, [appointments]);

    const groupLabel = (apts) =>
        new Date(apts[0].appointmentDate).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

    return (
        <div className="fade-in">
            <div className="page-header">
                <div>
                    <h1>Book an OPD token</h1>
                    <p>Pick an open session, take a token, and watch your turn come up from home.</p>
                </div>
                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <button type="button" className="btn btn-ghost" onClick={fetchAppointments} disabled={loading} aria-label="Refresh sessions">
                        <RefreshCw size={15} /> Refresh
                    </button>
                    <button type="button" className="btn btn-secondary" onClick={() => navigate('/queue/map-search')}>
                        <Navigation size={15} /> Doctors near me
                    </button>
                    <button type="button" className="btn btn-primary" onClick={() => navigate('/queue/my-appointments')}>
                        My tokens
                    </button>
                </div>
            </div>

            <div className="stats-grid">
                <div className="stat-card">
                    <div className="stat-label">Open sessions</div>
                    <div className="stat-value">{stats.total}</div>
                </div>
                <div className="stat-card">
                    <div className="stat-label">Specializations</div>
                    <div className="stat-value">{stats.specializations}</div>
                </div>
                <div className="stat-card">
                    <div className="stat-label">Tokens issued</div>
                    <div className="stat-value">{stats.totalIssuedTokens}</div>
                </div>
            </div>

            <div className="card" style={{ marginBottom: '1.5rem' }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0 1rem' }}>
                    <div className="form-group" style={{ marginBottom: 0 }}>
                        <label htmlFor="q-doctor">Doctor</label>
                        <div style={{ position: 'relative' }}>
                            <Search size={15} style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)', color: 'var(--ink-4)' }} />
                            <input
                                id="q-doctor"
                                className="input"
                                placeholder="Name or email"
                                value={filter.doctorSearch}
                                onChange={(e) => setFilter({ ...filter, doctorSearch: e.target.value })}
                                style={{ paddingLeft: '2.1rem' }}
                            />
                        </div>
                    </div>
                    <div className="form-group" style={{ marginBottom: 0 }}>
                        <label htmlFor="q-spec">Specialization</label>
                        <select id="q-spec" className="select" value={filter.specialization} onChange={(e) => setFilter({ ...filter, specialization: e.target.value })}>
                            <option value="">All specializations</option>
                            {specializationOptions.map((value) => <option key={value} value={value}>{value}</option>)}
                        </select>
                    </div>
                    <div className="form-group" style={{ marginBottom: 0 }}>
                        <label htmlFor="q-date">From date</label>
                        <input id="q-date" type="date" className="input num" value={filter.fromDate} onChange={(e) => setFilter({ ...filter, fromDate: e.target.value })} />
                    </div>
                </div>
            </div>

            {loading ? (
                <div className="card" style={{ textAlign: 'center', padding: '2.5rem 1rem' }}>
                    <div className="spinner" style={{ margin: '0 auto 0.6rem' }} />
                    <p>Loading sessions…</p>
                </div>
            ) : Object.keys(groupedAppointments).length === 0 ? (
                <div className="card" style={{ textAlign: 'center', padding: '2.5rem 1rem', borderStyle: 'dashed' }}>
                    <h3 style={{ marginBottom: '0.3rem' }}>No open sessions</h3>
                    <p style={{ fontSize: '0.9rem' }}>Try another specialization or date, or check back later today.</p>
                </div>
            ) : (
                Object.entries(groupedAppointments)
                    .sort((a, b) => new Date(a[1][0].appointmentDate) - new Date(b[1][0].appointmentDate))
                    .map(([date, apts]) => (
                        <section key={date} style={{ marginBottom: '1.75rem' }}>
                            <h2 className="dash-subhead" style={{ fontSize: '1rem' }}>{groupLabel(apts)}</h2>
                            <div className="queue-list-shell">
                                {apts.map((apt) => {
                                    const isBookable = apt.status === 'active';
                                    const doctorRating = Number(apt?.doctorId?.rating || 0);
                                    const doctorRatingCount = Number(apt?.doctorId?.ratingCount || 0);
                                    const doctorName = String(apt.doctorId?.name || apt.doctorName || 'Unknown').replace(/^dr\.?\s*/i, '');

                                    return (
                                        <div key={apt._id} className="queue-list-row" style={{ cursor: 'default' }}>
                                            <div className="queue-list-main">
                                                <div className="queue-list-head">
                                                    <h3>Dr. {doctorName}</h3>
                                                    <span style={{ color: 'var(--ink-3)', fontSize: '0.9rem' }}>{apt.specialization}</span>
                                                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: '0.85rem', color: doctorRating > 0 ? 'var(--ink-2)' : 'var(--ink-4)' }}>
                                                        <Star size={13} fill={doctorRating > 0 ? 'var(--star)' : 'none'} color={doctorRating > 0 ? 'var(--star)' : 'var(--ink-4)'} />
                                                        {doctorRating > 0 ? <span className="num">{doctorRating.toFixed(1)} ({doctorRatingCount})</span> : 'New'}
                                                    </span>
                                                </div>
                                                <div className="queue-list-meta">
                                                    <span>{apt.title}</span>
                                                    <span className="num">₹{apt.price}</span>
                                                    <span><Clock size={13} /> <span className="num">{apt.consultationDurationMinutes} min</span> each</span>
                                                    <span><Users size={13} /> Now serving <span className="mono" style={{ color: 'var(--ink)' }}>{apt.currentTokenNumber || '–'}</span></span>
                                                    <span style={{ minWidth: 0 }}><MapPin size={13} /> {apt.address}</span>
                                                </div>
                                            </div>
                                            <button
                                                type="button"
                                                className={isBookable ? 'btn btn-secondary btn-sm' : 'btn btn-ghost btn-sm'}
                                                onClick={() => handleBookSlot(apt)}
                                                disabled={!isBookable}
                                            >
                                                {isBookable ? 'Take a token' : 'Closed'}
                                            </button>
                                        </div>
                                    );
                                })}
                            </div>
                        </section>
                    ))
            )}
        </div>
    );
}
