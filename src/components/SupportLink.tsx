import { ArrowUpRight } from 'lucide-react';
import type { Language } from '../locales/i18n';

export function SupportLink({ lang }: { lang: Language }) {
  const label = lang === 'ru' ? 'Поддержать' : 'Support';
  const hint = lang === 'ru' ? 'Поддержать на Boosty (откроется в новой вкладке)' : 'Support on Boosty (opens in a new tab)';

  return (
    <a className="support-link no-print" href="https://boosty.to/alvetor"
      target="_blank" rel="noopener noreferrer" aria-label={hint} title={hint}>
      <span className="support-face clip-cyber-sm">
        <svg className="support-heart" width="18" height="18" viewBox="0 0 13 13" aria-hidden="true">
          <path fill="#ff613b" d="M2 1h3v1h1v1h1V2h1V1h3v1h1v1h1v4h-1v1h-1v1h-1v1H9v1H8v1H7v1H6v-1H5v-1H4v-1H3V9H2V8H1V7H0V3h1V2h1Z"/>
          <path fill="#ffab51" d="M2 1h3v1H2v1H1v3H0V3h1V2h1zm6 0h3v1H8v1H7V2h1z"/>
          <path fill="#fff1ce" d="M2 3h2v1H3v1H2z"/>
          <path fill="#d62c30" d="M12 5h1v2h-1v1h-1v1h-1v1H9v1H8v1H7v1H6v-1H5v-1h2v-1h1V9h1V8h1V7h1V6h1z"/>
        </svg>
        <span>{label}</span>
        <ArrowUpRight size={15} strokeWidth={2.2} aria-hidden="true" />
      </span>
    </a>
  );
}
