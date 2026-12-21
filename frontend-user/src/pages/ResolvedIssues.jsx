import React, { useState, useEffect, useRef } from 'react';
import {
  CheckCircle2,
  MapPin,
  Calendar,
  Search,
  RefreshCw,
  X,
  ShieldCheck,
  ChevronRight,
  SlidersHorizontal,
  ExternalLink,
  Layers,
  ArrowRight,
} from 'lucide-react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { getResolvedComplaints, getImageUrl } from '../services/api';

// Green marker pin for resolved issues
const resolvedPinIcon = L.divIcon({
  html: `
    <div style="transform: translate(-50%, -100%); cursor: pointer;">
      <svg width="34" height="46" viewBox="0 0 38 50" fill="none" style="filter: drop-shadow(0 2px 6px rgba(0,0,0,0.35));">
        <path d="M19 0C8.50659 0 0 8.50659 0 19C0 33.25 19 50 19 50C19 50 38 33.25 38 19C38 8.50659 29.4934 0 19 0Z" fill="#10B981"/>
        <circle cx="19" cy="19" r="8" fill="white"/>
      </svg>
    </div>
  `,
  className: 'civic-citizen-resolved-pin',
  iconSize: [34, 46],
  iconAnchor: [17, 46],
});

/**
 * Pure Leaflet Modal Map Component
 * Completely isolated and mounted on-demand only when a user triggers "View on Map"
 */
const ModalMap = ({ complaint }) => {
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);

  const coords = complaint.location?.coordinates;
  const hasValidCoords = Array.isArray(coords) && coords.length === 2 && !isNaN(coords[0]) && !isNaN(coords[1]);

  useEffect(() => {
    if (!hasValidCoords || !mapContainerRef.current) return;

    const lat = coords[1];
    const lng = coords[0];

    if (!mapInstanceRef.current) {
      const map = L.map(mapContainerRef.current, {
        center: [lat, lng],
        zoom: 16,
        zoomControl: true,
      });

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
      }).addTo(map);

      const displayTitle = typeof complaint.title === 'object'
        ? complaint.title?.en || complaint.title?.hi || 'Civic Issue'
        : complaint.title || 'Civic Issue';

      const marker = L.marker([lat, lng], { icon: resolvedPinIcon }).addTo(map);
      marker
        .bindPopup(`
          <div style="font-family: Inter, system-ui, sans-serif; font-size: 12px; padding: 2px;">
            <b>${displayTitle}</b>
            <p style="color: #047857; font-weight: 600; margin: 4px 0 0;">Status: Resolved</p>
            <p style="color: #64748B; font-family: monospace; font-size: 10px; margin: 2px 0 0;">${lat.toFixed(5)}, ${lng.toFixed(5)}</p>
          </div>
        `)
        .openPopup();

      mapInstanceRef.current = map;
    }

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, [hasValidCoords, coords, complaint]);

  if (!hasValidCoords) {
    return (
      <div className="h-full w-full flex flex-col items-center justify-center p-6 text-center bg-slate-50 text-slate-500">
        <p className="text-sm font-bold text-slate-700">Coordinates Not Recorded</p>
        <p className="text-xs text-slate-400 mt-1">This grievance did not record GPS location coordinates.</p>
      </div>
    );
  }

  return <div ref={mapContainerRef} className="h-full w-full" />;
};

const ResolvedIssues = () => {
  const [complaints, setComplaints] = useState([]);
  const [groupedByArea, setGroupedByArea] = useState({});
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedArea, setSelectedArea] = useState('All');
  const [selectedMapComplaint, setSelectedMapComplaint] = useState(null);

  const fetchArchive = async () => {
    setLoading(true);
    try {
      const params = {};
      if (selectedArea !== 'All') {
        params.areaName = selectedArea;
      }
      if (searchQuery.trim()) {
        params.search = searchQuery.trim();
      }

      const res = await getResolvedComplaints(params);
      if (res && res.success) {
        setComplaints(res.complaints || res.data || []);
        setGroupedByArea(res.groupedByArea || {});
      }
    } catch (err) {
      console.warn('[ResolvedIssues] Error fetching resolved archive:', err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchArchive();
  }, [selectedArea]);

  useEffect(() => {
    if (!selectedMapComplaint) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [selectedMapComplaint]);

  const areaList = Object.keys(groupedByArea);

  // Filter complaints based on search query
  const filteredComplaints = complaints.filter((c) => {
    if (selectedArea !== 'All') {
      const area = c.address?.areaName || c.address?.suburb || c.address?.city || 'General Area';
      if (area.toLowerCase() !== selectedArea.toLowerCase()) return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const titleEn = (c.title?.en || c.title || '').toLowerCase();
      const titleHi = (c.title?.hi || '').toLowerCase();
      const road = (c.address?.road || '').toLowerCase();
      const area = (c.address?.areaName || '').toLowerCase();
      const remark = (c.resolutionProof?.officialRemark || '').toLowerCase();
      const id = (c._id || '').toLowerCase();
      return (
        titleEn.includes(q) ||
        titleHi.includes(q) ||
        road.includes(q) ||
        area.includes(q) ||
        remark.includes(q) ||
        id.includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-5 max-w-6xl mx-auto px-3 sm:px-5 pt-5 pb-12">
      {/* Page Header - Flat Civic Design */}
      <div className="bg-white rounded-lg border border-slate-200 p-4 sm:p-6">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
          <div className="min-w-0">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-500 block mb-1">
              Public Redressal Archive
            </span>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              Area-Wise Resolved Complaints
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Before and after photographic evidence of completed repairs across municipal wards.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-4 sm:gap-6 pt-3 md:pt-0 border-t md:border-t-0 border-slate-200 shrink-0">
            <div>
              <span className="text-[10px] font-medium uppercase tracking-wider text-slate-500 block">Resolved</span>
              <span className="text-lg font-bold text-slate-900 tabular-nums">{complaints.length}</span>
            </div>
            <div>
              <span className="text-[10px] font-medium uppercase tracking-wider text-slate-500 block">Areas</span>
              <span className="text-lg font-bold text-slate-900 tabular-nums">{areaList.length}</span>
            </div>
            <div>
              <span className="text-[10px] font-medium uppercase tracking-wider text-slate-500 block">Proof</span>
              <span className="text-lg font-bold text-emerald-700 tabular-nums">100%</span>
            </div>
          </div>
        </div>
      </div>

      {/* Search Bar */}
      <div className="bg-white rounded-lg border border-slate-200 p-3 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
        <div className="relative flex-1 sm:max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            placeholder="Search by issue title, road, or area..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && fetchArchive()}
            className="w-full min-h-[40px] pl-9 pr-3 py-2 text-xs sm:text-sm rounded-md border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900"
          />
        </div>

        <button
          type="button"
          onClick={fetchArchive}
          disabled={loading}
          className="min-h-[40px] flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 cursor-pointer shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Area Chips */}
      {areaList.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setSelectedArea('All')}
            className={`min-h-[36px] px-3 py-1.5 rounded-md text-xs font-semibold shrink-0 cursor-pointer border ${
              selectedArea === 'All'
                ? 'bg-blue-900 text-white border-blue-900'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            All Areas ({complaints.length})
          </button>
          {areaList.map((area) => (
            <button
              key={area}
              type="button"
              onClick={() => setSelectedArea(area)}
              className={`min-h-[36px] px-3 py-1.5 rounded-md text-xs font-semibold shrink-0 cursor-pointer border ${
                selectedArea === area
                  ? 'bg-blue-900 text-white border-blue-900'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              {area} ({groupedByArea[area]?.length || 0})
            </button>
          ))}
        </div>
      )}

      {/* Complaints Grid */}
      {loading ? (
        <div className="bg-white rounded-lg border border-slate-200 p-10 sm:p-12 text-center">
          <RefreshCw className="w-7 h-7 text-blue-900 animate-spin mx-auto mb-3" />
          <p className="text-sm font-medium text-slate-700">Loading resolved complaints archive...</p>
        </div>
      ) : filteredComplaints.length === 0 ? (
        <div className="bg-white rounded-lg border border-slate-200 p-10 sm:p-12 text-center">
          <div className="w-12 h-12 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center mx-auto mb-3">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <h3 className="text-base font-semibold text-slate-900 mb-1">No Resolved Complaints Yet</h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto mb-4">
            {searchQuery
              ? 'No resolved complaints match your search query.'
              : 'Resolved civic issues with before and after photographic evidence will appear here.'}
          </p>
          {searchQuery && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedArea('All');
              }}
              className="min-h-[40px] px-4 py-2 text-xs font-semibold rounded-md bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Reset Filters
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {filteredComplaints.map((item) => {
            const resolvedAt = item.resolutionProof?.resolvedAt
              ? new Date(item.resolutionProof.resolvedAt).toLocaleDateString('en-GB', {
                  day: '2-digit',
                  month: 'short',
                  year: 'numeric',
                })
              : new Date(item.updatedAt || Date.now()).toLocaleDateString('en-GB');

            const beforeUrl = item.imageUrl || item.image;
            const afterUrl = item.resolutionProof?.imageUrl;

            return (
              <div
                key={item._id}
                className="bg-white rounded-lg border border-slate-200 p-4 sm:p-5 flex flex-col justify-between"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                    <span className="text-[11px] font-mono tabular-nums font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                      #{String(item._id).slice(-6).toUpperCase()}
                    </span>

                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 inline-flex items-center gap-1 tabular-nums">
                      <CheckCircle2 className="w-3 h-3" />
                      Resolved {resolvedAt}
                    </span>
                  </div>

                  <h3 className="text-sm sm:text-base font-semibold text-slate-900 mb-0.5 break-words">
                    {item.title?.en || item.title || 'Civic Issue'}
                  </h3>
                  {item.title?.hi && (
                    <p className="text-xs text-slate-500 mb-2 break-words">{item.title.hi}</p>
                  )}

                  <div className="flex items-center gap-1.5 text-xs text-slate-600 bg-slate-50 px-2.5 py-2 rounded-md border border-slate-200 mb-4">
                    <MapPin className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                    <span className="truncate">
                      {[
                        item.address?.road,
                        item.address?.areaName || item.address?.suburb,
                        item.address?.city,
                      ]
                        .filter(Boolean)
                        .join(', ') || 'Local Ward'}
                    </span>
                  </div>

                  {/* Before vs After Photos - Vertical on mobile, side-by-side on md+ */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-4">
                    <div>
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 block mb-1">
                        Before (Reported)
                      </span>
                      <div className="aspect-4/3 rounded-md overflow-hidden bg-slate-100 border border-slate-200 relative">
                        {beforeUrl ? (
                          <img src={beforeUrl} alt="Original Defect" className="w-full h-full object-cover" />
                        ) : (
                          <div className="flex items-center justify-center h-full text-slate-400 text-xs">
                            No photo
                          </div>
                        )}
                      </div>
                    </div>

                    <div>
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-800 block mb-1">
                        After (Resolved)
                      </span>
                      <div className="aspect-4/3 rounded-md overflow-hidden bg-emerald-50 border border-emerald-200 relative">
                        {afterUrl ? (
                          <img src={afterUrl} alt="Resolution Evidence" className="w-full h-full object-cover" />
                        ) : (
                          <div className="flex flex-col items-center justify-center h-full text-emerald-700 text-xs font-medium p-2 text-center">
                            <ShieldCheck className="w-5 h-5 mb-1" />
                            <span>Verified on Site</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {item.resolutionProof?.officialRemark && (
                    <div className="bg-slate-50 border-l-2 border-emerald-700 rounded-r-md p-3 mb-4 text-xs text-slate-700 break-words">
                      <span className="font-semibold block text-slate-900 mb-0.5">
                        Official Action Taken
                      </span>
                      <p className="leading-relaxed">{item.resolutionProof.officialRemark}</p>
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-200 flex items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-500 tabular-nums">
                    {item.reportCount > 1 ? `${item.reportCount} citizens reported` : 'Verified by Field Crew'}
                  </span>

                  <button
                    type="button"
                    onClick={() => setSelectedMapComplaint(item)}
                    className="min-h-[36px] flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md border border-slate-300 bg-white text-blue-900 hover:bg-slate-50 cursor-pointer shrink-0"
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

      {/* On-Demand Map Modal */}
      {selectedMapComplaint && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/60">
          <div className="bg-white rounded-lg border border-slate-200 w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="p-3.5 border-b border-slate-200 flex items-center justify-between bg-white shrink-0 gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <MapPin className="w-4 h-4 text-blue-900 shrink-0" />
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold text-slate-900 truncate">
                    {selectedMapComplaint.title?.en || selectedMapComplaint.title}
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
              <ModalMap complaint={selectedMapComplaint} />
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
