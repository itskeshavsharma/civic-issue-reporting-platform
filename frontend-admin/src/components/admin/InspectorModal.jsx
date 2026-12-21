import React, { useState, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  X,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Upload,
  Loader2,
  FileCheck2,
  MapPin,
  Calendar,
  Users,
  Eye,
  Shield,
  ShieldAlert,
  Flame,
  RefreshCw,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { civicApi } from '../../services/api';

const InspectorModal = ({ complaint, isOpen, onClose, onStatusUpdated }) => {
  if (!isOpen || !complaint) return null;

  const { userRole, isFieldOfficer, isSuperAdmin, isManagingOfficer, isWardOfficer } = useAuth();
  const canChangeSeverity = isSuperAdmin || isManagingOfficer || isWardOfficer;
  const isFieldRole = isFieldOfficer || isSuperAdmin;

  const [selectedStatus, setSelectedStatus] = useState(complaint.status || 'Pending');
  const [selectedSeverity, setSelectedSeverity] = useState(complaint.severity || 'MEDIUM');
  const [officialRemark, setOfficialRemark] = useState('');
  const [proofFile, setProofFile] = useState(null);
  const [proofPreviewUrl, setProofPreviewUrl] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const canvasRef = useRef(null);
  const imageRef = useRef(null);
  const fileInputRef = useRef(null);

  // Initialize or reset form state when complaint changes
  useEffect(() => {
    setSelectedStatus(complaint.status || 'Pending');
    setSelectedSeverity(complaint.severity || 'MEDIUM');
    setOfficialRemark(
      complaint.status === 'Under Working'
        ? complaint.workInProgress?.officialRemark || ''
        : complaint.status === 'Resolved'
        ? complaint.resolutionProof?.officialRemark || ''
        : ''
    );
    setProofFile(null);
    setProofPreviewUrl(null);
    setErrorMessage('');
    setSuccessMessage('');
  }, [complaint]);

  // Clean up object URLs to avoid memory leaks
  useEffect(() => {
    return () => {
      if (proofPreviewUrl) {
        URL.revokeObjectURL(proofPreviewUrl);
      }
    };
  }, [proofPreviewUrl]);

  // Handle proof file selection
  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 10 * 1024 * 1024) {
        setErrorMessage('Proof image size must be under 10MB.');
        return;
      }
      setProofFile(file);
      setProofPreviewUrl(URL.createObjectURL(file));
      setErrorMessage('');
    }
  };

  // Draw Florence-2 bounding box over citizen photo using HTML5 Canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const img = imageRef.current;

    const renderBox = () => {
      if (!img || !img.naturalWidth || !img.naturalHeight) return;

      canvas.width = img.clientWidth || img.width;
      canvas.height = img.clientHeight || img.height;

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const bbox = complaint.boundingBox;
      if (Array.isArray(bbox) && bbox.length === 4) {
        let [x1, y1, x2, y2] = bbox;

        const isFlorenceNormalized = x2 <= 1000 && y2 <= 1000 && (img.naturalWidth > 1000 || img.naturalHeight > 1000);
        const normBaseX = isFlorenceNormalized ? 1000 : img.naturalWidth;
        const normBaseY = isFlorenceNormalized ? 1000 : img.naturalHeight;

        const scaleX = canvas.width / normBaseX;
        const scaleY = canvas.height / normBaseY;

        const bx = Math.max(0, x1 * scaleX);
        const by = Math.max(0, y1 * scaleY);
        const bw = Math.min(canvas.width - bx, (x2 - x1) * scaleX);
        const bh = Math.min(canvas.height - by, (y2 - y1) * scaleY);

        if (bw > 2 && bh > 2) {
          ctx.strokeStyle = '#ef4444'; // Red-500
          ctx.lineWidth = 3;
          ctx.strokeRect(bx, by, bw, bh);

          ctx.fillStyle = 'rgba(239, 68, 68, 0.22)';
          ctx.fillRect(bx, by, bw, bh);

          const label = `Florence-2 Defect [${complaint.severity || 'SEV'}]`;
          ctx.font = 'bold 11px JetBrains Mono, monospace, sans-serif';
          const textMetrics = ctx.measureText(label);
          const textWidth = textMetrics.width;
          const labelHeight = 20;
          const labelY = by >= 22 ? by - 20 : by;

          ctx.fillStyle = '#ef4444';
          ctx.fillRect(bx, labelY, textWidth + 14, labelHeight);

          ctx.fillStyle = '#ffffff';
          ctx.fillText(label, bx + 7, labelY + 14);
        }
      }
    };

    if (img) {
      if (img.complete) {
        renderBox();
      } else {
        img.onload = renderBox;
      }
    }

    window.addEventListener('resize', renderBox);
    return () => window.removeEventListener('resize', renderBox);
  }, [complaint.imageUrl, complaint.boundingBox]);

  // Form Submission
  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');

    const complaintId = complaint._id || complaint.id;
    if (!complaintId) {
      setErrorMessage('Missing complaint identifier.');
      return;
    }

    setIsSubmitting(true);
    try {
      let updatedComplaint = { ...complaint };

      // Case A: Managing Officer or Ward Officer (Role-Restricted: Cannot set In Progress / Resolved)
      if (isManagingOfficer || isWardOfficer) {
        // 1. Update severity if changed
        if (selectedSeverity && selectedSeverity !== complaint.severity) {
          const sevRes = await civicApi.updateSeverity(complaintId, {
            severity: selectedSeverity,
            remark: officialRemark.trim(),
          });
          if (sevRes.complaint) updatedComplaint = sevRes.complaint;
        }

        // 2. Attach inspection note if provided
        if (officialRemark.trim()) {
          const noteRes = await civicApi.updateComplaintStatus(complaintId, {
            officialRemark: officialRemark.trim(),
            severity: selectedSeverity,
          });
          if (noteRes.complaint) updatedComplaint = noteRes.complaint;
        }

        if (onStatusUpdated) {
          onStatusUpdated(updatedComplaint);
        }
        onClose();
        return;
      }

      // Case B: Field Officer or Super Admin (Authorized to transition to Working/Resolved)
      const response = await civicApi.updateComplaintStatus(complaintId, {
        status: selectedStatus,
        proofImage: proofFile,
        officialRemark: officialRemark.trim(),
        severity: selectedSeverity,
      });

      if (onStatusUpdated) {
        onStatusUpdated(response.complaint || { ...complaint, status: selectedStatus, severity: selectedSeverity });
      }
      onClose();
    } catch (err) {
      console.error('[InspectorModal Error]:', err);
      setErrorMessage(err.response?.data?.message || err.message || 'Failed to update complaint status.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'Submitted':
        return <span className="bg-blue-50 text-blue-900 border border-blue-200 text-[11px] px-2 py-0.5 rounded font-semibold inline-flex items-center gap-1">Submitted</span>;
      case 'Assigned to Ward':
        return <span className="bg-slate-100 text-slate-800 border border-slate-300 text-[11px] px-2 py-0.5 rounded font-semibold inline-flex items-center gap-1">Assigned to Ward</span>;
      case 'Assigned':
        return <span className="bg-blue-50 text-blue-900 border border-blue-200 text-[11px] px-2 py-0.5 rounded font-semibold inline-flex items-center gap-1">Assigned to Crew</span>;
      case 'In Progress':
      case 'Under Working':
        return <span className="bg-blue-50 text-blue-800 border border-blue-200 text-[11px] px-2 py-0.5 rounded font-semibold inline-flex items-center gap-1"><AlertTriangle className="w-3 h-3" /> {status}</span>;
      case 'Reopened':
        return <span className="bg-red-50 text-red-800 border border-red-200 text-[11px] px-2 py-0.5 rounded font-semibold inline-flex items-center gap-1">Reopened</span>;
      case 'Pending':
        return <span className="bg-amber-50 text-amber-800 border border-amber-200 text-[11px] px-2 py-0.5 rounded font-semibold inline-flex items-center gap-1"><Clock className="w-3 h-3" /> Pending</span>;
      case 'Resolved':
      case 'Closed':
        return <span className="bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] px-2 py-0.5 rounded font-semibold inline-flex items-center gap-1"><CheckCircle2 className="w-3 h-3" /> {status}</span>;
      default:
        return <span className="bg-slate-100 text-slate-800 border border-slate-200 text-[11px] px-2 py-0.5 rounded font-semibold">{status}</span>;
    }
  };

  const getSeverityBadge = (sev) => {
    switch (sev) {
      case 'CRITICAL':
        return <span className="bg-red-50 text-red-800 border border-red-200 text-[11px] px-2 py-0.5 rounded font-mono font-semibold">CRITICAL</span>;
      case 'HIGH':
        return <span className="bg-amber-50 text-amber-800 border border-amber-200 text-[11px] px-2 py-0.5 rounded font-mono font-semibold">HIGH</span>;
      case 'MEDIUM':
        return <span className="bg-blue-50 text-blue-900 border border-blue-200 text-[11px] px-2 py-0.5 rounded font-mono font-semibold">MEDIUM</span>;
      default:
        return <span className="bg-slate-100 text-slate-700 border border-slate-200 text-[11px] px-2 py-0.5 rounded font-mono font-semibold">LOW</span>;
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 font-sans">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-900/60"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Modal Dialog */}
      <div className="relative bg-white border border-slate-200 rounded-lg w-full max-w-4xl max-h-[92vh] flex flex-col z-10 overflow-hidden text-slate-900">
        {/* Modal Header */}
        <div className="px-4 sm:px-6 py-3.5 border-b border-slate-200 bg-white flex flex-wrap items-start sm:items-center justify-between gap-3 shrink-0">
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-md bg-slate-100 border border-slate-200 flex items-center justify-center text-blue-900 shrink-0">
              <FileCheck2 className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm sm:text-base font-bold text-slate-900 tracking-tight">
                  Ticket Inspector
                </h2>
                <span className="font-mono text-[11px] tabular-nums text-slate-700 bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200 font-semibold break-all">
                  #{String(complaint._id).slice(-8).toUpperCase()}
                </span>
              </div>
              <p className="text-xs text-slate-500 flex items-center gap-1.5 mt-0.5 truncate">
                <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span className="truncate">{complaint.address?.road || 'Roadway'}, {complaint.address?.areaName || 'Ward Area'}</span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Link
              to={`/admin/map?locate=${complaint._id}`}
              onClick={onClose}
              className="min-h-[36px] inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold text-blue-900 bg-white hover:bg-slate-50 border border-slate-300"
              title="Locate pin on Live GIS Map"
            >
              <MapPin className="w-3.5 h-3.5" />
              <span>Map</span>
            </Link>
            {getStatusBadge(complaint.status)}
            <button
              type="button"
              onClick={onClose}
              className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
              aria-label="Close modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          {errorMessage && (
            <div className="p-3 rounded-md bg-red-50 border border-red-200 flex items-start gap-2.5 text-red-800 text-xs sm:text-sm font-medium">
              <AlertTriangle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Top Section */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 flex flex-col">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                  <Eye className="w-4 h-4 text-blue-900" />
                  Florence-2 Evidence
                </span>
                <span className="text-[11px] font-mono tabular-nums text-red-800 bg-red-50 px-2 py-0.5 rounded border border-red-200 font-semibold">
                  Damage: {complaint.areaCoveragePct || 16.8}%
                </span>
              </div>

              <div className="relative w-full bg-slate-100 rounded-md overflow-hidden border border-slate-200 flex items-center justify-center">
                <img
                  ref={imageRef}
                  src={complaint.imageUrl}
                  alt={complaint.title?.en || 'Citizen report visual evidence'}
                  crossOrigin="anonymous"
                  className="w-full h-auto max-h-[340px] object-contain block"
                />
                <canvas
                  ref={canvasRef}
                  className="absolute inset-0 w-full h-full pointer-events-none"
                />
              </div>

              <div className="mt-2 flex flex-wrap items-center justify-between gap-1 text-[11px] text-slate-500">
                <span>Bounding box overlay</span>
                <span className="font-mono tabular-nums text-slate-600">
                  [{complaint.boundingBox?.join(', ') || 'N/A'}]
                </span>
              </div>
            </div>

            <div className="lg:col-span-5 flex flex-col justify-between space-y-4 bg-slate-50 p-4 rounded-md border border-slate-200">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-slate-500 uppercase tracking-wider">
                    Severity &amp; Backing
                  </span>
                  {getSeverityBadge(complaint.severity)}
                </div>

                <div>
                  <h3 className="text-sm font-semibold text-slate-900 leading-snug break-words">
                    {complaint.title?.en || 'Civic Issue'}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5 break-words">
                    {complaint.title?.hi || ''}
                  </p>
                </div>

                <div className="space-y-2 text-xs text-slate-700 pt-2 border-t border-slate-200">
                  <div className="flex items-start gap-2">
                    <MapPin className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900">{complaint.address?.road || 'Roadway'}</p>
                      <p className="text-slate-500 text-[11px]">{complaint.address?.areaName}, {complaint.address?.city}</p>
                      {complaint.location?.coordinates && (
                        <Link
                          to={`/admin/map?locate=${complaint._id}`}
                          onClick={onClose}
                          className="text-[11px] font-mono tabular-nums text-blue-900 hover:underline inline-flex items-center gap-1 mt-1 font-medium"
                        >
                          <span>GPS: {complaint.location.coordinates[1].toFixed(5)}, {complaint.location.coordinates[0].toFixed(5)}</span>
                        </Link>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4 text-slate-500 shrink-0" />
                    <span className="tabular-nums">
                      Reported by <strong className="text-slate-900">{complaint.reportCount || 1}</strong> citizen(s)
                      {complaint.reportCount > 3 && (
                        <span className="ml-1 text-red-700 font-semibold">(Escalated)</span>
                      )}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <Shield className="w-4 h-4 text-emerald-700 shrink-0" />
                    <span className="text-[11px]">
                      Reporter: <strong className="text-slate-900">Protected Citizen Identity</strong>
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
                    <span className="text-slate-500 text-[11px] tabular-nums">
                      Filed {new Date(complaint.createdAt).toLocaleDateString()} at {new Date(complaint.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>

                  {complaint.isRecurrent && (
                    <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-md text-xs text-amber-900 flex items-start gap-2 mt-1">
                      <RefreshCw className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                      <div>
                        <strong className="block font-semibold">Recurring Defect</strong>
                        <span>Reoccurred at a previously resolved location.</span>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {(complaint.workInProgress?.imageUrl || complaint.resolutionProof?.imageUrl) && (
                <div className="pt-3 border-t border-slate-200">
                  <span className="text-[11px] font-medium uppercase tracking-wider text-slate-500 block mb-2">
                    Verification Proof
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    {complaint.workInProgress?.imageUrl && (
                      <div className="rounded-md overflow-hidden border border-slate-200 bg-white">
                        <img src={complaint.workInProgress.imageUrl} alt="On-site crew" className="w-full h-16 object-cover" />
                      </div>
                    )}
                    {complaint.resolutionProof?.imageUrl && (
                      <div className="rounded-md overflow-hidden border border-emerald-300 bg-white">
                        <img src={complaint.resolutionProof.imageUrl} alt="Resolved proof" className="w-full h-16 object-cover" />
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Bottom Section: Action Workflow Form */}
          <form onSubmit={handleSubmit} className="bg-slate-50 border border-slate-200 rounded-md p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-900 flex items-center gap-2">
                <FileCheck2 className="w-4 h-4 text-blue-900" />
                Triage &amp; Action Workflow
              </span>
              <span className="text-[11px] text-slate-500">
                Update status or inspection notes
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {(!isFieldRole) ? (
                <>
                  <div>
                    <label className="block text-xs font-medium uppercase tracking-wider text-slate-700 mb-1.5">
                      Adjust Priority / Severity
                    </label>
                    <select
                      value={selectedSeverity}
                      onChange={(e) => setSelectedSeverity(e.target.value)}
                      className="w-full min-h-[42px] bg-white border border-slate-300 rounded-md px-3 py-2 text-sm text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900"
                    >
                      <option value="LOW">LOW Priority</option>
                      <option value="MEDIUM">MEDIUM Priority</option>
                      <option value="HIGH">HIGH Priority</option>
                      <option value="CRITICAL">CRITICAL Hazard (Escalated)</option>
                    </select>
                  </div>

                  <div className="p-3 bg-amber-50 border border-amber-200 rounded-md text-xs text-amber-900 flex items-start gap-2">
                    <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                    <div>
                      <strong className="block font-semibold">Segregation Policy</strong>
                      Only assigned Field Officers can move tickets to In Progress or Resolved with on-site proof.
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <label className="block text-xs font-medium uppercase tracking-wider text-slate-700 mb-1.5">
                      Update Status
                    </label>
                    <select
                      value={selectedStatus}
                      onChange={(e) => setSelectedStatus(e.target.value)}
                      className="w-full min-h-[42px] bg-white border border-slate-300 rounded-md px-3 py-2 text-sm text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900"
                    >
                      <option value="Pending">Pending (Queue for Inspection)</option>
                      <option value="Under Working">Under Working (Crew On-Site)</option>
                      <option value="Resolved">Resolved (Complete)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium uppercase tracking-wider text-slate-700 mb-1.5">
                      Proof Photo (Optional)
                    </label>

                    <div className="flex items-center gap-2.5">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handleFileChange}
                        className="hidden"
                        id="proof-upload-input"
                      />
                      <label
                        htmlFor="proof-upload-input"
                        className="flex-1 min-h-[42px] flex items-center justify-center gap-2 px-3 py-2 bg-white border border-dashed border-slate-300 hover:border-blue-900 rounded-md cursor-pointer text-xs font-semibold text-slate-700"
                      >
                        <Upload className="w-4 h-4 text-blue-900" />
                        <span className="truncate">
                          {proofFile ? proofFile.name : 'Choose photo...'}
                        </span>
                      </label>

                      {proofPreviewUrl && (
                        <div className="relative w-11 h-11 rounded-md overflow-hidden border border-slate-300 shrink-0">
                          <img src={proofPreviewUrl} alt="Proof preview" className="w-full h-full object-cover" />
                          <button
                            type="button"
                            onClick={() => {
                              setProofFile(null);
                              setProofPreviewUrl(null);
                              if (fileInputRef.current) fileInputRef.current.value = '';
                            }}
                            className="absolute inset-0 bg-red-700/80 text-white flex items-center justify-center opacity-0 hover:opacity-100 cursor-pointer"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium uppercase tracking-wider text-slate-700 mb-1.5">
                Official Municipal Remarks
              </label>
              <textarea
                rows={3}
                value={officialRemark}
                onChange={(e) => setOfficialRemark(e.target.value)}
                placeholder="e.g. Bitumen patch completed by PWD team 4, road open for traffic."
                className="w-full bg-white border border-slate-300 rounded-md px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900"
              />
            </div>

            <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                className="min-h-[42px] px-4 py-2 rounded-md text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="min-h-[42px] flex items-center justify-center gap-2 px-5 py-2 rounded-md text-xs font-semibold text-white bg-blue-900 hover:bg-blue-800 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-white" />
                    <span>Saving...</span>
                  </>
                ) : !isFieldRole ? (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Save Priority &amp; Note</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Update Complaint Status</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default InspectorModal;
