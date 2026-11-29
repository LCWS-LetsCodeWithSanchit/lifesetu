path = r'C:\Users\Dell\.gemini\antigravity\scratch\LifeSetu\resident.html'
with open(path, 'r', encoding='utf-8') as f:
    lines = f.readlines()

# Find the line after '!SpeechRecognition' check to insert localhost check
insert_after = None
for i, line in enumerate(lines):
    if 'Speech Recognition API is unavailable' in line:
        insert_after = i + 1  # after the return; line (which is next)
        break

# Actually insert after the return; line
# Find the return; after the !SpeechRecognition block
for i in range(insert_after, insert_after + 3):
    if 'return;' in lines[i]:
        insert_after = i + 1
        break

print(f"Will insert localhost check after line {insert_after}")
print(f"Context: {lines[insert_after-1].strip()}")

localhost_check = """
      // FIX: Web Speech API requires HTTPS or localhost - warn if on file://
      const _proto = location.protocol;
      const _host = location.hostname;
      if (_proto !== 'https:' && _host !== 'localhost' && _host !== '127.0.0.1') {
        liveTranscriptDisplay.innerHTML = '<span style="color:#b45309;font-weight:600;">&#x26A0;&#xFE0F; Voice recognition requires HTTPS or localhost. Chrome blocks microphone on file:// URLs.<br>Start the backend: <code>python main.py</code> and open <strong>http://127.0.0.1:8000/resident.html</strong></span>';
        grid.toast('URL Required', 'Open via http://localhost:8000/ — not from file:// — for voice recognition.', 'warning');
        return;
      }

"""

lines.insert(insert_after, localhost_check)

with open(path, 'w', encoding='utf-8') as f:
    f.writelines(lines)

print('Localhost check inserted!')
