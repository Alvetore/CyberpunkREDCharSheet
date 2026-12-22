import { ArrowUpRight, Bug } from 'lucide-react';
import type { Language } from '../locales/i18n';

export const BUG_REPORT_URL = 'https://t.me/AlvetorChat';

export function BugReportLink({ lang }: { lang: Language }) {
  const label = lang === 'ru' ? 'Нашел ошибку / Что-то поломалось' : 'Found a bug / Something broke';
  const hint =
    lang === 'ru'
      ? 'Нашел ошибку / Что-то поломалось — сообщить в Telegram-чат (откроется в новой вкладке)'
      : 'Found a bug / Something broke — report in Telegram chat (opens in a new tab)';

  return (
    <a
      className="bug-report-link no-print"
      href={BUG_REPORT_URL}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={hint}
      title={hint}
    >
      <Bug size={15} aria-hidden="true" />
      <span>{label}</span>
      <ArrowUpRight size={14} aria-hidden="true" />
    </a>
  );
}
