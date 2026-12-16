import express from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { INITIAL_METRICS, INITIAL_SLOTS, NAGPUR_ZONES } from './data.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DB_PATH = path.join(__dirname, 'db.json');
const DIST_DIR = path.join(ROOT_DIR, 'dist');

const app = express();
const PORT = Number(process.env.PORT) || 3001;
const MAX_ENTRY_DISTANCE_METERS = 100;

app.use(express.json({ limit: '1mb' }));

function hashExitPassword(password, salt) {
  return crypto.createHash('sha256').update(`${salt}:${String(password).trim()}`).digest('hex');
}

function verifyExitPassword(password, session) {
  const clean = String(password || '').trim();
  if (!clean || !session?.exitPasswordHash || !session?.exitPasswordSalt) {
    return false;
  }
  const candidate = hashExitPassword(clean, session.exitPasswordSalt);
  const a = Buffer.from(candidate, 'hex');
  const b = Buffer.from(session.exitPasswordHash, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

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
      return { valid: false, reason: `Unknown Indian RTO state code "${stateCode}".` };
    }
    if (rtoNum === '00' || digits === '0000') {
      return { valid: false, reason: 'RTO district code and number cannot be 00 / 0000.' };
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
      return { valid: false, reason: 'BH series number cannot be 0000.' };
    }
    return {
      valid: true,
      formatted: `${yr}-${bh}-${digits}-${series}`,
    };
  }
  return { valid: false, reason: 'Use official Indian RTO format (e.g. MH-31-AB-1234 or 22-BH-1234-AA).' };
}

function normalizeAndValidateIndianMobile(raw) {
  let digits = String(raw || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    digits = digits.slice(2);
  } else if (digits.length === 11 && digits.startsWith('0')) {
    digits = digits.slice(1);
  }
  if (!/^[6-9][0-9]{9}$/.test(digits)) {
    return {
      valid: false,
      reason: 'Invalid Indian mobile number. Must be 10 digits starting with 6, 7, 8, or 9.',
    };
  }
  if (/^(\d)\1{9}$/.test(digits)) {
    return {
      valid: false,
      reason: 'Invalid mobile number (repeated single digit not allowed).',
    };
  }
  return { valid: true, formatted: digits };
}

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

function maskMobile(mobile) {
  const digits = String(mobile || '').replace(/\D/g, '');
  if (digits.length < 6) return digits;
  return `${digits.slice(0, 2)}XXXXXX${digits.slice(-2)}`;
}

function sanitizeSlot(slot) {
  if (!slot) return slot;
  const copy = { ...slot };
  delete copy.activeQr;
  if (copy.currentSession) {
    copy.currentSession = {
      sessionId: copy.currentSession.sessionId,
      vehicleType: copy.currentSession.vehicleType,
      checkedInAt: copy.currentSession.checkedInAt,
      isDemoSeed: Boolean(copy.currentSession.isDemoSeed),
      passwordProtected: Boolean(copy.currentSession.exitPasswordHash),
    };
  }
  return copy;
}

function createSeedState() {
  const slots = structuredClone(INITIAL_SLOTS).map((slot) => {
    if (slot.currentSession?.isDemoSeed) {
      const salt = slot.currentSession.exitPasswordSalt || `seed-${slot.code}`;
      slot.currentSession.exitPasswordSalt = salt;
      slot.currentSession.exitPasswordHash = hashExitPassword('1234', salt);
    }
    return slot;
  });

  return {
    slots,
    metrics: structuredClone(INITIAL_METRICS),
    activity: [
      {
        id: 'ACT-1',
        type: 'CHECK_IN',
        slotId: 'NGP-SBD-03',
        code: 'SBD-03',
        zone: 'Sitabuldi',
        sideLane: 'Tilak Statue Back Side Lane',
        message: '4W vehicle MH-31-AB-4029 (Amit Kulkarni) registered at slot (diverted from Variety Sq)',
        timestamp: new Date(Date.now() - 28 * 60000).toISOString(),
      },
      {
        id: 'ACT-2',
        type: 'CHECK_IN',
        slotId: 'NGP-DHP-03',
        code: 'DHP-03',
        zone: 'Dharampeth',
        sideLane: 'Coffee House Back Alley',
        message: '4W vehicle MH-31-FA-8812 (Sneha Joshi) registered at slot (diverted from Law College Sq)',
        timestamp: new Date(Date.now() - 19 * 60000).toISOString(),
      },
    ],
  };
}

function loadState() {
  try {
    if (fs.existsSync(DB_PATH)) {
      const raw = fs.readFileSync(DB_PATH, 'utf8');
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed.slots) && parsed.metrics) {
        const savedById = new Map(parsed.slots.map((slot) => [slot.id, slot]));
        parsed.slots = INITIAL_SLOTS.map((seedSlot) => {
          const slot = savedById.get(seedSlot.id) || seedSlot;
          // Keep persisted occupancy/session data, but migrate pin positions to the current map layout.
          slot.mapX = seedSlot.mapX;
          slot.mapY = seedSlot.mapY;
          if (slot.currentSession && !slot.currentSession.exitPasswordHash) {
            const salt = slot.currentSession.exitPasswordSalt || `seed-${slot.code}`;
            slot.currentSession.exitPasswordSalt = salt;
            slot.currentSession.exitPasswordHash = hashExitPassword('1234', salt);
            slot.currentSession.isDemoSeed = true;
          }
          return slot;
        });
        return parsed;
      }
    }
  } catch (err) {
    console.warn('Failed to load db.json, using seed state:', err.message);
  }
  const seed = createSeedState();
  saveState(seed);
  return seed;
}

function saveState(nextState) {
  fs.writeFileSync(DB_PATH, JSON.stringify(nextState, null, 2), 'utf8');
}

let state = loadState();
const sseClients = new Set();

function broadcastState(eventName = 'state_update', meta = null) {
  const payload = JSON.stringify({
    zones: NAGPUR_ZONES,
    slots: state.slots.map(sanitizeSlot),
    metrics: state.metrics,
    activity: state.activity.slice(0, 20),
    meta,
    serverTime: new Date().toISOString(),
  });

  for (const res of sseClients) {
    res.write(`event: ${eventName}\n`);
    res.write(`data: ${payload}\n\n`);
  }
}

function addActivity(entry) {
  state.activity.unshift({
    id: `ACT-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
    ...entry,
  });
  if (state.activity.length > 50) {
    state.activity = state.activity.slice(0, 50);
  }
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'nagpur-side-lane-parking', slots: state.slots.length });
});

app.get('/api/state', (_req, res) => {
  res.json({
    zones: NAGPUR_ZONES,
    slots: state.slots.map(sanitizeSlot),
    metrics: state.metrics,
    activity: state.activity.slice(0, 20),
    serverTime: new Date().toISOString(),
  });
});

app.get('/api/events', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  sseClients.add(res);
  res.write(`event: state_update\n`);
  res.write(
    `data: ${JSON.stringify({
      zones: NAGPUR_ZONES,
      slots: state.slots.map(sanitizeSlot),
      metrics: state.metrics,
      activity: state.activity.slice(0, 20),
      serverTime: new Date().toISOString(),
    })}\n\n`
  );

  const keepAlive = setInterval(() => {
    res.write(': ping\n\n');
  }, 20000);

  req.on('close', () => {
    clearInterval(keepAlive);
    sseClients.delete(res);
  });
});

// Entry Registration:
// Requires customer location within 100m of the available slot + vehicle, customer, and exit password.
app.post('/api/slots/:id/enter', (req, res) => {
  const slot = state.slots.find((s) => s.id === req.params.id);
  if (!slot) {
    return res.status(404).json({ error: 'Parking slot not found.' });
  }
  if (slot.status === 'occupied') {
    return res.status(409).json({ error: `Slot ${slot.code} is already NOT AVAILABLE (Occupied).` });
  }

  const {
    customerLat,
    customerLng,
    vehicleType,
    vehicleNo,
    customerName,
    mobileNumber,
    exitPassword,
  } = req.body || {};

  if (typeof customerLat !== 'number' || typeof customerLng !== 'number' || Number.isNaN(customerLat) || Number.isNaN(customerLng)) {
    return res.status(400).json({
      error: 'Customer GPS location is required to unlock Entry Registration within 100m of the slot.',
    });
  }

  const distanceMeters = haversineMeters(customerLat, customerLng, slot.lat, slot.lng);
  if (distanceMeters > MAX_ENTRY_DISTANCE_METERS) {
    return res.status(403).json({
      error: `You are ${distanceMeters}m away from ${slot.code}. Move within ${MAX_ENTRY_DISTANCE_METERS}m of the slot to open Entry Registration.`,
      distanceMeters,
    });
  }

  const plateCheck = normalizeAndValidateVehicleNo(vehicleNo);
  if (!plateCheck.valid) {
    return res.status(400).json({
      error: plateCheck.reason || 'Invalid Indian RTO Vehicle Registration Number.',
    });
  }

  const cleanName = String(customerName || '').trim().slice(0, 60);
  if (!cleanName || cleanName.length < 2) {
    return res.status(400).json({ error: 'Please enter the Customer Name.' });
  }

  const mobileCheck = normalizeAndValidateIndianMobile(mobileNumber);
  if (!mobileCheck.valid) {
    return res.status(400).json({ error: mobileCheck.reason });
  }
  const cleanMobile = mobileCheck.formatted;

  const cleanPassword = String(exitPassword || '').trim();
  if (!cleanPassword || cleanPassword.length < 4) {
    return res.status(400).json({
      error: 'Please set an Exit Password (at least 4 characters) to protect your parking slot.',
    });
  }

  const chosenType =
    vehicleType && (slot.vehicleType === 'BOTH' || slot.vehicleType === vehicleType)
      ? vehicleType
      : slot.vehicleType === 'BOTH'
        ? '2W'
        : slot.vehicleType;

  const exitPasswordSalt = crypto.randomBytes(8).toString('hex');
  const exitPasswordHash = hashExitPassword(cleanPassword, exitPasswordSalt);

  slot.status = 'occupied';
  slot.totalCheckIns = (slot.totalCheckIns || 0) + 1;
  slot.currentSession = {
    sessionId: `SES-${Date.now().toString(36).toUpperCase()}`,
    vehicleType: chosenType,
    vehicleNo: plateCheck.formatted,
    customerName: cleanName,
    mobileNumber: cleanMobile,
    exitPasswordSalt,
    exitPasswordHash,
    isDemoSeed: false,
    entryDistanceMeters: distanceMeters,
    checkedInAt: new Date().toISOString(),
  };

  addActivity({
    type: 'CHECK_IN',
    slotId: slot.id,
    code: slot.code,
    zone: slot.zone,
    sideLane: slot.sideLane,
    message: `${chosenType} (${plateCheck.formatted}) • ${cleanName} registered ${distanceMeters}m from ${slot.code} -> NOT AVAILABLE`,
  });

  saveState(state);
  broadcastState('slot_occupied', { slotId: slot.id, code: slot.code });

  return res.json({
    ok: true,
    transition: 'OCCUPIED',
    distanceMeters,
    message: `Entry Registered (${distanceMeters}m away)! ${plateCheck.formatted} parked at ${slot.code}.`,
    slot: sanitizeSlot(slot),
  });
});

// Exit Parking:
// Strictly checks that the entered password matches the customer's Entry Registration password.
app.post('/api/slots/:id/exit', (req, res) => {
  const slot = state.slots.find((s) => s.id === req.params.id);
  if (!slot) {
    return res.status(404).json({ error: 'Parking slot not found.' });
  }
  if (slot.status === 'available') {
    return res.status(409).json({ error: `Slot ${slot.code} is already AVAILABLE.` });
  }

  const exitPassword = req.body?.exitPassword;
  if (!exitPassword || !String(exitPassword).trim()) {
    return res.status(400).json({
      error: 'Customer Exit Password is required to exit this parking slot.',
    });
  }

  if (!verifyExitPassword(exitPassword, slot.currentSession)) {
    return res.status(403).json({
      error: 'Incorrect Password! Password must match the customer password entered at Entry Registration.',
    });
  }

  const prevSession = slot.currentSession;
  const durationMins = prevSession?.checkedInAt
    ? Math.max(1, Math.round((Date.now() - new Date(prevSession.checkedInAt).getTime()) / 60000))
    : 1;

  slot.status = 'available';
  slot.currentSession = null;
  state.metrics.completedSessionsToday += 1;

  addActivity({
    type: 'CHECK_OUT',
    slotId: slot.id,
    code: slot.code,
    zone: slot.zone,
    sideLane: slot.sideLane,
    message: `Password verified -> ${slot.code} (${slot.sideLane}) exited & is now AVAILABLE (parked ${durationMins} min)`,
  });

  saveState(state);
  broadcastState('slot_released', { slotId: slot.id, code: slot.code });

  return res.json({
    ok: true,
    transition: 'RELEASED',
    durationMins,
    message: `Password Verified! Slot ${slot.code} is now empty and AVAILABLE on the map.`,
    slot: sanitizeSlot(slot),
  });
});

app.post('/api/reset', (_req, res) => {
  state = createSeedState();
  saveState(state);
  broadcastState('state_reset');
  res.json({ ok: true, message: 'Nagpur parking demo state reset.' });
});

if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

const server = app.listen(PORT, () => {
  console.log(`NagpurPark server listening on http://localhost:${PORT}`);
});

server.on('error', async (error) => {
  if (error.code !== 'EADDRINUSE') {
    throw error;
  }

  try {
    const response = await fetch(`http://127.0.0.1:${PORT}/api/health`);
    if (response.ok) {
      const health = await response.json();
      if (health.service === 'nagpur-side-lane-parking') {
        console.log(`NagpurPark server is already running at http://localhost:${PORT}`);
        return;
      }
    }
  } catch {
    // The port belongs to another service; show the actionable error below.
  }

  console.error(`Port ${PORT} is already in use by another service.`);
  process.exitCode = 1;
});
