import re

path = r'C:\Users\Dell\.gemini\antigravity\scratch\LifeSetu\resident.html'
with open(path, 'r', encoding='utf-8') as f:
    content = f.read()

fixes_applied = []

# FIX 1: Add en-US language option (the HTML entities version)
old_lang = ('<select id="voiceLangSelect" style="height:36px;padding:0 10px;border-radius:8px;'
            'border:1px solid var(--border-input);background:var(--bg-card);font-size:12.5px;">\n'
            '                  <option value="en-IN">English (India / US)</option>\n'
            '                  <option value="hi-IN">&#x939;&#x93f;&#x928;&#x94d;&#x926;&#x940; (Hindi)</option>')
new_lang = ('<select id="voiceLangSelect" style="height:36px;padding:0 10px;border-radius:8px;'
            'border:1px solid var(--border-input);background:var(--bg-card);font-size:12.5px;">\n'
            '                  <option value="en-US">English (US) &#x2022; Recommended</option>\n'
            '                  <option value="en-IN">English (India)</option>\n'
            '                  <option value="hi-IN">&#x939;&#x93f;&#x928;&#x94d;&#x926;&#x940; (Hindi)</option>')

if old_lang in content:
    content = content.replace(old_lang, new_lang)
    fixes_applied.append('FIX1: en-US language option added')
else:
    # Try looking for it differently
    idx = content.find('voiceLangSelect')
    if idx != -1:
        snippet = content[idx:idx+600]
        print('DEBUG lang select snippet:', repr(snippet))
    fixes_applied.append('FIX1: SKIPPED - not found')

# FIX 2: Change default selectedLanguage from en-IN to en-US
old_sel = "    let selectedLanguage = 'en-IN';"
new_sel = "    let selectedLanguage = 'en-US';"
if old_sel in content:
    content = content.replace(old_sel, new_sel)
    fixes_applied.append('FIX2: default language set to en-US')
else:
    fixes_applied.append('FIX2: SKIPPED')

# FIX 3: Add en-US keywords to DEFAULT_KEYWORDS + add easy single-word triggers
old_kw = """    const DEFAULT_KEYWORDS = {
      'en-IN': [
        'i need help',
        'help me',
        'emergency',
        'i am in danger',
        'call for help',
        'send help',
        'lifesetu help',
        'save me'
      ],"""
new_kw = """    const DEFAULT_KEYWORDS = {
      'en-US': [
        'help',
        'help me',
        'i need help',
        'emergency',
        'danger',
        'i am in danger',
        'call for help',
        'send help',
        'save me',
        'lifesetu help'
      ],
      'en-IN': [
        'help',
        'help me',
        'i need help',
        'emergency',
        'danger',
        'i am in danger',
        'call for help',
        'send help',
        'save me',
        'lifesetu help'
      ],"""
if old_kw in content:
    content = content.replace(old_kw, new_kw)
    fixes_applied.append('FIX3: en-US keywords added + single-word triggers')
else:
    fixes_applied.append('FIX3: SKIPPED')

# FIX 4: Replace entire startVoiceRecognition function with fixed version
old_fn = """    function startVoiceRecognition() {
      if (!SpeechRecognition) {
        grid.toast('STT Not Supported', 'Web Speech API is not supported in this browser. Please use the Red SOS Button.', 'warning');
        liveTranscriptDisplay.innerHTML = '<span style="color:#b91c1c;">Speech Recognition API is unavailable in this browser. Please use the physical SOS button above.</span>';
        return;
      }

      try {
        recognition = new SpeechRecognition();
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.lang = selectedLanguage;

        recognition.onstart = () => {
          updateVoiceUI(true);
          grid.toast('Voice Detection Active', 'Listening for emergency phrases on-device.', 'info');
        };

        recognition.onresult = (event) => {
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
              liveTranscriptDisplay.innerHTML = `<span style="color:#b91c1c;font-weight:700;">&#x1F6A8; MATCHED TRIGGER: "${phrase}" — DISPATCHING SOS!</span>`;
              grid.triggerSos(`Voice Emergency Recognition: "${phrase}"`);
              stopVoiceRecognition();
              break;
            }
          }
        };

        recognition.onerror = (e) => {
          console.warn('Speech recognition error:', e.error);
          if (e.error === 'not-allowed') {
            grid.toast('Mic Access Denied', 'Please permit microphone access in browser settings.', 'danger');
            liveTranscriptDisplay.innerHTML = '<span style="color:#b91c1c;">Microphone permission was denied. Please allow microphone access.</span>';
            stopVoiceRecognition();
          }
        };

        recognition.onend = () => {
          if (isVoiceListening) {
            try { recognition.start(); } catch (_) {}
          } else {
            updateVoiceUI(false);
          }
        };

        recognition.start();
      } catch (err) {
        console.warn('Failed to start speech recognition:', err);
        updateVoiceUI(false);
      }
    }"""

new_fn = """    function startVoiceRecognition() {
      if (!SpeechRecognition) {
        grid.toast('STT Not Supported', 'Web Speech API is not supported in this browser. Please use the Red SOS Button.', 'warning');
        liveTranscriptDisplay.innerHTML = '<span style="color:#b91c1c;">Speech Recognition API is unavailable in this browser. Please use the physical SOS button above.</span>';
        return;
      }
      // Check if page is on localhost/https (required for mic access in Chrome)
      const proto = location.protocol;
      const host = location.hostname;
      if (proto !== 'https:' && host !== 'localhost' && host !== '127.0.0.1') {
        liveTranscriptDisplay.innerHTML = '<span style="color:#b45309;font-weight:600;">&#x26A0;&#xFE0F; Voice recognition requires HTTPS or localhost. Open this page via <code>http://localhost:8000/resident.html</code> or run the FastAPI backend. file:// URLs do not support microphone access in Chrome.</span>';
        grid.toast('URL Required', 'Open via http://localhost:8000/ for voice recognition.', 'warning');
        return;
      }

      try {
        recognition = new SpeechRecognition();
        // FIX: continuous=false avoids silent failures in Chrome; we restart manually in onend
        recognition.continuous = false;
        recognition.interimResults = true;
        recognition.maxAlternatives = 3;
        recognition.lang = selectedLanguage;

        recognition.onstart = () => {
          updateVoiceUI(true);
        };

        recognition.onresult = (event) => {
          let interimTranscript = '';
          let finalTranscript = '';
          for (let i = event.resultIndex; i < event.results.length; ++i) {
            const t = event.results[i];
            if (t.isFinal) {
              // Collect all alternatives for better matching
              for (let a = 0; a < t.length; a++) finalTranscript += ' ' + t[a].transcript;
            } else {
              interimTranscript += t[0].transcript;
            }
          }

          // Show interim in grey, final in dark
          if (interimTranscript) {
            liveTranscriptDisplay.innerHTML = `<span style="color:#9ca3af;">Hearing: "${interimTranscript}"...</span>`;
          }

          // Only trigger SOS on final results to avoid false positives
          if (!finalTranscript.trim()) return;
          const rawHeard = finalTranscript.trim();
          liveTranscriptDisplay.innerHTML = `Heard: <strong style="color:var(--text-primary);">"${rawHeard}"</strong>`;
          console.log('[Voice STT] Final transcript:', rawHeard);

          const lower = rawHeard.toLowerCase();
          const activeList = userKeywords[selectedLanguage] || userKeywords['en-US'] || [];
          for (const phrase of activeList) {
            if (lower.includes(phrase.toLowerCase())) {
              liveTranscriptDisplay.innerHTML = `<span style="color:#b91c1c;font-weight:700;">&#x1F6A8; MATCHED: "${phrase}" — DISPATCHING SOS!</span>`;
              grid.triggerSos('Voice Emergency Recognition: "' + phrase + '"');
              stopVoiceRecognition();
              return;
            }
          }
        };

        recognition.onerror = (e) => {
          console.warn('[Voice STT] Error:', e.error, e.message);
          if (e.error === 'not-allowed') {
            grid.toast('Mic Access Denied', 'Please allow microphone access in your browser settings.', 'danger');
            liveTranscriptDisplay.innerHTML = '<span style="color:#b91c1c;">Microphone permission denied. Please allow mic access and try again.</span>';
            isVoiceListening = false;
            updateVoiceUI(false);
          } else if (e.error === 'no-speech') {
            // normal — will auto-restart via onend
            liveTranscriptDisplay.innerHTML = '<span style="color:#6b7280;">No speech detected. Listening again...</span>';
          } else if (e.error === 'network') {
            liveTranscriptDisplay.innerHTML = '<span style="color:#b45309;">Network error. If using en-US, try switching to English (India) which may work offline.</span>';
          } else {
            liveTranscriptDisplay.innerHTML = '<span style="color:#6b7280;">Recognition paused (' + e.error + '). Restarting...</span>';
          }
        };

        recognition.onend = () => {
          // FIX: Capture reference before it's nulled, then restart if still listening
          if (isVoiceListening) {
            // Small delay prevents rapid-restart issues in some browsers
            setTimeout(() => {
              if (!isVoiceListening) return;
              try {
                recognition = new SpeechRecognition();
                startVoiceRecognitionInstance(recognition);
                recognition.start();
              } catch (err) {
                console.warn('[Voice STT] Restart failed:', err);
                updateVoiceUI(false);
              }
            }, 300);
          } else {
            updateVoiceUI(false);
          }
        };

        recognition.start();
      } catch (err) {
        console.warn('[Voice STT] Failed to start:', err);
        liveTranscriptDisplay.innerHTML = '<span style="color:#b91c1c;">Could not start speech recognition: ' + err.message + '</span>';
        updateVoiceUI(false);
      }
    }

    // Helper: attach all event handlers to a recognition instance (used for restarts)
    function startVoiceRecognitionInstance(rec) {
      rec.continuous = false;
      rec.interimResults = true;
      rec.maxAlternatives = 3;
      rec.lang = selectedLanguage;
      rec.onstart = () => { /* already listening */ };
      rec.onresult = recognition ? recognition.onresult : null;
      rec.onerror = recognition ? recognition.onerror : null;
      rec.onend = recognition ? recognition.onend : null;
    }"""

if old_fn in content:
    content = content.replace(old_fn, new_fn)
    fixes_applied.append('FIX4: startVoiceRecognition fully rewritten')
else:
    fixes_applied.append('FIX4: SKIPPED - not found, checking...')
    # Check if it's partially there
    if 'recognition.continuous = true;' in content:
        fixes_applied.append('  -> continuous=true found, doing targeted fix')
        content = content.replace(
            'recognition.continuous = true;',
            'recognition.continuous = false; // FIX: use onend restart pattern instead'
        )
    if "try { recognition.start(); } catch (_) {}" in content:
        fixes_applied.append('  -> onend restart race condition found, doing targeted fix')
        content = content.replace(
            """        recognition.onend = () => {
          if (isVoiceListening) {
            try { recognition.start(); } catch (_) {}
          } else {
            updateVoiceUI(false);
          }
        };""",
            """        recognition.onend = () => {
          if (isVoiceListening) {
            setTimeout(() => {
              if (!isVoiceListening) return;
              try {
                const newRec = new SpeechRecognition();
                newRec.continuous = false;
                newRec.interimResults = true;
                newRec.lang = selectedLanguage;
                newRec.onstart = recognition.onstart;
                newRec.onresult = recognition.onresult;
                newRec.onerror = recognition.onerror;
                newRec.onend = recognition.onend;
                recognition = newRec;
                recognition.start();
              } catch (err) { updateVoiceUI(false); }
            }, 300);
          } else {
            updateVoiceUI(false);
          }
        };""")

with open(path, 'w', encoding='utf-8') as f:
    f.write(content)

print('Done. Fixes applied:')
for fix in fixes_applied:
    print(' -', fix)
