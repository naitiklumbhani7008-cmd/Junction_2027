import React from 'react';
import { X, Download, ScanLine, CheckCircle2, LogOut, Lock } from 'lucide-react';

export default function QrModal({ qrData, onClose, onOpenScanner, lang = 'en' }) {
  if (!qrData) return null;

  const { slot, action, qrDataUrl, payloadString, verifiedExitPassword } = qrData;
  const isCheckIn = action === 'OCCUPY';

  function handleDownload() {
    const a = document.createElement('a');
    a.href = qrDataUrl;
    a.download = `NagpurPark-${slot.code}-${action}.png`;
    a.click();
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <span className="slot-code-badge">{slot.code} • {slot.zone}</span>
            <h3 className="modal-title">
              {isCheckIn
                ? lang === 'mr'
                  ? 'पार्किंग चेक-इन QR कोड'
                  : 'Check-In QR Generated'
                : lang === 'mr'
                  ? 'पार्किंग एक्झिट QR कोड'
                  : 'Exit / Release QR Generated'}
            </h3>
          </div>
          <button className="icon-close" onClick={onClose} aria-label="Close modal">
            <X size={18} />
          </button>
        </div>

        <p style={{ margin: '0 0 8px', fontSize: '0.82rem', color: '#475569' }}>
          {isCheckIn ? (
            <>
              <CheckCircle2 size={14} color="#16a34a" style={{ verticalAlign: '-2px', marginRight: 4 }} />
              {lang === 'mr'
                ? `${slot.sideLane} उपलब्ध आहे. स्कॅन करताना वाहन, ग्राहक व पासवर्ड भरा.`
                : `${slot.sideLane} is AVAILABLE. Scan this QR and enter vehicle, customer & exit password to lock the slot.`}
            </>
          ) : (
            <>
              <LogOut size={14} color="#c2410c" style={{ verticalAlign: '-2px', marginRight: 4 }} />
              {lang === 'mr'
                ? `${slot.sideLane} रिकामा करण्यासाठी हा एक्झिट QR स्कॅन करा.`
                : `Password verified! Scan this Exit QR to mark ${slot.sideLane} AVAILABLE again.`}
            </>
          )}
        </p>

        {!isCheckIn && slot.currentSession && (
          <div
            style={{
              background: '#fff7ed',
              border: '1px solid #fed7aa',
              borderRadius: 10,
              padding: '8px 10px',
              fontSize: '0.76rem',
              color: '#9a3412',
              marginBottom: 8,
              display: 'flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <Lock size={14} />
            <span>
              <strong>{slot.currentSession.vehicleNo}</strong> • {slot.currentSession.customerName}
            </span>
          </div>
        )}

        <div className="qr-frame">
          <img src={qrDataUrl} alt={`QR code for ${slot.code}`} />
          <div style={{ marginTop: 8, fontSize: '0.72rem', fontWeight: 700, color: isCheckIn ? '#065f46' : '#9a3412' }}>
            {isCheckIn ? 'ACTION: OCCUPY SLOT (MARK NOT AVAILABLE)' : 'ACTION: RELEASE SLOT (MARK AVAILABLE)'}
          </div>
          <div style={{ marginTop: 4, fontSize: '0.68rem', color: '#64748b', wordBreak: 'break-all' }}>
            Token: {qrData.payload?.token}
          </div>
        </div>

        <div className="action-row">
          <button className="btn btn-outline" onClick={handleDownload}>
            <Download size={16} />
            {lang === 'mr' ? 'QR जतन करा' : 'Save PNG'}
          </button>
          <button
            className={isCheckIn ? 'btn btn-primary' : 'btn btn-exit'}
            onClick={() => onOpenScanner(payloadString, slot, verifiedExitPassword)}
          >
            <ScanLine size={16} />
            {lang === 'mr' ? 'आता हा QR स्कॅन करा' : 'Scan This QR Now'}
          </button>
        </div>
      </div>
    </div>
  );
}
