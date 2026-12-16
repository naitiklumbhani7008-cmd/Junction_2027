import React from 'react';
import { BarChart3, Clock, ShieldCheck, RefreshCw } from 'lucide-react';

export default function ImpactView({ zones, slots, metrics, activity, onReset, lang = 'en' }) {
  const availableCount = slots.filter((s) => s.status === 'available').length;
  const occupiedCount = slots.length - availableCount;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div className="slot-card" style={{ background: 'linear-gradient(135deg, #f0fdfa 0%, #ffffff 100%)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <div>
            <h3 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 800 }}>
              {lang === 'mr' ? 'NMC व वाहतूक पोलीस प्रभाव डॅशबोर्ड' : 'NMC & Traffic Police Impact'}
            </h3>
            <p style={{ margin: '3px 0 0', fontSize: '0.76rem', color: '#475569' }}>
              {lang === 'mr'
                ? 'मुख्य रस्त्यांवरील पार्किंग गर्दी कमी करण्याचे थेट मोजमाप'
                : 'Measuring main-street decongestion & search-time savings without street sensors'}
            </p>
          </div>
          <button className="btn btn-outline" style={{ padding: '7px 10px', fontSize: '0.74rem' }} onClick={onReset}>
            <RefreshCw size={14} /> Reset
          </button>
        </div>
      </div>

      <div className="kpi-grid">
        <div className="kpi-card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#0369a1', fontSize: '0.75rem', fontWeight: 700 }}>
            <Clock size={15} /> Search Time Saved
          </div>
          <div className="kpi-value">
            {metrics.avgSearchTimeMinutesNow}m
          </div>
          <div className="kpi-label">Down from {metrics.avgSearchTimeMinutesBefore}m circling</div>
        </div>

        <div className="kpi-card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#16a34a', fontSize: '0.75rem', fontWeight: 700 }}>
            <BarChart3 size={15} /> Live Side-Lane Bays
          </div>
          <div className="kpi-value">
            {availableCount}/{slots.length}
          </div>
          <div className="kpi-label">{occupiedCount} currently occupied via QR</div>
        </div>

        <div className="kpi-card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#7c3aed', fontSize: '0.75rem', fontWeight: 700 }}>
            <ShieldCheck size={15} /> Hardware Cost
          </div>
          <div className="kpi-value">₹0</div>
          <div className="kpi-label">Zero IoT sensors — QR boards only</div>
        </div>
      </div>

      <div className="slot-card">
        <h4 style={{ margin: 0, fontSize: '0.88rem', fontWeight: 800 }}>Zone Breakdown</h4>
        {zones.map((z) => {
          const zoneSlots = slots.filter((s) => s.zone === z.id);
          const free = zoneSlots.filter((s) => s.status === 'available').length;
          return (
            <div
              key={z.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '8px 0',
                borderBottom: '1px solid #f1f5f9',
                fontSize: '0.8rem',
              }}
            >
              <div>
                <strong>{z.name}</strong>
                <div style={{ fontSize: '0.72rem', color: '#64748b' }}>{z.mainStreet}</div>
              </div>
              <span className={`status-badge ${free > 0 ? 'available' : 'occupied'}`}>
                {free} / {zoneSlots.length} Free
              </span>
            </div>
          );
        })}
      </div>

      <div className="slot-card">
        <h4 style={{ margin: 0, fontSize: '0.88rem', fontWeight: 800 }}>Low-Cost Start & Scale Plan</h4>
        <div style={{ fontSize: '0.78rem', color: '#334155', display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div>1. <strong>Pilot (Week 1–2):</strong> Print weatherproof NMC QR signboards for 10 side-lane bays in Sitabuldi, Dharampeth & Sadar.</div>
          <div>2. <strong>Shopkeeper Trust:</strong> Local lane shopkeepers verify safe bays and guide main-road drivers 50m inside.</div>
          <div>3. <strong>Measure & Scale:</strong> Track QR check-ins, main-street kerb drop, and expand lane-by-lane across Nagpur.</div>
        </div>
      </div>

      <div className="slot-card">
        <h4 style={{ margin: 0, fontSize: '0.88rem', fontWeight: 800 }}>Live QR Activity Log</h4>
        {activity.length === 0 ? (
          <p style={{ fontSize: '0.78rem', color: '#64748b', margin: 0 }}>No QR scans yet.</p>
        ) : (
          <div>
            {activity.slice(0, 8).map((item) => (
              <div key={item.id} className="activity-item">
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                  <strong>{item.code} • {item.zone}</strong>
                  <span style={{ fontSize: '0.7rem', color: '#64748b' }}>
                    {new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
                <div style={{ color: '#475569', marginTop: 2 }}>{item.message}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
