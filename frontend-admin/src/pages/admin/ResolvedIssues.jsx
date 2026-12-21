import React, { useState, useEffect } from 'react';
import {
  CheckCircle2,
  MapPin,
  Calendar,
  Clock,
  Search,
  RefreshCw,
  ExternalLink,
  ShieldCheck,
  ChevronDown,
  Layers,
  X,
  FileText,
  AlertCircle,
  Eye,
} from 'lucide-react';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useAuth } from '../../context/AuthContext';
import { civicApi } from '../../services/api';

// Custom green marker pin for resolved issues
const resolvedPinIcon = L.divIcon({
  html: `
    <div style="transform: translate(-50%, -100%); cursor: pointer;">
      <svg width="34" height="46" viewBox="0 0 38 50" fill="none" style="filter: drop-shadow(0 2px 6px rgba(0,0,0,0.35));">
        <path d="M19 0C8.50659 0 0 8.50659 0 19C0 33.25 19 50 19 50C19 50 38 33.25 38 19C38 8.50659 29.4934 0 19 0Z" fill="#10B981"/>
        <circle cx="19" cy="19" r="8" fill="white"/>
      </svg>
    </div>
  `,
  className: 'civic-resolved-pin',
  iconSize: [34, 46],
  iconAnchor: [17, 46],
});

const ResolvedIssues = () => {
  const { isSuperAdmin, selectedWard, officerProfile } = useAuth();

  const [complaints, setComplaints] = useState([]);
  const [groupedByArea, setGroupedByArea] = useState({});
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeAreaTab, setActiveAreaTab] = useState('All');
  const [selectedMapComplaint, setSelectedMapComplaint] = useState(null);

  // Load resolved complaints from live backend API
  const fetchResolved = async () => {
    setLoading(true);
    try {
      const params = {};
      if (!isSuperAdmin) {
        params.areaName = officerProfile?.assignedWard || selectedWard;
      } else if (activeAreaTab !== 'All') {
        params.areaName = activeAreaTab;
      }
      if (searchQuery.trim()) {
        params.search = searchQuery.trim();
      }

      const res = await civicApi.getResolvedComplaints(params);
      const list = res.complaints || [];
      setComplaints(list);
      setGroupedByArea(res.groupedByArea || {});
    } catch (err) {
      console.error('[ResolvedIssues] Error fetching archive:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchResolved();
  }, [activeAreaTab, selectedWard]);

  useEffect(() => {
    if (!selectedMapComplaint) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [selectedMapComplaint]);

  // Unique area list for tabs
  const areaNames = Object.keys(groupedByArea);

  // Filter complaints based on activeAreaTab and searchQuery
  const displayedComplaints = complaints.filter((c) => {
    if (activeAreaTab !== 'All') {
      const cArea = c.address?.areaName || c.address?.suburb || c.address?.city || 'General Area';
      if (cArea.toLowerCase() !== activeAreaTab.toLowerCase()) return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const title = (c.title?.en || c.title || '').toLowerCase();
      const road = (c.address?.road || '').toLowerCase();
      const area = (c.address?.areaName || '').toLowerCase();
      const remark = (c.resolutionProof?.officialRemark || '').toLowerCase();
      const id = (c._id || '').toLowerCase();
      return title.includes(q) || road.includes(q) || area.includes(q) || remark.includes(q) || id.includes(q);
    }
    return true;
  });

  return (
    <div className="space-y-5 max-w-7xl mx-auto pb-12">
      {/* Page Title & Control Header */}
      <div className="bg-white rounded-lg border border-slate-200 p-4 sm:p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="flex items-start gap-3 min-w-0">
          <span className="p-2 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <span className="text-[11px] font-medium uppercase tracking-wider text-slate-500 block">
              Verified Records
            </span>
            <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">
              Resolved Issues Archive
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Before and after photographic resolution proofs across municipal wards
            </p>
          </div>
        </div>

        {/* Search & Actions */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
          <div className="relative flex-1 sm:min-w-[240px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Search title, road, or remarks..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && fetchResolved()}
              className="w-full min-h-[40px] pl-9 pr-3 py-2 text-xs sm:text-sm rounded-md border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900"
            />
          </div>

          <button
            type="button"
            onClick={fetchResolved}
            disabled={loading}
            className="min-h-[40px] flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 cursor-pointer shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Area-Wise Filter Tabs */}
      {isSuperAdmin && areaNames.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setActiveAreaTab('All')}
            className={`min-h-[36px] px-3 py-1.5 rounded-md text-xs font-semibold shrink-0 cursor-pointer border ${
              activeAreaTab === 'All'
                ? 'bg-blue-900 text-white border-blue-900'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            All Areas ({complaints.length})
          </button>
          {areaNames.map((area) => (
            <button
              key={area}
              type="button"
              onClick={() => setActiveAreaTab(area)}
              className={`min-h-[36px] px-3 py-1.5 rounded-md text-xs font-semibold shrink-0 cursor-pointer border ${
                activeAreaTab === area
                  ? 'bg-blue-900 text-white border-blue-900'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              {area} ({groupedByArea[area]?.length || 0})
            </button>
          ))}
        </div>
      )}

      {/* Main Complaints List */}
      {loading ? (
        <div className="bg-white rounded-lg border border-slate-200 p-10 sm:p-12 text-center">
          <RefreshCw className="w-7 h-7 text-blue-900 animate-spin mx-auto mb-3" />
          <p className="text-sm font-medium text-slate-700">Loading resolved archive records...</p>
        </div>
      ) : displayedComplaints.length === 0 ? (
        <div className="bg-white rounded-lg border border-slate-200 p-10 sm:p-12 text-center">
          <div className="w-12 h-12 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center mx-auto mb-3">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <h3 className="text-base font-semibold text-slate-900 mb-1">No Resolved Complaints Found</h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto mb-4">
            {searchQuery
              ? 'No resolved tickets matched your search query.'
              : 'There are currently no resolved complaints recorded in this jurisdiction.'}
          </p>
          {searchQuery && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setActiveAreaTab('All');
              }}
              className="min-h-[38px] px-4 py-2 text-xs font-semibold rounded-md bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Clear Search Filter
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {displayedComplaints.map((complaint) => {
            const resolvedAt = complaint.resolutionProof?.resolvedAt
              ? new Date(complaint.resolutionProof.resolvedAt).toLocaleDateString('en-GB', {
                  day: '2-digit',
                  month: 'short',
                  year: 'numeric',
                })
              : new Date(complaint.updatedAt || Date.now()).toLocaleDateString('en-GB');

            const beforeImage = complaint.imageUrl || complaint.image;
            const afterImage = complaint.resolutionProof?.imageUrl;

            return (
              <div
                key={complaint._id}
                className="bg-white rounded-lg border border-slate-200 p-4 sm:p-5 flex flex-col justify-between"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-mono tabular-nums font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                        #{String(complaint._id).slice(-6).toUpperCase()}
                      </span>
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" />
                        Resolved
                      </span>
                    </div>

                    <div className="text-[11px] text-slate-500 font-medium flex items-center gap-1 tabular-nums">
                      <Calendar className="w-3.5 h-3.5" />
                      <span>{resolvedAt}</span>
                    </div>
                  </div>

                  <h3 className="text-sm font-semibold text-slate-900 leading-snug mb-1 break-words">
                    {complaint.title?.en || complaint.title || 'Civic Issue'}
                  </h3>
                  {complaint.title?.hi && (
                    <p className="text-xs text-slate-500 mb-2 break-words">{complaint.title.hi}</p>
                  )}

                  <div className="flex items-center gap-1.5 text-xs text-slate-600 mb-4 bg-slate-50 p-2 rounded-md border border-slate-200">
                    <MapPin className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                    <span className="truncate">
                      {[
                        complaint.address?.road,
                        complaint.address?.areaName || complaint.address?.suburb,
                        complaint.address?.city,
                      ]
                        .filter(Boolean)
                        .join(', ') || 'Municipal Jurisdiction'}
                    </span>
                  </div>

                  {/* Before vs After Evidence Photos - Vertical on mobile */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-4">
                    <div className="space-y-1">
                      <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider block">
                        Before (Reported)
                      </span>
                      <div className="aspect-4/3 rounded-md overflow-hidden bg-slate-100 border border-slate-200 relative">
                        {beforeImage ? (
                          <img src={beforeImage} alt="Original Defect" className="w-full h-full object-cover" />
                        ) : (
                          <div className="flex items-center justify-center h-full text-slate-400 text-xs">
                            No photo
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="space-y-1">
                      <span className="text-[10px] font-semibold text-emerald-800 uppercase tracking-wider block">
                        After (Resolved)
                      </span>
                      <div className="aspect-4/3 rounded-md overflow-hidden bg-emerald-50 border border-emerald-200 relative">
                        {afterImage ? (
                          <img src={afterImage} alt="Resolution Evidence" className="w-full h-full object-cover" />
                        ) : (
                          <div className="flex flex-col items-center justify-center h-full text-emerald-700 text-xs font-medium p-2 text-center">
                            <ShieldCheck className="w-5 h-5 mb-1" />
                            <span>Verified on Site</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {complaint.resolutionProof?.officialRemark && (
                    <div className="p-3 bg-slate-50 border-l-2 border-emerald-700 rounded-r-md mb-4 text-xs text-slate-700 break-words">
                      <span className="font-semibold block text-slate-900 mb-0.5">
                        Official Closing Remark
                      </span>
                      <p className="leading-relaxed">{complaint.resolutionProof.officialRemark}</p>
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-200 flex items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-500 tabular-nums">
                    {complaint.reportCount > 1
                      ? `${complaint.reportCount} citizens notified`
                      : 'Citizen notified'}
                  </span>

                  <button
                    type="button"
                    onClick={() => setSelectedMapComplaint(complaint)}
                    className="min-h-[36px] flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md bg-white hover:bg-slate-50 text-blue-900 border border-slate-300 cursor-pointer shrink-0"
                  >
                    <MapPin className="w-3.5 h-3.5" />
                    <span>View on Map</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* On-Demand Geolocation Map Modal */}
      {selectedMapComplaint && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/60">
          <div className="bg-white rounded-lg border border-slate-200 w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="p-3.5 border-b border-slate-200 flex items-center justify-between bg-white gap-2 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <MapPin className="w-4 h-4 text-blue-900 shrink-0" />
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold text-slate-900 truncate">
                    {selectedMapComplaint.title?.en || selectedMapComplaint.title || 'Resolved Issue Location'}
                  </h3>
                  <p className="text-[11px] text-slate-500 truncate">
                    {[
                      selectedMapComplaint.address?.road,
                      selectedMapComplaint.address?.areaName,
                      selectedMapComplaint.address?.city,
                    ]
                      .filter(Boolean)
                      .join(', ')}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelectedMapComplaint(null)}
                aria-label="Close map modal"
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="h-[65vh] sm:h-[75vh] max-h-[500px] w-full relative">
              {(() => {
                const coords = selectedMapComplaint.location?.coordinates;
                const hasValidCoords = Array.isArray(coords) && coords.length === 2 && !isNaN(coords[0]) && !isNaN(coords[1]);

                if (!hasValidCoords) {
                  return (
                    <div className="h-full w-full flex flex-col items-center justify-center p-6 text-center bg-slate-50 text-slate-500">
                      <MapPin className="w-9 h-9 text-slate-300 mb-2" />
                      <p className="text-sm font-semibold text-slate-700">Coordinates Not Recorded</p>
                      <p className="text-xs text-slate-500 mt-1">This grievance did not capture GPS location data.</p>
                    </div>
                  );
                }

                const lat = coords[1];
                const lng = coords[0];
                const modalTitle = typeof selectedMapComplaint.title === 'object'
                  ? selectedMapComplaint.title?.en || selectedMapComplaint.title?.hi || 'Resolved Grievance'
                  : selectedMapComplaint.title || 'Resolved Grievance';

                return (
                  <MapContainer
                    center={[lat, lng]}
                    zoom={16}
                    scrollWheelZoom={true}
                    className="h-full w-full"
                  >
                    <TileLayer
                      attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                      url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                    />
                    <Marker position={[lat, lng]} icon={resolvedPinIcon}>
                      <Popup>
                        <div className="p-1 text-xs font-sans">
                          <p className="font-semibold text-slate-900">{modalTitle}</p>
                          <p className="text-emerald-700 font-semibold mt-0.5">Status: Resolved</p>
                          <p className="text-slate-500 mt-1 font-mono text-[10px] tabular-nums">
                            {lat.toFixed(5)}, {lng.toFixed(5)}
                          </p>
                        </div>
                      </Popup>
                    </Marker>
                  </MapContainer>
                );
              })()}
            </div>

            <div className="p-3 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 shrink-0">
              <span className="font-mono tabular-nums text-[11px]">
                GPS: {selectedMapComplaint.location?.coordinates?.[1]?.toFixed(5) || 'N/A'},{' '}
                {selectedMapComplaint.location?.coordinates?.[0]?.toFixed(5) || 'N/A'}
              </span>
              <button
                type="button"
                onClick={() => setSelectedMapComplaint(null)}
                className="min-h-[36px] px-4 py-1.5 rounded-md font-semibold bg-blue-900 text-white hover:bg-blue-800 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ResolvedIssues;
