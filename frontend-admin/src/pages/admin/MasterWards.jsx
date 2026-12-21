import React, { useState, useEffect } from 'react';
import { civicApi } from '../../services/api';
import {
  MapPin,
  Plus,
  Edit2,
  Trash2,
  RefreshCw,
  Search,
  CheckCircle2,
  AlertCircle,
  X,
  Loader2,
} from 'lucide-react';

const MasterWards = () => {
  const [wards, setWards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  // Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [editingWard, setEditingWard] = useState(null);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  const loadWards = async () => {
    setLoading(true);
    try {
      const res = await civicApi.getWards({ includeInactive: false });
      setWards(res.wards || []);
    } catch (err) {
      console.error('Failed to load wards:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadWards();
  }, []);

  const openCreateModal = () => {
    setEditingWard(null);
    setName('');
    setCode('');
    setDescription('');
    setFeedback({ type: '', message: '' });
    setModalOpen(true);
  };

  const openEditModal = (ward) => {
    setEditingWard(ward);
    setName(ward.name);
    setCode(ward.code);
    setDescription(ward.description || '');
    setFeedback({ type: '', message: '' });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFeedback({ type: '', message: '' });

    if (!name.trim() || !code.trim()) {
      setFeedback({ type: 'error', message: 'Ward name and code are required.' });
      return;
    }

    setSubmitting(true);
    try {
      if (editingWard) {
        await civicApi.updateWard(editingWard._id, {
          name: name.trim(),
          code: code.trim(),
          description: description.trim(),
        });
      } else {
        await civicApi.createWard({
          name: name.trim(),
          code: code.trim(),
          description: description.trim(),
        });
      }
      setModalOpen(false);
      await loadWards();
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err.response?.data?.message || err.message || 'Failed to save ward.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id, wardName) => {
    if (!window.confirm(`Are you sure you want to deactivate ward "${wardName}"?`)) return;
    try {
      await civicApi.deleteWard(id);
      await loadWards();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to deactivate ward.');
    }
  };

  const filteredWards = wards.filter((w) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return w.name.toLowerCase().includes(q) || w.code.toLowerCase().includes(q);
  });

  return (
    <div className="max-w-6xl mx-auto space-y-5 pb-12 font-sans">
      <div className="bg-white rounded-lg border border-slate-200 p-4 sm:p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="flex items-start gap-3 min-w-0">
          <span className="p-2 rounded-md bg-slate-100 text-blue-900 border border-slate-200 shrink-0">
            <MapPin className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <span className="text-[11px] font-medium uppercase tracking-wider text-slate-500 block">
              Configuration
            </span>
            <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">Master Wards &amp; Zones</h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Configure municipal wards and administrative zones
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
          <div className="relative flex-1 sm:min-w-[200px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Search ward name or code..."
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
            <span>Add Ward</span>
          </button>
        </div>
      </div>

      {loading ? (
        <div className="bg-white rounded-lg border border-slate-200 p-10 text-center">
          <RefreshCw className="w-7 h-7 text-blue-900 animate-spin mx-auto mb-3" />
          <p className="text-sm font-medium text-slate-600">Loading master wards...</p>
        </div>
      ) : filteredWards.length === 0 ? (
        <div className="bg-white rounded-lg border border-slate-200 p-10 text-center">
          <div className="w-12 h-12 rounded-lg bg-slate-100 border border-slate-200 text-slate-400 flex items-center justify-center mx-auto mb-3">
            <MapPin className="w-6 h-6" />
          </div>
          <h3 className="text-base font-semibold text-slate-900 mb-1">No Wards Configured Yet</h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto mb-4">
            Create your municipality's first ward to begin routing grievances and assigning Ward Officers.
          </p>
          <button
            type="button"
            onClick={openCreateModal}
            className="min-h-[40px] px-4 py-2 text-xs font-semibold rounded-md bg-blue-900 text-white hover:bg-blue-800 cursor-pointer"
          >
            Create Ward
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredWards.map((w) => (
            <div
              key={w._id}
              className="bg-white rounded-lg border border-slate-200 p-4 sm:p-5 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-800 border border-slate-200">
                    {w.code}
                  </span>
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
                    Active
                  </span>
                </div>
                <h3 className="text-sm sm:text-base font-semibold text-slate-900 mb-1 break-words">{w.name}</h3>
                <p className="text-xs text-slate-500 leading-relaxed min-h-[2rem] break-words">
                  {w.description || 'No specific zone notes added.'}
                </p>
              </div>

              <div className="pt-3.5 border-t border-slate-200 flex items-center justify-end gap-1.5 mt-4">
                <button
                  type="button"
                  onClick={() => openEditModal(w)}
                  className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-md text-slate-600 hover:text-blue-900 hover:bg-slate-100 cursor-pointer"
                  title="Edit Ward"
                  aria-label="Edit ward"
                >
                  <Edit2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(w._id, w.name)}
                  className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-md text-slate-600 hover:text-red-700 hover:bg-red-50 cursor-pointer"
                  title="Deactivate Ward"
                  aria-label="Deactivate ward"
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
                {editingWard ? 'Edit Ward Details' : 'Register New Ward'}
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
                  Ward / Zone Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Ward 10 - Downtown Zone"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full min-h-[42px] px-3 py-2 bg-white border border-slate-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900"
                />
              </div>

              <div>
                <label className="block text-xs font-medium uppercase tracking-wider text-slate-600 mb-1">
                  Unique Ward Code
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. W10 or DZ-01"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  className="w-full min-h-[42px] px-3 py-2 bg-white border border-slate-300 rounded-md text-sm font-mono uppercase focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900"
                />
              </div>

              <div>
                <label className="block text-xs font-medium uppercase tracking-wider text-slate-600 mb-1">
                  Zone Notes / Description
                </label>
                <textarea
                  rows={3}
                  placeholder="Boundaries, landmarks, or jurisdiction details..."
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
                  <span>{editingWard ? 'Save Changes' : 'Register Ward'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default MasterWards;
