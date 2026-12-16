import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  MapPin,
  List,
  Navigation,
  ShieldCheck,
  Clock,
  CheckCircle2,
  XCircle,
  Languages,
  Lock,
  X,
  Eye,
  EyeOff,
  LocateFixed,
  LogOut,
  UserPlus,
  BookOpen,
  ArrowRight,
  ArrowLeft,
  Map,
  QrCode,
  ChevronLeft,
  ChevronRight,
  Download,
  Smartphone,
} from 'lucide-react';
import { COPY } from './i18n.js';
import NagpurMap from './components/NagpurMap.jsx';
import EntryModal from './components/EntryModal.jsx';

function haversineMeters(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

const LOCATION_PRESETS = [
  { id: 'sitabuldi', label: 'Near Sitabuldi (SBD-01)', lat: 21.1438, lng: 79.0807 },
  { id: 'dharampeth', label: 'Near Dharampeth (DHP-01)', lat: 21.1410, lng: 79.0639 },
  { id: 'sadar', label: 'Near Sadar (SDR-01)', lat: 21.1590, lng: 79.0786 },
  { id: 'far', label: 'Outside 100m (Far)', lat: 21.1200, lng: 79.0500 },
  { id: 'mahal', label: 'Near Mahal (MHL-01)', lat: 21.1470, lng: 79.0970 },
  { id: 'ramdaspeth', label: 'Near Ramdaspeth (RMP-01)', lat: 21.1320, lng: 79.0800 },
  { id: 'dharampeth-extension', label: 'Near Dharampeth Extension (DHE-01)', lat: 21.1350, lng: 79.0630 },
  { id: 'gandhibagh', label: 'Near Gandhibagh (GDB-01)', lat: 21.1500, lng: 79.0950 },
];

export default function App() {
  const [lang, setLang] = useState(() => localStorage.getItem('smart_park_language') || 'en');
  function changeLanguage(value) {
    setLang(value);
    localStorage.setItem('smart_park_language', value);
  }
  const t = COPY[lang];

  const [zones, setZones] = useState([]);
  const [slots, setSlots] = useState([]);
  const [metrics, setMetrics] = useState({
    avgSearchTimeMinutesBefore: 13.8,
    avgSearchTimeMinutesNow: 2.4,
    completedSessionsToday: 0,
  });
  const [activity, setActivity] = useState([]);
  const [loading, setLoading] = useState(true);

  const [activeTab, setActiveTab] = useState('map'); // 'map' | 'lanes' | 'impact'
  // Show guide once per browser session; refreshes keep the session dismissal.
  const [guideOpen, setGuideOpen] = useState(() => sessionStorage.getItem('nagpur_park_guide_seen') !== 'yes');
  const [guideStep, setGuideStep] = useState(0);
  const [installPrompt, setInstallPrompt] = useState(() =>
    sessionStorage.getItem('nagpur_park_guide_seen') === 'yes' &&
    sessionStorage.getItem('nagpur_park_install_page_seen') !== 'yes'
  );
  const [installEvent, setInstallEvent] = useState(null);
  const [installHelp, setInstallHelp] = useState(false);
  useEffect(() => {
    const captureInstall = (event) => {
      event.preventDefault();
      setInstallEvent(event);
    };
    window.addEventListener('beforeinstallprompt', captureInstall);
    return () => window.removeEventListener('beforeinstallprompt', captureInstall);
  }, []);
  const guideSteps = [
    { icon: <Map size={25} />, eyebrow: 'STEP 1 · FIND A SPACE', title: 'Explore nearby parking', body: 'Browse the map or lane list. Green markers are available; red markers are occupied. Use area and vehicle filters to narrow your search.', tip: 'Tap a marker or parking card to see its details.' },
    { icon: <LocateFixed size={25} />, eyebrow: 'STEP 2 · GET CLOSE', title: 'Head to the parking spot', body: 'Choose your area or use live GPS. Entry registration is available when you are within 100 metres of a parking space.', tip: 'Allow location access for the most accurate distance.' },
    { icon: <QrCode size={25} />, eyebrow: 'STEP 3 · PARK & GO', title: 'Register, then leave easily', body: 'Tap Entry Registration and add your vehicle details and an exit password. When you return, tap Exit Parking and enter that same password.', tip: 'Keep your exit password somewhere you can remember.' },
  ];
  const guideCopy = {
    en: { welcome: 'WELCOME TO SMART PARK', pick: 'Choose your language', installEyebrow: 'READY WHEN YOU ARE', installTitle: 'Add Smart Park to your phone', installBody: 'Install it on your home screen for a convenient app-like experience. Your parking guide and map will be ready whenever you open it.', installTip: 'Installation is provided by your browser. An Android APK is not available yet.', manual: 'In your browser, open the menu and choose “Install app” or “Add to Home screen”. You may need to open this site over HTTPS.', install: 'Install app', continue: 'Continue in browser', start: 'Start exploring', skip: 'Skip guide' },
    mr: { welcome: 'स्मार्ट पार्कमध्ये आपले स्वागत', pick: 'भाषा निवडा', installEyebrow: 'तयार आहात?', installTitle: 'स्मार्ट पार्क फोनवर जोडा', installBody: 'अॅपसारख्या सोयीसाठी हे होम स्क्रीनवर जोडा. पार्किंग मार्गदर्शक आणि नकाशा लगेच उपलब्ध होतील.', installTip: 'इन्स्टॉल करण्याची सुविधा ब्राउझर देतो. Android APK अद्याप उपलब्ध नाही.', manual: 'ब्राउझर मेनू उघडा आणि “Install app” किंवा “Add to Home screen” निवडा. HTTPS आवश्यक असू शकते.', install: 'अॅप इन्स्टॉल करा', continue: 'ब्राउझरमध्ये सुरू ठेवा', start: 'पाहणे सुरू करा', skip: 'मार्गदर्शक वगळा' },
    hi: { welcome: 'स्मार्ट पार्क में आपका स्वागत है', pick: 'भाषा चुनें', installEyebrow: 'अब तैयार', installTitle: 'स्मार्ट पार्क फोन में जोड़ें', installBody: 'ऐप जैसी सुविधा के लिए इसे होम स्क्रीन पर जोड़ें। पार्किंग गाइड और नक्शा हर बार आसानी से उपलब्ध होंगे।', installTip: 'इंस्टॉल की सुविधा आपका ब्राउज़र देता है। Android APK अभी उपलब्ध नहीं है।', manual: 'ब्राउज़र मेनू खोलें और “Install app” या “Add to Home screen” चुनें। इसके लिए HTTPS की आवश्यकता हो सकती है।', install: 'ऐप इंस्टॉल करें', continue: 'ब्राउज़र में जारी रखें', start: 'शुरू करें', skip: 'गाइड छोड़ें' },
  }[lang];
  function closeGuide() {
    setGuideOpen(false);
    sessionStorage.setItem('nagpur_park_guide_seen', 'yes');
    setGuideStep(0);
    if (sessionStorage.getItem('nagpur_park_install_page_seen') !== 'yes') {
      setInstallPrompt(true);
    }
  }
  function closeInstallGuide() {
    setInstallPrompt(false);
    sessionStorage.setItem('nagpur_park_install_page_seen', 'yes');
  }
  async function installApp() {
    if (installEvent) {
      await installEvent.prompt();
      setInstallEvent(null);
      closeInstallGuide();
    } else {
      setInstallHelp(true);
    }
  }
  const [selectedZone, setSelectedZone] = useState('ALL');
  const [vehicleFilter, setVehicleFilter] = useState('ALL');
  const areaScrollRef = useRef(null);
  const [selectedSlotId, setSelectedSlotId] = useState('NGP-SBD-01');

  // Customer GPS location (defaults to Near Sitabuldi for immediate demo usability; Real GPS button updates it)
  const [customerLoc, setCustomerLoc] = useState({
    lat: 21.1438,
    lng: 79.0807,
    source: 'Near Sitabuldi (SBD-01)',
  });
  const [gpsLoading, setGpsLoading] = useState(false);

  // Entry Registration modal
  const [entrySlot, setEntrySlot] = useState(null);

  // Exit Password modal
  const [exitPromptSlot, setExitPromptSlot] = useState(null);
  const [exitPasswordInput, setExitPasswordInput] = useState('');
  const [exitPromptError, setExitPromptError] = useState('');
  const [showExitPromptPwd, setShowExitPromptPwd] = useState(false);

  const [mySessionSlotIds, setMySessionSlotIds] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('nagpur_park_my_slots') || '[]');
    } catch {
      return [];
    }
  });
  const [toast, setToast] = useState(null);
  const [busySlotId, setBusySlotId] = useState(null);

  function showToast(type, message) {
    setToast({ type, message });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 4500);
  }

  useEffect(() => {
    localStorage.setItem('nagpur_park_my_slots', JSON.stringify(mySessionSlotIds));
  }, [mySessionSlotIds]);

  async function fetchInitialState() {
    try {
      const res = await fetch('/api/state');
      const data = await res.json();
      setZones(data.zones || []);
      setSlots(data.slots || []);
      if (data.metrics) setMetrics(data.metrics);
      setActivity(data.activity || []);
    } catch {
      showToast('error', 'Unable to reach NagpurPark server.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchInitialState();

    const evtSource = new EventSource('/api/events');
    const handleUpdate = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.zones) setZones(data.zones);
        if (data.slots) setSlots(data.slots);
        if (data.metrics) setMetrics(data.metrics);
        if (data.activity) setActivity(data.activity);
      } catch {
        // ignore malformed SSE chunk
      }
    };

    evtSource.addEventListener('state_update', handleUpdate);
    evtSource.addEventListener('slot_occupied', handleUpdate);
    evtSource.addEventListener('slot_released', handleUpdate);
    evtSource.addEventListener('state_reset', handleUpdate);

    return () => {
      evtSource.close();
    };
  }, []);

  function detectRealGps() {
    if (!navigator.geolocation) {
      showToast('error', 'Geolocation is not supported by this browser.');
      return;
    }
    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCustomerLoc({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          source: 'Live Device GPS',
        });
        setGpsLoading(false);
        showToast('success', 'Live GPS location updated!');
      },
      (err) => {
        setGpsLoading(false);
        showToast('error', `GPS error: ${err.message}`);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  const filteredSlots = useMemo(() => {
    return slots.filter((slot) => {
      if (selectedZone !== 'ALL' && slot.zone !== selectedZone) return false;
      if (vehicleFilter !== 'ALL') {
        if (slot.vehicleType !== 'BOTH' && slot.vehicleType !== vehicleFilter) return false;
      }
      return true;
    });
  }, [slots, selectedZone, vehicleFilter]);

  const selectedSlot = useMemo(() => {
    return (
      filteredSlots.find((s) => s.id === selectedSlotId) ||
      slots.find((s) => s.id === selectedSlotId) ||
      filteredSlots[0] ||
      null
    );
  }, [filteredSlots, slots, selectedSlotId]);

  const myActiveSlots = useMemo(() => {
    return slots.filter((s) => s.status === 'occupied' && mySessionSlotIds.includes(s.id));
  }, [slots, mySessionSlotIds]);

  const availableCount = slots.filter((s) => s.status === 'available').length;
  const occupiedCount = slots.length - availableCount;

  async function handleEntrySubmit(slot, formValues) {
    try {
      const res = await fetch(`/api/slots/${slot.id}/enter`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerLat: customerLoc.lat,
          customerLng: customerLoc.lng,
          ...formValues,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        return data.error || 'Entry registration failed.';
      }

      setMySessionSlotIds((prev) => (prev.includes(slot.id) ? prev : [...prev, slot.id]));
      setSelectedSlotId(slot.id);
      setEntrySlot(null);
      showToast('success', data.message);
      return null;
    } catch {
      // Offline / standalone fallback so Entry Registration never fails with a network error
      const dist = haversineMeters(customerLoc.lat, customerLoc.lng, slot.lat, slot.lng);
      if (dist > 100) {
        return `You are ${dist}m away from ${slot.code}. Move within 100m to open Entry Registration.`;
      }
      const cleanPwd = String(formValues.exitPassword || '').trim();
      setSlots((prev) =>
        prev.map((s) =>
          s.id === slot.id
            ? {
                ...s,
                status: 'occupied',
                totalCheckIns: (s.totalCheckIns || 0) + 1,
                currentSession: {
                  sessionId: `SES-LOCAL-${Date.now()}`,
                  vehicleType: formValues.vehicleType,
                  vehicleNo: formValues.vehicleNo,
                  customerName: formValues.customerName,
                  mobileMasked: formValues.mobileNumber,
                  localExitPassword: cleanPwd,
                  passwordProtected: true,
                  checkedInAt: new Date().toISOString(),
                },
              }
            : s
        )
      );
      setMetrics((m) => ({
        ...m,
      }));
      setMySessionSlotIds((prev) => (prev.includes(slot.id) ? prev : [...prev, slot.id]));
      setSelectedSlotId(slot.id);
      setEntrySlot(null);
      showToast('success', `Entry Registered (${dist}m away)! ${formValues.vehicleNo} parked at ${slot.code}.`);
      return null;
    }
  }

  async function handleExitSubmit(e) {
    e.preventDefault();
    if (!exitPromptSlot) return;
    setExitPromptError('');
    setBusySlotId(exitPromptSlot.id);
    try {
      const res = await fetch(`/api/slots/${exitPromptSlot.id}/exit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ exitPassword: exitPasswordInput }),
      });
      const data = await res.json();
      if (!res.ok) {
        setExitPromptError(data.error || 'Incorrect Exit Password.');
        return;
      }

      setMySessionSlotIds((prev) => prev.filter((id) => id !== exitPromptSlot.id));
      setExitPromptSlot(null);
      setExitPasswordInput('');
      setExitPromptError('');
      showToast('success', data.message);
    } catch {
      // Offline / standalone fallback with strict password check
      const entered = String(exitPasswordInput || '').trim();
      const expected =
        exitPromptSlot.currentSession?.localExitPassword ||
        (exitPromptSlot.currentSession?.isDemoSeed ? '1234' : null);
      if (!expected || entered !== expected) {
        setExitPromptError(
          'Incorrect Password! Password must match the customer password entered at Entry Registration.'
        );
        return;
      }
      setSlots((prev) =>
        prev.map((s) =>
          s.id === exitPromptSlot.id ? { ...s, status: 'available', currentSession: null } : s
        )
      );
      setMetrics((m) => ({
        ...m,
        completedSessionsToday: m.completedSessionsToday + 1,
      }));
      setMySessionSlotIds((prev) => prev.filter((id) => id !== exitPromptSlot.id));
      const exitedCode = exitPromptSlot.code;
      setExitPromptSlot(null);
      setExitPasswordInput('');
      setExitPromptError('');
      showToast('success', `Password Verified! Slot ${exitedCode} is now empty and AVAILABLE.`);
    } finally {
      setBusySlotId(null);
    }
  }

  async function handleResetDemo() {
    try {
      const res = await fetch('/api/reset', { method: 'POST' });
      if (res.ok) {
        setMySessionSlotIds([]);
        setEntrySlot(null);
        setExitPromptSlot(null);
        showToast('success', 'Nagpur side-lane slots reset to initial demo state.');
      }
    } catch {
      showToast('error', 'Reset failed.');
    }
  }

  function openGoogleMaps(slot) {
    window.open(
      `https://www.google.com/maps/search/?api=1&query=${slot.lat},${slot.lng}`,
      '_blank',
      'noopener,noreferrer'
    );
  }

  function renderSlotCard(slot, isSheet = false) {
    const isAvailable = slot.status === 'available';
    const distanceToSlot = haversineMeters(customerLoc.lat, customerLoc.lng, slot.lat, slot.lng);
    const within100m = distanceToSlot <= 100;

    return (
      <div
        key={slot.id}
        className={`${isSheet ? 'slot-sheet' : 'slot-card'} ${selectedSlot?.id === slot.id && !isSheet ? 'selected' : ''}`}
        onClick={() => !isSheet && setSelectedSlotId(slot.id)}
      >
        <div className="slot-header">
          <div>
            <span className="slot-code-badge">
              {slot.code} • {slot.zone}
            </span>
            <h3 className="slot-title">{slot.sideLane}</h3>
            <p className="slot-sub">
              {slot.distanceMeters}m {t.awayFromMain} <strong>{slot.mainStreet}</strong> ({slot.walkSeconds}s {t.walkTime})
            </p>
          </div>
          <span className={`status-badge ${slot.status}`}>
            {isAvailable ? t.available : t.occupied}
          </span>
        </div>

        <div className="meta-row">
          <span className="meta-tag">
            <ShieldCheck size={13} color="#0f766e" /> {slot.trustBadge}
          </span>
          <span className="meta-tag">{slot.capacityLabel}</span>
          <span
            className="meta-tag"
            style={{
              background: within100m ? '#dcfce7' : '#fef3c7',
              color: within100m ? '#166534' : '#92400e',
              borderColor: within100m ? '#86efac' : '#fde68a',
            }}
          >
            <MapPin size={12} /> {distanceToSlot}m from you {within100m ? '(<=100m)' : '(>100m)'}
          </span>
        </div>

        {!isAvailable && slot.currentSession && (
          <div
            style={{
              background: '#fef2f2',
              border: '1px solid #fecaca',
              borderRadius: 10,
              padding: '8px 10px',
              fontSize: '0.75rem',
              color: '#991b1b',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontWeight: 700 }}>
              <Lock size={12} /> Occupied • Password Protected
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
              <Clock size={12} />
              {Math.max(1, Math.round((Date.now() - new Date(slot.currentSession.checkedInAt).getTime()) / 60000))}m
            </span>
          </div>
        )}

        <div className="action-row" onClick={(e) => e.stopPropagation()}>
          {isAvailable ? (
            <button
              className="btn btn-primary"
              disabled={!within100m}
              onClick={() => setEntrySlot(slot)}
              title={within100m ? 'Open Entry Registration' : 'Move within 100m of this slot'}
            >
              <UserPlus size={16} />
              {within100m ? t.entryRegistration : `${t.moveWithin100m} (${distanceToSlot}m)`}
            </button>
          ) : (
            <button
              className="btn btn-exit"
              onClick={() => {
                setExitPromptSlot(slot);
                setExitPasswordInput('');
                setExitPromptError('');
                setShowExitPromptPwd(false);
              }}
            >
              <LogOut size={16} />
              {t.exitParking}
            </button>
          )}
          <button className="btn btn-outline" onClick={() => openGoogleMaps(slot)} title="Open in Google Maps">
            <Navigation size={16} />
            {t.navigate}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <header className="top-header">
        <div className="header-row">
          <div className="brand">
            <img className="brand-wordmark" src="/smart-park-wordmark.svg" alt="Smart Park — Easy Parking in Nagpur" />
          </div>

          <div className="header-actions">
            <button className="pill-btn" onClick={() => { setGuideStep(0); setGuideOpen(true); }} title="Open parking guide" aria-label="Open parking guide">
              <BookOpen size={14} /> Guide
            </button>
            <label className="language-picker" title="Choose language">
              <Languages size={14} />
              <select aria-label="Choose language" value={lang} onChange={(e) => changeLanguage(e.target.value)}>
                <option value="en">EN</option>
                <option value="mr">मराठी</option>
                <option value="hi">हिन्दी</option>
              </select>
            </label>
          </div>
        </div>

        <div className="summary-strip">
          <div className="summary-chip">
            <span>{t.available}</span>
            <strong style={{ color: '#bbf7d0' }}>{availableCount}</strong>
          </div>
          <div className="summary-chip">
            <span>{t.occupied}</span>
            <strong style={{ color: '#fecaca' }}>{occupiedCount}</strong>
          </div>
        </div>
      </header>

      {toast && (
        <div className={`toast ${toast.type}`} role="status">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            {toast.type === 'success' ? <CheckCircle2 size={18} /> : <XCircle size={18} />}
            {toast.message}
          </span>
        </div>
      )}

      {myActiveSlots.map((activeSlot) => (
        <div key={activeSlot.id} className="active-parking-banner">
          <div className="active-parking-info">
            <h4>
              {t.activeParkingTitle} {activeSlot.code} ({activeSlot.sideLane})
            </h4>
            <p>{t.vacatePrompt}</p>
          </div>
          <button
            className="btn btn-exit"
            style={{ flex: 'none', padding: '8px 12px', fontSize: '0.76rem' }}
            onClick={() => {
              setExitPromptSlot(activeSlot);
              setExitPasswordInput('');
              setExitPromptError('');
              setShowExitPromptPwd(false);
            }}
          >
            <LogOut size={15} /> Exit
          </button>
        </div>
      ))}

      {true && (
        <div className="filter-bar">
          {/* Customer GPS / Proximity Bar */}
          <div
            style={{
              background: '#ffffff',
              border: '1px solid #cbd5e1',
              borderRadius: 12,
              padding: '7px 10px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
              fontSize: '0.74rem',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
              <LocateFixed size={15} color="#0f766e" style={{ flexShrink: 0 }} />
              <select
                aria-label="Customer GPS Location"
                value={
                  LOCATION_PRESETS.find((p) => p.label === customerLoc.source)?.id || 'custom'
                }
                onChange={(e) => {
                  const preset = LOCATION_PRESETS.find((p) => p.id === e.target.value);
                  if (preset) {
                    setCustomerLoc({ lat: preset.lat, lng: preset.lng, source: preset.label });
                  }
                }}
                style={{
                  border: 'none',
                  background: 'transparent',
                  fontWeight: 700,
                  fontSize: '0.75rem',
                  color: '#0f172a',
                  outline: 'none',
                }}
              >
                {LOCATION_PRESETS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {lang === 'mr' ? ({sitabuldi:'सीताबर्डीजवळ',dharampeth:'धरमपेठजवळ',sadar:'सदरजवळ',far:'१०० मी. पेक्षा दूर',mahal:'महालजवळ',ramdaspeth:'रामदासपेठजवळ','dharampeth-extension':'धरमपेठ विस्ताराजवळ',gandhibagh:'गांधीबागजवळ'}[p.id]) : lang === 'hi' ? ({sitabuldi:'सीताबर्डी के पास',dharampeth:'धरमपेठ के पास',sadar:'सदर के पास',far:'100 मीटर से दूर',mahal:'महाल के पास',ramdaspeth:'रामदासपेठ के पास','dharampeth-extension':'धरमपेठ विस्तार के पास',gandhibagh:'गांधीबाग के पास'}[p.id]) : p.label}
                  </option>
                ))}
                {!LOCATION_PRESETS.some((p) => p.label === customerLoc.source) && (
                  <option value="custom">{customerLoc.source}</option>
                )}
              </select>
            </div>
            <button
              className="chip"
              style={{ padding: '4px 9px', fontSize: '0.7rem' }}
              onClick={detectRealGps}
              disabled={gpsLoading}
            >
              {gpsLoading ? 'Locating...' : 'Use Real GPS'}
            </button>
          </div>

          <div className="area-filter-row">
            <button className="area-scroll-button" type="button" aria-label="Scroll areas left" onClick={() => areaScrollRef.current?.scrollBy({ left: -190, behavior: 'smooth' })}><ChevronLeft size={17} /></button>
          <div className="scroll-chips area-scroll-chips" ref={areaScrollRef}>
            {['ALL', ...zones.map((zone) => zone.id)].map((z) => (
              <button
                key={z}
                className={`chip ${selectedZone === z ? 'active' : ''}`}
                onClick={() => {
                  setSelectedZone(z);
                  if (z !== 'ALL') {
                    const firstInArea = slots.find((slot) => slot.zone === z);
                    if (firstInArea) setSelectedSlotId(firstInArea.id);
                  }
                }}
              >
                {z === 'ALL' ? t.allZones : (() => { const zone = zones.find((item) => item.id === z); return lang === 'mr' || lang === 'hi' ? (zone?.marathiName || z) : (zone?.name || z); })()}
              </button>
            ))}
          </div>
            <button className="area-scroll-button" type="button" aria-label="Scroll areas right" onClick={() => areaScrollRef.current?.scrollBy({ left: 190, behavior: 'smooth' })}><ChevronRight size={17} /></button>
          </div>

          <div className="scroll-chips">
            {[
              { id: 'ALL', label: t.allVehicles },
              { id: '2W', label: t.twoWheeler },
              { id: '4W', label: t.fourWheeler },
            ].map((vf) => (
              <button
                key={vf.id}
                className={`chip ${vehicleFilter === vf.id ? 'active' : ''}`}
                onClick={() => setVehicleFilter(vf.id)}
              >
                {vf.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <main className="main-content">
        {loading ? (
          <div className="slot-card" style={{ textAlign: 'center', padding: 28 }}>
            Loading Nagpur side-lane parking map...
          </div>
        ) : activeTab === 'map' ? (
          <>
            <NagpurMap
              slots={filteredSlots}
              selectedZone={selectedZone}
              selectedSlotId={selectedSlot?.id}
              onSelectSlot={(id) => setSelectedSlotId(id)}
              lang={lang}
            />

            {selectedSlot && renderSlotCard(selectedSlot, true)}

            <div className="slot-card" style={{ background: '#f8fafc' }}>
              <h4 style={{ margin: 0, fontSize: '0.84rem', fontWeight: 800 }}>{t.howItWorksTitle}</h4>
              <div style={{ fontSize: '0.76rem', color: '#475569', display: 'flex', flexDirection: 'column', gap: 4 }}>
                {lang === 'mr' ? <><div>१. कोणत्याही <strong>हिरव्या (उपलब्ध)</strong> जागेपासून <strong>१०० मीटर</strong>च्या आत या.</div><div>२. <strong>एन्ट्री नोंदणी</strong> निवडा आणि वाहन क्रमांक, नाव, मोबाइल व एक्झिट पासवर्ड भरा; जागा <strong>उपलब्ध नाही</strong> अशी दिसेल.</div><div>३. जाताना <strong>पार्किंग एक्झिट</strong> निवडा आणि तोच पासवर्ड भरा; जागा पुन्हा <strong>उपलब्ध</strong> होईल.</div></> : lang === 'hi' ? <><div>१. किसी भी <strong>हरी (उपलब्ध)</strong> पार्किंग जगह से <strong>100 मीटर</strong> के भीतर आएँ।</div><div>२. <strong>पार्किंग दर्ज करें</strong> चुनें और वाहन नंबर, नाम, मोबाइल व निकास पासवर्ड भरें; जगह <strong>उपलब्ध नहीं</strong> दिखेगी।</div><div>३. जाते समय <strong>पार्किंग से बाहर जाएँ</strong> चुनें और वही पासवर्ड डालें; जगह फिर <strong>उपलब्ध</strong> हो जाएगी।</div></> : <><div>1. Move within <strong>100 metres</strong> of any <strong>Green (Available)</strong> side-lane slot.</div><div>2. Tap <strong>Entry Registration</strong>, enter Vehicle Plate, Name, Mobile &amp; Exit Password &rarr; slot becomes <strong>Not Available</strong>.</div><div>3. When leaving, tap <strong>Exit Parking</strong> &amp; enter the exact same password &rarr; slot becomes <strong>Available</strong>.</div></>}
              </div>
            </div>
          </>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {filteredSlots.map((slot) => renderSlotCard(slot, false))}
          </div>
        )}
      </main>

      <nav
        className="bottom-nav"
        aria-label="Primary Navigation"
        style={{ gridTemplateColumns: 'repeat(2, 1fr)' }}
      >
        <button
          className={`nav-item ${activeTab === 'map' ? 'active' : ''}`}
          onClick={() => setActiveTab('map')}
        >
          <MapPin size={20} />
          <span>{t.mapTab}</span>
        </button>

        <button
          className={`nav-item ${activeTab === 'lanes' ? 'active' : ''}`}
          onClick={() => setActiveTab('lanes')}
        >
          <List size={20} />
          <span>{t.lanesTab}</span>
        </button>
      </nav>

      {guideOpen && (
        <div className="guide-backdrop" role="presentation" onClick={closeGuide}>
          <section className="guide-card" role="dialog" aria-modal="true" aria-labelledby="guide-title" onClick={(e) => e.stopPropagation()}>
            <button className="guide-close" onClick={closeGuide} aria-label="Close guide"><X size={19} /></button>
            <div className="guide-art"><span className="guide-art-orbit orbit-one" /><span className="guide-art-orbit orbit-two" /><div className="guide-art-icon">{guideSteps[guideStep].icon}</div><span className="guide-spark spark-one">✦</span><span className="guide-spark spark-two">✦</span></div>
            <div className="guide-copy"><label className="guide-language-label">{guideCopy.pick}<select aria-label={guideCopy.pick} value={lang} onChange={(e) => changeLanguage(e.target.value)}><option value="en">English</option><option value="mr">मराठी</option><option value="hi">हिन्दी</option></select></label><div className="guide-eyebrow">{guideStep === 0 ? guideCopy.welcome : ({en:['','STEP 2 · GET CLOSE','STEP 3 · PARK & GO'],mr:['','पायरी २ · जवळ जा','पायरी ३ · पार्क करा'],hi:['','चरण २ · पास पहुँचें','चरण ३ · पार्क करें']}[lang][guideStep])}</div><h2 id="guide-title">{({en:['Explore nearby parking','Head to the parking spot','Register, then leave easily'],mr:['जवळचे पार्किंग शोधा','पार्किंगच्या जागेपर्यंत जा','नोंदणी करा आणि निघताना एक्झिट करा'],hi:['पास में पार्किंग खोजें','पार्किंग तक पहुँचें','रजिस्टर करें और आसानी से निकलें']}[lang][guideStep])}</h2><p>{({en:['Browse the map or lane list. Green markers are available; red markers are occupied. Use area and vehicle filters to narrow your search.','Choose your area or use live GPS. Entry registration is available when you are within 100 metres of a parking space.','Tap Entry Registration and add your vehicle details and an exit password. When you return, tap Exit Parking and enter that same password.'][guideStep],mr:['नकाशा किंवा लेन सूची पहा. हिरवी चिन्हे उपलब्ध आणि लाल चिन्हे भरलेली जागा दाखवतात. परिसर व वाहनानुसार फिल्टर करा.','तुमचा परिसर निवडा किंवा GPS वापरा. पार्किंग जागेपासून १०० मीटरच्या आत आल्यावर नोंदणी करता येते.','एन्ट्री नोंदणीवर टॅप करून वाहनाची माहिती व एक्झिट पासवर्ड भरा. परत आल्यावर त्याच पासवर्डने एक्झिट करा.'][guideStep],hi:['नक्शे या लेन सूची में देखें। हरे निशान खाली और लाल निशान भरी जगह बताते हैं। क्षेत्र और वाहन के अनुसार फ़िल्टर करें।','अपना क्षेत्र चुनें या लाइव GPS इस्तेमाल करें। पार्किंग से 100 मीटर के भीतर आने पर एंट्री दर्ज करें।','पार्किंग दर्ज करें पर टैप करके वाहन की जानकारी और निकास पासवर्ड भरें। लौटने पर उसी पासवर्ड से बाहर जाएँ।'][guideStep]}[lang])}</p><div className="guide-tip"><ShieldCheck size={17} /><span>{({en:['Tap a marker or parking card to see its details.','Allow location access for the most accurate distance.','Keep your exit password somewhere you can remember.'][guideStep],mr:['तपशील पाहण्यासाठी नकाशावरील चिन्ह किंवा पार्किंग कार्ड निवडा.','अचूक अंतरासाठी लोकेशनची परवानगी द्या.','एक्झिट पासवर्ड लक्षात ठेवा.'][guideStep],hi:['विवरण देखने के लिए निशान या पार्किंग कार्ड चुनें।','सही दूरी के लिए लोकेशन की अनुमति दें।','निकास पासवर्ड याद रखें।'][guideStep]}[lang])}</span></div></div>
            <div className="guide-footer"><div className="guide-dots">{guideSteps.map((_, i) => <span key={i} className={i === guideStep ? 'current' : ''} />)}</div><div className="guide-actions">{guideStep > 0 && <button className="guide-back" onClick={() => setGuideStep((s) => s - 1)}><ArrowLeft size={16} /> {lang === 'en' ? 'Back' : lang === 'mr' ? 'मागे' : 'पीछे'}</button>}<button className="guide-next" onClick={() => guideStep < guideSteps.length - 1 ? setGuideStep((s) => s + 1) : closeGuide()}>{guideStep < guideSteps.length - 1 ? <> {lang === 'en' ? 'Next' : lang === 'mr' ? 'पुढे' : 'आगे'} <ArrowRight size={16} /></> : guideCopy.start}</button></div></div>
            {guideStep === 0 && <button className="guide-skip" onClick={closeGuide}>{guideCopy.skip}</button>}
          </section>
        </div>
      )}

      {installPrompt && !guideOpen && (
        <div className="guide-backdrop" role="presentation" onClick={closeInstallGuide}>
          <section className="guide-card install-card" role="dialog" aria-modal="true" aria-labelledby="install-title" onClick={(e) => e.stopPropagation()}>
            <button className="guide-close" onClick={closeInstallGuide} aria-label="Close install options"><X size={19} /></button>
            <div className="guide-art install-art"><img className="install-logo" src="/smart-park-mark.svg" alt="Smart Park app logo" /><span className="install-badge"><Download size={16} /></span></div>
            <div className="guide-copy"><label className="guide-language-label">{guideCopy.pick}<select aria-label={guideCopy.pick} value={lang} onChange={(e) => changeLanguage(e.target.value)}><option value="en">English</option><option value="mr">मराठी</option><option value="hi">हिन्दी</option></select></label><div className="guide-eyebrow">{guideCopy.installEyebrow}</div><h2 id="install-title">{guideCopy.installTitle}</h2><p>{guideCopy.installBody}</p>
              {installHelp && <div className="guide-tip"><Download size={17} /><span>{guideCopy.manual}</span></div>}
              {!installHelp && <div className="guide-tip"><ShieldCheck size={17} /><span>{guideCopy.installTip}</span></div>}
            </div>
            <div className="install-actions"><button className="guide-next" onClick={installApp}><Download size={17} /> {guideCopy.install}</button><button className="guide-back" onClick={closeInstallGuide}>{guideCopy.continue}</button></div>
          </section>
        </div>
      )}

      {/* 100m Proximity Entry Registration Modal */}
      <EntryModal
        slot={entrySlot}
        distanceMeters={
          entrySlot ? haversineMeters(customerLoc.lat, customerLoc.lng, entrySlot.lat, entrySlot.lng) : 0
        }
        onClose={() => setEntrySlot(null)}
        onSubmitEntry={handleEntrySubmit}
        lang={lang}
      />

      {/* Exit Password Verification Modal */}
      {exitPromptSlot && (
        <div className="modal-backdrop" onClick={() => setExitPromptSlot(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <span className="slot-code-badge">{exitPromptSlot.code} • {exitPromptSlot.zone}</span>
                <h3 className="modal-title">Exit Parking — Verify Password</h3>
              </div>
              <button className="icon-close" onClick={() => setExitPromptSlot(null)} aria-label="Close">
                <X size={18} />
              </button>
            </div>

            <p style={{ margin: '0 0 10px', fontSize: '0.8rem', color: '#475569' }}>
              Enter the exact Customer Exit Password set during Entry Registration to exit slot <strong>{exitPromptSlot.code}</strong>.
            </p>

            {exitPromptSlot.currentSession?.isDemoSeed && (
              <div style={{ fontSize: '0.74rem', color: '#0369a1', background: '#eff6ff', padding: '6px 10px', borderRadius: 8, marginBottom: 10 }}>
                Demo pre-parked slot password: <strong>1234</strong>
              </div>
            )}

            {exitPromptError && (
              <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#b91c1c', background: '#fef2f2', border: '1px solid #fecaca', padding: '8px 10px', borderRadius: 8, marginBottom: 10 }}>
                {exitPromptError}
              </div>
            )}

            <form onSubmit={handleExitSubmit}>
              <div className="form-group" style={{ position: 'relative' }}>
                <label className="form-label">Customer Exit Password *</label>
                <input
                  type={showExitPromptPwd ? 'text' : 'password'}
                  className="form-input"
                  style={{ paddingRight: 38 }}
                  autoFocus
                  placeholder="Enter your Exit Password"
                  value={exitPasswordInput}
                  onChange={(e) => setExitPasswordInput(e.target.value)}
                />
                <button
                  type="button"
                  onClick={() => setShowExitPromptPwd((v) => !v)}
                  aria-label="Toggle password visibility"
                  style={{
                    position: 'absolute',
                    right: 8,
                    bottom: 9,
                    border: 'none',
                    background: 'transparent',
                    cursor: 'pointer',
                    color: '#64748b',
                  }}
                >
                  {showExitPromptPwd ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>

              <button
                type="submit"
                className="btn btn-exit"
                style={{ width: '100%' }}
                disabled={!exitPasswordInput.trim() || busySlotId === exitPromptSlot.id}
              >
                <Lock size={16} />
                {busySlotId === exitPromptSlot.id ? 'Verifying...' : 'Verify Password & Exit Parking'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
