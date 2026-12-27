import { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { MapPin, XCircle, RefreshCw, Star } from 'lucide-react';
import { io } from 'socket.io-client';
import api from '../../shared/utils/api';
import useAuthStore from '../auth/authStore';

const formatEta = (value) => {
    if (!value) return '–';
    return new Date(value).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
};

export default function MyAppointments() {
    const token = useAuthStore((s) => s.token);
    const [bookings, setBookings] = useState([]);
    const [loading, setLoading] = useState(false);
    const [reviewTarget, setReviewTarget] = useState(null);
    const [reviewForm, setReviewForm] = useState({ rating: 5, comment: '' });
    const [reviewSubmitting, setReviewSubmitting] = useState(false);
    const appointmentIds = useMemo(
        () => [...new Set(bookings.map((booking) => booking.appointmentId?._id).filter(Boolean))],
        [bookings]
    );

    useEffect(() => {
        fetchBookings();
    }, []);

    useEffect(() => {
        if (appointmentIds.length === 0) return;

        const socketUrl = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/api\/?$/, '');
        // Authenticated socket joins the private user room, where the server sends
        // this patient's prescription (it is no longer broadcast to the whole queue).
        const socket = io(socketUrl, { auth: { token } });

        socket.on('connect', () => {
            appointmentIds.forEach((appointmentId) => {
                if (appointmentId) {
                    socket.emit('join-appointment-queue', appointmentId);
                }
            });
        });

        socket.on('queue-updated', ({ appointmentId, queue, currentTokenNumber }) => {
            setBookings((prev) =>
                prev.map((booking) => {
                    if (booking.appointmentId?._id !== appointmentId) return booking;

                    const appointment = {
                        ...booking.appointmentId,
                        currentTokenNumber,
                    };

                    const matched = queue?.find((item) => item._id === booking._id || item.tokenNumber === booking.tokenNumber);
                    if (!matched) {
                        return { ...booking, appointmentId: appointment };
                    }

                    return {
                        ...booking,
                        appointmentId: appointment,
                        estimatedTurnTime: matched.estimatedTurnTime,
                        estimatedWaitMinutes: matched.estimatedWaitMinutes,
                        status: matched.status || booking.status,
                    };
                })
            );
        });

        socket.on('booking-status-updated', ({ appointmentId, bookingId, tokenNumber, status, markedBy, doctorPrescription, doctorPrescriptionFileUrl, doctorPrescriptionSummary, prescribedMedicines }) => {
            setBookings((prev) =>
                prev.map((booking) => {
                    if (booking.appointmentId?._id !== appointmentId) return booking;

                    const isMatched = booking._id === bookingId || booking.tokenNumber === tokenNumber;
                    if (!isMatched) return booking;

                    return {
                        ...booking,
                        status: status || booking.status,
                        markedBy: markedBy || booking.markedBy,
                        doctorPrescription: typeof doctorPrescription === 'string' ? doctorPrescription : booking.doctorPrescription,
                        doctorPrescriptionFileUrl: typeof doctorPrescriptionFileUrl === 'string' ? doctorPrescriptionFileUrl : booking.doctorPrescriptionFileUrl,
                        doctorPrescriptionSummary: typeof doctorPrescriptionSummary === 'string' ? doctorPrescriptionSummary : booking.doctorPrescriptionSummary,
                        prescribedMedicines: Array.isArray(prescribedMedicines) ? prescribedMedicines : booking.prescribedMedicines,
                        estimatedTurnTime: status === 'completed' || status === 'cancelled' ? null : booking.estimatedTurnTime,
                        estimatedWaitMinutes: status === 'completed' || status === 'cancelled' ? null : booking.estimatedWaitMinutes,
                    };
                })
            );
        });

        return () => {
            socket.disconnect();
        };
    }, [appointmentIds, token]);

    const fetchBookings = async () => {
        setLoading(true);
        try {
            const res = await api.get('/queue/my-bookings');
            setBookings(res.data.data || []);
        } catch (e) {
            console.error('Failed to fetch bookings:', e);
        } finally {
            setLoading(false);
        }
    };

    const handleCancel = async (bookingId) => {
        if (!confirm('Are you sure you want to cancel this booking?')) return;

        try {
            await api.delete(`/queue/bookings/${bookingId}`);
            alert('✅ Token cancelled successfully');
            fetchBookings();
        } catch (e) {
            alert(e.response?.data?.message || 'Failed to cancel token');
        }
    };

    const openReview = (booking) => {
        setReviewTarget(booking);
        setReviewForm({
            rating: booking?.patientReview?.rating || 5,
            comment: booking?.patientReview?.comment || '',
        });
    };

    const closeReview = () => {
        setReviewTarget(null);
        setReviewForm({ rating: 5, comment: '' });
    };

    const submitReview = async () => {
        if (!reviewTarget?._id) return;

        if (!Number.isFinite(Number(reviewForm.rating)) || Number(reviewForm.rating) < 1 || Number(reviewForm.rating) > 5) {
            alert('Please select a rating between 1 and 5 stars.');
            return;
        }

        setReviewSubmitting(true);
        try {
            await api.patch(`/queue/bookings/${reviewTarget._id}/review`, {
                rating: Number(reviewForm.rating),
                comment: reviewForm.comment,
            });

            setBookings((prev) => prev.map((item) => {
                if (item._id !== reviewTarget._id) return item;
                return {
                    ...item,
                    patientReview: {
                        rating: Number(reviewForm.rating),
                        comment: String(reviewForm.comment || '').trim(),
                        reviewedAt: new Date().toISOString(),
                    },
                };
            }));

            alert('Thanks! Your review was submitted.');
            closeReview();
        } catch (e) {
            alert(e.response?.data?.message || 'Failed to submit review');
        } finally {
            setReviewSubmitting(false);
        }
    };

    const activeBookings = useMemo(
        () => bookings.filter((booking) => booking.status === 'confirmed'),
        [bookings]
    );

    const pastBookings = bookings.filter((b) => b.status !== 'confirmed');
    const doneCount = bookings.filter((b) => b.status === 'completed').length;

    const doctorOf = (appointment) =>
        String(appointment?.doctorId?.name || appointment?.doctorName || 'Unknown').replace(/^dr\.?\s*/i, '');
    const dateOf = (appointment) =>
        appointment?.appointmentDate
            ? new Date(appointment.appointmentDate).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
            : 'Date not set';

    const renderPrescription = (booking) => {
        const has = booking.doctorPrescription || booking.doctorPrescriptionSummary || booking.doctorPrescriptionFileUrl || (booking.prescribedMedicines?.length || 0) > 0;
        if (!has) return null;
        return (
            <div className="token-rx">
                <div className="dash-subhead" style={{ fontSize: '0.9rem' }}>Prescription</div>
                {booking.doctorPrescriptionSummary && <p style={{ color: 'var(--ink-2)', fontSize: '0.9rem', margin: '0.5rem 0' }}>{booking.doctorPrescriptionSummary}</p>}
                {booking.doctorPrescription && <p style={{ color: 'var(--ink-2)', fontSize: '0.9rem', margin: '0.5rem 0' }}>{booking.doctorPrescription}</p>}
                {(booking.prescribedMedicines?.length || 0) > 0 && (
                    <ul className="token-rx-meds">
                        {booking.prescribedMedicines.map((medicine, index) => <li key={`${medicine}-${index}`}>{medicine}</li>)}
                    </ul>
                )}
                {booking.doctorPrescriptionFileUrl && (
                    <a href={booking.doctorPrescriptionFileUrl} target="_blank" rel="noreferrer" style={{ fontSize: '0.88rem', fontWeight: 600 }}>
                        Open prescription file
                    </a>
                )}
            </div>
        );
    };

    return (
        <div className="fade-in">
            <div className="page-header">
                <div>
                    <h1>My tokens</h1>
                    <p>Your place in the queue updates live. You don't need to refresh.</p>
                </div>
                <button type="button" className="btn btn-secondary" onClick={fetchBookings} disabled={loading}>
                    <RefreshCw size={15} /> Refresh
                </button>
            </div>

            <div className="stats-grid">
                <div className="stat-card"><div className="stat-label">Waiting now</div><div className="stat-value">{activeBookings.length}</div></div>
                <div className="stat-card"><div className="stat-label">Visits completed</div><div className="stat-value">{doneCount}</div></div>
                <div className="stat-card"><div className="stat-label">All tokens</div><div className="stat-value">{bookings.length}</div></div>
            </div>

            {loading ? (
                <div className="card" style={{ textAlign: 'center', padding: '2.5rem 1rem' }}>
                    <div className="spinner" style={{ margin: '0 auto 0.6rem' }} />
                    <p>Loading your tokens…</p>
                </div>
            ) : bookings.length === 0 ? (
                <div className="card" style={{ textAlign: 'center', padding: '2.5rem 1rem', borderStyle: 'dashed' }}>
                    <h3 style={{ marginBottom: '0.3rem' }}>No tokens yet</h3>
                    <p style={{ fontSize: '0.9rem' }}>Take a token from an open OPD session and it will show up here.</p>
                </div>
            ) : (
                <>
                    {activeBookings.length > 0 && (
                        <section style={{ marginBottom: '2rem' }}>
                            <h2 className="dash-subhead" style={{ fontSize: '1rem', marginBottom: '0.75rem' }}>Waiting</h2>
                            <div style={{ display: 'grid', gap: '0.75rem' }}>
                                {activeBookings.map((booking) => {
                                    const appointment = booking.appointmentId;
                                    const currentToken = appointment?.currentTokenNumber || null;
                                    const ahead = currentToken ? Math.max(0, booking.tokenNumber - currentToken) : null;
                                    return (
                                        <article key={booking._id} className="token-card">
                                            <div className="token-card-num">
                                                <span>Token</span>
                                                <strong className="mono">{booking.tokenNumber}</strong>
                                            </div>
                                            <div className="token-card-body">
                                                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'baseline' }}>
                                                    <h3 style={{ fontSize: '1.1rem' }}>Dr. {doctorOf(appointment)}</h3>
                                                    <span className="badge badge-yellow">{ahead === 0 ? 'You are next' : 'In queue'}</span>
                                                </div>
                                                <div style={{ color: 'var(--ink-3)', fontSize: '0.9rem', marginTop: '0.2rem' }}>
                                                    {appointment?.title || 'OPD session'} · {dateOf(appointment)}
                                                </div>
                                                <dl className="token-facts">
                                                    <div><dt>Now serving</dt><dd className="mono">{currentToken || '–'}</dd></div>
                                                    <div><dt>Ahead of you</dt><dd className="mono">{ahead ?? '–'}</dd></div>
                                                    <div><dt>Your turn, about</dt><dd className="mono">{formatEta(booking.estimatedTurnTime)}</dd></div>
                                                </dl>
                                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap', marginTop: '0.9rem' }}>
                                                    <span style={{ color: 'var(--ink-3)', fontSize: '0.88rem', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                                                        <MapPin size={14} /> {appointment?.address || 'Address not added'}
                                                    </span>
                                                    <button type="button" className="btn btn-danger btn-sm" onClick={() => handleCancel(booking._id)}>
                                                        <XCircle size={14} /> Cancel token
                                                    </button>
                                                </div>
                                            </div>
                                        </article>
                                    );
                                })}
                            </div>
                        </section>
                    )}

                    {pastBookings.length > 0 && (
                        <section>
                            <h2 className="dash-subhead" style={{ fontSize: '1rem', marginBottom: '0.25rem' }}>Past visits</h2>
                            <div>
                                {pastBookings.map((booking) => {
                                    const appointment = booking.appointmentId;
                                    const isCompleted = booking.status === 'completed' || booking.markedBy === 'completed';
                                    const hasReview = Number(booking?.patientReview?.rating) >= 1;
                                    return (
                                        <article key={booking._id} className="past-visit">
                                            <div className="past-visit-head">
                                                <div style={{ minWidth: 0 }}>
                                                    <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'baseline', flexWrap: 'wrap' }}>
                                                        <strong style={{ color: 'var(--ink)' }}>Dr. {doctorOf(appointment)}</strong>
                                                        <span style={{ color: 'var(--ink-3)', fontSize: '0.88rem' }}>{appointment?.title}</span>
                                                    </div>
                                                    <div style={{ color: 'var(--ink-4)', fontSize: '0.85rem', marginTop: '0.15rem' }}>
                                                        {dateOf(appointment)} · token <span className="mono">{booking.tokenNumber}</span>
                                                        {booking.description ? ` · ${booking.description}` : ''}
                                                    </div>
                                                </div>
                                                <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexShrink: 0 }}>
                                                    <span className={isCompleted ? 'badge badge-green' : 'badge badge-gray'}>{isCompleted ? 'Seen' : 'Cancelled'}</span>
                                                    {isCompleted && (
                                                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => openReview(booking)}>
                                                            <Star size={14} fill={hasReview ? 'var(--star)' : 'none'} color={hasReview ? 'var(--star)' : 'currentColor'} />
                                                            {hasReview ? `Rated ${booking.patientReview.rating}/5` : 'Rate'}
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                            {isCompleted && renderPrescription(booking)}
                                        </article>
                                    );
                                })}
                            </div>
                        </section>
                    )}
                </>
            )}

            {reviewTarget && createPortal(
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(21,26,22, 0.35)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 40, padding: '1rem' }}>
                    <div style={{ width: '100%', maxWidth: '540px', background: '#fff', borderRadius: 'var(--r)', border: '1px solid var(--line)', boxShadow: 'var(--overlay-shadow)' }}>
                        <div style={{ padding: '0.9rem 1rem', borderBottom: '1px solid var(--sunk)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <div>
                                <div style={{ fontSize: '0.9rem', fontWeight: 800, color: 'var(--ink)' }}>Rate your consultation</div>
                                <div style={{ fontSize: '0.76rem', color: 'var(--ink-3)', marginTop: '2px' }}>Dr. {reviewTarget?.appointmentId?.doctorId?.name || reviewTarget?.appointmentId?.doctorName || 'Doctor'}</div>
                            </div>
                            <button onClick={closeReview} style={{ border: '1px solid var(--line)', background: '#fff', borderRadius: 'var(--r)', width: 30, height: 30, cursor: 'pointer', color: 'var(--ink-3)' }}>×</button>
                        </div>

                        <div style={{ padding: '1rem' }}>
                            <div style={{ fontSize: '0.82rem', color: 'var(--ink-2)', marginBottom: '0.45rem', fontWeight: 700 }}>Your rating</div>
                            <div style={{ display: 'flex', gap: '0.35rem', marginBottom: '0.8rem' }}>
                                {[1, 2, 3, 4, 5].map((star) => {
                                    const active = star <= Number(reviewForm.rating);
                                    return (
                                        <button
                                            key={star}
                                            type="button"
                                            onClick={() => setReviewForm((prev) => ({ ...prev, rating: star }))}
                                            style={{ border: 'none', background: 'transparent', cursor: 'pointer', padding: 0 }}
                                            title={`${star} star${star > 1 ? 's' : ''}`}
                                        >
                                            <Star size={24} color={active ? 'var(--warn)' : 'var(--line-strong)'} fill={active ? 'var(--warn)' : 'none'} />
                                        </button>
                                    );
                                })}
                            </div>

                            <div style={{ fontSize: '0.82rem', color: 'var(--ink-2)', marginBottom: '0.45rem', fontWeight: 700 }}>Review (optional)</div>
                            <textarea
                                value={reviewForm.comment}
                                onChange={(e) => setReviewForm((prev) => ({ ...prev, comment: e.target.value.slice(0, 500) }))}
                                rows={4}
                                placeholder="Share your experience with the doctor..."
                                style={{ width: '100%', borderRadius: 'var(--r)', border: '1px solid var(--line-strong)', padding: '0.7rem 0.75rem', resize: 'vertical', fontFamily: 'inherit', fontSize: '0.85rem' }}
                            />
                            <div style={{ marginTop: '0.35rem', fontSize: '0.72rem', color: 'var(--ink-3)', textAlign: 'right' }}>{reviewForm.comment.length}/500</div>
                        </div>

                        <div style={{ padding: '0.85rem 1rem', borderTop: '1px solid var(--sunk)', display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
                            <button onClick={closeReview} disabled={reviewSubmitting} style={{ padding: '0.45rem 0.85rem', borderRadius: 'var(--r)', border: '1px solid var(--line-strong)', background: '#fff', color: 'var(--ink-2)', fontWeight: 600, cursor: 'pointer' }}>
                                Cancel
                            </button>
                            <button onClick={submitReview} disabled={reviewSubmitting} style={{ padding: '0.45rem 0.85rem', borderRadius: 'var(--r)', border: 'none', background: 'var(--accent)', color: '#fff', fontWeight: 700, cursor: reviewSubmitting ? 'not-allowed' : 'pointer', opacity: reviewSubmitting ? 0.65 : 1 }}>
                                {reviewSubmitting ? 'Submitting…' : 'Submit review'}
                            </button>
                        </div>
                    </div>
                </div>,
                document.body
            )}
        </div>
    );
}
