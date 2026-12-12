import { Heart } from 'lucide-react';
import type { Language } from '../locales/i18n';

export function SupportLink({ lang }: { lang: Language }) {
  const label = lang === 'ru' ? 'Поддержать' : 'Support';
  const hint = lang === 'ru' ? 'Поддержать на Boosty (откроется в новой вкладке)' : 'Support on Boosty (opens in a new tab)';

  return (
    <a
      className="support-link no-print inline-flex shrink-0 items-center justify-center gap-1.5 min-h-9 min-w-9 rounded border border-zinc-700 bg-zinc-800 px-2 md:px-2.5 text-xs font-semibold text-zinc-300 hover:bg-zinc-700 hover:text-zinc-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-500 transition-colors"
      href="https://boosty.to/alvetor"
      target="_blank"
      rel="noopener noreferrer"
      aria-label={hint}
      title={hint}
    >
      <Heart size={16} className="text-red-500" aria-hidden="true" />
      <span className="hidden md:inline">{label}</span>
    </a>
  );
}
