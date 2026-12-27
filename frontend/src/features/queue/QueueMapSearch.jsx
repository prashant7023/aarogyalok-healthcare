import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Navigation, Search, MapPin, Star } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import api from '../../shared/utils/api';

const MAPBOX_TOKEN = import.meta.env.VITE_MAPBOX_TOKEN || '';
const DEFAULT_CENTER = [75.8391, 25.1638]; // Kota
const DEFAULT_ORIGIN = { latitude: DEFAULT_CENTER[1], longitude: DEFAULT_CENTER[0], address: 'central Kota', isDefault: true };
const DISTANCE_OPTIONS = [1, 2, 5, 10, 15, 25];
// Literal hex: Mapbox draws markers as SVG and copies the colour into attributes.
const PIN = { ink: '#151a16', accent: '#1f6b4f', you: '#b42318' };

const cleanName = (name = '') => String(name || 'Unknown').replace(/^dr\.?\s*/i, '').trim();
const startOfToday = () => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
};
const sessionLabel = (date) => {
    if (!date) return 'Date not set';
    const d = new Date(date);
    const diff = Math.round((d.setHours(0, 0, 0, 0) - startOfToday()) / 86400000);
    if (diff === 0) return 'Today';
    if (diff === 1) return 'Tomorrow';
    return new Date(date).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
};

// The API returns one row per session. Group to one entry per doctor and keep
// their next upcoming session (or the most recent one if none are upcoming).
const groupByDoctor = (sessions) => {
    const today = startOfToday();
    const map = new Map();
    for (const s of sessions) {
        if (!s?.location?.coordinates || s.location.coordinates.length < 2) continue;
        const key = String(s.doctorId || s._id);
        const entry = map.get(key) || { key, sessions: [] };
        entry.sessions.push(s);
        map.set(key, entry);
    }
    return [...map.values()]
        .map((entry) => {
            const sorted = [...entry.sessions].sort((a, b) => new Date(a.appointmentDate) - new Date(b.appointmentDate));
            const upcoming = sorted.filter((s) => new Date(s.appointmentDate) >= today);
            const next = upcoming[0] || sorted[sorted.length - 1];
            return {
                key: entry.key,
                next,
                upcomingCount: upcoming.length,
                name: cleanName(next.doctorName),
                specialization: next.specialization || 'General',
                rating: Number(next.doctorRating || 0),
                ratingCount: Number(next.doctorRatingCount || 0),
                distanceKm: Number(next.distanceKm || 0),
                coordinates: next.location.coordinates,
            };
        })
        .sort((a, b) => a.distanceKm - b.distanceKm);
};

const el = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
};

export default function QueueMapSearch() {
    const navigate = useNavigate();
    const mapContainerRef = useRef(null);
    const mapRef = useRef(null);
    const selectedMarkerRef = useRef(null);
    const doctorMarkersRef = useRef(new Map());

    const [locationQuery, setLocationQuery] = useState('');
    const [searchResults, setSearchResults] = useState([]);
    const [searching, setSearching] = useState(false);
    const [selectedLocation, setSelectedLocation] = useState(null);

    const [distanceKm, setDistanceKm] = useState(10);
    const distanceRef = useRef(10); // read by the map click handler, which is registered once
    const [origin, setOrigin] = useState(null); // where the current results were measured from
    const [specialization, setSpecialization] = useState('');
    const [loadingNearby, setLoadingNearby] = useState(false);
    const [searched, setSearched] = useState(false);
    const [nearbyAppointments, setNearbyAppointments] = useState([]);
    const [activeKey, setActiveKey] = useState(null);

    const doctors = useMemo(() => groupByDoctor(nearbyAppointments), [nearbyAppointments]);
    const specializations = useMemo(() => [...new Set(doctors.map((d) => d.specialization))].sort(), [doctors]);
    const visibleDoctors = useMemo(
        () => (specialization ? doctors.filter((d) => d.specialization === specialization) : doctors),
        [doctors, specialization]
    );

    const bookSession = (appointment) => navigate('/queue/book', { state: { appointment } });

    const setSelectedMarker = (lng, lat) => {
        if (!mapRef.current) return;
        if (!selectedMarkerRef.current) {
            selectedMarkerRef.current = new mapboxgl.Marker({ color: PIN.you }).setLngLat([lng, lat]).addTo(mapRef.current);
            return;
        }
        selectedMarkerRef.current.setLngLat([lng, lat]);
    };

    const reverseGeocode = async (lng, lat) => {
        try {
            const response = await fetch(
                `https://api.mapbox.com/geocoding/v5/mapbox.places/${lng},${lat}.json?access_token=${MAPBOX_TOKEN}&limit=1`
            );
            const data = await response.json();
            return data?.features?.[0]?.place_name || `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
        } catch {
            return `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
        }
    };

    const setPickedLocation = async (lng, lat, explicitAddress) => {
        setSelectedMarker(lng, lat);
        const address = explicitAddress || (await reverseGeocode(lng, lat));
        const location = { latitude: lat, longitude: lng, address };
        setSelectedLocation(location);
        runSearch(location, distanceRef.current);
    };

    useEffect(() => {
        if (!mapContainerRef.current || mapRef.current) return;
        mapboxgl.accessToken = MAPBOX_TOKEN;
        const map = new mapboxgl.Map({
            container: mapContainerRef.current,
            style: 'mapbox://styles/mapbox/light-v11',
            center: DEFAULT_CENTER,
            zoom: 12,
        });
        map.addControl(new mapboxgl.NavigationControl({ showCompass: false }), 'top-right');
        map.on('load', () => runSearch(DEFAULT_ORIGIN, distanceRef.current, { fit: false }));
        map.on('click', (event) => {
            const { lng, lat } = event.lngLat;
            setPickedLocation(lng, lat);
        });
        mapRef.current = map;
        const markers = doctorMarkersRef.current;

        return () => {
            markers.forEach((m) => m.remove());
            markers.clear();
            selectedMarkerRef.current?.remove();
            selectedMarkerRef.current = null;
            map.remove();
            mapRef.current = null;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // One small pin per doctor; the card opens in a popup on click.
    useEffect(() => {
        const map = mapRef.current;
        if (!map) return;
        doctorMarkersRef.current.forEach((m) => m.remove());
        doctorMarkersRef.current.clear();

        visibleDoctors.forEach((doc) => {
            const pin = el('button', 'map-pin', doc.name[0]?.toUpperCase() || 'D');
            pin.type = 'button';
            pin.setAttribute('aria-label', `Dr. ${doc.name}, ${doc.specialization}, ${doc.distanceKm} km away`);

            const card = el('div', 'map-popup');
            card.append(
                el('div', 'map-popup-name', `Dr. ${doc.name}`),
                el('div', 'map-popup-meta', `${doc.specialization} · ${doc.distanceKm} km away`),
                el('div', 'map-popup-meta', doc.next.address || ''),
                el('div', 'map-popup-meta', `Next OPD: ${sessionLabel(doc.next.appointmentDate)}, ${doc.next.scheduleStartTime || ''} · ₹${doc.next.price ?? '–'}`)
            );
            const btn = el('button', 'btn btn-primary btn-sm', 'Take a token');
            btn.type = 'button';
            btn.style.marginTop = '0.6rem';
            btn.addEventListener('click', () => bookSession(doc.next));
            card.append(btn);

            const popup = new mapboxgl.Popup({ offset: 18, closeButton: true, maxWidth: '260px' }).setDOMContent(card);
            popup.on('open', () => setActiveKey(doc.key));
            popup.on('close', () => setActiveKey((k) => (k === doc.key ? null : k)));

            const marker = new mapboxgl.Marker({ element: pin, anchor: 'center' })
                .setLngLat(doc.coordinates)
                .setPopup(popup)
                .addTo(map);
            doctorMarkersRef.current.set(doc.key, marker);
        });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [visibleDoctors]);

    // Highlight the active pin
    useEffect(() => {
        doctorMarkersRef.current.forEach((marker, key) => {
            marker.getElement().classList.toggle('is-active', key === activeKey);
        });
    }, [activeKey, visibleDoctors]);

    const focusDoctor = (doc) => {
        const marker = doctorMarkersRef.current.get(doc.key);
        if (!marker || !mapRef.current) return;
        mapRef.current.flyTo({ center: doc.coordinates, zoom: Math.max(mapRef.current.getZoom(), 14) });
        doctorMarkersRef.current.forEach((m) => m.getPopup()?.isOpen() && m.togglePopup());
        marker.togglePopup();
    };

    const handleSearchLocation = async () => {
        if (!locationQuery.trim()) {
            setSearchResults([]);
            return;
        }
        setSearching(true);
        try {
            const response = await fetch(
                `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(locationQuery)}.json?access_token=${MAPBOX_TOKEN}&limit=6&country=IN`
            );
            const data = await response.json();
            setSearchResults(data?.features || []);
        } catch {
            setSearchResults([]);
        } finally {
            setSearching(false);
        }
    };

    const handleSelectSearchResult = async (place) => {
        const [lng, lat] = place.center;
        mapRef.current?.flyTo({ center: [lng, lat], zoom: 14 });
        await setPickedLocation(lng, lat, place.place_name);
        setSearchResults([]);
    };

    const handleUseCurrentLocation = () => {
        if (!navigator.geolocation) {
            alert('Your browser cannot share your location.');
            return;
        }
        navigator.geolocation.getCurrentPosition(
            async (position) => {
                const { latitude: lat, longitude: lng } = position.coords;
                mapRef.current?.flyTo({ center: [lng, lat], zoom: 14 });
                await setPickedLocation(lng, lat);
            },
            () => alert('Could not get your location. Search for an area or tap the map instead.'),
            { enableHighAccuracy: true, timeout: 12000 }
        );
    };

    const runSearch = async (location, km, { fit = true } = {}) => {
        setLoadingNearby(true);
        try {
            const params = new URLSearchParams({
                latitude: String(location.latitude),
                longitude: String(location.longitude),
                distanceKm: String(km),
            });
            // Specialization is filtered on the client so the options always match the data.
            const response = await api.get(`/queue/appointments/nearby?${params.toString()}`);
            const data = response.data?.data || [];
            setNearbyAppointments(data);
            setOrigin(location);
            setSpecialization('');
            setActiveKey(null);
            setSearched(true);

            if (fit && mapRef.current && data.length > 0) {
                const bounds = new mapboxgl.LngLatBounds();
                if (!location.isDefault) bounds.extend([location.longitude, location.latitude]);
                data.forEach((a) => a?.location?.coordinates?.length >= 2 && bounds.extend(a.location.coordinates));
                mapRef.current.fitBounds(bounds, { padding: 60, maxZoom: 14 });
            }
        } catch (error) {
            alert(error.response?.data?.message || 'Could not load nearby doctors. Please try again.');
        } finally {
            setLoadingNearby(false);
        }
    };

    const changeDistance = (km) => {
        setDistanceKm(km);
        distanceRef.current = km;
        runSearch(selectedLocation || DEFAULT_ORIGIN, km);
    };

    return (
        <div className="fade-in">
            <div className="page-header">
                <div>
                    <h1>Find a doctor near you</h1>
                    <p>Doctors with an OPD open near you. Use your location, search an area, or tap the map to change where we measure from.</p>
                </div>
                <button type="button" className="btn btn-ghost" onClick={() => navigate('/queue')}>
                    <ArrowLeft size={16} /> All OPD sessions
                </button>
            </div>

            <div className="card" style={{ marginBottom: '1.25rem' }}>
                <div className="map-controls">
                    <div style={{ position: 'relative', flex: '1 1 280px' }}>
                        <Search size={15} style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)', color: 'var(--ink-4)' }} />
                        <input
                            className="input"
                            value={locationQuery}
                            onChange={(event) => setLocationQuery(event.target.value)}
                            onKeyDown={(event) => {
                                if (event.key === 'Enter') {
                                    event.preventDefault();
                                    handleSearchLocation();
                                }
                            }}
                            placeholder="Area, landmark or city, e.g. Talwandi"
                            aria-label="Search for an area"
                            style={{ paddingLeft: '2.1rem' }}
                        />
                        {searchResults.length > 0 && (
                            <ul className="map-search-results" role="listbox">
                                {searchResults.map((place) => (
                                    <li key={place.id}>
                                        <button type="button" onClick={() => handleSelectSearchResult(place)}>{place.place_name}</button>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>
                    <button type="button" className="btn btn-secondary" onClick={handleSearchLocation} disabled={searching}>
                        {searching ? 'Searching…' : 'Search'}
                    </button>
                    <button type="button" className="btn btn-secondary" onClick={handleUseCurrentLocation}>
                        <Navigation size={15} /> Use my location
                    </button>
                    <select className="select" style={{ width: 'auto' }} value={distanceKm} onChange={(e) => changeDistance(Number(e.target.value))} aria-label="Distance">
                        {DISTANCE_OPTIONS.map((v) => <option key={v} value={v}>Within {v} km</option>)}
                    </select>
                </div>
                <div style={{ fontSize: '0.88rem', color: 'var(--ink-3)', display: 'flex', alignItems: 'center', gap: 6, marginTop: '0.75rem' }}>
                    <MapPin size={14} style={{ color: PIN.you, flexShrink: 0 }} />
                    {selectedLocation ? selectedLocation.address : 'Showing doctors around central Kota. Use your location to see distances from you.'}
                </div>
            </div>

            <div className="map-layout">
                <div ref={mapContainerRef} className="map-canvas" />

                <section className="card map-results" aria-label="Doctors nearby">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap', marginBottom: '0.5rem' }}>
                        <h2 className="panel-title" style={{ margin: 0 }}>
                            {loadingNearby && !searched
                                ? 'Finding doctors…'
                                : `${visibleDoctors.length} doctor${visibleDoctors.length === 1 ? '' : 's'} within ${distanceKm} km${origin?.isDefault ? ' of central Kota' : ''}`}
                        </h2>
                        {specializations.length > 1 && (
                            <select className="select" style={{ width: 'auto', minHeight: 36 }} value={specialization} onChange={(e) => setSpecialization(e.target.value)} aria-label="Filter by specialization">
                                <option value="">All specializations</option>
                                {specializations.map((s) => <option key={s} value={s}>{s}</option>)}
                            </select>
                        )}
                    </div>

                    {!searched ? (
                        <p style={{ fontSize: '0.9rem' }}>Loading doctors…</p>
                    ) : visibleDoctors.length === 0 ? (
                        <p style={{ fontSize: '0.9rem' }}>No doctors with an OPD in this range. Try a larger distance.</p>
                    ) : (
                        <ol className="map-result-list">
                            {visibleDoctors.map((doc) => (
                                <li key={doc.key} className={doc.key === activeKey ? 'is-active' : ''}>
                                    <button type="button" className="map-result-main" onClick={() => focusDoctor(doc)}>
                                        <span className="map-result-top">
                                            <strong>Dr. {doc.name}</strong>
                                            <span className="num">{doc.distanceKm} km</span>
                                        </span>
                                        <span className="map-result-sub">
                                            {doc.specialization}
                                            {doc.rating > 0 && (
                                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, marginLeft: 8 }}>
                                                    <Star size={12} fill="var(--star)" color="var(--star)" />
                                                    <span className="num">{doc.rating.toFixed(1)} ({doc.ratingCount})</span>
                                                </span>
                                            )}
                                        </span>
                                        <span className="map-result-sub">{doc.next.address}</span>
                                        <span className="map-result-sub" style={{ color: 'var(--ink-2)' }}>
                                            Next OPD {sessionLabel(doc.next.appointmentDate).toLowerCase() === 'today' ? 'today' : sessionLabel(doc.next.appointmentDate)}
                                            {doc.next.scheduleStartTime ? `, ${doc.next.scheduleStartTime}` : ''} · <span className="num">₹{doc.next.price ?? '–'}</span>
                                        </span>
                                    </button>
                                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => bookSession(doc.next)}>
                                        Take a token
                                    </button>
                                </li>
                            ))}
                        </ol>
                    )}
                </section>
            </div>
        </div>
    );
}
