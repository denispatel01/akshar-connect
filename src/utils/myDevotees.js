// "My devotees" — a Sevak sees only the devotees they look after.
//
// A devotee is theirs when the devotee's follow-up karyakarta is this sevak —
// matched by the karyakarta mobile (followupKaryakartaMobile === login mobile), or
// by name when the mobile is missing. The sevak then sees those devotees' WHOLE
// families: women in a family are often assigned to a female karyakarta, but the
// family still belongs to the sevak who looks after its head.
//
// Admins (and Devotees, who have their own family-only view) are not scoped.
import { isSevakRole } from './navItems';

const last10 = (m) => String(m || '').replace(/\D/g, '').slice(-10);
const words = (s) => String(s || '').toLowerCase().replace(/[^a-z\s]/g, ' ').split(/\s+/).filter(Boolean);
const stem = (w) => w.replace(/(bhai|ben|kumar)$/, '');

/** Does this follow-up karyakarta name belong to the signed-in sevak? (name-based) */
export function karyakartaNameMatches(user, karyakartaName) {
  const u = words(user?.name).map(stem).filter(Boolean);
  if (!u.length) return false;
  const k = words(karyakartaName).map(stem);
  // Every word of the login name ("Ravi Papoliwala") must appear in the karyakarta
  // name ("Ravi Ashwinbhai Papoliwala").
  return u.every((w) => k.includes(w));
}

/** Is this devotee directly assigned to the sevak? */
export function isAssignedTo(user, d) {
  const mob = last10(user?.mobile);
  const kkMob = last10(d?.followupKaryakartaMobile);
  if (mob && kkMob) return kkMob === mob;
  return karyakartaNameMatches(user, d?.followupKaryakarta);
}

/** Should the devotee list be limited for this user? */
export const isScopedUser = (user) => isSevakRole(user);

/**
 * The devotees this user may see. Sevak → their own devotees plus everyone in
 * those devotees' families. Anyone else → the list unchanged.
 */
export function scopeDevotees(user, devotees) {
  const list = Array.isArray(devotees) ? devotees : [];
  if (!isScopedUser(user)) return list;
  const own = list.filter((d) => isAssignedTo(user, d));
  const fams = new Set(own.map((d) => d.familyId).filter(Boolean));
  const ownIds = new Set(own.map((d) => d.id));
  return list.filter((d) => ownIds.has(d.id) || (d.familyId && fams.has(d.familyId)));
}
