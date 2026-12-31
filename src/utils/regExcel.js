// Samaiyo / registration Excel helpers: read a registration list workbook into
// person rows, and write the current registrations back out. No React in here.
//
// The import format is the registration export used for samaiyos — a single
// sheet with the columns:
//   #, Date / Time, કાર્યકર્તા (Karyakarta), Name, Age, Type, Registered by (Group),
//   Mobile, Bus / Self
// People sharing a "Registered by (Group)" value belong to one registration
// group; within it, a row whose Type is "Self" is the group head.

const HEAD_ALIASES = {
  sn: ['#', 'no', 'no.', 'sr', 'sr.', 'sn', 'serial'],
  datetime: ['date / time', 'date/time', 'date', 'time', 'timestamp', 'registered on'],
  karyakarta: ['કાર્યકર્તા', 'karyakarta', 'karyakart', 'kkt'],
  name: ['name', 'નામ'],
  age: ['age', 'ઉંમર'],
  type: ['type', 'member', 'member type'],
  group: ['registered by (group)', 'registered by', 'group', 'registeredby'],
  mobile: ['mobile', 'phone', 'mobile no', 'contact', 'મોબાઈલ'],
  travel: ['bus / self', 'bus/self', 'travel', 'bus', 'mode'],
};

const norm = (s) => String(s || '').trim().toLowerCase();

function mapHeaders(headerRow) {
  const idx = {};
  headerRow.forEach((cell, i) => {
    const c = norm(cell);
    if (!c) return;
    for (const key of Object.keys(HEAD_ALIASES)) {
      if (idx[key] !== undefined) continue;
      if (HEAD_ALIASES[key].some(a => c === a || c.includes(a))) { idx[key] = i; break; }
    }
  });
  return idx;
}

// Returns { people: [personInput…], groups, skipped }.
// Each personInput: { name, age, mobile, karyakarta, memberType, travel,
// registeredBy, registeredOn, groupKey }.
export async function readRegistrationExcel(file) {
  const XLSX = await import('xlsx');
  const wb = XLSX.read(await file.arrayBuffer());
  const sheetName = wb.SheetNames.find(n => /list|regist|samaiyo|sheet/i.test(n)) || wb.SheetNames[0];
  const sheet = wb.Sheets[sheetName];
  if (!sheet) throw new Error('The file has no readable sheet.');
  const grid = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '', blankrows: false, raw: false });
  if (!grid.length) throw new Error('The sheet is empty.');

  // Find the header row (first row that maps at least a Name column).
  let headRow = -1; let idx = {};
  for (let r = 0; r < Math.min(grid.length, 8); r++) {
    const m = mapHeaders(grid[r]);
    if (m.name !== undefined) { headRow = r; idx = m; break; }
  }
  if (headRow < 0 || idx.name === undefined) {
    throw new Error('Could not find a "Name" column. Use the registration list export.');
  }

  const typeToMember = (v) => (/fam/i.test(v) ? 'family' : 'self');
  const travelToKey = (v) => (/bus/i.test(v) ? 'bus' : 'self');
  const people = [];
  let skipped = 0;
  for (let r = headRow + 1; r < grid.length; r++) {
    const row = grid[r];
    const name = String(row[idx.name] || '').trim();
    if (!name) { skipped++; continue; }
    const group = idx.group !== undefined ? String(row[idx.group] || '').trim() : '';
    people.push({
      name,
      age: idx.age !== undefined ? String(row[idx.age] || '').trim() : '',
      mobile: idx.mobile !== undefined ? String(row[idx.mobile] || '').replace(/\D/g, '').slice(-10) : '',
      karyakarta: idx.karyakarta !== undefined ? String(row[idx.karyakarta] || '').trim() : '',
      memberType: idx.type !== undefined ? typeToMember(String(row[idx.type] || '')) : 'self',
      travel: idx.travel !== undefined ? travelToKey(String(row[idx.travel] || '')) : 'self',
      registeredBy: group,
      registeredOn: idx.datetime !== undefined ? String(row[idx.datetime] || '').trim() : '',
      // Group people by their "Registered by" value; a blank falls back to their
      // own name so a lone registrant is still their own group.
      groupKey: group || `solo:${name}:${r}`,
    });
  }
  if (!people.length) throw new Error('No people were found in the sheet.');
  const groups = new Set(people.map(p => p.groupKey)).size;
  return { people, groups, skipped };
}

const MEMBER_LABEL = { self: 'Self', family: 'Family' };
const TRAVEL_LABEL = { bus: 'Bus', self: 'Self' };

function fileName(event, ext) {
  const base = (event?.title || 'Registration').replace(/[^\p{L}\p{M}\p{N} ._-]+/gu, ' ').trim();
  return `${base}.${ext}`;
}

// Write the current registrations to an Excel workbook in the same column layout
// the importer reads, so a download can be re-imported.
export async function downloadRegistrationExcel(event, groups) {
  const XLSX = await import('xlsx');
  const rows = [['#', 'Date / Time', 'Karyakarta', 'Name', 'Age', 'Type', 'Registered by (Group)', 'Mobile', 'Bus / Self']];
  let n = 0;
  groups.forEach((g) => {
    const headName = g.head?.name || '';
    g.members.forEach((p) => {
      n++;
      rows.push([
        n, p.registeredOn || '', p.karyakarta || '', p.name, p.age || '',
        MEMBER_LABEL[p.memberType] || 'Self', p.registeredBy || headName,
        p.mobile || '', TRAVEL_LABEL[p.travel] || 'Self',
      ]);
    });
  });
  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws['!cols'] = [4, 16, 18, 26, 6, 9, 26, 13, 10].map(wch => ({ wch }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'List');
  XLSX.writeFile(wb, fileName(event, 'xlsx'));
}
