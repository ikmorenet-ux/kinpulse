# 🎁 KinPulse — Sibling Birthday Radar & Secret Circle

> **"Never forget a sibling's birthday again — automated 2-day stealth alerts sent to every brother and sister except the birthday celebrant."**

---

## 🌟 The Core Problem Solved
You and your siblings love each other, but life gets fast and busy. Often, everyone forgets until the day has passed, or one person remembers at work but forgets to post on the family WhatsApp group.

**KinPulse** solves this with a dedicated family birthday engine built on **The Golden Rule**:
1. **2 Days Lead Time**: The reminder triggers automatically **2 days before** the actual birthday (giving everyone time to chip in for gifts, order cake, or prepare heartfelt wishes).
2. **Strict Celebrant Exclusion**: The brother or sister celebrating their birthday is **strictly excluded** from receiving the reminder. They never get spoiled, while every other sibling receives the secret email, SMS, and WhatsApp alerts to coordinate the surprise.

---

## 🚀 Quick Start (One-Click)

### Option 1: Double-Click Launcher
Simply double-click **`run.bat`** in this folder. It launches the local server and opens the app immediately.

### Option 2: Command Line
```powershell
# Using the built-in node launcher
& "C:\Users\USER\AppData\Roaming\Antigravity\bin\agy-node.cmd" server.js
```
Then visit: **`http://localhost:3456`**

### Option 3: Direct Browser Launch (Zero-Setup)
You can also directly double-click `public/index.html` in your browser! The application features client-side storage fallback so all features, simulation time-machine, and WhatsApp link generation work even without running the server.

---

## 🛡️ The Golden Rule: Celebrant Exclusion Engine
In `server.js` and `app.js`, the core notification dispatch algorithm enforces:
```javascript
// The Golden Rule Filter:
const celebrantId = targetSibling.id;
const secretCircleRecipients = allActiveSiblings.filter(sibling => sibling.id !== celebrantId);

// Safety Guarantee:
if (secretCircleRecipients.some(recipient => recipient.id === celebrantId)) {
  throw new Error("CRITICAL SAFETY BREACH: Birthday star cannot be in recipients!");
}
```
The UI visibly features the **Exclusion Shield**, proving that the celebrant is 100% unspoiled with zero advance notifications, while the secret circle is fully alerted.

---

## 💎 Features & Art Direction

### 1. 📡 Sibling Birthday Radar (Hero Spotlight)
- Dynamic spotlight on the next upcoming sibling milestone.
- Live countdown badge: **"🚨 2-Day Secret Alert Active!"** or **"In X Days"**.
- Milestone turning ages (`Turning 30! 🎉 Milestone!`).
- Zodiac sign chips, favorite cake flavor, and gift wishlist snippets.
- One-click buttons:
  - **⚡ Test Secret Blast**: Fire an instant test simulation to verify exclusion.
  - **👁️ Preview Alert**: Inspect the rendered HTML email and mobile SMS.
  - **💬 WhatsApp Circle**: 1-click pre-filled WhatsApp alert for your sibling group.

### 2. 👥 Sibling Circle Directory
- Clean card grid and directory of all brothers and sisters.
- Filter by birth month or search by name, nickname, or family role.
- Contact info (Email, Phone, WhatsApp) and secret gift intel notes.
- Quick edit, test blast, and deletion.

### 3. ⏰ Time Machine & Simulation Sandbox
- Test any day of the year to watch how the 2-day reminder and exclusion engine behaves!
- Instant preset buttons:
  - *Jump to Maya's 2-Day Alert (Nov 18)*
  - *Jump to Marcus's 2-Day Alert (Dec 4)*
  - *Jump to Chloe's 2-Day Alert (Dec 31)*
- Displays matching siblings, the excluded birthday star, and notified recipients.

### 4. 📱 Dual Device Message Viewer (Email & SMS Mockup)
- **Rich HTML Email Client**: Formatted like Apple Mail / Gmail with styled celebration cards, gift wishlist, secret conspiracy directive, and action buttons.
- **iPhone SMS Bubble Mockup**: Realistic chat bubble showing the exact text message that goes to phones, plus a direct **"Open in WhatsApp"** button.

### 5. 🕵️‍♂️ Secret Missions & Group Gift Pool
- Collaborative checklist (Order cake, buy headphones, coordinate dinner, do NOT spoil in family group).
- Interactive gift pool target (e.g. $150) tracking who has pledged and paid ($50 Marcus, $40 Chloe, $35 Jordan, $25 You).

### 6. 📡 Live Dispatch Center & Audit Logs
- Full audit log of all automated or manual dispatches.
- Displays delivery timestamps, channels (Email, SMS, WhatsApp), notified siblings, and prominent **EXCLUSION PROOF BADGE** for the celebrant.

### 7. ⚙️ Alert Rules & Gateway Settings
- Customizable lead days: **2 Days Before (Default)**, 1 Day, 3 Days, or 1 Week.
- Daily check hour (09:00 AM default) for the background scheduler.
- Optional real gateway credentials:
  - **Email**: Resend API key or custom SMTP (Gmail, Outlook).
  - **SMS**: Twilio Account SID & Auth Token.
  - **WhatsApp**: Built-in deep link generator (`https://wa.me/?text=...`).

---

## 🎨 Visual Design Pass & Polish
Built with modern art direction:
- **Palette**: Deep midnight blue (`#070B14`), frosted glass cards (`#0D1424`), warm golden amber (`#F59E0B`), electric indigo (`#6366F1`), celebration rose (`#EC4899`), and emerald green (`#10B981`).
- **Micro-interactions**: Confetti bursts upon blast triggers, glowing border pulse on active 2-day alerts, smooth spring modals, and tactile toast notifications.
- **Responsive**: Fully optimized for desktop, tablet, and mobile screens.

---

## 📂 Project Structure
```
c:\Users\USER\OneDrive\Documents\Antigravity\
├── package.json          # Project manifest
├── server.js             # Node.js backend: SQLite, REST API, cron scheduler, email/SMS engine
├── kinpulse.db           # SQLite database storing siblings, settings, missions, logs
├── verify_engine.mjs     # Automated test suite verifying the 2-day rule & celebrant exclusion
├── run.bat               # Windows double-click launcher
├── start.bat             # Secondary batch launcher
├── open_app.ps1          # PowerShell launcher
├── README.md             # Complete documentation
└── public/
    ├── index.html        # Modern frontend application layout & modal structures
    ├── styles.css        # Art direction styles, glassmorphism, glowing animations
    └── app.js            # Frontend state, API integration, interactive views & mockups
```

---

*Made with love for siblings who care.*
