// Basic / Advanced UI mode — like the dark/light theme, but for how much of the
// app is shown. Basic is a simple, focused UI (Home, My devotees, Follow-up,
// Attendance, Calendar); Advanced is the full app.
//
// Defaults by role: Admins open in Advanced, Sevaks open in Basic. Devotees have
// their own small UI already, so the mode doesn't apply to them. The choice is
// remembered per user (by mobile) on this device.
import { isAdminRole, isSevakRole } from './navItems';

const key = (user) => `ac-ui-mode:${String(user?.mobile || user?.name || 'anon').replace(/\D/g, '') || 'anon'}`;

/** Does the Basic/Advanced switch apply to this user at all? (staff only) */
export const uiModeApplies = (user) => isAdminRole(user) || isSevakRole(user);

/** 'basic' | 'advanced' for this user. */
export function getUiMode(user) {
  if (!uiModeApplies(user)) return 'advanced';
  try {
    const saved = localStorage.getItem(key(user));
    if (saved === 'basic' || saved === 'advanced') return saved;
  } catch (e) { /* storage blocked */ }
  return isAdminRole(user) ? 'advanced' : 'basic';
}

export function setUiMode(user, mode) {
  try { localStorage.setItem(key(user), mode === 'basic' ? 'basic' : 'advanced'); } catch (e) { /* storage blocked */ }
}
