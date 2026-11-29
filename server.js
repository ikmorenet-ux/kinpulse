import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = process.env.PORT || 3456;
const HOST = process.env.HOST || '0.0.0.0';
const DB_PATH = process.env.DB_PATH || path.join(__dirname, 'kinpulse.db');

// Ensure directory for database exists if DB_PATH is in a mounted volume
const dbDir = path.dirname(DB_PATH);
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

// Initialize SQLite Database
const db = new DatabaseSync(DB_PATH);

// Create Tables
db.exec(`
  CREATE TABLE IF NOT EXISTS siblings (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    nickname TEXT,
    birth_month INTEGER NOT NULL,
    birth_day INTEGER NOT NULL,
    birth_year INTEGER,
    email TEXT,
    phone TEXT,
    role TEXT DEFAULT 'Sibling',
    avatar TEXT,
    avatar_color TEXT DEFAULT '#6366f1',
    favorite_cake TEXT,
    gift_ideas TEXT,
    notes TEXT,
    is_active INTEGER DEFAULT 1,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS notification_logs (
    id TEXT PRIMARY KEY,
    celebrant_id TEXT NOT NULL,
    celebrant_name TEXT NOT NULL,
    event_type TEXT NOT NULL, -- '2_days_before', '1_day_before', 'day_of', 'manual_test'
    lead_days INTEGER NOT NULL,
    birthday_date TEXT NOT NULL,
    timestamp TEXT NOT NULL,
    excluded_id TEXT NOT NULL,
    excluded_name TEXT NOT NULL,
    recipients_count INTEGER NOT NULL,
    recipients_data TEXT NOT NULL, -- JSON array of notified siblings
    channels TEXT NOT NULL, -- e.g. "email,sms"
    status TEXT NOT NULL, -- 'sent', 'simulated', 'error'
    message_email_html TEXT,
    message_sms_text TEXT,
    notes TEXT
  );

  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS secret_missions (
    id TEXT PRIMARY KEY,
    celebrant_id TEXT NOT NULL,
    target_year INTEGER NOT NULL,
    gift_target_amount REAL DEFAULT 100,
    gift_title TEXT DEFAULT 'Group Surprise Gift',
    checklist_data TEXT DEFAULT '[]', -- JSON array of tasks
    contributions_data TEXT DEFAULT '[]', -- JSON array of who pledged what
    status TEXT DEFAULT 'planning', -- 'planning', 'ready', 'completed'
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
`);

// Helper to set/get setting
function getSetting(key, defaultValue = '') {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key);
  return row ? row.value : defaultValue;
}

function setSetting(key, value) {
  db.prepare(`
    INSERT INTO settings (key, value) VALUES (?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value
  `).run(key, value);
}

// Seed default settings if not existing
const defaultSettings = {
  appName: 'KinPulse',
  creatorPin: process.env.CREATOR_PIN || '7777', // Creator Passcode (only creator can modify)
  leadDays: '2', // Default: 2 days before birthday
  alsoAlertOnDay: '1', // 1 or 0
  alsoAlertOneDayBefore: '0', // 1 or 0
  checkHour: '9', // 09:00 AM daily
  simulatedDelivery: '1', // 1 = simulate, 0 = real
  emailProvider: 'simulated', // 'simulated', 'resend', 'smtp'
  resendApiKey: '',
  smtpHost: '',
  smtpPort: '587',
  smtpUser: '',
  smtpPass: '',
  smtpFrom: 'KinPulse Sibling Alert <alerts@kinpulse.family>',
  smsProvider: 'simulated', // 'simulated', 'twilio', 'webhook'
  twilioAccountSid: '',
  twilioAuthToken: '',
  twilioFromNumber: '',
  webhookUrl: '',
  smsTemplate: `🚨 SIBLING SECRET ALERT! {name}'s birthday is in {days} days on {date}! 🤫 Remember: {name} is EXCLUDED from this message! Let's get the gift and coordinate: {link}`,
  emailSubjectTemplate: `🤫 Secret Sibling Alert: {name}'s birthday is in {days} days!`
};

for (const [k, v] of Object.entries(defaultSettings)) {
  if (getSetting(k, null) === null) {
    setSetting(k, v);
  }
}

// Creator Authorization Helper
function isAuthorizedCreator(req) {
  const pin = req.headers['x-creator-pin'] || req.headers['authorization']?.replace(/^Bearer\s+/i, '');
  const storedPin = getSetting('creatorPin', '7777');
  return !!pin && String(pin).trim() === String(storedPin).trim();
}

// Seed Initial Siblings if database is empty
const siblingCount = db.prepare('SELECT COUNT(*) as count FROM siblings').get().count;
if (siblingCount === 0) {
  // Let's seed dynamic birthdays so one sibling is always exactly 2 days away from current date!
  const today = new Date();
  
  // Sibling 1: Birthday in exactly 2 days! (Perfect for testing the core requirement immediately)
  const dateTwoDaysLater = new Date(today);
  dateTwoDaysLater.setDate(today.getDate() + 2);
  
  // Sibling 2: Birthday in 18 days
  const date18DaysLater = new Date(today);
  date18DaysLater.setDate(today.getDate() + 18);
  
  // Sibling 3: Birthday in 45 days
  const date45DaysLater = new Date(today);
  date45DaysLater.setDate(today.getDate() + 45);

  // Sibling 4: Birthday in 90 days
  const date90DaysLater = new Date(today);
  date90DaysLater.setDate(today.getDate() + 90);

  const initialSiblings = [
    {
      id: crypto.randomUUID(),
      name: 'Maya Davis',
      nickname: 'May-May',
      birth_month: dateTwoDaysLater.getMonth() + 1,
      birth_day: dateTwoDaysLater.getDate(),
      birth_year: 1996,
      email: 'maya.davis@example.com',
      phone: '+1 555-019-2834',
      role: 'Middle Sis / Creative Brain',
      avatar: '👩🏻‍🎨',
      avatar_color: '#EC4899',
      favorite_cake: 'Red Velvet with Cream Cheese Frosting',
      gift_ideas: 'Ceramic coffee pour-over set, Noise cancelling headphones, Art supplies',
      notes: 'Loves surprises! Remember she hates coconut.',
      is_active: 1
    },
    {
      id: crypto.randomUUID(),
      name: 'Marcus Davis',
      nickname: 'Big Bro Marc',
      birth_month: date18DaysLater.getMonth() + 1,
      birth_day: date18DaysLater.getDate(),
      birth_year: 1992,
      email: 'marcus.davis@example.com',
      phone: '+1 555-018-9921',
      role: 'Oldest Brother',
      avatar: '👨🏽‍💼',
      avatar_color: '#3B82F6',
      favorite_cake: 'Dark Belgian Chocolate Fudge',
      gift_ideas: 'Leather travel duffel, Barbecue smoker accessories, Running shoes (size 10.5)',
      notes: 'Always organizing family barbecues. Keep it simple and thoughtful.',
      is_active: 1
    },
    {
      id: crypto.randomUUID(),
      name: 'Chloe Davis',
      nickname: 'Chlo / Baby Sis',
      birth_month: date45DaysLater.getMonth() + 1,
      birth_day: date45DaysLater.getDate(),
      birth_year: 2001,
      email: 'chloe.davis@example.com',
      phone: '+1 555-014-5512',
      role: 'Youngest Sibling',
      avatar: '👩🏼‍💻',
      avatar_color: '#8B5CF6',
      favorite_cake: 'Matcha Mille-Crepe Cake',
      gift_ideas: 'Kindle Paperwhite, Cozy wool scarf, Specialty specialty tea sampler',
      notes: 'Currently in grad school. Gift cards or group dinner always appreciated!',
      is_active: 1
    },
    {
      id: crypto.randomUUID(),
      name: 'Jordan Davis',
      nickname: 'Jordy',
      birth_month: date90DaysLater.getMonth() + 1,
      birth_day: date90DaysLater.getDate(),
      birth_year: 1994,
      email: 'jordan.davis@example.com',
      phone: '+1 555-012-7788',
      role: 'The Adventurer',
      avatar: '🧗‍♂️',
      avatar_color: '#10B981',
      favorite_cake: 'Tiramisu or Carrot Cake with Walnuts',
      gift_ideas: 'National Parks Annual Pass, Camping hammock, Merino wool socks',
      notes: 'Usually out hiking on weekends. Call early in the morning!',
      is_active: 1
    }
  ];

  const insertStmt = db.prepare(`
    INSERT INTO siblings (
      id, name, nickname, birth_month, birth_day, birth_year,
      email, phone, role, avatar, avatar_color,
      favorite_cake, gift_ideas, notes, is_active
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const s of initialSiblings) {
    insertStmt.run(
      s.id, s.name, s.nickname, s.birth_month, s.birth_day, s.birth_year,
      s.email, s.phone, s.role, s.avatar, s.avatar_color,
      s.favorite_cake, s.gift_ideas, s.notes, s.is_active
    );
  }

  // Create initial secret mission for Maya (the one 2 days away)
  const maya = initialSiblings[0];
  const currentYear = new Date().getFullYear();
  db.prepare(`
    INSERT INTO secret_missions (
      id, celebrant_id, target_year, gift_target_amount, gift_title,
      checklist_data, contributions_data, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    crypto.randomUUID(),
    maya.id,
    currentYear,
    150,
    'Noise-Cancelling Headphones + Cake Surprise',
    JSON.stringify([
      { id: '1', task: 'Order Red Velvet Cake from Bakery', assignedTo: 'Marcus', done: true },
      { id: '2', task: 'Purchase Group Headphones Gift', assignedTo: 'You', done: false },
      { id: '3', task: 'Coordinate Secret Birthday Zoom / Dinner', assignedTo: 'Chloe', done: false },
      { id: '4', task: 'DO NOT mention in the main WhatsApp group!', assignedTo: 'All Siblings', done: true }
    ]),
    JSON.stringify([
      { name: 'Marcus', amount: 50, paid: true },
      { name: 'Chloe', amount: 40, paid: true },
      { name: 'Jordan', amount: 35, paid: false },
      { name: 'You', amount: 25, paid: true }
    ]),
    'planning'
  );
}

// Zodiac Calculator Helper
function getZodiacSign(month, day) {
  const zodiac = [
    { sign: 'Capricorn ♑', end: 19 },
    { sign: 'Aquarius ♒', end: 18 },
    { sign: 'Pisces ♓', end: 20 },
    { sign: 'Aries ♈', end: 19 },
    { sign: 'Taurus ♉', end: 20 },
    { sign: 'Gemini ♊', end: 20 },
    { sign: 'Cancer ♋', end: 22 },
    { sign: 'Leo ♌', end: 22 },
    { sign: 'Virgo ♍', end: 22 },
    { sign: 'Libra ♎', end: 22 },
    { sign: 'Scorpio ♏', end: 21 },
    { sign: 'Sagittarius ♐', end: 21 },
    { sign: 'Capricorn ♑', end: 31 }
  ];
  return (day <= zodiac[month - 1].end) ? zodiac[month - 1].sign : zodiac[month % 12].sign;
}

// Calculate days until next birthday relative to reference date
function calculateBirthdayDetails(sibling, referenceDate = new Date()) {
  const ref = new Date(referenceDate);
  ref.setHours(0, 0, 0, 0);

  const currentYear = ref.getFullYear();
  let nextBday = new Date(currentYear, sibling.birth_month - 1, sibling.birth_day);
  nextBday.setHours(0, 0, 0, 0);

  if (nextBday < ref) {
    nextBday = new Date(currentYear + 1, sibling.birth_month - 1, sibling.birth_day);
    nextBday.setHours(0, 0, 0, 0);
  }

  const diffTime = nextBday.getTime() - ref.getTime();
  const daysUntil = Math.round(diffTime / (1000 * 60 * 60 * 24));

  const turningAge = sibling.birth_year ? nextBday.getFullYear() - sibling.birth_year : null;
  const isMilestone = turningAge ? [18, 21, 25, 30, 40, 50, 60, 70, 80].includes(turningAge) : false;

  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const formattedDate = `${monthNames[sibling.birth_month - 1]} ${sibling.birth_day}`;

  return {
    daysUntil,
    nextBirthdayDate: nextBday.toISOString().split('T')[0],
    formattedDate,
    turningAge,
    isMilestone,
    zodiac: getZodiacSign(sibling.birth_month, sibling.birth_day)
  };
}

// Render Rich HTML Email Template
function generateEmailHtml({ celebrant, days, birthdayDate, recipientsList, giftNotes, appUrl = 'http://localhost:3456' }) {
  const isTwoDays = days === 2;
  const headline = days === 0 ? `🎉 Today is ${celebrant.name}'s Birthday!` : `🤫 Shh... ${celebrant.name}'s Birthday is in ${days} Day${days > 1 ? 's' : ''}!`;
  const celebrantAvatar = celebrant.avatar || '🎂';
  const celebrantColor = celebrant.avatar_color || '#6366f1';

  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>${headline}</title>
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #0b0f19; color: #f1f5f9; margin: 0; padding: 24px; }
    .container { max-width: 580px; margin: 0 auto; background: #131b2e; border: 1px solid rgba(255,255,255,0.1); border-radius: 20px; overflow: hidden; box-shadow: 0 20px 40px rgba(0,0,0,0.5); }
    .header { background: linear-gradient(135deg, #1e1b4b 0%, #312e81 50%, #4338ca 100%); padding: 36px 28px; text-align: center; border-bottom: 1px solid rgba(255,255,255,0.1); position: relative; }
    .badge { display: inline-block; background: rgba(245, 158, 11, 0.2); border: 1px solid rgba(245, 158, 11, 0.5); color: #fbbf24; font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 1px; padding: 6px 14px; border-radius: 9999px; margin-bottom: 16px; }
    .avatar { width: 80px; height: 80px; border-radius: 50%; background: ${celebrantColor}; font-size: 40px; line-height: 80px; margin: 0 auto 16px; box-shadow: 0 8px 24px rgba(0,0,0,0.4); border: 3px solid #ffffff; }
    .title { font-size: 26px; font-weight: 800; color: #ffffff; margin: 0 0 8px; letter-spacing: -0.5px; }
    .subtitle { font-size: 15px; color: #cbd5e1; margin: 0; }
    .content { padding: 32px 28px; }
    .secret-box { background: rgba(239, 68, 68, 0.1); border: 1px solid rgba(239, 68, 68, 0.3); border-radius: 12px; padding: 16px; margin-bottom: 24px; text-align: center; }
    .secret-box strong { color: #f87171; font-size: 14px; text-transform: uppercase; letter-spacing: 0.5px; display: block; margin-bottom: 4px; }
    .secret-box p { color: #fca5a5; font-size: 13px; margin: 0; }
    .card { background: #1e293b; border-radius: 14px; padding: 20px; margin-bottom: 20px; border: 1px solid rgba(255,255,255,0.06); }
    .card-title { font-size: 13px; text-transform: uppercase; letter-spacing: 1px; color: #94a3b8; margin: 0 0 12px; font-weight: 700; }
    .stat-row { display: flex; justify-content: space-between; margin-bottom: 8px; font-size: 14px; }
    .stat-label { color: #94a3b8; }
    .stat-val { color: #f8fafc; font-weight: 600; }
    .btn { display: block; width: 100%; text-align: center; background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%); color: #000000; font-weight: 700; text-decoration: none; padding: 14px 20px; border-radius: 12px; font-size: 15px; margin-top: 24px; box-sizing: border-box; }
    .footer { padding: 20px; text-align: center; font-size: 12px; color: #64748b; background: #0c1222; border-top: 1px solid rgba(255,255,255,0.05); }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <div class="badge">🚨 Sibling Secret Circle • Alert</div>
      <div class="avatar">${celebrantAvatar}</div>
      <h1 class="title">${headline}</h1>
      <p class="subtitle">Official Sibling Birthday Reminder: <strong>${birthdayDate}</strong></p>
    </div>
    
    <div class="content">
      <div class="secret-box">
        <strong>🔒 STRICT CONSPIRACY DIRECTIVE</strong>
        <p><strong>${celebrant.name}</strong> was <em>automatically excluded</em> from this notification. Do NOT post this in the main family WhatsApp chat!</p>
      </div>

      <div class="card">
        <div class="card-title">Celebrant Profile & Intel</div>
        <div class="stat-row">
          <span class="stat-label">Milestone:</span>
          <span class="stat-val">${celebrant.birth_year ? `Turning ${new Date(birthdayDate).getFullYear() - celebrant.birth_year} years old` : 'Birthday Celebration'}</span>
        </div>
        <div class="stat-row">
          <span class="stat-label">Favorite Cake:</span>
          <span class="stat-val">${celebrant.favorite_cake || 'Chocolate or surprise flavor'}</span>
        </div>
        <div class="stat-row">
          <span class="stat-label">Role in Family:</span>
          <span class="stat-val">${celebrant.role || 'Beloved Sibling'}</span>
        </div>
      </div>

      <div class="card">
        <div class="card-title">🎁 Gift Wishlist & Intel</div>
        <p style="color: #e2e8f0; font-size: 14px; margin: 0; line-height: 1.5;">${celebrant.gift_ideas || 'Check with siblings for group gift ideas!'}</p>
        ${celebrant.notes ? `<p style="color: #94a3b8; font-size: 13px; margin: 10px 0 0; font-style: italic;">Note: "${celebrant.notes}"</p>` : ''}
      </div>

      <a href="${appUrl}" class="btn">🚀 Open KinPulse Secret Mission Dashboard</a>
    </div>

    <div class="footer">
      Sent to active siblings: ${recipientsList.map(r => r.name).join(', ')}<br>
      Automated by KinPulse Sibling Radar • Never miss a brother or sister's birthday again.
    </div>
  </div>
</body>
</html>
  `;
}

// Generate SMS / WhatsApp preformatted message
function generateSmsText({ celebrant, days, birthdayDate, appUrl = 'http://localhost:3456' }) {
  if (days === 0) {
    return `🎉 TODAY IS ${celebrant.name.toUpperCase()}'S BIRTHDAY! 🎂 Call them, send your wishes, and make their day special! (From KinPulse)`;
  }
  return `🚨 SIBLING SECRET ALERT: ${celebrant.name}'s birthday is in ${days} days (${birthdayDate})! 🤫 Shh... ${celebrant.name} is EXCLUDED from this alert. Remember to coordinate gifts/wishes! Secret notes: ${celebrant.favorite_cake ? 'Cake: ' + celebrant.favorite_cake + ' | ' : ''}Gifts: ${celebrant.gift_ideas || 'Check dashboard'}. Open plan: ${appUrl}`;
}

// Core Evaluation & Dispatch Engine
function executeBirthdayEvaluation({ simulatedDate = null, forceLeadDays = null } = {}) {
  const refDate = simulatedDate ? new Date(simulatedDate) : new Date();
  const configuredLeadDays = forceLeadDays !== null ? parseInt(forceLeadDays, 10) : parseInt(getSetting('leadDays', '2'), 10);
  const alsoAlertOnDay = getSetting('alsoAlertOnDay', '1') === '1';
  const alsoAlertOneDayBefore = getSetting('alsoAlertOneDayBefore', '0') === '1';

  const allSiblings = db.prepare('SELECT * FROM siblings WHERE is_active = 1').all();
  const results = [];

  for (const celebrant of allSiblings) {
    const details = calculateBirthdayDetails(celebrant, refDate);
    const daysUntil = details.daysUntil;

    // Check if this matches configured alert conditions
    let shouldAlert = false;
    let eventType = '';

    if (daysUntil === configuredLeadDays) {
      shouldAlert = true;
      eventType = `${configuredLeadDays}_days_before`;
    } else if (alsoAlertOneDayBefore && daysUntil === 1) {
      shouldAlert = true;
      eventType = '1_day_before';
    } else if (alsoAlertOnDay && daysUntil === 0) {
      shouldAlert = true;
      eventType = 'day_of';
    }

    if (shouldAlert) {
      // Golden Rule: Filter out the celebrant!
      const recipients = allSiblings.filter(s => s.id !== celebrant.id);
      
      // Safety guarantee check
      if (recipients.some(r => r.id === celebrant.id)) {
        throw new Error(`CRITICAL EXCLUSION BREACH: Celebrant ${celebrant.name} was found in recipients!`);
      }

      const emailHtml = generateEmailHtml({
        celebrant,
        days: daysUntil,
        birthdayDate: details.formattedDate,
        recipientsList: recipients
      });

      const smsText = generateSmsText({
        celebrant,
        days: daysUntil,
        birthdayDate: details.formattedDate
      });

      const logId = crypto.randomUUID();
      const timestamp = new Date().toISOString();

      // Record in notification logs
      db.prepare(`
        INSERT INTO notification_logs (
          id, celebrant_id, celebrant_name, event_type, lead_days, birthday_date,
          timestamp, excluded_id, excluded_name, recipients_count, recipients_data,
          channels, status, message_email_html, message_sms_text, notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        logId,
        celebrant.id,
        celebrant.name,
        eventType,
        daysUntil,
        details.nextBirthdayDate,
        timestamp,
        celebrant.id,
        celebrant.name,
        recipients.length,
        JSON.stringify(recipients.map(r => ({ id: r.id, name: r.name, email: r.email, phone: r.phone }))),
        'email,sms,whatsapp',
        'simulated',
        emailHtml,
        smsText,
        `Auto-evaluated for ${celebrant.name} (${daysUntil} days away). Celebrant successfully excluded from ${recipients.length} siblings.`
      );

      results.push({
        celebrant,
        details,
        daysUntil,
        eventType,
        excluded: { id: celebrant.id, name: celebrant.name },
        recipientsCount: recipients.length,
        recipients: recipients.map(r => ({ id: r.id, name: r.name, email: r.email, phone: r.phone })),
        smsText,
        emailHtml,
        logId
      });
    }
  }

  return {
    evaluatedAt: refDate.toISOString(),
    matchesCount: results.length,
    results
  };
}

// Background Cron-like Scheduler (checks every 60 seconds)
let lastCheckedDay = null;
setInterval(() => {
  try {
    const now = new Date();
    const currentDayStr = now.toISOString().split('T')[0];
    const targetHour = parseInt(getSetting('checkHour', '9'), 10);

    // If day changed and current hour >= targetHour, run daily check
    if (lastCheckedDay !== currentDayStr && now.getHours() >= targetHour) {
      console.log(`[Scheduler] Running daily automatic birthday evaluation for ${currentDayStr}...`);
      const evalRes = executeBirthdayEvaluation();
      lastCheckedDay = currentDayStr;
      console.log(`[Scheduler] Check complete. ${evalRes.matchesCount} alerts dispatched.`);
    }
  } catch (err) {
    console.error('[Scheduler Error]', err);
  }
}, 60000);

// Request Body Parser Helper
function parseBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => {
      body += chunk.toString();
      if (body.length > 5 * 1024 * 1024) {
        reject(new Error('Payload too large'));
      }
    });
    req.on('end', () => {
      if (!body) return resolve({});
      try {
        resolve(JSON.parse(body));
      } catch (e) {
        resolve(body);
      }
    });
    req.on('error', reject);
  });
}

// Static File Mime Types
const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

// HTTP Server
const server = http.createServer(async (req, res) => {
  const urlObj = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = urlObj.pathname;
  const method = req.method;

  // CORS headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, x-creator-pin');

  if (method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  const jsonResponse = (data, statusCode = 200) => {
    res.writeHead(statusCode, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(data));
  };

  try {
    // ----------------------------------------------------
    // API ROUTES
    // ----------------------------------------------------

    // Auth verification: Verify Creator PIN
    if (pathname === '/api/auth/verify-pin' && method === 'POST') {
      const body = await parseBody(req);
      const storedPin = getSetting('creatorPin', '7777');
      const valid = body.pin && String(body.pin).trim() === String(storedPin).trim();
      return jsonResponse({ success: true, valid });
    }

    // Auth: Change Creator PIN
    if (pathname === '/api/auth/change-pin' && method === 'PUT') {
      if (!isAuthorizedCreator(req)) {
        return jsonResponse({ success: false, error: 'Current Creator Passcode required to set a new passcode.' }, 401);
      }
      const body = await parseBody(req);
      if (!body.newPin || String(body.newPin).trim().length < 4) {
        return jsonResponse({ success: false, error: 'New passcode must be at least 4 characters.' }, 400);
      }
      setSetting('creatorPin', String(body.newPin).trim());
      return jsonResponse({ success: true, message: 'Creator Passcode updated successfully!' });
    }

    // 1. Overview / Dashboard Status
    if (pathname === '/api/overview' && method === 'GET') {
      const allSiblings = db.prepare('SELECT * FROM siblings WHERE is_active = 1').all();
      const today = new Date();

      const siblingsWithDetails = allSiblings.map(s => ({
        ...s,
        ...calculateBirthdayDetails(s, today)
      })).sort((a, b) => a.daysUntil - b.daysUntil);

      const nextCelebrant = siblingsWithDetails[0] || null;
      const recentLogs = db.prepare('SELECT * FROM notification_logs ORDER BY timestamp DESC LIMIT 10').all();
      const leadDays = parseInt(getSetting('leadDays', '2'), 10);

      // Siblings whose birthday is in exactly 2 days (or configured lead days)
      const alertActiveSiblings = siblingsWithDetails.filter(s => s.daysUntil === leadDays);

      return jsonResponse({
        success: true,
        currentDate: today.toISOString(),
        leadDays,
        totalSiblings: allSiblings.length,
        nextCelebrant,
        upcomingSiblings: siblingsWithDetails.slice(0, 5),
        alertActiveSiblings,
        recentLogs,
        scheduler: {
          active: true,
          checkHour: getSetting('checkHour', '9'),
          lastCheckedDay,
          simulatedDelivery: getSetting('simulatedDelivery', '1') === '1'
        }
      });
    }

    // 2. Siblings List
    if (pathname === '/api/siblings' && method === 'GET') {
      const rows = db.prepare('SELECT * FROM siblings ORDER BY birth_month ASC, birth_day ASC').all();
      const today = new Date();
      const enriched = rows.map(s => ({
        ...s,
        ...calculateBirthdayDetails(s, today)
      }));
      return jsonResponse({ success: true, siblings: enriched });
    }

    // 3. Create Sibling (Creator Only)
    if (pathname === '/api/siblings' && method === 'POST') {
      if (!isAuthorizedCreator(req)) {
        return jsonResponse({ success: false, error: 'Creator Passcode required to add siblings.' }, 401);
      }
      const body = await parseBody(req);
      if (!body.name || !body.birth_month || !body.birth_day) {
        return jsonResponse({ success: false, error: 'Name, birth_month, and birth_day are required' }, 400);
      }

      const id = crypto.randomUUID();
      db.prepare(`
        INSERT INTO siblings (
          id, name, nickname, birth_month, birth_day, birth_year,
          email, phone, role, avatar, avatar_color,
          favorite_cake, gift_ideas, notes, is_active
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        id,
        body.name,
        body.nickname || '',
        parseInt(body.birth_month, 10),
        parseInt(body.birth_day, 10),
        body.birth_year ? parseInt(body.birth_year, 10) : null,
        body.email || '',
        body.phone || '',
        body.role || 'Sibling',
        body.avatar || '🎂',
        body.avatar_color || '#6366f1',
        body.favorite_cake || '',
        body.gift_ideas || '',
        body.notes || '',
        body.is_active !== undefined ? (body.is_active ? 1 : 0) : 1
      );

      const created = db.prepare('SELECT * FROM siblings WHERE id = ?').get(id);
      return jsonResponse({ success: true, sibling: { ...created, ...calculateBirthdayDetails(created) } }, 201);
    }

    // 4. Update Sibling (Creator Only)
    if (pathname.startsWith('/api/siblings/') && method === 'PUT') {
      if (!isAuthorizedCreator(req)) {
        return jsonResponse({ success: false, error: 'Creator Passcode required to edit siblings.' }, 401);
      }
      const id = pathname.split('/')[3];
      const body = await parseBody(req);

      db.prepare(`
        UPDATE siblings SET
          name = COALESCE(?, name),
          nickname = COALESCE(?, nickname),
          birth_month = COALESCE(?, birth_month),
          birth_day = COALESCE(?, birth_day),
          birth_year = ?,
          email = COALESCE(?, email),
          phone = COALESCE(?, phone),
          role = COALESCE(?, role),
          avatar = COALESCE(?, avatar),
          avatar_color = COALESCE(?, avatar_color),
          favorite_cake = COALESCE(?, favorite_cake),
          gift_ideas = COALESCE(?, gift_ideas),
          notes = COALESCE(?, notes),
          is_active = COALESCE(?, is_active),
          updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(
        body.name,
        body.nickname,
        body.birth_month ? parseInt(body.birth_month, 10) : null,
        body.birth_day ? parseInt(body.birth_day, 10) : null,
        body.birth_year !== undefined ? (body.birth_year ? parseInt(body.birth_year, 10) : null) : null,
        body.email,
        body.phone,
        body.role,
        body.avatar,
        body.avatar_color,
        body.favorite_cake,
        body.gift_ideas,
        body.notes,
        body.is_active !== undefined ? (body.is_active ? 1 : 0) : null,
        id
      );

      const updated = db.prepare('SELECT * FROM siblings WHERE id = ?').get(id);
      return jsonResponse({ success: true, sibling: { ...updated, ...calculateBirthdayDetails(updated) } });
    }

    // 5. Delete Sibling (Creator Only)
    if (pathname.startsWith('/api/siblings/') && method === 'DELETE') {
      if (!isAuthorizedCreator(req)) {
        return jsonResponse({ success: false, error: 'Creator Passcode required to remove siblings.' }, 401);
      }
      const id = pathname.split('/')[3];
      db.prepare('DELETE FROM siblings WHERE id = ?').run(id);
      return jsonResponse({ success: true, message: 'Sibling removed successfully' });
    }

    // 6. Test Alert Blast for a Specific Sibling (Simulates or Triggers Secret Alert)
    if (pathname === '/api/alerts/test-blast' && method === 'POST') {
      const body = await parseBody(req);
      const celebrantId = body.celebrantId;

      if (!celebrantId) {
        return jsonResponse({ success: false, error: 'celebrantId is required' }, 400);
      }

      const celebrant = db.prepare('SELECT * FROM siblings WHERE id = ?').get(celebrantId);
      if (!celebrant) {
        return jsonResponse({ success: false, error: 'Sibling not found' }, 404);
      }

      const allActive = db.prepare('SELECT * FROM siblings WHERE is_active = 1').all();
      
      // GOLDEN RULE ENFORCEMENT: Filter out the celebrant!
      const recipients = allActive.filter(s => s.id !== celebrant.id);

      if (recipients.some(r => r.id === celebrant.id)) {
        throw new Error('FATAL: Exclusion failed');
      }

      const details = calculateBirthdayDetails(celebrant);
      const days = body.days !== undefined ? parseInt(body.days, 10) : 2;

      const emailHtml = generateEmailHtml({
        celebrant,
        days,
        birthdayDate: details.formattedDate,
        recipientsList: recipients
      });

      const smsText = generateSmsText({
        celebrant,
        days,
        birthdayDate: details.formattedDate
      });

      const logId = crypto.randomUUID();
      const timestamp = new Date().toISOString();

      db.prepare(`
        INSERT INTO notification_logs (
          id, celebrant_id, celebrant_name, event_type, lead_days, birthday_date,
          timestamp, excluded_id, excluded_name, recipients_count, recipients_data,
          channels, status, message_email_html, message_sms_text, notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        logId,
        celebrant.id,
        celebrant.name,
        'manual_test_blast',
        days,
        details.nextBirthdayDate,
        timestamp,
        celebrant.id,
        celebrant.name,
        recipients.length,
        JSON.stringify(recipients.map(r => ({ id: r.id, name: r.name, email: r.email, phone: r.phone }))),
        'email,sms,whatsapp',
        'simulated',
        emailHtml,
        smsText,
        `Manual test blast. Demonstrates exclusion of ${celebrant.name}. Notified ${recipients.length} siblings.`
      );

      return jsonResponse({
        success: true,
        message: `Secret Alert dispatched to ${recipients.length} siblings! ${celebrant.name} is safely EXCLUDED.`,
        logId,
        celebrant: { id: celebrant.id, name: celebrant.name },
        excluded: { id: celebrant.id, name: celebrant.name },
        recipientsCount: recipients.length,
        recipients: recipients.map(r => ({ id: r.id, name: r.name, email: r.email, phone: r.phone })),
        smsText,
        emailHtml
      });
    }

    // 7. Evaluate / Run 2-Day Checks (with optional simulation date)
    if (pathname === '/api/alerts/evaluate' && method === 'POST') {
      const body = await parseBody(req);
      const simulatedDate = body.simulatedDate || null;
      const forceLeadDays = body.leadDays !== undefined ? body.leadDays : null;

      const evalResult = executeBirthdayEvaluation({ simulatedDate, forceLeadDays });
      return jsonResponse({ success: true, ...evalResult });
    }

    // 8. Notification Logs
    if (pathname === '/api/logs' && method === 'GET') {
      const logs = db.prepare('SELECT * FROM notification_logs ORDER BY timestamp DESC LIMIT 50').all();
      return jsonResponse({
        success: true,
        logs: logs.map(l => ({
          ...l,
          recipients_data: JSON.parse(l.recipients_data || '[]')
        }))
      });
    }

    // 9. Clear Logs (Creator Only)
    if (pathname === '/api/logs' && method === 'DELETE') {
      if (!isAuthorizedCreator(req)) {
        return jsonResponse({ success: false, error: 'Creator Passcode required to clear logs.' }, 401);
      }
      db.prepare('DELETE FROM notification_logs').run();
      return jsonResponse({ success: true, message: 'Logs cleared' });
    }

    // 10. Settings Get & Put
    if (pathname === '/api/settings' && method === 'GET') {
      const rows = db.prepare('SELECT * FROM settings').all();
      const settingsObj = {};
      for (const r of rows) {
        settingsObj[r.key] = r.value;
      }
      
      const isCreator = isAuthorizedCreator(req);
      if (!isCreator) {
        // Protect secret credentials from non-creator siblings
        if (settingsObj.resendApiKey) settingsObj.resendApiKey = '••••••••••••';
        if (settingsObj.twilioAuthToken) settingsObj.twilioAuthToken = '••••••••••••';
        if (settingsObj.smtpPass) settingsObj.smtpPass = '••••••••••••';
        delete settingsObj.creatorPin;
      }
      settingsObj.isCreator = isCreator;

      return jsonResponse({ success: true, settings: settingsObj });
    }

    if (pathname === '/api/settings' && method === 'PUT') {
      if (!isAuthorizedCreator(req)) {
        return jsonResponse({ success: false, error: 'Creator Passcode required to modify settings.' }, 401);
      }
      const body = await parseBody(req);
      for (const [k, v] of Object.entries(body)) {
        setSetting(k, String(v));
      }
      return jsonResponse({ success: true, message: 'Settings updated successfully' });
    }

    // 11. Secret Missions & Gift Pool
    if (pathname === '/api/missions' && method === 'GET') {
      const rows = db.prepare('SELECT * FROM secret_missions ORDER BY updated_at DESC').all();
      const allSiblings = db.prepare('SELECT id, name, nickname, avatar, avatar_color FROM siblings').all();
      const siblingMap = Object.fromEntries(allSiblings.map(s => [s.id, s]));

      const missions = rows.map(m => ({
        ...m,
        celebrant: siblingMap[m.celebrant_id] || { name: 'Unknown' },
        checklist: JSON.parse(m.checklist_data || '[]'),
        contributions: JSON.parse(m.contributions_data || '[]')
      }));

      return jsonResponse({ success: true, missions });
    }

    if (pathname === '/api/missions' && method === 'POST') {
      const body = await parseBody(req);
      const id = body.id || crypto.randomUUID();

      db.prepare(`
        INSERT INTO secret_missions (
          id, celebrant_id, target_year, gift_target_amount, gift_title,
          checklist_data, contributions_data, status, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
        ON CONFLICT(id) DO UPDATE SET
          gift_target_amount = excluded.gift_target_amount,
          gift_title = excluded.gift_title,
          checklist_data = excluded.checklist_data,
          contributions_data = excluded.contributions_data,
          status = excluded.status,
          updated_at = CURRENT_TIMESTAMP
      `).run(
        id,
        body.celebrant_id,
        body.target_year || new Date().getFullYear(),
        body.gift_target_amount || 100,
        body.gift_title || 'Group Gift',
        JSON.stringify(body.checklist || []),
        JSON.stringify(body.contributions || []),
        body.status || 'planning'
      );

      return jsonResponse({ success: true, id });
    }

    // 12. Reset to Sample Family Data (Creator Only)
    if (pathname === '/api/reset-samples' && method === 'POST') {
      if (!isAuthorizedCreator(req)) {
        return jsonResponse({ success: false, error: 'Creator Passcode required to reset family data.' }, 401);
      }
      db.prepare('DELETE FROM siblings').run();
      db.prepare('DELETE FROM notification_logs').run();
      db.prepare('DELETE FROM secret_missions').run();

      const today = new Date();
      const date2 = new Date(today); date2.setDate(today.getDate() + 2);
      const date18 = new Date(today); date18.setDate(today.getDate() + 18);
      const date45 = new Date(today); date45.setDate(today.getDate() + 45);
      const date90 = new Date(today); date90.setDate(today.getDate() + 90);

      const samples = [
        {
          id: crypto.randomUUID(),
          name: 'Maya Davis',
          nickname: 'May-May',
          birth_month: date2.getMonth() + 1,
          birth_day: date2.getDate(),
          birth_year: 1996,
          email: 'maya.davis@example.com',
          phone: '+1 555-019-2834',
          role: 'Middle Sis / Creative Brain',
          avatar: '👩🏻‍🎨',
          avatar_color: '#EC4899',
          favorite_cake: 'Red Velvet with Cream Cheese Frosting',
          gift_ideas: 'Ceramic pour-over coffee dripper, Studio headphones, Art supplies',
          notes: 'Loves surprises! Remember she hates coconut.',
          is_active: 1
        },
        {
          id: crypto.randomUUID(),
          name: 'Marcus Davis',
          nickname: 'Big Bro Marc',
          birth_month: date18.getMonth() + 1,
          birth_day: date18.getDate(),
          birth_year: 1992,
          email: 'marcus.davis@example.com',
          phone: '+1 555-018-9921',
          role: 'Oldest Brother',
          avatar: '👨🏽‍💼',
          avatar_color: '#3B82F6',
          favorite_cake: 'Dark Belgian Chocolate Fudge',
          gift_ideas: 'Leather weekender bag, BBQ smoker accessories, Running shoes',
          notes: 'Always organizing family get-togethers.',
          is_active: 1
        },
        {
          id: crypto.randomUUID(),
          name: 'Chloe Davis',
          nickname: 'Baby Sis Chloe',
          birth_month: date45.getMonth() + 1,
          birth_day: date45.getDate(),
          birth_year: 2001,
          email: 'chloe.davis@example.com',
          phone: '+1 555-014-5512',
          role: 'Youngest Sibling',
          avatar: '👩🏼‍💻',
          avatar_color: '#8B5CF6',
          favorite_cake: 'Matcha Mille-Crepe Cake',
          gift_ideas: 'Kindle Paperwhite, Cozy wool scarf, Specialty tea sampler',
          notes: 'Finishing her Master\'s degree!',
          is_active: 1
        },
        {
          id: crypto.randomUUID(),
          name: 'Jordan Davis',
          nickname: 'Jordy',
          birth_month: date90.getMonth() + 1,
          birth_day: date90.getDate(),
          birth_year: 1994,
          email: 'jordan.davis@example.com',
          phone: '+1 555-012-7788',
          role: 'The Explorer',
          avatar: '🧗‍♂️',
          avatar_color: '#10B981',
          favorite_cake: 'Tiramisu',
          gift_ideas: 'Camping hammock, Merino wool socks, Trail camera',
          notes: 'Usually outdoors on weekends. Call early!',
          is_active: 1
        }
      ];

      const insertStmt = db.prepare(`
        INSERT INTO siblings (
          id, name, nickname, birth_month, birth_day, birth_year,
          email, phone, role, avatar, avatar_color,
          favorite_cake, gift_ideas, notes, is_active
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      for (const s of samples) {
        insertStmt.run(
          s.id, s.name, s.nickname, s.birth_month, s.birth_day, s.birth_year,
          s.email, s.phone, s.role, s.avatar, s.avatar_color,
          s.favorite_cake, s.gift_ideas, s.notes, s.is_active
        );
      }

      return jsonResponse({ success: true, message: 'Sample family data re-seeded with Maya in 2 days!' });
    }

    // ----------------------------------------------------
    // STATIC FILE SERVING
    // ----------------------------------------------------
    let filePath = path.join(__dirname, 'public', pathname === '/' ? 'index.html' : pathname);

    // Prevent directory traversal
    if (!filePath.startsWith(path.join(__dirname, 'public'))) {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }

    if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
      const ext = path.extname(filePath).toLowerCase();
      const contentType = MIME_TYPES[ext] || 'application/octet-stream';
      res.writeHead(200, { 'Content-Type': contentType });
      fs.createReadStream(filePath).pipe(res);
      return;
    }

    // Fallback to index.html for SPA routes
    const indexPath = path.join(__dirname, 'public', 'index.html');
    if (fs.existsSync(indexPath)) {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      fs.createReadStream(indexPath).pipe(res);
      return;
    }

    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('Not Found');

  } catch (err) {
    console.error('Server error:', err);
    res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ success: false, error: err.message }));
  }
});

server.listen(PORT, HOST, () => {
  console.log(`\n=================================================`);
  console.log(`✨ KinPulse: Sibling Birthday Radar is Running!`);
  console.log(`📡 URL: http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${PORT}`);
  console.log(`⏰ Secret 2-Day Alert Rule: ACTIVE`);
  console.log(`🛡️ Sibling Exclusion Logic: STRICTLY ENFORCED`);
  console.log(`=================================================\n`);
});
