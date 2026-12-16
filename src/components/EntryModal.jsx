import React, { useEffect, useState } from 'react';
import { X, MapPin, Eye, EyeOff, CheckCircle2 } from 'lucide-react';

const VALID_INDIAN_STATE_CODES = new Set([
  'AN', 'AP', 'AR', 'AS', 'BR', 'CG', 'CH', 'DD', 'DL', 'DN',
  'GA', 'GJ', 'HP', 'HR', 'JH', 'JK', 'KA', 'KL', 'LA', 'LD',
  'MH', 'ML', 'MN', 'MP', 'MZ', 'NL', 'OD', 'OR', 'PB', 'PY',
  'RJ', 'SK', 'TN', 'TR', 'TS', 'UK', 'UP', 'WB',
]);

function normalizeAndValidateVehicleNo(raw) {
  const compact = String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const stdMatch = compact.match(/^([A-Z]{2})([0-9]{2})([A-Z]{1,3})([0-9]{4})$/);
  if (stdMatch) {
    const [, stateCode, rtoNum, series, digits] = stdMatch;
    if (!VALID_INDIAN_STATE_CODES.has(stateCode)) {
      return { valid: false, reason: `Unknown Indian RTO state "${stateCode}"` };
    }
    if (rtoNum === '00' || digits === '0000') {
      return { valid: false, reason: 'RTO code/number cannot be 00 / 0000' };
    }
    return {
      valid: true,
      formatted: `${stateCode}-${rtoNum}-${series}-${digits}`,
    };
  }
  const bhMatch = compact.match(/^([0-9]{2})(BH)([0-9]{4})([A-Z]{1,2})$/);
  if (bhMatch) {
    const [, yr, bh, digits, series] = bhMatch;
    if (digits === '0000') {
      return { valid: false, reason: 'BH series number cannot be 0000' };
    }
    return {
      valid: true,
      formatted: `${yr}-${bh}-${digits}-${series}`,
    };
  }
  return { valid: false, reason: 'Use Indian RTO format: MH-31-AB-1234 or 22-BH-1234-AA' };
}

function normalizeAndValidateIndianMobile(raw) {
  let digits = String(raw || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    digits = digits.slice(2);
  } else if (digits.length === 11 && digits.startsWith('0')) {
    digits = digits.slice(1);
  }
  if (!/^[6-9][0-9]{9}$/.test(digits)) {
    return { valid: false, reason: '10 digits starting with 6, 7, 8, or 9' };
  }
  if (/^(\d)\1{9}$/.test(digits)) {
    return { valid: false, reason: 'Repeated single digit not allowed' };
  }
  return { valid: true, formatted: digits };
}

export default function EntryModal({
  slot,
  distanceMeters,
  onClose,
  onSubmitEntry,
  lang = 'en',
}) {
  const [vehicleType, setVehicleType] = useState('2W');
  const [vehicleNo, setVehicleNo] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [exitPassword, setExitPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (slot) {
      setVehicleType(slot.vehicleType === '4W' ? '4W' : '2W');
      setVehicleNo('');
      setCustomerName('');
      setMobileNumber('');
      setExitPassword('');
      setConfirmPassword('');
      setFormError('');
      setShowPassword(false);
    }
  }, [slot]);

  if (!slot) return null;

  const plateCheckLive = vehicleNo.trim() ? normalizeAndValidateVehicleNo(vehicleNo) : null;
  const mobileCheckLive = mobileNumber.trim() ? normalizeAndValidateIndianMobile(mobileNumber) : null;

  async function handleSubmit(e) {
    e.preventDefault();
    setFormError('');

    const plateCheck = normalizeAndValidateVehicleNo(vehicleNo);
    if (!plateCheck.valid) {
      setFormError(plateCheck.reason || 'Invalid Indian RTO Number Plate.');
      return;
    }
    if (!customerName.trim() || customerName.trim().length < 2) {
      setFormError('Please enter Customer Name.');
      return;
    }
    const mobileCheck = normalizeAndValidateIndianMobile(mobileNumber);
    if (!mobileCheck.valid) {
      setFormError(mobileCheck.reason || 'Invalid Indian Mobile Number.');
      return;
    }
    if (!exitPassword.trim() || exitPassword.trim().length < 4) {
      setFormError('Please set an Exit Password (at least 4 characters).');
      return;
    }
    if (exitPassword.trim() !== confirmPassword.trim()) {
      setFormError('Exit Password and Confirm Password do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const errMsg = await onSubmitEntry(slot, {
        vehicleType,
        vehicleNo: plateCheck.formatted,
        customerName: customerName.trim(),
        mobileNumber: mobileCheck.formatted,
        exitPassword: exitPassword.trim(),
      });
      if (errMsg) {
        setFormError(errMsg);
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <span className="slot-code-badge">{slot.code} • {slot.zone}</span>
            <h3 className="modal-title">
              {lang === 'mr' ? 'पार्किंग एन्ट्री नोंदणी' : 'Slot Entry Registration'}
            </h3>
          </div>
          <button className="icon-close" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div
          style={{
            background: '#dcfce7',
            border: '1px solid #86efac',
            color: '#166534',
            borderRadius: 10,
            padding: '8px 10px',
            fontSize: '0.76rem',
            fontWeight: 700,
            marginBottom: 10,
            display: 'flex',
            alignItems: 'center',
            gap: 6,
          }}
        >
          <MapPin size={15} />
          <span>
            Location Verified: <strong>{distanceMeters}m</strong> from {slot.sideLane} (within 100m)
          </span>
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

        <form onSubmit={handleSubmit}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.35fr', gap: 8, marginBottom: 8 }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Vehicle Type *</label>
              <select
                className="form-input"
                value={vehicleType}
                onChange={(e) => setVehicleType(e.target.value)}
              >
                {slot.vehicleType !== '4W' && <option value="2W">Two-Wheeler (2W)</option>}
                {slot.vehicleType !== '2W' && <option value="4W">Four-Wheeler (4W)</option>}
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
              <label className="form-label">Indian Mobile (10 Digits) *</label>
              <input
                type="tel"
                inputMode="numeric"
                className="form-input"
                placeholder="9876543210"
                maxLength={10}
                value={mobileNumber}
                onChange={(e) => setMobileNumber(e.target.value.replace(/\D/g, '').slice(0, 10))}
              />
              {mobileCheckLive && (
                <div
                  style={{
                    fontSize: '0.68rem',
                    marginTop: 3,
                    fontWeight: 700,
                    color: mobileCheckLive.valid ? '#15803d' : '#b91c1c',
                  }}
                >
                  {mobileCheckLive.valid
                    ? `Valid Indian Mobile: +91 ${mobileCheckLive.formatted}`
                    : mobileCheckLive.reason}
                </div>
              )}
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 12 }}>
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

          <button
            type="submit"
            className="btn btn-success"
            style={{ width: '100%' }}
            disabled={submitting}
          >
            <CheckCircle2 size={16} />
            {submitting ? 'Registering...' : 'Complete Entry Registration -> Park Here'}
          </button>
        </form>
      </div>
    </div>
  );
}
