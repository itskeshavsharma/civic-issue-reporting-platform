import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { civicApi } from '../../services/api';
import InspectorModal from '../../components/admin/InspectorModal';
import {
  Search,
  Filter,
  FileText,
  Clock,
  Wrench,
  CheckCircle2,
  MapPin,
  ExternalLink,
  Users,
  Calendar,
  RefreshCw,
  Eye,
  Copy,
  Check,
  ChevronLeft,
  ChevronRight,
  Inbox,
  Building2,
  RotateCcw,
} from 'lucide-react';

const ComplaintsTable = () => {
  const { selectedWard } = useAuth();
  const [complaints, setComplaints] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [severityFilter, setSeverityFilter] = useState('All');
  const [selectedComplaint, setSelectedComplaint] = useState(null);
  const [isInspectorOpen, setIsInspectorOpen] = useState(false);
  const [hoveredImage, setHoveredImage] = useState(null);
  const [toastMessage, setToastMessage] = useState('');
  const [copiedId, setCopiedId] = useState('');

  const fetchComplaints = async () => {
    setLoading(true);
    try {
      const res = await civicApi.getComplaints({
        ward: selectedWard,
        status: statusFilter !== 'All' ? statusFilter : undefined,
        severity: severityFilter !== 'All' ? severityFilter : undefined,
        query: searchQuery.trim() || undefined,
        page,
        limit: 15,
      });
      setComplaints(res.data || []);
      setTotalCount(res.total ?? (res.data?.length || 0));
      setTotalPages(res.totalPages || 1);
    } catch (err) {
      console.error('Error fetching complaints table:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchComplaints();
  }, [selectedWard, statusFilter, severityFilter, searchQuery, page]);

  // Reset page when filters change
  useEffect(() => {
    setPage(1);
  }, [selectedWard, statusFilter, severityFilter, searchQuery]);

  const handleCopyId = (id) => {
    navigator.clipboard.writeText(id);
    setCopiedId(id);
    setTimeout(() => setCopiedId(''), 2000);
  };

  const handleOpenInspector = (complaint) => {
    setSelectedComplaint(complaint);
    setIsInspectorOpen(true);
  };

  const handleStatusUpdated = (updated) => {
    setToastMessage(`Ticket ${updated._id} updated to "${updated.status}" successfully.`);
    fetchComplaints();
    setTimeout(() => setToastMessage(''), 4000);
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'Submitted':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-blue-50 text-blue-900 border border-blue-200">
            <Inbox className="w-3 h-3" />
            Submitted
          </span>
        );
      case 'Assigned to Ward':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-slate-100 text-slate-800 border border-slate-300">
            <Building2 className="w-3 h-3" />
            Assigned to Ward
          </span>
        );
      case 'Assigned':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-blue-50 text-blue-900 border border-blue-200">
            <Users className="w-3 h-3" />
            Assigned
          </span>
        );
      case 'In Progress':
      case 'Under Working':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-blue-50 text-blue-800 border border-blue-200">
            <Wrench className="w-3 h-3" />
            {status}
          </span>
        );
      case 'Reopened':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-red-50 text-red-800 border border-red-200">
            <RotateCcw className="w-3 h-3" />
            Reopened
          </span>
        );
      case 'Resolved':
      case 'Closed':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
            <CheckCircle2 className="w-3 h-3" />
            {status}
          </span>
        );
      case 'Pending':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
            <Clock className="w-3 h-3" />
            Pending
          </span>
        );
      default:
        return (
          <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
            {status}
          </span>
        );
    }
  };

  const getSeverityBadge = (severity) => {
    switch (severity) {
      case 'CRITICAL':
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-mono font-semibold bg-red-50 text-red-800 border border-red-200">
            CRITICAL
          </span>
        );
      case 'HIGH':
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-mono font-semibold bg-amber-50 text-amber-800 border border-amber-200">
            HIGH
          </span>
        );
      case 'MEDIUM':
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-mono font-semibold bg-blue-50 text-blue-900 border border-blue-200">
            MEDIUM
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-mono font-semibold bg-slate-100 text-slate-700 border border-slate-200">
            LOW
          </span>
        );
    }
  };

  return (
    <div className="space-y-5 font-sans">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-4 right-4 left-4 sm:left-auto z-50 bg-emerald-50 border border-emerald-300 text-emerald-900 px-4 py-3 rounded-md flex items-center gap-2.5 text-xs sm:text-sm font-semibold">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
          <span className="break-words">{toastMessage}</span>
        </div>
      )}

      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white p-4 sm:p-5 rounded-lg border border-slate-200">
        <div className="min-w-0">
          <span className="text-xs font-medium uppercase tracking-wider text-slate-500 block mb-0.5">
            Municipal Register
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">
              Complaints &amp; Triage
            </h1>
            <span className="text-xs bg-slate-100 text-slate-800 border border-slate-200 font-mono tabular-nums px-2 py-0.5 rounded font-semibold">
              {totalCount} total
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Review citizen filings, inspect bounding boxes, and update ticket statuses.
          </p>
        </div>

        <button
          type="button"
          onClick={fetchComplaints}
          disabled={loading}
          className="self-start sm:self-auto min-h-[40px] flex items-center gap-2 px-3.5 py-2 rounded-md text-xs font-semibold bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 transition-colors cursor-pointer shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-blue-900' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-lg p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        {/* Search input */}
        <div className="relative flex-1 lg:max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search ticket ID, road, or area..."
            className="w-full min-h-[40px] bg-white border border-slate-300 rounded-md pl-9 pr-3 py-2 text-xs sm:text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900"
          />
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 min-w-0">
          {/* Status Filter Pills */}
          <div className="flex items-center gap-1 overflow-x-auto pb-0.5 bg-slate-50 p-1 rounded-md border border-slate-200 text-xs">
            {['All', 'All Active', 'Submitted', 'Assigned to Ward', 'In Progress', 'Resolved'].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`min-h-[32px] px-2.5 py-1 rounded font-semibold shrink-0 transition-colors cursor-pointer ${
                  statusFilter === st
                    ? 'bg-blue-900 text-white'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          {/* Severity Filter */}
          <div className="flex items-center gap-2 bg-white px-2.5 min-h-[40px] rounded-md border border-slate-300 text-xs shrink-0">
            <Filter className="w-3.5 h-3.5 text-slate-500 shrink-0" />
            <select
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value)}
              className="bg-transparent text-slate-800 text-xs font-semibold focus:outline-none cursor-pointer border-none w-full sm:w-auto"
            >
              <option value="All">All Severity</option>
              <option value="CRITICAL">Critical</option>
              <option value="HIGH">High</option>
              <option value="MEDIUM">Medium</option>
              <option value="LOW">Low</option>
            </select>
          </div>
        </div>
      </div>

      {/* Complaints Data Table (Desktop) & Stacked Cards (Mobile) */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        {/* Mobile Card List */}
        <div className="md:hidden divide-y divide-slate-200">
          {loading ? (
            <div className="p-8 text-center text-xs text-slate-500">
              <RefreshCw className="w-5 h-5 animate-spin text-blue-900 mx-auto mb-2" />
              Loading complaints...
            </div>
          ) : complaints.length === 0 ? (
            <div className="p-10 text-center text-slate-500">
              <FileText className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              <p className="text-sm font-semibold text-slate-800">No grievances found</p>
              <p className="text-xs text-slate-500 mt-1">Try adjusting your search or filter criteria.</p>
            </div>
          ) : (
            complaints.map((item) => {
              const titleEn = typeof item.title === 'object' ? item.title?.en : item.title;
              const road = item.address?.road || 'Main Road';
              const area = item.address?.areaName || item.address?.suburb || 'Ward Jurisdiction';
              const isEscalated = item.isEscalated || item.severity === 'CRITICAL' || (item.reportCount || 1) >= 4;
              return (
                <div key={item._id} className={`p-4 space-y-3 ${isEscalated ? 'bg-red-50/60' : 'bg-white'}`}>
                  <div className="flex items-start gap-3">
                    <button
                      type="button"
                      onClick={() => handleOpenInspector(item)}
                      className="w-16 h-16 rounded-md overflow-hidden border border-slate-200 bg-slate-100 shrink-0 cursor-pointer"
                    >
                      <img src={item.imageUrl} alt="Evidence" className="w-full h-full object-cover" />
                    </button>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-[11px] font-semibold text-slate-700 tabular-nums">
                          #{String(item._id).slice(-6).toUpperCase()}
                        </span>
                        {getSeverityBadge(item.severity)}
                      </div>
                      <p className="font-semibold text-slate-900 text-sm leading-snug break-words">
                        {titleEn || 'Reported Defect'}
                      </p>
                      <p className="text-xs text-slate-600 flex items-center gap-1 truncate">
                        <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                        {road}, {area}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    {getStatusBadge(item.status)}
                    <span className="text-[11px] text-slate-500 tabular-nums">
                      {item.createdAt ? new Date(item.createdAt).toLocaleDateString() : 'Recent'}
                      {' · '}
                      {item.reportCount || 1} report{(item.reportCount || 1) === 1 ? '' : 's'}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <Link
                      to={`/admin/map?locate=${item._id}`}
                      className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-300"
                    >
                      <MapPin className="w-3.5 h-3.5" />
                      Locate
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleOpenInspector(item)}
                      className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md text-xs font-semibold text-white bg-blue-900 hover:bg-blue-800 cursor-pointer"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Inspect
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Desktop Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500 font-semibold">
              <tr>
                <th scope="col" className="py-3 px-4">Ticket ID &amp; Date</th>
                <th scope="col" className="py-3 px-3">Evidence</th>
                <th scope="col" className="py-3 px-4">Classification</th>
                <th scope="col" className="py-3 px-4">Location</th>
                <th scope="col" className="py-3 px-3">Reports</th>
                <th scope="col" className="py-3 px-3">Severity</th>
                <th scope="col" className="py-3 px-3">Status</th>
                <th scope="col" className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {loading ? (
                [...Array(6)].map((_, idx) => (
                  <tr key={idx}>
                    <td className="py-3.5 px-4"><div className="h-3.5 w-24 bg-slate-200 rounded mb-1" /><div className="h-2.5 w-16 bg-slate-100 rounded" /></td>
                    <td className="py-3.5 px-3"><div className="w-12 h-12 bg-slate-200 rounded-md" /></td>
                    <td className="py-3.5 px-4"><div className="h-3.5 w-36 bg-slate-200 rounded mb-1" /><div className="h-2.5 w-24 bg-slate-100 rounded" /></td>
                    <td className="py-3.5 px-4"><div className="h-3 w-28 bg-slate-200 rounded" /></td>
                    <td className="py-3.5 px-3"><div className="h-5 w-10 bg-slate-200 rounded" /></td>
                    <td className="py-3.5 px-3"><div className="h-5 w-16 bg-slate-200 rounded" /></td>
                    <td className="py-3.5 px-3"><div className="h-5 w-20 bg-slate-200 rounded" /></td>
                    <td className="py-3.5 px-4 text-right"><div className="h-7 w-24 bg-slate-200 rounded inline-block" /></td>
                  </tr>
                ))
              ) : complaints.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-14 text-center text-slate-500">
                    <div className="flex flex-col items-center justify-center gap-2 max-w-sm mx-auto">
                      <FileText className="w-8 h-8 text-slate-300" />
                      <span className="text-sm font-semibold text-slate-800">No grievances found matching criteria.</span>
                      <span className="text-xs text-slate-500">
                        {searchQuery || statusFilter !== 'All' || severityFilter !== 'All'
                          ? 'Try modifying your search query or filter selections.'
                          : 'No complaints have been reported yet in this jurisdiction.'}
                      </span>
                    </div>
                  </td>
                </tr>
              ) : (
                complaints.map((item) => {
                  const titleEn = typeof item.title === 'object' ? item.title?.en : item.title;
                  const titleHi = typeof item.title === 'object' ? item.title?.hi : '';
                  const road = item.address?.road || 'Main Road';
                  const area = item.address?.areaName || item.address?.suburb || 'Ward Jurisdiction';
                  const isEscalated = item.isEscalated || item.severity === 'CRITICAL' || (item.reportCount || 1) >= 4;
                  return (
                    <tr
                      key={item._id}
                      className={`${isEscalated ? 'bg-red-50/60 hover:bg-red-50' : 'hover:bg-slate-50'} transition-colors`}
                    >
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-xs font-semibold text-slate-900 tabular-nums">
                            #{String(item._id).slice(-6).toUpperCase()}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCopyId(item._id)}
                            title="Copy full Ticket ID"
                            className="p-1 rounded text-slate-400 hover:text-slate-700 cursor-pointer"
                          >
                            {copiedId === item._id ? (
                              <Check className="w-3.5 h-3.5 text-emerald-700" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                        <div className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5 tabular-nums">
                          <Calendar className="w-3 h-3 text-slate-400" />
                          <span>{item.createdAt ? new Date(item.createdAt).toLocaleDateString() : 'Recent'}</span>
                        </div>
                      </td>

                      <td className="py-3 px-3">
                        <div
                          className="relative w-12 h-12 rounded-md overflow-hidden border border-slate-200 bg-slate-100 shrink-0 cursor-pointer"
                          onMouseEnter={() => setHoveredImage({ url: item.imageUrl, title: titleEn })}
                          onMouseLeave={() => setHoveredImage(null)}
                          onClick={() => handleOpenInspector(item)}
                        >
                          <img
                            src={item.imageUrl}
                            alt="Evidence"
                            className="w-full h-full object-cover"
                          />
                        </div>
                      </td>

                      <td className="py-3 px-4 max-w-xs">
                        <p className="font-semibold text-slate-900 text-xs sm:text-sm line-clamp-1">
                          {titleEn || 'Reported Road Defect'}
                        </p>
                        {titleHi && (
                          <p className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">
                            {titleHi}
                          </p>
                        )}
                        <div className="flex flex-wrap items-center gap-1.5 mt-1">
                          <span className="text-[10px] text-slate-500 font-mono tabular-nums">
                            Coverage: {item.areaCoveragePct || 16.8}%
                          </span>
                          {item.isRecurrent && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                              <RefreshCw className="w-2.5 h-2.5" />
                              Recurring
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-3 px-4 max-w-xs">
                        <div className="flex items-start gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-slate-500 shrink-0 mt-0.5" />
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-slate-900 line-clamp-1">{road}</p>
                            <p className="text-[11px] text-slate-500 line-clamp-1">{area}</p>
                            {item.location?.coordinates && (
                              <Link
                                to={`/admin/map?locate=${item._id}`}
                                className="text-[10px] font-mono tabular-nums text-blue-900 hover:underline inline-flex items-center gap-1 mt-0.5"
                              >
                                <span>{item.location.coordinates[1].toFixed(4)}, {item.location.coordinates[0].toFixed(4)}</span>
                                <ExternalLink className="w-2.5 h-2.5" />
                              </Link>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold tabular-nums border ${
                            (item.reportCount || 1) >= 4
                              ? 'bg-red-50 text-red-800 border-red-200'
                              : 'bg-slate-100 text-slate-700 border-slate-200'
                          }`}
                        >
                          <Users className="w-3 h-3" />
                          {item.reportCount || 1}
                        </span>
                        {(item.reportCount || 1) >= 4 && (
                          <span className="text-[10px] text-red-700 font-semibold block mt-0.5">
                            Escalated
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap">
                        {getSeverityBadge(item.severity)}
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap">
                        {getStatusBadge(item.status)}
                      </td>

                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <Link
                            to={`/admin/map?locate=${item._id}`}
                            className="min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-300"
                            title="Locate on Map"
                          >
                            <MapPin className="w-3.5 h-3.5" />
                            <span>Locate</span>
                          </Link>
                          <button
                            type="button"
                            onClick={() => handleOpenInspector(item)}
                            className="min-h-[34px] inline-flex items-center gap-1 px-3 py-1.5 rounded-md text-xs font-semibold text-white bg-blue-900 hover:bg-blue-800 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Inspect</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        {totalPages > 1 && (
          <div className="px-4 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
            <span className="text-xs text-slate-600 font-medium tabular-nums">
              Page {page} of {totalPages}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Floating Hover Image Preview Card */}
      {hoveredImage && (
        <div className="fixed bottom-6 left-6 z-50 pointer-events-none bg-white border border-slate-300 rounded-lg overflow-hidden max-w-xs hidden lg:block">
          <img
            src={hoveredImage.url}
            alt="Inspection Preview"
            className="w-72 h-48 object-cover"
          />
          <div className="p-2.5 bg-slate-900 text-white text-xs truncate font-medium">
            {hoveredImage.title || 'Visual Evidence'}
          </div>
        </div>
      )}

      {/* Inspector Modal */}
      {isInspectorOpen && selectedComplaint && (
        <InspectorModal
          complaint={selectedComplaint}
          isOpen={isInspectorOpen}
          onClose={() => setIsInspectorOpen(false)}
          onStatusUpdated={handleStatusUpdated}
        />
      )}
    </div>
  );
};

export default ComplaintsTable;
