import { NavLink } from 'react-router-dom';
import useAuthStore from '../../features/auth/authStore';
import { Activity, Pill, Users, FileText, LayoutDashboard, PanelLeftClose, PanelLeftOpen, X, Settings, ClipboardList, Plus } from 'lucide-react';

const ALL = ['patient', 'user', 'doctor', 'admin', 'hospital'];
const PATIENTS = ['patient', 'user', 'admin', 'hospital'];

const NAV = [
    { to: '/', icon: LayoutDashboard, label: 'Overview', section: 'Today', roles: ALL },
    { to: '/symptom', icon: Activity, label: 'Symptom check', section: 'Care', roles: PATIENTS },
    { to: '/medication', icon: Pill, label: 'Medicines', section: 'Care', roles: PATIENTS },
    { to: '/queue', icon: Users, label: 'OPD queue', section: 'Clinic', roles: ALL },
    { to: '/queue/patient-crm', icon: ClipboardList, label: 'Patients', section: 'Clinic', roles: ['doctor'] },
    { to: '/records', icon: FileText, label: 'Health records', section: 'Clinic', roles: ALL },
    { to: '/settings', icon: Settings, label: 'Settings', section: 'Account', roles: ALL },
];

export default function Sidebar({ isOpen, setIsOpen, isMobile, sidebarWidth, setSidebarWidth }) {
    const { user } = useAuthStore();
    const role = String(user?.role || 'patient').toLowerCase();
    const isDoctor = role === 'doctor';

    const handleNavClick = () => { if (isMobile) setIsOpen(false); };

    const visibleNav = NAV.filter((n) => n.roles.includes(role));
    const sections = [...new Set(visibleNav.map((n) => n.section))];
    const expanded = isOpen || isMobile;

    const handleDragStart = (e) => {
        e.preventDefault();
        const startX = e.clientX;
        const startWidth = sidebarWidth;

        const onMouseMove = (moveEvent) => {
            // Below 160px collapse on release; otherwise never narrower than 210px,
            // the width the logo row and labels need.
            const raw = startWidth + (moveEvent.clientX - startX);
            const newWidth = raw < 160 ? Math.max(80, raw) : Math.max(210, raw);
            setSidebarWidth(Math.min(newWidth, 360));
        };

        const onMouseUp = () => {
            document.removeEventListener('mousemove', onMouseMove);
            document.removeEventListener('mouseup', onMouseUp);
            setSidebarWidth((prevWidth) => {
                if (prevWidth < 160) {
                    setIsOpen(false);
                    return 248;
                }
                return prevWidth;
            });
        };

        document.addEventListener('mousemove', onMouseMove);
        document.addEventListener('mouseup', onMouseUp);
    };

    return (
        <aside
            className="sidebar"
            style={isMobile ? undefined : { width: isOpen ? sidebarWidth : undefined }}
            aria-label="Main navigation"
        >
            {isMobile && (
                <button type="button" className="sidebar-close-btn" onClick={() => setIsOpen(false)} aria-label="Close menu">
                    <X size={20} />
                </button>
            )}

            <div className="sidebar-logo">
                <span className="sidebar-logo-icon" aria-hidden="true">
                    <Plus size={18} strokeWidth={3} />
                </span>
                <span className="sidebar-logo-text">AarogyaLok</span>
            </div>

            {!isMobile && (
                <button
                    type="button"
                    className="sidebar-toggle-btn"
                    onClick={() => setIsOpen(!isOpen)}
                    aria-label={isOpen ? 'Collapse sidebar' : 'Expand sidebar'}
                    title={isOpen ? 'Collapse' : 'Expand'}
                >
                    {isOpen ? <PanelLeftClose size={15} /> : <PanelLeftOpen size={15} />}
                </button>
            )}

            {!isMobile && isOpen && (
                <div
                    onMouseDown={handleDragStart}
                    style={{ position: 'absolute', top: 0, right: 0, width: 6, height: '100%', cursor: 'col-resize', zIndex: 102 }}
                    aria-hidden="true"
                />
            )}

            <nav style={{ flex: 1, overflowY: 'auto', paddingBottom: '1rem' }}>
                {sections.map((section) => (
                    <div className="sidebar-section" key={section}>
                        {expanded && <div className="sidebar-section-label">{section}</div>}
                        {visibleNav.filter((n) => n.section === section).map((item) => {
                            const Icon = item.icon;
                            return (
                                <NavLink
                                    key={item.to}
                                    to={item.to}
                                    end={item.to === '/' || item.to === '/queue'}
                                    className={({ isActive }) => `sidebar-item ${isActive ? 'active' : ''}`}
                                    title={!expanded ? item.label : undefined}
                                    onClick={handleNavClick}
                                >
                                    <span className="sidebar-item-icon"><Icon size={18} /></span>
                                    <span>{item.label}</span>
                                </NavLink>
                            );
                        })}
                    </div>
                ))}
            </nav>

            <div className="sidebar-footer">
                {isDoctor
                    ? 'Doctor workspace'
                    : 'In an emergency, call 108 for an ambulance.'}
            </div>
        </aside>
    );
}
