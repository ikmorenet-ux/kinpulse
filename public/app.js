// KinPulse — Frontend Application Architecture (Server + Offline Fallback Support)

const API_BASE = window.location.protocol === 'file:' ? 'http://localhost:3456' : '';

let pendingCreatorCallback = null;

function getCreatorPin() {
  return localStorage.getItem('kinpulse_creator_pin') || '';
}

function getAuthHeaders() {
  const pin = getCreatorPin();
  const headers = { 'Content-Type': 'application/json' };
  if (pin) headers['x-creator-pin'] = pin;
  return headers;
}

let state = {
  siblings: [],
  overview: null,
  logs: [],
  missions: [],
  settings: {},
  currentTab: 'siblings',
  currentPreviewData: null,
  isDarkMode: true,
  isOfflineMode: false,
  isCreator: false
};

// Default seed data for immediate offline or fresh mode
function getInitialSeedData() {
  const today = new Date();
  const d2 = new Date(today); d2.setDate(today.getDate() + 2);
  const d18 = new Date(today); d18.setDate(today.getDate() + 18);
  const d45 = new Date(today); d45.setDate(today.getDate() + 45);
  const d90 = new Date(today); d90.setDate(today.getDate() + 90);

  return [
    {
      id: 'maya-1',
      name: 'Maya Davis',
      nickname: 'May-May',
      birth_month: d2.getMonth() + 1,
      birth_day: d2.getDate(),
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
      id: 'marcus-2',
      name: 'Marcus Davis',
      nickname: 'Big Bro Marc',
      birth_month: d18.getMonth() + 1,
      birth_day: d18.getDate(),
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
      id: 'chloe-3',
      name: 'Chloe Davis',
      nickname: 'Baby Sis Chloe',
      birth_month: d45.getMonth() + 1,
      birth_day: d45.getDate(),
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
      id: 'jordan-4',
      name: 'Jordan Davis',
      nickname: 'Jordy',
      birth_month: d90.getMonth() + 1,
      birth_day: d90.getDate(),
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
}

// Calculate birthday details locally
function calcDetails(s, refDate = new Date()) {
  const ref = new Date(refDate);
  ref.setHours(0, 0, 0, 0);

  const currentYear = ref.getFullYear();
  let nextBday = new Date(currentYear, s.birth_month - 1, s.birth_day);
  nextBday.setHours(0, 0, 0, 0);

  if (nextBday < ref) {
    nextBday = new Date(currentYear + 1, s.birth_month - 1, s.birth_day);
    nextBday.setHours(0, 0, 0, 0);
  }

  const diffTime = nextBday.getTime() - ref.getTime();
  const daysUntil = Math.round(diffTime / (1000 * 60 * 60 * 24));
  const turningAge = s.birth_year ? nextBday.getFullYear() - s.birth_year : null;
  const isMilestone = turningAge ? [18, 21, 25, 30, 40, 50, 60, 70, 80].includes(turningAge) : false;

  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const formattedDate = `${monthNames[s.birth_month - 1]} ${s.birth_day}`;

  const zodiacList = [
    { sign: 'Capricorn ♑', end: 19 }, { sign: 'Aquarius ♒', end: 18 }, { sign: 'Pisces ♓', end: 20 },
    { sign: 'Aries ♈', end: 19 }, { sign: 'Taurus ♉', end: 20 }, { sign: 'Gemini ♊', end: 20 },
    { sign: 'Cancer ♋', end: 22 }, { sign: 'Leo ♌', end: 22 }, { sign: 'Virgo ♍', end: 22 },
    { sign: 'Libra ♎', end: 22 }, { sign: 'Scorpio ♏', end: 21 }, { sign: 'Sagittarius ♐', end: 21 },
    { sign: 'Capricorn ♑', end: 31 }
  ];
  const zodiac = (s.birth_day <= zodiacList[s.birth_month - 1].end) ? zodiacList[s.birth_month - 1].sign : zodiacList[s.birth_month % 12].sign;

  return {
    daysUntil,
    nextBirthdayDate: nextBday.toISOString().split('T')[0],
    formattedDate,
    turningAge,
    isMilestone,
    zodiac
  };
}

// Initialize App
document.addEventListener('DOMContentLoaded', async () => {
  if (window.lucide) lucide.createIcons();
  updateLiveDatePill();
  setInterval(updateLiveDatePill, 30000);

  await loadAllData();

  const todayStr = new Date().toISOString().split('T')[0];
  const simInput = document.getElementById('simDateInput');
  if (simInput) simInput.value = todayStr;
});

// Update live date pill in header
function updateLiveDatePill() {
  const now = new Date();
  const options = { weekday: 'short', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' };
  const str = now.toLocaleDateString('en-US', options);
  const pill = document.getElementById('liveDatePill');
  if (pill) {
    pill.textContent = str;
  }
}

// Load all data with seamless fallback
async function loadAllData() {
  try {
    const headers = getAuthHeaders();
    const res = await fetch(`${API_BASE}/api/overview`, { headers });
    if (!res.ok) throw new Error('API offline');
    const overviewRes = await res.json();
    const [siblingsRes, logsRes, missionsRes, settingsRes] = await Promise.all([
      fetch(`${API_BASE}/api/siblings`, { headers }).then(r => r.json()),
      fetch(`${API_BASE}/api/logs`, { headers }).then(r => r.json()),
      fetch(`${API_BASE}/api/missions`, { headers }).then(r => r.json()),
      fetch(`${API_BASE}/api/settings`, { headers }).then(r => r.json())
    ]);

    state.overview = overviewRes;
    state.siblings = siblingsRes.siblings || [];
    state.logs = logsRes.logs || [];
    state.missions = missionsRes.missions || [];
    state.settings = settingsRes.settings || {};
    state.isCreator = !!state.settings.isCreator;
    state.isOfflineMode = false;
  } catch (err) {
    console.warn('Backend server not reachable, switching to local offline mode with persisted storage.');
    state.isOfflineMode = true;
    state.isCreator = getCreatorPin() === (localStorage.getItem('kinpulse_offline_pin') || '7777');

    // Load from LocalStorage
    const localSiblings = localStorage.getItem('kinpulse_siblings');
    if (localSiblings) {
      state.siblings = JSON.parse(localSiblings);
    } else {
      state.siblings = getInitialSeedData();
      localStorage.setItem('kinpulse_siblings', JSON.stringify(state.siblings));
    }

    const today = new Date();
    state.siblings = state.siblings.map(s => ({ ...s, ...calcDetails(s, today) })).sort((a, b) => a.daysUntil - b.daysUntil);

    const localLogs = localStorage.getItem('kinpulse_logs');
    state.logs = localLogs ? JSON.parse(localLogs) : [];

    const localMissions = localStorage.getItem('kinpulse_missions');
    state.missions = localMissions ? JSON.parse(localMissions) : [
      {
        id: 'mission-maya',
        celebrant_id: state.siblings[0]?.id || 'maya-1',
        celebrant: state.siblings[0] || { name: 'Maya Davis', avatar: '👩🏻‍🎨' },
        gift_target_amount: 150,
        gift_title: 'Noise-Cancelling Headphones + Cake Surprise',
        checklist: [
          { id: '1', task: 'Order Red Velvet Cake from Bakery', assignedTo: 'Marcus', done: true },
          { id: '2', task: 'Purchase Group Headphones Gift', assignedTo: 'You', done: false },
          { id: '3', task: 'Coordinate Secret Birthday Zoom / Dinner', assignedTo: 'Chloe', done: false },
          { id: '4', task: 'DO NOT mention in the main WhatsApp group!', assignedTo: 'All Siblings', done: true }
        ],
        contributions: [
          { name: 'Marcus', amount: 50, paid: true },
          { name: 'Chloe', amount: 40, paid: true },
          { name: 'Jordan', amount: 35, paid: false },
          { name: 'You', amount: 25, paid: true }
        ],
        status: 'planning'
      }
    ];

    state.overview = {
      success: true,
      currentDate: today.toISOString(),
      leadDays: 2,
      totalSiblings: state.siblings.length,
      nextCelebrant: state.siblings[0] || null,
      upcomingSiblings: state.siblings.slice(0, 5),
      recentLogs: state.logs.slice(0, 10),
      scheduler: { active: true, checkHour: 9, simulatedDelivery: true }
    };
  }

  // Update Badges
  const sibCountEl = document.getElementById('tabCount-siblings');
  if (sibCountEl) sibCountEl.textContent = state.siblings.length;
  const logCountEl = document.getElementById('tabCount-logs');
  if (logCountEl) logCountEl.textContent = state.logs.length;

  renderHeroSpotlight();
  renderSiblings();
  renderYearlyCalendar();
  renderMissions();
  renderDispatchLogs();
  populateSettingsForm();
  renderCreatorPill();

  if (window.lucide) lucide.createIcons();
}

// ========================================================
// HERO SPOTLIGHT: CELEBRANT & EXCLUSION SHIELD
// ========================================================
function renderHeroSpotlight() {
  const container = document.getElementById('heroSpotlight');
  if (!container) return;

  const celebrant = state.overview?.nextCelebrant;
  if (!celebrant) {
    container.innerHTML = `
      <div class="glass-card rounded-3xl p-8 text-center border border-white/10">
        <span class="text-4xl mb-3 block">🎂</span>
        <h3 class="text-xl font-bold font-display text-white">No Siblings Registered Yet</h3>
        <p class="text-sm text-slate-400 mt-1 max-w-md mx-auto">Add your brothers and sisters to start tracking birthdays and trigger automatic 2-day stealth alerts.</p>
        <button onclick="openAddModal()" class="mt-4 px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-500 text-white font-semibold text-sm transition">
          Add First Sibling
        </button>
      </div>
    `;
    return;
  }

  const days = celebrant.daysUntil;
  const isTwoDays = days === 2;
  const isToday = days === 0;
  const isOneDay = days === 1;

  const notifiedSiblings = state.siblings.filter(s => s.id !== celebrant.id && s.is_active);

  let statusBadgeHtml = '';
  if (isTwoDays) {
    statusBadgeHtml = `
      <div class="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40 text-xs font-bold uppercase tracking-wider animate-pulse shadow-lg shadow-amber-500/10">
        <span class="relative flex h-2.5 w-2.5">
          <span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
          <span class="relative inline-flex rounded-full h-2.5 w-2.5 bg-amber-500"></span>
        </span>
        🚨 2-Day Secret Alert Active!
      </div>
    `;
  } else if (isToday) {
    statusBadgeHtml = `
      <div class="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/40 text-xs font-bold uppercase tracking-wider animate-bounce">
        🎉 Today is the Big Day!
      </div>
    `;
  } else if (isOneDay) {
    statusBadgeHtml = `
      <div class="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40 text-xs font-bold uppercase tracking-wider">
        ⏰ Tomorrow is Birthday!
      </div>
    `;
  } else {
    statusBadgeHtml = `
      <div class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-brand-500/15 text-brand-300 border border-brand-500/30 text-xs font-semibold">
        <i data-lucide="radar" class="w-3.5 h-3.5 text-brand-400"></i>
        <span>Next on Sibling Radar</span>
      </div>
    `;
  }

  container.innerHTML = `
    <div class="glass-card rounded-3xl p-6 sm:p-8 border border-white/10 shadow-2xl relative overflow-hidden active-2day-glow">
      
      <div class="absolute -top-16 -left-16 w-56 h-56 rounded-full blur-3xl opacity-25" style="background-color: ${celebrant.avatar_color || '#6366f1'};"></div>

      <div class="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center relative z-10">
        
        <!-- Left: Celebrant Milestone Info (7 cols) -->
        <div class="lg:col-span-7 flex flex-col sm:flex-row items-start sm:items-center gap-6">
          
          <div class="relative shrink-0">
            <div class="w-24 h-24 sm:w-28 sm:h-28 rounded-3xl flex items-center justify-center text-5xl shadow-2xl border-2 border-white/20 transform transition hover:scale-105" style="background: linear-gradient(135deg, ${celebrant.avatar_color || '#6366f1'}, #1e1b4b);">
              ${celebrant.avatar || '🎂'}
            </div>
            <div class="absolute -bottom-2 -right-2 px-3 py-1 rounded-full bg-slate-900 border border-white/20 text-xs font-extrabold text-amber-400 shadow-xl">
              ${days === 0 ? 'TODAY!' : `In ${days}d`}
            </div>
          </div>

          <div class="space-y-2.5 flex-1">
            <div class="flex flex-wrap items-center gap-2">
              ${statusBadgeHtml}
              <span class="px-2.5 py-1 rounded-full bg-slate-800/80 text-slate-300 text-xs border border-white/10 font-medium">
                ${celebrant.zodiac}
              </span>
              ${celebrant.turningAge ? `
                <span class="px-2.5 py-1 rounded-full bg-indigo-500/20 text-indigo-300 text-xs font-bold border border-indigo-500/30">
                  Turning ${celebrant.turningAge} ${celebrant.isMilestone ? '🎉 Milestone!' : ''}
                </span>
              ` : ''}
            </div>

            <div>
              <h2 class="text-2xl sm:text-3xl font-extrabold font-display text-white tracking-tight">
                ${celebrant.name}
              </h2>
              <p class="text-sm text-slate-300 font-medium">
                ${celebrant.nickname ? `"${celebrant.nickname}" • ` : ''}${celebrant.role || 'Sibling'}
              </p>
            </div>

            <div class="text-xs text-slate-400 space-y-1">
              <p class="flex items-center gap-1.5">
                <i data-lucide="calendar" class="w-3.5 h-3.5 text-amber-400"></i>
                <span>Official Birthday: <strong class="text-white">${celebrant.formattedDate}</strong></span>
              </p>
              ${celebrant.favorite_cake ? `
                <p class="flex items-center gap-1.5">
                  <i data-lucide="cake" class="w-3.5 h-3.5 text-rose-400"></i>
                  <span>Favorite Cake: <strong class="text-slate-200">${celebrant.favorite_cake}</strong></span>
                </p>
              ` : ''}
            </div>

            <!-- Action Buttons -->
            <div class="flex flex-wrap items-center gap-2.5 pt-2">
              <button onclick="triggerTestBlast('${celebrant.id}')" class="flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-bold text-xs shadow-lg shadow-amber-500/25 transition transform active:scale-95 cursor-pointer">
                <i data-lucide="zap" class="w-3.5 h-3.5"></i>
                <span>Test Secret Blast</span>
              </button>

              <button onclick="previewCelebrantAlert('${celebrant.id}')" class="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800/90 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-white/10 transition cursor-pointer">
                <i data-lucide="eye" class="w-3.5 h-3.5"></i>
                <span>Preview Alert</span>
              </button>

              <button onclick="openWhatsAppShare('${celebrant.id}')" class="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/30 text-xs font-semibold transition cursor-pointer" title="Open pre-filled WhatsApp alert for siblings">
                <i data-lucide="message-circle" class="w-3.5 h-3.5 text-emerald-400"></i>
                <span>WhatsApp Circle</span>
              </button>
            </div>
          </div>

        </div>

        <!-- Right: The Exclusion Shield Diagram (5 cols) -->
        <div class="lg:col-span-5 bg-slate-950/70 rounded-2xl p-5 border border-white/10 relative shadow-inner">
          <div class="flex items-center justify-between pb-3 mb-3 border-b border-white/10">
            <div class="flex items-center gap-2">
              <div class="w-7 h-7 rounded-lg bg-emerald-500/20 text-emerald-300 flex items-center justify-center">
                <i data-lucide="shield-check" class="w-4 h-4"></i>
              </div>
              <span class="text-xs font-bold uppercase tracking-wider text-slate-200">The Golden Rule Guard</span>
            </div>
            <span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
              Zero-Leak Guarantee
            </span>
          </div>

          <div class="space-y-3">
            <!-- Celebrant (Excluded) -->
            <div class="flex items-center justify-between p-3 rounded-xl bg-rose-500/15 border border-rose-500/35">
              <div class="flex items-center gap-2.5">
                <span class="text-2xl">${celebrant.avatar}</span>
                <div>
                  <div class="text-xs font-bold text-rose-200">${celebrant.name}</div>
                  <div class="text-[10px] text-rose-300/80">Birthday Star • Zero Alerts Sent</div>
                </div>
              </div>
              <span class="text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-1 rounded bg-rose-500/25 text-rose-300 border border-rose-500/50 flex items-center gap-1">
                <i data-lucide="shield-alert" class="w-3.5 h-3.5"></i>
                EXCLUDED
              </span>
            </div>

            <div class="flex items-center justify-center my-1">
              <span class="text-[10px] font-bold text-slate-500 uppercase tracking-widest flex items-center gap-1">
                <i data-lucide="arrow-down" class="w-3 h-3 text-indigo-400"></i>
                Secret 2-Day Alerts Dispatched Exclusively To:
              </span>
            </div>

            <!-- Notified Circle -->
            <div class="p-3 rounded-xl bg-indigo-950/40 border border-indigo-500/20 space-y-2">
              <div class="flex items-center justify-between text-[11px] font-semibold text-slate-300">
                <span>Secret Sibling Circle:</span>
                <span class="text-emerald-400 font-bold">${notifiedSiblings.length} Siblings Notified</span>
              </div>
              <div class="flex flex-wrap gap-1.5">
                ${notifiedSiblings.map(s => `
                  <span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900 text-[11px] text-slate-200 border border-white/10">
                    <span>${s.avatar}</span>
                    <span class="font-medium">${s.name.split(' ')[0]}</span>
                    <i data-lucide="check" class="w-3 h-3 text-emerald-400"></i>
                  </span>
                `).join('')}
              </div>
            </div>
          </div>

          <p class="text-[10px] text-slate-400 mt-3 italic text-center leading-normal">
            "${celebrant.name} will never be spoiled. Only the rest of the siblings coordinate."
          </p>
        </div>

      </div>
    </div>
  `;
}

// ========================================================
// SIBLING DIRECTORY CARDS GRID
// ========================================================
function renderSiblings() {
  const grid = document.getElementById('siblingsGrid');
  if (!grid) return;

  const searchQuery = document.getElementById('searchInput')?.value.toLowerCase().trim() || '';
  const monthFilter = document.getElementById('monthFilter')?.value || 'all';

  let filtered = state.siblings.filter(s => {
    const matchesSearch = !searchQuery ||
      s.name.toLowerCase().includes(searchQuery) ||
      (s.nickname && s.nickname.toLowerCase().includes(searchQuery)) ||
      (s.role && s.role.toLowerCase().includes(searchQuery));

    const matchesMonth = monthFilter === 'all' || s.birth_month === parseInt(monthFilter, 10);
    return matchesSearch && matchesMonth;
  });

  filtered.sort((a, b) => a.daysUntil - b.daysUntil);

  if (filtered.length === 0) {
    grid.innerHTML = `
      <div class="col-span-full glass-card rounded-2xl p-12 text-center text-slate-400 border border-white/5">
        <i data-lucide="user-x" class="w-10 h-10 mx-auto text-slate-500 mb-2"></i>
        <h4 class="text-base font-bold text-white">No siblings match your filter</h4>
        <p class="text-xs text-slate-400 mt-1">Try resetting your search or month filter.</p>
      </div>
    `;
    if (window.lucide) lucide.createIcons();
    return;
  }

  grid.innerHTML = filtered.map(s => {
    const days = s.daysUntil;
    const isTwoDays = days === 2;
    const isToday = days === 0;

    let badgeClass = 'bg-slate-800 text-slate-300 border-white/10';
    let badgeText = `In ${days} days`;

    if (isToday) {
      badgeClass = 'bg-rose-500/20 text-rose-300 border-rose-500/40 animate-pulse font-bold';
      badgeText = '🎉 TODAY!';
    } else if (isTwoDays) {
      badgeClass = 'bg-amber-500/20 text-amber-300 border-amber-500/40 font-bold';
      badgeText = '🚨 IN 2 DAYS!';
    } else if (days < 30) {
      badgeClass = 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30';
      badgeText = `In ${days} days`;
    }

    return `
      <div class="glass-card glass-card-hover rounded-2xl p-5 border border-white/10 flex flex-col justify-between ${isTwoDays ? 'ring-1 ring-amber-500/50 active-2day-glow' : ''}">
        
        <div>
          <!-- Card Header -->
          <div class="flex items-start justify-between gap-3 mb-4">
            <div class="flex items-center gap-3">
              <div class="w-14 h-14 rounded-2xl flex items-center justify-center text-3xl shadow-md border border-white/15 shrink-0" style="background-color: ${s.avatar_color || '#6366f1'};">
                ${s.avatar || '🎂'}
              </div>
              <div>
                <h3 class="font-bold font-display text-white text-base leading-snug">${s.name}</h3>
                <p class="text-xs text-slate-400">${s.nickname ? `"${s.nickname}" • ` : ''}${s.role || 'Sibling'}</p>
                <div class="flex items-center gap-1.5 mt-1">
                  <span class="text-[11px] text-amber-400 font-semibold">${s.formattedDate}</span>
                  <span class="text-[10px] text-slate-500">• ${s.zodiac}</span>
                </div>
              </div>
            </div>

            <span class="px-2.5 py-1 rounded-full text-xs border font-medium shrink-0 ${badgeClass}">
              ${badgeText}
            </span>
          </div>

          <!-- Contact Details -->
          <div class="space-y-1.5 py-2.5 border-y border-white/5 text-xs text-slate-300">
            <div class="flex items-center gap-2 truncate">
              <i data-lucide="mail" class="w-3.5 h-3.5 text-slate-500 shrink-0"></i>
              <span class="truncate">${s.email || '<span class="text-slate-600">No email set</span>'}</span>
            </div>
            <div class="flex items-center gap-2 truncate">
              <i data-lucide="phone" class="w-3.5 h-3.5 text-slate-500 shrink-0"></i>
              <span class="truncate">${s.phone || '<span class="text-slate-600">No phone set</span>'}</span>
            </div>
          </div>

          <!-- Intel / Gift Ideas -->
          <div class="pt-3 text-xs space-y-1">
            ${s.favorite_cake ? `
              <div class="text-slate-400">
                <strong class="text-slate-300">Cake:</strong> ${s.favorite_cake}
              </div>
            ` : ''}
            ${s.gift_ideas ? `
              <div class="text-slate-400 line-clamp-2">
                <strong class="text-slate-300">Gifts:</strong> ${s.gift_ideas}
              </div>
            ` : ''}
          </div>
        </div>

        <!-- Action Footer -->
        <div class="flex items-center justify-between pt-4 mt-4 border-t border-white/5">
          <button onclick="triggerTestBlast('${s.id}')" class="flex items-center gap-1 text-xs font-bold text-amber-400 hover:text-amber-300 transition cursor-pointer" title="Dispatches test alert to all siblings except this person">
            <i data-lucide="zap" class="w-3.5 h-3.5"></i>
            <span>Test Secret Blast</span>
          </button>

          <div class="flex items-center gap-2">
            <button onclick="openWhatsAppShare('${s.id}')" class="p-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-400 transition cursor-pointer" title="Share alert to WhatsApp">
              <i data-lucide="message-circle" class="w-3.5 h-3.5"></i>
            </button>
            <button onclick="requireCreator(() => editSibling('${s.id}'))" class="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition cursor-pointer" title="Edit sibling (Creator only)">
              <i data-lucide="edit-3" class="w-3.5 h-3.5"></i>
            </button>
            <button onclick="requireCreator(() => deleteSibling('${s.id}'))" class="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 transition cursor-pointer" title="Delete sibling (Creator only)">
              <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
            </button>
          </div>
        </div>

      </div>
    `;
  }).join('');

  if (window.lucide) lucide.createIcons();
}

// ========================================================
// YEARLY TIMELINE / CALENDAR
// ========================================================
function renderYearlyCalendar() {
  const container = document.getElementById('yearlyTimelineGrid');
  if (!container) return;

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  const currentMonthIdx = new Date().getMonth();

  container.innerHTML = monthNames.map((month, idx) => {
    const monthNum = idx + 1;
    const siblingsInMonth = state.siblings.filter(s => s.birth_month === monthNum);
    const isCurrentMonth = currentMonthIdx === idx;

    return `
      <div class="p-4 rounded-2xl ${isCurrentMonth ? 'bg-brand-950/40 border-brand-500/40 ring-1 ring-brand-500/30' : 'bg-slate-800/40 border-white/5'} border flex flex-col justify-between min-h-[140px]">
        <div>
          <div class="flex items-center justify-between pb-2 mb-2 border-b border-white/5">
            <span class="text-xs font-bold uppercase tracking-wider ${isCurrentMonth ? 'text-amber-400' : 'text-slate-300'}">
              ${month}
            </span>
            ${isCurrentMonth ? `<span class="text-[9px] font-bold px-1.5 py-0.5 rounded bg-brand-500/20 text-brand-300">This Month</span>` : ''}
          </div>

          <div class="space-y-2">
            ${siblingsInMonth.length > 0 ? siblingsInMonth.map(s => `
              <div class="flex items-center justify-between p-2 rounded-xl bg-slate-900/60 border border-white/5 text-xs">
                <div class="flex items-center gap-2 truncate">
                  <span>${s.avatar}</span>
                  <span class="font-medium text-white truncate">${s.name}</span>
                </div>
                <span class="text-[11px] font-bold text-amber-400 shrink-0">
                  ${month.slice(0, 3)} ${s.birth_day}
                </span>
              </div>
            `).join('') : `
              <div class="text-[11px] text-slate-500 italic py-3 text-center">No birthdays</div>
            `}
          </div>
        </div>

        <div class="text-[10px] text-slate-500 text-right pt-2 mt-auto">
          ${siblingsInMonth.length} birthday${siblingsInMonth.length === 1 ? '' : 's'}
        </div>
      </div>
    `;
  }).join('');
}

// ========================================================
// SECRET MISSIONS & GIFT POOL
// ========================================================
function renderMissions() {
  const container = document.getElementById('missionsContainer');
  if (!container) return;

  if (state.missions.length === 0) {
    container.innerHTML = `
      <div class="glass-card rounded-3xl p-12 text-center text-slate-400 border border-white/10 max-w-xl mx-auto">
        <span class="text-4xl block mb-2">🎁</span>
        <h3 class="text-lg font-bold text-white">No Active Secret Missions</h3>
        <p class="text-xs text-slate-400 mt-1">Secret missions coordinate group gifts, cake orders, and ensure zero leaks.</p>
      </div>
    `;
    return;
  }

  container.innerHTML = state.missions.map(mission => {
    const celebrant = mission.celebrant || { name: 'Sibling', avatar: '🎂' };
    const totalTarget = mission.gift_target_amount || 100;
    const totalCollected = (mission.contributions || []).filter(c => c.paid).reduce((sum, c) => sum + (c.amount || 0), 0);
    const progressPct = Math.min(100, Math.round((totalCollected / totalTarget) * 100));

    return `
      <div class="glass-card rounded-3xl p-6 sm:p-8 border border-white/10 shadow-xl max-w-4xl mx-auto space-y-6">
        
        <div class="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-6 border-b border-white/10">
          <div class="flex items-center gap-3">
            <div class="w-12 h-12 rounded-2xl bg-rose-500/20 text-rose-300 flex items-center justify-center text-2xl">
              ${celebrant.avatar || '🎁'}
            </div>
            <div>
              <div class="flex items-center gap-2">
                <h2 class="text-xl font-bold font-display text-white">Operation: Surprise ${celebrant.name}</h2>
                <span class="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/20 text-rose-300 border border-rose-500/30 uppercase tracking-wider">
                  Top Secret
                </span>
              </div>
              <p class="text-xs text-slate-400">${mission.gift_title || 'Group Gift & Cake Coordination'}</p>
            </div>
          </div>

          <div class="flex items-center gap-2">
            <button onclick="openWhatsAppShare('${mission.celebrant_id}')" class="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold shadow-md hover:bg-emerald-500 transition cursor-pointer">
              <i data-lucide="message-circle" class="w-4 h-4"></i>
              <span>WhatsApp Planning Link</span>
            </button>
          </div>
        </div>

        <!-- Gift Contribution Pool -->
        <div class="bg-slate-900/60 rounded-2xl p-5 border border-white/5 space-y-4">
          <div class="flex items-center justify-between">
            <div>
              <h3 class="text-sm font-bold text-white flex items-center gap-1.5">
                <i data-lucide="piggy-bank" class="w-4 h-4 text-amber-400"></i>
                <span>Group Gift Pool</span>
              </h3>
              <p class="text-xs text-slate-400">Target: $${totalTarget} • Collected: $${totalCollected}</p>
            </div>
            <div class="text-right">
              <span class="text-lg font-black font-display text-amber-400">${progressPct}%</span>
              <span class="text-[10px] text-slate-500 block">Funded</span>
            </div>
          </div>

          <div class="w-full h-3 rounded-full bg-slate-800 overflow-hidden">
            <div class="h-full bg-gradient-to-r from-amber-500 to-rose-500 transition-all duration-500" style="width: ${progressPct}%;"></div>
          </div>

          <div class="flex flex-wrap gap-2 pt-2">
            ${(mission.contributions || []).map(c => `
              <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-slate-800/80 border ${c.paid ? 'border-emerald-500/30 text-emerald-300' : 'border-slate-700 text-slate-400'} text-xs font-medium">
                <span>${c.name}: $${c.amount}</span>
                ${c.paid ? '<i data-lucide="check-circle-2" class="w-3.5 h-3.5 text-emerald-400"></i>' : '<span class="text-[10px] text-amber-400">(Pledged)</span>'}
              </span>
            `).join('')}
          </div>
        </div>

        <!-- Checklist -->
        <div class="space-y-3">
          <h3 class="text-sm font-bold text-white flex items-center gap-1.5">
            <i data-lucide="check-square" class="w-4 h-4 text-brand-400"></i>
            <span>Secret Mission Checklist</span>
          </h3>

          <div class="space-y-2">
            ${(mission.checklist || []).map((t, idx) => `
              <div class="flex items-center justify-between p-3 rounded-xl bg-slate-800/40 border border-white/5 text-xs">
                <label class="flex items-center gap-3 cursor-pointer">
                  <input type="checkbox" ${t.done ? 'checked' : ''} onchange="toggleMissionTask('${mission.id}', ${idx})" class="w-4 h-4 rounded text-brand-600 bg-slate-900 border-white/20">
                  <span class="${t.done ? 'line-through text-slate-500' : 'text-slate-200'} font-medium">${t.task}</span>
                </label>
                <span class="text-[11px] px-2 py-0.5 rounded bg-slate-900 text-slate-400 border border-white/5">
                  Assigned: ${t.assignedTo}
                </span>
              </div>
            `).join('')}
          </div>
        </div>

      </div>
    `;
  }).join('');

  if (window.lucide) lucide.createIcons();
}

// ========================================================
// DISPATCH CENTER & AUDIT LOGS
// ========================================================
function renderDispatchLogs() {
  const container = document.getElementById('dispatchLogsList');
  if (!container) return;

  if (state.logs.length === 0) {
    container.innerHTML = `
      <div class="text-center py-12 text-slate-500 text-sm">
        <i data-lucide="inbox" class="w-10 h-10 mx-auto mb-2 text-slate-600"></i>
        <p class="font-medium text-slate-400">No dispatches logged yet.</p>
        <p class="text-xs text-slate-500 mt-1">Click "Run Check Now" or test a blast on any sibling to populate the audit trail.</p>
      </div>
    `;
    if (window.lucide) lucide.createIcons();
    return;
  }

  container.innerHTML = state.logs.map(log => {
    const recipients = log.recipients_data || [];
    const timeFormatted = new Date(log.timestamp).toLocaleString();

    return `
      <div class="p-4 sm:p-5 rounded-2xl bg-slate-950/50 border border-white/10 space-y-3">
        <div class="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
          <div class="flex items-center gap-2">
            <span class="px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider bg-brand-500/20 text-brand-300 border border-brand-500/30">
              ${(log.event_type || '2_days_before').replace(/_/g, ' ')}
            </span>
            <span class="text-xs text-slate-400">${timeFormatted}</span>
          </div>

          <div class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-bold">
            <i data-lucide="shield-check" class="w-3.5 h-3.5 text-emerald-400"></i>
            <span>EXCLUDED: <strong class="text-white underline decoration-emerald-500">${log.excluded_name}</strong> (100% Unspoiled)</span>
          </div>
        </div>

        <div class="flex flex-col md:flex-row items-start md:items-center justify-between gap-3 text-xs">
          <div>
            <div class="text-slate-300 font-medium">
              Celebrant: <strong class="text-white">${log.celebrant_name}</strong> • ${log.lead_days} Days Before Alert
            </div>
            <div class="text-slate-400 mt-0.5">
              Notified (${log.recipients_count} siblings): 
              ${recipients.map(r => `<span class="text-slate-200 font-semibold">${r.name}</span>`).join(', ') || 'Siblings'}
            </div>
          </div>

          <div class="flex items-center gap-2 shrink-0">
            <button onclick="viewLoggedMessage('${log.id}')" class="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-white/10 transition cursor-pointer">
              <i data-lucide="eye" class="w-3.5 h-3.5"></i>
              <span>View Message</span>
            </button>
          </div>
        </div>
      </div>
    `;
  }).join('');

  if (window.lucide) lucide.createIcons();
}

// ========================================================
// TAB SWITCHING
// ========================================================
function switchTab(tabId) {
  state.currentTab = tabId;

  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.classList.remove('active');
    btn.classList.add('text-slate-400');
  });
  const activeBtn = document.getElementById(`tabBtn-${tabId}`);
  if (activeBtn) {
    activeBtn.classList.add('active');
    activeBtn.classList.remove('text-slate-400');
  }

  document.querySelectorAll('.tab-panel').forEach(panel => {
    panel.classList.add('hidden');
  });
  const activePanel = document.getElementById(`tabContent-${tabId}`);
  if (activePanel) {
    activePanel.classList.remove('hidden');
  }

  if (window.lucide) lucide.createIcons();
}

// ========================================================
// SIBLING CRUD ACTIONS
// ========================================================
function openAddModal() {
  document.getElementById('modalTitle').textContent = 'Add Sibling';
  document.getElementById('siblingForm').reset();
  document.getElementById('formSiblingId').value = '';
  document.getElementById('formAvatar').value = '🎂';
  document.getElementById('formAvatarColor').value = '#6366f1';
  document.getElementById('avatarPreviewBadge').textContent = '🎂';
  document.getElementById('avatarPreviewBadge').style.backgroundColor = '#6366f1';

  const modal = document.getElementById('siblingModal');
  modal.classList.add('modal-open');
}

function closeSiblingModal() {
  const modal = document.getElementById('siblingModal');
  modal.classList.remove('modal-open');
}

function selectEmoji(emoji) {
  document.getElementById('formAvatar').value = emoji;
  document.getElementById('avatarPreviewBadge').textContent = emoji;
}

function editSibling(id) {
  const s = state.siblings.find(x => x.id === id);
  if (!s) return;

  document.getElementById('modalTitle').textContent = `Edit ${s.name}`;
  document.getElementById('formSiblingId').value = s.id;
  document.getElementById('formName').value = s.name;
  document.getElementById('formNickname').value = s.nickname || '';
  document.getElementById('formBirthMonth').value = s.birth_month;
  document.getElementById('formBirthDay').value = s.birth_day;
  document.getElementById('formBirthYear').value = s.birth_year || '';
  document.getElementById('formEmail').value = s.email || '';
  document.getElementById('formPhone').value = s.phone || '';
  document.getElementById('formRole').value = s.role || '';
  document.getElementById('formFavoriteCake').value = s.favorite_cake || '';
  document.getElementById('formGiftIdeas').value = s.gift_ideas || '';
  document.getElementById('formNotes').value = s.notes || '';
  document.getElementById('formAvatar').value = s.avatar || '🎂';
  document.getElementById('formAvatarColor').value = s.avatar_color || '#6366f1';
  document.getElementById('avatarPreviewBadge').textContent = s.avatar || '🎂';
  document.getElementById('avatarPreviewBadge').style.backgroundColor = s.avatar_color || '#6366f1';

  const modal = document.getElementById('siblingModal');
  modal.classList.add('modal-open');
}

async function creatorFetchJson(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      ...getAuthHeaders(),
      ...(options.headers || {})
    }
  });

  const data = await response.json().catch(() => ({}));

  if (response.status === 401) {
    localStorage.removeItem('kinpulse_creator_pin');
    state.isCreator = false;
    renderCreatorPill();
    openPinModal();
    throw new Error(data.error || 'Creator Passcode required.');
  }

  if (!response.ok || !data.success) {
    throw new Error(data.error || 'Request failed');
  }

  return data;
}

async function handleSiblingSubmit(event) {
  event.preventDefault();

  const id = document.getElementById('formSiblingId').value;
  const payload = {
    name: document.getElementById('formName').value.trim(),
    nickname: document.getElementById('formNickname').value.trim(),
    birth_month: parseInt(document.getElementById('formBirthMonth').value, 10),
    birth_day: parseInt(document.getElementById('formBirthDay').value, 10),
    birth_year: document.getElementById('formBirthYear').value ? parseInt(document.getElementById('formBirthYear').value, 10) : null,
    email: document.getElementById('formEmail').value.trim(),
    phone: document.getElementById('formPhone').value.trim(),
    role: document.getElementById('formRole').value.trim(),
    avatar: document.getElementById('formAvatar').value,
    avatar_color: document.getElementById('formAvatarColor').value,
    favorite_cake: document.getElementById('formFavoriteCake').value.trim(),
    gift_ideas: document.getElementById('formGiftIdeas').value.trim(),
    notes: document.getElementById('formNotes').value.trim()
  };

  try {
    if (state.isOfflineMode) {
      if (id) {
        const idx = state.siblings.findIndex(s => s.id === id);
        if (idx !== -1) state.siblings[idx] = { ...state.siblings[idx], ...payload };
      } else {
        const newId = 'sibling-' + Date.now();
        state.siblings.push({ id: newId, ...payload, is_active: 1 });
      }
      localStorage.setItem('kinpulse_siblings', JSON.stringify(state.siblings));
    } else {
      const url = id ? `${API_BASE}/api/siblings/${id}` : `${API_BASE}/api/siblings`;
      const method = id ? 'PUT' : 'POST';
      await creatorFetchJson(url, {
        method,
        body: JSON.stringify(payload)
      });
    }

    closeSiblingModal();
    showToast(id ? 'Sibling updated successfully!' : 'Sibling added to circle!', 'success');
    await loadAllData();
    triggerConfetti();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function deleteSibling(id, providedName) {
  const sibling = state.siblings.find(s => s.id === id);
  const name = providedName || sibling?.name || 'this sibling';
  if (!confirm(`Are you sure you want to remove ${name} from your sibling circle?`)) return;

  try {
    if (state.isOfflineMode) {
      state.siblings = state.siblings.filter(s => s.id !== id);
      localStorage.setItem('kinpulse_siblings', JSON.stringify(state.siblings));
    } else {
      await creatorFetchJson(`${API_BASE}/api/siblings/${id}`, {
        method: 'DELETE'
      });
    }

    showToast(`${name} was removed`, 'info');
    await loadAllData();
  } catch (err) {
    showToast(err.message || 'Failed to delete', 'error');
  }
}

// ========================================================
// TEST BLAST & EVALUATION ACTIONS
// ========================================================
async function triggerTestBlast(celebrantId) {
  const celebrant = state.siblings.find(s => s.id === celebrantId);
  const celebrantName = celebrant ? celebrant.name : 'Celebrant';

  try {
    showToast(`Evaluating 2-day stealth blast for ${celebrantName}...`, 'info');

    if (state.isOfflineMode) {
      const recipients = state.siblings.filter(s => s.id !== celebrantId && s.is_active);
      const days = 2;
      const smsText = `🚨 SIBLING SECRET ALERT: ${celebrant.name}'s birthday is in 2 days (${celebrant.formattedDate})! 🤫 Shh... ${celebrant.name} is EXCLUDED from this alert. Remember to coordinate gifts/wishes! Secret notes: Cake: ${celebrant.favorite_cake || 'Surprise'} | Gifts: ${celebrant.gift_ideas || 'Check with siblings'}`;
      
      const newLog = {
        id: 'log-' + Date.now(),
        celebrant_id: celebrant.id,
        celebrant_name: celebrant.name,
        event_type: 'manual_test_blast',
        lead_days: days,
        birthday_date: celebrant.nextBirthdayDate,
        timestamp: new Date().toISOString(),
        excluded_id: celebrant.id,
        excluded_name: celebrant.name,
        recipients_count: recipients.length,
        recipients_data: recipients,
        channels: 'email,sms,whatsapp',
        status: 'simulated',
        message_email_html: '',
        message_sms_text: smsText
      };

      state.logs.unshift(newLog);
      localStorage.setItem('kinpulse_logs', JSON.stringify(state.logs));

      triggerConfetti();
      showToast(`🎉 Secret blast simulated! ${recipients.length} siblings alerted. ${celebrant.name} safely excluded.`, 'success');
      openMessageViewer({ celebrant, excluded: celebrant, recipients, smsText });
      await loadAllData();
      return;
    }

    const res = await fetch(`${API_BASE}/api/alerts/test-blast`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ celebrantId, days: 2 })
    }).then(r => r.json());

    if (res.success) {
      triggerConfetti();
      showToast(`🎉 Secret blast simulated! ${res.recipientsCount} siblings alerted. ${res.excluded.name} safely excluded.`, 'success');
      openMessageViewer(res);
      await loadAllData();
    } else {
      showToast(res.error || 'Failed to trigger blast', 'error');
    }
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function triggerQuickEvaluation() {
  try {
    showToast('Scanning all siblings for 2-day birthday rules...', 'info');

    if (state.isOfflineMode) {
      const active2Days = state.siblings.filter(s => s.daysUntil === 2);
      if (active2Days.length > 0) {
        triggerConfetti();
        showToast(`Found ${active2Days.length} active 2-day alert(s)! Secret circle alerted.`, 'success');
      } else {
        showToast('Check complete: No sibling birthdays are exactly 2 days away today. Use Time Machine to test other dates!', 'info');
      }
      return;
    }

    const res = await fetch(`${API_BASE}/api/alerts/evaluate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({})
    }).then(r => r.json());

    if (res.success) {
      if (res.matchesCount > 0) {
        triggerConfetti();
        showToast(`Found ${res.matchesCount} active 2-day alerts! Secret circle notified.`, 'success');
      } else {
        showToast('Check complete: No sibling birthdays are exactly 2 days away today. Use Time Machine to test other dates!', 'info');
      }
      await loadAllData();
    }
  } catch (err) {
    showToast(err.message, 'error');
  }
}

// ========================================================
// TIME MACHINE & SIMULATION SANDBOX
// ========================================================
function openSimulationModal() {
  const modal = document.getElementById('simulationModal');
  modal.classList.add('modal-open');
}

function closeSimulationModal() {
  const modal = document.getElementById('simulationModal');
  modal.classList.remove('modal-open');
}

// Quick jump to test 2 days before any specific sibling
function jumpSimulationTo(siblingName) {
  const sibling = state.siblings.find(s => s.name.toLowerCase().includes(siblingName.toLowerCase()));
  if (!sibling) return;

  const currentYear = new Date().getFullYear();
  const bday = new Date(currentYear, sibling.birth_month - 1, sibling.birth_day);
  bday.setDate(bday.getDate() - 2);

  const yyyy = bday.getFullYear();
  const mm = String(bday.getMonth() + 1).padStart(2, '0');
  const dd = String(bday.getDate()).padStart(2, '0');

  const simInput = document.getElementById('simDateInput');
  if (simInput) {
    simInput.value = `${yyyy}-${mm}-${dd}`;
    runSimulationEvaluation();
  }
}

async function runSimulationEvaluation() {
  const simDate = document.getElementById('simDateInput').value;
  if (!simDate) {
    showToast('Please pick a date to simulate', 'error');
    return;
  }

  const resultsContainer = document.getElementById('simulationResults');
  resultsContainer.innerHTML = `<div class="text-center py-6 text-slate-400">Simulating evaluation for ${simDate}...</div>`;

  try {
    const simRef = new Date(simDate);
    simRef.setHours(0, 0, 0, 0);

    const matches = [];
    for (const s of state.siblings) {
      const details = calcDetails(s, simRef);
      if (details.daysUntil === 2) {
        const recipients = state.siblings.filter(x => x.id !== s.id && x.is_active);
        matches.push({
          celebrant: s,
          details,
          daysUntil: 2,
          excluded: { id: s.id, name: s.name },
          recipientsCount: recipients.length,
          recipients
        });
      }
    }

    if (matches.length === 0) {
      resultsContainer.innerHTML = `
        <div class="p-6 rounded-2xl bg-slate-900 border border-white/10 text-center">
          <span class="text-3xl block mb-2">📅</span>
          <h4 class="text-sm font-bold text-white">No 2-Day Alerts on ${simDate}</h4>
          <p class="text-xs text-slate-400 mt-1">None of your siblings' birthdays fall 2 days after this date.</p>
          <div class="flex flex-wrap justify-center gap-2 mt-4">
            <button onclick="jumpSimulationTo('Maya')" class="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-amber-300 font-semibold border border-white/10">
              Jump to Maya's 2-Day Alert
            </button>
            <button onclick="jumpSimulationTo('Marcus')" class="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-indigo-300 font-semibold border border-white/10">
              Jump to Marcus's 2-Day Alert
            </button>
          </div>
        </div>
      `;
    } else {
      triggerConfetti();
      resultsContainer.innerHTML = `
        <div class="space-y-4">
          <div class="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-bold">
            🎉 MATCH FOUND: ${matches.length} stealth alert(s) active on simulated date ${simDate}!
          </div>
          ${matches.map(r => `
            <div class="p-5 rounded-2xl bg-slate-900 border border-white/10 space-y-3">
              <div class="flex items-center justify-between">
                <div class="flex items-center gap-2">
                  <span class="text-2xl">${r.celebrant.avatar}</span>
                  <div>
                    <div class="text-sm font-bold text-white">${r.celebrant.name}</div>
                    <div class="text-xs text-slate-400">Birthday: ${r.details.formattedDate} (in ${r.daysUntil} days)</div>
                  </div>
                </div>
                <span class="px-2.5 py-1 rounded-full text-xs font-bold bg-rose-500/20 text-rose-300 border border-rose-500/30">
                  EXCLUDED: ${r.excluded.name}
                </span>
              </div>

              <div class="text-xs text-slate-300">
                <strong>Notified Siblings (${r.recipientsCount}):</strong>
                ${r.recipients.map(s => s.name).join(', ')}
              </div>

              <div class="flex justify-end gap-2 pt-2">
                <button onclick="previewCelebrantAlert('${r.celebrant.id}')" class="px-3 py-1.5 rounded-lg bg-brand-600 hover:bg-brand-500 text-white text-xs font-bold transition">
                  Inspect Generated Alert
                </button>
              </div>
            </div>
          `).join('')}
        </div>
      `;
    }
  } catch (err) {
    resultsContainer.innerHTML = `<div class="text-red-400 text-xs">${err.message}</div>`;
  }
}

// ========================================================
// LIVE MESSAGE VIEWER (EMAIL & SMS MOCKUP)
// ========================================================
function previewCelebrantAlert(celebrantId) {
  const celebrant = state.siblings.find(s => s.id === celebrantId);
  if (!celebrant) return;

  const recipients = state.siblings.filter(s => s.id !== celebrant.id && s.is_active);

  const data = {
    celebrant,
    excluded: { id: celebrant.id, name: celebrant.name },
    recipients,
    smsText: `🚨 SIBLING SECRET ALERT: ${celebrant.name}'s birthday is in 2 days (${celebrant.formattedDate})! 🤫 Shh... ${celebrant.name} is EXCLUDED from this alert. Remember to coordinate gifts/wishes! Secret notes: Cake: ${celebrant.favorite_cake || 'Surprise'} | Gifts: ${celebrant.gift_ideas || 'Check with siblings'}`,
    emailHtml: `<!-- Dynamic -->`
  };

  openMessageViewer(data);
}

function viewLoggedMessage(logId) {
  const log = state.logs.find(l => l.id === logId);
  if (!log) return;

  const data = {
    celebrant: { name: log.celebrant_name },
    excluded: { name: log.excluded_name },
    recipients: log.recipients_data || [],
    emailHtml: log.message_email_html,
    smsText: log.message_sms_text
  };

  openMessageViewer(data);
}

function openMessageViewer(data) {
  state.currentPreviewData = data;

  const celebrantName = data.celebrant?.name || 'Celebrant';
  const recipientsNames = (data.recipients || []).map(r => r.name).join(', ') || 'Active Siblings';

  document.getElementById('previewExclusionNotice').innerHTML = `
    🛡️ Notice: <strong class="text-rose-400">${data.excluded?.name || celebrantName}</strong> is strictly <strong>EXCLUDED</strong> from receiving this notification!
  `;

  document.getElementById('previewEmailRecipients').innerHTML = `<strong class="text-slate-200">To:</strong> ${recipientsNames}`;
  document.getElementById('previewEmailSubject').innerHTML = `<strong class="text-slate-200">Subject:</strong> 🤫 Secret Sibling Alert: ${celebrantName}'s birthday is in 2 days!`;

  const htmlContainer = document.getElementById('emailHtmlFrame');
  if (data.emailHtml && data.emailHtml.length > 50) {
    htmlContainer.innerHTML = data.emailHtml;
  } else {
    htmlContainer.innerHTML = `
      <div style="background:#131b2e; padding: 24px; border-radius: 16px; color: #fff; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
        <div style="background:linear-gradient(135deg, #1e1b4b, #4338ca); padding: 20px; border-radius: 12px; text-align: center; margin-bottom: 20px;">
          <div style="font-size: 36px; margin-bottom: 8px;">${data.celebrant?.avatar || '🎂'}</div>
          <h2 style="margin: 0; color: #fff; font-size: 20px;">🤫 Sibling Secret Alert</h2>
          <p style="margin: 4px 0 0; color: #cbd5e1; font-size: 13px;">${celebrantName}'s birthday is in 2 days (${data.celebrant?.formattedDate || 'Upcoming'})!</p>
        </div>
        <div style="background:rgba(239,68,68,0.15); border:1px solid rgba(239,68,68,0.4); padding:12px; border-radius:8px; margin-bottom: 16px;">
          <strong style="color: #f87171; font-size: 11px; text-transform: uppercase;">🔒 STRICT CONSPIRACY DIRECTIVE</strong>
          <p style="margin: 4px 0 0; color: #fca5a5; font-size: 12px;"><strong>${celebrantName}</strong> was automatically excluded from this alert. Do not mention this in the family group!</p>
        </div>
        <div style="background:#1e293b; padding: 14px; border-radius: 8px; margin-bottom: 12px; font-size: 13px;">
          <div style="color: #94a3b8; font-size: 11px; text-transform: uppercase; font-weight: bold; margin-bottom: 6px;">Celebrant Intel</div>
          <div><strong style="color: #cbd5e1;">Favorite Cake:</strong> ${data.celebrant?.favorite_cake || 'Surprise flavor'}</div>
          <div style="margin-top: 4px;"><strong style="color: #cbd5e1;">Gift Wishlist:</strong> ${data.celebrant?.gift_ideas || 'Check with siblings'}</div>
        </div>
      </div>
    `;
  }

  const smsBubble = document.getElementById('smsMessageBubble');
  smsBubble.textContent = data.smsText || 'No SMS text available.';

  const whatsAppBtn = document.getElementById('openWhatsAppBtn');
  const encodedMsg = encodeURIComponent(data.smsText || '');
  whatsAppBtn.href = `https://api.whatsapp.com/send?text=${encodedMsg}`;

  switchPreviewMode('email');

  const modal = document.getElementById('messageViewerModal');
  modal.classList.add('modal-open');
}

function closeMessageViewerModal() {
  const modal = document.getElementById('messageViewerModal');
  modal.classList.remove('modal-open');
}

function switchPreviewMode(mode) {
  const emailBtn = document.getElementById('previewMode-email');
  const smsBtn = document.getElementById('previewMode-sms');
  const emailContainer = document.getElementById('previewEmailContainer');
  const smsContainer = document.getElementById('previewSmsContainer');

  if (mode === 'email') {
    emailBtn.classList.add('bg-brand-600', 'text-white');
    emailBtn.classList.remove('text-slate-400');
    smsBtn.classList.remove('bg-brand-600', 'text-white');
    smsBtn.classList.add('text-slate-400');

    emailContainer.classList.remove('hidden');
    smsContainer.classList.add('hidden');
  } else {
    smsBtn.classList.add('bg-brand-600', 'text-white');
    smsBtn.classList.remove('text-slate-400');
    emailBtn.classList.remove('bg-brand-600', 'text-white');
    emailBtn.classList.add('text-slate-400');

    smsContainer.classList.remove('hidden');
    emailContainer.classList.add('hidden');
  }
}

function copyCurrentPreviewText() {
  const text = state.currentPreviewData?.smsText || '';
  navigator.clipboard.writeText(text).then(() => {
    const label = document.getElementById('copyBtnLabel');
    label.textContent = 'Copied!';
    setTimeout(() => { label.textContent = 'Copy Message'; }, 2000);
    showToast('Secret alert message copied to clipboard!', 'success');
  });
}

function openWhatsAppShare(celebrantId) {
  const celebrant = state.siblings.find(s => s.id === celebrantId);
  if (!celebrant) return;

  const msg = `🚨 SIBLING SECRET ALERT: ${celebrant.name}'s birthday is in 2 days (${celebrant.formattedDate})! 🤫 Shh... ${celebrant.name} cannot see this! Remember to chip in for gifts or arrange birthday calls. Secret wishlist: ${celebrant.gift_ideas || 'Check KinPulse'}`;
  window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(msg)}`, '_blank');
}

// ========================================================
// SETTINGS
// ========================================================
function populateSettingsForm() {
  const s = state.settings;
  if (!s) return;

  if (document.getElementById('settingLeadDays')) document.getElementById('settingLeadDays').value = s.leadDays || '2';
  if (document.getElementById('settingCheckHour')) document.getElementById('settingCheckHour').value = s.checkHour || '9';
  if (document.getElementById('settingAlsoAlertOnDay')) document.getElementById('settingAlsoAlertOnDay').value = s.alsoAlertOnDay || '1';
  if (document.getElementById('settingSimulatedDelivery')) document.getElementById('settingSimulatedDelivery').checked = s.simulatedDelivery !== '0';
  if (document.getElementById('settingEmailProvider')) document.getElementById('settingEmailProvider').value = s.emailProvider || 'simulated';
  if (document.getElementById('settingResendApiKey')) document.getElementById('settingResendApiKey').value = s.resendApiKey || '';
  if (document.getElementById('settingTwilioSid')) document.getElementById('settingTwilioSid').value = s.twilioAccountSid || '';
  if (document.getElementById('settingTwilioToken')) document.getElementById('settingTwilioToken').value = s.twilioAuthToken || '';
}

async function saveScheduleSettings() {
  const payload = {
    leadDays: document.getElementById('settingLeadDays').value,
    checkHour: document.getElementById('settingCheckHour').value,
    alsoAlertOnDay: document.getElementById('settingAlsoAlertOnDay').value
  };

  try {
    if (!state.isOfflineMode) {
      await creatorFetchJson(`${API_BASE}/api/settings`, {
        method: 'PUT',
        body: JSON.stringify(payload)
      });
    }
    showToast('Timing rules saved!', 'success');
    await loadAllData();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function saveGatewaySettings() {
  const payload = {
    simulatedDelivery: document.getElementById('settingSimulatedDelivery').checked ? '1' : '0',
    emailProvider: document.getElementById('settingEmailProvider').value,
    resendApiKey: document.getElementById('settingResendApiKey').value.trim(),
    twilioAccountSid: document.getElementById('settingTwilioSid').value.trim(),
    twilioAuthToken: document.getElementById('settingTwilioToken').value.trim()
  };

  try {
    if (!state.isOfflineMode) {
      await creatorFetchJson(`${API_BASE}/api/settings`, {
        method: 'PUT',
        body: JSON.stringify(payload)
      });
    }
    showToast('Gateway configuration saved!', 'success');
    await loadAllData();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function clearLogs() {
  if (!confirm('Clear all notification audit logs?')) return;
  try {
    if (state.isOfflineMode) {
      state.logs = [];
      localStorage.setItem('kinpulse_logs', JSON.stringify([]));
    } else {
      await creatorFetchJson(`${API_BASE}/api/logs`, {
        method: 'DELETE'
      });
    }
    showToast('Logs cleared', 'info');
    await loadAllData();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function resetSampleFamily() {
  if (!confirm('Reset to the sample family (with Maya 2 days away for instant testing)?')) return;
  try {
    if (state.isOfflineMode) {
      state.siblings = getInitialSeedData();
      localStorage.setItem('kinpulse_siblings', JSON.stringify(state.siblings));
      state.logs = [];
      localStorage.setItem('kinpulse_logs', JSON.stringify([]));
    } else {
      await creatorFetchJson(`${API_BASE}/api/reset-samples`, {
        method: 'POST'
      });
    }
    triggerConfetti();
    showToast('Sample family restored! Maya is in 2 days.', 'success');
    await loadAllData();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function toggleMissionTask(missionId, taskIdx) {
  const mission = state.missions.find(m => m.id === missionId);
  if (!mission || !mission.checklist[taskIdx]) return;

  mission.checklist[taskIdx].done = !mission.checklist[taskIdx].done;

  try {
    if (state.isOfflineMode) {
      localStorage.setItem('kinpulse_missions', JSON.stringify(state.missions));
    } else {
      await fetch(`${API_BASE}/api/missions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: mission.id,
          celebrant_id: mission.celebrant_id,
          gift_target_amount: mission.gift_target_amount,
          gift_title: mission.gift_title,
          checklist: mission.checklist,
          contributions: mission.contributions,
          status: mission.status
        })
      });
    }
    renderMissions();
  } catch (err) {
    console.error('Failed to update task:', err);
  }
}

// ========================================================
// THEME & TOASTS & CONFETTI
// ========================================================
function toggleTheme() {
  state.isDarkMode = !state.isDarkMode;
  const html = document.documentElement;
  if (state.isDarkMode) {
    html.classList.add('dark');
    html.classList.remove('light');
  } else {
    html.classList.remove('dark');
    html.classList.add('light');
  }
}

function showToast(message, type = 'info') {
  const container = document.getElementById('toastContainer');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = `pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-2xl shadow-2xl border text-xs font-semibold transform transition-all duration-300 translate-y-4 opacity-0 ${
    type === 'success' ? 'bg-emerald-950/90 border-emerald-500/40 text-emerald-200' :
    type === 'error' ? 'bg-rose-950/90 border-rose-500/40 text-rose-200' :
    'bg-slate-900/90 border-white/15 text-slate-200'
  }`;

  const iconName = type === 'success' ? 'check-circle' : type === 'error' ? 'alert-triangle' : 'info';
  toast.innerHTML = `
    <i data-lucide="${iconName}" class="w-4 h-4 shrink-0"></i>
    <span>${message}</span>
  `;

  container.appendChild(toast);
  if (window.lucide) lucide.createIcons();

  requestAnimationFrame(() => {
    toast.classList.remove('translate-y-4', 'opacity-0');
  });

  setTimeout(() => {
    toast.classList.add('translate-y-4', 'opacity-0');
    setTimeout(() => toast.remove(), 300);
  }, 4000);
}

function triggerConfetti() {
  if (typeof confetti === 'function') {
    confetti({
      particleCount: 80,
      spread: 70,
      origin: { y: 0.6 },
      colors: ['#6366f1', '#f59e0b', '#ec4899', '#10b981']
    });
  }
}

// ========================================================
// CREATOR PASSCODE & ACCESS CONTROL
// ========================================================
function renderCreatorPill() {
  const pillContainer = document.getElementById('creatorModePill');
  const statusBadge = document.getElementById('creatorStatusBadge');

  if (pillContainer) {
    if (state.isCreator) {
      pillContainer.innerHTML = `
        <button type="button" onclick="lockCreatorMode()" class="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-300 transition cursor-pointer font-semibold" title="Creator mode unlocked — click to lock">
          <i data-lucide="unlock" class="w-3.5 h-3.5 text-emerald-400"></i>
          <span>Creator Mode</span>
        </button>
      `;
    } else {
      pillContainer.innerHTML = `
        <button type="button" onclick="openPinModal()" class="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-800/80 hover:bg-slate-700/80 border border-white/10 text-slate-300 hover:text-white transition cursor-pointer font-medium" title="Unlock Creator Mode to add, edit, or delete siblings">
          <i data-lucide="lock" class="w-3.5 h-3.5 text-amber-400"></i>
          <span>Unlock Creator</span>
        </button>
      `;
    }
  }

  if (statusBadge) {
    if (state.isCreator) {
      statusBadge.className = 'px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30';
      statusBadge.textContent = '🔓 Unlocked (Creator)';
    } else {
      statusBadge.className = 'px-2.5 py-1 rounded-full text-xs font-bold bg-slate-800 text-slate-400 border border-white/10';
      statusBadge.textContent = '🔒 Locked (View Only)';
    }
  }

  if (window.lucide) lucide.createIcons();
}

function requireCreator(callback) {
  if (typeof callback !== 'function') return;

  if (state.isCreator) {
    callback();
    return;
  }

  pendingCreatorCallback = callback;
  openPinModal();
}

function openPinModal() {
  const modal = document.getElementById('creatorPinModal');
  const input = document.getElementById('creatorPinInput');
  const errEl = document.getElementById('pinErrorMessage');

  if (errEl) errEl.classList.add('hidden');
  if (input) {
    input.value = '';
    setTimeout(() => input.focus(), 50);
  }
  if (modal) modal.classList.add('modal-open');
}

function closePinModal(clearPending = true) {
  const modal = document.getElementById('creatorPinModal');
  if (modal) modal.classList.remove('modal-open');
  if (clearPending) pendingCreatorCallback = null;
}

function lockCreatorMode() {
  localStorage.removeItem('kinpulse_creator_pin');
  state.isCreator = false;
  pendingCreatorCallback = null;
  renderCreatorPill();
  showToast('Creator Mode locked (View-only mode active).', 'info');
}

async function handlePinSubmit(event) {
  event.preventDefault();

  const input = document.getElementById('creatorPinInput');
  const errEl = document.getElementById('pinErrorMessage');
  const pin = input ? input.value.trim() : '';

  if (!pin) {
    if (errEl) {
      errEl.textContent = 'Please enter your creator passcode';
      errEl.classList.remove('hidden');
    }
    return;
  }

  try {
    let valid = false;

    if (state.isOfflineMode) {
      const localPin = localStorage.getItem('kinpulse_offline_pin') || '7777';
      valid = pin === localPin;
    } else {
      const res = await fetch(`${API_BASE}/api/auth/verify-pin`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin })
      }).then(r => r.json());
      valid = !!(res.success && res.valid);
    }

    if (!valid) {
      if (errEl) {
        errEl.textContent = 'Incorrect passcode. Please try again.';
        errEl.classList.remove('hidden');
      }
      if (input) {
        input.select();
        input.focus();
      }
      return;
    }

    localStorage.setItem('kinpulse_creator_pin', pin);
    state.isCreator = true;

    const cb = pendingCreatorCallback;
    closePinModal(true);
    renderCreatorPill();
    showToast('Creator Mode unlocked!', 'success');

    // Refresh settings silently so creator-only fields are populated
    loadAllData().catch(() => {});

    if (typeof cb === 'function') {
      cb();
    }
  } catch (err) {
    if (errEl) {
      errEl.textContent = err.message || 'Unable to verify passcode';
      errEl.classList.remove('hidden');
    }
  }
}

async function handlePasscodeChange() {
  if (!state.isCreator) {
    requireCreator(handlePasscodeChange);
    return;
  }

  const input = document.getElementById('newPasscodeInput');
  const newPin = input ? input.value.trim() : '';

  if (newPin.length < 4) {
    showToast('New passcode must be at least 4 characters.', 'error');
    return;
  }

  try {
    if (state.isOfflineMode) {
      localStorage.setItem('kinpulse_offline_pin', newPin);
      localStorage.setItem('kinpulse_creator_pin', newPin);
    } else {
      await creatorFetchJson(`${API_BASE}/api/auth/change-pin`, {
        method: 'PUT',
        body: JSON.stringify({ newPin })
      });
      localStorage.setItem('kinpulse_creator_pin', newPin);
    }

    if (input) input.value = '';
    showToast('Creator Passcode updated successfully!', 'success');
  } catch (err) {
    showToast(err.message || 'Failed to update passcode', 'error');
  }
}
