// Display name without the middle (father's) name: "Ravi Ashwinbhai Papoliwala"
// → "Ravi Papoliwala". Prefers the separate firstName / lastName fields; falls
// back to the first and last word of the full name. Accepts a devotee or a string.
// The full name is still used where it's required (profile header, edit form,
// exports, search, Ghari receipts).
export function shortName(x) {
  if (!x) return '';
  if (typeof x === 'object') {
    const f = String(x.firstName || '').trim(), l = String(x.lastName || '').trim();
    if (f && l) return `${f} ${l}`;
    return shortName(x.name || [x.firstName, x.middleName, x.lastName].filter(Boolean).join(' '));
  }
  const parts = String(x).trim().split(/\s+/).filter(p => p && p !== '-');
  return parts.length <= 2 ? parts.join(' ') : `${parts[0]} ${parts[parts.length - 1]}`;
}
