export const COOKIE_CONSENT_KEY = 'khrebet_cookie_consent_v1';

export type ConsentLevel = 'all' | 'necessary';

export interface ConsentState {
  level: ConsentLevel;
  updatedAt: string;
}

export function readConsent(): ConsentState | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(COOKIE_CONSENT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ConsentState>;
    if (parsed.level === 'all' || parsed.level === 'necessary') {
      return {
        level: parsed.level,
        updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : '',
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function writeConsent(level: ConsentLevel): ConsentState {
  const state: ConsentState = {
    level,
    updatedAt: new Date().toISOString(),
  };
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(COOKIE_CONSENT_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota or private-mode errors
    }
  }
  return state;
}

export function clearConsent(): void {
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.removeItem(COOKIE_CONSENT_KEY);
    } catch {
      // Ignore storage errors
    }
  }
}

const PII_KEY_PATTERN =
  /(^|[_\-\s])(name|fio|fullname|firstname|lastname|surname|phone|tel|mobile|email|mail|contact|telegram|tg|handle|whatsapp|имя|фио|фамилия|телефон|тел|почта|контакт)([_\-\s]|$)|(user|client|customer|guest|patient|full|first|last)(name|phone|tel|email|mail|contact)/i;

const EMAIL_VALUE_PATTERN = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const PHONE_VALUE_PATTERN =
  /(?:\+\d{1,3}[\s\-()]?\(?\d{2,4}\)?[\s\-]?\d{2,4}[\s\-]?\d{2,4}(?:[\s\-]?\d{2,4})?|\b(?:8|7)[\s\-()]?\(?\d{3}\)?[\s\-]?\d{3}[\s\-]?\d{2}[\s\-]?\d{2}\b|\b\d{3}[\s\-]\d{3}[\s\-]\d{2}[\s\-]\d{2}\b)/;

export interface SafeMessengerHrefInput {
  /** Base messenger URL, e.g. https://t.me/turs1 or https://wa.me/358401688669 */
  baseHref: string;
  /** Structured key/value pairs from a form */
  fields?: Record<string, string | number | boolean | null | undefined>;
  /** Explicit 152-ФЗ personal data consent checkbox state */
  consentChecked: boolean;
  /** Non-PII fallback text sent when consent is not granted or no safe fields exist */
  fallbackText?: string;
  /** Optional query param name for text payload (defaults to 'text') */
  textParam?: string;
}

function isPiiEntry(key: string, value: string): boolean {
  if (PII_KEY_PATTERN.test(key)) return true;
  if (EMAIL_VALUE_PATTERN.test(value)) return true;
  if (PHONE_VALUE_PATTERN.test(value)) return true;
  return false;
}

/**
 * Builds a messenger deep-link URL with a hard 152-ФЗ PII guard.
 * When consentChecked is false, personal data fields (name, phone, email, handles)
 * and any values resembling emails or phone numbers are completely stripped.
 */
export function buildSafeMessengerHref(input: SafeMessengerHrefInput): string {
  const {
    baseHref,
    fields = {},
    consentChecked,
    fallbackText = 'Здравствуйте. Хочу уточнить условия брони (демо-концепт Хребет).',
    textParam = 'text',
  } = input;

  const lines: string[] = [];

  for (const [key, rawValue] of Object.entries(fields)) {
    if (rawValue === null || rawValue === undefined) continue;
    const value = String(rawValue).trim();
    if (!value) continue;

    if (!consentChecked && isPiiEntry(key, value)) {
      continue;
    }

    lines.push(`${key}: ${value}`);
  }

  const sanitizedFallback = !consentChecked
    ? fallbackText
        .replace(EMAIL_VALUE_PATTERN, '')
        .replace(PHONE_VALUE_PATTERN, '')
        .replace(/\s{2,}/g, ' ')
        .trim()
    : fallbackText.trim();

  const message =
    lines.length > 0
      ? (sanitizedFallback ? `${sanitizedFallback}\n` : '') + lines.join('\n')
      : sanitizedFallback;

  if (!message) return baseHref;

  try {
    const url = new URL(baseHref);
    url.searchParams.set(textParam, message);
    return url.toString();
  } catch {
    const sep = baseHref.includes('?') ? '&' : '?';
    return `${baseHref}${sep}${encodeURIComponent(textParam)}=${encodeURIComponent(message)}`;
  }
}
