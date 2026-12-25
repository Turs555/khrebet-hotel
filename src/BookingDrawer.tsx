import { useEffect, useRef, useState } from 'preact/hooks';
import { buildSafeMessengerHref } from './lib/consent.ts';
import {
  ADDON_OPTIONS,
  DIRECT_PERKS_LINE,
  formatRuDate,
  formatRub,
  type LodgeUnit,
} from './data.ts';

interface BookingDrawerProps {
  open: boolean;
  onClose: () => void;
  units: LodgeUnit[];
  selectedUnitId: LodgeUnit['id'];
  onChangeUnit: (id: LodgeUnit['id']) => void;
  checkIn: string;
  onChangeCheckIn: (val: string) => void;
  nights: number;
  onChangeNights: (val: number) => void;
  guests: number;
  onChangeGuests: (val: number) => void;
  selectedAddons: string[];
  onToggleAddon: (id: string) => void;
}

const STEP_LABELS: Record<1 | 2 | 3, string> = {
  1: 'Даты и объект',
  2: 'Опции и расчёт',
  3: 'Контакты и 152-ФЗ',
};

export function BookingDrawer({
  open,
  onClose,
  units,
  selectedUnitId,
  onChangeUnit,
  checkIn,
  onChangeCheckIn,
  nights,
  onChangeNights,
  guests,
  onChangeGuests,
  selectedAddons,
  onToggleAddon,
}: BookingDrawerProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeTimerRef = useRef<number | null>(null);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [closing, setClosing] = useState(false);
  const [guestName, setGuestName] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [consentChecked, setConsentChecked] = useState(false);

  const unit = units.find((u) => u.id === selectedUnitId) ?? units[0];
  const isSession = unit.kind === 'session';

  const requestClose = () => {
    const dialog = dialogRef.current;
    if (!dialog || !dialog.open) {
      onClose();
      return;
    }
    const reduced =
      document.documentElement.getAttribute('data-reduced-motion') === 'true' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      dialog.close();
      setClosing(false);
      document.body.style.overflow = '';
      onClose();
      return;
    }
    if (closing) return;
    setClosing(true);
    if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null;
      if (dialog.open) dialog.close();
      setClosing(false);
      document.body.style.overflow = '';
      onClose();
    }, 180);
  };

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      if (closeTimerRef.current) {
        window.clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
      setClosing(false);
      setStep(1);
      if (!dialog.open && typeof dialog.showModal === 'function') {
        dialog.showModal();
      }
      document.body.style.overflow = 'hidden';
    } else if (dialog.open) {
      dialog.close();
      setClosing(false);
      document.body.style.overflow = '';
    }

    return () => {
      if (closeTimerRef.current) {
        window.clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
      document.body.style.overflow = '';
    };
  }, [open]);

  const staySubtotal = isSession ? unit.rateRub : unit.rateRub * nights;
  const activeAddonItems = ADDON_OPTIONS.filter((opt) => selectedAddons.includes(opt.id));
  const addonsTotal = activeAddonItems.reduce((sum, opt) => sum + opt.priceRub, 0);
  const totalRub = staySubtotal + addonsTotal;
  const depositRub = Math.round(totalRub * 0.2);
  const balanceRub = totalRub - depositRub;
  const humanDate = formatRuDate(checkIn);

  const safeFields: Record<string, string | number> = {
    'Объект': unit.name,
    'Дата': humanDate,
    [isSession ? 'Слот' : 'Ночей']: isSession ? '3 часа' : nights,
    'Гостей': guests,
    'Прямой тариф': DIRECT_PERKS_LINE,
    'Опции':
      activeAddonItems.length > 0
        ? activeAddonItems.map((a) => a.label).join(', ')
        : 'без доп. опций',
    'Итого': formatRub(totalRub),
    'Предоплата 20%': formatRub(depositRub),
    'Остаток при заезде': formatRub(balanceRub),
    name: guestName,
    phone: guestPhone,
  };

  const tgHref = buildSafeMessengerHref({
    baseHref: 'https://t.me/turs1',
    fields: safeFields,
    consentChecked,
    fallbackText: 'Запрос брони (демо-концепт Хребет).',
  });

  const waHref = buildSafeMessengerHref({
    baseHref: 'https://wa.me/358401688669',
    fields: safeFields,
    consentChecked,
    fallbackText: 'Запрос брони (демо-концепт Хребет).',
  });

  return (
    <dialog
      ref={dialogRef}
      className="booking-dialog"
      data-closing={closing ? 'true' : 'false'}
      aria-labelledby="booking-drawer-title"
      onCancel={(e) => {
        e.preventDefault();
        requestClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) requestClose();
      }}
    >
      {/* Header */}
      <div className="px-5 pt-4 pb-3.5 border-b border-[var(--line)]">
        <div className="flex items-start justify-between gap-4 mb-3">
          <div>
            <div className="text-[13px] text-[var(--ink-3)] tabular-nums mb-0.5">
              Шаг {step} из 3 · {STEP_LABELS[step]}
            </div>
            <h2 id="booking-drawer-title" className="font-display text-[30px] leading-none m-0">
              Бронирование
            </h2>
          </div>
          <button
            type="button"
            onClick={requestClose}
            aria-label="Закрыть окно бронирования"
            className="press-btn min-w-[44px] min-h-[44px] border border-[var(--line-strong)] bg-[var(--bg-slate)] text-[var(--ink-1)] text-[18px] rounded-[2px] cursor-pointer hover:bg-[var(--bg-raised)]"
          >
            ×
          </button>
        </div>

        {/* Minimal architectural step progress rule */}
        <div className="grid grid-cols-3 gap-1.5" aria-hidden="true">
          {[1, 2, 3].map((idx) => (
            <span
              key={idx}
              className="h-[2px] block"
              style={{
                backgroundColor: idx <= step ? 'var(--accent-cedar)' : 'var(--line)',
              }}
            />
          ))}
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto px-5 py-5">
        {step === 1 && (
          <div className="flex flex-col gap-5">
            <div className="border-y border-[var(--line)] py-3 text-[13px] leading-[1.48] text-[var(--ink-2)]">
              <span className="text-[var(--ink-1)] font-medium">Прямая бронь: </span>
              {DIRECT_PERKS_LINE}
            </div>

            <div>
              <label
                htmlFor="bk-unit"
                className="block text-[13px] font-medium mb-2 text-[var(--ink-2)]"
              >
                Объект на участке
              </label>
              <select
                id="bk-unit"
                value={selectedUnitId}
                onChange={(e) =>
                  onChangeUnit((e.target as HTMLSelectElement).value as LodgeUnit['id'])
                }
                className="w-full min-h-[46px] px-3 border border-[var(--line-strong)] bg-[var(--bg-slate)] text-[15px] text-[var(--ink-1)] rounded-[2px] tabular-nums"
              >
                {units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.shortLabel} · {u.elevationM} м · {u.rateLabel}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="bk-date"
                className="flex items-baseline justify-between gap-2 text-[13px] font-medium mb-2 text-[var(--ink-2)]"
              >
                <span>Дата заезда</span>
                <span className="text-[var(--ink-1)] tabular-nums">{humanDate}</span>
              </label>
              <input
                id="bk-date"
                type="date"
                value={checkIn}
                onInput={(e) => onChangeCheckIn((e.target as HTMLInputElement).value)}
                className="w-full min-h-[46px] px-3 border border-[var(--line-strong)] bg-[var(--bg-slate)] text-[15px] text-[var(--ink-1)] rounded-[2px] tabular-nums"
              />
            </div>

            {!isSession && (
              <div>
                <div className="flex items-baseline justify-between mb-2">
                  <span className="text-[13px] font-medium text-[var(--ink-2)]">
                    Количество ночей
                  </span>
                  <span className="text-[13px] text-[var(--ink-3)] tabular-nums">2–7 ночей</span>
                </div>
                <div className="grid grid-cols-6 border border-[var(--line-strong)] bg-[var(--bg-slate)] rounded-[2px] overflow-hidden">
                  {[2, 3, 4, 5, 6, 7].map((n) => {
                    const active = nights === n;
                    return (
                      <button
                        key={n}
                        type="button"
                        onClick={() => onChangeNights(n)}
                        aria-pressed={active}
                        className={`press-btn min-h-[44px] text-[15px] border-r border-[var(--line)] last:border-r-0 cursor-pointer tabular-nums ${
                          active
                            ? 'bg-[var(--accent-cedar)] text-[var(--accent-cedar-ink)] font-medium'
                            : 'bg-transparent text-[var(--ink-1)] hover:bg-[var(--bg-raised)]'
                        }`}
                      >
                        {n}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex items-center justify-between border border-[var(--line)] bg-[var(--bg-slate)] rounded-[2px] p-3">
              <div>
                <div className="text-[15px] font-medium">Гости</div>
                <div className="text-[13px] text-[var(--ink-3)] tabular-nums">от 1 до 4 чел.</div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label="Уменьшить число гостей"
                  disabled={guests <= 1}
                  onClick={() => onChangeGuests(Math.max(1, guests - 1))}
                  className="press-btn w-[44px] h-[44px] border border-[var(--line-strong)] bg-[var(--bg-card)] text-[var(--ink-1)] text-[18px] rounded-[2px] cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                >
                  −
                </button>
                <span className="w-8 text-center text-[15px] font-medium tabular-nums">
                  {guests}
                </span>
                <button
                  type="button"
                  aria-label="Увеличить число гостей"
                  disabled={guests >= 4}
                  onClick={() => onChangeGuests(Math.min(4, guests + 1))}
                  className="press-btn w-[44px] h-[44px] border border-[var(--line-strong)] bg-[var(--bg-card)] text-[var(--ink-1)] text-[18px] rounded-[2px] cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                >
                  +
                </button>
              </div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="flex flex-col gap-5">
            <div>
              <div className="text-[13px] font-medium text-[var(--ink-2)] mb-2">
                Дополнительные опции
              </div>
              <div className="flex flex-col gap-2">
                {ADDON_OPTIONS.map((opt) => {
                  const checked = selectedAddons.includes(opt.id);
                  return (
                    <label
                      key={opt.id}
                      className={`addon-option-row flex items-start gap-3 p-3.5 min-h-[56px] border rounded-[2px] cursor-pointer ${
                        checked
                          ? 'border-[var(--accent-cedar)] bg-[rgba(201,138,91,0.08)]'
                          : 'border-[var(--line)] bg-[var(--bg-slate)]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => onToggleAddon(opt.id)}
                        className="ridge-check mt-0.5"
                      />
                      <span className="flex-1 min-w-0">
                        <span className="flex items-baseline justify-between gap-2">
                          <span className="text-[15px] font-medium">{opt.label}</span>
                          <span className="text-[13px] whitespace-nowrap tabular-nums text-[var(--accent-cedar)]">
                            +{formatRub(opt.priceRub)}
                          </span>
                        </span>
                        <span className="block text-[13px] text-[var(--ink-3)] mt-0.5">
                          {opt.note}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="border border-[var(--line)] bg-[var(--bg-slate)] rounded-[2px] p-4 flex flex-col gap-2.5 text-[13px] tabular-nums">
              <div className="flex justify-between gap-3">
                <span className="text-[var(--ink-2)]">
                  {unit.name} ({isSession ? '3 часа' : `${nights} ноч.`})
                </span>
                <span className="text-[var(--ink-1)] whitespace-nowrap">
                  {formatRub(staySubtotal)}
                </span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-[var(--ink-2)]">Завтрак, банный слот 2 ч, перенос</span>
                <span className="text-[var(--ink-1)] whitespace-nowrap">0 ₽</span>
              </div>
              {activeAddonItems.map((opt) => (
                <div key={opt.id} className="flex justify-between gap-3">
                  <span className="text-[var(--ink-2)]">{opt.label}</span>
                  <span className="text-[var(--ink-1)] whitespace-nowrap">
                    {formatRub(opt.priceRub)}
                  </span>
                </div>
              ))}
              <div className="pt-2.5 mt-1 border-t border-[var(--line)] flex justify-between gap-3 text-[15px]">
                <span className="font-medium text-[var(--ink-1)]">Итого</span>
                <span className="font-medium text-[var(--ink-1)] whitespace-nowrap">
                  {formatRub(totalRub)}
                </span>
              </div>
              <div className="flex justify-between gap-3 text-[var(--accent-cedar)]">
                <span>Предоплата 20% сейчас</span>
                <span className="font-medium whitespace-nowrap">{formatRub(depositRub)}</span>
              </div>
              <div className="flex justify-between gap-3 text-[var(--ink-2)]">
                <span>Остаток 80% при заезде</span>
                <span className="whitespace-nowrap">{formatRub(balanceRub)}</span>
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="flex flex-col gap-5">
            <div className="border border-[var(--line)] bg-[var(--bg-slate)] rounded-[2px] p-4 text-[15px]">
              <div className="flex justify-between gap-3 mb-1">
                <span className="font-medium">{unit.name}</span>
                <span className="tabular-nums whitespace-nowrap">{formatRub(totalRub)}</span>
              </div>
              <div className="text-[13px] text-[var(--ink-3)] tabular-nums">
                {humanDate} · {isSession ? '3 часа' : `${nights} ноч.`} · {guests} гост.
              </div>
            </div>

            <div>
              <label
                htmlFor="bk-name"
                className="block text-[13px] font-medium mb-1.5 text-[var(--ink-2)]"
              >
                Имя
              </label>
              <input
                id="bk-name"
                type="text"
                autoComplete="name"
                placeholder="Например, Аслан"
                value={guestName}
                onInput={(e) => setGuestName((e.target as HTMLInputElement).value)}
                className="w-full min-h-[46px] px-3 border border-[var(--line-strong)] bg-[var(--bg-slate)] text-[15px] text-[var(--ink-1)] rounded-[2px]"
              />
            </div>

            <div>
              <label
                htmlFor="bk-phone"
                className="block text-[13px] font-medium mb-1.5 text-[var(--ink-2)]"
              >
                Телефон
              </label>
              <input
                id="bk-phone"
                type="tel"
                autoComplete="tel"
                placeholder="+7 (900) 000-00-00"
                value={guestPhone}
                onInput={(e) => setGuestPhone((e.target as HTMLInputElement).value)}
                className="w-full min-h-[46px] px-3 border border-[var(--line-strong)] bg-[var(--bg-slate)] text-[15px] text-[var(--ink-1)] rounded-[2px] tabular-nums"
              />
            </div>

            <label className="flex items-start gap-3 p-3.5 border border-[var(--line-strong)] bg-[var(--bg-slate)] rounded-[2px] cursor-pointer">
              <input
                type="checkbox"
                checked={consentChecked}
                onChange={(e) => setConsentChecked((e.target as HTMLInputElement).checked)}
                className="ridge-check mt-0.5"
              />
              <span className="text-[13px] leading-[1.45] text-[var(--ink-2)]">
                Согласен на обработку имени и телефона для расчёта брони{' '}
                <span className="whitespace-nowrap">(152-ФЗ)</span>. Без галочки личные данные не
                попадают в ссылку Telegram и WhatsApp.
              </span>
            </label>

            <p
              data-testid="pii-guard-status"
              className="text-[13px] leading-[1.45] m-0 px-3 py-2.5 border border-[var(--line)] bg-[var(--bg-raised)] rounded-[2px] text-[var(--ink-2)]"
            >
              {consentChecked
                ? 'Согласие отмечено: имя и телефон включаются в черновик сообщения.'
                : 'Режим без ПДн: в ссылку попадут только выбранный дом, даты, опции и сумма.'}
            </p>

            <div className="flex flex-col gap-2.5 pt-1">
              <a
                href={tgHref}
                target="_blank"
                rel="noopener noreferrer"
                data-testid="khrebet-tg-link"
                className="press-btn w-full inline-flex items-center justify-center min-h-[48px] px-5 bg-[var(--accent-cedar)] text-[var(--accent-cedar-ink)] text-[15px] font-medium rounded-[2px] no-underline whitespace-nowrap hover:bg-[var(--accent-cedar-hover)]"
              >
                Продолжить в Telegram
              </a>
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                data-testid="khrebet-wa-link"
                className="press-btn w-full inline-flex items-center justify-center min-h-[48px] px-5 border border-[var(--line-strong)] bg-[var(--bg-slate)] text-[var(--ink-1)] text-[15px] font-medium rounded-[2px] no-underline whitespace-nowrap hover:bg-[var(--bg-raised)]"
              >
                Продолжить в WhatsApp
              </a>
            </div>
          </div>
        )}
      </div>

      {/* Summary footer */}
      <div className="px-5 py-4 border-t border-[var(--line-strong)] bg-[var(--bg-slate)]">
        <div className="flex items-baseline justify-between gap-4 mb-1">
          <span className="text-[13px] text-[var(--ink-2)] tabular-nums">
            {isSession ? 'Слот 3 ч и опции' : `${nights} ноч. и опции`}
          </span>
          <span className="text-[20px] font-medium tabular-nums">{formatRub(totalRub)}</span>
        </div>
        <div className="flex items-baseline justify-between gap-4 mb-4 text-[13px] tabular-nums">
          <span className="text-[var(--accent-cedar)] font-medium">
            Предоплата 20%: {formatRub(depositRub)}
          </span>
          <span className="text-[var(--ink-3)]">При заезде: {formatRub(balanceRub)}</span>
        </div>

        <div className="flex items-center gap-2">
          {step > 1 && (
            <button
              type="button"
              onClick={() => setStep((prev) => (prev === 3 ? 2 : 1))}
              className="press-btn min-h-[48px] min-w-[44px] px-4 border border-[var(--line-strong)] bg-[var(--bg-card)] text-[var(--ink-1)] text-[15px] font-medium rounded-[2px] cursor-pointer whitespace-nowrap hover:bg-[var(--bg-raised)]"
            >
              Назад
            </button>
          )}
          {step === 1 && (
            <button
              type="button"
              onClick={() => setStep(2)}
              className="press-btn flex-1 min-h-[48px] bg-[var(--accent-cedar)] text-[var(--accent-cedar-ink)] text-[15px] font-medium rounded-[2px] border-0 cursor-pointer whitespace-nowrap hover:bg-[var(--accent-cedar-hover)]"
            >
              Далее: опции и расчёт
            </button>
          )}
          {step === 2 && (
            <button
              type="button"
              onClick={() => setStep(3)}
              className="press-btn flex-1 min-h-[48px] bg-[var(--accent-cedar)] text-[var(--accent-cedar-ink)] text-[15px] font-medium rounded-[2px] border-0 cursor-pointer whitespace-nowrap hover:bg-[var(--accent-cedar-hover)]"
            >
              Далее: контакты и 152-ФЗ
            </button>
          )}
        </div>
      </div>
    </dialog>
  );
}
