export interface LodgeUnit {
  id: 'dom-01' | 'dom-02' | 'dom-03' | 'banya';
  code: string;
  name: string;
  shortLabel: string;
  kind: 'night' | 'session';
  elevationM: number;
  rateRub: number;
  rateLabel: string;
  areaM2: number;
  maxGuests: number;
  azimuthDeg: number;
  azimuthLabel: string;
  summary: string;
  amenities: string[];
  pinX: number;
  pinY: number;
  labelAlign: 'left' | 'right';
}

export interface AddonOption {
  id: 'tub' | 'transfer';
  label: string;
  priceRub: number;
  note: string;
}

export const DIRECT_PERKS_LINE = 'Завтрак, банный слот 2\u00A0ч, перенос за 7\u00A0дней';

export const LODGE_UNITS: LodgeUnit[] = [
  {
    id: 'dom-01',
    code: '01',
    name: 'Дом 01 · Панорама',
    shortLabel: 'Дом 01',
    kind: 'night',
    elevationM: 1420,
    rateRub: 24000,
    rateLabel: '24 000 ₽ / ночь',
    areaM2: 64,
    maxGuests: 4,
    azimuthDeg: 235,
    azimuthLabel: 'ЮЗ · 235°',
    summary: 'Крайний участок на гребне с витражом 5 м в сторону ущелья и дровяной печью.',
    amenities: [
      'Панорамное остекление на склон',
      'Две спальные зоны (кровать 180 см и диван)',
      'Печь-камин, запас берёзовых дров',
      'Кухня с плитой, туркой и посудой',
    ],
    pinX: 468,
    pinY: 164,
    labelAlign: 'right',
  },
  {
    id: 'dom-02',
    code: '02',
    name: 'Дом 02 · У леса',
    shortLabel: 'Дом 02',
    kind: 'night',
    elevationM: 1395,
    rateRub: 19500,
    rateLabel: '19 500 ₽ / ночь',
    areaM2: 48,
    maxGuests: 2,
    azimuthDeg: 270,
    azimuthLabel: 'З · 270°',
    summary: 'Камерный дом для двоих на кромке хвойного склона с закрытой деревянной верандой.',
    amenities: [
      'Западный свет и защита от ветра сосны',
      'Кровать 160 см, льняное постельное бельё',
      'Тёплый пол из дубовой доски',
      'Терраса 14 м² с двумя креслами',
    ],
    pinX: 292,
    pinY: 282,
    labelAlign: 'left',
  },
  {
    id: 'dom-03',
    code: '03',
    name: 'Дом 03 · С горячим чаном',
    shortLabel: 'Дом 03',
    kind: 'night',
    elevationM: 1410,
    rateRub: 28000,
    rateLabel: '28 000 ₽ / ночь',
    areaM2: 72,
    maxGuests: 4,
    azimuthDeg: 185,
    azimuthLabel: 'Ю · 185°',
    summary: 'Старший дом с собственной базальтовой террасой и встроенным кедровым чаном.',
    amenities: [
      'Личный кедровый чан на дровах (38–40 °C)',
      'Южный вид на основной хребет',
      'Гостиная с травертиновым столом',
      'Две отдельные спальни и сушилка для обуви',
    ],
    pinX: 606,
    pinY: 232,
    labelAlign: 'left',
  },
  {
    id: 'banya',
    code: '04',
    name: 'Баня и терраса',
    shortLabel: 'Баня',
    kind: 'session',
    elevationM: 1380,
    rateRub: 14000,
    rateLabel: '14 000 ₽ / 3 часа',
    areaM2: 52,
    maxGuests: 6,
    azimuthDeg: 305,
    azimuthLabel: 'СЗ · 305°',
    summary: 'Отдельно стоящая парная из термоосины с купелью на нижней площадке склона.',
    amenities: [
      'Парная на дровах до 90 °C',
      'Открытая терраса с видом на долину',
      'Травяной чай, полотенца и веники',
      'Предварительная топка за 2 часа до слота',
    ],
    pinX: 182,
    pinY: 368,
    labelAlign: 'right',
  },
];

export const ADDON_OPTIONS: AddonOption[] = [
  {
    id: 'tub',
    label: 'Горячий чан',
    priceRub: 4500,
    note: 'Растопка на вечер, 38–40 °C',
  },
  {
    id: 'transfer',
    label: 'Трансфер из аэропорта',
    priceRub: 3500,
    note: 'Внедорожник в одну сторону',
  },
];

export function formatRub(amount: number): string {
  return `${new Intl.NumberFormat('ru-RU').format(Math.round(amount))} ₽`;
}

export function formatRuDate(iso: string): string {
  if (!iso) return 'не указана';
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return iso;
  const d = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return new Intl.DateTimeFormat('ru-RU', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  })
    .format(d)
    .replace(/\./g, '')
    .replace(/\s*г$/i, '')
    .trim();
}

export function getDefaultCheckIn(): string {
  const date = new Date(Date.now() + 7 * 86400_000);
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
