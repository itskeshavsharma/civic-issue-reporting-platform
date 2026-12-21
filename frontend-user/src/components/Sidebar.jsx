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
      console.error("Failed to log out", error);
    }
  };

  const navItems = [
    { name: 'Report Issue', path: '/', icon: PenSquare },
    { name: 'Your Complaints', path: '/my-complaints', icon: FolderOpen },
    { name: 'Complaints by Area', path: '/area-complaints', icon: MapPin },
    { name: 'Resolved Archive', path: '/resolved-issues', icon: CheckCircle2 },
    { name: 'Profile', path: '/profile', icon: User },
  ];

  return (
    <>
      {/* Overlay */}
      {isOpen && (
        <div 
          className="fixed inset-0 bg-gray-900/50 z-40 transition-opacity"
          onClick={onClose}
        />
      )}

      {/* Drawer */}
      <div className={`fixed inset-y-0 left-0 w-64 bg-white border-r border-[#e3e8ee] shadow-xl z-50 transform transition-transform duration-300 ease-in-out ${isOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex items-center justify-between h-16 px-4 border-b border-[#e3e8ee]">
          <div className="flex items-center gap-2.5">
            <img src="/logo.png" alt="CivicSathi Logo" className="w-8 h-8 rounded-lg object-contain border border-[#e3e8ee] p-0.5" />
            <span className="font-bold text-lg text-[#0d253d] tracking-tight">Civic<span className="text-[#533afd]">Sathi</span></span>
          </div>
          <button onClick={onClose} className="p-2 text-[#64748d] hover:text-[#0d253d] hover:bg-[#f6f9fc] rounded-lg cursor-pointer">
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const isActive = location.pathname === item.path;
            const Icon = item.icon;
            return (
              <button
                key={item.name}
                onClick={() => handleNavigation(item.path)}
                className={`w-full flex items-center px-3 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[#533afd]/8 text-[#533afd] font-semibold'
                    : 'text-[#273951] hover:bg-[#f6f9fc]'
                }`}
              >
                <Icon className={`mr-3 h-4 w-4 ${isActive ? 'text-[#533afd]' : 'text-[#64748d]'}`} />
                {item.name}
              </button>
            );
          })}
        </nav>

        <div className="absolute bottom-0 w-full p-4 border-t border-[#e3e8ee]">
          <button
            onClick={handleLogout}
            className="w-full flex items-center px-3 py-2.5 rounded-xl text-sm font-medium text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
          >
            <LogOut className="mr-3 h-4 w-4 text-rose-500" />
            Logout
          </button>
        </div>
      </div>
    </>
  );
};

export default Sidebar;
