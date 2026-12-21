import React from 'react';
import { X, PenSquare, FolderOpen, MapPin, User, LogOut, CheckCircle2 } from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const Sidebar = ({ isOpen, onClose }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { logout } = useAuth();

  const handleNavigation = (path) => {
    navigate(path);
    onClose();
  };

  const handleLogout = async () => {
    try {
      await logout();
      onClose();
    } catch (error) {
      console.error('Failed to log out', error);
    }
  };

  const navItems = [
    { name: 'Report an Issue', path: '/', icon: PenSquare },
    { name: 'My Complaints', path: '/my-complaints', icon: FolderOpen },
    { name: 'Area Complaints', path: '/area-complaints', icon: MapPin },
    { name: 'Resolved Archive', path: '/resolved-issues', icon: CheckCircle2 },
    { name: 'Profile', path: '/profile', icon: User },
  ];

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 bg-slate-900/50 z-40"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 w-72 max-w-[85vw] bg-white border-r border-slate-200 z-50 flex flex-col transform transition-transform duration-200 ease-out ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between h-16 px-4 border-b border-slate-200 shrink-0">
          <div className="flex items-center gap-2.5">
            <img
              src="/logo.png"
              alt="CivicSathi Logo"
              className="w-8 h-8 rounded-md object-contain border border-slate-200"
            />
            <span className="font-bold text-base text-slate-900 tracking-tight">CivicSathi</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md cursor-pointer"
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const isActive = location.pathname === item.path;
            const Icon = item.icon;
            return (
              <button
                type="button"
                key={item.name}
                onClick={() => handleNavigation(item.path)}
                className={`w-full flex items-center px-3 min-h-[44px] rounded-md text-sm font-medium transition-colors border-l-2 cursor-pointer ${
                  isActive
                    ? 'bg-blue-50/80 text-blue-900 border-blue-900 font-semibold'
                    : 'text-slate-700 hover:bg-slate-100 border-transparent'
                }`}
              >
                <Icon className={`mr-3 h-4 w-4 shrink-0 ${isActive ? 'text-blue-900' : 'text-slate-400'}`} />
                {item.name}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-200 shrink-0">
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center px-3 min-h-[44px] rounded-md text-sm font-medium text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
          >
            <LogOut className="mr-3 h-4 w-4 text-red-600 shrink-0" />
            Sign Out
          </button>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
