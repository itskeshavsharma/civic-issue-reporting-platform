import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { civicApi } from '../../services/api';
import {
  Users,
  UserPlus,
  Trash2,
  Mail,
  Lock,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  RefreshCw,
  Search,
  Building2,
  Briefcase,
  Phone,
  Clock,
  History,
  Edit,
  X,
  AlertCircle,
  Eye,
  EyeOff,
  KeyRound,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';

const ROLE_OPTIONS = {
  super_admin: [
    { value: 'managing_officer', label: 'Managing Officer (Central Intake)' },
    { value: 'ward_officer', label: 'Ward Officer (Ward Supervisor)' },
    { value: 'field_officer', label: 'Field Officer (Ground Crew)' },
  ],
  managing_officer: [
    { value: 'ward_officer', label: 'Ward Officer (Ward Supervisor)' },
    { value: 'field_officer', label: 'Field Officer (Ground Crew)' },
  ],
  ward_officer: [
    { value: 'field_officer', label: 'Field Officer (Ground Crew)' },
  ],
};

const ManageOfficers = () => {
  const { userRole, isSuperAdmin, isManagingOfficer, isWardOfficer, officerProfile } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  // Reliably resolve the Ward Officer's own ward from any profile shape
  const callerWardId =
    officerProfile?.ward?._id ||
    officerProfile?.wardId?._id ||
    officerProfile?.wardId ||
    '';
  const callerWardName =
    officerProfile?.ward?.name ||
    officerProfile?.wardName ||
    officerProfile?.wardId?.name ||
    '';
  const callerWardCode =
    officerProfile?.ward?.code ||
    officerProfile?.wardCode ||
    officerProfile?.wardId?.code ||
    '';

  const [officers, setOfficers] = useState([]);
  const [wards, setWards] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  // Creation Modal state
  const allowedCreateRoles = ROLE_OPTIONS[userRole] || [];
  const defaultRole = allowedCreateRoles[0]?.value || 'field_officer';

  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showCreatePwd, setShowCreatePwd] = useState(false);
  const [phone, setPhone] = useState('');
  const [selectedRole, setSelectedRole] = useState(defaultRole);
  const [selectedWard, setSelectedWard] = useState(callerWardId);
  const [selectedDepartment, setSelectedDepartment] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [createError, setCreateError] = useState('');

  // Edit Modal state
  const [editingOfficer, setEditingOfficer] = useState(null);
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editWard, setEditWard] = useState('');
  const [editDept, setEditDept] = useState('');
  const [editIsOnLeave, setEditIsOnLeave] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editError, setEditError] = useState('');

  // Reset Password Modal state
  const [passwordOfficer, setPasswordOfficer] = useState(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPwd, setShowNewPwd] = useState(false);
  const [showConfirmPwd, setShowConfirmPwd] = useState(false);
  const [isResettingPwd, setIsResettingPwd] = useState(false);
  const [pwdError, setPwdError] = useState('');

  // Revoke & Restore Modals state
  const [officerToRevoke, setOfficerToRevoke] = useState(null);
  const [isRevoking, setIsRevoking] = useState(false);
  const [restoringId, setRestoringId] = useState(null);

  // History & Audit Trail Drawer state
  const [historyOfficer, setHistoryOfficer] = useState(null);
  const [historyData, setHistoryData] = useState(null);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [historyTab, setHistoryTab] = useState('tickets');

  // Auto-clear success banner
  useEffect(() => {
    if (feedback.type === 'success' && feedback.message) {
      const t = setTimeout(() => setFeedback({ type: '', message: '' }), 5500);
      return () => clearTimeout(t);
    }
  }, [feedback]);

  const fetchOfficers = async () => {
    setLoading(true);
    try {
      const res = await civicApi.getStaff();
      setOfficers(res.officers || []);
    } catch (err) {
      console.error('Failed to fetch staff:', err);
      setFeedback({
        type: 'error',
        message: err.response?.data?.message || 'Could not load officers roster.',
      });
    } finally {
      setLoading(false);
    }
  };

  const fetchMasters = async () => {
    try {
      const [wardsRes, deptsRes] = await Promise.all([
        civicApi.getWards(),
        civicApi.getDepartments(),
      ]);
      setWards(wardsRes.wards || []);
      setDepartments(deptsRes.departments || []);
    } catch (err) {
      console.warn('Could not load master data:', err);
    }
  };

  useEffect(() => {
    fetchOfficers();
    fetchMasters();
  }, []);

  // Sync default role & ward whenever role/profile updates
  useEffect(() => {
    setSelectedRole(isWardOfficer ? 'field_officer' : defaultRole);
    if (isWardOfficer && callerWardId) {
      setSelectedWard(callerWardId);
    }
  }, [isWardOfficer, callerWardId, defaultRole]);

  // Open Create Modal when navigated via ?action=create (e.g. from Ward Officer Dashboard)
  useEffect(() => {
    if (searchParams.get('action') === 'create' && allowedCreateRoles.length > 0) {
      openCreateModal();
      const next = new URLSearchParams(searchParams);
      next.delete('action');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams]); // eslint-disable-line react-hooks/exhaustive-deps

  const openCreateModal = () => {
    setFullName('');
    setEmail('');
    setPassword('');
    setShowCreatePwd(false);
    setPhone('');
    setSelectedRole(isWardOfficer ? 'field_officer' : defaultRole);
    setSelectedWard(isWardOfficer ? callerWardId : '');
    setSelectedDepartment('');
    setCreateError('');
    setCreateModalOpen(true);
  };

  const handleCreateOfficer = async (e) => {
    e.preventDefault();
    setCreateError('');
    setFeedback({ type: '', message: '' });

    const effectiveRole = isWardOfficer ? 'field_officer' : selectedRole;
    const effWard = isWardOfficer ? callerWardId : selectedWard;

    if (!fullName.trim() || !email.trim() || !password) {
      setCreateError('Full Name, Official Email, and Password are required.');
      return;
    }

    if (password.length < 6) {
      setCreateError('Password must be at least 6 characters long.');
      return;
    }

    if (effectiveRole === 'ward_officer' && !effWard) {
      setCreateError('Ward selection is mandatory for Ward Officer accounts.');
      return;
    }

    if (effectiveRole === 'field_officer') {
      if (!effWard) {
        setCreateError('Ward assignment is required for Field Officer accounts.');
        return;
      }
      if (!selectedDepartment) {
        setCreateError('Please select a Department for the Field Officer.');
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const res = await civicApi.createStaff({
        name: fullName.trim(),
        email: email.trim().toLowerCase(),
        password,
        phone: phone.trim(),
        role: effectiveRole,
        wardId: effectiveRole === 'managing_officer' ? null : effWard || null,
        departmentId: effectiveRole === 'field_officer' ? selectedDepartment : null,
      });

      setFeedback({
        type: 'success',
        message: res.message || `Officer "${fullName.trim()}" created successfully.`,
      });
      setCreateModalOpen(false);
      await fetchOfficers();
    } catch (err) {
      setCreateError(
        err.response?.data?.message || err.message || 'Failed to create officer account.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  // Edit Modal
  const openEditModal = (officer) => {
    setEditingOfficer(officer);
    setEditName(officer.name || '');
    setEditEmail(officer.email || '');
    setEditPhone(officer.phone || '');
    setEditWard(officer.wardId?._id || officer.wardId || callerWardId || '');
    setEditDept(officer.departmentId?._id || officer.departmentId || '');
    setEditIsOnLeave(Boolean(officer.isOnLeave));
    setEditError('');
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editingOfficer) return;
    setEditError('');

    if (!editName.trim() || !editEmail.trim()) {
      setEditError('Name and email address are required.');
      return;
    }

    setIsEditing(true);
    try {
      await civicApi.updateStaff(editingOfficer._id, {
        name: editName.trim(),
        email: editEmail.trim().toLowerCase(),
        phone: editPhone.trim(),
        wardId: isWardOfficer ? callerWardId : editWard || null,
        departmentId: editingOfficer.role === 'field_officer' ? editDept || null : null,
        isOnLeave: editIsOnLeave,
      });
      setFeedback({
        type: 'success',
        message: `Officer details for "${editName.trim()}" updated and synced to Firebase Auth.`,
      });
      setEditingOfficer(null);
      await fetchOfficers();
    } catch (err) {
      setEditError(
        err.response?.data?.message || err.message || 'Failed to update officer details.'
      );
    } finally {
      setIsEditing(false);
    }
  };

  // Reset Password Modal
  const openPasswordModal = (officer) => {
    setPasswordOfficer(officer);
    setNewPassword('');
    setConfirmPassword('');
    setShowNewPwd(false);
    setShowConfirmPwd(false);
    setPwdError('');
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    if (!passwordOfficer) return;
    setPwdError('');

    if (newPassword.length < 6) {
      setPwdError('New password must be at least 6 characters long.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setPwdError('New password and confirmation do not match.');
      return;
    }

    setIsResettingPwd(true);
    try {
      const res = await civicApi.resetStaffPassword(passwordOfficer._id, newPassword);
      setFeedback({
        type: 'success',
        message: res.message || `Password updated successfully for ${passwordOfficer.name}.`,
      });
      setPasswordOfficer(null);
    } catch (err) {
      setPwdError(
        err.response?.data?.message || err.message || 'Failed to reset password.'
      );
    } finally {
      setIsResettingPwd(false);
    }
  };

  // Revoke Officer (Soft-delete)
  const handleConfirmRevoke = async () => {
    if (!officerToRevoke) return;
    setIsRevoking(true);
    try {
      await civicApi.revokeStaff(officerToRevoke._id);
      setFeedback({
        type: 'success',
        message: `Disabled access for ${officerToRevoke.name}. Historical records and audit logs remain preserved.`,
      });
      setOfficerToRevoke(null);
      await fetchOfficers();
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err.response?.data?.message || err.message || 'Failed to revoke officer access.',
      });
      setOfficerToRevoke(null);
    } finally {
      setIsRevoking(false);
    }
  };

  // Restore / Re-enable Officer
  const handleRestoreOfficer = async (officer) => {
    setRestoringId(officer._id);
    try {
      await civicApi.restoreStaff(officer._id);
      setFeedback({
        type: 'success',
        message: `Restored access for ${officer.name}. They can sign in again.`,
      });
      await fetchOfficers();
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err.response?.data?.message || err.message || 'Failed to restore officer.',
      });
    } finally {
      setRestoringId(null);
    }
  };

  // History Drawer
  const openHistoryDrawer = async (officer) => {
    setHistoryOfficer(officer);
    setHistoryData(null);
    setLoadingHistory(true);
    setHistoryTab('tickets');
    try {
      const res = await civicApi.getStaffHistory(officer._id);
      setHistoryData(res);
    } catch (err) {
      console.error('Failed to load officer history:', err);
    } finally {
      setLoadingHistory(false);
    }
  };

  // Filter officers
  const filteredOfficers = officers.filter((o) => {
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      (o.name || '').toLowerCase().includes(q) ||
      (o.email || '').toLowerCase().includes(q) ||
      (o.wardId?.name || '').toLowerCase().includes(q) ||
      (o.departmentId?.name || '').toLowerCase().includes(q);

    const matchesRole = roleFilter === 'ALL' || o.role === roleFilter;
    const matchesStatus =
      statusFilter === 'ALL' ||
      (statusFilter === 'ACTIVE' && o.isActive && !o.isOnLeave) ||
      (statusFilter === 'ON_LEAVE' && o.isActive && o.isOnLeave) ||
      (statusFilter === 'REVOKED' && !o.isActive);

    return matchesSearch && matchesRole && matchesStatus;
  });

  const getRoleStyle = (role) => {
    switch (role) {
      case 'super_admin':
        return { label: 'Super Admin', bg: 'bg-slate-100 text-slate-800 border-slate-300' };
      case 'managing_officer':
        return { label: 'Managing Officer', bg: 'bg-blue-50 text-blue-800 border-blue-200' };
      case 'ward_officer':
        return { label: 'Ward Officer', bg: 'bg-blue-50 text-blue-900 border-blue-200' };
      case 'field_officer':
        return { label: 'Field Officer', bg: 'bg-emerald-50 text-emerald-800 border-emerald-200' };
      default:
        return { label: role, bg: 'bg-slate-100 text-slate-800 border-slate-200' };
    }
  };

  const activeCount = officers.filter((o) => o.isActive).length;
  const onLeaveCount = officers.filter((o) => o.isActive && o.isOnLeave).length;
  const revokedCount = officers.filter((o) => !o.isActive).length;

  const lockedWardLabel =
    callerWardName
      ? `${callerWardName}${callerWardCode ? ` (${callerWardCode})` : ''}`
      : wards.find((w) => String(w._id) === String(callerWardId))?.name || 'Assigned Ward';

  return (
    <div className="space-y-6 font-sans">
      {/* Header Banner */}
      <div className="bg-white rounded-lg p-5 sm:p-6 border border-slate-200 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1.5">
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-wider uppercase bg-blue-50 text-blue-900 border border-blue-200">
              {isWardOfficer ? 'Ward Field Crew' : '5-Tier Municipal Personnel'}
            </span>
            {isWardOfficer && callerWardName && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-50 text-slate-900 border border-slate-200">
                <Building2 className="w-3 h-3 text-blue-900" />
                {lockedWardLabel}
              </span>
            )}
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2.5">
            <Users className="w-6 h-6 text-blue-900" />
            {isWardOfficer ? 'My Field Officers' : 'Manage Officers & Credentials'}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            {isWardOfficer
              ? `Create, edit, reset passwords, and disable Field Officers assigned to ${lockedWardLabel}.`
              : 'Create, edit, reset passwords, disable/restore accounts, and audit subordinate officers entirely from this portal.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={fetchOfficers}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-md border border-slate-200 transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>

          {allowedCreateRoles.length > 0 && (
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-900 hover:bg-blue-800 active:bg-blue-950 text-white text-xs font-semibold rounded-md transition-all cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" />
              {isWardOfficer ? '+ Add Field Officer' : '+ Add Officer'}
            </button>
          )}
        </div>
      </div>

      {/* Compact Summary KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white rounded-lg p-4 border border-slate-200">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Total Staff</p>
          <p className="text-2xl font-bold text-slate-900 tabular-nums mt-1">{officers.length}</p>
        </div>
        <div className="bg-white rounded-lg p-4 border border-slate-200">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700">Active</p>
          <p className="text-2xl font-bold text-emerald-700 tabular-nums mt-1">{activeCount}</p>
        </div>
        <div className="bg-white rounded-lg p-4 border border-slate-200">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-700">On Leave</p>
          <p className="text-2xl font-bold text-amber-700 tabular-nums mt-1">{onLeaveCount}</p>
        </div>
        <div className="bg-white rounded-lg p-4 border border-slate-200">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-rose-700">Disabled</p>
          <p className="text-2xl font-bold text-rose-700 tabular-nums mt-1">{revokedCount}</p>
        </div>
      </div>

      {/* Global Feedback Banner */}
      {feedback.message && (
        <div
          className={`p-4 rounded-md border flex items-center justify-between text-sm ${
            feedback.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : 'bg-rose-50 text-rose-800 border-rose-200'
          }`}
        >
          <div className="flex items-center gap-2.5">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span className="font-medium">{feedback.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback({ type: '', message: '' })}
            className="text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Officers Roster Table */}
      <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-bold text-slate-900">Officer Directory</h3>
            <span className="text-xs bg-slate-50 text-slate-500 border border-slate-200 font-semibold px-2 py-0.5 rounded-full tabular-nums">
              {filteredOfficers.length}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:flex-initial min-w-[200px]">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search name, email, ward..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900 focus:outline-none text-slate-900"
              />
            </div>

            {!isWardOfficer && (
              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 font-medium text-slate-700 focus:outline-none"
              >
                <option value="ALL">All Roles</option>
                {isSuperAdmin && <option value="managing_officer">Managing Officers</option>}
                <option value="ward_officer">Ward Officers</option>
                <option value="field_officer">Field Officers</option>
              </select>
            )}

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 font-medium text-slate-700 focus:outline-none"
            >
              <option value="ALL">All Statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="ON_LEAVE">On Leave</option>
              <option value="REVOKED">Disabled / Revoked</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="p-12 text-center text-slate-500">
            <Loader2 className="w-7 h-7 animate-spin mx-auto text-blue-900 mb-2" />
            <p className="text-xs font-medium">Loading municipal personnel...</p>
          </div>
        ) : filteredOfficers.length === 0 ? (
          <div className="p-12 text-center text-slate-500">
            <Users className="w-10 h-10 mx-auto text-slate-300 mb-2" />
            <p className="text-sm font-semibold text-slate-900">No officers match your filters</p>
            <p className="text-xs mt-1 mb-4">
              {isWardOfficer
                ? 'Add your first Field Officer to begin dispatching ward complaints.'
                : 'Use "+ Add Officer" above to provision subordinate accounts directly.'}
            </p>
            {allowedCreateRoles.length > 0 && (
              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-900 hover:bg-blue-800 text-white text-xs font-semibold rounded-md cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" />
                {isWardOfficer ? '+ Add Field Officer' : '+ Add Officer'}
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Mobile Stacked Cards */}
            <div className="md:hidden divide-y divide-slate-200">
              {filteredOfficers.map((o) => {
                const roleStyle = getRoleStyle(o.role);
                const isRevoked = !o.isActive;
                return (
                  <div
                    key={o._id}
                    className={`p-4 space-y-3 ${isRevoked ? 'bg-slate-50/70' : 'bg-white'}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3 min-w-0">
                        {o.photoURL ? (
                          <img
                            src={o.photoURL}
                            alt={o.name}
                            className="w-9 h-9 rounded-full object-cover border border-slate-200 shrink-0"
                          />
                        ) : (
                          <div className="w-9 h-9 rounded-full bg-blue-50 text-blue-900 border border-blue-200 font-bold flex items-center justify-center text-xs shrink-0">
                            {(o.name || 'O').charAt(0).toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="font-semibold text-sm text-slate-900 truncate">{o.name}</p>
                          <p className="text-xs text-slate-500 truncate">{o.email}</p>
                          {o.phone && <p className="text-[11px] text-slate-400 tabular-nums">{o.phone}</p>}
                        </div>
                      </div>
                      <span className={`shrink-0 px-2 py-0.5 rounded font-semibold text-[10px] border ${roleStyle.bg}`}>
                        {roleStyle.label}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                      <span className="inline-flex items-center gap-1">
                        <Building2 className="w-3.5 h-3.5 text-slate-400" />
                        {o.wardId ? `${o.wardId.name || o.wardId}` : (o.role === 'managing_officer' ? 'Citywide' : 'Unassigned')}
                      </span>
                      {o.departmentId && (
                        <span className="inline-flex items-center gap-1">
                          <Briefcase className="w-3.5 h-3.5 text-slate-400" />
                          {o.departmentId.name || o.departmentId}
                        </span>
                      )}
                      {isRevoked ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold bg-red-50 text-red-800 border border-red-200">
                          Disabled
                        </span>
                      ) : o.isOnLeave ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                          On Leave
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                          Active
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() => openHistoryDrawer(o)}
                        className="min-h-[38px] px-2.5 py-1.5 rounded-md border border-slate-300 bg-white text-slate-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <History className="w-3.5 h-3.5" />
                        History
                      </button>
                      {!isRevoked ? (
                        <>
                          <button
                            type="button"
                            onClick={() => openEditModal(o)}
                            className="min-h-[38px] px-2.5 py-1.5 rounded-md border border-slate-300 bg-white text-blue-900 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Edit className="w-3.5 h-3.5" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => openPasswordModal(o)}
                            className="min-h-[38px] px-2.5 py-1.5 rounded-md border border-amber-300 bg-amber-50 text-amber-900 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <KeyRound className="w-3.5 h-3.5" />
                            Password
                          </button>
                          <button
                            type="button"
                            onClick={() => setOfficerToRevoke(o)}
                            className="min-h-[38px] px-2.5 py-1.5 rounded-md border border-red-200 bg-red-50 text-red-800 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Revoke
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          disabled={restoringId === o._id}
                          onClick={() => handleRestoreOfficer(o)}
                          className="min-h-[38px] px-3 py-1.5 rounded-md border border-emerald-300 bg-emerald-50 text-emerald-800 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        >
                          {restoringId === o._id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <RotateCcw className="w-3.5 h-3.5" />
                          )}
                          Restore
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 font-semibold uppercase tracking-wider border-b border-slate-200 text-[11px]">
                  <tr>
                    <th className="px-4 py-3">Officer</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Ward</th>
                    <th className="px-4 py-3">Department</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                {filteredOfficers.map((o) => {
                  const roleStyle = getRoleStyle(o.role);
                  const isRevoked = !o.isActive;

                  return (
                    <tr
                      key={o._id}
                      className={`hover:bg-slate-50 transition-colors ${isRevoked ? 'bg-slate-50/60 opacity-80' : ''}`}
                    >
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-3">
                          {o.photoURL ? (
                            <img
                              src={o.photoURL}
                              alt={o.name}
                              className="w-8 h-8 rounded-full object-cover border border-slate-200"
                            />
                          ) : (
                            <div className="w-8 h-8 rounded-full bg-blue-50 text-blue-900 font-bold flex items-center justify-center text-xs shrink-0">
                              {(o.name || 'O').charAt(0).toUpperCase()}
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-900 truncate">{o.name}</p>
                            <p className="text-slate-500 text-[11px] truncate">{o.email}</p>
                            {o.phone && <p className="text-slate-400 text-[10px] tabular-nums">{o.phone}</p>}
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-3.5">
                        <span className={`inline-block px-2.5 py-0.5 rounded-full font-bold text-[10px] border ${roleStyle.bg}`}>
                          {roleStyle.label}
                        </span>
                      </td>

                      <td className="px-4 py-3.5">
                        {o.wardId ? (
                          <div className="flex items-center gap-1.5 text-slate-700 font-medium">
                            <Building2 className="w-3.5 h-3.5 text-blue-900" />
                            <span>{o.wardId.name || o.wardId}</span>
                            {o.wardId.code && (
                              <span className="text-[10px] text-slate-500 font-mono">({o.wardId.code})</span>
                            )}
                          </div>
                        ) : (
                          <span className="text-slate-500 italic">
                            {o.role === 'managing_officer' ? 'Citywide' : 'Unassigned'}
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-3.5">
                        {o.departmentId ? (
                          <div className="flex items-center gap-1.5 text-slate-700 font-medium">
                            <Briefcase className="w-3.5 h-3.5 text-slate-500" />
                            <span>{o.departmentId.name || o.departmentId}</span>
                          </div>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>

                      <td className="px-4 py-3.5">
                        {isRevoked ? (
                          <div>
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                              <AlertTriangle className="w-3 h-3" />
                              Disabled
                            </span>
                            {o.revokedAt && (
                              <p className="text-[10px] text-slate-500 mt-0.5 tabular-nums">
                                {new Date(o.revokedAt).toLocaleDateString()}
                              </p>
                            )}
                          </div>
                        ) : o.isOnLeave ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                            <Clock className="w-3 h-3" />
                            On Leave
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <CheckCircle2 className="w-3 h-3" />
                            Active
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openHistoryDrawer(o)}
                            title="View Audit History"
                            className="p-1.5 bg-slate-50 hover:bg-blue-50 text-slate-500 hover:text-blue-900 rounded-lg border border-transparent hover:border-blue-200 transition-colors cursor-pointer"
                          >
                            <History className="w-3.5 h-3.5" />
                          </button>

                          {!isRevoked && (
                            <>
                              <button
                                type="button"
                                onClick={() => openEditModal(o)}
                                title="Edit Details & Email"
                                className="p-1.5 bg-slate-50 hover:bg-blue-50 text-slate-500 hover:text-blue-700 rounded-lg border border-transparent hover:border-blue-200 transition-colors cursor-pointer"
                              >
                                <Edit className="w-3.5 h-3.5" />
                              </button>

                              <button
                                type="button"
                                onClick={() => openPasswordModal(o)}
                                title="Reset / Change Password"
                                className="p-1.5 bg-slate-50 hover:bg-amber-50 text-slate-500 hover:text-amber-700 rounded-lg border border-transparent hover:border-amber-200 transition-colors cursor-pointer"
                              >
                                <KeyRound className="w-3.5 h-3.5" />
                              </button>

                              <button
                                type="button"
                                onClick={() => setOfficerToRevoke(o)}
                                title="Disable / Revoke Account"
                                className="p-1.5 bg-slate-50 hover:bg-rose-50 text-slate-500 hover:text-rose-700 rounded-lg border border-transparent hover:border-rose-200 transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}

                          {isRevoked && (
                            <button
                              type="button"
                              disabled={restoringId === o._id}
                              onClick={() => handleRestoreOfficer(o)}
                              title="Restore / Re-enable Account"
                              className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-lg text-[10px] font-bold transition-colors cursor-pointer disabled:opacity-50"
                            >
                              {restoringId === o._id ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : (
                                <RotateCcw className="w-3 h-3" />
                              )}
                              Restore
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          </>
        )}
      </div>

      {/* =================================================================== */}
      {/* MODAL 1: Create Officer                                             */}
      {/* =================================================================== */}
      {createModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg max-w-lg w-full max-h-[90vh] overflow-y-auto border border-slate-200 overflow-hidden max-h-[92vh] flex flex-col">
            <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-md bg-blue-50 text-blue-900 flex items-center justify-center">
                  <UserPlus className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    {isWardOfficer ? 'Add Field Officer' : 'Create Municipal Officer'}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Automatically provisions Firebase Auth + MongoDB profile
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCreateModalOpen(false)}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateOfficer} autoComplete="off" className="p-6 space-y-4 overflow-y-auto">
              <input type="text" name="prevent_autofill_user" tabIndex="-1" className="hidden" aria-hidden="true" autoComplete="off" />
              <input type="password" name="prevent_autofill_pwd" tabIndex="-1" className="hidden" aria-hidden="true" autoComplete="new-password" />

              {createError && (
                <div className="p-3 rounded-md bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>{createError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 mb-1">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Ramesh Kumar"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 mb-1">
                    Phone Number
                  </label>
                  <div className="relative">
                    <Phone className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="tel"
                      placeholder="+91 98765 43210"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Official Email *
                </label>
                <div className="relative">
                  <Mail className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    autoComplete="off"
                    placeholder="officer@civic.jaipur.in"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Initial Password (min 6 chars) *
                </label>
                <div className="relative">
                  <Lock className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type={showCreatePwd ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete="new-password"
                    placeholder="Minimum 6 characters"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full pl-9 pr-10 py-2 text-sm bg-white border border-slate-300 rounded-md focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCreatePwd((p) => !p)}
                    aria-label={showCreatePwd ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-900 cursor-pointer"
                  >
                    {showCreatePwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Role (Locked badge for ward_officer) */}
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Role *
                </label>
                {isWardOfficer ? (
                  <div className="flex items-center justify-between px-3 py-2 bg-slate-50 border border-slate-200 rounded-md text-sm font-semibold text-slate-900">
                    <span className="flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-emerald-600" />
                      Field Officer (Ground Crew)
                    </span>
                    <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                      Locked
                    </span>
                  </div>
                ) : (
                  <select
                    value={selectedRole}
                    onChange={(e) => setSelectedRole(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900 focus:outline-none"
                  >
                    {allowedCreateRoles.map((r) => (
                      <option key={r.value} value={r.value}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {/* Ward (Locked read-only badge for ward_officer) */}
              {(isWardOfficer || selectedRole !== 'managing_officer') && (
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 mb-1">
                    Assigned Ward *
                  </label>
                  {isWardOfficer ? (
                    <div className="flex items-center justify-between px-3 py-2 bg-slate-50 border border-slate-200 rounded-md text-sm font-semibold text-slate-900">
                      <span className="flex items-center gap-2">
                        <Building2 className="w-4 h-4 text-blue-900" />
                        {lockedWardLabel}
                      </span>
                      <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-blue-50 text-blue-900 border border-blue-200">
                        Your Ward
                      </span>
                    </div>
                  ) : (
                    <select
                      required
                      value={selectedWard}
                      onChange={(e) => setSelectedWard(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900 focus:outline-none"
                    >
                      <option value="">-- Select Master Ward --</option>
                      {wards.map((w) => (
                        <option key={w._id} value={w._id}>
                          {w.name} ({w.code})
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              )}

              {/* Department Dropdown (live from Master Departments API) */}
              {(isWardOfficer || selectedRole === 'field_officer') && (
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 mb-1">
                    Department *
                  </label>
                  <select
                    required
                    value={selectedDepartment}
                    onChange={(e) => setSelectedDepartment(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900 focus:outline-none"
                  >
                    <option value="">-- Select Department --</option>
                    {departments.map((d) => (
                      <option key={d._id} value={d._id}>
                        {d.name} ({d.code} • SLA {d.slaHours}h)
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setCreateModalOpen(false)}
                  disabled={isSubmitting}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 border border-slate-300 rounded-md cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-semibold text-white bg-blue-900 hover:bg-blue-800 rounded-md disabled:opacity-50 cursor-pointer"
                >
                  {isSubmitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <UserPlus className="w-3.5 h-3.5" />}
                  {isWardOfficer ? 'Create Field Officer' : 'Create Officer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL 2: Edit Officer Details (incl. Email sync + On Leave)         */}
      {/* =================================================================== */}
      {editingOfficer && (
        <div className="fixed inset-0 bg-slate-900/60 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg max-w-lg w-full max-h-[90vh] overflow-y-auto border border-slate-200 overflow-hidden max-h-[92vh] flex flex-col">
            <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-md bg-blue-50 text-blue-700 flex items-center justify-center">
                  <Edit className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Edit Officer: {editingOfficer.name}</h3>
                  <p className="text-[11px] text-slate-500">Updates sync directly to Firebase Auth & MongoDB</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingOfficer(null)}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="p-6 space-y-4 overflow-y-auto">
              {editError && (
                <div className="p-3 rounded-md bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>{editError}</span>
                </div>
              )}

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Official Email *
                </label>
                <div className="relative">
                  <Mail className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={editEmail}
                    onChange={(e) => setEditEmail(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Phone Number
                </label>
                <input
                  type="tel"
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900 focus:outline-none"
                />
              </div>

              {/* Ward (Read-only locked badge for ward_officer) */}
              {editingOfficer.role !== 'managing_officer' && (
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 mb-1">
                    Assigned Ward
                  </label>
                  {isWardOfficer ? (
                    <div className="flex items-center justify-between px-3 py-2 bg-slate-50 border border-slate-200 rounded-md text-sm font-semibold text-slate-900">
                      <span className="flex items-center gap-2">
                        <Building2 className="w-4 h-4 text-blue-900" />
                        {lockedWardLabel}
                      </span>
                      <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-blue-50 text-blue-900 border border-blue-200">
                        Locked
                      </span>
                    </div>
                  ) : (
                    <select
                      value={editWard}
                      onChange={(e) => setEditWard(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900 focus:outline-none"
                    >
                      <option value="">-- No Ward Assigned --</option>
                      {wards.map((w) => (
                        <option key={w._id} value={w._id}>
                          {w.name} ({w.code})
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              )}

              {/* Department Reassignment */}
              {editingOfficer.role === 'field_officer' && (
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 mb-1">
                    Department
                  </label>
                  <select
                    value={editDept}
                    onChange={(e) => setEditDept(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900 focus:outline-none"
                  >
                    <option value="">-- No Department Assigned --</option>
                    {departments.map((d) => (
                      <option key={d._id} value={d._id}>
                        {d.name} ({d.code} • SLA {d.slaHours}h)
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* On Leave Toggle */}
              <div className="p-3.5 rounded-md bg-slate-50 border border-slate-200 flex items-center justify-between gap-4">
                <div>
                  <span className="text-xs font-bold text-slate-900 block">Mark Officer as On Leave</span>
                  <p className="text-[11px] text-slate-500">
                    Alerts supervisors to reassign active tasks to available crew.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditIsOnLeave((v) => !v)}
                  role="switch"
                  aria-checked={editIsOnLeave}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                    editIsOnLeave ? 'bg-amber-500' : 'bg-slate-300'
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${
                      editIsOnLeave ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setEditingOfficer(null)}
                  disabled={isEditing}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 border border-slate-300 rounded-md cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isEditing}
                  className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-semibold text-white bg-blue-900 hover:bg-blue-800 rounded-md disabled:opacity-50 cursor-pointer"
                >
                  {isEditing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL 3: Reset / Change Subordinate Password                        */}
      {/* =================================================================== */}
      {passwordOfficer && (
        <div className="fixed inset-0 bg-slate-900/60 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg max-w-md w-full max-h-[90vh] overflow-y-auto border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-md bg-amber-50 text-amber-700 flex items-center justify-center border border-amber-200">
                  <KeyRound className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Reset Officer Password</h3>
                  <p className="text-[11px] text-slate-500 truncate max-w-[260px]">
                    {passwordOfficer.name} ({passwordOfficer.email})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPasswordOfficer(null)}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleResetPassword} autoComplete="off" className="p-6 space-y-4">
              {pwdError && (
                <div className="p-3 rounded-md bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>{pwdError}</span>
                </div>
              )}

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 mb-1">
                  New Password (min 6 chars) *
                </label>
                <div className="relative">
                  <Lock className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type={showNewPwd ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete="new-password"
                    placeholder="Enter new password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full pl-9 pr-10 py-2 text-sm bg-white border border-slate-300 rounded-md focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPwd((v) => !v)}
                    aria-label={showNewPwd ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-900 cursor-pointer"
                  >
                    {showNewPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Confirm New Password *
                </label>
                <div className="relative">
                  <Lock className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type={showConfirmPwd ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete="new-password"
                    placeholder="Re-enter new password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full pl-9 pr-10 py-2 text-sm bg-white border border-slate-300 rounded-md focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPwd((v) => !v)}
                    aria-label={showConfirmPwd ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-900 cursor-pointer"
                  >
                    {showConfirmPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <p className="text-[11px] text-slate-500 bg-slate-50 border border-slate-200 p-3 rounded-md">
                This updates the officer's password directly in Firebase Auth and signs out any existing sessions.
              </p>

              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setPasswordOfficer(null)}
                  disabled={isResettingPwd}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 border border-slate-300 rounded-md cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isResettingPwd}
                  className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-semibold text-white bg-amber-700 hover:bg-amber-800 rounded-md disabled:opacity-50 cursor-pointer"
                >
                  {isResettingPwd ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <KeyRound className="w-3.5 h-3.5" />}
                  Update Password
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL 4: Revoke / Disable Account Confirmation                      */}
      {/* =================================================================== */}
      {officerToRevoke && (
        <div className="fixed inset-0 bg-slate-900/60 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg max-w-md w-full max-h-[90vh] overflow-y-auto p-5 sm:p-6 border border-slate-200">
            <div className="flex items-center gap-3 mb-3 text-rose-600">
              <div className="w-10 h-10 rounded-full bg-rose-50 flex items-center justify-center border border-rose-200">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-slate-900">Disable / Revoke Officer Account?</h3>
            </div>

            <p className="text-xs text-slate-700 leading-relaxed mb-4">
              Are you sure you want to disable access for{' '}
              <span className="font-bold text-slate-900">{officerToRevoke.name}</span> (
              <span className="text-slate-500">{officerToRevoke.email}</span>)?
              <br />
              <br />
              <strong className="text-slate-900">History is preserved:</strong> Their account will be disabled in
              Firebase Auth so they cannot log in, while all past tickets and audit logs stay permanently visible. You can
              re-enable them anytime with the Restore button.
            </p>

            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setOfficerToRevoke(null)}
                disabled={isRevoking}
                className="px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 border border-slate-300 rounded-md cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmRevoke}
                disabled={isRevoking}
                className="px-4 py-2 text-xs font-semibold text-white bg-red-700 hover:bg-red-800 rounded-md transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                {isRevoking ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                Disable Account
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* DRAWER 5: Officer History & Immutable Audit Trail                   */}
      {/* =================================================================== */}
      {historyOfficer && (
        <div className="fixed inset-0 bg-slate-900/60 flex justify-end z-50">
          <div className="bg-white w-full max-w-2xl h-full flex flex-col border-l border-slate-200 overflow-hidden">
            <div className="p-5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <History className="w-5 h-5 text-blue-900" />
                  <h3 className="text-base font-bold text-slate-900">Audit Trail: {historyOfficer.name}</h3>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Role: <span className="font-semibold text-slate-700">{historyOfficer.role}</span> • {historyOfficer.email}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHistoryOfficer(null)}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-4 bg-slate-50 border-b border-slate-200 text-center text-xs">
              <div className="bg-white p-2.5 rounded-md border border-slate-200">
                <span className="text-[10px] text-slate-500 block uppercase font-bold">Assigned Tickets</span>
                <span className="text-base font-bold text-blue-900 tabular-nums">
                  {historyData?.assignedTicketsCount ?? '...'}
                </span>
              </div>
              <div className="bg-white p-2.5 rounded-md border border-slate-200">
                <span className="text-[10px] text-slate-500 block uppercase font-bold">Audit Events</span>
                <span className="text-base font-bold text-blue-700 tabular-nums">
                  {historyData?.auditLogsCount ?? '...'}
                </span>
              </div>
              <div className="bg-white p-2.5 rounded-md border border-slate-200">
                <span className="text-[10px] text-slate-500 block uppercase font-bold">Ward</span>
                <span className="text-xs font-bold text-slate-900 truncate block">
                  {historyOfficer.wardId?.name || 'N/A'}
                </span>
              </div>
              <div className="bg-white p-2.5 rounded-md border border-slate-200">
                <span className="text-[10px] text-slate-500 block uppercase font-bold">Account</span>
                <span
                  className={`text-xs font-bold block ${
                    historyOfficer.isActive ? 'text-emerald-700' : 'text-rose-700'
                  }`}
                >
                  {historyOfficer.isActive ? 'Active' : 'Disabled'}
                </span>
              </div>
            </div>

            <div className="flex border-b border-slate-200 px-4 bg-white">
              <button
                type="button"
                onClick={() => setHistoryTab('tickets')}
                className={`py-3 px-4 text-xs font-bold border-b-2 transition-colors cursor-pointer ${
                  historyTab === 'tickets'
                    ? 'border-blue-900 text-blue-900'
                    : 'border-transparent text-slate-500 hover:text-slate-900'
                }`}
              >
                Assigned Grievances ({historyData?.assignedTicketsCount || 0})
              </button>
              <button
                type="button"
                onClick={() => setHistoryTab('audit')}
                className={`py-3 px-4 text-xs font-bold border-b-2 transition-colors cursor-pointer ${
                  historyTab === 'audit'
                    ? 'border-blue-900 text-blue-900'
                    : 'border-transparent text-slate-500 hover:text-slate-900'
                }`}
              >
                Action Audit Logs ({historyData?.auditLogsCount || 0})
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              {loadingHistory ? (
                <div className="py-16 text-center text-slate-500">
                  <Loader2 className="w-7 h-7 animate-spin mx-auto text-blue-900 mb-2" />
                  <p className="text-xs">Loading officer history & audit records...</p>
                </div>
              ) : historyTab === 'tickets' ? (
                <div className="space-y-3">
                  {historyData?.assignedTickets?.length === 0 ? (
                    <div className="text-center py-12 text-slate-500 text-xs">
                      No grievance tickets assigned to this officer yet.
                    </div>
                  ) : (
                    historyData?.assignedTickets?.map((t) => (
                      <div key={t._id} className="p-3.5 bg-slate-50 rounded-md border border-slate-200 space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-slate-900">
                            {typeof t.title === 'object' ? t.title?.en || t.title?.hi : t.title}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              t.status === 'Resolved' || t.status === 'Closed'
                                ? 'bg-emerald-100 text-emerald-800'
                                : t.status === 'In Progress'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-blue-100 text-blue-800'
                            }`}
                          >
                            {t.status}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 line-clamp-1">
                          {typeof t.description === 'object'
                            ? t.description?.en || t.description?.hi
                            : t.description || (t.title?.hi ? t.title.hi : '')}
                        </p>
                        <div className="flex items-center justify-between text-[10px] text-slate-500 pt-1">
                          <span>{t.address?.areaName || t.address?.formattedAddress || 'Location'}</span>
                          <span className="tabular-nums">{new Date(t.createdAt).toLocaleString()}</span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  {historyData?.auditLogs?.length === 0 ? (
                    <div className="text-center py-12 text-slate-500 text-xs">
                      No audit events logged for this officer.
                    </div>
                  ) : (
                    historyData?.auditLogs?.map((log) => (
                      <div key={log._id} className="p-3.5 bg-slate-50 rounded-md border border-slate-200 space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-blue-900">{log.action}</span>
                          <span className="text-[10px] text-slate-500 tabular-nums">
                            {new Date(log.timestamp).toLocaleString()}
                          </span>
                        </div>
                        {log.reason && (
                          <p className="text-[11px] text-slate-700 italic bg-white p-2 rounded-lg border border-slate-200">
                            "{log.reason}"
                          </p>
                        )}
                        <div className="flex items-center justify-between text-[10px] text-slate-500 pt-1">
                          <span>
                            Transition: <strong className="text-slate-900">{log.fromStatus || 'None'}</strong> →{' '}
                            <strong className="text-slate-900">{log.toStatus || 'None'}</strong>
                          </span>
                          {log.complaintId && (
                            <span className="text-slate-500 truncate max-w-[200px]">
                              Ticket:{' '}
                              {typeof log.complaintId.title === 'object'
                                ? log.complaintId.title.en
                                : log.complaintId.title || log.complaintId._id}
                            </span>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ManageOfficers;
