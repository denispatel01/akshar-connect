import React, { useState } from 'react';
import PageTitle from '../components/PageTitle';
import { Activity, User, Users, History } from 'lucide-react';
import { SectionTitle } from '../components/Kit';
import ActivityFeed from '../components/ActivityFeed';

// "Activity" — every user sees their own actions; an Admin can switch to see
// everyone's activity across the Mandal.
export default function ActivityPage({ user }) {
  const isAdmin = user?.role === 'Admin';
  const [scope, setScope] = useState('mine'); // 'mine' | 'all'

  return (
    <div className="w-full max-w-[1100px] mx-auto px-4 py-6 sm:px-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <PageTitle emoji="📋" title="Activity" sub={<>{scope === 'all' ? "Everyone's actions across the Mandal — adds, edits, follow-ups, logins and more." : "Everything you've done in the app — adds, edits, follow-ups, logins and more."}</>} />

        {isAdmin && (
          <div className="inline-flex shrink-0 rounded-lg border border-border-light bg-bg-base p-0.5 text-[12px] font-semibold">
            <button onClick={() => setScope('mine')}
              className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 transition-colors ${scope === 'mine' ? 'bg-surface text-primary shadow-sm' : 'text-text-muted hover:text-text-main'}`}>
              <User className="h-3.5 w-3.5" /> My activity
            </button>
            <button onClick={() => setScope('all')}
              className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 transition-colors ${scope === 'all' ? 'bg-surface text-primary shadow-sm' : 'text-text-muted hover:text-text-main'}`}>
              <Users className="h-3.5 w-3.5" /> Everyone
            </button>
          </div>
        )}
      </div>

      <div className="mt-5 rounded-xl border border-border-light bg-surface p-4 sm:p-5">
        <SectionTitle icon={scope === 'all' ? Activity : History} tone={scope === 'all' ? 'blue' : 'orange'}
          title={scope === 'all' ? "Everyone's activity" : 'My activity'}
          sub={scope === 'all' ? 'All actions across the Mandal' : 'Your recent actions'} className="mb-3" />
        <ActivityFeed key={scope} mine={scope === 'mine'} />
      </div>
    </div>
  );
}
