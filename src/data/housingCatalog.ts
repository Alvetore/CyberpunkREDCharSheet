import { Language } from '../locales/i18n';

export type HousingGroupId = 'rent' | 'corporate' | 'owned' | 'temporary';

export interface HousingGroup {
  id: HousingGroupId;
  labelRu: string;
  labelEn: string;
}

export interface HousingOption {
  id: string;
  group: HousingGroupId;
  nameRu: string;
  nameEn: string;
  rentEb: number;
  buyEb?: number;
  nightlyEb?: number;
  sourceRu: string;
  sourceEn: string;
  legacy?: string[];
}

export const HOUSING_GROUPS: HousingGroup[] = [
  { id: 'rent', labelRu: 'Аренда и без жилья', labelEn: 'Rent & No Housing' },
  { id: 'corporate', labelRu: 'Корпоративное жильё (Менеджер)', labelEn: 'Corporate Housing (Exec)' },
  { id: 'owned', labelRu: 'В собственности (покупка, 0 eb/мес)', labelEn: 'Owned Property (Purchased, 0 eb/mo)' },
  { id: 'temporary', labelRu: 'Временное жильё (посуточно)', labelEn: 'Temporary Housing (Nightly)' },
];

export const HOUSING_OPTIONS: HousingOption[] = [
  {
    id: 'street',
    group: 'rent',
    nameRu: 'Жизнь на улице (0 eb)',
    nameEn: 'Living on the Street (0 eb)',
    rentEb: 0,
    sourceRu: 'CP:R 378',
    sourceEn: 'CP:R p. 378',
  },
  {
    id: 'vehicle',
    group: 'rent',
    nameRu: 'Жизнь на улице в транспорте (0 eb)',
    nameEn: 'Living on the Street in a Vehicle (0 eb)',
    rentEb: 0,
    sourceRu: 'CP:R 378',
    sourceEn: 'CP:R p. 378',
    legacy: ['Жизнь на улице в автомобиле (0 eb)', 'Living in your Vehicle (0 eb)'],
  },
  {
    id: 'vehicle_living_space',
    group: 'rent',
    nameRu: 'Транспорт с жилым отсеком (0 eb/мес)',
    nameEn: 'Vehicle with Housing Capacity (0 eb/mo)',
    rentEb: 0,
    sourceRu: 'CP:R 165 / Чёрный хром',
    sourceEn: 'CP:R p. 165 / Black Chrome',
    legacy: ['Транспорт с апгрейдом «Место для жилья» (0 eb/мес)'],
  },
  {
    id: 'cube_reduced',
    group: 'rent',
    nameRu: 'Куб-отель — снижение аренды (100 eb/мес)',
    nameEn: 'Cube Hotel — Rent Reduction (100 eb/mo)',
    rentEb: 100,
    sourceRu: 'DLC «Нет места лучше дома»',
    sourceEn: 'No Place Like Home DLC',
    legacy: ['Кубический отель — снижение аренды (100 eb/мес)'],
  },
  {
    id: 'cube',
    group: 'rent',
    nameRu: 'Куб-отель (500 eb/мес)',
    nameEn: 'Cube Hotel (500 eb/mo)',
    rentEb: 500,
    sourceRu: 'CP:R 378 / DLC «Контейнеры и отели»',
    sourceEn: 'CP:R p. 378 / Cargo Containers & Cube Hotels',
    legacy: ['Кубический отель (500 eb/мес)'],
  },
  {
    id: 'cargo',
    group: 'rent',
    nameRu: 'Грузовой контейнер (1 000 eb/мес)',
    nameEn: 'Cargo Container (1,000 eb/mo)',
    rentEb: 1000,
    buyEb: 15000,
    sourceRu: 'CP:R 379 / DLC «Контейнеры и отели»',
    sourceEn: 'CP:R p. 379 / Cargo Containers & Cube Hotels',
    legacy: ['Контейнер (1 000 eb/мес)', 'Cargo Container (1000 eb/мес)'],
  },
  {
    id: 'studio',
    group: 'rent',
    nameRu: 'Квартира-студия (1 500 eb/мес)',
    nameEn: 'Studio Apartment (1,500 eb/mo)',
    rentEb: 1500,
    buyEb: 25000,
    sourceRu: 'CP:R 379 / DLC «Конапты и студии»',
    sourceEn: 'CP:R p. 379 / Corporate Conapts & Studio Apartments',
  },
  {
    id: 'two_bed',
    group: 'rent',
    nameRu: 'Двуспальная квартира (2 500 eb/мес)',
    nameEn: 'Two-Bedroom Apartment (2,500 eb/mo)',
    rentEb: 2500,
    buyEb: 35000,
    sourceRu: 'CP:R 379',
    sourceEn: 'CP:R p. 379',
    legacy: ['Двухкомнатная квартира (2 500 eb/мес)'],
  },
  {
    id: 'upscale_conapt',
    group: 'rent',
    nameRu: 'Улучшенный конапт (7 500 eb/мес)',
    nameEn: 'Upscale Conapt (7,500 eb/mo)',
    rentEb: 7500,
    buyEb: 85000,
    sourceRu: 'CP:R 379',
    sourceEn: 'CP:R p. 379',
    legacy: ['Высококлассный конапт (7 500 eb/мес)'],
  },
  {
    id: 'penthouse',
    group: 'rent',
    nameRu: 'Роскошный пентхаус (15 000 eb/мес)',
    nameEn: 'Luxury Penthouse (15,000 eb/mo)',
    rentEb: 15000,
    buyEb: 150000,
    sourceRu: 'CP:R 380',
    sourceEn: 'CP:R p. 380',
  },

  {
    id: 'corp_conapt',
    group: 'corporate',
    nameRu: 'Корпоративный конапт (Менеджер, ранг 2+)',
    nameEn: 'Corporate Conapt (Corporate, Rank 2+)',
    rentEb: 0,
    sourceRu: 'CP:R 379 / DLC «Конапты и студии»',
    sourceEn: 'CP:R p. 379 / Corporate Conapts & Studio Apartments',
    legacy: ['Корпоративный конапт (Корпорация, ранг 2+)', 'Корпоративный конапт (Корпорация)', 'Corporate Conapt (Corporate)'],
  },
  {
    id: 'corp_beaverville_house',
    group: 'corporate',
    nameRu: 'Корпоративный дом в Бивервилле (Менеджер, ранг 7+)',
    nameEn: 'Corporate Beaverville House (Corporate, Rank 7+)',
    rentEb: 0,
    buyEb: 200000,
    sourceRu: 'CP:R 380',
    sourceEn: 'CP:R p. 380',
    legacy: ['Корпоративный дом в Бивервилле (Корпорация, ранг 7+)'],
  },
  {
    id: 'corp_beaverville_mcmansion',
    group: 'corporate',
    nameRu: 'Корпоративный особняк в Бивервилле (Менеджер, ранг 10)',
    nameEn: 'Corporate Beaverville McMansion (Corporate, Rank 10)',
    rentEb: 0,
    buyEb: 500000,
    sourceRu: 'CP:R 380',
    sourceEn: 'CP:R p. 380',
    legacy: ['Корпоративный особняк в Бивервилле (Корпорация, ранг 10)'],
  },

  {
    id: 'cargo_owned',
    group: 'owned',
    nameRu: 'Грузовой контейнер — в собственности (15 000 eb)',
    nameEn: 'Cargo Container — Owned (15,000 eb)',
    rentEb: 0,
    buyEb: 15000,
    sourceRu: 'CP:R 379',
    sourceEn: 'CP:R p. 379',
    legacy: ['Контейнер — в собственности (15 000 eb)'],
  },
  {
    id: 'studio_owned',
    group: 'owned',
    nameRu: 'Квартира-студия — в собственности (25 000 eb)',
    nameEn: 'Studio Apartment — Owned (25,000 eb)',
    rentEb: 0,
    buyEb: 25000,
    sourceRu: 'CP:R 379',
    sourceEn: 'CP:R p. 379',
  },
  {
    id: 'two_bed_owned',
    group: 'owned',
    nameRu: 'Двуспальная квартира — в собственности (35 000 eb)',
    nameEn: 'Two-Bedroom Apartment — Owned (35,000 eb)',
    rentEb: 0,
    buyEb: 35000,
    sourceRu: 'CP:R 379',
    sourceEn: 'CP:R p. 379',
    legacy: ['Двухкомнатная квартира — в собственности (35 000 eb)'],
  },
  {
    id: 'upscale_conapt_owned',
    group: 'owned',
    nameRu: 'Улучшенный конапт — в собственности (85 000 eb)',
    nameEn: 'Upscale Conapt — Owned (85,000 eb)',
    rentEb: 0,
    buyEb: 85000,
    sourceRu: 'CP:R 379',
    sourceEn: 'CP:R p. 379',
    legacy: ['Высококлассный конапт — в собственности (85 000 eb)'],
  },
  {
    id: 'penthouse_owned',
    group: 'owned',
    nameRu: 'Роскошный пентхаус — в собственности (150 000 eb)',
    nameEn: 'Luxury Penthouse — Owned (150,000 eb)',
    rentEb: 0,
    buyEb: 150000,
    sourceRu: 'CP:R 380',
    sourceEn: 'CP:R p. 380',
  },
  {
    id: 'beaverville_house_owned',
    group: 'owned',
    nameRu: 'Корпоративный дом в Бивервилле — в собственности (200 000 eb)',
    nameEn: 'Corporate Beaverville House — Owned (200,000 eb)',
    rentEb: 0,
    buyEb: 200000,
    sourceRu: 'CP:R 380',
    sourceEn: 'CP:R p. 380',
  },
  {
    id: 'beaverville_mcmansion_owned',
    group: 'owned',
    nameRu: 'Корпоративный особняк в Бивервилле — в собственности (500 000 eb)',
    nameEn: 'Corporate Beaverville McMansion — Owned (500,000 eb)',
    rentEb: 0,
    buyEb: 500000,
    sourceRu: 'CP:R 380',
    sourceEn: 'CP:R p. 380',
  },

  {
    id: 'hotel_night',
    group: 'temporary',
    nameRu: 'Отель на одну ночь (100 eb/ночь)',
    nameEn: 'Hotel for One Night (100 eb/night)',
    rentEb: 0,
    nightlyEb: 100,
    sourceRu: 'CP:R 376',
    sourceEn: 'CP:R p. 376',
  },
  {
    id: 'hotel_luxury_night',
    group: 'temporary',
    nameRu: 'Отель (роскошный) на одну ночь (500 eb/ночь)',
    nameEn: 'Hotel (Luxury) for One Night (500 eb/night)',
    rentEb: 0,
    nightlyEb: 500,
    sourceRu: 'CP:R 376',
    sourceEn: 'CP:R p. 376',
  },
];

export function findHousingOption(value: string): HousingOption | undefined {
  return HOUSING_OPTIONS.find(
    (h) => h.id === value || h.nameRu === value || h.nameEn === value || h.legacy?.includes(value)
  );
}

export function housingLabel(option: HousingOption, lang: Language): string {
  return lang === 'ru' ? option.nameRu : option.nameEn;
}

function formatEb(amount: number, lang: Language): string {
  return amount.toLocaleString(lang === 'ru' ? 'ru-RU' : 'en-US');
}

export function housingMeta(option: HousingOption, lang: Language): string {
  const parts: string[] = [];
  if (option.group === 'owned' && option.buyEb !== undefined) {
    parts.push(
      lang === 'ru'
        ? `В собственности (${formatEb(option.buyEb, lang)} eb), аренда 0 eb/мес`
        : `Owned (${formatEb(option.buyEb, lang)} eb), rent 0 eb/mo`
    );
  } else if (option.nightlyEb !== undefined) {
    parts.push(
      lang === 'ru'
        ? `Посуточно: ${formatEb(option.nightlyEb, lang)} eb/ночь`
        : `Nightly: ${formatEb(option.nightlyEb, lang)} eb/night`
    );
  } else if (option.group === 'corporate') {
    parts.push(lang === 'ru' ? 'Аренда: оплачивает корпорация' : 'Rent: covered by Corp');
    if (option.buyEb !== undefined) {
      parts.push(lang === 'ru' ? `покупка ${formatEb(option.buyEb, lang)} eb` : `buy ${formatEb(option.buyEb, lang)} eb`);
    }
  } else {
    parts.push(
      lang === 'ru'
        ? `Аренда: ${formatEb(option.rentEb, lang)} eb/мес`
        : `Rent: ${formatEb(option.rentEb, lang)} eb/mo`
    );
    if (option.buyEb !== undefined) {
      parts.push(lang === 'ru' ? `покупка ${formatEb(option.buyEb, lang)} eb` : `buy ${formatEb(option.buyEb, lang)} eb`);
    }
  }
  parts.push(lang === 'ru' ? option.sourceRu : option.sourceEn);
  return parts.join(' · ');
}
