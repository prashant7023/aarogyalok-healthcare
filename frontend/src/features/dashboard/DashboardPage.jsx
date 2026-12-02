import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import useAuthStore from '../auth/authStore';
import { Activity, Pill, Users, FileText, Clock3, TrendingUp, Search } from 'lucide-react';
import api from '../../shared/utils/api';
import {
    ResponsiveContainer,
    BarChart,
    Bar,
    CartesianGrid,
    XAxis,
    YAxis,
    Tooltip,
    LineChart,
    Line,
} from 'recharts';

const SEV_SCORE = { mild: 1, moderate: 2, severe: 3, critical: 3 };
const toNum = (val, fallback = 0) => (Number.isFinite(Number(val)) ? Number(val) : fallback);
const clamp = (n, min = 0, max = 100) => Math.max(min, Math.min(max, n));

const getHighestSeverity = (reports = []) => {
    const values = reports
        .map((r) => r?.aiResult?.severity)
        .filter(Boolean)
        .map((s) => String(s).toLowerCase());

    if (values.length === 0) return 'mild';

    return values.reduce((max, s) => (SEV_SCORE[s] > SEV_SCORE[max] ? s : max), 'mild');
};

// Chart palette: literal hex because Recharts copies colours into SVG attributes
// and its tooltip. Four clearly different hues, ink first, pine as the accent.
const CHART = {
    ink: '#151a16',
    pine: '#1f6b4f',
    amber: '#b7791f',
    red: '#b42318',
    grid: '#e6e8e3',
    axis: '#687069',
};

const tooltipStyle = {
    contentStyle: { border: '1px solid #dcdfd9', borderRadius: 6, boxShadow: 'none', fontSize: 13, fontFamily: 'var(--font-ui)' },
    labelStyle: { color: '#151a16', fontWeight: 600 },
};

// A plain labelled meter. Replaces the radial gauges.
function Meter({ label, value, caption, tone = 'pine' }) {
    const safe = clamp(Number(value) || 0, 0, 100);
    return (
        <div style={{ padding: '1rem 1.1rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '0.75rem' }}>
                <span style={{ fontSize: '0.88rem', color: 'var(--ink-3)' }}>{label}</span>
                <span className="stat-value" style={{ fontSize: '1.35rem' }}>{safe}%</span>
            </div>
            <div style={{ height: 6, background: 'var(--sunk)', border: '1px solid var(--line)', borderRadius: 3, marginTop: '0.6rem', overflow: 'hidden' }}>
                <div style={{ width: `${safe}%`, height: '100%', background: CHART[tone] }} />
            </div>
            {caption && <div style={{ fontSize: '0.82rem', color: 'var(--ink-4)', marginTop: '0.45rem' }}>{caption}</div>}
        </div>
    );
}

function BarTrend({ title, items = [], color = CHART.pine }) {
    return (
        <div style={{ padding: '1rem 1.1rem' }}>
            <div style={{ fontSize: '0.88rem', color: 'var(--ink-3)', marginBottom: '0.5rem' }}>{title}</div>
            <div style={{ width: '100%', height: 160 }}>
                <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={items} margin={{ top: 6, right: 4, left: -8, bottom: 0 }}>
                        <CartesianGrid vertical={false} stroke={CHART.grid} />
                        <XAxis dataKey="label" tick={{ fontSize: 11, fill: CHART.axis }} tickLine={false} axisLine={{ stroke: CHART.grid }} interval={0} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: CHART.axis }} tickLine={false} axisLine={false} width={28} />
                        <Tooltip cursor={{ fill: 'rgba(21,26,22,0.04)' }} {...tooltipStyle} />
                        <Bar dataKey="value" fill={color} radius={[2, 2, 0, 0]} maxBarSize={36} isAnimationActive={false} />
                    </BarChart>
                </ResponsiveContainer>
            </div>
        </div>
    );
}

function AnalyticsLineChart({ title, subtitle, labels = [], series = [] }) {
    const chartData = labels.map((label, index) => {
        const row = { label };
        series.forEach((s) => {
            row[s.key] = Number(s?.data?.[index] || 0);
        });
        return row;
    });

    return (
        <div style={{ padding: '1rem 1.1rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.75rem', marginBottom: '0.75rem', flexWrap: 'wrap' }}>
                <div>
                    <div className="panel-title" style={{ marginBottom: '0.15rem' }}>{title}</div>
                    {subtitle && <div style={{ fontSize: '0.85rem', color: 'var(--ink-3)' }}>{subtitle}</div>}
                </div>
                <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
                    {series.map((s) => (
                        <span key={s.key} style={{ fontSize: '0.85rem', color: 'var(--ink-2)', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                            <span style={{ width: 14, height: 2, background: s.color }} /> {s.label}
                        </span>
                    ))}
                </div>
            </div>
            <div style={{ width: '100%', height: 240 }}>
                <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={chartData} margin={{ top: 6, right: 8, left: -8, bottom: 0 }}>
                        <CartesianGrid vertical={false} stroke={CHART.grid} />
                        <XAxis dataKey="label" tick={{ fontSize: 11, fill: CHART.axis }} tickLine={false} axisLine={{ stroke: CHART.grid }} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: CHART.axis }} tickLine={false} axisLine={false} width={28} />
                        <Tooltip {...tooltipStyle} />
                        {series.map((s) => (
                            <Line
                                key={s.key}
                                type="linear"
                                dataKey={s.key}
                                stroke={s.color}
                                strokeWidth={2}
                                dot={false}
                                activeDot={{ r: 4 }}
                                isAnimationActive={false}
                            />
                        ))}
                    </LineChart>
                </ResponsiveContainer>
            </div>
        </div>
    );
}

// Label / value row used for "right now" and report sections.
function Row({ label, value, sub }) {
    return (
        <div className="dash-row">
            <span className="dash-row-label">{label}</span>
            <span className="dash-row-value">
                {value}
                {sub && <span className="dash-row-sub">{sub}</span>}
            </span>
        </div>
    );
}

const greeting = () => {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 17) return 'Good afternoon';
    return 'Good evening';
};

export default function DashboardPage() {
    const { user } = useAuthStore();
    const BASE_URL = String(api.defaults.baseURL || import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace('/api', '');
    const role = String(user?.role || 'user').toLowerCase();
    const isEndUserRole = role === 'patient' || role === 'user';
    const isProviderRole = role === 'doctor' || role === 'admin' || role === 'hospital';
    const [loading, setLoading] = useState(true);
    const [analytics, setAnalytics] = useState({
        symptomChecks: 0,
        symptomChecks7d: 0,
        highestSeverity: 'mild',
        medications: 0,
        adherenceRate: 0,
        remindersToday: 0,
        remindersPendingToday: 0,
        records: 0,
        queuePrimary: 0,
        queueSecondary: 0,
        doctorTotalAppointments: 0,
        doctorActiveSessions: 0,
        doctorCompletedSessions: 0,
        doctorCancelledSessions: 0,
        doctorAvgTokens: 0,
    });
    const [error, setError] = useState('');
    const [reportData, setReportData] = useState({
        symptomHistory: [],
        medications: [],
        remindersToday: [],
        records: [],
        queueData: [],
        doctorAnalytics: null,
    });
    const [patientEmail, setPatientEmail] = useState('');
    const [patientSearchLoading, setPatientSearchLoading] = useState(false);
    const [patientSearchError, setPatientSearchError] = useState('');
    const [selectedPatient, setSelectedPatient] = useState(null);
    const [patientReport, setPatientReport] = useState(null);
    const [patientReportLoading, setPatientReportLoading] = useState(false);

    useEffect(() => {
        let mounted = true;

        const loadAnalytics = async () => {
            setLoading(true);
            setError('');
            try {
                const doctorAppointmentsRequest = isProviderRole
                    ? api.get('/queue/doctor/appointments')
                    : Promise.resolve({ data: { data: [] } });
                const bookingRequest = isProviderRole
                    ? api.get('/queue/doctor/bookings')
                    : api.get('/queue/my-bookings');
                const doctorAnalyticsRequest = isProviderRole
                    ? api.get('/queue/doctor/analytics?days=14')
                    : Promise.resolve({ data: { data: null } });

                const [symptomsRes, medsRes, adherenceRes, remindersRes, recordsRes, doctorAppointmentsRes, bookingRes, doctorAnalyticsRes] = await Promise.allSettled([
                    api.get('/symptom/history'),
                    api.get('/medication'),
                    api.get('/medication/adherence?days=7'),
                    api.get('/medication/reminders/today'),
                    api.get('/records'),
                    doctorAppointmentsRequest,
                    bookingRequest,
                    doctorAnalyticsRequest,
                ]);

                const symptomHistory = symptomsRes.status === 'fulfilled' ? (symptomsRes.value?.data?.data || []) : [];
                const medications = medsRes.status === 'fulfilled' ? (medsRes.value?.data?.data || []) : [];
                const adherence = adherenceRes.status === 'fulfilled' ? (adherenceRes.value?.data?.data || {}) : {};
                const remindersToday = remindersRes.status === 'fulfilled' ? (remindersRes.value?.data?.data || []) : [];
                const records = recordsRes.status === 'fulfilled' ? (recordsRes.value?.data?.data || []) : [];
                const sevenDaysAgo = new Date();
                sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
                sevenDaysAgo.setHours(0, 0, 0, 0);
                const symptomChecks7d = symptomHistory.filter((r) => {
                    const t = new Date(r?.createdAt || 0).getTime();
                    return Number.isFinite(t) && t >= sevenDaysAgo.getTime();
                }).length;

                let queuePrimary = 0;
                let queueSecondary = 0;
                let doctorTotalAppointments = 0;
                let doctorActiveSessions = 0;
                let doctorCompletedSessions = 0;
                let doctorCancelledSessions = 0;
                let doctorAvgTokens = 0;
                let queueData = [];

                if (isEndUserRole) {
                    const patientBookings = bookingRes.status === 'fulfilled' ? (bookingRes.value?.data?.data || []) : [];
                    queueData = patientBookings;
                    queuePrimary = patientBookings.filter((b) => b?.status === 'confirmed').length;
                    queueSecondary = patientBookings.length;
                } else if (isProviderRole) {
                    const doctorAppointments = doctorAppointmentsRes.status === 'fulfilled' ? (doctorAppointmentsRes.value?.data?.data || []) : [];
                    const doctorBookings = bookingRes.status === 'fulfilled' ? (bookingRes.value?.data?.data || []) : [];

                    queueData = doctorBookings;
                    doctorTotalAppointments = doctorAppointments.length;
                    doctorCompletedSessions = doctorAppointments.filter((apt) => String(apt?.status || '').toLowerCase() === 'completed').length;
                    doctorCancelledSessions = doctorAppointments.filter((apt) => String(apt?.status || '').toLowerCase() === 'cancelled').length;
                        doctorActiveSessions = Math.max(doctorTotalAppointments - doctorCompletedSessions - doctorCancelledSessions, 0);

                        const totalTokens = doctorAppointments.reduce((sum, apt) => sum + toNum(apt?.totalTokensIssued), 0);
                        doctorAvgTokens = doctorTotalAppointments ? Math.round((totalTokens / doctorTotalAppointments) * 10) / 10 : 0;

                        queuePrimary = doctorBookings.length;
                        queueSecondary = totalTokens;
                }

                if (!mounted) return;

                setAnalytics({
                    symptomChecks: symptomHistory.length,
                    symptomChecks7d,
                    highestSeverity: getHighestSeverity(symptomHistory),
                    medications: medications.length,
                    adherenceRate: toNum(adherence?.adherenceRate),
                    remindersToday: remindersToday.length,
                    remindersPendingToday: remindersToday.filter((r) => r?.status === 'pending').length,
                    records: records.length,
                    queuePrimary,
                    queueSecondary,
                    doctorTotalAppointments,
                    doctorActiveSessions,
                    doctorCompletedSessions,
                    doctorCancelledSessions,
                    doctorAvgTokens,
                });

                setReportData({
                    symptomHistory,
                    medications,
                    remindersToday,
                    records,
                    queueData,
                    doctorAnalytics: doctorAnalyticsRes.status === 'fulfilled' ? (doctorAnalyticsRes.value?.data?.data || null) : null,
                });
            } catch {
                if (!mounted) return;
                setError('Could not load complete analytics. Some cards may show 0.');
            } finally {
                if (mounted) setLoading(false);
            }
        };

        loadAnalytics();
        return () => { mounted = false; };
    }, [isEndUserRole, isProviderRole]);

    const cards = useMemo(() => {
        if (isProviderRole) {
            return [
                {
                    label: 'OPD sessions',
                    value: analytics.doctorTotalAppointments,
                    hint: 'All sessions you opened',
                    icon: Users,
                },
                {
                    label: 'Tokens booked',
                    value: analytics.queuePrimary,
                    hint: 'Across all your sessions',
                    icon: Clock3,
                },
                {
                    label: 'Sessions completed',
                    value: analytics.doctorCompletedSessions,
                    hint: 'Fully seen through',
                    icon: Activity,
                },
                {
                    label: 'Sessions open',
                    value: analytics.doctorActiveSessions,
                    hint: `Cancelled: ${analytics.doctorCancelledSessions}`,
                    icon: TrendingUp,
                },
                {
                    label: 'Tokens per session',
                    value: analytics.doctorAvgTokens,
                    hint: 'Average',
                    icon: Users,
                },
                {
                    label: 'Patient records',
                    value: analytics.records,
                    hint: 'Of patients you have seen',
                    icon: FileText,
                },
            ];
        }

        return [
            {
                label: 'Symptom checks',
                value: analytics.symptomChecks,
                hint: `Highest severity: ${analytics.highestSeverity}`,
                icon: Activity,
            },
            {
                label: 'Active medicines',
                value: analytics.medications,
                hint: 'With reminders on',
                icon: Pill,
            },
            {
                label: 'Doses on time',
                value: `${analytics.adherenceRate}%`,
                hint: 'Last 7 days',
                icon: TrendingUp,
            },
            {
                label: 'Records',
                value: analytics.records,
                hint: 'Reports and prescriptions',
                icon: FileText,
            },
            {
                label: 'Tokens waiting',
                value: analytics.queuePrimary,
                hint: 'Not yet seen',
                icon: Users,
            },
            {
                label: 'Tokens booked',
                value: analytics.queueSecondary,
                hint: 'All time',
                icon: Clock3,
            },
        ];
    }, [analytics, isProviderRole]);

    const adherenceBand = analytics.adherenceRate >= 80 ? 'Good' : analytics.adherenceRate >= 50 ? 'Average' : 'Needs attention';

    const presentSnapshot = useMemo(() => {
        const latestSymptom = [...reportData.symptomHistory]
            .sort((a, b) => new Date(b?.createdAt || 0) - new Date(a?.createdAt || 0))[0];
        const latestRecord = [...reportData.records]
            .sort((a, b) => new Date(b?.createdAt || 0) - new Date(a?.createdAt || 0))[0];

        const activeQueue = reportData.queueData.filter((q) => ['confirmed', 'pending'].includes(String(q?.status || '').toLowerCase())).length;
        const remindersPending = reportData.remindersToday.filter((r) => r?.status === 'pending').length;

        const sortedBookings = [...reportData.queueData].sort((a, b) => {
            const ta = new Date(a?.appointmentId?.appointmentDate || a?.appointmentDate || a?.updatedAt || a?.createdAt || 0).getTime();
            const tb = new Date(b?.appointmentId?.appointmentDate || b?.appointmentDate || b?.updatedAt || b?.createdAt || 0).getTime();
            return tb - ta;
        });

        const consultedBookings = sortedBookings
            .filter((b) => {
                const status = String(b?.status || '').toLowerCase();
                const markedBy = String(b?.markedBy || '').toLowerCase();
                return status === 'completed' || markedBy === 'completed';
            });

        const lastConsulted = consultedBookings[0] || sortedBookings[0];
        const lastConsultedDoctor =
            lastConsulted?.appointmentId?.doctorId?.name ||
            lastConsulted?.appointmentId?.doctorName ||
            lastConsulted?.doctorId?.name ||
            lastConsulted?.doctorName ||
            'Not available';
        const lastConsultedAt =
            lastConsulted?.appointmentId?.appointmentDate ||
            lastConsulted?.appointmentDate ||
            lastConsulted?.updatedAt ||
            lastConsulted?.createdAt ||
            null;

        return {
            latestSeverity: String(latestSymptom?.aiResult?.severity || 'Not available'),
            latestSymptomAt: latestSymptom?.createdAt || null,
            activeMedications: reportData.medications.length,
            remindersPending,
            activeQueue,
            lastConsultedDoctor,
            lastConsultedAt,
            latestRecordTitle: latestRecord?.title || 'Not available',
            latestRecordAt: latestRecord?.createdAt || null,
        };
    }, [reportData]);

    const historySummary = useMemo(() => {
        const now = Date.now();
        const daysAgo = (d) => now - d * 24 * 60 * 60 * 1000;

        const countSince = (arr, d) =>
            arr.filter((x) => new Date(x?.createdAt || x?.scheduledAt || 0).getTime() >= daysAgo(d)).length;

        const symptoms30d = countSince(reportData.symptomHistory, 30);
        const records30d = countSince(reportData.records, 30);
        const bookings30d = countSince(reportData.queueData, 30);

        const recentActivity = [
            ...reportData.symptomHistory.map((x) => ({ type: 'Symptom check', when: x?.createdAt, label: x?.aiResult?.severity || 'Analysis' })),
            ...reportData.records.map((x) => ({ type: 'Record uploaded', when: x?.createdAt, label: x?.title || 'Document' })),
            ...reportData.queueData.map((x) => ({ type: 'Queue booking', when: x?.createdAt, label: x?.status || 'Status' })),
        ]
            .filter((x) => x.when)
            .sort((a, b) => new Date(b.when) - new Date(a.when))
            .slice(0, 5);

        return { symptoms30d, records30d, bookings30d, recentActivity };
    }, [reportData]);

    const graphData = useMemo(() => {
        const now = new Date();
        const weekStart = new Date(now);
        weekStart.setDate(now.getDate() - 27);
        weekStart.setHours(0, 0, 0, 0);

        const weeks = [0, 1, 2, 3].map((i) => ({ label: `W${i + 1}`, value: 0 }));
        reportData.symptomHistory.forEach((s) => {
            const t = new Date(s?.createdAt || 0).getTime();
            if (!Number.isFinite(t) || t < weekStart.getTime()) return;
            const diffDays = Math.floor((t - weekStart.getTime()) / (24 * 60 * 60 * 1000));
            const idx = Math.min(3, Math.floor(diffDays / 7));
            weeks[idx].value += 1;
        });

        const pending = reportData.remindersToday.filter((r) => r?.status === 'pending').length;
        const done = reportData.remindersToday.filter((r) => ['taken', 'skipped'].includes(String(r?.status || '').toLowerCase())).length;
        const total = reportData.remindersToday.length || 1;
        const completion = clamp(Math.round((done / total) * 100));

        const dayLabels = [];
        const symptomDaily = [];
        const bookingDaily = [];
        const recordsDaily = [];

        const mkDayKey = (d) => {
            const x = new Date(d);
            x.setHours(0, 0, 0, 0);
            return x.getTime();
        };

        const nowDay = new Date();
        nowDay.setHours(0, 0, 0, 0);
        const start14 = new Date(nowDay);
        start14.setDate(start14.getDate() - 13);

        const symptomMap = new Map();
        const bookingMap = new Map();
        const recordMap = new Map();

        reportData.symptomHistory.forEach((x) => {
            const key = mkDayKey(x?.createdAt || 0);
            if (key < start14.getTime()) return;
            symptomMap.set(key, (symptomMap.get(key) || 0) + 1);
        });
        reportData.queueData.forEach((x) => {
            const key = mkDayKey(x?.createdAt || x?.appointmentDate || 0);
            if (key < start14.getTime()) return;
            bookingMap.set(key, (bookingMap.get(key) || 0) + 1);
        });
        reportData.records.forEach((x) => {
            const key = mkDayKey(x?.createdAt || 0);
            if (key < start14.getTime()) return;
            recordMap.set(key, (recordMap.get(key) || 0) + 1);
        });

        for (let i = 0; i < 14; i += 1) {
            const d = new Date(start14);
            d.setDate(start14.getDate() + i);
            const key = d.getTime();
            dayLabels.push(d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }));
            symptomDaily.push(symptomMap.get(key) || 0);
            bookingDaily.push(bookingMap.get(key) || 0);
            recordsDaily.push(recordMap.get(key) || 0);
        }

        return {
            symptomWeekly: weeks,
            trendLabels14d: dayLabels,
            symptomDaily14d: symptomDaily,
            bookingDaily14d: bookingDaily,
            recordDaily14d: recordsDaily,
            reminderCompletion: completion,
            queueBars: [
                { label: 'Bookings (30d)', value: historySummary.bookings30d },
                { label: 'Records (30d)', value: historySummary.records30d },
                { label: 'Symptoms (30d)', value: historySummary.symptoms30d },
            ],
            pendingRatio: clamp(Math.round((pending / total) * 100)),
        };
    }, [reportData, historySummary]);

    const doctorGraphData = useMemo(() => {
        const active = analytics.doctorActiveSessions;
        const completed = analytics.doctorCompletedSessions;
        const cancelled = analytics.doctorCancelledSessions;
        const total = Math.max(active + completed + cancelled, 1);
        const activePct = clamp(Math.round((active / total) * 100));
        const completedPct = clamp(Math.round((completed / total) * 100));

        const labels = [];
        const bookingDaily = [];
        const completedDaily = [];
        const cancelledDaily = [];
        const apiDaily = Array.isArray(reportData.doctorAnalytics?.dailyBookings)
            ? reportData.doctorAnalytics.dailyBookings
            : [];

        if (apiDaily.length > 0) {
            apiDaily.forEach((row) => {
                labels.push(String(row?.label || ''));
                bookingDaily.push(toNum(row?.bookings));
                completedDaily.push(toNum(row?.completed));
                cancelledDaily.push(toNum(row?.cancelled));
            });
        } else {
            const nowDay = new Date();
            nowDay.setHours(0, 0, 0, 0);
            const start14 = new Date(nowDay);
            start14.setDate(start14.getDate() - 13);

            const map = new Map();
            reportData.queueData.forEach((x) => {
                const d = new Date(x?.appointmentDate || x?.createdAt || 0);
                d.setHours(0, 0, 0, 0);
                const key = d.getTime();
                if (!Number.isFinite(key) || key < start14.getTime()) return;
                map.set(key, (map.get(key) || 0) + 1);
            });

            for (let i = 0; i < 14; i += 1) {
                const d = new Date(start14);
                d.setDate(start14.getDate() + i);
                const key = d.getTime();
                labels.push(d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }));
                bookingDaily.push(map.get(key) || 0);
                completedDaily.push(0);
                cancelledDaily.push(0);
            }
        }

        return {
            activePct,
            completedPct,
            labels,
            bookingDaily,
            completedDaily,
            cancelledDaily,
            bars: [
                { label: 'Active', value: active },
                { label: 'Completed', value: completed },
                { label: 'Cancelled', value: cancelled },
                { label: 'Tokens issued', value: analytics.queueSecondary },
            ],
        };
    }, [analytics, reportData.queueData, reportData.doctorAnalytics]);

    const patientConsultationBars = useMemo(() => {
        const consultations = Array.isArray(patientReport?.consultations) ? patientReport.consultations : [];
        if (!consultations.length) return [];

        const now = new Date();
        const monthBuckets = [];
        for (let i = 5; i >= 0; i -= 1) {
            const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
            monthBuckets.push({
                key: `${d.getFullYear()}-${d.getMonth()}`,
                label: d.toLocaleDateString('en-IN', { month: 'short' }),
                value: 0,
            });
        }

        const bucketMap = new Map(monthBuckets.map((b) => [b.key, b]));

        consultations.forEach((c) => {
            const when = new Date(c?.consultationDate || c?.appointmentDate || c?.updatedAt || c?.createdAt || 0);
            if (Number.isNaN(when.getTime())) return;
            const key = `${when.getFullYear()}-${when.getMonth()}`;
            const bucket = bucketMap.get(key);
            if (bucket) bucket.value += 1;
        });

        return monthBuckets;
    }, [patientReport]);

    const fetchPatientFullReport = async (patient) => {
        if (!patient?._id) return;
        setPatientReportLoading(true);
        setPatientSearchError('');
        try {
            const res = await api.get(`/records/patient-report/${patient._id}`);
            setPatientReport(res.data?.data || null);
            setSelectedPatient(patient);
        } catch (e) {
            setPatientSearchError(e.response?.data?.message || 'Failed to fetch patient report');
        } finally {
            setPatientReportLoading(false);
        }
    };

    const handlePatientSearch = async (e) => {
        e.preventDefault();
        if (!patientEmail.trim()) return;

        setPatientSearchLoading(true);
        setPatientSearchError('');
        try {
            const res = await api.get(`/records/search-patient?email=${encodeURIComponent(patientEmail.trim())}`);
            const patient = res.data?.data;
            if (!patient?._id) {
                setPatientSearchError('Patient not found');
                return;
            }
            await fetchPatientFullReport(patient);
        } catch (e2) {
            setPatientSearchError(e2.response?.data?.message || 'Patient not found');
        } finally {
            setPatientSearchLoading(false);
        }
    };

    const fmt = (d) => {
        if (!d) return '';
        const dt = new Date(d);
        if (Number.isNaN(dt.getTime())) return '';
        return dt.toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
    };

    const resolveFileUrl = (fileUrl = '') => {
        if (!fileUrl) return '';
        if (/^https?:\/\//i.test(fileUrl)) return fileUrl;
        return `${BASE_URL}${fileUrl.startsWith('/') ? fileUrl : `/${fileUrl}`}`;
    };

    const firstName = user?.name?.split(' ')[0] || '';
    const dash = (v) => (loading ? '…' : v);
    const report = patientReport;

    return (
        <div className="fade-in">
            <div className="page-header">
                <div>
                    <h1>{greeting()}{firstName ? `, ${firstName}` : ''}</h1>
                    <p>
                        {isProviderRole
                            ? 'Your sessions, bookings and patients at a glance.'
                            : 'Where things stand with your tokens, medicines and records.'}
                    </p>
                </div>
                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                    {isProviderRole ? (
                        <>
                            <Link to="/queue" className="btn btn-secondary">Open queue</Link>
                            <Link to="/queue/create-appointment" className="btn btn-primary">New OPD session</Link>
                        </>
                    ) : (
                        <>
                            <Link to="/queue" className="btn btn-secondary">Book a token</Link>
                            <Link to="/symptom" className="btn btn-primary">Check symptoms</Link>
                        </>
                    )}
                </div>
            </div>

            {error && <div className="alert alert-warn" style={{ marginBottom: '1rem' }}>{error}</div>}

            <div className="stats-grid">
                {cards.map((s) => (
                    <div className="stat-card" key={s.label}>
                        <div className="stat-label">{s.label}</div>
                        <div className="stat-value">{dash(s.value)}</div>
                        <div style={{ fontSize: '0.82rem', color: 'var(--ink-4)', marginTop: '0.3rem' }}>{s.hint}</div>
                    </div>
                ))}
            </div>

            {isProviderRole && (
                <>
                    <section className="card" style={{ padding: 0, marginBottom: '1.5rem' }}>
                        <div className="dash-split">
                            <Meter
                                label="Sessions still active (30 days)"
                                value={loading ? 0 : doctorGraphData.activePct}
                                caption={loading ? 'Loading…' : `${analytics.doctorActiveSessions} active`}
                                tone="pine"
                            />
                            <Meter
                                label="Sessions completed (30 days)"
                                value={loading ? 0 : doctorGraphData.completedPct}
                                caption={loading ? 'Loading…' : `${analytics.doctorCompletedSessions} completed`}
                                tone="ink"
                            />
                            <BarTrend
                                title="Workload"
                                items={loading ? [{ label: 'Active', value: 0 }, { label: 'Completed', value: 0 }, { label: 'Cancelled', value: 0 }, { label: 'Tokens', value: 0 }] : doctorGraphData.bars}
                                color={CHART.ink}
                            />
                        </div>
                        <div style={{ borderTop: '1px solid var(--line)' }}>
                            <AnalyticsLineChart
                                title="Bookings, last 14 days"
                                subtitle="New tokens, completed consultations and cancellations per day."
                                labels={loading ? Array.from({ length: 14 }, (_, i) => `D${i + 1}`) : doctorGraphData.labels}
                                series={[
                                    { key: 'bookings', label: 'Booked', color: CHART.ink, data: loading ? Array(14).fill(0) : doctorGraphData.bookingDaily },
                                    { key: 'done', label: 'Seen', color: CHART.pine, data: loading ? Array(14).fill(0) : doctorGraphData.completedDaily },
                                    { key: 'cancelled', label: 'Cancelled', color: CHART.red, data: loading ? Array(14).fill(0) : doctorGraphData.cancelledDaily },
                                ]}
                            />
                        </div>
                    </section>

                    <section className="card" style={{ marginBottom: '1.5rem' }}>
                        <h2 className="panel-title" style={{ fontSize: '1.1rem' }}>Look up a patient</h2>
                        <p style={{ fontSize: '0.9rem', marginBottom: '0.9rem' }}>
                            You can open the full history of patients you have already consulted.
                        </p>
                        <form onSubmit={handlePatientSearch} style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                            <input
                                className="input"
                                type="email"
                                value={patientEmail}
                                onChange={(ev) => setPatientEmail(ev.target.value)}
                                placeholder="Patient's email"
                                aria-label="Patient email"
                                style={{ flex: '1 1 260px' }}
                            />
                            <button className="btn btn-primary" type="submit" disabled={patientSearchLoading}>
                                <Search size={16} /> {patientSearchLoading ? 'Searching…' : 'Open history'}
                            </button>
                        </form>
                        {patientSearchError && <div className="alert alert-error" style={{ marginTop: '0.75rem' }}>{patientSearchError}</div>}

                        {selectedPatient && (
                            <div style={{ marginTop: '1.5rem', borderTop: '1px solid var(--line)', paddingTop: '1.25rem' }}>
                                <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.6rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
                                    <h3 style={{ fontSize: '1.15rem' }}>{selectedPatient.name}</h3>
                                    <span style={{ color: 'var(--ink-3)', fontSize: '0.9rem' }}>{selectedPatient.email}</span>
                                </div>

                                {patientReportLoading ? (
                                    <p style={{ fontSize: '0.9rem' }}>Loading history…</p>
                                ) : report ? (
                                    <div className="dash-two-col">
                                        <div>
                                            <div className="dash-subhead">Summary</div>
                                            <Row label="Latest severity" value={<span style={{ textTransform: 'capitalize' }}>{report.recoverySummary?.latestSeverity || 'Not recorded'}</span>} />
                                            <Row label="Active medicines" value={report.recoverySummary?.activeMedicationCount ?? 0} />
                                            <Row label="Consultations" value={report.recoverySummary?.totalConsultations ?? 0} />
                                            <Row label="Last seen by" value={report.recoverySummary?.lastConsultedDoctor || 'Not recorded'} sub={fmt(report.recoverySummary?.lastConsultationDate)} />
                                            <Row label="Symptom checks" value={report.symptoms?.length || 0} />
                                            <Row label="Records on file" value={report.records?.length || 0} />

                                            <div className="dash-subhead" style={{ marginTop: '1.25rem' }}>Prescribed medicines</div>
                                            {(report.prescribedMedicines || []).length === 0 ? (
                                                <p style={{ fontSize: '0.9rem' }}>None extracted from prescriptions yet.</p>
                                            ) : (
                                                report.prescribedMedicines.slice(0, 8).map((m, idx) => (
                                                    <Row
                                                        key={`${m.name}-${idx}`}
                                                        label={m.name || 'Medicine'}
                                                        value={[m.dosage, m.frequency, m.duration].filter(Boolean).join(', ') || 'No dose details'}
                                                    />
                                                ))
                                            )}
                                        </div>

                                        <div>
                                            <div className="dash-subhead">Blood tests</div>
                                            {(report.bloodTests || []).length === 0 ? (
                                                <p style={{ fontSize: '0.9rem' }}>No blood test reports on file.</p>
                                            ) : (
                                                report.bloodTests.slice(0, 5).map((r) => <Row key={r._id} label={r.title} value={fmt(r.createdAt)} />)
                                            )}

                                            <div className="dash-subhead" style={{ marginTop: '1.25rem' }}>Files</div>
                                            {[...(report.uploadedPdfs?.length ? report.uploadedPdfs : report.uploadedFiles || [])].length === 0 ? (
                                                <p style={{ fontSize: '0.9rem' }}>No files uploaded.</p>
                                            ) : (
                                                (report.uploadedPdfs?.length ? report.uploadedPdfs : report.uploadedFiles).slice(0, 10).map((f) => (
                                                    <Row
                                                        key={f._id}
                                                        label={<a href={resolveFileUrl(f.fileUrl)} target="_blank" rel="noreferrer">{f.title || 'Uploaded file'}</a>}
                                                        value={fmt(f.createdAt)}
                                                    />
                                                ))
                                            )}

                                            {(report.consultations || []).length > 0 && (
                                                <div style={{ marginTop: '1.25rem', border: '1px solid var(--line)', borderRadius: 'var(--r)' }}>
                                                    <BarTrend
                                                        title="Consultations, last 6 months"
                                                        items={patientConsultationBars.length ? patientConsultationBars : [{ label: 'No data', value: 0 }]}
                                                        color={CHART.ink}
                                                    />
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                ) : (
                                    <p style={{ fontSize: '0.9rem' }}>No history found.</p>
                                )}
                            </div>
                        )}
                    </section>
                </>
            )}

            {isEndUserRole && (
                <>
                    <div className="dash-main-aside" style={{ marginBottom: '1.5rem' }}>
                        <section className="card">
                            <h2 className="panel-title" style={{ fontSize: '1.1rem' }}>Right now</h2>
                            <Row
                                label="Latest symptom check"
                                value={<span style={{ textTransform: 'capitalize' }}>{dash(presentSnapshot.latestSeverity)}</span>}
                                sub={loading ? '' : fmt(presentSnapshot.latestSymptomAt)}
                            />
                            <Row
                                label="Medicines"
                                value={dash(`${presentSnapshot.activeMedications} active`)}
                                sub={loading ? '' : `${presentSnapshot.remindersPending} of ${analytics.remindersToday} doses still due today`}
                            />
                            <Row
                                label="Taking doses on time"
                                value={dash(`${analytics.adherenceRate}%`)}
                                sub={loading ? '' : `Last 7 days, ${adherenceBand.toLowerCase()}`}
                            />
                            <Row
                                label="OPD tokens"
                                value={dash(`${presentSnapshot.activeQueue} waiting`)}
                                sub={<Link to="/queue/my-appointments">See my tokens</Link>}
                            />
                            <Row
                                label="Last doctor visit"
                                value={dash(presentSnapshot.lastConsultedDoctor)}
                                sub={loading ? '' : fmt(presentSnapshot.lastConsultedAt)}
                            />
                            <Row
                                label="Latest record"
                                value={dash(presentSnapshot.latestRecordTitle)}
                                sub={loading ? '' : fmt(presentSnapshot.latestRecordAt)}
                            />
                        </section>

                        <section className="card">
                            <h2 className="panel-title" style={{ fontSize: '1.1rem' }}>Recent activity</h2>
                            {loading ? (
                                <p style={{ fontSize: '0.9rem' }}>Loading…</p>
                            ) : historySummary.recentActivity.length === 0 ? (
                                <p style={{ fontSize: '0.9rem' }}>Nothing in the last 30 days.</p>
                            ) : (
                                <ol className="dash-timeline">
                                    {historySummary.recentActivity.map((a, idx) => (
                                        <li key={`${a.type}-${idx}`}>
                                            <span className="dash-timeline-when">{fmt(a.when)}</span>
                                            <span>
                                                <strong>{a.type}</strong>
                                                <span style={{ textTransform: 'capitalize', color: 'var(--ink-3)' }}>: {a.label}</span>
                                            </span>
                                        </li>
                                    ))}
                                </ol>
                            )}
                        </section>
                    </div>

                    <section className="card" style={{ padding: 0 }}>
                        <div className="dash-split">
                            <Meter
                                label="Today's doses taken"
                                value={loading ? 0 : graphData.reminderCompletion}
                                caption={loading ? 'Loading…' : `${analytics.remindersToday} scheduled today`}
                                tone="pine"
                            />
                            <BarTrend
                                title="Symptom checks per week"
                                items={loading ? [{ label: 'W1', value: 0 }, { label: 'W2', value: 0 }, { label: 'W3', value: 0 }, { label: 'W4', value: 0 }] : graphData.symptomWeekly}
                                color={CHART.ink}
                            />
                            <BarTrend
                                title="Last 30 days"
                                items={loading ? [{ label: 'Bookings', value: 0 }, { label: 'Records', value: 0 }, { label: 'Symptoms', value: 0 }] : graphData.queueBars}
                                color={CHART.pine}
                            />
                        </div>
                        <div style={{ borderTop: '1px solid var(--line)' }}>
                            <AnalyticsLineChart
                                title="Activity, last 14 days"
                                labels={loading ? Array.from({ length: 14 }, (_, i) => `D${i + 1}`) : graphData.trendLabels14d}
                                series={[
                                    { key: 'symptoms', label: 'Symptom checks', color: CHART.ink, data: loading ? Array(14).fill(0) : graphData.symptomDaily14d },
                                    { key: 'bookings', label: 'Tokens', color: CHART.pine, data: loading ? Array(14).fill(0) : graphData.bookingDaily14d },
                                    { key: 'records', label: 'Records', color: CHART.amber, data: loading ? Array(14).fill(0) : graphData.recordDaily14d },
                                ]}
                            />
                        </div>
                    </section>
                </>
            )}
        </div>
    );
}
