import { useEffect, useState } from 'preact/hooks';
import { readConsent, writeConsent, type ConsentLevel } from '../lib/consent.ts';

export function CookieConsent() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!readConsent()) {
      setVisible(true);
    }
  }, []);

  const choose = (level: ConsentLevel) => {
    writeConsent(level);
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <aside
      data-cookie-banner=""
      role="region"
      aria-label="Уведомление об использовании cookie (152-ФЗ)"
      className="cookie-basalt-card"
    >
      <p className="m-0 mb-3.5 text-[13px] leading-[1.48] text-[var(--ink-2)]">
        Используем только технические cookie для сохранения выбора на странице{' '}
        <span className="whitespace-nowrap text-[var(--ink-1)]">(152-ФЗ)</span>. Аналитика и
        передача личных данных отключены до вашего согласия.
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => choose('all')}
          className="press-btn min-h-[44px] min-w-[44px] px-4 bg-[var(--accent-cedar)] text-[var(--accent-cedar-ink)] text-[13px] font-medium border border-[var(--accent-cedar)] rounded-[2px] cursor-pointer whitespace-nowrap hover:bg-[var(--accent-cedar-hover)] hover:border-[var(--accent-cedar-hover)]"
        >
          Принять все
        </button>
        <button
          type="button"
          onClick={() => choose('necessary')}
          className="press-btn min-h-[44px] min-w-[44px] px-4 bg-transparent text-[var(--ink-1)] text-[13px] font-medium border border-[var(--line-strong)] rounded-[2px] cursor-pointer whitespace-nowrap hover:bg-[var(--bg-raised)]"
        >
          Только необходимые
        </button>
      </div>
    </aside>
  );
}
