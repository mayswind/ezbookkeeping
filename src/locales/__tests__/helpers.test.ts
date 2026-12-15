import { describe, expect, it, vi } from 'vitest';
import { createI18n, useI18n as useVueI18n } from 'vue-i18n';

import { useI18n } from '@/locales/helpers.ts';

import { NumeralSystem, DecimalSeparator, DigitGroupingSymbol } from '@/core/numeral.ts';
import { DateRange } from '@/core/datetime.ts';
import { CalendarType } from '@/core/calendar.ts';

import ar from '@/locales/ar.json';
import en from '@/locales/en.json';
import pl from '@/locales/pl.json';
import ro from '@/locales/ro.json';
import ru from '@/locales/ru.json';
import sk from '@/locales/sk.json';
import sl from '@/locales/sl.json';
import uk from '@/locales/uk.json';
import zhHans from '@/locales/zh_Hans.json';

vi.mock('vue-i18n', { spy: true });
vi.mock('@/lib/settings.ts', () => ({ getAllLanguageMessagesCache: () => [] }));
vi.mock('@/lib/services.ts', () => ({ default: {} }));
vi.mock('@/stores/setting.ts', () => ({ useSettingsStore: () => ({}) }));
vi.mock('@/stores/exchangeRates.ts', () => ({ useExchangeRatesStore: () => ({}) }));
vi.mock('@/stores/user.ts', () => ({
    useUserStore: () => ({
        currentUserNumeralSystem: NumeralSystem.WesternArabicNumerals.type,
        currentUserDecimalSeparator: DecimalSeparator.Dot.type,
        currentUserDigitGroupingSymbol: DigitGroupingSymbol.Comma.type
    })
}));

function createFormatter(locale: string) {
    const i18n = createI18n({
        legacy: false,
        locale: locale,
        messages: { ar, en, pl, ro, ru, sk, sl, uk, 'zh-Hans': zhHans }
    });
    vi.mocked(useVueI18n).mockReturnValue(i18n.global as unknown as ReturnType<typeof useVueI18n>);

    return { formatter: useI18n(), locale: i18n.global.locale };
}

describe('formatPlural', () => {
    it('should accept a short key and interpolate the number', () => {
        const { formatter } = createFormatter('en');
        expect(formatter.formatPlural('recentNDays', 1)).toBe('Recent 1 day');
    });

    it('should interpolate a decimal number', () => {
        const { formatter } = createFormatter('en');
        expect(formatter.formatPlural('recentNDays', 1.5)).toBe('Recent 1.5 days');
    });

    it('should preserve decimal precision when selecting the plural form', () => {
        const { formatter } = createFormatter('ru');
        expect(formatter.formatPlural('recentNDays', 1.0001)).toBe('Последние 1.0001 дня');
    });

    it('should select the Chinese other form', () => {
        const { formatter } = createFormatter('zh-Hans');
        expect(formatter.formatPlural('recentNMonths', 1.5)).toBe('最近1.5个月');
    });

    it('should select the form using the current language after switching languages', () => {
        const { formatter, locale } = createFormatter('en');
        locale.value = 'ru';
        expect(formatter.formatPlural('recentNYears', 3)).toBe('Последние 3 года');
    });
});

describe('formatPlural for specific languages', () => {
    it('should select the Russian few form', () => {
        const { formatter } = createFormatter('ru');
        expect(formatter.formatPlural('recentNYears', 2)).toBe('Последние 2 года');
    });

    it('should select the Russian many form', () => {
        const { formatter } = createFormatter('ru');
        expect(formatter.formatPlural('recentNYears', 5)).toBe('Последние 5 лет');
    });

    it('should select the Russian one form for twenty-one', () => {
        const { formatter } = createFormatter('ru');
        expect(formatter.formatPlural('recentNDays', 21)).toBe('Последний 21 день');
    });

    it('should select the Arabic dual form without inserting a number', () => {
        const { formatter } = createFormatter('ar');
        expect(formatter.formatPlural('recentNYears', 2)).toBe('آخر عامين');
    });

    it('should preserve the Arabic plural form for seven days', () => {
        const { formatter } = createFormatter('ar');
        expect(formatter.formatPlural('recentNDays', 7)).toBe('آخر 7 أيام');
    });

    it('should preserve the Arabic singular accusative form for thirty days', () => {
        const { formatter } = createFormatter('ar');
        expect(formatter.formatPlural('recentNDays', 30)).toBe('آخر 30 يومًا');
    });

    it('should preserve the Arabic plural form for three years', () => {
        const { formatter } = createFormatter('ar');
        expect(formatter.formatPlural('recentNYears', 3)).toBe('آخر 3 أعوام');
    });

    it('should preserve the Polish many form for twelve months', () => {
        const { formatter } = createFormatter('pl');
        expect(formatter.formatPlural('recentNMonths', 12)).toBe('Ostatnie 12 miesięcy');
    });

    it('should preserve the Polish few form for twenty-four months', () => {
        const { formatter } = createFormatter('pl');
        expect(formatter.formatPlural('recentNMonths', 24)).toBe('Ostatnie 24 miesiące');
    });

    it('should preserve the Polish few form for two years', () => {
        const { formatter } = createFormatter('pl');
        expect(formatter.formatPlural('recentNYears', 2)).toBe('Ostatnie 2 lata');
    });

    it('should preserve the Polish many form for five years', () => {
        const { formatter } = createFormatter('pl');
        expect(formatter.formatPlural('recentNYears', 5)).toBe('Ostatnie 5 lat');
    });

    it('should omit the Romanian linker for seven days', () => {
        const { formatter } = createFormatter('ro');
        expect(formatter.formatPlural('recentNDays', 7)).toBe('Ultimele 7 zile');
    });

    it('should include the Romanian linker for thirty days', () => {
        const { formatter } = createFormatter('ro');
        expect(formatter.formatPlural('recentNDays', 30)).toBe('Ultimele 30 de zile');
    });

    it('should omit the Romanian linker for twelve months', () => {
        const { formatter } = createFormatter('ro');
        expect(formatter.formatPlural('recentNMonths', 12)).toBe('Ultimele 12 luni');
    });

    it('should include the Romanian linker for twenty-four months', () => {
        const { formatter } = createFormatter('ro');
        expect(formatter.formatPlural('recentNMonths', 24)).toBe('Ultimele 24 de luni');
    });

    it('should preserve the Russian many form for twelve months', () => {
        const { formatter } = createFormatter('ru');
        expect(formatter.formatPlural('recentNMonths', 12)).toBe('Последние 12 месяцев');
    });

    it('should preserve the Russian few form for twenty-four months', () => {
        const { formatter } = createFormatter('ru');
        expect(formatter.formatPlural('recentNMonths', 24)).toBe('Последние 24 месяца');
    });

    it('should preserve the Slovak adjective and noun forms for two years', () => {
        const { formatter } = createFormatter('sk');
        expect(formatter.formatPlural('recentNYears', 2)).toBe('Posledné 2 roky');
    });

    it('should preserve the Slovak adjective and noun forms for five years', () => {
        const { formatter } = createFormatter('sk');
        expect(formatter.formatPlural('recentNYears', 5)).toBe('Posledných 5 rokov');
    });

    it('should preserve the Slovenian dual form for two years', () => {
        const { formatter } = createFormatter('sl');
        expect(formatter.formatPlural('recentNYears', 2)).toBe('Zadnji 2 leti');
    });

    it('should preserve the Slovenian few form for three years', () => {
        const { formatter } = createFormatter('sl');
        expect(formatter.formatPlural('recentNYears', 3)).toBe('Zadnja 3 leta');
    });

    it('should preserve the Slovenian other form for five years', () => {
        const { formatter } = createFormatter('sl');
        expect(formatter.formatPlural('recentNYears', 5)).toBe('Zadnjih 5 let');
    });

    it('should preserve the Ukrainian many form for twelve months', () => {
        const { formatter } = createFormatter('uk');
        expect(formatter.formatPlural('recentNMonths', 12)).toBe('Останні 12 місяців');
    });

    it('should preserve the Ukrainian few form for twenty-four months', () => {
        const { formatter } = createFormatter('uk');
        expect(formatter.formatPlural('recentNMonths', 24)).toBe('Останні 24 місяці');
    });

    it('should preserve the Ukrainian few form for two years', () => {
        const { formatter } = createFormatter('uk');
        expect(formatter.formatPlural('recentNYears', 2)).toBe('Останні 2 роки');
    });

    it('should preserve the Ukrainian many form for five years', () => {
        const { formatter } = createFormatter('uk');
        expect(formatter.formatPlural('recentNYears', 5)).toBe('Останні 5 років');
    });
});

describe('formatDateRangeName', () => {
    it('should format date range name parameters using plural rules', () => {
        const { formatter } = createFormatter('ru');
        expect(formatter.formatDateRangeName(DateRange.RecentThreeYears)).toBe('Последние 3 года');
    });

    it('should preserve translation of date ranges without parameters', () => {
        const { formatter } = createFormatter('en');
        expect(formatter.formatDateRangeName(DateRange.Today)).toBe('Today');
    });
});

describe('month names', () => {
    it('should retain Gregorian long month names without a calendar argument', () => {
        const { formatter } = createFormatter('en');
        expect(formatter.getAllLongMonthNames()).toEqual([
            'January', 'February', 'March', 'April', 'May', 'June',
            'July', 'August', 'September', 'October', 'November', 'December'
        ]);
    });

    it('should retain Gregorian short month names for the Buddhist calendar', () => {
        const { formatter } = createFormatter('en');
        expect(formatter.getAllShortMonthNames(CalendarType.Buddhist)).toEqual([
            'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
            'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
        ]);
    });

    it('should return Persian long month names in calendar order', () => {
        const { formatter } = createFormatter('en');
        expect(formatter.getAllLongMonthNames(CalendarType.Persian)).toEqual([
            'فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور',
            'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'
        ]);
    });

    it('should return Persian short month names in calendar order', () => {
        const { formatter } = createFormatter('en');
        expect(formatter.getAllShortMonthNames(CalendarType.Persian)).toEqual([
            'فرو', 'ارد', 'خرد', 'تیر', 'مرد', 'شهر',
            'مهر', 'آبا', 'آذر', 'دی', 'بهم', 'اسف'
        ]);
    });
});
