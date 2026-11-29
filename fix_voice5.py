path = r'C:\Users\Dell\.gemini\antigravity\scratch\LifeSetu\resident.html'
with open(path, 'r', encoding='utf-8') as f:
    lines = f.readlines()

# Lines 847-862 currently:
# 847: function startVoiceRecognition() {
# 848:   if (!SpeechRecognition) {
# 849:     grid.toast(...)
# 850:     liveTranscriptDisplay...
# 851:     return;
# 852:   <-- blank, then localhost check was inserted AFTER the return but INSIDE the if block still
# 853:   // FIX: Web Speech API...
# ...
# 860:     return;
# 861:   }
# 862:   }   <-- EXTRA stray closing brace of the if(!SpeechRecognition) block!
# 863:
# 864:   try {

# Fix: remove line 862 (index 861 in 0-based) which is the stray '      }\n'
# Also, the localhost check needs to be AFTER the closing brace of if(!SpeechRecognition)

print("Lines 847-867:")
for i in range(846, 867):
    print(f"{i+1}: {lines[i]}", end='')

# The structure should be:
# function startVoiceRecognition() {
#   if (!SpeechRecognition) { ... return; }
#   // localhost check
#   if (not localhost) { ... return; }
#   try { ... }
# }

# Current broken structure has 'return;' on line 851 (idx 850)
# Then blank line 852 (idx 851)
# Then localhost check block 853-860 (idx 852-859)
# Then closing } 861 (idx 860) -- this is the localhost check's }
# Then stray } 862 (idx 861) -- this is the extra stray one (was original if's })
# Then blank 863 (idx 862)
# Then try { 864 (idx 863)

# The if(!SpeechRecognition) block was originally:
# if (!SpeechRecognition) {
#   ...
#   return;
# }   <-- this was line 852 originally, now moved to 862 after insertion

# So lines now: 847 function, 848 if(!SR){, 849-851 body+return, 
# Then: localhost block got inserted, then original closing } of if(!SR) is line 862

# FIX: We need to restructure so the localhost check is AFTER the if(!SR) block
# Easiest: just add missing closing brace for the if(!SR) right after the return; on line 851
# and remove the stray } on line 862

# Line indices (0-based):
# 851 = "        return;\n" (line 852)  - end of if(!SR) content
# 852 = "\n" (blank line)
# 853 = "      // FIX: Web Speech...\n"
# ...
# 860 = "      }\n"  - end of localhost if
# 861 = "\n" 
# 862 = "      }\n"  - stray extra }
# 863 = "\n"
# 864 = "      try {\n"

# Check what's actually there
for i in range(846, 870):
    print(f"IDX{i}|L{i+1}: {repr(lines[i])}")
