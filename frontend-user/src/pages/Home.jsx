import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Camera,
  Bot,
  MapPin,
  Navigation,
  CheckCircle2,
  LoaderCircle,
  Copy,
  RefreshCw,
  AlertCircle,
  Sparkles,
  Layers,
  ArrowRight,
  Map as MapIcon,
  Crosshair,
} from 'lucide-react';
import { previewComplaint, submitComplaint } from '../services/api';
import { requestNotificationPermission } from '../services/notificationService';
import BoundingBoxCanvas from '../components/BoundingBoxCanvas';
import LocationMapPicker from '../components/LocationMapPicker';

const Home = () => {
  const navigate = useNavigate();

  // Proactively request FCM web push notification permissions for ticket status updates
  useEffect(() => {
    requestNotificationPermission().catch((err) => {
      console.debug('[FCM Permission Note]:', err);
    });
  }, []);
  const [currentStep, setCurrentStep] = useState(1);
  const [imagePreview, setImagePreview] = useState(null);
  const [imageFile, setImageFile] = useState(null);
  const [originalDescription, setOriginalDescription] = useState('');

  // Location State
  const [locationStatus, setLocationStatus] = useState('idle'); // 'idle', 'detecting', 'success', 'error'
  const [locationError, setLocationError] = useState('');
  const [locationData, setLocationData] = useState(null);
  const [copySuccess, setCopySuccess] = useState(false);
  const [isMapPickerOpen, setIsMapPickerOpen] = useState(false);

  // AI Analysis State (Stage 1)
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');
  const [defectType, setDefectType] = useState({
    en: 'Civic Defect',
    hi: 'नागरिक समस्या',
  });
  const [bilingualIssue, setBilingualIssue] = useState({
    en: 'Civic defect detected at reported coordinates.',
    hi: 'रिपोर्ट किए गए स्थान पर नागरिक समस्या पाई गई।',
  });
  const [boundingBox, setBoundingBox] = useState([0, 0, 0, 0]);
  const [selectedLanguage, setSelectedLanguage] = useState('EN');
  const [wasEdited, setWasEdited] = useState(false);
  const [aiDescription, setAiDescription] = useState('');

  // Submission State (Stage 2)
  const [submissionState, setSubmissionState] = useState('idle'); // 'idle', 'submitting', 'success', 'error'
  const [submissionErrorMsg, setSubmissionErrorMsg] = useState('');
  const [complaintResult, setComplaintResult] = useState(null);
  const [complaintId, setComplaintId] = useState(null);

  const [error, setError] = useState('');
  const fileInputRef = useRef(null);

  // Auto GPS Location Detection
  const detectLocation = () => {
    setLocationStatus('detecting');
    setLocationError('');
    setLocationData(null);

    if (!navigator.geolocation) {
      setLocationStatus('error');
      setLocationError('Geolocation is not supported by your browser. Please drop a pin on the map manually.');
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude, accuracy } = position.coords;
        try {
          const response = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latitude}&lon=${longitude}&addressdetails=1`
          );
          if (!response.ok) throw new Error('Network response was not ok');
          const data = await response.json();

          let formattedAddress = '';
          let road = null,
            area = null,
            city = null,
            state = null,
            country = null,
            postcode = null;

          if (data && data.address) {
            const addr = data.address;
            road = addr.road || addr.street || addr.pedestrian || null;
            area =
              addr.suburb ||
              addr.neighbourhood ||
              addr.village ||
              addr.subdivision ||
              null;
            city =
              addr.city ||
              addr.town ||
              addr.municipality ||
              addr.county ||
              null;
            state = addr.state || null;
            country = addr.country || null;
            postcode = addr.postcode || null;

            const parts = [road, area, city, state, country, postcode].filter(
              Boolean
            );
            formattedAddress = parts.join(', ');
          }

          setLocationData({
            latitude,
            longitude,
            accuracy: Math.round(accuracy),
            formattedAddress: formattedAddress || null,
            road: road || '',
            area: area || city || 'Local Area',
            city: city || 'City',
            state: state || '',
            country,
            postcode,
            isManual: false,
          });
          setLocationStatus('success');
        } catch (err) {
          console.error('Geocoding error:', err);
          setLocationData({
            latitude,
            longitude,
            accuracy: Math.round(accuracy),
            formattedAddress: null,
            road: '',
            area: 'Local Area',
            city: 'City',
            state: '',
            country: null,
            postcode: null,
            isManual: false,
          });
          setLocationStatus('success');
        }
      },
      (geoErr) => {
        setLocationStatus('error');
        switch (geoErr.code) {
          case geoErr.PERMISSION_DENIED:
            setLocationError(
              'Location permission was denied. You can set the location on the map below.'
            );
            break;
          case geoErr.POSITION_UNAVAILABLE:
            setLocationError('GPS signal unavailable. You can drop a pin on the map.');
            break;
          case geoErr.TIMEOUT:
            setLocationError('Location request timed out. Please pick location on map.');
            break;
          default:
            setLocationError(
              'Could not detect current GPS. Please drop a pin on the map.'
            );
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0,
      }
    );
  };

  // Handle Manual Pin Drop confirmation from LocationMapPicker modal
  const handleManualLocationConfirm = (manualData) => {
    setLocationData({
      latitude: manualData.latitude,
      longitude: manualData.longitude,
      accuracy: manualData.accuracy || 5,
      formattedAddress: manualData.formattedAddress,
      road: manualData.road || '',
      area: manualData.area || manualData.city || 'Local Area',
      city: manualData.city || 'City',
      state: manualData.state || '',
      isManual: true,
    });
    setLocationStatus('success');
    setLocationError('');
    setError('');
  };

  const handleImageCapture = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      setImageFile(file);
      const objectUrl = URL.createObjectURL(file);
      setImagePreview(objectUrl);
      setError('');
      // Trigger location immediately after image capture
      detectLocation();
    }
  };

  const handleCopyCoords = () => {
    if (locationData) {
      navigator.clipboard.writeText(
        `${locationData.latitude}, ${locationData.longitude}`
      );
      setCopySuccess(true);
      setTimeout(() => setCopySuccess(false), 2000);
    }
  };

  // Step 1 -> Step 2: Trigger AI Stage 1 Preview
  const handleNextToStep2 = async () => {
    if (!imagePreview || !imageFile) {
      setError('Please capture or upload an image first.');
      return;
    }
    if (locationStatus !== 'success' || !locationData) {
      setError('Please detect your location or drop a pin on the map before proceeding.');
      return;
    }

    setError('');
    setAiLoading(true);
    setAiError('');

    try {
      // Call Backend Stage 1: /api/complaints/preview
      const result = await previewComplaint(imageFile);

      if (result && result.data) {
        const payload = result.data;
        const suggested =
          payload.suggested_description ||
          payload.final_issue ||
          {};
        const defect =
          payload.defect_type ||
          {};

        // Extract full model-generated description
        const enDesc =
          suggested.en ||
          originalDescription ||
          'Civic hazard detected in vicinity.';
        const hiDesc =
          suggested.hi ||
          'सार्वजनिक क्षेत्र में नागरिक समस्या की पहचान की गई है।';

        // Extract 1-2 word defect title
        let enDefect = defect.en;
        let hiDefect = defect.hi;

        if (!enDefect) {
          const enWords = enDesc
            .replace(/[^a-zA-Z\s]/g, '')
            .split(/\s+/)
            .filter(
              (w) =>
                !['a', 'an', 'the', 'in', 'on', 'of', 'with', 'there', 'is', 'are', 'large', 'small', 'visible'].includes(
                  w.toLowerCase()
                )
            );
          enDefect =
            enWords
              .slice(0, 2)
              .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
              .join(' ') || 'Civic Defect';
          hiDefect = 'नागरिक समस्या';
        }

        setBilingualIssue({ en: enDesc, hi: hiDesc });
        setDefectType({ en: enDefect, hi: hiDefect });
        setBoundingBox(payload.bounding_box || [0, 0, 0, 0]);
        setAiDescription(selectedLanguage === 'HI' ? hiDesc : enDesc);
        setWasEdited(false);
      }
    } catch (err) {
      console.warn('[AI Preview Note] Microservice preview fallback triggered:', err);
      // Clean fallback if AI microservice is warming up
      const fallbackEn =
        originalDescription ||
        'Civic hazard detected at reported coordinates. Inspection requested.';
      const fallbackHi =
        'रिपोर्ट किए गए स्थान पर नागरिक समस्या पाई गई। निरीक्षण का अनुरोध किया गया है।';

      setBilingualIssue({ en: fallbackEn, hi: fallbackHi });
      setDefectType({ en: 'Civic Defect', hi: 'नागरिक समस्या' });
      setBoundingBox([0, 0, 0, 0]);
      setAiDescription(selectedLanguage === 'HI' ? fallbackHi : fallbackEn);
      setAiError(
        'AI vision service is offline or warming up; you can review and edit the description manually.'
      );
    } finally {
      setAiLoading(false);
      setCurrentStep(2);
    }
  };

  const handleLanguageToggle = (lang) => {
    setSelectedLanguage(lang);
    if (!wasEdited) {
      setAiDescription(lang === 'HI' ? bilingualIssue.hi : bilingualIssue.en);
    }
  };

  const handleAiDescriptionChange = (e) => {
    setAiDescription(e.target.value);
    setWasEdited(true);
  };

  const handleNextToStep3 = () => {
    if (!aiDescription.trim()) {
      setError('Please provide a description of the issue.');
      return;
    }
    setCurrentStep(3);
  };

  // Step 3 -> Step 4: Submit to Backend (Stage 2)
  const handleSubmit = async () => {
    if (submissionState === 'submitting') return;
    setSubmissionState('submitting');
    setSubmissionErrorMsg('');

    try {
      const response = await submitComplaint({
        image: imageFile,
        final_text: aiDescription,
        was_edited: wasEdited,
        latitude: locationData.latitude,
        longitude: locationData.longitude,
        areaName: locationData.area || locationData.city || 'Local Area',
        city: locationData.city || 'Local City',
        road: locationData.road || '',
        suburb: locationData.area || '',
        state: locationData.state || '',
      });

      if (response && response.success) {
        const ticket = response.complaint || {};
        const id = ticket._id || `CVC-${Date.now().toString().slice(-6)}`;
        setComplaintId(id);
        setComplaintResult(response);
        setSubmissionState('success');
        setCurrentStep(4);
      } else {
        throw new Error(response?.message || 'Submission failed.');
      }
    } catch (err) {
      console.error('[Complaint Submission Error]:', err);
      setSubmissionState('error');
      setSubmissionErrorMsg(
        err.response?.data?.message ||
          err.message ||
          'Failed to submit complaint to the server. Please verify your connection.'
      );
    }
  };

  // Step 4: Success Screen
  if (currentStep === 4) {
    const now = new Date();
    const formattedDate = now.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
    const formattedTime = now.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });

    const isDuplicate = complaintResult?.is_duplicate;
    const similarityScore = complaintResult?.similarity_score;
    const complaintData = complaintResult?.complaint;

    return (
      <div className="flex flex-col items-center justify-center px-3 py-6 sm:p-6 min-h-[calc(100vh-4rem)]">
        <div className="bg-white rounded-lg border border-slate-200 p-5 sm:p-7 text-center max-w-md w-full">
          <div className="mx-auto h-14 w-14 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-full flex items-center justify-center mb-4">
            <CheckCircle2 className="h-7 w-7" strokeWidth={2.2} />
          </div>

          <h2 className="text-xl font-bold text-slate-900 tracking-tight mb-1.5">
            {isDuplicate ? 'Report Upvoted & Prioritized' : 'Complaint Submitted'}
          </h2>

          <p className="text-slate-600 mb-5 text-sm leading-relaxed">
            {isDuplicate
              ? `Spatial deduplication matched an active issue within 50 meters (similarity: ${(similarityScore * 100).toFixed(1)}%). Priority has been increased.`
              : 'Your civic complaint has been recorded and routed to the municipal desk.'}
          </p>

          {isDuplicate && (
            <div className="mb-5 p-3 bg-amber-50 border border-amber-200 rounded-md text-left text-xs text-amber-900 flex items-start gap-2">
              <Layers className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold block mb-0.5">Community Deduplication Match</span>
                Total reports on this issue: <strong className="tabular-nums">{complaintData?.reportCount || 2}</strong>. Priority: <strong>{complaintData?.severity || 'HIGH'}</strong>.
              </div>
            </div>
          )}

          {!isDuplicate && complaintResult?.is_recurrent && (
            <div className="mb-5 p-3 bg-amber-50 border border-amber-200 rounded-md text-left text-xs text-amber-900 flex items-start gap-2">
              <RefreshCw className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold block mb-0.5">Recurring Defect Tracked</span>
                A similar issue was previously resolved at this location. A fresh complaint has been registered.
              </div>
            </div>
          )}

          <div className="bg-slate-50 rounded-md border border-slate-200 p-3.5 mb-5">
            <p className="text-[11px] text-slate-500 font-medium mb-1 uppercase tracking-wider">Ticket ID</p>
            <div className="flex items-center justify-center gap-2">
              <span className="text-sm sm:text-base font-bold text-slate-900 font-mono tabular-nums break-all">
                {complaintId}
              </span>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(complaintId);
                  setCopySuccess(true);
                  setTimeout(() => setCopySuccess(false), 2000);
                }}
                className="min-w-[36px] min-h-[36px] flex items-center justify-center text-slate-500 hover:text-slate-900 bg-white border border-slate-300 rounded-md transition-colors cursor-pointer shrink-0"
                title="Copy ID"
                aria-label="Copy ticket ID"
              >
                {copySuccess ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
              </button>
            </div>
            {copySuccess && (
              <p className="text-xs text-emerald-700 mt-1 font-medium">Ticket ID copied</p>
            )}
          </div>

          <div className="text-left bg-slate-50 rounded-md border border-slate-200 p-3.5 mb-6 space-y-2.5">
            <div className="grid grid-cols-3 gap-2 text-xs sm:text-sm">
              <span className="text-slate-500 font-medium">Issue</span>
              <span className="col-span-2 font-semibold text-slate-900 break-words">
                {selectedLanguage === 'HI' ? defectType.hi : defectType.en}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2 text-xs sm:text-sm">
              <span className="text-slate-500 font-medium">Severity</span>
              <span className="col-span-2">
                <span
                  className={`text-[11px] font-semibold px-2 py-0.5 rounded border uppercase ${
                    complaintData?.severity === 'CRITICAL'
                      ? 'bg-red-50 text-red-800 border-red-200'
                      : complaintData?.severity === 'HIGH'
                      ? 'bg-amber-50 text-amber-800 border-amber-200'
                      : 'bg-blue-50 text-blue-900 border-blue-200'
                  }`}
                >
                  {complaintData?.severity || 'MEDIUM'}
                </span>
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2 text-xs sm:text-sm">
              <span className="text-slate-500 font-medium">Status</span>
              <span className="col-span-2 text-amber-800 font-semibold bg-amber-50 px-2 py-0.5 rounded inline-block w-max border border-amber-200 text-xs">
                {complaintData?.status || 'Pending'}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2 text-xs sm:text-sm">
              <span className="text-slate-500 font-medium">Location</span>
              <span className="col-span-2 text-slate-800 text-xs line-clamp-2 break-words">
                {locationData?.formattedAddress || `${locationData?.latitude}, ${locationData?.longitude}`}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2 text-xs sm:text-sm">
              <span className="text-slate-500 font-medium">Submitted</span>
              <span className="col-span-2 text-slate-800 text-xs tabular-nums">
                {formattedDate} &bull; {formattedTime}
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              onClick={() => navigate('/my-complaints')}
              className="w-full min-h-[44px] flex items-center justify-center gap-2 py-2.5 px-4 bg-blue-900 text-white rounded-md text-sm font-semibold hover:bg-blue-800 active:bg-blue-950 transition-colors cursor-pointer"
            >
              View My Complaints <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setCurrentStep(1);
                setImagePreview(null);
                setImageFile(null);
                setOriginalDescription('');
                setWasEdited(false);
                setAiDescription('');
                setSelectedLanguage('EN');
                setLocationStatus('idle');
                setLocationError('');
                setLocationData(null);
                setCopySuccess(false);
                setError('');
                setSubmissionState('idle');
                setComplaintResult(null);
                setComplaintId(null);
                setBoundingBox([0, 0, 0, 0]);
                setDefectType({ en: 'Civic Defect', hi: 'नागरिक समस्या' });
              }}
              className="w-full min-h-[44px] flex items-center justify-center py-2.5 px-4 bg-white text-slate-700 border border-slate-300 rounded-md text-sm font-semibold hover:bg-slate-50 transition-colors cursor-pointer"
            >
              Report Another Issue
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Step 3: Ready to Submit
  if (currentStep === 3) {
    const isSubmitting = submissionState === 'submitting';
    const hasError = submissionState === 'error';
    const now = new Date();
    const formattedDate = now.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
    const formattedTime = now.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });

    return (
      <div className="px-3 py-6 sm:p-6 flex items-center justify-center min-h-[calc(100vh-4rem)]">
        <div className="w-full max-w-lg bg-white rounded-lg border border-slate-200 p-5 sm:p-7">
          <div className="mb-5 pb-3 border-b border-slate-200">
            <span className="text-[11px] font-medium uppercase tracking-wider text-slate-500 block mb-0.5 tabular-nums">
              Step 3 of 3
            </span>
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">
              Review &amp; Submit
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              Confirm your complaint details before final submission.
            </p>
          </div>

          {hasError && (
            <div className="bg-red-50 border border-red-200 text-red-800 p-3.5 rounded-md mb-5 text-xs sm:text-sm">
              <p className="font-semibold mb-0.5">Submission Failed</p>
              <p>{submissionErrorMsg || 'Could not connect to backend server. Please try again.'}</p>
            </div>
          )}

          <div className="space-y-4">
            <div className="rounded-md overflow-hidden border border-slate-200 bg-slate-50 relative">
              {boundingBox && boundingBox.some((v) => v > 0) ? (
                <BoundingBoxCanvas imageUrl={imagePreview} boundingBox={boundingBox} />
              ) : (
                <img
                  src={imagePreview}
                  alt="Captured preview"
                  className="w-full h-auto object-cover max-h-72"
                />
              )}
            </div>

            <div className="bg-slate-50 p-3.5 rounded-md border border-slate-200">
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="text-[11px] font-medium text-slate-500 uppercase tracking-wider">
                  Identified Defect
                </span>
                <span className="text-[10px] font-semibold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 inline-flex items-center gap-1">
                  <Sparkles className="h-3 w-3 text-emerald-700" />
                  AI Verified
                </span>
              </div>
              <p className="text-slate-900 font-bold text-base sm:text-lg break-words">
                {selectedLanguage === 'HI' ? defectType.hi : defectType.en}
              </p>
            </div>

            {locationData && (
              <div className="bg-slate-50 p-3.5 rounded-md border border-slate-200">
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <div className="flex items-center gap-1.5 text-blue-900">
                    <MapPin className="h-4 w-4" />
                    <span className="text-[11px] font-medium uppercase tracking-wider">
                      Location
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsMapPickerOpen(true)}
                    className="text-xs font-semibold text-blue-900 hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <MapIcon className="h-3.5 w-3.5" /> Adjust
                  </button>
                </div>
                {locationData.formattedAddress ? (
                  <p className="text-slate-900 font-medium text-sm mb-1.5 leading-snug break-words">
                    {locationData.formattedAddress}
                  </p>
                ) : (
                  <p className="text-amber-800 font-medium text-xs mb-1.5">
                    Coordinates captured, reverse address pending.
                  </p>
                )}
                <div className="text-xs text-slate-500 font-mono tabular-nums">
                  {locationData.latitude.toFixed(6)}, {locationData.longitude.toFixed(6)}
                </div>
              </div>
            )}

            <div className="bg-slate-50 p-3.5 rounded-md border border-slate-200 relative">
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="text-[11px] font-medium text-slate-500 uppercase tracking-wider">
                  Final Description
                </span>
                {wasEdited && (
                  <span className="bg-blue-50 text-blue-900 text-[10px] font-semibold px-2 py-0.5 rounded border border-blue-200">
                    Edited
                  </span>
                )}
              </div>
              <p className="text-slate-800 text-sm leading-relaxed break-words">{aiDescription}</p>
            </div>

            <div className="text-center text-xs text-slate-500 tabular-nums">
              {formattedDate} &bull; {formattedTime}
            </div>

            <div className="flex flex-col-reverse sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={() => setCurrentStep(2)}
                disabled={isSubmitting}
                className="sm:flex-1 min-h-[44px] flex items-center justify-center py-2.5 px-4 bg-white text-slate-700 rounded-md text-sm font-semibold hover:bg-slate-50 border border-slate-300 transition-colors disabled:opacity-50 cursor-pointer"
              >
                Back
              </button>
              <button
                type="button"
                onClick={handleSubmit}
                disabled={isSubmitting}
                className="sm:flex-[2] min-h-[44px] flex items-center justify-center py-2.5 px-4 text-sm font-semibold rounded-md text-white bg-blue-900 hover:bg-blue-800 active:bg-blue-950 transition-colors disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
              >
                {isSubmitting ? (
                  <span className="flex items-center gap-2">
                    <LoaderCircle className="h-4 w-4 animate-spin" /> Submitting...
                  </span>
                ) : hasError ? (
                  'Retry Submission'
                ) : (
                  'Confirm & Submit'
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Location Map Picker Modal */}
        {isMapPickerOpen && (
          <LocationMapPicker
            initialLat={locationData?.latitude || 26.4499}
            initialLng={locationData?.longitude || 74.6399}
            initialAddress={locationData?.formattedAddress || ''}
            onConfirm={handleManualLocationConfirm}
            onClose={() => setIsMapPickerOpen(false)}
          />
        )}
      </div>
    );
  }

  // Step 2: AI Review Screen
  if (currentStep === 2) {
    return (
      <div className="px-3 py-6 sm:p-6 flex items-center justify-center min-h-[calc(100vh-4rem)]">
        <div className="w-full max-w-lg bg-white rounded-lg border border-slate-200 p-5 sm:p-7">
          <div className="mb-5 pb-3 border-b border-slate-200">
            <span className="text-[11px] font-medium uppercase tracking-wider text-slate-500 block mb-0.5 tabular-nums">
              Step 2 of 3
            </span>
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">
              AI Defect Inspection
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              Review the automated detection and adjust description if needed.
            </p>
          </div>

          {aiError && (
            <div className="bg-amber-50 border border-amber-200 text-amber-900 p-3 rounded-md mb-4 text-xs">
              {aiError}
            </div>
          )}

          <div className="space-y-4">
            <div className="relative w-full rounded-md overflow-hidden border border-slate-200 bg-slate-50">
              {boundingBox && boundingBox.some((v) => v > 0) ? (
                <BoundingBoxCanvas imageUrl={imagePreview} boundingBox={boundingBox} />
              ) : (
                <img
                  src={imagePreview}
                  alt="Captured preview"
                  className="w-full h-auto object-cover max-h-72"
                />
              )}
            </div>

            <div className="bg-slate-50 p-3.5 rounded-md border border-slate-200">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2 text-blue-900">
                  <Bot className="h-4 w-4" />
                  <span className="font-semibold text-[11px] uppercase tracking-wider">
                    Detection Output
                  </span>
                </div>
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                  <Sparkles className="h-3 w-3 text-emerald-700" />
                  Model Output
                </span>
              </div>

              <div className="mb-3.5 bg-white p-3 rounded-md border border-slate-200">
                <span className="text-[11px] font-medium text-slate-500 uppercase tracking-wider block mb-0.5">
                  Identified Defect
                </span>
                <p className="font-bold text-slate-900 text-lg break-words">
                  {selectedLanguage === 'HI' ? defectType.hi : defectType.en}
                </p>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-slate-600 uppercase tracking-wider">
                    Description
                  </span>

                  <div className="flex bg-white rounded-md border border-slate-300 p-0.5">
                    <button
                      type="button"
                      onClick={() => handleLanguageToggle('EN')}
                      className={`text-[11px] font-semibold px-2.5 py-1 rounded transition-colors cursor-pointer ${
                        selectedLanguage === 'EN'
                          ? 'bg-blue-900 text-white'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      EN
                    </button>
                    <button
                      type="button"
                      onClick={() => handleLanguageToggle('HI')}
                      className={`text-[11px] font-semibold px-2.5 py-1 rounded transition-colors cursor-pointer ${
                        selectedLanguage === 'HI'
                          ? 'bg-blue-900 text-white'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      हिंदी
                    </button>
                  </div>
                </div>

                <div className="relative">
                  <textarea
                    className="w-full border border-slate-300 rounded-md p-3 text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900 min-h-[110px] resize-none bg-white leading-relaxed"
                    value={aiDescription}
                    onChange={handleAiDescriptionChange}
                    placeholder="Provide details about the issue..."
                  />
                  {wasEdited && (
                    <span className="mt-1 inline-block bg-amber-50 text-amber-800 text-[10px] font-semibold px-2 py-0.5 rounded border border-amber-200">
                      Edited
                    </span>
                  )}
                </div>
              </div>
            </div>

            {locationData && (
              <div className="bg-white p-3.5 rounded-md border border-slate-200">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-1.5 text-blue-900">
                    <Navigation className="h-4 w-4" />
                    <span className="font-semibold text-[11px] uppercase tracking-wider">
                      Tagged Location
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsMapPickerOpen(true)}
                    className="text-xs font-semibold text-blue-900 hover:bg-slate-100 flex items-center gap-1 bg-slate-50 px-2.5 py-1 rounded-md border border-slate-300 transition-colors cursor-pointer"
                  >
                    <MapIcon className="h-3.5 w-3.5" /> Adjust on Map
                  </button>
                </div>

                {locationData.formattedAddress ? (
                  <div className="flex items-start gap-2 mb-2">
                    <MapPin className="h-4 w-4 text-slate-500 mt-0.5 shrink-0" />
                    <p className="font-medium text-slate-900 text-sm leading-snug break-words">
                      {locationData.formattedAddress}
                    </p>
                  </div>
                ) : (
                  <div className="flex items-start gap-2 mb-2">
                    <AlertCircle className="h-4 w-4 text-amber-600 mt-0.5 shrink-0" />
                    <p className="font-medium text-amber-800 text-xs leading-snug">
                      Coordinates captured, reverse address could not be resolved.
                    </p>
                  </div>
                )}

                <div className="text-xs text-slate-500 font-mono tabular-nums bg-slate-50 border border-slate-200 p-2 rounded-md flex flex-wrap items-center justify-between gap-2">
                  <span>{locationData.latitude.toFixed(6)}, {locationData.longitude.toFixed(6)}</span>
                  {locationData.isManual && (
                    <span className="text-[10px] font-semibold text-blue-900 bg-blue-50 border border-blue-200 px-1.5 py-0.5 rounded">
                      Pinned on Map
                    </span>
                  )}
                </div>
              </div>
            )}

            <div className="flex flex-col-reverse sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={() => setCurrentStep(1)}
                className="sm:flex-1 min-h-[44px] flex items-center justify-center py-2.5 px-4 bg-white text-slate-700 rounded-md text-sm font-semibold hover:bg-slate-50 border border-slate-300 transition-colors cursor-pointer"
              >
                Back
              </button>
              <button
                type="button"
                onClick={handleNextToStep3}
                className="sm:flex-[2] min-h-[44px] flex items-center justify-center py-2.5 px-4 text-sm font-semibold rounded-md text-white bg-blue-900 hover:bg-blue-800 active:bg-blue-950 transition-colors cursor-pointer"
              >
                Proceed to Review
              </button>
            </div>
          </div>
        </div>

        {/* Location Map Picker Modal */}
        {isMapPickerOpen && (
          <LocationMapPicker
            initialLat={locationData?.latitude || 26.4499}
            initialLng={locationData?.longitude || 74.6399}
            initialAddress={locationData?.formattedAddress || ''}
            onConfirm={handleManualLocationConfirm}
            onClose={() => setIsMapPickerOpen(false)}
          />
        )}
      </div>
    );
  }

  // Step 1: Image Capture & Location Setup
  return (
    <div className="px-3 py-6 sm:p-6 flex items-center justify-center min-h-[calc(100vh-4rem)]">
      <div className="w-full max-w-lg bg-white rounded-lg border border-slate-200 p-5 sm:p-7">
        <div className="mb-5 pb-3 border-b border-slate-200">
          <span className="text-[11px] font-medium uppercase tracking-wider text-slate-500 block mb-0.5 tabular-nums">
            Step 1 of 3
          </span>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            Report an Issue
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Upload a clear photo and verify the location for municipal action.
          </p>
        </div>

        <div className="space-y-5">
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-800 p-3 rounded-md text-xs sm:text-sm">
              {error}
            </div>
          )}

          <div className="flex flex-col items-center justify-center">
            {imagePreview ? (
              <div className="relative w-full rounded-md overflow-hidden border border-slate-200 bg-slate-50">
                <img
                  src={imagePreview}
                  alt="Captured preview"
                  className="w-full h-auto object-cover max-h-72"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="absolute bottom-3 right-3 min-h-[38px] bg-white text-slate-800 px-3 py-1.5 rounded-md font-semibold text-xs border border-slate-300 hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  Change Photo
                </button>
              </div>
            ) : (
              <div
                onClick={() => fileInputRef.current?.click()}
                className="w-full border border-dashed border-slate-300 rounded-md p-8 sm:p-10 bg-slate-50 hover:bg-slate-100 transition-colors cursor-pointer flex flex-col items-center justify-center text-slate-600 text-center"
              >
                <div className="bg-white border border-slate-200 p-3 rounded-md mb-3 text-blue-900">
                  <Camera className="h-7 w-7" />
                </div>
                <span className="font-semibold text-sm text-slate-900">Capture or Upload Photo</span>
                <span className="text-xs text-slate-500 mt-1">
                  Tap to take a photo or choose JPEG/PNG from your device
                </span>
              </div>
            )}

            <input
              type="file"
              accept="image/*"
              capture="environment"
              ref={fileInputRef}
              onChange={handleImageCapture}
              className="hidden"
            />
          </div>

          {imagePreview && (
            <div className="space-y-3">
              {locationStatus === 'detecting' && (
                <div className="flex flex-wrap items-center justify-between gap-2 p-3.5 bg-blue-50 text-blue-900 rounded-md border border-blue-200">
                  <div className="flex items-center gap-2.5">
                    <LoaderCircle className="h-4 w-4 animate-spin shrink-0" />
                    <span className="text-xs sm:text-sm font-medium">Detecting GPS location...</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsMapPickerOpen(true)}
                    className="text-xs font-semibold text-blue-900 underline cursor-pointer"
                  >
                    Set on Map
                  </button>
                </div>
              )}

              {locationStatus === 'error' && (
                <div className="flex flex-col gap-3 p-3.5 bg-red-50 text-red-800 rounded-md border border-red-200">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                    <span className="text-xs sm:text-sm font-medium leading-snug">
                      {locationError}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setIsMapPickerOpen(true)}
                      className="min-h-[40px] flex items-center gap-1.5 px-3 py-2 bg-blue-900 text-white rounded-md text-xs font-semibold hover:bg-blue-800 cursor-pointer"
                    >
                      <MapPin className="h-3.5 w-3.5" /> Drop Pin on Map
                    </button>
                    <button
                      type="button"
                      onClick={detectLocation}
                      className="min-h-[40px] flex items-center gap-1.5 px-3 py-2 bg-white text-slate-700 rounded-md text-xs font-semibold border border-slate-300 hover:bg-slate-50 cursor-pointer"
                    >
                      <RefreshCw className="h-3.5 w-3.5" /> Retry GPS
                    </button>
                  </div>
                </div>
              )}

              {locationStatus === 'success' && locationData && (
                <div className="flex flex-col gap-3 p-3.5 bg-white rounded-md border border-slate-200 border-l-4 border-l-emerald-700">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-slate-900">
                      <MapPin className={`h-4 w-4 ${locationData.isManual ? 'text-blue-900' : 'text-emerald-700'}`} />
                      <span className="text-xs sm:text-sm font-semibold">
                        {locationData.isManual ? 'Manual Location Pinned' : 'Location Detected'}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setIsMapPickerOpen(true)}
                        className="min-h-[34px] flex items-center gap-1 text-xs font-semibold text-blue-900 bg-slate-50 hover:bg-slate-100 px-2.5 py-1 rounded-md border border-slate-300 cursor-pointer"
                      >
                        <MapIcon className="h-3.5 w-3.5" />
                        <span>Adjust</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleCopyCoords}
                        className="min-w-[34px] min-h-[34px] flex items-center justify-center text-slate-500 hover:text-slate-800 rounded-md border border-slate-200 hover:bg-slate-50 cursor-pointer"
                        title="Copy Coordinates"
                        aria-label="Copy coordinates"
                      >
                        {copySuccess ? (
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div>
                    {locationData.formattedAddress ? (
                      <p className="text-xs sm:text-sm text-slate-800 font-medium leading-snug mb-2 break-words">
                        {locationData.formattedAddress}
                      </p>
                    ) : (
                      <div className="flex items-start gap-2 mb-2">
                        <AlertCircle className="h-4 w-4 text-amber-600 mt-0.5 shrink-0" />
                        <p className="text-xs text-amber-800 font-medium leading-snug">
                          Coordinates captured, reverse address could not be resolved.
                        </p>
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-slate-600 bg-slate-50 border border-slate-200 p-2.5 rounded-md tabular-nums">
                      <div>
                        <span className="font-medium text-slate-500">Lat:</span>{' '}
                        <span className="font-mono">{locationData.latitude.toFixed(6)}</span>
                      </div>
                      <div>
                        <span className="font-medium text-slate-500">Lng:</span>{' '}
                        <span className="font-mono">{locationData.longitude.toFixed(6)}</span>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setIsMapPickerOpen(true)}
                    className="w-full min-h-[40px] flex items-center justify-center gap-2 py-2 bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-md text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <Crosshair className="h-3.5 w-3.5 text-blue-900" />
                    <span>Adjust Pin on Interactive Map</span>
                  </button>
                </div>
              )}

              {locationStatus === 'idle' && (
                <button
                  type="button"
                  onClick={() => setIsMapPickerOpen(true)}
                  className="w-full min-h-[44px] flex items-center justify-center gap-2 py-2.5 bg-white text-blue-900 border border-slate-300 rounded-md text-xs font-semibold hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  <MapPin className="h-4 w-4" />
                  <span>Set / Drop Pin on Map Manually</span>
                </button>
              )}
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="description" className="block text-xs font-medium text-slate-600 uppercase tracking-wider">
              Citizen Notes (Optional)
            </label>
            <textarea
              id="description"
              className="w-full border border-slate-300 rounded-md p-3 text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900 min-h-[90px] resize-none bg-white text-sm"
              placeholder="e.g., Deep pothole near bus stop or leaking water pipe..."
              value={originalDescription}
              onChange={(e) => setOriginalDescription(e.target.value)}
            />
          </div>

          <button
            type="button"
            onClick={handleNextToStep2}
            disabled={aiLoading}
            className="w-full min-h-[44px] flex items-center justify-center gap-2 py-3 px-4 text-sm font-semibold rounded-md text-white bg-blue-900 hover:bg-blue-800 active:bg-blue-950 transition-colors disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
          >
            {aiLoading ? (
              <>
                <LoaderCircle className="h-4 w-4 animate-spin" />
                <span>Analyzing Photo...</span>
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                <span>Continue to AI Inspection</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Location Map Picker Modal */}
      {isMapPickerOpen && (
        <LocationMapPicker
          initialLat={locationData?.latitude || 26.4499}
          initialLng={locationData?.longitude || 74.6399}
          initialAddress={locationData?.formattedAddress || ''}
          onConfirm={handleManualLocationConfirm}
          onClose={() => setIsMapPickerOpen(false)}
        />
      )}
    </div>
  );
};

export default Home;
