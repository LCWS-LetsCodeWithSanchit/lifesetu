path = r'C:\Users\Dell\.gemini\antigravity\scratch\LifeSetu\resident.html'
with open(path, 'r', encoding='utf-8') as f:
    lines = f.readlines()

# Replace lines 847-863 (idx 846-862) with the correct structure
# Current: if(!SR){ ... return; [blank] [localhost block w/o closing the SR if first] } } 
# Target:  if(!SR){ ... return; } [localhost block] try { ...

new_start_block = [
    '    function startVoiceRecognition() {\n',
    '      if (!SpeechRecognition) {\n',
    '        grid.toast(\'STT Not Supported\', \'Web Speech API is not supported in this browser. Please use the Red SOS Button.\', \'warning\');\n',
    '        liveTranscriptDisplay.innerHTML = \'<span style="color:#b91c1c;">Speech Recognition API is unavailable in this browser. Please use the physical SOS button above.</span>\';\n',
    '        return;\n',
    '      }\n',
    '\n',
    '      // FIX: Web Speech API requires HTTPS or localhost - warn if on file://\n',
    '      const _proto = location.protocol;\n',
    '      const _host = location.hostname;\n',
    '      if (_proto !== \'https:\' && _host !== \'localhost\' && _host !== \'127.0.0.1\') {\n',
    '        liveTranscriptDisplay.innerHTML = \'<span style="color:#b45309;font-weight:600;">&#x26A0;&#xFE0F; Voice recognition requires HTTPS or localhost. Chrome blocks microphone on file:// URLs.<br>Start the backend: <code>python main.py</code> and open <strong>http://127.0.0.1:8000/resident.html</strong></span>\';\n',
    '        grid.toast(\'URL Required\', \'Open via http://localhost:8000/ not file:// for voice recognition.\', \'warning\');\n',
    '        return;\n',
    '      }\n',
    '\n',
]

# Replace idx 846 to 862 (inclusive) = lines 847-863
lines[846:863] = new_start_block

with open(path, 'w', encoding='utf-8') as f:
    f.writelines(lines)

# Verify
with open(path, 'r', encoding='utf-8') as f:
    lines2 = f.readlines()

print("Verification - lines 847 to 870:")
for i in range(846, 870):
    print(f"{i+1}: {lines2[i]}", end='')
