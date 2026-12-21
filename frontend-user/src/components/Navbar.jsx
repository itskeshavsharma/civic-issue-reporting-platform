import React, { useState, useEffect, useRef } from 'react';
import {
  Menu,
  Bell,
  CheckCircle2,
  Clock,
  Wrench,
  Trash2,
  CheckCheck,
  X,
  ExternalLink,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import UserAvatar from './UserAvatar';
import {
  fetchUserNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  clearAllNotifications,
  onMessageListener,
} from '../services/notificationService';

const Navbar = ({ onMenuClick }) => {
  const navigate = useNavigate();
  const { currentUser } = useAuth();

  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const drawerRef = useRef(null);

  const loadNotifications = async () => {
    if (!currentUser) return;
    try {
      const res = await fetchUserNotifications();
      if (res && res.success) {
        setNotifications(res.data || []);
        setUnreadCount(res.unreadCount || 0);
      }
    } catch (err) {
      console.warn('[Navbar] Failed to load notifications:', err.message);
    }
  };

  useEffect(() => {
    loadNotifications();

    const unsubscribeFCM = onMessageListener(() => {
      loadNotifications();
    });

    const handleCustomNotif = () => loadNotifications();
    window.addEventListener('civic:notification_received', handleCustomNotif);

    const interval = setInterval(loadNotifications, 45000);

    return () => {
      unsubscribeFCM();
      window.removeEventListener('civic:notification_received', handleCustomNotif);
      clearInterval(interval);
    };
  }, [currentUser]); // eslint-disable-line react-hooks/exhaustive-deps

  // Close desktop popover on outside click
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (window.innerWidth >= 640 && drawerRef.current && !drawerRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  // Prevent background scroll when full-screen mobile notification sheet is open
  useEffect(() => {
    if (isOpen && window.innerWidth < 640) {
      const prev = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = prev;
      };
    }
  }, [isOpen]);

  const handleNotificationClick = async (notif) => {
    try {
      if (!notif.read) {
        await markNotificationAsRead(notif._id);
        setNotifications((prev) =>
          prev.map((item) => (item._id === notif._id ? { ...item, read: true } : item))
        );
        setUnreadCount((prev) => Math.max(0, prev - 1));
      }
    } catch (err) {
      console.warn('[Navbar] Error marking notification read:', err);
    } finally {
      setIsOpen(false);
      navigate('/my-complaints', {
        state: { highlightId: notif.complaintId || notif.complaint_id },
      });
    }
  };

  const handleMarkAllRead = async () => {
    try {
      setLoading(true);
      await markAllNotificationsAsRead();
      setNotifications((prev) => prev.map((item) => ({ ...item, read: true })));
      setUnreadCount(0);
    } catch (err) {
      console.error('[Navbar] Error marking all notifications read:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleClearAll = async () => {
    try {
      setLoading(true);
      await clearAllNotifications();
      setNotifications([]);
      setUnreadCount(0);
    } catch (err) {
      console.error('[Navbar] Error clearing all notifications:', err);
    } finally {
      setLoading(false);
    }
  };

  const formatTimeAgo = (dateString) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    const now = new Date();
    const diffInSeconds = Math.floor((now - date) / 1000);
    if (diffInSeconds < 60) return 'Just now';
    if (diffInSeconds < 3600) return `${Math.floor(diffInSeconds / 60)}m ago`;
    if (diffInSeconds < 86400) return `${Math.floor(diffInSeconds / 3600)}h ago`;
    return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  };

  const getNotifIcon = (title = '') => {
    const t = title.toLowerCase();
    if (t.includes('resolved') || t.includes('fixed')) {
      return <CheckCircle2 className="w-4 h-4 text-emerald-700" />;
    }
    if (t.includes('working') || t.includes('progress') || t.includes('assigned')) {
      return <Wrench className="w-4 h-4 text-blue-900" />;
    }
    return <Clock className="w-4 h-4 text-amber-700" />;
  };

  return (
    <nav className="bg-white border-b border-slate-200 fixed w-full top-0 z-30 flex items-center justify-between px-3 sm:px-5 h-16">
      {/* Left: Menu & Brand */}
      <div className="flex items-center gap-2 min-w-0">
        <button
          type="button"
          onClick={onMenuClick}
          className="min-w-[44px] min-h-[44px] -ml-1 flex items-center justify-center text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md cursor-pointer"
          aria-label="Toggle navigation menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        <button
          type="button"
          className="flex items-center gap-2.5 cursor-pointer min-w-0 text-left"
          onClick={() => navigate('/')}
        >
          <img
            src="/logo.png"
            alt="CivicSathi Logo"
            className="w-8 h-8 rounded-md object-contain border border-slate-200 bg-white shrink-0"
          />
          <div className="min-w-0">
            <span className="font-bold text-base text-slate-900 tracking-tight leading-none block truncate">
              CivicSathi
            </span>
            <span className="text-[10px] font-medium text-slate-500 uppercase tracking-wider block leading-none mt-0.5">
              Citizen Portal
            </span>
          </div>
        </button>

        <div className="hidden md:flex items-center ml-4 gap-1">
          <button
            type="button"
            onClick={() => navigate('/my-complaints')}
            className="px-3 py-1.5 text-xs font-medium rounded-md text-slate-700 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            My Complaints
          </button>
          <button
            type="button"
            onClick={() => navigate('/resolved-issues')}
            className="px-3 py-1.5 text-xs font-medium rounded-md text-slate-700 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            Resolved Archive
          </button>
        </div>
      </div>

      {/* Right: Notification Bell & Avatar */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0" ref={drawerRef}>
        <div className="relative">
          <button
            type="button"
            onClick={() => setIsOpen((v) => !v)}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-md text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors relative cursor-pointer"
            title="Notifications"
            aria-label="Open notifications"
          >
            <Bell className="h-5 w-5" />
            {unreadCount > 0 && (
              <span className="absolute top-1.5 right-1.5 flex h-4 min-w-4 px-1 items-center justify-center rounded-full bg-red-600 text-[10px] font-bold text-white tabular-nums">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {/* Responsive Notifications: Full-screen sheet on <640px, anchored panel on >=640px */}
          {isOpen && (
            <div className="fixed inset-0 w-full h-full sm:absolute sm:inset-auto sm:right-0 sm:top-full sm:mt-2 sm:w-96 sm:h-auto sm:max-h-[520px] bg-white sm:rounded-lg sm:border sm:border-slate-200 sm:shadow-lg z-50 flex flex-col">
              {/* Sticky Header */}
              <div className="sticky top-0 px-4 py-3 bg-white border-b border-slate-200 flex items-center justify-between gap-2 shrink-0 z-10">
                <div className="flex items-center gap-2 min-w-0">
                  <h3 className="text-sm font-semibold text-slate-900">Notifications</h3>
                  {unreadCount > 0 && (
                    <span className="text-[11px] font-semibold bg-blue-50 text-blue-900 border border-blue-200 px-2 py-0.5 rounded tabular-nums">
                      {unreadCount} unread
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {notifications.length > 0 && (
                    <>
                      <button
                        type="button"
                        onClick={handleMarkAllRead}
                        disabled={loading || unreadCount === 0}
                        className="min-h-[36px] px-2.5 inline-flex items-center gap-1 text-xs font-medium text-blue-900 hover:bg-blue-50 rounded-md disabled:opacity-40 cursor-pointer"
                        title="Mark all read"
                      >
                        <CheckCheck className="w-4 h-4" />
                        <span className="sm:hidden">Mark read</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleClearAll}
                        disabled={loading}
                        className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-md disabled:opacity-40 cursor-pointer"
                        title="Clear all notifications"
                        aria-label="Clear all notifications"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => setIsOpen(false)}
                    className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md cursor-pointer"
                    aria-label="Close notifications"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* Scrollable Notification List */}
              <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
                {notifications.length === 0 ? (
                  <div className="py-12 px-6 text-center">
                    <Bell className="w-6 h-6 text-slate-300 mx-auto mb-2.5" />
                    <p className="text-sm font-medium text-slate-800">No notifications yet</p>
                    <p className="text-xs text-slate-500 mt-1">
                      Updates on your submitted complaints will appear here.
                    </p>
                  </div>
                ) : (
                  notifications.map((notif) => (
                    <button
                      type="button"
                      key={notif._id}
                      onClick={() => handleNotificationClick(notif)}
                      className={`w-full text-left p-4 min-h-[44px] cursor-pointer transition-colors flex items-start gap-3 hover:bg-slate-50 ${
                        !notif.read ? 'bg-blue-50/40' : 'bg-white'
                      }`}
                    >
                      <div className="shrink-0 mt-0.5 p-1.5 rounded-md bg-slate-100 border border-slate-200">
                        {getNotifIcon(notif.title)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2 mb-1">
                          <p
                            className={`text-xs leading-snug break-words ${
                              !notif.read ? 'text-slate-900 font-semibold' : 'text-slate-700 font-medium'
                            }`}
                          >
                            {notif.title}
                          </p>
                          <span className="text-[11px] text-slate-500 shrink-0 tabular-nums">
                            {formatTimeAgo(notif.createdAt)}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 leading-relaxed break-words">
                          {notif.message}
                        </p>
                      </div>
                      {!notif.read && (
                        <span className="w-2 h-2 rounded-full bg-blue-900 mt-2 shrink-0" />
                      )}
                    </button>
                  ))
                )}
              </div>

              {/* Footer */}
              <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 text-center shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setIsOpen(false);
                    navigate('/my-complaints');
                  }}
                  className="min-h-[36px] text-xs font-semibold text-blue-900 hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  View My Complaints
                  <ExternalLink className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => navigate('/profile')}
          className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-md hover:bg-slate-100 transition-colors cursor-pointer"
          title="My Profile"
          aria-label="Go to profile"
        >
          <UserAvatar user={currentUser} size="w-8 h-8 text-xs" />
        </button>
      </div>
    </nav>
  );
};

export default Navbar;
