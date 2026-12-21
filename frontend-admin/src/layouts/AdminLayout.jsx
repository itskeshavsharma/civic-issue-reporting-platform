import React, { useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import AdminHeader from '../components/admin/AdminHeader';
import {
  LayoutDashboard,
  MapPin,
  FileText,
  Users,
  X,
  CheckCircle2,
  Building2,
  Briefcase,
  User,
} from 'lucide-react';

const AdminLayout = () => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { isSuperAdmin, isManagingOfficer, isWardOfficer, isFieldOfficer, officerProfile } = useAuth();
  const location = useLocation();

  const getDashboardLabel = () => {
    if (isSuperAdmin) return 'Overview & SLA';
    if (isManagingOfficer) return 'Intake & Routing';
    if (isWardOfficer) return 'Ward Dispatch';
    if (isFieldOfficer) return 'My Tasks';
    return 'Dashboard';
  };

  const navLinks = [
    { name: getDashboardLabel(), path: '/admin/dashboard', icon: LayoutDashboard },
  ];

  if (isSuperAdmin) {
    navLinks.push({ name: 'Master Wards', path: '/admin/wards', icon: Building2 });
    navLinks.push({ name: 'Departments & SLA', path: '/admin/departments', icon: Briefcase });
  }

  if (isSuperAdmin || isManagingOfficer || isWardOfficer) {
    navLinks.push({
      name: isSuperAdmin ? 'Manage Officers' : isManagingOfficer ? 'Ward Supervisors' : 'My Field Officers',
      path: '/admin/officers',
      icon: Users,
    });
  }

  navLinks.push({ name: 'Live Map', path: '/admin/map', icon: MapPin });
  navLinks.push({ name: 'Complaints', path: '/admin/complaints', icon: FileText });
  navLinks.push({ name: 'Resolved Archive', path: '/admin/resolved', icon: CheckCircle2 });
  navLinks.push({ name: 'My Profile', path: '/admin/profile', icon: User });

  const getRoleLabel = () => {
    if (isSuperAdmin) return 'Municipal Head';
    if (isManagingOfficer) return 'Managing Officer';
    if (isWardOfficer) return 'Ward Officer';
    if (isFieldOfficer) return 'Field Officer';
    return 'Staff';
  };

  const getJurisdictionLabel = () => {
    if (isSuperAdmin) return 'Citywide';
    if (isManagingOfficer) return 'Central Intake Desk';
    if (isWardOfficer) {
      return officerProfile?.ward?.name || officerProfile?.wardName || officerProfile?.wardId?.name || 'Assigned Ward';
    }
    if (isFieldOfficer) {
      const wName = officerProfile?.ward?.name || officerProfile?.wardName || officerProfile?.wardId?.name || '';
      const dName = officerProfile?.department?.name || officerProfile?.departmentName || officerProfile?.departmentId?.name || '';
      return [wName, dName].filter(Boolean).join(' / ') || 'Assigned Sector';
    }
    return officerProfile?.assignedArea || 'Municipal Sector';
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col overflow-x-hidden">
      {/* Mobile Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 bg-slate-900/50 z-40 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Flat Crisp Sidebar */}
      <aside
        className={`w-64 bg-white text-slate-800 h-full fixed inset-y-0 left-0 z-50 flex flex-col border-r border-slate-200 transition-transform duration-200 ease-out ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        {/* Brand */}
        <div className="h-16 px-4 border-b border-slate-200 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/logo.png"
              alt="CivicSathi Logo"
              className="w-8 h-8 rounded-md object-contain border border-slate-200 bg-white shrink-0"
            />
            <div className="min-w-0">
              <span className="text-sm font-bold tracking-tight text-slate-900 block leading-tight truncate">
                CivicSathi
              </span>
              <span className="text-[10px] text-slate-500 font-medium uppercase tracking-wider block">
                Municipal Console
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden min-w-[44px] min-h-[44px] flex items-center justify-center rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
            aria-label="Close navigation menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 px-3 py-4 space-y-0.5 overflow-y-auto">
          <div className="px-3 pb-2 text-[10px] font-semibold text-slate-500 uppercase tracking-wider">
            Operations
          </div>

          {navLinks.map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname === item.path;

            return (
              <NavLink
                key={item.path}
                to={item.path}
                onClick={() => setMobileMenuOpen(false)}
                className={`flex items-center gap-3 px-3 min-h-[42px] rounded-md text-sm font-medium transition-colors border-l-2 ${
                  isActive
                    ? 'bg-blue-50/80 text-blue-900 border-blue-900 font-semibold'
                    : 'text-slate-700 hover:text-slate-900 hover:bg-slate-100 border-transparent'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-blue-900' : 'text-slate-400'}`} />
                <span className="truncate">{item.name}</span>
              </NavLink>
            );
          })}
        </nav>

        {/* Officer Footer Summary */}
        <div className="p-3 border-t border-slate-200 bg-slate-50 shrink-0">
          <div className="bg-white rounded-md p-3 border border-slate-200">
            <div className="flex items-center justify-between gap-2 mb-1">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Role
              </span>
              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                {getRoleLabel()}
              </span>
            </div>
            <p className="text-xs font-semibold text-slate-900 truncate">
              {officerProfile?.name || 'Officer'}
            </p>
            <p className="text-[11px] text-slate-500 truncate mt-0.5">
              {getJurisdictionLabel()}
            </p>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="lg:pl-64 flex flex-col flex-1 min-h-screen w-full min-w-0">
        <AdminHeader onMobileMenuToggle={() => setMobileMenuOpen((prev) => !prev)} />
        <main className="flex-1 bg-slate-50 p-3 sm:p-5 lg:p-6 min-w-0 overflow-x-hidden">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default AdminLayout;
