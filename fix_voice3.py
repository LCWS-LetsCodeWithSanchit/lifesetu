path = r'C:\Users\Dell\.gemini\antigravity\scratch\LifeSetu\resident.html'
with open(path, 'r', encoding='utf-8') as f:
    lines = f.readlines()

# Find the onresult block to replace (lines 865-887 roughly)
# Look for the block markers
start_marker = "recognition.onresult = (event) => {"
end_marker = "        };"  # the closing of onresult

# Find lines
start_idx = None
end_idx = None
for i, line in enumerate(lines):
    if start_marker in line:
        start_idx = i
    if start_idx and i > start_idx and line.strip() == '};' and i < start_idx + 30:
        end_idx = i
        break

print(f"onresult block: lines {start_idx+1} to {end_idx+1}")
print("Current block:")
for i in range(start_idx, end_idx+1):
    print(f"  {i+1}: {lines[i]}", end='')

# Replace with improved onresult
new_onresult = """        recognition.onresult = (event) => {
          let interimTranscript = '';
          let finalTranscript = '';
          for (let i = event.resultIndex; i < event.results.length; ++i) {
            const res = event.results[i];
            if (res.isFinal) {
              // Collect ALL recognition alternatives for best chance of keyword matching
              for (let a = 0; a < res.length; a++) {
                finalTranscript += ' ' + res[a].transcript;
              }
            } else {
              interimTranscript += res[0].transcript;
            }
          }

          // Show interim in real-time
          if (interimTranscript) {
            liveTranscriptDisplay.innerHTML = `<span style="color:#9ca3af;">Hearing: "${interimTranscript}"...</span>`;
          }

          // Only trigger SOS on FINAL results to avoid false positives
          if (!finalTranscript.trim()) return;
          const rawHeard = finalTranscript.trim();
          liveTranscriptDisplay.innerHTML = `Heard: <strong style="color:var(--text-primary);">"${rawHeard}"</strong>`;
          console.log('[Voice STT] Final transcript:', rawHeard);

          const lower = rawHeard.toLowerCase();
          // Try current language keywords, fall back to en-US
          const activeList = userKeywords[selectedLanguage] || userKeywords['en-US'] || [];
          for (const phrase of activeList) {
            if (lower.includes(phrase.toLowerCase())) {
              liveTranscriptDisplay.innerHTML = `<span style="color:#b91c1c;font-weight:700;">&#x1F6A8; MATCHED: "${phrase}" \u2014 DISPATCHING SOS!</span>`;
              grid.triggerSos('Voice Emergency: "' + phrase + '"');
              stopVoiceRecognition();
              return;
            }
          }
        };
"""

lines[start_idx:end_idx+1] = [new_onresult]

with open(path, 'w', encoding='utf-8') as f:
    f.writelines(lines)

print('onresult block replaced successfully!')
