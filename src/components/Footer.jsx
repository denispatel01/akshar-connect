import React from 'react';
import { Calendar, Smartphone, PlayCircle, Music2, BookOpen, Image as ImageIcon, Heart } from 'lucide-react';

const BASE = import.meta.env.BASE_URL;

const SECTIONS = [
  {
    title: 'Downloads & Smruti',
    links: [
      { label: 'Wallpapers & HD Smruti', href: 'https://home.ydscanada.org/downloads.html', icon: ImageIcon },
      { label: 'Calendar 2026', href: 'https://ihariprabodham.org/calendar2026', icon: Calendar },
    ],
  },
  {
    title: 'HariPrabodham Apps',
    links: [
      { label: 'Vrund — Android', href: 'https://play.google.com/store/apps/details?id=com.suhradvrund&pcampaignid=web_share', icon: Smartphone },
      { label: 'Vrund — iPhone', href: 'https://apps.apple.com/in/app/hariprabodham-vrund/id6474902923', icon: Smartphone },
      { label: 'Mari Smruti', href: 'https://play.google.com/store/apps/details?id=org.hariprabodham.mari_smruti&pcampaignid=web_share', icon: BookOpen },
      { label: 'Swaminivato', href: 'https://play.google.com/store/apps/details?id=org.hariprabodham.swaminivato&pcampaignid=web_share', icon: BookOpen },
      { label: 'Kirtan', href: 'https://play.google.com/store/apps/details?id=org.hariprabodham.kirtan&pcampaignid=web_share', icon: Music2 },
    ],
  },
  {
    title: 'Watch',
    links: [
      { label: 'iHariPrabodham', href: 'https://www.youtube.com/@iHariPrabodham', icon: PlayCircle },
      { label: 'The Home Beyond', href: 'https://www.youtube.com/@TheHomeBeyond', icon: PlayCircle },
    ],
  },
];

// Compact, light footer — brand on the left, link columns on the right, a slim
// copyright strip underneath. Deliberately small and professional.
export default function Footer() {
  return (
    <footer className="mt-10 border-t border-border-light bg-surface">
      <div className="w-full px-5 pt-6 pb-[calc(6rem_+_env(safe-area-inset-bottom))] sm:px-8 md:pb-6 lg:px-12">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
          {/* Brand */}
          <div className="flex items-center gap-2.5">
            <img src={`${BASE}images/temple-logo.png`} alt="" className="h-9 w-auto shrink-0 object-contain" />
            <div className="min-w-0">
              <p className="text-[13px] font-extrabold text-text-main">Adajan Satsang Mandal</p>
              <p className="text-[11px] text-text-muted">Swaminarayan Hariprabodham Foundation · Surat</p>
            </div>
          </div>

          {/* Link columns */}
          <div className="grid grid-cols-2 gap-x-8 gap-y-5 sm:grid-cols-3 sm:gap-x-10">
            {SECTIONS.map((sec) => (
              <div key={sec.title}>
                <h3 className="mb-2 text-[10px] font-bold uppercase tracking-wider text-text-muted">{sec.title}</h3>
                <ul className="space-y-1.5">
                  {sec.links.map((l) => {
                    const Icon = l.icon;
                    return (
                      <li key={l.label}>
                        <a href={l.href} target="_blank" rel="noreferrer"
                          className="inline-flex items-center gap-1.5 text-[12px] text-text-muted transition-colors hover:text-primary">
                          <Icon className="h-3 w-3 shrink-0 opacity-60" />
                          <span className="truncate">{l.label}</span>
                        </a>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        </div>

        {/* Slim bottom strip */}
        <div className="mt-6 flex flex-col items-center justify-between gap-1.5 border-t border-border-light pt-4 sm:flex-row">
          <p className="text-[11px] text-text-muted">© {new Date().getFullYear()} Akshar Connect · Adajan Satsang Mandal</p>
          <p className="flex items-center gap-1 text-[11px] text-text-muted">
            Made with <Heart className="h-3 w-3 fill-primary text-primary" /> for satsang ·
            <span className="font-semibold text-primary">Jai Swaminarayan</span>
          </p>
        </div>
      </div>
    </footer>
  );
}
