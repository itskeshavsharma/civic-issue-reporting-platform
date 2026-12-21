import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { civicApi } from '../../services/api';
import { Menu, LogOut, MapPin, ChevronDown } from 'lucide-react';

const AdminHeader = ({ onMobileMenuToggle }) => {
  const {
    officerProfile,
    isSuperAdmin,
    isManagingOfficer,
    isWardOfficer,
    isFieldOfficer,
    selectedWard,
    setSelectedWard,
    logout,
  } = useAuth();
  const [dynamicAreas, setDynamicAreas] = useState([]);
  const [loadingAreas, setLoadingAreas] = useState(false);

  const officerName = officerProfile?.name || 'Officer';
  const assignedJurisdiction =
    officerProfile?.assignedArea ||
    officerProfile?.ward?.name ||
    officerProfile?.wardName ||
    officerProfile?.wardId?.name ||
    'Assigned Jurisdiction';

  useEffect(() => {
    let isMounted = true;
    if (isSuperAdmin) {
      setLoadingAreas(true);
      civicApi
        .getDistinctAreas()
        .then((res) => {
          if (isMounted && res.areas) {
            setDynamicAreas(res.areas);
          }
        })
        .catch((err) => {
          console.warn('[AdminHeader] Could not load dynamic areas:', err);
        })
        .finally(() => {
          if (isMounted) setLoadingAreas(false);
        });
    }
    return () => {
      isMounted = false;
    };
  }, [isSuperAdmin]);

  const getRoleLabel = () => {
    if (isSuperAdmin) return 'Super Admin';
    if (isManagingOfficer) return 'Managing Officer';
    if (isWardOfficer) return 'Ward Officer';
    return 'Field Officer';
  };

  const getHeaderJurisdiction = () => {
    if (isManagingOfficer) return 'Central Intake';
    if (isWardOfficer) return officerProfile?.ward?.name || officerProfile?.wardName || officerProfile?.wardId?.name || assignedJurisdiction;
    if (isFieldOfficer) {
      const w = officerProfile?.ward?.name || officerProfile?.wardName || officerProfile?.wardId?.name || '';
      const d = officerProfile?.department?.name || officerProfile?.departmentName || officerProfile?.departmentId?.name || '';
      return [w, d].filter(Boolean).join(' / ') || assignedJurisdiction;
    }
    return assignedJurisdiction;
  };

  return (
    <header className="h-16 bg-white border-b border-slate-200 sticky top-0 z-30 px-3 sm:px-5 flex items-center justify-between gap-2 min-w-0">
      {/* Left: Mobile Menu & Brand */}
      <div className="flex items-center gap-2 min-w-0 shrink-0">
        <button
          type="button"
          onClick={onMobileMenuToggle}
          className="lg:hidden min-w-[40px] min-h-[40px] flex items-center justify-center rounded-md text-slate-600 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
          aria-label="Open navigation menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="lg:hidden flex items-center gap-2">
          <img
            src="/logo.png"
            alt="CivicSathi Logo"
            className="w-7 h-7 rounded-md object-contain border border-slate-200"
          />
          <span className="text-sm font-bold tracking-tight text-slate-900 hidden xs:inline sm:inline">
            CivicSathi
          </span>
        </div>
      </div>

      {/* Center: Jurisdiction Selector / Badge */}
      <div className="flex items-center min-w-0 flex-1 justify-center lg:justify-start lg:pl-1">
        {isSuperAdmin ? (
          <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-md px-2.5 py-1.5 max-w-full">
            <MapPin className="w-3.5 h-3.5 text-blue-900 shrink-0" />
            <label htmlFor="ward-select" className="text-xs text-slate-500 font-medium hidden md:inline">
              Area:
            </label>
            <div className="relative min-w-0">
              <select
                id="ward-select"
                value={selectedWard}
                onChange={(e) => setSelectedWard(e.target.value)}
                className="appearance-none bg-transparent text-xs font-semibold text-slate-900 pr-5 pl-0.5 py-0.5 focus:outline-none cursor-pointer max-w-[140px] sm:max-w-[220px] truncate"
              >
                <option value="All City">All Areas (Citywide)</option>
                {dynamicAreas.map((area) => (
                  <option key={area} value={area}>
                    {area}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-0 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
            {loadingAreas && <span className="text-[10px] text-slate-400 hidden sm:inline">Loading</span>}
          </div>
        ) : (
          <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-md px-2.5 py-1.5 max-w-[165px] sm:max-w-none truncate">
            <MapPin className="w-3.5 h-3.5 text-blue-900 shrink-0" />
            <span className="text-xs text-slate-500 font-medium hidden md:inline">Jurisdiction:</span>
            <span className="text-xs font-semibold text-slate-900 truncate">{getHeaderJurisdiction()}</span>
          </div>
        )}
      </div>

      {/* Right: Officer Profile & Logout */}
      <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
        <Link
          to="/admin/profile"
          title="My Profile"
          className="flex items-center gap-2 border border-slate-200 hover:bg-slate-50 rounded-md px-2 py-1.5 transition-colors min-h-[40px]"
        >
          {officerProfile?.photoURL ? (
            <img
              src={officerProfile.photoURL}
              alt={officerName}
              className="w-7 h-7 rounded-md object-cover border border-slate-200 shrink-0"
            />
          ) : (
            <div className="w-7 h-7 rounded-md bg-blue-900 flex items-center justify-center text-xs font-semibold text-white shrink-0">
              {officerName.charAt(0).toUpperCase()}
            </div>
          )}

          <div className="hidden md:flex flex-col text-left leading-tight">
            <span className="text-xs font-semibold text-slate-900 truncate max-w-[130px]">
              {officerName}
            </span>
            <span className="text-[10px] text-slate-500">{getRoleLabel()}</span>
          </div>
        </Link>

        <button
          type="button"
          onClick={logout}
          title="Sign out"
          aria-label="Sign out"
          className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-md border border-slate-200 text-slate-600 hover:text-red-700 hover:bg-red-50 hover:border-red-200 transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
};

export default AdminHeader;
