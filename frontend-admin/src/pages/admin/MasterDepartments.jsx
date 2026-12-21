import React, { useState, useEffect } from 'react';
import { civicApi } from '../../services/api';
import {
  Briefcase,
  Plus,
  Edit2,
  Trash2,
  RefreshCw,
  Search,
  CheckCircle2,
  AlertCircle,
  X,
  Loader2,
  Clock,
} from 'lucide-react';

const MasterDepartments = () => {
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  // Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [editingDept, setEditingDept] = useState(null);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [slaHours, setSlaHours] = useState(48);
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  const loadDepartments = async () => {
    setLoading(true);
    try {
      const res = await civicApi.getDepartments({ includeInactive: false });
      setDepartments(res.departments || []);
    } catch (err) {
      console.error('Failed to load departments:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDepartments();
  }, []);

  const openCreateModal = () => {
    setEditingDept(null);
    setName('');
    setCode('');
    setSlaHours(48);
    setDescription('');
    setFeedback({ type: '', message: '' });
    setModalOpen(true);
  };

  const openEditModal = (dept) => {
    setEditingDept(dept);
    setName(dept.name);
    setCode(dept.code);
    setSlaHours(dept.slaHours || 48);
    setDescription(dept.description || '');
    setFeedback({ type: '', message: '' });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFeedback({ type: '', message: '' });

    if (!name.trim() || !code.trim()) {
      setFeedback({ type: 'error', message: 'Department name and code are required.' });
      return;
    }

    setSubmitting(true);
    try {
      if (editingDept) {
        await civicApi.updateDepartment(editingDept._id, {
          name: name.trim(),
          code: code.trim(),
          slaHours: parseInt(slaHours, 10) || 48,
          description: description.trim(),
        });
      } else {
        await civicApi.createDepartment({
          name: name.trim(),
          code: code.trim(),
          slaHours: parseInt(slaHours, 10) || 48,
          description: description.trim(),
        });
      }
      setModalOpen(false);
      await loadDepartments();
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err.response?.data?.message || err.message || 'Failed to save department.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id, deptName) => {
    if (!window.confirm(`Are you sure you want to deactivate department "${deptName}"?`)) return;
    try {
      await civicApi.deleteDepartment(id);
      await loadDepartments();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to deactivate department.');
    }
  };

  const filteredDepts = departments.filter((d) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return d.name.toLowerCase().includes(q) || d.code.toLowerCase().includes(q);
  });

  return (
    <div className="max-w-6xl mx-auto space-y-5 pb-12 font-sans">
      <div className="bg-white rounded-lg border border-slate-200 p-4 sm:p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="flex items-start gap-3 min-w-0">
          <span className="p-2 rounded-md bg-slate-100 text-blue-900 border border-slate-200 shrink-0">
            <Briefcase className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <span className="text-[11px] font-medium uppercase tracking-wider text-slate-500 block">
              Configuration
            </span>
            <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">Master Departments</h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Manage public works departments and resolution SLA targets
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
          <div className="relative flex-1 sm:min-w-[200px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Search department..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full min-h-[40px] pl-9 pr-3 py-2 text-xs sm:text-sm rounded-md border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900"
            />
          </div>

          <button
            type="button"
            onClick={openCreateModal}
            className="min-h-[40px] flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md bg-blue-900 hover:bg-blue-800 text-white cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Add Department</span>
          </button>
        </div>
      </div>

      {loading ? (
        <div className="bg-white rounded-lg border border-slate-200 p-10 text-center">
          <RefreshCw className="w-7 h-7 text-blue-900 animate-spin mx-auto mb-3" />
          <p className="text-sm font-medium text-slate-600">Loading master departments...</p>
        </div>
      ) : filteredDepts.length === 0 ? (
        <div className="bg-white rounded-lg border border-slate-200 p-10 text-center">
          <div className="w-12 h-12 rounded-lg bg-slate-100 border border-slate-200 text-slate-400 flex items-center justify-center mx-auto mb-3">
            <Briefcase className="w-6 h-6" />
          </div>
          <h3 className="text-base font-semibold text-slate-900 mb-1">No Departments Configured Yet</h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto mb-4">
            Configure public works departments (e.g. Sanitation, Roads, Electrical, Water Works) and their SLA targets.
          </p>
          <button
            type="button"
            onClick={openCreateModal}
            className="min-h-[40px] px-4 py-2 text-xs font-semibold rounded-md bg-blue-900 text-white hover:bg-blue-800 cursor-pointer"
          >
            Create First Department
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredDepts.map((d) => (
            <div
              key={d._id}
              className="bg-white rounded-lg border border-slate-200 p-4 sm:p-5 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-800 border border-slate-200">
                    {d.code}
                  </span>
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-blue-50 text-blue-900 border border-blue-200 inline-flex items-center gap-1 tabular-nums">
                    <Clock className="w-3 h-3" />
                    {d.slaHours}h SLA
                  </span>
                </div>
                <h3 className="text-sm sm:text-base font-semibold text-slate-900 mb-1 break-words">{d.name}</h3>
                <p className="text-xs text-slate-500 leading-relaxed min-h-[2rem] break-words">
                  {d.description || 'General public utility services and maintenance.'}
                </p>
              </div>

              <div className="pt-3.5 border-t border-slate-200 flex items-center justify-end gap-1.5 mt-4">
                <button
                  type="button"
                  onClick={() => openEditModal(d)}
                  className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-md text-slate-600 hover:text-blue-900 hover:bg-slate-100 cursor-pointer"
                  title="Edit Department"
                  aria-label="Edit department"
                >
                  <Edit2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(d._id, d.name)}
                  className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-md text-slate-600 hover:text-red-700 hover:bg-red-50 cursor-pointer"
                  title="Deactivate Department"
                  aria-label="Deactivate department"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-slate-900/60">
          <div className="bg-white rounded-lg border border-slate-200 w-full max-w-md max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 p-4 border-b border-slate-200 flex items-center justify-between bg-white">
              <h3 className="text-base font-semibold text-slate-900">
                {editingDept ? 'Edit Department' : 'Register Department'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-4 sm:p-5 space-y-4">
              {feedback.message && (
                <div className="p-3 rounded-md bg-red-50 border border-red-200 text-red-800 text-xs font-medium flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{feedback.message}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium uppercase tracking-wider text-slate-600 mb-1">
                  Department Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Sanitation & Waste Management"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full min-h-[42px] px-3 py-2 bg-white border border-slate-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium uppercase tracking-wider text-slate-600 mb-1">
                    Unique Code
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. SAN"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    className="w-full min-h-[42px] px-3 py-2 bg-white border border-slate-300 rounded-md text-sm font-mono uppercase focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium uppercase tracking-wider text-slate-600 mb-1">
                    SLA (Hours)
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={slaHours}
                    onChange={(e) => setSlaHours(e.target.value)}
                    className="w-full min-h-[42px] px-3 py-2 bg-white border border-slate-300 rounded-md text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium uppercase tracking-wider text-slate-600 mb-1">
                  Scope &amp; Responsibilities
                </label>
                <textarea
                  rows={3}
                  placeholder="Garbage cleanup, overflowing bins, road sweeping..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900"
                />
              </div>

              <div className="pt-2 flex flex-col-reverse sm:flex-row justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="min-h-[40px] px-4 py-2 rounded-md text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-[40px] px-5 py-2 rounded-md text-xs font-semibold text-white bg-blue-900 hover:bg-blue-800 disabled:opacity-60 flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{editingDept ? 'Save Changes' : 'Register Department'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default MasterDepartments;
