import React, { useState, useEffect } from 'react';
import { EmailAuthProvider, reauthenticateWithCredential, updatePassword } from 'firebase/auth';
import { auth } from '../../config/firebase';
import { useAuth } from '../../context/AuthContext';
import { civicApi } from '../../services/api';
import {
  User,
  Mail,
  Phone,
  Shield,
  MapPin,
  Briefcase,
  Camera,
  CheckCircle2,
  AlertCircle,
  Loader2,
  CalendarCheck,
  CalendarOff,
  KeyRound,
  Lock,
  Eye,
  EyeOff,
} from 'lucide-react';

const Profile = () => {
  const { officerProfile, userRole, refreshProfile } = useAuth();

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [isOnLeave, setIsOnLeave] = useState(false);
  const [avatarFile, setAvatarFile] = useState(null);
  const [avatarPreview, setAvatarPreview] = useState(null);

  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  // Change Own Password State
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPwd, setShowCurrentPwd] = useState(false);
  const [showNewPwd, setShowNewPwd] = useState(false);
  const [showConfirmPwd, setShowConfirmPwd] = useState(false);
  const [pwdLoading, setPwdLoading] = useState(false);
  const [pwdFeedback, setPwdFeedback] = useState({ type: '', message: '' });

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPwdFeedback({ type: '', message: '' });

    if (!currentPassword || !newPassword || !confirmPassword) {
      setPwdFeedback({ type: 'error', message: 'Please fill in all password fields.' });
      return;
    }
    if (newPassword.length < 6) {
      setPwdFeedback({ type: 'error', message: 'New password must be at least 6 characters long.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwdFeedback({ type: 'error', message: 'New password and confirmation do not match.' });
      return;
    }

    const fbUser = auth.currentUser;
    if (!fbUser || !fbUser.email) {
      setPwdFeedback({ type: 'error', message: 'Active Firebase session not found. Please sign in again.' });
      return;
    }

    setPwdLoading(true);
    try {
      const credential = EmailAuthProvider.credential(fbUser.email, currentPassword);
      await reauthenticateWithCredential(fbUser, credential);
      await updatePassword(fbUser, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPwdFeedback({ type: 'success', message: 'Your password has been updated successfully.' });
    } catch (err) {
      let msg = err.message || 'Failed to change password.';
      if (err.code === 'auth/wrong-password' || err.code === 'auth/invalid-credential') {
        msg = 'Current password is incorrect.';
      } else if (err.code === 'auth/weak-password') {
        msg = 'New password is too weak. Use at least 6 characters.';
      } else if (err.code === 'auth/requires-recent-login') {
        msg = 'Please sign out and sign in again before changing your password.';
      }
      setPwdFeedback({ type: 'error', message: msg });
    } finally {
      setPwdLoading(false);
    }
  };

  useEffect(() => {
    if (officerProfile) {
      setName(officerProfile.name || '');
      setPhone(officerProfile.phone || '');
      setIsOnLeave(Boolean(officerProfile.isOnLeave));
      if (officerProfile.photoURL) {
        setAvatarPreview(officerProfile.photoURL);
      }
    }
  }, [officerProfile]);

  const handleAvatarChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      setAvatarFile(file);
      setAvatarPreview(URL.createObjectURL(file));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFeedback({ type: '', message: '' });
    setLoading(true);

    try {
      const formData = new FormData();
      formData.append('name', name.trim());
      formData.append('phone', phone.trim());
      formData.append('isOnLeave', String(isOnLeave));
      if (avatarFile) {
        formData.append('avatar', avatarFile);
      }

      const res = await civicApi.updateProfile(formData);

      if (res && res.success) {
        setFeedback({ type: 'success', message: 'Profile details updated successfully.' });
        await refreshProfile();
      } else {
        throw new Error(res?.message || 'Update failed.');
      }
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Failed to update profile.' });
    } finally {
      setLoading(false);
    }
  };

  const getInitials = (str) => {
    if (!str) return 'OF';
    const parts = str.trim().split(' ');
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    return str.substring(0, 2).toUpperCase();
  };

  const getRoleLabel = (r) => {
    switch (r) {
      case 'super_admin':
        return 'Municipal Head / IT Admin (Tier 1)';
      case 'managing_officer':
        return 'Central Intake & Ward Router (Tier 2)';
      case 'ward_officer':
        return 'Ward Supervisor (Tier 3)';
      case 'field_officer':
        return 'Ground Execution Officer (Tier 4)';
      default:
        return 'Citizen';
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-5 pb-12 font-sans">
      {/* Header Banner */}
      <div className="bg-white rounded-lg border border-slate-200 p-4 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <div className="relative shrink-0">
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-lg overflow-hidden bg-slate-100 border border-slate-200 flex items-center justify-center">
              {avatarPreview ? (
                <img src={avatarPreview} alt={name} className="w-full h-full object-cover" />
              ) : (
                <span className="text-lg sm:text-xl font-bold text-blue-900 tracking-wider">
                  {getInitials(name)}
                </span>
              )}
            </div>
            <label
              htmlFor="avatar-upload"
              className="absolute -bottom-1.5 -right-1.5 p-1.5 rounded-md bg-blue-900 text-white hover:bg-blue-800 transition-colors cursor-pointer"
              title="Change Profile Picture"
            >
              <Camera className="w-3.5 h-3.5" />
              <input
                id="avatar-upload"
                type="file"
                accept="image/*"
                onChange={handleAvatarChange}
                className="hidden"
              />
            </label>
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight break-words">{name || 'Officer'}</h1>
              {isOnLeave && (
                <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200 inline-flex items-center gap-1">
                  <CalendarOff className="w-3 h-3" />
                  On Leave
                </span>
              )}
            </div>
            <p className="text-xs font-semibold text-blue-900 mt-0.5">{getRoleLabel(userRole)}</p>
            <p className="text-xs text-slate-500 font-mono mt-0.5 break-all">{officerProfile?.email}</p>
          </div>
        </div>

        {/* Operational Context Badges */}
        <div className="flex flex-wrap sm:flex-col items-start sm:items-end gap-1.5 text-xs shrink-0">
          {officerProfile?.ward && (
            <span className="px-2.5 py-1 rounded-md bg-slate-50 text-slate-700 border border-slate-200 font-medium inline-flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-slate-500" />
              Ward: {officerProfile.ward.name} ({officerProfile.ward.code})
            </span>
          )}
          {officerProfile?.department && (
            <span className="px-2.5 py-1 rounded-md bg-slate-50 text-slate-700 border border-slate-200 font-medium inline-flex items-center gap-1.5">
              <Briefcase className="w-3.5 h-3.5 text-slate-500" />
              Dept: {officerProfile.department.name} ({officerProfile.department.code})
            </span>
          )}
        </div>
      </div>

      {/* Profile Edit Form */}
      <div className="bg-white rounded-lg border border-slate-200 p-4 sm:p-6">
        <h2 className="text-sm sm:text-base font-semibold text-slate-900 mb-4 pb-3 border-b border-slate-200">
          Personal Details &amp; Availability
        </h2>

        {feedback.message && (
          <div
            className={`mb-5 p-3.5 rounded-md border flex items-center gap-2.5 text-xs sm:text-sm font-medium ${
              feedback.type === 'success'
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : 'bg-red-50 text-red-800 border-red-200'
            }`}
          >
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-red-700 shrink-0" />
            )}
            <span>{feedback.message}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium uppercase tracking-wider text-slate-600 mb-1.5">
                Full Name
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full min-h-[44px] pl-9 pr-3 py-2 bg-white border border-slate-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium uppercase tracking-wider text-slate-600 mb-1.5">
                Official Contact Phone
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="tel"
                  placeholder="+91 98765 43210"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full min-h-[44px] pl-9 pr-3 py-2 bg-white border border-slate-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium uppercase tracking-wider text-slate-600 mb-1.5">
              Email Address (Authentication ID)
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="email"
                disabled
                value={officerProfile?.email || ''}
                className="w-full min-h-[44px] pl-9 pr-3 py-2 bg-slate-100 border border-slate-200 rounded-md text-sm font-mono text-slate-500 cursor-not-allowed"
              />
            </div>
            <p className="text-[11px] text-slate-500 mt-1">Managed via Firebase Authentication.</p>
          </div>

          {userRole !== 'citizen' && (
            <div className="p-3.5 rounded-md bg-slate-50 border border-slate-200 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <span className="text-sm font-semibold text-slate-900 block">
                  Operational Leave Status
                </span>
                <p className="text-xs text-slate-500 mt-0.5">
                  When enabled, supervisors are alerted to reassign active ward grievances to covering officers.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setIsOnLeave(!isOnLeave)}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                  isOnLeave ? 'bg-amber-600' : 'bg-slate-300'
                }`}
                role="switch"
                aria-checked={isOnLeave}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white transition duration-200 ease-in-out ${
                    isOnLeave ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          )}

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={loading}
              className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-md font-semibold text-sm text-white bg-blue-900 hover:bg-blue-800 active:bg-blue-950 disabled:opacity-60 transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Saving Changes...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Update Profile</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>

      {/* Change Own Password Card */}
      <div className="bg-white rounded-lg border border-slate-200 p-4 sm:p-6">
        <div className="flex items-center gap-2.5 mb-4 pb-3 border-b border-slate-200">
          <div className="w-8 h-8 rounded-md bg-slate-100 border border-slate-200 text-blue-900 flex items-center justify-center shrink-0">
            <KeyRound className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm sm:text-base font-semibold text-slate-900">Change Password</h2>
            <p className="text-xs text-slate-500">Update your own Firebase Auth login password</p>
          </div>
        </div>

        {pwdFeedback.message && (
          <div
            className={`mb-4 p-3.5 rounded-md border flex items-center gap-2.5 text-xs sm:text-sm font-medium ${
              pwdFeedback.type === 'success'
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : 'bg-red-50 text-red-800 border-red-200'
            }`}
          >
            {pwdFeedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-red-700 shrink-0" />
            )}
            <span>{pwdFeedback.message}</span>
          </div>
        )}

        <form onSubmit={handleChangePassword} autoComplete="off" className="space-y-4">
          <div>
            <label className="block text-xs font-medium uppercase tracking-wider text-slate-600 mb-1.5">
              Current Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type={showCurrentPwd ? 'text' : 'password'}
                required
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Enter your current password"
                className="w-full min-h-[44px] pl-9 pr-10 py-2 bg-white border border-slate-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900"
              />
              <button
                type="button"
                onClick={() => setShowCurrentPwd((v) => !v)}
                aria-label={showCurrentPwd ? 'Hide password' : 'Show password'}
                className="absolute inset-y-0 right-0 px-3 flex items-center text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                {showCurrentPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium uppercase tracking-wider text-slate-600 mb-1.5">
                New Password (min 6)
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type={showNewPwd ? 'text' : 'password'}
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="New password"
                  className="w-full min-h-[44px] pl-9 pr-10 py-2 bg-white border border-slate-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPwd((v) => !v)}
                  aria-label={showNewPwd ? 'Hide password' : 'Show password'}
                  className="absolute inset-y-0 right-0 px-3 flex items-center text-slate-500 hover:text-slate-900 cursor-pointer"
                >
                  {showNewPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium uppercase tracking-wider text-slate-600 mb-1.5">
                Confirm New Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type={showConfirmPwd ? 'text' : 'password'}
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Confirm new password"
                  className="w-full min-h-[44px] pl-9 pr-10 py-2 bg-white border border-slate-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPwd((v) => !v)}
                  aria-label={showConfirmPwd ? 'Hide password' : 'Show password'}
                  className="absolute inset-y-0 right-0 px-3 flex items-center text-slate-500 hover:text-slate-900 cursor-pointer"
                >
                  {showConfirmPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={pwdLoading}
              className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-md font-semibold text-sm text-white bg-blue-900 hover:bg-blue-800 active:bg-blue-950 disabled:opacity-60 transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              {pwdLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Updating Password...</span>
                </>
              ) : (
                <>
                  <KeyRound className="w-4 h-4" />
                  <span>Update Password</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default Profile;
