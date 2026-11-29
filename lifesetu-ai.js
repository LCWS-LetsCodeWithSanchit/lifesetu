// ============================================================
// lifesetu-ai.js  —  Gemini AI Emergency Assistant for LifeSetu
// Voice & Text Emergency Assistance with Google Gemini AI
// Supports: Speech-to-Text, Natural Audio TTS, Triage Guidance,
// Voice Commands ("Trigger SOS"), Health Vault Context & Offline Fallbacks
// ============================================================

export function mountAIAssistant(gridClient, roleKey = 'resident') {

  /* ───── State ───── */
  let apiKey      = localStorage.getItem('lifesetu_gemini_api_key') || 'AQ.Ab8RN6I7WZwK_JVngXGICImZIJyVPqWeV2AXsznycA0Kk_Gpbw';
  let chatHistory = [];
  try {
    const saved = localStorage.getItem('lifesetu_ai_chat_history');
    if (saved) chatHistory = JSON.parse(saved);
  } catch (_) {}
  let panelOpen   = false;
  let listening   = false;
  let autoSpeak   = localStorage.getItem('lifesetu_ai_autospeak') !== 'false';
  let lang        = localStorage.getItem('lifesetu_ai_lang') || 'en-IN';
  let recognition = null;

  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

  const ROLE_LABELS = {
    resident : 'Resident Emergency Assistant',
    medical  : 'Medical Responder Desk AI',
    guard    : 'Guard & Logistics Desk AI'
  };

  /* ───── Built-in Emergency First-Aid Protocols (Instant Offline Fallback) ───── */
  const EMERGENCY_PROTOCOLS = [
    {
      keywords: ['chest pain', 'heart attack', 'chhati me dard', 'chhati dard', 'cardiac', 'heart'],
      title: '🚨 Suspected Heart Attack / Acute Chest Pain',
      severity: 'CRITICAL',
      audioText: 'Suspected heart attack. Have the patient sit upright in a comfortable position. Keep them calm and do not let them walk. Call 112 immediately. If prescribed and not allergic, give one 300mg soluble aspirin. Loosen tight clothing around neck and chest.',
      steps: [
        '**Sit upright immediately:** Have the person sit on the floor supported by a wall or sturdy chair with knees bent.',
        '**Call 112 / Ambulance:** Dispatch medical responders right away. LifeSetu SOS can be triggered below.',
        '**Aspirin (if consented/safe):** Chew one 300mg adult aspirin slowly, unless allergic or contraindicated.',
        '**Loosen clothing:** Open collars, belts, and tight shirts to ease breathing.',
        '**Do NOT:** Do not let them walk, exert, eat, or drive themselves.'
      ]
    },
    {
      keywords: ['choking', 'choke', 'gala ghut', 'saans nahi', 'cannot breathe', 'airway'],
      title: '🚨 Airway Obstruction / Choking Emergency',
      severity: 'CRITICAL',
      audioText: 'Choking emergency. If the person cannot speak or cough, stand behind them. Give 5 sharp back blows between shoulder blades with the heel of your hand. If still choking, give 5 abdominal thrusts (the Heimlich maneuver). Repeat until clear. If unconscious, call 112 and begin CPR.',
      steps: [
        '**Encourage coughing** if they can still make sounds or cough forcefully.',
        '**5 Back Blows:** Stand behind and slightly to one side. Support chest with one hand, lean them forward, deliver 5 sharp blows between shoulder blades with the heel of your hand.',
        '**5 Abdominal Thrusts (Heimlich):** Stand behind, wrap arms around waist, place fist just above navel, pull sharply inward and upward 5 times.',
        '**Alternate:** Repeat 5 back blows and 5 abdominal thrusts.',
        '**If Unresponsive:** Lower gently to floor, call 112, and start CPR immediately.'
      ]
    },
    {
      keywords: ['cpr', 'unconscious', 'no pulse', 'behos', 'not breathing', 'collapsed'],
      title: '🚨 Unresponsive & Not Breathing — CPR Protocol',
      severity: 'CRITICAL',
      audioText: 'Cardiac arrest alert. Check responsiveness and normal breathing. Call 112 immediately and trigger SOS. Place the heel of one hand in the center of the chest, interlock fingers, and push hard and fast at 100 to 120 beats per minute. Do not stop until medical help arrives.',
      steps: [
        '**Check Danger & Response:** Tap shoulders firmly and shout: "Are you okay?"',
        '**Call 112 & Trigger LifeSetu SOS:** Put phone on speakerphone.',
        '**Hand Placement:** Heel of hand on center of chest (breastbone), interlock second hand on top.',
        '**Chest Compressions:** Push hard and fast (5 to 6 cm deep) at 100-120 BPM (to the rhythm of "Stayin Alive"). Allow full chest recoil.',
        '**Hands-Only CPR:** Continuous chest compressions without stopping until paramedic arrives.'
      ]
    },
    {
      keywords: ['bleeding', 'blood', 'cut', 'khoon', 'wound', 'hemorrhage'],
      title: '🩸 Severe Bleeding / Hemorrhage Protocol',
      severity: 'URGENT',
      audioText: 'Severe bleeding. Apply firm, continuous direct pressure directly over the wound using a clean cloth or sterile pad. Elevate the injured area above the heart if possible. Keep firm pressure on for at least 10 minutes without lifting the cloth.',
      steps: [
        '**Direct Pressure:** Press firmly on the wound with a clean cloth, towel, or sterile dressing.',
        '**Do NOT Remove Cloth:** If blood soaks through, add another layer on top and keep pressing harder.',
        '**Elevate:** If on an arm or leg and no fracture suspected, raise above heart level.',
        '**Keep Still:** Lay the patient down to reduce shock and keep warm.'
      ]
    },
    {
      keywords: ['burn', 'jal gaya', 'fire', 'hot water', 'scald', 'electric'],
      title: '🔥 Thermal / Scald Burn First Aid',
      severity: 'URGENT',
      audioText: 'Burn first aid. Immediately cool the burn under cool, gently running tap water for at least 20 minutes. Do not use ice, butter, or toothpaste. Cover loosely with clean plastic cling wrap or a clean damp cloth.',
      steps: [
        '**Cool with Running Water:** Hold under cool tap water for 20 minutes. Never use ice or icy water.',
        '**Remove Constrictions:** Gently remove rings, watches, or loose clothing near the burn before swelling begins.',
        '**Protect:** Cover loosely with clean plastic food wrap or sterile non-adherent dressing.',
        '**DO NOT:** Do NOT apply toothpaste, butter, turmeric, or oils. Do NOT burst blisters.'
      ]
    },
    {
      keywords: ['stroke', 'paralysis', 'lakwa', 'face droop', 'speech slur', 'fast'],
      title: '🧠 Suspected Stroke — FAST Protocol',
      severity: 'CRITICAL',
      audioText: 'Suspected stroke. Check FAST: Face drooping, Arm weakness, Speech difficulty, Time to call 112. Note the exact time symptoms started. Keep patient comfortable on their side. Do not give any food, water, or medicine.',
      steps: [
        '**F (Face):** Ask them to smile. Does one side droop?',
        '**A (Arms):** Ask them to raise both arms. Does one drift downward?',
        '**S (Speech):** Ask them to repeat a simple sentence. Is speech slurred or strange?',
        '**T (Time):** Call 112 immediately. Note the exact minute symptoms began for hospital thrombolysis.',
        '**Keep Fasting:** Do NOT give water, food, or aspirin.'
      ]
    },
    {
      keywords: ['seizure', 'fits', 'convulsion', 'daura', 'epilepsy', 'shaking'],
      title: '⚡ Seizure / Convulsion Safety Protocol',
      severity: 'URGENT',
      audioText: 'Seizure response. Protect the person from injury. Clear nearby hard or sharp objects. Place something soft under their head. Do not hold them down and do not put anything in their mouth. When shaking stops, gently roll them onto their side into the recovery position.',
      steps: [
        '**Clear Surroundings:** Move furniture and sharp items away.',
        '**Protect Head:** Cushion head with a folded jacket or pillow.',
        '**NEVER Put Anything in Mouth:** No spoons, fingers, or water. Do not restrain movements.',
        '**Recovery Position:** Once jerking stops, roll them onto their side to keep airway clear.',
        '**Time It:** If seizure lasts longer than 5 minutes or repeats, call 112 immediately.'
      ]
    }
  ];

  /* ───── Inject CSS ───── */
  const css = document.createElement('style');
  css.id = 'lifesetu-ai-styles';
  css.textContent = `
/* ---- Floating AI FAB ---- */
.ai-fab {
  position: fixed; bottom: 24px; left: 24px; z-index: 9000;
  width: 58px; height: 58px; border-radius: 50%; border: 0;
  background: linear-gradient(135deg, #0e4438 0%, #166534 100%);
  color: #fff; font-size: 24px; cursor: pointer;
  box-shadow: 0 6px 24px -4px rgba(14,68,56,0.48);
  display: grid; place-items: center; transition: transform .15s, box-shadow .15s, background .2s;
}
.ai-fab:hover { transform: scale(1.08); box-shadow: 0 8px 30px -4px rgba(14,68,56,0.6); }
.ai-fab.has-incident {
  background: linear-gradient(135deg, #991b1b 0%, #dc2626 100%);
  box-shadow: 0 6px 24px -4px rgba(220,38,38,0.55);
  animation: ai-fab-pulse 2s infinite;
}
@keyframes ai-fab-pulse {
  0%, 100% { transform: scale(1); box-shadow: 0 0 0 0 rgba(220,38,38,0.5); }
  50% { transform: scale(1.06); box-shadow: 0 0 0 12px rgba(220,38,38,0); }
}
.ai-fab-badge {
  position: absolute; top: -3px; right: -3px; width: 16px; height: 16px;
  border-radius: 50%; background: #16a34a; border: 2px solid #fff;
  display: grid; place-items: center; font-size: 9px; font-weight: 800; color: #fff;
}

/* ---- AI Panel Window ---- */
.ai-panel {
  position: fixed; bottom: 92px; left: 24px; z-index: 9001;
  width: 420px; max-width: calc(100vw - 40px); height: 580px; max-height: calc(100vh - 110px);
  background: #ffffff; border: 1px solid #d2d7d0; border-radius: 18px;
  box-shadow: 0 24px 65px -16px rgba(15,30,25,0.25), 0 4px 16px -2px rgba(15,30,25,0.08);
  display: flex; flex-direction: column; overflow: hidden;
  transition: opacity .2s, transform .2s; transform-origin: bottom left;
  font-family: 'Inter', -apple-system, sans-serif;
}
.ai-panel.is-hidden { opacity: 0; pointer-events: none; transform: scale(.92) translateY(16px); }

/* Header */
.ai-hdr {
  padding: 14px 16px; border-bottom: 1px solid #e2e5df;
  display: flex; align-items: center; justify-content: space-between; gap: 8px;
  flex-shrink: 0; background: #fafcf9;
}
.ai-hdr-left { display: flex; align-items: center; gap: 10px; }
.ai-hdr-icon {
  width: 36px; height: 36px; border-radius: 10px;
  background: #ecfdf5; border: 1px solid #a7f3d0;
  display: grid; place-items: center; font-size: 19px; flex-shrink: 0;
}
.ai-hdr-title { font-size: 14px; font-weight: 800; color: #141a18; letter-spacing: -0.01em; display: flex; align-items: center; gap: 6px; }
.ai-hdr-model-pill { font-size: 10px; font-weight: 700; padding: 2px 6px; border-radius: 999px; background: #e0f2fe; color: #0369a1; border: 1px solid #bae6fd; }
.ai-hdr-sub { font-size: 11px; color: #7c8581; font-weight: 600; text-transform: uppercase; letter-spacing: .04em; }
.ai-hdr-actions { display: flex; align-items: center; gap: 4px; }
.ai-hdr-btn {
  width: 32px; height: 32px; border: 0; background: transparent; border-radius: 8px;
  cursor: pointer; display: grid; place-items: center; font-size: 16px; color: #58625e;
  transition: background .15s, color .15s;
}
.ai-hdr-btn:hover { background: rgba(20,26,24,.07); color: #141a18; }

/* Messages Area */
.ai-msgs {
  flex: 1; overflow-y: auto; padding: 16px; display: flex; flex-direction: column; gap: 14px;
  scroll-behavior: smooth; background: #fcfdfb;
}
.ai-msg {
  max-width: 90%; padding: 12px 15px; border-radius: 14px; font-size: 13.5px;
  line-height: 1.58; word-break: break-word; box-shadow: 0 1px 3px rgba(0,0,0,0.04);
}
.ai-msg.user {
  align-self: flex-end; background: #0e4438; color: #fff;
  border-bottom-right-radius: 4px;
}
.ai-msg.bot {
  align-self: flex-start; background: #ffffff; color: #141a18;
  border-bottom-left-radius: 4px; border: 1px solid #e2e5df;
}
.ai-msg.bot strong { color: #0e4438; }
.ai-msg.system {
  align-self: center; background: #eff6ff; color: #1d4ed8;
  border: 1px solid #bfdbfe; font-size: 12px; text-align: center; max-width: 94%;
}
.ai-msg.bot-emergency {
  border-left: 4px solid #dc2626 !important;
  background: #fffdfd;
}

/* Response Action Bar inside Message */
.ai-msg-actions {
  display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; padding-top: 8px;
  border-top: 1px dashed #e2e5df;
}
.ai-action-chip {
  display: inline-flex; align-items: center; gap: 5px; padding: 4px 10px;
  border-radius: 8px; font-size: 11.5px; font-weight: 700; cursor: pointer;
  border: 1px solid transparent; transition: background .15s, transform .08s;
  font-family: inherit;
}
.ai-action-chip:active { transform: scale(0.97); }
.ai-chip-sos { background: #fef2f2; border-color: #fecaca; color: #991b1b; }
.ai-chip-sos:hover { background: #fee2e2; }
.ai-chip-speak { background: #f3f5f1; border-color: #d2d7d0; color: #141a18; }
.ai-chip-speak:hover { background: #e2e5df; }
.ai-chip-stop { background: #fffbeb; border-color: #fde68a; color: #92400e; }
.ai-chip-stop:hover { background: #fef3c7; }

/* Typing animation */
.ai-typing {
  align-self: flex-start; padding: 10px 14px; background: #ffffff;
  border: 1px solid #e2e5df; border-radius: 12px; border-bottom-left-radius: 4px;
  font-size: 12.5px; color: #58625e; display: flex; align-items: center; gap: 8px;
}
.ai-typing-dots span {
  display: inline-block; width: 6px; height: 6px; border-radius: 50%; background: #0e4438;
  animation: ai-wave 1.4s infinite ease-in-out;
}
.ai-typing-dots span:nth-child(2) { animation-delay: 0.2s; }
.ai-typing-dots span:nth-child(3) { animation-delay: 0.4s; }
@keyframes ai-wave { 0%, 80%, 100% { transform: translateY(0); opacity: .4; } 40% { transform: translateY(-5px); opacity: 1; } }

/* Quick Suggestion Chips */
.ai-quick-chips {
  display: flex; gap: 6px; overflow-x: auto; padding: 8px 14px; background: #fafcf9;
  border-top: 1px solid #eef1ec; flex-shrink: 0; scrollbar-width: none;
}
.ai-quick-chips::-webkit-scrollbar { display: none; }
.ai-qchip {
  white-space: nowrap; font-size: 11.5px; font-weight: 600; padding: 5px 10px;
  background: #ffffff; border: 1px solid #d2d7d0; border-radius: 999px;
  color: #141a18; cursor: pointer; transition: background .15s, border-color .15s;
}
.ai-qchip:hover { background: #ecfdf5; border-color: #a7f3d0; color: #065f46; }

/* Input Bar */
.ai-input-bar {
  padding: 12px 14px; border-top: 1px solid #e2e5df; background: #ffffff;
  display: flex; align-items: center; gap: 8px; flex-shrink: 0;
}
.ai-input {
  flex: 1; height: 42px; border: 1px solid #d2d7d0; border-radius: 10px;
  padding: 0 13px; font-family: inherit; font-size: 13.5px; color: #141a18;
  background: #fcfdfb; outline: none; transition: border-color .15s, box-shadow .15s;
}
.ai-input:focus { border-color: #141a18; box-shadow: 0 0 0 3px rgba(14,68,56,.08); background: #fff; }
.ai-input::placeholder { color: #9aa39f; }
.ai-send-btn {
  width: 42px; height: 42px; border: 0; border-radius: 10px;
  background: #0e4438; color: #fff; font-size: 17px; cursor: pointer;
  display: grid; place-items: center; transition: background .15s; flex-shrink: 0;
}
.ai-send-btn:hover { background: #0a342b; }
.ai-send-btn:disabled { opacity: .45; cursor: not-allowed; }
.ai-mic-btn {
  width: 42px; height: 42px; border: 1px solid #d2d7d0; border-radius: 10px;
  background: #f3f5f1; color: #141a18; font-size: 18px; cursor: pointer;
  display: grid; place-items: center; transition: background .15s, color .15s; flex-shrink: 0;
}
.ai-mic-btn:hover { background: #e2e5df; }
.ai-mic-btn.is-recording {
  background: #fef2f2; color: #dc2626; border-color: #fca5a5;
  animation: ai-mic-pulse 1.1s infinite;
}
@keyframes ai-mic-pulse {
  0%, 100% { box-shadow: 0 0 0 0 rgba(220,38,38,.3); }
  50% { box-shadow: 0 0 0 9px rgba(220,38,38,0); }
}

/* Settings Overlay */
.ai-settings {
  position: absolute; inset: 0; background: #fff; z-index: 2;
  display: flex; flex-direction: column; padding: 22px; gap: 16px; overflow-y: auto;
}
.ai-settings.is-hidden { display: none; }
.ai-settings h3 { margin: 0; font-size: 17px; font-weight: 700; color: #141a18; }
.ai-settings label { font-size: 12px; font-weight: 600; color: #58625e; display: flex; flex-direction: column; gap: 6px; }
.ai-settings input[type="text"], .ai-settings input[type="password"], .ai-settings select {
  height: 42px; padding: 0 12px; border: 1px solid #d2d7d0; border-radius: 9px;
  font-family: inherit; font-size: 13.5px; color: #141a18; background: #fcfdfb; outline: none;
}
.ai-settings input:focus, .ai-settings select:focus { border-color: #141a18; box-shadow: 0 0 0 3px rgba(14,68,56,.08); }
.ai-settings .ai-s-toggle { display: flex; align-items: center; gap: 8px; font-size: 13px; font-weight: 600; color: #141a18; cursor: pointer; }
.ai-settings .ai-s-toggle input { width: 17px; height: 17px; accent-color: #16a34a; cursor: pointer; }
.ai-s-btn {
  height: 40px; padding: 0 16px; border: 0; border-radius: 9px; font-family: inherit;
  font-size: 13px; font-weight: 600; cursor: pointer; transition: background .15s;
}
.ai-s-primary { background: #0e4438; color: #fff; } .ai-s-primary:hover { background: #0a342b; }
.ai-s-danger { background: #fef2f2; color: #991b1b; border: 1px solid #fecaca; } .ai-s-danger:hover { background: #fee2e2; }
.ai-s-secondary { background: #f3f5f1; color: #141a18; border: 1px solid #e2e5df; } .ai-s-secondary:hover { background: #e2e5df; }
.ai-key-hint { font-size: 11.5px; color: #7c8581; line-height: 1.55; margin: 0; }

@media(max-width: 500px) {
  .ai-panel { width: calc(100vw - 28px); left: 14px; bottom: 84px; height: calc(100vh - 100px); }
  .ai-fab { left: 14px; bottom: 16px; width: 52px; height: 52px; font-size: 22px; }
}
  `;
  if (!document.getElementById('lifesetu-ai-styles')) {
    document.head.appendChild(css);
  }

  /* ───── Build DOM ───── */
  // Floating Action Button
  const fab = document.createElement('button');
  fab.className = 'ai-fab';
  fab.title = 'LifeSetu Emergency AI Assistant (Gemini)';
  fab.innerHTML = '🤖';
  fab.setAttribute('aria-label', 'Open Gemini AI Assistant');
  document.body.appendChild(fab);

  // Panel
  const panel = document.createElement('div');
  panel.className = 'ai-panel is-hidden';
  panel.innerHTML = `
    <div class="ai-hdr">
      <div class="ai-hdr-left">
        <div class="ai-hdr-icon">🤖</div>
        <div>
          <div class="ai-hdr-title">
            <span>LifeSetu AI</span>
            <span class="ai-hdr-model-pill">Gemini 2.0</span>
          </div>
          <div class="ai-hdr-sub">${ROLE_LABELS[roleKey] || 'AI Assistant'}</div>
        </div>
      </div>
      <div class="ai-hdr-actions">
        <button class="ai-hdr-btn" data-action="print-pdf" title="Generate & Print Incident PDF">📄</button>
        <button class="ai-hdr-btn" data-action="autospeak" title="Toggle Auto-Speak">🔊</button>
        <button class="ai-hdr-btn" data-action="settings" title="Settings / API Key">⚙️</button>
        <button class="ai-hdr-btn" data-action="close" title="Close">✕</button>
      </div>
    </div>

    <div class="ai-msgs" id="aiMsgs"></div>

    <div class="ai-quick-chips">
      <button type="button" class="ai-qchip" data-q="Chest Pain / Heart attack what to do?">💔 Chest Pain</button>
      <button type="button" class="ai-qchip" data-q="Someone is choking cannot breathe!">🗣️ Choking</button>
      <button type="button" class="ai-qchip" data-q="Step by step CPR instructions">🫀 CPR Steps</button>
      <button type="button" class="ai-qchip" data-q="Severe bleeding from wound">🩸 Bleeding</button>
      <button type="button" class="ai-qchip" data-q="Burn first aid instructions">🔥 Burns</button>
      <button type="button" class="ai-qchip" data-q="Fainting / Unconscious first aid">😵 Unconscious</button>
      <button type="button" class="ai-qchip" data-q="Trigger Emergency SOS on LifeSetu">🚨 Trigger SOS</button>
    </div>

    <div class="ai-input-bar">
      <button class="ai-mic-btn" id="aiMicBtn" title="Speak problem into microphone">🎤</button>
      <input class="ai-input" id="aiInput" type="text" placeholder="Speak or describe your emergency..." autocomplete="off" />
      <button class="ai-send-btn" id="aiSendBtn" title="Send" disabled>➤</button>
    </div>

    <!-- Settings overlay -->
    <div class="ai-settings is-hidden" id="aiSettings">
      <div style="display:flex;align-items:center;justify-content:space-between;">
        <h3>⚙️ Gemini AI Configuration</h3>
        <button class="ai-hdr-btn" data-action="close-settings">✕</button>
      </div>

      <label>
        Google Gemini API Key
        <input type="password" id="aiApiKeyInput" placeholder="AIzaSy..." />
      </label>
      <p class="ai-key-hint">Get your free Gemini API key from <strong>Google AI Studio</strong> at <a href="https://aistudio.google.com" target="_blank" rel="noopener" style="color:#0e4438;font-weight:700;">aistudio.google.com</a>.<br>Stored safely in your browser local storage.</p>

      <label>
        Spoken Language & Voice
        <select id="aiLangSelect">
          <option value="en-IN">English (India)</option>
          <option value="hi-IN">हिन्दी (Hindi)</option>
          <option value="en-US">English (US)</option>
        </select>
      </label>

      <div class="ai-s-row" style="margin-top:4px;">
        <label class="ai-s-toggle">
          <input type="checkbox" id="aiAutoSpeakChk" />
          <span>Auto-speak AI instructions aloud (Voice Assistance)</span>
        </label>
      </div>

      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px;">
        <button class="ai-s-btn ai-s-primary" id="aiSaveSettingsBtn">Save & Activate</button>
        <button class="ai-s-btn ai-s-danger" id="aiClearHistoryBtn">Clear Conversation</button>
        <button class="ai-s-btn ai-s-secondary" data-action="close-settings">Cancel</button>
      </div>
    </div>
  `;
  document.body.appendChild(panel);

  /* ───── DOM refs ───── */
  const msgsEl       = panel.querySelector('#aiMsgs');
  const inputEl      = panel.querySelector('#aiInput');
  const sendBtn      = panel.querySelector('#aiSendBtn');
  const micBtn       = panel.querySelector('#aiMicBtn');
  const settingsEl   = panel.querySelector('#aiSettings');
  const apiKeyInput  = panel.querySelector('#aiApiKeyInput');
  const langSelect   = panel.querySelector('#aiLangSelect');
  const autoSpeakChk = panel.querySelector('#aiAutoSpeakChk');
  const saveSetBtn   = panel.querySelector('#aiSaveSettingsBtn');
  const clearHistBtn = panel.querySelector('#aiClearHistoryBtn');
  const autoSpeakBtn = panel.querySelector('[data-action="autospeak"]');

  /* ───── System Prompt Builder ───── */
  function buildSystemPrompt() {
    const st  = gridClient.getState();
    const inc = st.activeIncident;
    const p   = st.profile || {};

    let prompt = `You are **LifeSetu AI**, a calm, highly authoritative emergency first-response medical assistant embedded in LifeSetu, a residential emergency response grid in India.

ROLE & AUDIENCE:
- User Role: ${roleKey.toUpperCase()}
- Society: ${st.society || 'Residential Society'}
- User Location: ${p.tower || 'Tower ?'}, Flat ${p.flat || 'Flat ?'}
- Current Date/Time: ${new Date().toLocaleString('en-IN')}
`;

    if (inc) {
      prompt += `
🚨 CURRENT ACTIVE EMERGENCY INCIDENT #${inc.id}:
- Incident Location: ${inc.tower}, Flat ${inc.flat}
- Triggered Source: ${inc.source} at ${inc.triggeredAt}
- Medical Responder Status: ${inc.medicalAccepted ? `ACCEPTED by ${inc.medicalStaffName} (${inc.medicalRole || 'Responder'}) at ${inc.medicalAcceptedAt}` : 'PENDING ACCEPTANCE'}
- Guard Gate Status: ${inc.gateCleared ? 'OPEN for ambulance' : 'Waiting for guard'}
- Service Lift: ${inc.liftHeld ? 'HELD at lobby' : 'Standard'}
- First Aid Kit: ${inc.kitDispatched ? 'DISPATCHED' : 'Not yet dispatched'}
`;
      if (p.consentEnabled !== false) {
        prompt += `
Patient Vault (Consented):
- Blood Group: ${p.bloodGroup || 'Not specified'}
- Allergies: ${p.allergies || 'None reported'}
- Health Conditions: ${p.conditions || 'None reported'}
`;
      }
    } else {
      prompt += `\nThere is currently NO active emergency incident.\n`;
    }

    prompt += `
MANDATORY RESPONSE GUIDELINES:
1. **CRITICAL FIRST-AID FIRST**: If the user describes a medical emergency (chest pain, breathing trouble, choking, bleeding, unconsciousness, stroke, burn, poison, seizure):
   - Start with 1 concise calming sentence acknowledging the situation.
   - Immediately provide 3 to 5 clear, numbered, actionable steps.
   - Include a **"DO NOT"** warning (e.g. don't give water to unconscious person, don't walk on chest pain).
   - If life-threatening, instruct them to call **112** (National Emergency Number in India) and recommend triggering LifeSetu SOS.
2. **VOICE-OPTIMIZED**: The output will be spoken aloud to the user via Text-to-Speech while they handle the emergency. Keep language crisp, punchy, and under 120 words.
3. **BILINGUAL**: Support English and Hindi (हिन्दी) or Hinglish. If the user asks in Hindi, reply in clear, reassuring Hindi.
4. **VOICE COMMANDS**: If the user commands "trigger sos", "send alert", "call guard", or "emergency sos", confirm that SOS dispatch is being activated immediately.
5. **DISCLAIMER**: Always remind that this is interim first-aid guidance while professional EMS is en route.
`;
    return prompt;
  }

  /* ───── Text-to-Speech (TTS) ───── */
  function speak(text) {
    if (!window.speechSynthesis) return;
    window.speechSynthesis.cancel();

    // Clean up text for natural pronunciation
    const clean = text
      .replace(/\[\s*🚨\s*TRIGGER SOS.*?\]/gi, '')
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      .replace(/[*#_`~>]/g, '')
      .replace(/\n{2,}/g, '. ')
      .replace(/\n/g, '. ')
      .replace(/[⚠️🚨✅📍🏥💊⚙️🤖🔊🎤📡🛡️💔🫀🩸🔥😵⚡]/g, '')
      .replace(/\s+/g, ' ')
      .trim();

    if (!clean) return;

    const utter = new SpeechSynthesisUtterance(clean);
    utter.lang   = lang;
    utter.rate   = 0.95; // Slightly slower for emergency clarity
    utter.pitch  = 1.0;
    utter.volume = 1.0;

    const voices = window.speechSynthesis.getVoices();
    const pref = voices.find(v => v.lang === lang)
              || voices.find(v => v.lang.startsWith(lang.split('-')[0]))
              || voices[0];
    if (pref) utter.voice = pref;

    window.speechSynthesis.speak(utter);
  }

  function stopSpeaking() {
    if (window.speechSynthesis) window.speechSynthesis.cancel();
  }

  /* ───── Offline Protocol Matcher (Instant Zero-Latency Fallback) ───── */
  function findOfflineProtocol(text) {
    const lower = text.toLowerCase();
    for (const proto of EMERGENCY_PROTOCOLS) {
      if (proto.keywords.some(k => lower.includes(k))) {
        return proto;
      }
    }
    return null;
  }

  /* ───── Gemini API Caller ───── */
  async function callGemini(userText) {
    // 1. Check for Voice Command "Trigger SOS"
    const lower = userText.toLowerCase().trim();
    if (
      lower.includes('trigger sos') ||
      lower.includes('send sos') ||
      lower.includes('activate sos') ||
      lower.includes('call sos') ||
      lower.includes('madad bhejo') ||
      lower.includes('sos bhejo')
    ) {
      const st = gridClient.getState();
      if (!st.activeIncident) {
        await gridClient.triggerSos('Gemini AI Voice Command');
        return `🚨 **Emergency SOS Dispatched to Grid!**\n\nI have triggered the Society Emergency SOS. The Guard Desk, Medical Responders, and your emergency contacts are being alerted with an alarm right now. Help is on the way!`;
      } else {
        return `⚠️ **SOS Already Active!** Incident #${st.activeIncident.id} is already live on the grid. Medical responders and guards have been alerted.`;
      }
    }

    // 2. If API Key is present, call Google Gemini API
    if (apiKey) {
      const contents = [];
      const recent = chatHistory.slice(-8);
      for (const m of recent) {
        contents.push({ role: m.role === 'user' ? 'user' : 'model', parts: [{ text: m.text }] });
      }
      contents.push({ role: 'user', parts: [{ text: userText }] });

      try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            system_instruction: { parts: [{ text: buildSystemPrompt() }] },
            contents,
            generationConfig: {
              temperature: 0.4, // Lower temperature for accurate emergency advice
              maxOutputTokens: 500,
              topP: 0.95
            }
          })
        });

        if (res.ok) {
          const data = await res.json();
          const reply = data.candidates?.[0]?.content?.parts?.[0]?.text;
          if (reply && reply.trim()) return reply.trim();
        } else {
          const errData = await res.json().catch(() => ({}));
          console.warn('Gemini API HTTP Error:', res.status, errData);
          const errMsg = errData.error?.message || `HTTP ${res.status}`;
          if (errMsg.toLowerCase().includes('api key') || res.status === 400 || res.status === 403) {
            return `⚠️ **Gemini API Key Error:** ${errMsg}\n\n**Note:** Google Gemini API keys must start with \`AIzaSy...\`. The key you entered starts with \`${apiKey.slice(0, 5)}...\` which is invalid.\n\n👉 Tap the **⚙️ Gear icon** above and paste a valid key from [aistudio.google.com](https://aistudio.google.com).`;
          }
        }
      } catch (err) {
        console.warn('Gemini network call failed, falling back to emergency protocols:', err);
      }
    }

    // 3. Fallback: Offline Emergency Protocols
    const match = findOfflineProtocol(userText);
    if (match) {
      let reply = `### ${match.title}\n\n`;
      reply += match.steps.join('\n\n') + '\n\n';
      reply += `⚠️ **Dial 112 immediately** if symptoms persist or worsen.`;
      if (!apiKey) {
        reply += `\n\n*(Tip: Tap ⚙️ to add your Gemini API key for freeform conversational AI).*`;
      }
      return reply;
    }

    // 4. Default guidance if neither Gemini nor specific protocol matches
    if (!apiKey) {
      return `⚙️ **Gemini API Key Required for General Questions**\n\nPlease tap the **⚙️ Gear icon** in the top-right of this panel and paste your free Gemini API key from [aistudio.google.com](https://aistudio.google.com).\n\n*Emergency tip:* You can still ask me about **Chest Pain**, **Choking**, **CPR**, **Severe Bleeding**, **Burns**, **Stroke**, or tell me to **"Trigger SOS"** anytime!`;
    }

    return `I heard your request. If this is a life-threatening emergency, please tap **"🚨 Trigger SOS"** below or dial **112** immediately. Could you describe the person's symptoms in more detail?`;
  }

  /* ───── STT Voice Recognition ───── */
  function startMicInput() {
    if (!SpeechRecognition) {
      addMessage('system', 'Speech recognition is not supported in this browser. Please type your emergency description.');
      return;
    }
    if (listening) { stopMicInput(); return; }

    try {
      const rec = new SpeechRecognition();
      rec.continuous     = false;
      rec.interimResults = true;
      rec.lang           = lang;
      recognition        = rec;
      listening          = true;

      micBtn.classList.add('is-recording');
      micBtn.title = 'Listening to your voice... click to stop';
      inputEl.placeholder = 'Listening... Speak your problem now';

      let finalText = '';

      rec.onresult = (ev) => {
        let interim = '';
        for (let i = ev.resultIndex; i < ev.results.length; i++) {
          if (ev.results[i].isFinal) finalText += ev.results[i][0].transcript + ' ';
          else interim += ev.results[i][0].transcript;
        }
        inputEl.value = (finalText + interim).trim();
        sendBtn.disabled = !inputEl.value.trim();
      };

      rec.onend = () => {
        listening = false;
        micBtn.classList.remove('is-recording');
        micBtn.title = 'Speak problem into microphone';
        inputEl.placeholder = 'Speak or describe your emergency...';
        recognition = null;

        const spoken = inputEl.value.trim();
        if (spoken) handleSend();
      };

      rec.onerror = (e) => {
        console.warn('Voice recognition error:', e.error);
        listening = false;
        micBtn.classList.remove('is-recording');
        recognition = null;
        if (e.error === 'not-allowed') {
          addMessage('system', 'Microphone permission denied. Please allow microphone access in your browser address bar.');
        }
      };

      rec.start();
    } catch (err) {
      console.warn('Speech recognition start failed:', err);
      listening = false;
      micBtn.classList.remove('is-recording');
    }
  }

  function stopMicInput() {
    listening = false;
    if (recognition) {
      try { recognition.stop(); } catch (_) {}
      recognition = null;
    }
    micBtn.classList.remove('is-recording');
  }

  /* ───── Markdown & Actions Formatting ───── */
  function formatMarkdown(text) {
    return text
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/^### (.*$)/gim, '<div style="font-size:14px;font-weight:800;color:#0e4438;margin-bottom:6px;">$1</div>')
      .replace(/^## (.*$)/gim, '<div style="font-size:15px;font-weight:800;color:#0e4438;margin-bottom:8px;">$1</div>')
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.+?)\*/g, '<em>$1</em>')
      .replace(/`(.+?)`/g, '<code style="background:#eef1ec;padding:2px 5px;border-radius:4px;font-size:12px;">$1</code>')
      .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener" style="color:#0e4438;font-weight:700;">$1</a>')
      .replace(/\n\n/g, '<div style="height:8px;"></div>')
      .replace(/\n/g, '<br>');
  }

  function addMessage(role, text) {
    const div = document.createElement('div');
    if (role === 'system') {
      div.className = 'ai-msg system';
      div.innerHTML = formatMarkdown(text);
    } else if (role === 'user') {
      div.className = 'ai-msg user';
      div.innerHTML = formatMarkdown(text);
    } else {
      const isEmergency = text.includes('🚨') || text.includes('CPR') || text.includes('Critical') || text.includes('Heart');
      div.className = `ai-msg bot ${isEmergency ? 'ai-msg-bot-emergency' : ''}`;
      div.innerHTML = formatMarkdown(text);

      // Action buttons bar
      const actions = document.createElement('div');
      actions.className = 'ai-msg-actions';

      // 1. Speak/Stop Voice Chip
      const speakChip = document.createElement('button');
      speakChip.type = 'button';
      speakChip.className = 'ai-action-chip ai-chip-speak';
      speakChip.innerHTML = '🔊 Read Aloud';
      speakChip.onclick = () => speak(text);
      actions.appendChild(speakChip);

      const stopChip = document.createElement('button');
      stopChip.type = 'button';
      stopChip.className = 'ai-action-chip ai-chip-stop';
      stopChip.innerHTML = '⏹ Stop Voice';
      stopChip.onclick = () => stopSpeaking();
      actions.appendChild(stopChip);

      // 2. SOS Trigger Chip (if not already active)
      const st = gridClient.getState();
      if (!st.activeIncident) {
        const sosChip = document.createElement('button');
        sosChip.type = 'button';
        sosChip.className = 'ai-action-chip ai-chip-sos';
        sosChip.innerHTML = '🚨 Trigger LifeSetu SOS';
        sosChip.onclick = () => {
          gridClient.triggerSos('Gemini AI Assistant Recommendation');
          sosChip.disabled = true;
          sosChip.innerHTML = '✓ SOS Triggered';
        };
        actions.appendChild(sosChip);
      }

      div.appendChild(actions);
    }
    msgsEl.appendChild(div);
    msgsEl.scrollTop = msgsEl.scrollHeight;
    return div;
  }

  function addTypingIndicator() {
    const div = document.createElement('div');
    div.className = 'ai-typing';
    div.id = 'aiTyping';
    div.innerHTML = `
      <div class="ai-typing-dots"><span></span><span></span><span></span></div>
      <span>Gemini AI is analyzing emergency response…</span>
    `;
    msgsEl.appendChild(div);
    msgsEl.scrollTop = msgsEl.scrollHeight;
    return div;
  }

  function removeTypingIndicator() {
    const el = panel.querySelector('#aiTyping');
    if (el) el.remove();
  }

  /* ───── Send Handler ───── */
  let sending = false;
  async function handleSend(customText = null) {
    const text = (customText || inputEl.value).trim();
    if (!text || sending) return;

    sending = true;
    inputEl.value = '';
    sendBtn.disabled = true;

    const timeNow = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    addMessage('user', text);
    chatHistory.push({ role: 'Resident / User', text, time: timeNow });
    try { localStorage.setItem('lifesetu_ai_chat_history', JSON.stringify(chatHistory)); } catch (_) {}

    addTypingIndicator();

    const reply = await callGemini(text);

    removeTypingIndicator();
    const replyTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    addMessage('assistant', reply);
    chatHistory.push({ role: 'Gemini AI Assistant', text: reply, time: replyTime });
    try { localStorage.setItem('lifesetu_ai_chat_history', JSON.stringify(chatHistory)); } catch (_) {}

    if (autoSpeak) {
      speak(reply);
    }

    sending = false;
  }

  /* ───── External/In-Page Assistant Hook ───── */
  // Allows pages (e.g. resident.html) to call Gemini AI voice assistance directly from on-page buttons!
  window.lifesetuAI = {
    openPanel: () => {
      panelOpen = true;
      panel.classList.remove('is-hidden');
      inputEl.focus();
    },
    askProblem: (problemText) => {
      panelOpen = true;
      panel.classList.remove('is-hidden');
      handleSend(problemText);
    },
    startVoicePrompt: () => {
      panelOpen = true;
      panel.classList.remove('is-hidden');
      startMicInput();
    },
    speakText: (text) => speak(text),
    stopSpeaking: () => stopSpeaking(),
    printPDF: () => gridClient.printIncidentReport()
  };

  /* ───── Event Listeners ───── */
  fab.addEventListener('click', () => {
    panelOpen = !panelOpen;
    panel.classList.toggle('is-hidden', !panelOpen);
    if (panelOpen) {
      inputEl.focus();
      if (msgsEl.children.length === 0) {
        const st = gridClient.getState();
        const inc = st.activeIncident;
        const welcome = inc
          ? `🚨 **Active Incident #${inc.id}** at ${inc.tower}, Flat ${inc.flat}!\n\nI am listening. Speak or type your question or emergency problem. I will assist you with voice and step-by-step guidance while help is en route.`
          : `Hello! I am your **LifeSetu Gemini AI Emergency Assistant**.\n\n🎙️ **Tap the microphone** or type to tell me your emergency problem.\n• *Examples:* "Father having sudden chest pain", "Choking emergency", "Baby fell down and bleeding".\n• You can also say **"Trigger SOS"** to alert your society responders.\n\nHow can I help you right now?`;
        addMessage('assistant', welcome);
        if (autoSpeak) speak(welcome);
      }
    } else {
      stopSpeaking();
      stopMicInput();
    }
  });

  // Header Actions
  panel.querySelectorAll('[data-action]').forEach(btn => {
    btn.addEventListener('click', () => {
      const act = btn.dataset.action;
      if (act === 'close') {
        panelOpen = false;
        panel.classList.add('is-hidden');
        stopSpeaking();
        stopMicInput();
      }
      if (act === 'print-pdf') {
        gridClient.printIncidentReport();
      }
      if (act === 'settings') {
        apiKeyInput.value    = apiKey;
        langSelect.value     = lang;
        autoSpeakChk.checked = autoSpeak;
        settingsEl.classList.remove('is-hidden');
      }
      if (act === 'close-settings') {
        settingsEl.classList.add('is-hidden');
      }
      if (act === 'autospeak') {
        autoSpeak = !autoSpeak;
        localStorage.setItem('lifesetu_ai_autospeak', String(autoSpeak));
        btn.style.opacity = autoSpeak ? '1' : '0.4';
        gridClient.toast(autoSpeak ? 'Auto-Speak ON' : 'Auto-Speak OFF', autoSpeak ? 'AI will read emergency guidance aloud.' : 'AI responses will be text only.', 'info');
      }
    });
  });

  autoSpeakBtn.style.opacity = autoSpeak ? '1' : '0.4';

  // Save Settings
  saveSetBtn.addEventListener('click', () => {
    apiKey = apiKeyInput.value.trim();
    localStorage.setItem('lifesetu_gemini_api_key', apiKey);
    lang = langSelect.value;
    localStorage.setItem('lifesetu_ai_lang', lang);
    autoSpeak = autoSpeakChk.checked;
    localStorage.setItem('lifesetu_ai_autospeak', String(autoSpeak));
    autoSpeakBtn.style.opacity = autoSpeak ? '1' : '0.4';
    settingsEl.classList.add('is-hidden');
    gridClient.toast('AI Configured', apiKey ? 'Gemini 2.0 connection active.' : 'Offline first-aid mode active.', 'success');
  });

  // Clear History
  clearHistBtn.addEventListener('click', () => {
    chatHistory = [];
    try { localStorage.removeItem('lifesetu_ai_chat_history'); } catch (_) {}
    msgsEl.innerHTML = '';
    settingsEl.classList.add('is-hidden');
    addMessage('system', 'Conversation history cleared.');
    stopSpeaking();
  });

  // Quick chips
  panel.querySelectorAll('.ai-qchip').forEach(chip => {
    chip.addEventListener('click', () => {
      handleSend(chip.dataset.q);
    });
  });

  sendBtn.addEventListener('click', () => handleSend());
  inputEl.addEventListener('input', () => { sendBtn.disabled = !inputEl.value.trim(); });
  inputEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(); }
  });

  micBtn.addEventListener('click', startMicInput);

  // Active Incident reactivity on FAB
  gridClient.onStateChange(() => {
    const inc = gridClient.getState().activeIncident;
    fab.classList.toggle('has-incident', Boolean(inc));
  });

  return {
    ask: (q) => handleSend(q),
    speak: (t) => speak(t),
    stop: () => stopSpeaking()
  };
}
