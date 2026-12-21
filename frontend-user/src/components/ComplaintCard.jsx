import React, { useState } from 'react';
import {
  MapPin,
  Clock,
  Hash,
  CheckCircle2,
  AlertTriangle,
  Wrench,
  ChevronRight,
  Layers,
  ShieldCheck,
  SlidersHorizontal,
  RefreshCw,
} from 'lucide-react';
import BoundingBoxCanvas from './BoundingBoxCanvas';

const getSeverityBadge = (severity) => {
  switch (severity?.toUpperCase()) {
    case 'CRITICAL':
      return 'bg-red-50 text-red-800 border-red-200';
    case 'HIGH':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    case 'LOW':
      return 'bg-slate-100 text-slate-700 border-slate-200';
    case 'MEDIUM':
    default:
      return 'bg-blue-50 text-blue-900 border-blue-200';
  }
};

const ComplaintCard = ({ complaint, onViewDetails }) => {
  const [showProofComparison, setShowProofComparison] = useState(false);
  const rawStatus = complaint.rawStatus || 'Pending';

  const hasBoundingBox =
    Array.isArray(complaint.boundingBox) &&
    complaint.boundingBox.some((v) => v > 0);

  const workInProgress = complaint.workInProgress || {};
  const resolutionProof = complaint.resolutionProof || {};

  return (
    <div className="bg-white rounded-lg border border-slate-200 overflow-hidden flex flex-col">
      {/* Header */}
      <div className="p-4 border-b border-slate-200">
        <div className="flex items-start justify-between gap-2 mb-2">
          <div className="min-w-0">
            <h3 className="font-semibold text-slate-900 text-sm sm:text-base leading-snug break-words">
              {complaint.title}
            </h3>
            {complaint.titleHi && (
              <p className="text-xs text-slate-500 mt-0.5 break-words">{complaint.titleHi}</p>
            )}
          </div>

          <span
            className={`inline-flex items-center px-2.5 py-0.5 rounded text-[11px] font-semibold border shrink-0 ${
              rawStatus === 'Resolved' || rawStatus === 'Closed'
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : rawStatus === 'Under Working' || rawStatus === 'In Progress'
                ? 'bg-blue-50 text-blue-900 border-blue-200'
                : rawStatus === 'Reopened'
                ? 'bg-red-50 text-red-800 border-red-200'
                : 'bg-amber-50 text-amber-800 border-amber-200'
            }`}
          >
            {rawStatus === 'Resolved'
              ? 'Resolved'
              : rawStatus === 'Closed'
              ? 'Closed'
              : rawStatus === 'Under Working' || rawStatus === 'In Progress'
              ? 'In Progress'
              : rawStatus === 'Reopened'
              ? 'Reopened'
              : 'Pending'}
          </span>
        </div>

        {/* Metadata row */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
          <span className="flex items-center gap-1 min-w-0">
            <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span className="truncate max-w-[210px]">{complaint.location}</span>
          </span>
          <span className="flex items-center gap-1 tabular-nums">
            <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            {complaint.date}
          </span>
          <span className="flex items-center gap-0.5 font-mono text-[11px] tabular-nums text-slate-500">
            <Hash className="w-3 h-3" />
            {String(complaint.id).slice(-8).toUpperCase()}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 mt-2.5">
          <span
            className={`text-[10px] font-semibold px-2 py-0.5 rounded border uppercase tracking-wider ${getSeverityBadge(
              complaint.severity
            )}`}
          >
            {complaint.severity}
          </span>

          {complaint.reportCount > 1 && (
            <span className="text-[10px] font-semibold text-amber-800 bg-amber-50 px-2 py-0.5 rounded border border-amber-200 inline-flex items-center gap-1 tabular-nums">
              <Layers className="w-3 h-3" />
              {complaint.reportCount} reports
            </span>
          )}

          {complaint.isRecurrent && (
            <span className="text-[10px] font-semibold text-red-800 bg-red-50 px-2 py-0.5 rounded border border-red-200 inline-flex items-center gap-1">
              <RefreshCw className="w-3 h-3" />
              Recurring
            </span>
          )}
        </div>
      </div>

      {/* Body */}
      <div className="p-4 flex-1 flex flex-col justify-between gap-3.5">
        {/* Pending / Submitted / Assigned */}
        {(rawStatus === 'Pending' || rawStatus === 'Submitted' || rawStatus === 'Assigned' || rawStatus === 'Assigned to Ward' || rawStatus === 'Reopened') && (
          <div className="space-y-3">
            <div className="flex items-start gap-2 p-2.5 rounded-md bg-amber-50 border border-amber-200 text-amber-900 text-xs">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <span>Under review by the municipal team. Updates appear automatically.</span>
            </div>

            <div className="rounded-md overflow-hidden bg-slate-100 border border-slate-200 relative aspect-video max-h-56">
              {hasBoundingBox ? (
                <BoundingBoxCanvas imageUrl={complaint.image} boundingBox={complaint.boundingBox} />
              ) : (
                <img src={complaint.image} alt={complaint.title} className="w-full h-full object-cover" />
              )}
              <span className="absolute top-2 left-2 bg-slate-900/75 text-white text-[10px] font-medium px-2 py-0.5 rounded">
                Reported Photo
              </span>
            </div>
          </div>
        )}

        {/* Under Working / In Progress */}
        {(rawStatus === 'Under Working' || rawStatus === 'In Progress') && (
          <div className="space-y-3">
            {/* Scrollable horizontal stepper on small screens */}
            <div className="bg-slate-50 p-3 rounded-md border border-slate-200 overflow-x-auto">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 mb-2">
                Progress Timeline
              </p>
              <div className="flex items-center min-w-[280px] text-[10px] font-medium text-slate-600">
                <div className="flex flex-col items-center gap-1 shrink-0">
                  <div className="w-5 h-5 rounded-full bg-emerald-700 text-white flex items-center justify-center">
                    <CheckCircle2 className="w-3 h-3" />
                  </div>
                  <span className="text-emerald-800 whitespace-nowrap">Reported</span>
                </div>
                <div className="flex-1 h-px bg-emerald-600 mx-1.5 mb-4" />
                <div className="flex flex-col items-center gap-1 shrink-0">
                  <div className="w-5 h-5 rounded-full bg-emerald-700 text-white flex items-center justify-center">
                    <CheckCircle2 className="w-3 h-3" />
                  </div>
                  <span className="text-emerald-800 whitespace-nowrap">Assigned</span>
                </div>
                <div className="flex-1 h-px bg-blue-900 mx-1.5 mb-4" />
                <div className="flex flex-col items-center gap-1 shrink-0">
                  <div className="w-5 h-5 rounded-full bg-blue-900 text-white flex items-center justify-center">
                    <Wrench className="w-3 h-3" />
                  </div>
                  <span className="text-blue-900 font-semibold whitespace-nowrap">In Progress</span>
                </div>
                <div className="flex-1 h-px bg-slate-300 mx-1.5 mb-4" />
                <div className="flex flex-col items-center gap-1 shrink-0">
                  <div className="w-5 h-5 rounded-full bg-slate-200 text-slate-500 flex items-center justify-center">
                    <CheckCircle2 className="w-3 h-3" />
                  </div>
                  <span className="text-slate-400 whitespace-nowrap">Resolved</span>
                </div>
              </div>
            </div>

            {workInProgress.officialRemark && (
              <div className="p-2.5 bg-slate-50 border-l-2 border-blue-900 rounded-r-md text-xs text-slate-700 break-words">
                <span className="font-semibold text-slate-900 block mb-0.5">Officer Note:</span>
                {workInProgress.officialRemark}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              <div className="rounded-md overflow-hidden bg-slate-100 border border-slate-200 relative aspect-video">
                <img src={complaint.image} alt="Reported issue" className="w-full h-full object-cover" />
                <span className="absolute top-2 left-2 bg-slate-900/75 text-white text-[10px] font-medium px-2 py-0.5 rounded">
                  Before
                </span>
              </div>

              {workInProgress.imageUrl ? (
                <div className="rounded-md overflow-hidden bg-slate-100 border border-blue-200 relative aspect-video">
                  <img src={workInProgress.imageUrl} alt="Work in progress" className="w-full h-full object-cover" />
                  <span className="absolute top-2 left-2 bg-blue-900 text-white text-[10px] font-medium px-2 py-0.5 rounded">
                    On-site
                  </span>
                </div>
              ) : (
                <div className="rounded-md bg-slate-50 border border-dashed border-slate-300 flex flex-col items-center justify-center p-4 text-center aspect-video">
                  <Wrench className="w-5 h-5 text-slate-400 mb-1" />
                  <p className="text-xs font-medium text-slate-600">Crew Assigned</p>
                  <p className="text-[11px] text-slate-400">On-site photo pending</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Resolved / Closed */}
        {(rawStatus === 'Resolved' || rawStatus === 'Closed') && (
          <div className="space-y-3">
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-md flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
              <div className="flex-1 text-xs min-w-0">
                <p className="font-semibold text-emerald-900">Verified &amp; Resolved</p>
                <p className="text-emerald-800 mt-0.5 break-words">
                  {resolutionProof.officialRemark || 'Hazard resolved and verified on-site.'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowProofComparison((v) => !v)}
              className="w-full min-h-[40px] py-2 px-3 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-blue-900" />
              {showProofComparison ? 'Hide Before / After Comparison' : 'Compare Before & After Photos'}
            </button>

            {showProofComparison ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 block">
                    Before (Reported)
                  </span>
                  <div className="rounded-md overflow-hidden bg-slate-100 border border-slate-200 aspect-video">
                    {hasBoundingBox ? (
                      <BoundingBoxCanvas imageUrl={complaint.image} boundingBox={complaint.boundingBox} />
                    ) : (
                      <img src={complaint.image} alt="Before fix" className="w-full h-full object-cover" />
                    )}
                  </div>
                </div>
                <div className="space-y-1">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-800 block">
                    After (Resolved)
                  </span>
                  <div className="rounded-md overflow-hidden bg-slate-100 border border-emerald-200 aspect-video">
                    {resolutionProof.imageUrl ? (
                      <img src={resolutionProof.imageUrl} alt="After fix" className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-emerald-50 text-emerald-800 text-xs font-medium">
                        Verified on site
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-md overflow-hidden bg-slate-100 border border-slate-200 relative aspect-video max-h-48">
                <img
                  src={resolutionProof.imageUrl || complaint.image}
                  alt={complaint.title}
                  className="w-full h-full object-cover"
                />
                <span className="absolute top-2 left-2 bg-emerald-800 text-white text-[10px] font-medium px-2 py-0.5 rounded">
                  Resolved
                </span>
              </div>
            )}
          </div>
        )}

        {/* Footer */}
        <div className="pt-3 border-t border-slate-200 flex items-center justify-between gap-2">
          <p className="text-xs text-slate-500 line-clamp-1 min-w-0">{complaint.description}</p>
          <button
            type="button"
            onClick={() => onViewDetails(complaint)}
            className="min-h-[36px] inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-blue-900 hover:bg-blue-800 text-white text-xs font-semibold transition-colors shrink-0 cursor-pointer"
          >
            Details
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};

export default ComplaintCard;
