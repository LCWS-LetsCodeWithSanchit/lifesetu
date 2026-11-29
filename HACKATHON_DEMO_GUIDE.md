# 🏆 LifeSetu: 13th Protocol AI Hackathon 2026 Presentation Guide
### Team LifeLine • KCC Institute of Technology and Management, Greater Noida

> **Visual & Design Direction:** Clean, modern, trustworthy healthcare emergency interface. Built with white and light-grey backgrounds, deep navy blue navigation, emergency red SOS triggers, subtle green verification badges, and Inter typography. Zero fake charts or AI-template styling.

---

## 🚀 How to Run the Prototype on your Laptop Right Now

### 1. Launch the Server & Prototype
In your VS Code terminal (or PowerShell):
```powershell
cd C:\Users\Dell\.gemini\antigravity\scratch\LifeSetu\backend
python -m uvicorn main:app --reload
```
Open your browser at:
👉 **[http://127.0.0.1:8000/](http://127.0.0.1:8000/)** *(or http://127.0.0.1:8000/app)*

### 2. Run the Automated 10-Step Verification Suite
In a second terminal tab:
```powershell
cd C:\Users\Dell\.gemini\antigravity\scratch\LifeSetu\backend
python test_api.py
```
*(Demonstrates 100% green verification passes for Auth, Doctor Verification, GPS Geolocation, SOS Broadcast, Guard Checklist, and Handover)*

---

## 📱 The 16 Required Application Pages Breakdown

| # | Page | Key Functionality |
| :--- | :--- | :--- |
| **1** | **Landing Page** | The 200m reality hook, problem statement, team info, quick access to login and registration. |
| **2** | **Login Page** | Email/phone & password login, with 1-click Quick Demo logins for judges. |
| **3** | **Role Selection Page** | 4 clean cards to select Resident, Doctor, Security Guard, or Society Admin. |
| **4** | **Resident Registration** | Full name, flat, emergency contact, optional medical info with consent toggle. |
| **5** | **Doctor Registration** | Qualification, registration number, hospital, document upload simulation -> sets `PENDING VERIFICATION`. |
| **6** | **Security Guard Registration** | Full name, phone, Employee ID, gate/tower assignment. |
| **7** | **Society Admin Registration** | Society name, address, invite code (`KCC2026`). |
| **8** | **Resident Dashboard** | Prominent Red SOS button, location badge, nearby verified doctors list, emergency contacts. |
| **9** | **Doctor Dashboard** | Verification status badge (`VERIFIED` vs `PENDING`), on-duty toggle, incoming SOS alert, Accept & Arrive buttons. |
| **10** | **Security Guard Dashboard** | Live society alerts, Gate 1 boom barrier toggle, lift coordination, AED runner dispatch. |
| **11** | **Admin Dashboard** | Active emergencies monitoring, Doctor verification queue (Approve / Reject buttons). |
| **12** | **Emergency Alert Details** | Detailed incident breakdown, resident phone, GPS coordinates, Google Maps link, medical allergies. |
| **13** | **Emergency Tracking Timeline** | 8-step chronological progress line from `SOS Initiated` to `Closed`. |
| **14** | **User Profile** | Personal information, editable emergency contacts, and medical vault consent. |
| **15** | **Settings** | Push notifications, SMS fallback, Whisper experimental voice SOS, Good Samaritan legal notice. |
| **16** | **Emergency History** | Historical society log with incident IDs, response times (under 2 minutes), and resolution status. |

---

## ⏱️ 3-Minute Live Hackathon Pitch & Demo Walkthrough

### 0:00 – 0:45: The Problem & The 200-Meter Paradox
- *"Judges, in our residential societies, when someone collapses or chokes, an ambulance takes 20 minutes to reach. But the human brain only has 4 minutes."*
- *"Yet, within 200 meters of our doorstep, there is almost always a doctor, nurse, or medical student. We built LifeSetu—inspired by our own personal experiences in our societies—to bridge those critical 4 minutes."*

### 0:45 – 1:30: Resident SOS Activation & GPS Confirmation
- Show the **Resident Dashboard** on screen.
- Click the prominent **Red SOS Button**.
- Point out the **Location Detection Step**:
  - Live GPS coordinates (`28.4744° N, 77.5040° E`) detected and rendered on the **interactive map**.
  - Confirms Tower B, Flat 402.
  - Highlights the **5-second cancel countdown** to prevent accidental false alarms!

### 1:30 – 2:15: Doctor Response & Credential Verification
- Use the top navigation role switcher to jump to **Doctor Dashboard (Dr. Rahul Mehta)**.
- Highlight the **[✓ VERIFIED PRACTITIONER]** badge.
- Show the incoming emergency alert: *"Notice how the doctor sees the exact flat, distance (60m away), and patient allergies (Penicillin warning)."*
- Click **"Accept Emergency"** and then **"✓ I Have Arrived at Flat 402"**.
- Switch to **Admin Dashboard**: show the **Doctor Verification Queue** where the admin reviews qualification documents and approves pending doctors like Dr. Ananya Sen!

### 2:15 – 3:00: Guard Access & Handover Timeline
- Switch to **Security Guard Dashboard**: check off Gate 1 Boom Barrier and Elevator Hold.
- Open **Emergency Tracking Timeline**: show all 8 stages completing with exact timestamps.
- Conclude:
  > *"LifeSetu isn't replacing the 108 ambulance. We are the Setu—the bridge that buys the minutes to save a life before the ambulance arrives."*
