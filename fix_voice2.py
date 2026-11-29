path = r'C:\Users\Dell\.gemini\antigravity\scratch\LifeSetu\resident.html'
with open(path, 'r', encoding='utf-8') as f:
    content = f.read()

fixes = []

# FIX1: Language select - the actual stored text uses < > entities
old1 = '''<select id="voiceLangSelect" style="height:36px;padding:0 10px;border-radius:8px;border:1px solid var(--border-input);background:var(--bg-card);font-size:12.5px;">
                <option value="en-IN">English (India / US)</option>
                <option value="hi-IN">&#x939;&#x93f;&#x928;&#x94d;&#x926;&#x940; (Hindi)</option>'''

new1 = '''<select id="voiceLangSelect" style="height:36px;padding:0 10px;border-radius:8px;border:1px solid var(--border-input);background:var(--bg-card);font-size:12.5px;">
                <option value="en-US">English (US) &#x2022; Recommended</option>
                <option value="en-IN">English (India)</option>
                <option value="hi-IN">&#x939;&#x93f;&#x928;&#x94d;&#x926;&#x940; (Hindi)</option>'''

if old1 in content:
    content = content.replace(old1, new1)
    fixes.append('FIX1 lang: OK')
else:
    # Try with Hindi as raw unicode
    old1b = ('<select id="voiceLangSelect" style="height:36px;padding:0 10px;border-radius:8px;'
             'border:1px solid var(--border-input);background:var(--bg-card);font-size:12.5px;">\n'
             '                <option value="en-IN">English (India / US)</option>\n'
             '                <option value="hi-IN">\u0939\u093f\u0928\u094d\u0926\u0940 (Hindi)</option>')
    if old1b in content:
        new1b = ('<select id="voiceLangSelect" style="height:36px;padding:0 10px;border-radius:8px;'
                 'border:1px solid var(--border-input);background:var(--bg-card);font-size:12.5px;">\n'
                 '                <option value="en-US">English (US) \u2022 Recommended</option>\n'
                 '                <option value="en-IN">English (India)</option>\n'
                 '                <option value="hi-IN">\u0939\u093f\u0928\u094d\u0926\u0940 (Hindi)</option>')
        content = content.replace(old1b, new1b)
        fixes.append('FIX1 lang (unicode): OK')
    else:
        fixes.append('FIX1 SKIP')

# FIX4: Full startVoiceRecognition replacement - the code uses actual < > not entities
# First check what's in the file now after previous script
if 'recognition.continuous = false; // FIX' in content:
    fixes.append('continuous already fixed to false')
else:
    fixes.append('continuous NOT fixed')

# Fix the onresult to also check multi-alternative and show debug
old_onresult = """        recognition.onresult = (event) => {
          let interimTranscript = '';
          let finalTranscript = '';
          for (let i = event.resultIndex; i < event.results.length; ++i) {
            if (event.results[i].isFinal) finalTranscript += event.results[i][0].transcript;
            else interimTranscript += event.results[i][0].transcript;
          }

          const rawHeard = (finalTranscript || interimTranscript).trim();
          if (!rawHeard) return;
          liveTranscriptDisplay.innerHTML = `Heard: <strong style="color:var(--text-primary);">"${rawHeard}"</strong>`;

          const lower = rawHeard.toLowerCase();
          const activeList = userKeywords[selectedLanguage] || [];
          for (const phrase of activeList) {
            if (lower.includes(phrase.toLowerCase())) {
              liveTranscriptDisplay.innerHTML = `<span style="color:#b91c1c;font-weight:700;">&#x1F6A8; MATCHED TRIGGER: "${phrase}" \u2014 DISPATCHING SOS!</span>`;
              grid.triggerSos(`Voice Emergency Recognition: "${phrase}"`);
              stopVoiceRecognition();
              break;
            }
          }
        };"""

new_onresult = """        recognition.onresult = (event) => {
          let interimTranscript = '';
          let finalTranscript = '';
          for (let i = event.resultIndex; i < event.results.length; ++i) {
            const res = event.results[i];
            if (res.isFinal) {
              // Collect ALL alternatives for best chance of matching
              for (let a = 0; a < res.length; a++) {
                finalTranscript += ' ' + res[a].transcript;
              }
            } else {
              interimTranscript += res[0].transcript;
            }
          }

          // Show what's being heard in real time
          if (interimTranscript) {
            liveTranscriptDisplay.innerHTML = `<span style="color:#9ca3af;">Hearing: "${interimTranscript}"...</span>`;
          }

          // Only trigger SOS on FINAL results to avoid false positives from partial speech
          if (!finalTranscript.trim()) return;
          const rawHeard = finalTranscript.trim();
          liveTranscriptDisplay.innerHTML = `Heard: <strong style="color:var(--text-primary);">"${rawHeard}"</strong>`;
          console.log('[Voice STT] Final:', rawHeard);

          const lower = rawHeard.toLowerCase();
          // Try current language keywords, fall back to en-US keywords
          const activeList = userKeywords[selectedLanguage] || userKeywords['en-US'] || [];
          for (const phrase of activeList) {
            if (lower.includes(phrase.toLowerCase())) {
              liveTranscriptDisplay.innerHTML = `<span style="color:#b91c1c;font-weight:700;">&#x1F6A8; MATCHED: "${phrase}" \u2014 DISPATCHING SOS!</span>`;
              grid.triggerSos('Voice Emergency: "' + phrase + '"');
              stopVoiceRecognition();
              return;
            }
          }
        };"""

if old_onresult in content:
    content = content.replace(old_onresult, new_onresult)
    fixes.append('FIX4 onresult: OK')
else:
    fixes.append('FIX4 onresult: SKIP')

# Fix onerror to handle no-speech gracefully
old_onerror = """        recognition.onerror = (e) => {
          console.warn('Speech recognition error:', e.error);
          if (e.error === 'not-allowed') {
            grid.toast('Mic Access Denied', 'Please permit microphone access in browser settings.', 'danger');
            liveTranscriptDisplay.innerHTML = '<span style="color:#b91c1c;">Microphone permission was denied. Please allow microphone access.</span>';
            stopVoiceRecognition();
          }
        };"""

new_onerror = """        recognition.onerror = (e) => {
          console.warn('[Voice STT] Error:', e.error);
          if (e.error === 'not-allowed') {
            grid.toast('Mic Access Denied', 'Please allow microphone access in your browser settings.', 'danger');
            liveTranscriptDisplay.innerHTML = '<span style="color:#b91c1c;">Microphone permission denied. Click the lock icon in the browser address bar to allow mic access.</span>';
            isVoiceListening = false;
            updateVoiceUI(false);
          } else if (e.error === 'no-speech') {
            liveTranscriptDisplay.innerHTML = '<span style="color:#6b7280;">No speech detected, still listening...</span>';
            // Will auto-restart via onend
          } else if (e.error === 'network') {
            liveTranscriptDisplay.innerHTML = '<span style="color:#b45309;">Network error with speech engine. Try switching to a different language option.</span>';
          } else {
            liveTranscriptDisplay.innerHTML = `<span style="color:#6b7280;">Recognition paused (${e.error}). Restarting...</span>`;
          }
        };"""

if old_onerror in content:
    content = content.replace(old_onerror, new_onerror)
    fixes.append('FIX5 onerror: OK')
else:
    fixes.append('FIX5 onerror: SKIP')

# Fix onstart to toast with language info
old_onstart = """        recognition.onstart = () => {
          updateVoiceUI(true);
          grid.toast('Voice Detection Active', 'Listening for emergency phrases on-device.', 'info');
        };"""

new_onstart = """        recognition.onstart = () => {
          updateVoiceUI(true);
          grid.toast('Voice Detection Active', 'Listening for emergency phrases. Speak clearly: "help", "emergency", "help me".', 'info');
        };"""

if old_onstart in content:
    content = content.replace(old_onstart, new_onstart)
    fixes.append('FIX6 onstart: OK')
else:
    fixes.append('FIX6 onstart: SKIP')

# Fix the platform limitation notice to include localhost requirement
old_notice = 'Voice recognition runs on-device using Web Speech APIs while this tab remains active. Operating system security policies restrict continuous microphone listening when the browser tab is hidden, screen is locked, or app is terminated. The large <strong>Red SOS Button</strong> above is always active as your primary physical emergency trigger.'

new_notice = '''<strong style="color:#b45309;">&#x26A0;&#xFE0F; Important:</strong> Voice recognition requires this page to be opened via <code>http://localhost:8000</code> or <code>https://</code> — it does NOT work when opened directly as a <code>file://</code> URL in Chrome. Run the FastAPI backend and open <code>http://127.0.0.1:8000/resident.html</code>.
              <br><br>
              Voice detection is on-device and only active while this tab is open and in focus. OS security policies disable mic access when the tab is hidden or the screen is locked. The <strong>Red SOS Button</strong> is always your primary emergency trigger.'''

if old_notice in content:
    content = content.replace(old_notice, new_notice)
    fixes.append('FIX7 platform notice: OK')
else:
    fixes.append('FIX7 platform notice: SKIP')

with open(path, 'w', encoding='utf-8') as f:
    f.write(content)

print('Done!')
for f2 in fixes:
    print(' -', f2)
