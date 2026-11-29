# LifeSetu (लाइफ़ सेतु)
### A Hyperlocal First-Response Emergency Grid for Gated Residential Societies

> **Hackathon Prototype Developed by Team LifeLine**  
> **13th Protocol: An AI Hackathon 2026** • KCC Institute of Technology and Management, Greater Noida  
> **Team Members:** Sanchit Saini, Pia Punjani, Parth Mittal, Khushi Bansal  

---

## 🏥 Design Philosophy & Visual Identity
LifeSetu is designed inspired by real personal experiences of medical emergencies in residential societies. It avoids AI-generated, template-based, or decorative dashboard tropes in favor of an authentic, trustworthy healthcare aesthetic:
- **Clean Backgrounds:** Crisp white (`#FFFFFF`) and light grey (`#F8F9FA`).
- **Primary Typography & Navigation:** Deep navy blue (`#0A2540`, `#1A365D`) using the `Inter` typeface.
- **Emergency Action:** Bold emergency red (`#D32F2F`) for the primary SOS trigger.
- **Verification Status:** Subtle green (`#2E7D32`) for verified medical practitioners.
- **Zero Fake Charts:** Authentic operational tools, actual GPS geolocation services, interactive OpenStreetMap Leaflet integration, and live lifecycle event tracking.

---

## 👥 The 4 Role-Based Modules

1. **Resident / Patient:**
   - 1-Tap SOS with GPS location detection and 5-second false-alarm cancellation countdown.
   - Patient Medical Vault with consent enforcement (Allergies, Meds, Stent history).
   - Real-time directory of verified doctors living within 200 meters.

2. **Doctor / Medical Responder:**
   - Strict credential verification pipeline (Initial `PENDING VERIFICATION` status until verified by administration).
   - On-duty availability toggle.
   - Real-time emergency alert with distance, location, and break-glass clinical summary.
   - Operational actions: Accept Emergency, Mark Arrived, Complete Handover.

3. **Security Guard (Gatehouse):**
   - Physical bottleneck clearance: Gate 1 boom barrier release for incoming ambulances.
   - Elevator key-switch override to hold lifts at ground level.
   - Red Crash Box / AED runner dispatch.

4. **Society Administrator:**
   - Doctor verification queue (review credentials, approve or reject).
   - Live society emergency status overview to eliminate delays.
   - Society invite code management (`KCC2026`).

---

## 📂 The 16 Complete Application Pages
1. `Landing Page` (The 200m reality, problem statement, call to action)
2. `Login Page` (Phone/email + password, with 1-click judge demo buttons)
3. `Role Selection Page` (Resident, Doctor, Guard, Admin cards)
4. `Resident Registration` (Flat, emergency contacts, medical consent)
5. `Doctor Registration` (NMC reg number, qualification, hospital, document upload)
6. `Security Guard Registration` (Employee ID, assigned gate, society)
7. `Society Administrator Registration` (Society name, address, invite code)
8. `Resident Dashboard` (Prominent Red SOS button, location badge, nearby doctors)
9. `Doctor Dashboard` (Verified badge, availability toggle, incoming alerts)
10. `Security Guard Dashboard` (Gate boom barrier, lift hold, arrival confirmation)
11. `Society Admin Dashboard` (Active emergencies monitor, Doctor verification queue)
12. `Emergency Alert Details` (Full clinical breakdown, GPS coords, Google Maps link)
13. `Emergency Tracking Timeline` (8-step live lifecycle progression)
14. `User Profile` (Personal details, medical vault, consent settings)
15. `Settings` (FCM push notifications, SMS fallback, Whisper voice trigger)
16. `Emergency History` (Society incident logs, resolution times under 2 minutes)

---

## ⚡ How to Run
```powershell
# 1. Start backend & web interface
cd C:\Users\Dell\.gemini\antigravity\scratch\LifeSetu\backend
python -m uvicorn main:app --reload

# 2. Open in browser:
# http://127.0.0.1:8000/

# 3. Run automated verification suite
python test_api.py
```
