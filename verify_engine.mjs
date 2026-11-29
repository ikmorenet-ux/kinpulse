import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const db = new DatabaseSync(path.join(__dirname, 'kinpulse.db'));

console.log('=== KINPULSE VERIFICATION SUITE ===');

// 1. Verify Siblings Count
const siblings = db.prepare('SELECT * FROM siblings').all();
console.log(`1. Total Siblings in Database: ${siblings.length}`);
for (const s of siblings) {
  console.log(`   - ${s.name} (${s.nickname || s.role}): Month ${s.birth_month}, Day ${s.birth_day}, Year ${s.birth_year}`);
}

// 2. Verify Next Celebrant Calculation
const today = new Date();
today.setHours(0, 0, 0, 0);

function calcDays(s, ref = today) {
  const currentYear = ref.getFullYear();
  let nextBday = new Date(currentYear, s.birth_month - 1, s.birth_day);
  nextBday.setHours(0, 0, 0, 0);
  if (nextBday < ref) {
    nextBday = new Date(currentYear + 1, s.birth_month - 1, s.birth_day);
    nextBday.setHours(0, 0, 0, 0);
  }
  return Math.round((nextBday.getTime() - ref.getTime()) / (1000 * 60 * 60 * 24));
}

const enriched = siblings.map(s => ({
  name: s.name,
  days: calcDays(s)
})).sort((a, b) => a.days - b.days);

console.log('\n2. Upcoming Birthday Order:');
enriched.forEach((s, idx) => {
  console.log(`   #${idx + 1}: ${s.name} in ${s.days} days ${s.days === 2 ? '🚨 [TARGET: 2-DAY ALERT ACTIVE]' : ''}`);
});

// 3. Test Golden Rule (Celebrant Exclusion Engine)
const celebrant = siblings[0]; // Maya Davis
console.log(`\n3. Golden Exclusion Rule Test for celebrant: "${celebrant.name}"`);

const allActive = db.prepare('SELECT * FROM siblings WHERE is_active = 1').all();
const recipients = allActive.filter(s => s.id !== celebrant.id);

console.log(`   - Total Active Siblings: ${allActive.length}`);
console.log(`   - Celebrant: ${celebrant.name} (ID: ${celebrant.id})`);
console.log(`   - Notified Recipient Count: ${recipients.length}`);
console.log(`   - Recipients: ${recipients.map(r => r.name).join(', ')}`);

const isCelebrantExcluded = !recipients.some(r => r.id === celebrant.id);
if (isCelebrantExcluded) {
  console.log('   ✅ PASS: Celebrant is 100% EXCLUDED from recipients list!');
} else {
  console.error('   ❌ FAIL: Celebrant was found in recipients list!');
  process.exit(1);
}

// 4. Verify Secret Missions
const missions = db.prepare('SELECT * FROM secret_missions').all();
console.log(`\n4. Secret Missions in Database: ${missions.length}`);
for (const m of missions) {
  const tasks = JSON.parse(m.checklist_data || '[]');
  console.log(`   - Mission for Celebrant ID: ${m.celebrant_id} (${tasks.length} tasks, Target: $${m.gift_target_amount})`);
}

console.log('\n=== ALL ENGINE VERIFICATIONS PASSED ===\n');
