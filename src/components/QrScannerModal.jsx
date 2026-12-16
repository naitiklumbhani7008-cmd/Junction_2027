import React, { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { Camera, Upload, Zap, X, AlertCircle, Lock, Eye, EyeOff } from 'lucide-react';

function normalizeAndValidateVehicleNo(raw) {
  const compact = String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const stdMatch = compact.match(/^([A-Z]{2})([0-9]{2})([A-Z]{1,3})([0-9]{4})$/);
  if (stdMatch) {
    return {
      valid: true,
      formatted: `${stdMatch[1]}-${stdMatch[2]}-${stdMatch[3]}-${stdMatch[4]}`,
    };
  }
  const bhMatch = compact.match(/^([0-9]{2})(BH)([0-9]{4})([A-Z]{1,2})$/);
  if (bhMatch) {
    return {
      valid: true,
      formatted: `${bhMatch[1]}-${bhMatch[2]}-${bhMatch[3]}-${bhMatch[4]}`,
    };
  }
  return { valid: false, formatted: compact };
}

export default function QrScannerModal({
  isOpen,
  onClose,
  onScanSubmit,
  pendingGeneratedQr,
  lang = 'en',
}) {
  const [tab, setTab] = useState(pendingGeneratedQr ? 'instant' : 'camera');
  const [cameraError, setCameraError] = useState('');
  const [formError, setFormError] = useState('');
  const [manualPayload, setManualPayload] = useState(pendingGeneratedQr?.payloadString || '');

  // Check-In fields
  const [vehicleType, setVehicleType] = useState('2W');
  const [vehicleNo, setVehicleNo] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [exitPassword, setExitPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);

  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const rafRef = useRef(null);

  useEffect(() => {
    setFormError('');
    setCameraError('');
    setExitPassword('');
    setConfirmPassword('');
    setShowPassword(false);

    if (pendingGeneratedQr?.payloadString) {
      setManualPayload(pendingGeneratedQr.payloadString);
      setTab('instant');
      const prefType = pendingGeneratedQr.slot?.vehicleType;
      if (prefType === '4W') setVehicleType('4W');
      else setVehicleType('2W');
    }
  }, [pendingGeneratedQr, isOpen]);

  const parsedPreview = (() => {
    try {
      return JSON.parse(manualPayload);
    } catch {
      return null;
    }
  })();

  const isReleasePreview = parsedPreview?.action === 'RELEASE';

  useEffect(() => {
    if (!isOpen || tab !== 'camera') {
      stopCamera();
      return;
    }

    let cancelled = false;

    async function startCamera() {
      setCameraError('');
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError('Camera API unavailable in this browser. Use "Upload QR" or "Instant Scan".');
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
          rafRef.current = requestAnimationFrame(scanFrame);
        }
      } catch (err) {
        setCameraError(
          `Camera access unavailable (${err.message || 'permission denied'}). Use "Upload QR" or "Instant Scan" tab.`
        );
      }
    }

    function scanFrame() {
      if (cancelled) return;
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (video && canvas && video.readyState === video.HAVE_ENOUGH_DATA) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(imageData.data, imageData.width, imageData.height, {
          inversionAttempts: 'dontInvert',
        });
        if (code?.data) {
          stopCamera();
          setManualPayload(code.data);
          setTab('instant');
          return;
        }
      }
      rafRef.current = requestAnimationFrame(scanFrame);
    }

    startCamera();

    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [isOpen, tab]);

  function stopCamera() {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }

  async function submitPayload(payloadText) {
    if (!payloadText || submitting) return;
    setFormError('');

    let parsed = null;
    try {
      parsed = JSON.parse(payloadText);
    } catch {
      parsed = null;
    }

    const isRelease = parsed?.action === 'RELEASE';
    let formattedPlate = vehicleNo.trim().toUpperCase();

    if (isRelease) {
      if (!exitPassword.trim()) {
        setFormError('Please enter the Customer Exit Password to vacate this slot.');
        return;
      }
    } else {
      const plateCheck = normalizeAndValidateVehicleNo(vehicleNo);
      if (!plateCheck.valid) {
        setFormError('Invalid Number Plate! Use general RTO format like MH-31-AB-1234 or 22-BH-1234-AA.');
        return;
      }
      formattedPlate = plateCheck.formatted;

      if (!customerName.trim() || customerName.trim().length < 2) {
        setFormError('Please enter Customer Name.');
        return;
      }
      const digits = mobileNumber.replace(/\D/g, '');
      if (digits.length < 10) {
        setFormError('Please enter a valid 10-digit Mobile Number.');
        return;
      }
      if (!exitPassword.trim() || exitPassword.trim().length < 4) {
        setFormError('Please set an Exit Password (at least 4 characters) to protect your parking.');
        return;
      }
      if (exitPassword.trim() !== confirmPassword.trim()) {
        setFormError('Exit Password and Confirm Password do not match.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const errMsg = await onScanSubmit({
        payload: payloadText,
        vehicleType,
        vehicleNo: formattedPlate,
        customerName: customerName.trim(),
        mobileNumber: mobileNumber.trim(),
        exitPassword: exitPassword.trim(),
      });
      if (errMsg) {
        setFormError(errMsg);
      } else {
        setVehicleNo('');
        setCustomerName('');
        setMobileNumber('');
        setExitPassword('');
        setConfirmPassword('');
      }
    } finally {
      setSubmitting(false);
    }
  }

  function handleImageUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const decoded = jsQR(imageData.data, imageData.width, imageData.height);
        if (decoded?.data) {
          setManualPayload(decoded.data);
          setTab('instant');
        } else {
          setCameraError('Could not detect a valid QR code in the uploaded image.');
        }
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  if (!isOpen) return null;

  const plateCheckLive = vehicleNo.trim() ? normalizeAndValidateVehicleNo(vehicleNo) : null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3 className="modal-title">
            {lang === 'mr' ? 'QR कोड स्कॅनर' : 'NagpurPark QR Scanner'}
          </h3>
          <button className="icon-close" onClick={onClose} aria-label="Close scanner">
            <X size={18} />
          </button>
        </div>

        <div className="scanner-tabs">
          <button
            className={`scanner-tab ${tab === 'camera' ? 'active' : ''}`}
            onClick={() => setTab('camera')}
          >
            <Camera size={14} style={{ verticalAlign: '-2px', marginRight: 4 }} />
            Camera
          </button>
          <button
            className={`scanner-tab ${tab === 'upload' ? 'active' : ''}`}
            onClick={() => setTab('upload')}
          >
            <Upload size={14} style={{ verticalAlign: '-2px', marginRight: 4 }} />
            Upload QR
          </button>
          <button
            className={`scanner-tab ${tab === 'instant' ? 'active' : ''}`}
            onClick={() => setTab('instant')}
          >
            <Zap size={14} style={{ verticalAlign: '-2px', marginRight: 4 }} />
            Instant Scan
          </button>
        </div>

        {formError && (
          <div
            style={{
              background: '#fef2f2',
              border: '1px solid #fecaca',
              color: '#b91c1c',
              borderRadius: 10,
              padding: '8px 10px',
              fontSize: '0.78rem',
              fontWeight: 700,
              marginBottom: 10,
            }}
          >
            {formError}
          </div>
        )}

        {isReleasePreview ? (
          <div
            style={{
              background: '#fff7ed',
              border: '1px solid #fed7aa',
              borderRadius: 12,
              padding: 10,
              marginBottom: 10,
            }}
          >
            <div style={{ fontSize: '0.78rem', fontWeight: 800, color: '#9a3412', marginBottom: 6, display: 'flex', alignItems: 'center', gap: 5 }}>
              <Lock size={14} /> Enter Customer Exit Password to Confirm Exit
            </div>
            <div className="form-group" style={{ marginBottom: 0, position: 'relative' }}>
              <input
                type={showPassword ? 'text' : 'password'}
                className="form-input"
                style={{ paddingRight: 38 }}
                placeholder="Enter your Exit Password"
                value={exitPassword}
                onChange={(e) => setExitPassword(e.target.value)}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label="Toggle password visibility"
                style={{
                  position: 'absolute',
                  right: 8,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  border: 'none',
                  background: 'transparent',
                  cursor: 'pointer',
                  color: '#64748b',
                }}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>
        ) : (
          <div
            style={{
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: 12,
              padding: 10,
              marginBottom: 10,
            }}
          >
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.35fr', gap: 8, marginBottom: 8 }}>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Vehicle Type *</label>
                <select
                  className="form-input"
                  value={vehicleType}
                  onChange={(e) => setVehicleType(e.target.value)}
                >
                  <option value="2W">Two-Wheeler (2W)</option>
                  <option value="4W">Four-Wheeler (4W)</option>
                </select>
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Number Plate * (RTO Format)</label>
                <input
                  className="form-input"
                  placeholder="MH-31-AB-1234"
                  maxLength={16}
                  value={vehicleNo}
                  onChange={(e) => setVehicleNo(e.target.value.toUpperCase())}
                />
                {plateCheckLive && (
                  <div
                    style={{
                      fontSize: '0.68rem',
                      marginTop: 3,
                      fontWeight: 700,
                      color: plateCheckLive.valid ? '#15803d' : '#b91c1c',
                    }}
                  >
                    {plateCheckLive.valid
                      ? `Valid RTO Plate: ${plateCheckLive.formatted}`
                      : 'Use format: MH-31-AB-1234 or 22-BH-1234-AA'}
                  </div>
                )}
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 8 }}>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Customer Name *</label>
                <input
                  className="form-input"
                  placeholder="Full Name"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                />
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Mobile Number *</label>
                <input
                  type="tel"
                  className="form-input"
                  placeholder="98XXXXXXXX"
                  maxLength={12}
                  value={mobileNumber}
                  onChange={(e) => setMobileNumber(e.target.value)}
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <div className="form-group" style={{ marginBottom: 0, position: 'relative' }}>
                <label className="form-label">Set Exit Password *</label>
                <input
                  type={showPassword ? 'text' : 'password'}
                  className="form-input"
                  style={{ paddingRight: 34 }}
                  placeholder="Min 4 chars"
                  value={exitPassword}
                  onChange={(e) => setExitPassword(e.target.value)}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label="Toggle password visibility"
                  style={{
                    position: 'absolute',
                    right: 6,
                    bottom: 8,
                    border: 'none',
                    background: 'transparent',
                    cursor: 'pointer',
                    color: '#64748b',
                  }}
                >
                  {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Confirm Password *</label>
                <input
                  type={showPassword ? 'text' : 'password'}
                  className="form-input"
                  placeholder="Re-enter password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
              </div>
            </div>
          </div>
        )}

        {tab === 'camera' && (
          <div>
            <div className="camera-box">
              {cameraError ? (
                <div style={{ padding: 18, textAlign: 'center', fontSize: '0.82rem' }}>
                  <AlertCircle size={28} color="#fbbf24" style={{ marginBottom: 8 }} />
                  <div>{cameraError}</div>
                </div>
              ) : (
                <>
                  <video ref={videoRef} playsInline muted />
                  <div className="scan-reticle" />
                </>
              )}
              <canvas ref={canvasRef} style={{ display: 'none' }} />
            </div>
            <p style={{ fontSize: '0.75rem', color: '#64748b', textAlign: 'center', margin: '8px 0 0' }}>
              Point your mobile camera at the NagpurPark Check-In or Exit QR code.
            </p>
          </div>
        )}

        {tab === 'upload' && (
          <div style={{ padding: '14px', border: '2px dashed #cbd5e1', borderRadius: 14, textAlign: 'center' }}>
            <Upload size={28} color="#0f766e" style={{ marginBottom: 6 }} />
            <p style={{ margin: '0 0 10px', fontSize: '0.82rem', color: '#475569' }}>
              Select a saved/downloaded NagpurPark QR PNG image to scan.
            </p>
            <input type="file" accept="image/*" onChange={handleImageUpload} />
            {cameraError && (
              <p style={{ color: '#b91c1c', fontSize: '0.78rem', marginTop: 8 }}>{cameraError}</p>
            )}
          </div>
        )}

        {tab === 'instant' && (
          <div>
            {pendingGeneratedQr?.qrDataUrl && (
              <div style={{ textAlign: 'center', marginBottom: 8 }}>
                <img
                  src={pendingGeneratedQr.qrDataUrl}
                  alt="Generated QR ready to scan"
                  style={{ width: 110, height: 110, borderRadius: 10, border: '1px solid #e2e8f0' }}
                />
                <div style={{ fontSize: '0.74rem', color: '#475569', marginTop: 2 }}>
                  Ready to scan QR for <strong>{pendingGeneratedQr.slot?.code}</strong>
                </div>
              </div>
            )}

            <div className="form-group">
              <label className="form-label">QR Payload</label>
              <textarea
                className="form-input"
                rows={2}
                value={manualPayload}
                onChange={(e) => setManualPayload(e.target.value)}
                placeholder='{"app":"NAGPUR_PARK","slotId":"NGP-SBD-01",...}'
              />
            </div>

            <button
              className={isReleasePreview ? 'btn btn-exit' : 'btn btn-success'}
              style={{ width: '100%' }}
              disabled={!manualPayload.trim() || submitting}
              onClick={() => submitPayload(manualPayload)}
            >
              <Zap size={16} />
              {submitting
                ? 'Verifying...'
                : isReleasePreview
                  ? 'Verify Password & Scan Exit QR -> AVAILABLE'
                  : 'Scan Check-In QR -> Mark NOT AVAILABLE'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
