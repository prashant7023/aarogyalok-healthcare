import { useState, useEffect, useRef } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { ChevronDown, LogOut, Menu, Settings } from 'lucide-react';
import Sidebar from './Sidebar';
import useAuthStore from '../../features/auth/authStore';
import { useFCMToken } from '../../hooks/useFCMToken';

function useIsMobile() {
    const [isMobile, setIsMobile] = useState(() => window.innerWidth < 768);
    useEffect(() => {
        const fn = () => setIsMobile(window.innerWidth < 768);
        window.addEventListener('resize', fn);
        return () => window.removeEventListener('resize', fn);
    }, []);
    return isMobile;
}

const PAGE_TITLES = {
    '/': 'Overview',
    '/symptom': 'Symptom check',
    '/medication': 'Medicines',
    '/queue': 'OPD queue',
    '/queue/my-appointments': 'My tokens',
    '/queue/map-search': 'Find a clinic',
    '/queue/patient-crm': 'Patients',
    '/queue/create-appointment': 'New session',
    '/records': 'Health records',
    '/settings': 'Settings',
    '/subscription': 'Plan',
};

const titleFor = (pathname) => {
    if (PAGE_TITLES[pathname]) return PAGE_TITLES[pathname];
    if (pathname.startsWith('/queue/appointments/')) return 'Session';
    if (pathname.startsWith('/queue/patient-crm/')) return 'Patient';
    return 'AarogyaLok';
};

const todayLabel = () =>
    new Date().toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

const initialOf = (user) => user?.name?.trim()?.[0]?.toUpperCase() || '?';

function ProfileMenu({ user, onClose }) {
    const navigate = useNavigate();
    const { logout } = useAuthStore();

    const handleLogout = () => {
        onClose();
        logout();
        navigate('/login');
    };

    return (
        <div className="profile-menu" role="menu">
            <div className="profile-menu-head">
                <div style={{ fontWeight: 600, color: 'var(--ink)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {user?.name || 'Signed in'}
                </div>
                {user?.email && (
                    <div style={{ fontSize: '0.85rem', color: 'var(--ink-3)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {user.email}
                    </div>
                )}
                <div style={{ marginTop: '0.5rem' }}>
                    <span className="badge badge-gray" style={{ textTransform: 'capitalize' }}>{user?.role || 'patient'}</span>
                </div>
            </div>
            <Link to="/settings" className="profile-menu-item" role="menuitem" onClick={onClose}>
                <Settings size={16} /> Settings
            </Link>
            <button type="button" className="profile-menu-item danger" role="menuitem" onClick={handleLogout}>
                <LogOut size={16} /> Sign out
            </button>
        </div>
    );
}

export default function AppLayout() {
    const isMobile = useIsMobile();
    const [isSidebarOpen, setIsSidebarOpen] = useState(!isMobile);
    const [sidebarWidth, setSidebarWidth] = useState(248);
    const [profileOpen, setProfileOpen] = useState(false);
    const profileRef = useRef(null);
    const { user } = useAuthStore();
    const location = useLocation();

    useFCMToken();

    const pageTitle = titleFor(location.pathname);

    // Derive-on-change during render (React's recommended alternative to
    // setState inside an effect): open the sidebar on desktop, close on mobile,
    // and close the profile menu whenever the route changes.
    const [prevIsMobile, setPrevIsMobile] = useState(isMobile);
    if (prevIsMobile !== isMobile) {
        setPrevIsMobile(isMobile);
        setIsSidebarOpen(!isMobile);
    }

    const [prevPath, setPrevPath] = useState(location.pathname);
    if (prevPath !== location.pathname) {
        setPrevPath(location.pathname);
        setProfileOpen(false);
    }

    useEffect(() => {
        if (!profileOpen) return;
        const onDown = (e) => {
            if (profileRef.current && !profileRef.current.contains(e.target)) setProfileOpen(false);
        };
        const onKey = (e) => { if (e.key === 'Escape') setProfileOpen(false); };
        document.addEventListener('mousedown', onDown);
        document.addEventListener('keydown', onKey);
        return () => {
            document.removeEventListener('mousedown', onDown);
            document.removeEventListener('keydown', onKey);
        };
    }, [profileOpen]);

    return (
        <div
            className={`app-shell ${isSidebarOpen ? 'sidebar-open' : 'sidebar-closed'}`}
            style={!isMobile && isSidebarOpen ? { '--sidebar-w': `${sidebarWidth}px` } : undefined}
        >
            {isMobile && isSidebarOpen && (
                <div
                    onClick={() => setIsSidebarOpen(false)}
                    style={{ position: 'fixed', inset: 0, background: 'rgba(21,26,22,0.5)', zIndex: 99 }}
                    aria-hidden="true"
                />
            )}

            <Sidebar
                isOpen={isSidebarOpen}
                setIsOpen={setIsSidebarOpen}
                isMobile={isMobile}
                sidebarWidth={sidebarWidth}
                setSidebarWidth={setSidebarWidth}
            />

            <div className="main-wrapper">
                <header className="topbar">
                    <div className="topbar-inner">
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', minWidth: 0 }}>
                            {isMobile && (
                                <button
                                    type="button"
                                    className="icon-btn"
                                    onClick={() => setIsSidebarOpen(true)}
                                    aria-label="Open menu"
                                    style={{ marginLeft: '-0.6rem' }}
                                >
                                    <Menu size={20} />
                                </button>
                            )}
                            <span className="topbar-title" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                {pageTitle}
                            </span>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                            {!isMobile && <span className="topbar-date">{todayLabel()}</span>}
                            <div ref={profileRef} style={{ position: 'relative' }}>
                                <button
                                    type="button"
                                    className="profile-trigger"
                                    onClick={() => setProfileOpen((v) => !v)}
                                    aria-haspopup="menu"
                                    aria-expanded={profileOpen}
                                    aria-label="Account menu"
                                >
                                    <span className="avatar">{initialOf(user)}</span>
                                    {!isMobile && (
                                        <>
                                            <span style={{ fontSize: '0.9rem', fontWeight: 500, color: 'var(--ink)', maxWidth: 140, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                {user?.name || 'Account'}
                                            </span>
                                            <ChevronDown size={15} style={{ color: 'var(--ink-3)' }} />
                                        </>
                                    )}
                                </button>
                                {profileOpen && <ProfileMenu user={user} onClose={() => setProfileOpen(false)} />}
                            </div>
                        </div>
                    </div>
                </header>

                <main className="main-content">
                    <Outlet />
                </main>
            </div>
        </div>
    );
}
