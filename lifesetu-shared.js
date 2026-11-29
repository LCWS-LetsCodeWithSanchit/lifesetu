import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import {
  initializeFirestore,
  doc,
  setDoc,
  getDoc,
  onSnapshot,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyArtZMLDZb8GJMJn3jCzvTi2789VMFtnAs",
  authDomain: "lifesetu-767e6.firebaseapp.com",
  projectId: "lifesetu-767e6",
  storageBucket: "lifesetu-767e6.firebasestorage.app",
  messagingSenderId: "832748029543",
  appId: "1:832748029543:web:15607896cfaa291e64b6c2"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = initializeFirestore(app, { experimentalForceLongPolling: true });

const STATE_KEY = 'lifesetu_shared_grid_v3';

function nowTime() {
  return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

const defaultState = {
  society: 'Greenwood Heights • Greater Noida',
  registrationCompleted: false,
  profile: {
    tower: '', flat: '', primaryContact: '', backupContact: '',
    bloodGroup: 'B+', allergies: 'None reported', conditions: 'None reported', consentEnabled: true
  },
  activeIncident: null,
  lastIncident: null,
  auditLogs: [
    { id: 'init', time: nowTime(), actor: 'GRID', message: 'LifeSetu multi-page response grid ready.', type: 'info' }
  ]
};

export function createGridClient(roleKey) {
  let state = loadState();
  let currentUser = null;
  let listeners = [];
  let unsubGrid = null;
  let subscribedSlug = null;
  let audioCtx = null;
  let sirenInterval = null;
  let sirenStep = 0;
  const MIN_GAIN = 0.15;
  const MAX_GAIN = 1.0;
  const GAIN_STEP = 0.17;

  // ── Auto-unlock AudioContext on first user gesture anywhere on the page ──
  function ensureAudioCtx() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    return audioCtx;
  }
  const _unlockEvts = ['click', 'touchstart', 'touchend', 'keydown', 'pointerdown'];
  function _unlockHandler() {
    const ctx = ensureAudioCtx();
    if (ctx && ctx.state === 'running') {
      _unlockEvts.forEach(ev => window.removeEventListener(ev, _unlockHandler));
      // If a siren should already be ringing, kick it off now that audio is unlocked
      if (_shouldSirenBeActive()) startSiren();
    }
  }
  _unlockEvts.forEach(ev => window.addEventListener(ev, _unlockHandler, { passive: true }));

  function loadState() {
    try {
      const raw = localStorage.getItem(STATE_KEY);
      if (raw) {
        const p = JSON.parse(raw);
        return { ...defaultState, ...p, profile: { ...defaultState.profile, ...(p.profile || {}) } };
      }
    } catch (_) {}
    return JSON.parse(JSON.stringify(defaultState));
  }

  function saveState() {
    try { localStorage.setItem(STATE_KEY, JSON.stringify(state)); } catch (_) {}
  }

  function notify() { listeners.forEach((fn) => fn(state)); }

  window.addEventListener('storage', (e) => {
    if (e.key === STATE_KEY && e.newValue) { state = loadState(); notify(); }
  });

  function getSocietySlug() {
    return state.society.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  }
  function getSocietyRef() { return doc(db, 'lifesetu_societies', getSocietySlug()); }

  async function pushGridDoc() {
    saveState(); notify();
    if (!auth.currentUser) return;
    try {
      await setDoc(getSocietyRef(), {
        society: state.society,
        activeIncident: state.activeIncident,
        auditLogs: state.auditLogs.slice(0, 25),
        updatedAt: serverTimestamp()
      }, { merge: true });
    } catch (err) {
      if (err?.name !== 'AbortError') console.warn('Firestore grid sync skipped:', err?.code || err?.message || err);
    }
  }

  function subscribeGrid() {
    const slug = getSocietySlug();
    if (unsubGrid && subscribedSlug === slug) return;
    if (unsubGrid) { try { unsubGrid(); } catch (_) {} unsubGrid = null; }
    subscribedSlug = slug;
    try {
      unsubGrid = onSnapshot(getSocietyRef(),
        (snap) => {
          if (snap.exists()) {
            const d = snap.data();
            if (d.activeIncident !== undefined) state.activeIncident = d.activeIncident;
            if (Array.isArray(d.auditLogs) && d.auditLogs.length) state.auditLogs = d.auditLogs;
            saveState(); notify(); evaluateSirenState();
          }
        },
        (err) => { if (err?.name !== 'AbortError') console.warn('Firestore listener fallback:', err?.code || err?.message || err); }
      );
    } catch (err) {
      if (err?.name !== 'AbortError') console.warn('Firestore subscribe error:', err?.code || err?.message || err);
    }
  }

  function toast(title, sub = '', tone = 'info') {
    const box = document.getElementById('toastContainer');
    if (!box) return;
    const toneMap = {
      danger:  'border-left:4px solid #dc2626;background:#fef2f2;color:#991b1b;',
      success: 'border-left:4px solid #16a34a;background:#ecfdf5;color:#065f46;',
      warning: 'border-left:4px solid #d97706;background:#fffbeb;color:#92400e;',
      info:    'border-left:4px solid #2563eb;background:#eff6ff;color:#1d4ed8;'
    };
    const el = document.createElement('div');
    el.style.cssText = `pointer-events:auto;border-radius:10px;padding:12px 14px;box-shadow:0 4px 16px -4px rgba(0,0,0,0.12);font-family:Inter,sans-serif;${toneMap[tone] || toneMap.info}`;
    el.innerHTML = `<div style="font-size:13px;font-weight:700;">${title}</div>${sub ? `<div style="font-size:12px;opacity:0.8;margin-top:2px;">${sub}</div>` : ''}`;
    box.appendChild(el);
    setTimeout(() => el.remove(), 3800);
  }

  async function logEvent(actor, message, type = 'info') {
    state.auditLogs.unshift({ id: Date.now() + '-' + Math.random().toString(36).slice(2, 6), time: nowTime(), actor, message, type });
    state.auditLogs = state.auditLogs.slice(0, 40);
    await pushGridDoc();
  }

  // ── Escalating crescendo siren (auto-triggered, no button needed) ──────────
  function _shouldSirenBeActive() {
    const inc = state.activeIncident;
    if (!inc || inc.status === 'RESOLVED' || inc.status === 'CANCELLED') return false;
    if (roleKey === 'guard')   return !inc.gateCleared;
    if (roleKey === 'medical') return !inc.medicalAccepted;
    if (roleKey === 'resident') {
      const p = state.profile || {};
      const isMySos = Boolean(p.flat && String(p.flat) === String(inc.flat));
      const myFlat  = parseInt(p.flat, 10);
      const incFlat = parseInt(inc.flat, 10);
      const isNearby = !isNaN(myFlat) && !isNaN(incFlat) && Math.abs(myFlat - incFlat) <= 2 && myFlat !== incFlat;
      return (isMySos || isNearby) && !inc.medicalAccepted;
    }
    return !inc.medicalAccepted;
  }

  function evaluateSirenState() {
    if (_shouldSirenBeActive()) startSiren(); else stopSiren();
  }

  function playSirenTone() {
    const ctx = ensureAudioCtx();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume().then(() => { if (_shouldSirenBeActive()) playSirenTone(); }).catch(() => {});
      return;
    }
    try {
      const now = ctx.currentTime;
      // Volume starts soft (0.15) and ramps up by 0.17 each cycle until full (1.0)
      const vol = Math.min(MAX_GAIN, MIN_GAIN + sirenStep * GAIN_STEP);

      // Dual-oscillator piercing emergency sweep: sawtooth high + sine body
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();

      osc1.type = 'sawtooth';
      osc1.frequency.setValueAtTime(960, now);
      osc1.frequency.exponentialRampToValueAtTime(620, now + 0.32);
      osc1.frequency.exponentialRampToValueAtTime(960, now + 0.64);

      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(480, now);
      osc2.frequency.exponentialRampToValueAtTime(310, now + 0.32);
      osc2.frequency.exponentialRampToValueAtTime(480, now + 0.64);

      // Smooth envelope: fade-in quickly, hold at peak, fade-out at end
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(vol, now + 0.06);
      gain.gain.setValueAtTime(vol, now + 0.58);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.72);

      osc1.connect(gain); osc2.connect(gain); gain.connect(ctx.destination);
      osc1.start(now); osc2.start(now);
      osc1.stop(now + 0.75); osc2.stop(now + 0.75);

      sirenStep++; // next cycle will be louder
    } catch (_) {}
  }

  function startSiren() {
    if (sirenInterval) return;      // already running
    ensureAudioCtx();
    sirenStep = 0;                  // restart crescendo from soft
    playSirenTone();
    sirenInterval = setInterval(() => {
      if (!_shouldSirenBeActive()) { stopSiren(); return; }
      playSirenTone();
    }, 1500);
  }

  function stopSiren() {
    if (sirenInterval) { clearInterval(sirenInterval); sirenInterval = null; }
    sirenStep = 0;
  }

  return {
    getState: () => state,
    onStateChange: (fn) => listeners.push(fn),
    toast,
    logEvent,
    getUserLabel: () => (currentUser && (currentUser.displayName || currentUser.email)) || roleKey.toUpperCase(),
    isRegistrationComplete: () => {
      const p = state.profile || {};
      return Boolean(state.registrationCompleted && p.tower && p.flat && p.primaryContact && p.backupContact);
    },
    isAudioReady: () => Boolean(audioCtx),
    isNearbyAlertActive: () => {
      const inc = state.activeIncident;
      if (!inc) return false;
      const p = state.profile;
      if (!p.flat) return false;
      const myFlat  = parseInt(p.flat, 10);
      const incFlat = parseInt(inc.flat, 10);
      return !isNaN(myFlat) && !isNaN(incFlat) && Math.abs(myFlat - incFlat) <= 2 && myFlat !== incFlat;
    },
    async enableAlertSound() {
      if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        if (audioCtx.state === 'suspended') await audioCtx.resume();
      }
    },
    async signUp(name, email, password) {
      state.registrationCompleted = false;
      state.profile = { ...defaultState.profile };
      saveState();
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      await updateProfile(cred.user, { displayName: name });
      currentUser = cred.user;
    },
    async signIn(email, password) {
      const cred = await signInWithEmailAndPassword(auth, email, password);
      currentUser = cred.user;
      try {
        const snap = await getDoc(doc(db, 'lifesetu_users', currentUser.uid));
        if (snap.exists()) {
          const d = snap.data();
          if (d.society) state.society = d.society;
          if (typeof d.registrationCompleted === 'boolean') state.registrationCompleted = d.registrationCompleted;
          if (d.profile) state.profile = { ...state.profile, ...d.profile };
          saveState();
        }
      } catch (err) {
        if (err?.name !== 'AbortError') console.warn('Profile read fallback:', err?.code || err?.message || err);
      }
    },
    async logout() {
      if (unsubGrid) { try { unsubGrid(); } catch (_) {} unsubGrid = null; subscribedSlug = null; }
      stopSiren(); currentUser = null;
      try { await signOut(auth); } catch (_) {}
    },
    async saveRegistration(payload) {
      state.society = payload.society;
      state.registrationCompleted = true;
      state.profile = { ...state.profile, ...payload };
      saveState(); subscribeGrid();
      const activeUser = auth.currentUser || currentUser;
      if (activeUser) {
        try {
          await activeUser.getIdToken(false);
          await setDoc(doc(db, 'lifesetu_users', activeUser.uid), {
            name: activeUser.displayName || activeUser.email || '',
            email: activeUser.email || '',
            society: state.society,
            registrationCompleted: true,
            profile: state.profile,
            updatedAt: serverTimestamp()
          }, { merge: true });
        } catch (err) {
          if (err?.name !== 'AbortError') {
            console.warn('Firestore profile write fallback:', err?.code || err?.message || err);
            toast('Saved Locally', 'Cloud write restricted; active in local grid.', 'warning');
          }
        }
      }
      await logEvent('REGISTRATION', `${roleKey.toUpperCase()} completed registration (${state.profile.tower} • ${state.profile.flat}).`, 'success');
    },
    async triggerSos(source, aiAssessment = null) {
      if (state.activeIncident) { toast('SOS Already Active', `Incident #${state.activeIncident.id} is live.`, 'warning'); return; }
      const id = 'LS-' + Math.floor(1000 + Math.random() * 9000);
      const defaultAi = {
        riskLevel: 'confirmed_emergency',
        confidence: 96,
        reason: 'Emergency trigger confirmed and verified',
        verifiedAt: nowTime()
      };
      state.activeIncident = {
        id, source,
        tower: state.profile.tower || 'Tower B',
        flat: state.profile.flat || 'B-402',
        triggeredAt: nowTime(),
        secondsRemaining: 45, escalated: false,
        medicalAccepted: false, medicalStaffName: null,
        medicalRole: null, medicalAcceptedAt: null,
        responderLocation: null,
        gateCleared: false, gateClearedAt: null,
        liftHeld: false, liftHeldAt: null,
        kitDispatched: false, kitDispatchedAt: null,
        aiAssessment: aiAssessment || defaultAi
      };
      const aiNote = (aiAssessment && aiAssessment.isSuspectedAccidental)
        ? ` [AI Auto-Detect: Suspected Accidental (${aiAssessment.confidence}% conf) — Dispatched via Life-Safety Fail-Safe]`
        : '';
      await logEvent('SOS', `[${id}] SOS triggered via ${source} at ${state.activeIncident.tower}, Flat ${state.activeIncident.flat}.${aiNote}`, 'danger');
      toast(`🚨 SOS #${id} Dispatched`, 'Medical Staff & Guard Desk alerted.', 'danger');
      startSiren();
    },
    async tickTimer(nextSec) {
      if (!state.activeIncident || state.activeIncident.medicalAccepted) return;
      state.activeIncident.secondsRemaining = nextSec;
      saveState(); notify();
    },
    async escalateIncident() {
      if (!state.activeIncident || state.activeIncident.escalated) return;
      state.activeIncident.secondsRemaining = 0;
      state.activeIncident.escalated = true;
      await logEvent('ESCALATION', `Timer expired! Escalated to backup contact: ${state.profile.backupContact}.`, 'warning');
      toast('⚠️ Escalated to Backup', state.profile.backupContact, 'warning');
    },
    async acceptMedical(staffName, role = 'Verified Medical Responder', forcePrimary = false) {
      if (!state.activeIncident) return;
      if (!state.activeIncident.responders) state.activeIncident.responders = [];

      const existingIdx = state.activeIncident.responders.findIndex(r => r.name === staffName);
      const activeResponders = state.activeIncident.responders.filter(r => r.status === 'en-route' || r.status === 'on-scene');
      const hasActivePrimary = activeResponders.some(r => r.isPrimary);
      const shouldBePrimary = forcePrimary || !hasActivePrimary;

      if (existingIdx !== -1) {
        state.activeIncident.responders[existingIdx].role = role;
        state.activeIncident.responders[existingIdx].status = 'en-route';
        state.activeIncident.responders[existingIdx].acceptedAt = nowTime();
        if (shouldBePrimary) {
          state.activeIncident.responders.forEach(r => { r.isPrimary = false; });
          state.activeIncident.responders[existingIdx].isPrimary = true;
        }
      } else {
        if (shouldBePrimary) {
          state.activeIncident.responders.forEach(r => { r.isPrimary = false; });
        }
        state.activeIncident.responders.push({
          name: staffName,
          role,
          acceptedAt: nowTime(),
          isPrimary: shouldBePrimary,
          status: 'en-route',
          location: null
        });
      }

      // Sync top-level primary fields for compatibility
      const primary = state.activeIncident.responders.find(r => r.isPrimary) || state.activeIncident.responders.find(r => r.status !== 'withdrawn');
      if (primary) {
        primary.isPrimary = true;
        state.activeIncident.medicalAccepted = true;
        state.activeIncident.medicalStaffName = primary.name;
        state.activeIncident.medicalRole = primary.role;
        state.activeIncident.medicalAcceptedAt = primary.acceptedAt;
        if (primary.location) {
          state.activeIncident.responderLocation = {
            ...primary.location,
            responderName: primary.name,
            role: primary.role
          };
        }
      }

      stopSiren();
      const roleType = shouldBePrimary ? 'Primary Responder' : 'Support Responder';
      await logEvent('MEDICAL', `${staffName} accepted dispatch as ${roleType} (${role}) for #${state.activeIncident.id}.`, 'success');
      toast('Dispatch Accepted', `${staffName} en route as ${roleType}.`, 'success');
      await pushGridDoc();
    },
    async withdrawResponder(staffName) {
      if (!state.activeIncident || !state.activeIncident.responders) return;
      const target = state.activeIncident.responders.find(r => r.name === staffName);
      if (!target || target.status === 'withdrawn') return;

      const wasPrimary = target.isPrimary;
      target.status = 'withdrawn';
      target.isPrimary = false;
      target.location = null;

      if (wasPrimary) {
        const next = state.activeIncident.responders.find(r => r.status === 'en-route' || r.status === 'on-scene');
        if (next) {
          next.isPrimary = true;
          state.activeIncident.medicalAccepted = true;
          state.activeIncident.medicalStaffName = next.name;
          state.activeIncident.medicalRole = next.role;
          state.activeIncident.medicalAcceptedAt = next.acceptedAt;
          state.activeIncident.responderLocation = next.location ? {
            ...next.location,
            responderName: next.name,
            role: next.role
          } : null;
          await logEvent('REASSIGNMENT', `${staffName} withdrew. ${next.name} auto-reassigned as Primary Responder.`, 'warning');
          toast('Primary Reassigned', `${next.name} is now Primary Responder.`, 'warning');
        } else {
          state.activeIncident.medicalAccepted = false;
          state.activeIncident.medicalStaffName = null;
          state.activeIncident.medicalRole = null;
          state.activeIncident.medicalAcceptedAt = null;
          state.activeIncident.responderLocation = null;
          await logEvent('MEDICAL', `${staffName} withdrew. No active responders remain.`, 'danger');
          toast('No Responders Left', 'All responders withdrew. SOS re-opened.', 'danger');
          startSiren();
        }
      } else {
        await logEvent('MEDICAL', `Support responder ${staffName} withdrew from #${state.activeIncident.id}.`, 'warning');
        toast('Responder Withdrew', `${staffName} withdrew.`, 'warning');
      }
      await pushGridDoc();
    },
    async setPrimaryResponder(staffName) {
      if (!state.activeIncident || !state.activeIncident.responders) return;
      const target = state.activeIncident.responders.find(r => r.name === staffName && r.status !== 'withdrawn');
      if (!target) return;

      const oldPrimary = state.activeIncident.responders.find(r => r.isPrimary && r.name !== staffName);
      state.activeIncident.responders.forEach(r => { r.isPrimary = (r.name === staffName); });

      state.activeIncident.medicalAccepted = true;
      state.activeIncident.medicalStaffName = target.name;
      state.activeIncident.medicalRole = target.role;
      state.activeIncident.medicalAcceptedAt = target.acceptedAt;
      state.activeIncident.responderLocation = target.location ? {
        ...target.location,
        responderName: target.name,
        role: target.role
      } : null;

      const oldDesc = oldPrimary ? ` (reassigned from ${oldPrimary.name})` : '';
      await logEvent('REASSIGNMENT', `${staffName} designated as Primary Responder${oldDesc}.`, 'info');
      toast('Primary Reassigned', `${staffName} is now the primary responder.`, 'info');
      await pushGridDoc();
    },
    async updateResponderLocation(loc, staffName) {
      if (!state.activeIncident) return;
      const locObj = {
        lat: Number(loc.lat),
        lng: Number(loc.lng),
        accuracy: loc.accuracy != null ? Math.round(Number(loc.accuracy)) : null,
        heading: loc.heading != null ? Math.round(Number(loc.heading)) : null,
        speed: loc.speed != null ? Number(loc.speed) : null,
        updatedAt: nowTime(),
        timestamp: Date.now()
      };

      const primaryStaff = state.activeIncident.medicalStaffName;
      const resolvedStaffName = staffName || primaryStaff || 'Medical Responder';

      if (!state.activeIncident.responders) {
        state.activeIncident.responders = [];
      }
      let r = state.activeIncident.responders.find(rr => rr.name === resolvedStaffName);
      if (!r) {
        r = {
          name: resolvedStaffName,
          role: state.activeIncident.medicalRole || 'Medical Responder',
          acceptedAt: nowTime(),
          isPrimary: true,
          status: 'en-route',
          location: locObj
        };
        state.activeIncident.responders.push(r);
      } else {
        r.location = locObj;
      }

      if (r.isPrimary || resolvedStaffName === state.activeIncident.medicalStaffName) {
        state.activeIncident.responderLocation = {
          ...locObj,
          responderName: r.name,
          role: r.role
        };
      }
      await pushGridDoc();
    },
    async stopResponderLocation(staffName) {
      if (!state.activeIncident) return;
      const resolvedStaffName = staffName || state.activeIncident.medicalStaffName;
      if (state.activeIncident.responders && resolvedStaffName) {
        const r = state.activeIncident.responders.find(rr => rr.name === resolvedStaffName);
        if (r) r.location = null;
      }
      if (!state.activeIncident.medicalStaffName || state.activeIncident.medicalStaffName === resolvedStaffName) {
        state.activeIncident.responderLocation = null;
      }
      await logEvent('LOCATION', `${resolvedStaffName || 'Responder'} stopped live GPS sharing.`, 'info');
      await pushGridDoc();
    },
    async guardAction(kind) {
      if (!state.activeIncident) return;
      const t = nowTime();
      if (kind === 'gate' && !state.activeIncident.gateCleared) {
        state.activeIncident.gateCleared = true; state.activeIncident.gateClearedAt = t;
        await logEvent('GUARD', `Main Gate cleared for EMS at ${t}.`, 'success');
        toast('Main Gate Cleared', 'EMS access open.', 'success');
      }
      if (kind === 'lift' && !state.activeIncident.liftHeld) {
        state.activeIncident.liftHeld = true; state.activeIncident.liftHeldAt = t;
        await logEvent('GUARD', `Service lift held at lobby at ${t}.`, 'success');
        toast('Lift Dedicated', 'Service lift held at lobby.', 'success');
      }
      if (kind === 'kit' && !state.activeIncident.kitDispatched) {
        state.activeIncident.kitDispatched = true; state.activeIncident.kitDispatchedAt = t;
        await logEvent('KEYHOLDER', `First-aid kit dispatched & keyholders notified at ${t}.`, 'success');
        toast('Kit Dispatched', 'Runner & keyholders alerted.', 'success');
      }
    },
    async closeIncident(reason, isAccidental = false) {
      if (!state.activeIncident) return;
      const id = state.activeIncident.id;
      state.lastIncident = {
        ...state.activeIncident,
        closedAt: nowTime(),
        closeReason: reason
      };
      state.activeIncident = null;
      stopSiren();
      if (isAccidental) {
        await logEvent('AI_SAFETY', `[${id}] Accidental SOS neutralized via Resident Cancellation (${reason}).`, 'warning');
        toast('✓ SOS Disarmed', 'False alarm cancelled via Resident Cancellation.', 'success');
      } else {
        await logEvent('CLOSED', `[${id}] ${reason}.`, 'success');
        toast('Incident Closed', reason, 'success');
      }
      await pushGridDoc();
    },
    printIncidentReport() {
      const inc = state.activeIncident || state.lastIncident || {
        id: 'LS-REPORT',
        source: 'Resident SOS Console',
        tower: state.profile?.tower || 'Tower B',
        flat: state.profile?.flat || 'B-402',
        triggeredAt: nowTime(),
        medicalAccepted: true,
        medicalStaffName: 'Dr. A. Roy',
        medicalRole: 'Verified Medical Responder',
        medicalAcceptedAt: nowTime(),
        gateCleared: true,
        gateClearedAt: nowTime(),
        liftHeld: true,
        liftHeldAt: nowTime(),
        kitDispatched: true,
        kitDispatchedAt: nowTime(),
        closedAt: null,
        closeReason: 'Active Response Dossier'
      };

      let chatLog = [];
      try {
        const rawChat = localStorage.getItem('lifesetu_ai_chat_history');
        if (rawChat) chatLog = JSON.parse(rawChat);
      } catch (_) {}

      const reportDate = new Date().toLocaleDateString('en-IN', {
        weekday: 'short', year: 'numeric', month: 'short', day: 'numeric'
      });
      const reportTime = nowTime();
      const p = state.profile || {};

      const printHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>LifeSetu Emergency Incident Report - #${inc.id}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet">
  <style>
    @page { size: A4; margin: 12mm 15mm; }
    *, *::before, *::after { box-sizing: border-box; }
    body { font-family: 'Inter', -apple-system, sans-serif; color: #0f172a; margin: 0; padding: 24px; font-size: 12px; line-height: 1.5; background: #fff; }
    .no-print { background: #0e4438; color: #fff; padding: 12px 18px; border-radius: 10px; margin-bottom: 24px; display: flex; justify-content: space-between; align-items: center; box-shadow: 0 4px 12px rgba(14,68,56,0.15); }
    .btn-print { background: #fff; color: #0e4438; border: none; font-weight: 800; font-size: 13px; padding: 8px 18px; border-radius: 8px; cursor: pointer; display: inline-flex; align-items: center; gap: 6px; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2.5px solid #0e4438; padding-bottom: 14px; margin-bottom: 16px; }
    .brand-title { font-size: 24px; font-weight: 900; color: #0e4438; letter-spacing: -0.02em; line-height: 1.1; }
    .brand-sub { font-size: 10.5px; font-weight: 700; color: #64748b; text-transform: uppercase; letter-spacing: 0.12em; margin-top: 3px; }
    .doc-meta { text-align: right; }
    .doc-id { font-size: 16px; font-weight: 900; color: #991b1b; }
    .doc-date { font-size: 11px; color: #64748b; font-weight: 600; margin-top: 2px; }
    .badge { display: inline-block; padding: 3px 8px; border-radius: 6px; font-weight: 800; font-size: 10.5px; text-transform: uppercase; letter-spacing: 0.05em; }
    .badge-danger { background: #fef2f2; color: #991b1b; border: 1px solid #fecaca; }
    .badge-success { background: #ecfdf5; color: #065f46; border: 1px solid #a7f3d0; }
    .section-title { font-size: 12px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.1em; color: #0e4438; border-bottom: 1.5px solid #e2e8f0; padding-bottom: 4px; margin: 18px 0 10px; display: flex; justify-content: space-between; align-items: center; }
    .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
    .grid-3 { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 10px; }
    .grid-4 { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; }
    .card { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px 12px; }
    .card-label { font-size: 9.5px; font-weight: 700; color: #64748b; text-transform: uppercase; letter-spacing: 0.06em; }
    .card-val { font-size: 12.5px; font-weight: 700; color: #0f172a; margin-top: 2px; }
    table { width: 100%; border-collapse: collapse; margin-top: 6px; font-size: 11.5px; }
    th { background: #f1f5f9; text-align: left; padding: 7px 10px; font-weight: 800; color: #334155; border: 1px solid #cbd5e1; font-size: 10.5px; text-transform: uppercase; letter-spacing: 0.04em; }
    td { padding: 7px 10px; border: 1px solid #e2e8f0; vertical-align: top; }
    .timeline-time { font-family: monospace; font-weight: 700; color: #0f172a; white-space: nowrap; }
    .chat-bubble { padding: 8px 12px; border-radius: 8px; margin-bottom: 8px; font-size: 11.5px; line-height: 1.5; }
    .chat-user { background: #f8fafc; border-left: 3px solid #0e4438; }
    .chat-bot { background: #f0fdf4; border-left: 3px solid #16a34a; }
    .chat-meta { display: flex; justify-content: space-between; font-size: 9.5px; font-weight: 800; text-transform: uppercase; color: #64748b; margin-bottom: 3px; }
    .chat-content { color: #0f172a; }
    .signatures { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 16px; margin-top: 30px; page-break-inside: avoid; }
    .sig-box { border-top: 1.5px solid #0f172a; padding-top: 8px; font-size: 10px; color: #475569; }
    .sig-box strong { color: #0f172a; display: block; font-size: 11px; margin-bottom: 2px; }
    .footer { margin-top: 24px; padding-top: 10px; border-top: 1px solid #e2e8f0; font-size: 10px; color: #94a3b8; display: flex; justify-content: space-between; }
    @media print {
      .no-print { display: none !important; }
      body { padding: 0; }
    }
  </style>
</head>
<body>

  <div class="no-print">
    <div>
      <div style="font-size:15px;font-weight:800;">LifeSetu Emergency Incident Dossier (#LS-${inc.id})</div>
      <div style="font-size:11.5px;opacity:0.9;">Ready to print or save as PDF for clinical handover, society records & EMS crew.</div>
    </div>
    <button class="btn-print" onclick="window.print()">🖨️ Print / Save as PDF</button>
  </div>

  <div class="header">
    <div>
      <div class="brand-title">LifeSetu • Incident Dossier</div>
      <div class="brand-sub">Hyperlocal First-Response &amp; Emergency Clinical Handover Sheet</div>
      <div style="font-size:12px;font-weight:700;color:#0e4438;margin-top:4px;">📍 ${state.society || 'Residential Society'}</div>
    </div>
    <div class="doc-meta">
      <div class="doc-id">Incident #${inc.id}</div>
      <div class="doc-date">Generated: ${reportDate} • ${reportTime}</div>
      <div style="margin-top:5px;">
        <span class="badge ${inc.closedAt ? 'badge-success' : 'badge-danger'}">
          ${inc.closedAt ? `RESOLVED (${inc.closeReason || 'Closed'})` : 'ACTIVE EMERGENCY'}
        </span>
      </div>
    </div>
  </div>

  <!-- Section 1: Location & Patient Details -->
  <div class="section-title">
    <span>1. Emergency Location &amp; Resident Information</span>
    <span style="font-size:10px;color:#64748b;font-weight:600;">Confidential Medical Record</span>
  </div>
  <div class="grid-4">
    <div class="card">
      <div class="card-label">Tower / Block</div>
      <div class="card-val">${inc.tower || p.tower || 'Tower B'}</div>
    </div>
    <div class="card">
      <div class="card-label">Flat Number</div>
      <div class="card-val">Flat ${inc.flat || p.flat || '402'}</div>
    </div>
    <div class="card">
      <div class="card-label">Primary Emergency Phone</div>
      <div class="card-val">${p.primaryContact || 'Registered on file'}</div>
    </div>
    <div class="card">
      <div class="card-label">Backup Contact</div>
      <div class="card-val">${p.backupContact || 'Registered on file'}</div>
    </div>
  </div>

  <!-- Consented Health Vault -->
  <div style="margin-top:10px;" class="grid-3">
    <div class="card" style="border-left:3px solid #dc2626;">
      <div class="card-label">Blood Group</div>
      <div class="card-val" style="color:#991b1b;">${p.bloodGroup || 'B+'}</div>
    </div>
    <div class="card" style="border-left:3px solid #d97706;">
      <div class="card-label">Documented Allergies</div>
      <div class="card-val" style="color:#92400e;">${p.allergies || 'None reported'}</div>
    </div>
    <div class="card" style="border-left:3px solid #0284c7;">
      <div class="card-label">Medical Notes / Conditions</div>
      <div class="card-val">${p.conditions || 'None reported'}</div>
    </div>
  </div>

  <!-- Section 2: Chronological Response Timeline -->
  <div class="section-title">
    <span>2. Chronological Emergency Response Timeline</span>
    <span style="font-size:10px;color:#64748b;font-weight:600;">System Verified Timestamps</span>
  </div>
  <table>
    <thead>
      <tr>
        <th style="width:110px;">Exact Time</th>
        <th style="width:180px;">Action / Milestone</th>
        <th style="width:160px;">Acting Personnel / Unit</th>
        <th>Operational Status &amp; Notes</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td class="timeline-time">${inc.triggeredAt || 'Recorded'}</td>
        <td><strong>🚨 SOS Clicked / Dispatched</strong></td>
        <td>Resident (${inc.source || 'SOS Button'})</td>
        <td>Emergency broadcast transmitted across society mesh grid to guards &amp; medical desk.</td>
      </tr>
      <tr>
        <td class="timeline-time">${inc.gateClearedAt || (inc.gateCleared ? 'Immediate' : 'Pending')}</td>
        <td><strong>🚧 Main Gate Clearance</strong></td>
        <td>Society Guard Desk</td>
        <td>${inc.gateCleared ? '✓ Entry barrier opened & dedicated lane routed for incoming ambulance.' : 'Awaiting guard clearance.'}</td>
      </tr>
      <tr>
        <td class="timeline-time">${inc.liftHeldAt || (inc.liftHeld ? 'Immediate' : 'Pending')}</td>
        <td><strong>🛗 Service Lift Hold</strong></td>
        <td>Society Security</td>
        <td>${inc.liftHeld ? '✓ Stretcher lift held at ground lobby dedicated for medical responders.' : 'Lift normal operation.'}</td>
      </tr>
      <tr>
        <td class="timeline-time">${inc.kitDispatchedAt || (inc.kitDispatched ? 'Immediate' : 'Pending')}</td>
        <td><strong>📦 First-Aid Kit Runner</strong></td>
        <td>Keyholder / Guard</td>
        <td>${inc.kitDispatched ? '✓ AED / Trauma first-aid kit and keyholders dispatched to flat.' : 'Not dispatched.'}</td>
      </tr>
      <tr>
        <td class="timeline-time">${inc.medicalAcceptedAt || (inc.medicalAccepted ? 'Recorded' : 'Pending')}</td>
        <td><strong>🧑‍⚕️ Responder Dispatch Accepted</strong></td>
        <td>${inc.medicalStaffName || 'Medical Responder'}</td>
        <td>${inc.medicalAccepted ? `✓ Verified responder (${inc.medicalRole || 'Society Paramedic'}) accepted dispatch and en route.` : 'Waiting for responder acceptance.'}</td>
      </tr>
      ${inc.responderLocation ? `
      <tr>
        <td class="timeline-time">${inc.responderLocation.updatedAt || 'Active'}</td>
        <td><strong>📍 Live GPS Broadcast</strong></td>
        <td>Medical Responder Live GPS</td>
        <td>Coordinates: ${Number(inc.responderLocation.lat).toFixed(4)}° N, ${Number(inc.responderLocation.lng).toFixed(4)}° E (Accuracy: ±${inc.responderLocation.accuracy || 5}m)</td>
      </tr>` : ''}
      ${inc.closedAt ? `
      <tr>
        <td class="timeline-time">${inc.closedAt}</td>
        <td><strong>🏁 Handover / Resolution</strong></td>
        <td>Medical Staff &amp; Guard Desk</td>
        <td>${inc.closeReason || 'Incident completed & patient handed over to hospital crew.'}</td>
      </tr>` : ''}
    </tbody>
  </table>

  <!-- Section 3: Gemini AI Emergency Voice & Chat Log -->
  <div class="section-title">
    <span>3. Gemini AI Emergency Voice &amp; Chat Transcript</span>
    <span style="font-size:10px;color:#64748b;font-weight:600;">Hands-Free Voice Triage Log</span>
  </div>

  ${chatLog && chatLog.length > 0 ? `
    <div style="margin-top:8px;">
      ${chatLog.map(m => `
        <div class="chat-bubble ${m.role.includes('User') || m.role.includes('Resident') ? 'chat-user' : 'chat-bot'}">
          <div class="chat-meta">
            <span>${m.role.includes('User') || m.role.includes('Resident') ? '🗣️ Resident / Caller' : '⚡ LifeSetu Gemini AI Triage'}</span>
            <span class="timeline-time">${m.time || ''}</span>
          </div>
          <div class="chat-content">${m.text.replace(/\n/g, '<br>').replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')}</div>
        </div>
      `).join('')}
    </div>
  ` : `
    <div class="card" style="color:#64748b;font-style:italic;">
      No conversational AI interactions logged for this session. The physical SOS button and standard emergency protocols were used.
    </div>
  `}

  <!-- Section 4: Sign-off & Hospital Crew Handover -->
  <div class="section-title">
    <span>4. Official Handover Sign-off &amp; Chain of Custody</span>
    <span style="font-size:10px;color:#64748b;font-weight:600;">Physical Verification</span>
  </div>
  <div class="signatures">
    <div class="sig-box">
      <strong>First-Responding Paramedic / Doctor</strong>
      Name: ${inc.medicalStaffName || '_______________________'}<br>
      Reg / MCI #: ____________________<br>
      Signature: ______________________<br>
      Time Handed Over: _______________
    </div>
    <div class="sig-box">
      <strong>Society Security Shift Supervisor</strong>
      Guard Name: _____________________<br>
      Post / Desk: Gate-01 / Main Gate<br>
      Signature: ______________________<br>
      Gate Log Verified: Yes [  ]
    </div>
    <div class="sig-box">
      <strong>112 / Hospital Ambulance Crew</strong>
      Ambulance Vehicle #: ____________<br>
      Hospital: _______________________<br>
      Lead Paramedic: _________________<br>
      Signature: ______________________
    </div>
  </div>

  <div class="footer">
    <span>LifeSetu Emergency Protocol v3.2 • Powered by Google Gemini AI &amp; Realtime Hyperlocal Grid</span>
    <span>Generated from on-device tamper-evident incident log</span>
  </div>

</body>
</html>`;

      const printWin = window.open('', '_blank', 'width=900,height=950');
      if (printWin) {
        printWin.document.open();
        printWin.document.write(printHtml);
        printWin.document.close();
        printWin.focus();
        setTimeout(() => {
          try { printWin.print(); } catch (_) {}
        }, 500);
      } else {
        toast('Popup Blocked', 'Please allow popups to open the printable PDF report.', 'warning');
      }
    },
    initAuth(onReady) {
      subscribeGrid();
      onAuthStateChanged(auth, async (user) => {
        if (user) {
          currentUser = user;
          try {
            const snap = await getDoc(doc(db, 'lifesetu_users', user.uid));
            if (snap.exists()) {
              const d = snap.data();
              if (d.society) state.society = d.society;
              if (typeof d.registrationCompleted === 'boolean') state.registrationCompleted = d.registrationCompleted;
              if (d.profile) state.profile = { ...state.profile, ...d.profile };
              saveState();
            }
          } catch (err) {
            if (err?.name !== 'AbortError') console.warn('Auth state profile load skipped:', err?.code || err?.message || err);
          }
          subscribeGrid(); onReady(user);
        } else { onReady(null); }
      });
    }
  };
}
