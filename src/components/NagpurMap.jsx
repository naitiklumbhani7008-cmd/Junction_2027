import React from 'react';
import { Navigation, Compass } from 'lucide-react';

const ALL_AREAS_VIEWBOX = '0 0 1000 700';
const MAP_AREAS = [
  { id: 'Sitabuldi', x: 20, y: 35, color: '#0f766e' },
  { id: 'Dharampeth', x: 270, y: 35, color: '#0369a1' },
  { id: 'Sadar', x: 520, y: 35, color: '#7c3aed' },
  { id: 'Mahal', x: 770, y: 35, color: '#b45309' },
  { id: 'Ramdaspeth', x: 145, y: 355, color: '#be185d' },
  { id: 'Dharampeth Extension', x: 395, y: 355, color: '#4f46e5' },
  { id: 'Gandhibagh', x: 645, y: 355, color: '#0e7490' },
];
const AREA_CENTERS = {
  Sitabuldi: [125, 125], Dharampeth: [375, 125], Sadar: [625, 125], Mahal: [875, 125],
  Ramdaspeth: [250, 445], 'Dharampeth Extension': [500, 445], Gandhibagh: [750, 445],
};

export default function NagpurMap({
  slots,
  selectedZone,
  selectedSlotId,
  onSelectSlot,
  lang = 'en',
}) {
  const slotIndexes = new Map();
  const positionedSlots = slots.map((slot) => {
    const center = AREA_CENTERS[slot.zone];
    if (!center) return { ...slot, mapX: 500, mapY: 350 };
    const index = slotIndexes.get(slot.zone) || 0;
    slotIndexes.set(slot.zone, index + 1);
    return {
      ...slot,
      mapX: center[0] - 70 + (index % 3) * 70,
      mapY: center[1] + 50 + Math.floor(index / 3) * 48,
    };
  });
  const areaSlots = selectedZone === 'ALL' ? [] : positionedSlots.filter((slot) => slot.zone === selectedZone);
  let viewBox = ALL_AREAS_VIEWBOX;
  if (areaSlots.length) {
    const xs = areaSlots.map((slot) => slot.mapX);
    const ys = areaSlots.map((slot) => slot.mapY);
    const centerX = (Math.min(...xs) + Math.max(...xs)) / 2;
    const centerY = (Math.min(...ys) + Math.max(...ys)) / 2;
    const width = Math.min(1000, Math.max(560, Math.max(...xs) - Math.min(...xs) + 240));
    const height = Math.min(700, Math.max(420, Math.max(...ys) - Math.min(...ys) + 170));
    const x = Math.max(0, Math.min(1000 - width, centerX - width / 2));
    const y = Math.max(0, Math.min(700 - height, centerY - height / 2));
    viewBox = `${x} ${y} ${width} ${height}`;
  }

  return (
    <div className="map-card">
      <div className="map-toolbar">
        <div className="map-legend">
          <span>
            <span className="legend-dot" style={{ background: '#16a34a' }} />
            {lang === 'mr' ? 'उपलब्ध' : 'Available'}
          </span>
          <span>
            <span className="legend-dot" style={{ background: '#dc2626' }} />
            {lang === 'mr' ? 'बुक / भरलेले' : 'Not Available'}
          </span>
          <span>
            <span className="legend-dot" style={{ background: '#f59e0b' }} />
            {lang === 'mr' ? 'गर्दीचा रस्ता' : 'Main Rd Traffic'}
          </span>
        </div>
        <span style={{ fontSize: '0.7rem', color: '#64748b', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
          <Compass size={13} /> Nagpur
        </span>
      </div>

      <div className="map-viewport">
        <svg
          viewBox={viewBox}
          className="map-svg"
          role="img"
          aria-label="Nagpur Side-Lane Parking Map for Sitabuldi, Dharampeth and Sadar"
        >
          <defs>
            <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
              <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#dbeafe" strokeWidth="1" />
            </pattern>
          </defs>

          {/* Base urban background */}
          <rect x="0" y="0" width="1000" height="700" fill="#eef6ff" />
          <rect x="0" y="0" width="1000" height="700" fill="url(#grid)" />

          {MAP_AREAS.map((area) => (
            <g key={area.id}>
              <rect x={area.x} y={area.y} width="210" height="315" rx="19" fill={area.color} fillOpacity=".07" stroke={area.color} strokeOpacity=".35" strokeWidth="2" />
              <text x={area.x + 14} y={area.y + 27} fontSize="13" fontWeight="800" fill={area.color}>{area.id.toUpperCase()}</text>
              <path d={`M ${area.x + 17} ${area.y + 75} Q ${area.x + 102} ${area.y + 61} ${area.x + 193} ${area.y + 75}`} fill="none" stroke="#8b9aab" strokeWidth="13" strokeLinecap="round" />
              <path d={`M ${area.x + 17} ${area.y + 75} Q ${area.x + 102} ${area.y + 61} ${area.x + 193} ${area.y + 75}`} fill="none" stroke="#fff" strokeWidth="2" strokeDasharray="8 7" />
              <text x={area.x + 15} y={area.y + 56} fontSize="8" fontWeight="700" fill="#526273">{(slots.find((s) => s.zone === area.id)?.mainStreet || 'LOCAL STREET').toUpperCase().slice(0, 29)}</text>
              {[0, 1, 2].map((i) => <path key={i} d={`M ${area.x + 48 + i * 57} ${area.y + 78} L ${area.x + 48 + i * 57} ${area.y + 105}`} stroke="#aeb9c5" strokeWidth="4" strokeLinecap="round" />)}
              <text x={area.x + 17} y={area.y + 302} fontSize="9" fontWeight="700" fill="#64748b">SIDE-LANE PARKING</text>
            </g>
          ))}

          {/* Interactive Parking Slot Pins */}
          {positionedSlots.map((slot) => {
            const isAvailable = slot.status === 'available';
            const isSelected = slot.id === selectedSlotId;
            const fill = isAvailable ? '#16a34a' : '#dc2626';
            const stroke = isSelected ? '#0f172a' : '#ffffff';

            return (
              <g
                key={slot.id}
                className="slot-pin"
                onClick={() => onSelectSlot(slot.id)}
                role="button"
                tabIndex={0}
                aria-label={`${slot.code} ${slot.sideLane} ${slot.status}`}
              >
                {isAvailable && (
                  <circle
                    cx={slot.mapX}
                    cy={slot.mapY}
                    r="18"
                    fill="#22c55e"
                    className="pulse-ring"
                    pointerEvents="none"
                  />
                )}
                {isSelected && (
                  <circle
                    cx={slot.mapX}
                    cy={slot.mapY}
                    r="24"
                    fill="none"
                    stroke="#0f766e"
                    strokeWidth="3"
                    pointerEvents="none"
                  />
                )}
                <circle
                  cx={slot.mapX}
                  cy={slot.mapY}
                  r="15"
                  fill={fill}
                  stroke={stroke}
                  strokeWidth={isSelected ? '3' : '2.5'}
                />
                <text
                  x={slot.mapX}
                  y={slot.mapY + 3.5}
                  textAnchor="middle"
                  fontSize="9.5"
                  fontWeight="800"
                  fill="#ffffff"
                >
                  {slot.vehicleType === 'BOTH' ? 'P' : slot.vehicleType}
                </text>

                {/* Label pill under pin */}
                <rect
                  x={slot.mapX - 27}
                  y={slot.mapY + 18}
                  width="54"
                  height="16"
                  rx="6"
                  fill="#ffffff"
                  stroke={fill}
                  strokeWidth="1.2"
                />
                <text
                  x={slot.mapX}
                  y={slot.mapY + 29}
                  textAnchor="middle"
                  fontSize="8.5"
                  fontWeight="800"
                  fill="#0f172a"
                >
                  {slot.code}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <div
        style={{
          padding: '8px 12px',
          fontSize: '0.73rem',
          color: '#475569',
          background: '#f8fafc',
          borderTop: '1px solid #e2e8f0',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
        }}
      >
        <span>
          <Navigation size={12} style={{ verticalAlign: '-2px', marginRight: 4 }} />
          {lang === 'mr'
            ? 'कोणत्याही हिरव्या पिनवर टॅप करा (१०० मी. आत एन्ट्री नोंदणी उघडेल).'
            : 'Tap any green side-lane pin (Entry Registration opens within 100m).'}
        </span>
      </div>
    </div>
  );
}
