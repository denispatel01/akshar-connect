// ===========================================================================
// Akshar Connect — Devotee Schema (single source of truth for the data model)
// ---------------------------------------------------------------------------
// Defines every devotee field (grouped into sections), the option lists, and
// the normalize/serialize helpers that bridge the app (tags as an array) and
// the Google Sheet backend (tags as one pipe-delimited text column).
// ===========================================================================

import { TAG_KEYS, isValidTag, collapseExclusiveTags } from './tagCatalog.js';

export const TAGS_DELIMITER = '|';

// ---- Option lists ----------------------------------------------------------
export const AREAS = ['Nebula', 'Ganganagar', 'Rama', 'Vaishnodevi', 'BR Park', 'Sundarvan', 'Palanpur', 'Adajan'];
export const GENDERS = ['Male', 'Female'];
export const QUALIFICATIONS = ['10th', '12th', 'Diploma', 'ITI', 'Bachelor', 'Master', 'Ph.D', 'Course', 'Other'];
export const EDUCATION_STATUS = ['Pursuing', 'Completed'];
export const PROFESSIONS = ['Job', 'Business', 'Retired', 'Homemaker', 'Student'];
export const MARITAL_STATUS = ['Single', 'Married', 'Engaged'];
export const RELATIONS = ['Self', 'Head', 'Father', 'Mother', 'Son', 'Daughter', 'Brother', 'Sister', 'Spouse', 'Wife', 'Other'];
export const YUVAK_TYPES = ['Yuvak', 'Ambrish', 'Vadil', 'Bal'];
// School grades for Bal (children) — from pre-primary up to Grade 12 (#111).
export const GRADES = [
  'Nursery', 'Jr. KG', 'Sr. KG',
  'Grade 1', 'Grade 2', 'Grade 3', 'Grade 4', 'Grade 5', 'Grade 6',
  'Grade 7', 'Grade 8', 'Grade 9', 'Grade 10', 'Grade 11', 'Grade 12',
];

// Academic-year grade auto-advance (#138/#139). A grade is recorded on a date
// (`gradeAsOf`); the academic year runs 1 June – 31 March, so a student moves up
// one grade each 1 June. Count the June-1 boundaries strictly after the recorded
// date up to today to compute how many grades to advance.
function academicAdvances_(fromISO, now = new Date()) {
  const from = new Date(fromISO);
  if (!fromISO || isNaN(from.getTime())) return 0;
  let count = 0;
  for (let y = from.getFullYear(); y <= now.getFullYear(); y++) {
    const jun1 = new Date(y, 5, 1); // month index 5 = June
    if (jun1 > from && jun1 <= now) count++;
  }
  return count;
}
// Current grade label given the recorded grade + the date it was recorded.
// Non–numbered grades (Nursery/KG) advance through the list too; caps at Grade 12.
export function currentGrade(grade, gradeAsOf) {
  if (!grade) return '';
  const adv = academicAdvances_(gradeAsOf);
  if (!adv) return grade;
  const idx = GRADES.indexOf(grade);
  if (idx < 0) return grade; // unknown value — leave as-is
  return GRADES[Math.min(GRADES.length - 1, idx + adv)];
}
// Display string: the RECORDED grade with the date it was recorded, e.g.
// "Grade 10 (as on 05-10-2025)". We deliberately show the recorded grade (not an
// auto-advanced one) — the "as on" date tells the reader it may since have moved
// up (academic year runs 1 June – 31 March, so Grade 10 on 05-10-2025 is Grade 11
// from 1 June 2026). Date is dd-mm-yyyy. Falls back to the raw grade.
export function gradeDisplay(grade, gradeAsOf) {
  if (!grade) return '';
  const asOf = gradeAsOf ? (() => {
    const d = new Date(gradeAsOf); if (isNaN(d.getTime())) return '';
    return `${String(d.getDate()).padStart(2, '0')}-${String(d.getMonth() + 1).padStart(2, '0')}-${d.getFullYear()}`;
  })() : '';
  return asOf ? `${grade} (as on ${asOf})` : grade;
}
/** Primary = head of family; Family = other member linked to that family ID. */
export const FAMILY_RECORD_TYPES = ['Primary', 'Family'];
export const STATUSES = ['Active', 'Inactive', 'Moved', 'Deceased'];

export function formatFamilyRecordType(value) {
  if (!value) return '';
  if (value === 'Primary') return 'Primary member (head of family)';
  if (value === 'Family') return 'Other family member';
  return value;
}

/** Short line for profile header — e.g. "Digesh is the primary member (head of family)". */
export function formatFamilyMembershipContext(devoteeName, type) {
  if (!type) return '';
  const first = String(devoteeName || 'This devotee').trim().split(/\s+/)[0] || 'This devotee';
  if (type === 'Primary') return `${first} is the primary member (head of family)`;
  if (type === 'Family') return `${first} is a member of a linked family`;
  return formatFamilyRecordType(type);
}
export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'];

// ---- Field sections --------------------------------------------------------
// type: text | tel | email | date | number | select | textarea | tags | derived
// isNew: added in the Devotee Management module (for the plan / migration notes)
export const DEVOTEE_SECTIONS = [
  {
    key: 'identity', label: 'Identity',
    fields: [
      { key: 'firstName',  label: 'First Name',  type: 'text' },
      { key: 'middleName', label: 'Middle Name', type: 'text' },
      { key: 'lastName',   label: 'Last Name',   type: 'text' },
      { key: 'gender',     label: 'Gender',      type: 'select', options: GENDERS },
      { key: 'dob',        label: 'Date of Birth', type: 'date' },
      { key: 'age',        label: 'Age',         type: 'derived' },
      { key: 'bloodGroup', label: 'Blood Group', type: 'select', options: BLOOD_GROUPS },
      { key: 'maritalStatus', label: 'Marital Status', type: 'select', options: MARITAL_STATUS },
      { key: 'anniversary',   label: 'Anniversary',    type: 'date' },
      { key: 'photo',      label: 'Photo URL',   type: 'text', isNew: true },
    ],
  },
  {
    key: 'contact', label: 'Contact',
    fields: [
      { key: 'mobile',          label: 'Mobile',          type: 'tel' },
      { key: 'whatsapp',        label: 'WhatsApp',        type: 'tel' },
      { key: 'email',           label: 'Email',           type: 'email' },
      { key: 'address',         label: 'Address',         type: 'textarea' },
      { key: 'area',            label: 'Area',            type: 'select', options: AREAS },
      { key: 'areaRoute',       label: 'Area Route No.',  type: 'number', isNew: true, help: 'Pickup / padhramani order within the area.' },
    ],
  },
  {
    key: 'education', label: 'Education',
    fields: [
      { key: 'qualification',   label: 'Qualification',   type: 'select', options: QUALIFICATIONS, isNew: true },
      { key: 'grade',           label: 'Grade / Standard', type: 'text', isNew: true, help: 'School class or current year, e.g. 8th std, FY B.Com' },
      { key: 'education',       label: 'Education / Stream', type: 'text', help: 'e.g. M.Tech Computer, B.Tech Electrical' },
      { key: 'educationStatus', label: 'Education Status', type: 'select', options: EDUCATION_STATUS, isNew: true },
      { key: 'school',          label: 'School / College', type: 'text', isNew: true },
    ],
  },
  {
    key: 'profession', label: 'Profession',
    fields: [
      { key: 'profession',      label: 'Profession',      type: 'select', options: PROFESSIONS, isNew: true },
      { key: 'professionField', label: 'Field',           type: 'text', isNew: true, help: 'e.g. Software Developer' },
      { key: 'companyName',     label: 'Company Name',    type: 'text', isNew: true, help: 'e.g. Fountainhead' },
    ],
  },
  {
    key: 'satsang', label: 'Satsang & Relationship',
    fields: [
      { key: 'familyId',           label: 'Family ID',           type: 'text' },
      { key: 'relation',           label: 'Relation to Family Head', type: 'select', options: RELATIONS },
      { key: 'yuvakType',          label: 'Yuvak Type',          type: 'select', options: YUVAK_TYPES, isNew: true },
      { key: 'type',               label: 'Family membership',   type: 'select', options: FAMILY_RECORD_TYPES },
      { key: 'followupKaryakarta', label: 'Follow-up Karyakarta', type: 'text', isNew: true },
      { key: 'followupKaryakartaMobile', label: 'Follow-up Karyakarta Mobile', type: 'tel', isNew: true },
      { key: 'reference',          label: 'Reference / Introduced By', type: 'text' },
      { key: 'tags',               label: 'Tags',                type: 'tags', isNew: true },
    ],
  },
  {
    key: 'system', label: 'System',
    fields: [
      { key: 'status',       label: 'Status',        type: 'select', options: STATUSES },
      { key: 'dateOfJoining', label: 'Date of Joining', type: 'date' },
      { key: 'onboarding',   label: 'New (Onboarding)', type: 'derived', isNew: true },
      { key: 'notes',        label: 'Notes',         type: 'textarea', isNew: true },
    ],
  },
];

// Flat field list (excludes purely-derived fields).
export const DEVOTEE_FIELDS = DEVOTEE_SECTIONS
  .flatMap(s => s.fields)
  .filter(f => f.type !== 'derived');

// Columns that ONLY the module added (used by the backend migration note).
export const NEW_FIELD_KEYS = DEVOTEE_SECTIONS
  .flatMap(s => s.fields)
  .filter(f => f.isNew && f.type !== 'derived')
  .map(f => f.key);

// Scalar (non-tag) default values for a brand-new devotee.
export const DEVOTEE_DEFAULTS = DEVOTEE_FIELDS.reduce((acc, f) => {
  if (f.key !== 'tags') acc[f.key] = '';
  return acc;
}, {});

// ---- Tag (de)serialization -------------------------------------------------
// Parse the stored tag value (pipe- or comma-delimited string, or array) into
// a clean array of valid, de-duplicated tag keys.
export function parseTags(value) {
  if (!value) return [];
  const raw = Array.isArray(value) ? value : String(value).split(/[|,]/);
  const seen = new Set();
  const out = [];
  for (let t of raw) {
    const key = String(t).trim();
    if (key && isValidTag(key) && !seen.has(key)) { seen.add(key); out.push(key); }
  }
  return out;
}

// Serialize a tag array back into the single delimited column value.
export function serializeTags(tags) {
  return parseTags(tags).join(TAGS_DELIMITER);
}

// ---- Derived helpers -------------------------------------------------------
export function deriveAge(dob) {
  if (!dob) return '';
  const d = new Date(dob);
  if (isNaN(d.getTime())) return '';
  const now = new Date();
  let age = now.getFullYear() - d.getFullYear();
  const m = now.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < d.getDate())) age--;
  return age >= 0 && age < 130 ? age : '';
}

export function fullName(d) {
  return d.name || [d.firstName, d.middleName, d.lastName].filter(Boolean).join(' ');
}

// Onboarding = joined within the last 90 days (auto-derived; never stored).
export function isOnboarding(d) {
  if (!d || !d.dateOfJoining) return false;
  const j = new Date(d.dateOfJoining);
  if (isNaN(j.getTime())) return false;
  return (Date.now() - j.getTime()) <= 90 * 24 * 60 * 60 * 1000;
}

// ---- Record normalization --------------------------------------------------
// Turn a raw record (from the sheet or demo data) into the in-memory shape the
// app uses: every field present, `tags` as an array.
export function normalizeDevotee(raw) {
  const d = { ...raw };
  for (const f of DEVOTEE_FIELDS) {
    if (f.key === 'tags') continue;
    if (d[f.key] === undefined || d[f.key] === null) d[f.key] = '';
  }
  // Keep only one tag per mutually-exclusive group (newest wins) so a devotee is
  // never shown under two reachability / attendance tiers at once.
  d.tags = collapseExclusiveTags(parseTags(raw.tags));
  d.name = fullName(d);
  return d;
}

// Turn an in-memory devotee into the flat row shape the backend stores
// (tags array -> delimited string). Non-destructive.
export function toBackendRow(devotee) {
  return { ...devotee, tags: serializeTags(devotee.tags) };
}

// Add/remove a single tag on an array; returns a new array.
export function withTag(tags, key, on) {
  const set = new Set(parseTags(tags));
  if (on) set.add(key); else set.delete(key);
  return Array.from(set).filter(isValidTag);
}

// Does a devotee have every / any of the given tag keys?
export function hasAllTags(devotee, keys) {
  const set = new Set(devotee.tags || []);
  return keys.every(k => set.has(k));
}
export function hasAnyTag(devotee, keys) {
  if (!keys.length) return true;
  const set = new Set(devotee.tags || []);
  return keys.some(k => set.has(k));
}

// Sanity check: every catalog tag key is unique & kebab-case (dev aid).
export const _TAG_KEYS = TAG_KEYS;

// ---- Follow-up Karyakarta reconciliation -----------------------------------
// Follow-up karyakarta was historically free-typed, so the same person appears
// under spelling / "bhai"-suffix variants ("Ravibhai Ashvinbhai Papoliwala" vs
// the devotee record "Ravi Ashwinbhai Papoliwala"). These helpers fuzzy-match
// each distinct value to the best devotee record so names can be reconciled to
// the Devotees tab (and the karyakarta's mobile pulled from that record).
function nameTokens(s) {
  return String(s || '').toLowerCase()
    .replace(/\(.*?\)/g, ' ')          // drop parentheticals e.g. "(Denis)"
    .replace(/[^a-z\s]/g, ' ')
    .split(/\s+/).filter(Boolean)
    .map(t => t.replace(/bhai$/, '').replace(/kumar$/, '')) // normalise honorific suffixes
    .filter(Boolean);
}
function levenshtein(a, b) {
  const m = a.length, n = b.length;
  if (!m) return n; if (!n) return m;
  const dp = Array.from({ length: m + 1 }, (_, i) => [i, ...Array(n).fill(0)]);
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++)
    for (let j = 1; j <= n; j++)
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return dp[m][n];
}
const tokenSim = (x, y) => 1 - levenshtein(x, y) / Math.max(x.length, y.length);
function nameScore(aTok, bTok) {
  if (!aTok.length || !bTok.length) return 0;
  let total = 0;
  for (const a of aTok) { let best = 0; for (const b of bTok) best = Math.max(best, tokenSim(a, b)); total += best; }
  return total / aTok.length;
}

// Build the reconciliation plan (pure — no writes). Returns one entry per
// distinct follow-up karyakarta value, most-used first.
export function buildKaryakartaReconcilePlan(devotees, minScore = 0.85) {
  const counts = new Map();
  devotees.forEach(d => { const k = (d.followupKaryakarta || '').trim(); if (k) counts.set(k, (counts.get(k) || 0) + 1); });
  const devTok = devotees.map(d => ({ d, tok: nameTokens(d.name) }));
  const groups = [];
  for (const [value, count] of counts) {
    const vt = nameTokens(value);
    let best = null, bestScore = -1;
    for (const { d, tok } of devTok) {
      const s = (nameScore(vt, tok) + nameScore(tok, vt)) / 2;
      if (s > bestScore) { bestScore = s; best = d; }
    }
    const score = +Math.max(bestScore, 0).toFixed(3);
    const match = best ? { id: best.id, name: best.name, mobile: best.mobile } : null;
    const confident = !!match && score >= minScore;
    groups.push({ value, count, match, score, exact: !!match && value === best.name, willRename: confident && value !== best.name, confident });
  }
  groups.sort((a, b) => b.count - a.count);
  return groups;
}
