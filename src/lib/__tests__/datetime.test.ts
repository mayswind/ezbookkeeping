import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import moment from 'moment-timezone';

import { DEFAULT_CONTENT as chineseCalendarLocaleData } from '@/locales/calendar/chinese/index.ts';
import { DEFAULT_CONTENT as persianCalendarLocaleData } from '@/locales/calendar/persian/index.ts';

import { NumeralSystem } from '@/core/numeral.ts';
import { type DateTimeFormatOptions, WeekDay, KnownDateTimeFormat } from '@/core/datetime.ts';
import { CalendarType } from '@/core/calendar.ts';

import {
    getAllowedGregorianYearRange,
    getCurrentDateTime,
    isAllowedYear,
    isAllowedMonth1Base,
    isAllowedDayOfMonth,
    getUtcOffsetByUtcOffsetMinutes,
    getUtcOffsetMinutesByUtcOffset,
    parseDateTimeFromUnixTime,
    parseDateTimeFromKnownDateTimeFormat,
    parseDateTimeFromString,
    formatDateTimeToParts,
    getDayDifference,
    getAllBillingCyclesStartAndEndUnixTimes,
    getShiftedDateRange,
    getCombinedDateTimeWithYear,
    getCombinedDateTimeWithMonth,
    getCombinedDateTimeWithDay,
    getCombinedDateWithTimeValues,
    generateCalendarGridData
} from '@/lib/datetime.ts';

function toUnixTime(dateTime: string, timezone: string): number {
    return parseDateTimeFromUnixTime(0)
        .setTimezoneByIANATimeZoneName(timezone)
        .set({ dayOfMonth: 1 })
        .set({
            year: parseInt(dateTime.substring(0, 4), 10),
            month: parseInt(dateTime.substring(5, 7), 10),
            dayOfMonth: parseInt(dateTime.substring(8, 10), 10),
            hour: parseInt(dateTime.substring(11, 13), 10),
            minute: parseInt(dateTime.substring(14, 16), 10),
            second: parseInt(dateTime.substring(17, 19), 10),
            millisecond: 0
        })
        .getUnixTime();
}

describe('getAllowedGregorianYearRange', () => {
    it('should start at 2000 and end five years after the current year', () => {
        expect(getAllowedGregorianYearRange()).toEqual([2000, getCurrentDateTime().getGregorianCalendarYear() + 5]);
    });
});

describe('isAllowedYear', () => {
    it('should allow the first Gregorian year', () => {
        expect(isAllowedYear(2000, CalendarType.Gregorian)).toBe(true);
    });

    it('should allow the last Gregorian year', () => {
        expect(isAllowedYear(getCurrentDateTime().getGregorianCalendarYear() + 5, CalendarType.Gregorian)).toBe(true);
    });

    it('should reject a Gregorian year below the range', () => {
        expect(isAllowedYear(1999, CalendarType.Gregorian)).toBe(false);
    });

    it('should reject a Gregorian year above the range', () => {
        expect(isAllowedYear(getCurrentDateTime().getGregorianCalendarYear() + 6, CalendarType.Gregorian)).toBe(false);
    });

    it('should allow the first Buddhist year', () => {
        expect(isAllowedYear(2543, CalendarType.Buddhist)).toBe(true);
    });

    it('should allow the last Buddhist year', () => {
        expect(isAllowedYear(getCurrentDateTime().getGregorianCalendarYear() + 548, CalendarType.Buddhist)).toBe(true);
    });

    it('should reject a Buddhist year below the range', () => {
        expect(isAllowedYear(2542, CalendarType.Buddhist)).toBe(false);
    });

    it('should reject a Buddhist year above the range', () => {
        expect(isAllowedYear(getCurrentDateTime().getGregorianCalendarYear() + 549, CalendarType.Buddhist)).toBe(false);
    });

    it('should reject the unsupported Chinese calendar', () => {
        expect(isAllowedYear(2024, CalendarType.Chinese)).toBe(false);
    });

    it('should allow the Persian year at the start of the Gregorian year range', () => {
        expect(isAllowedYear(1378, CalendarType.Persian)).toBe(true);
    });

    it('should reject a Persian year below the Gregorian year range', () => {
        expect(isAllowedYear(1377, CalendarType.Persian)).toBe(false);
    });

    it('should allow the Persian year at the end of the Gregorian year range', () => {
        expect(isAllowedYear(getCurrentDateTime().getGregorianCalendarYear() + 5 - 621, CalendarType.Persian)).toBe(true);
    });

    it('should reject a Persian year above the Gregorian year range', () => {
        expect(isAllowedYear(getCurrentDateTime().getGregorianCalendarYear() + 5 - 620, CalendarType.Persian)).toBe(false);
    });
});

describe('isAllowedMonth1Base', () => {
    it('should allow the first month for the Gregorian calendar', () => {
        const date = parseDateTimeFromUnixTime(toUnixTime('2024-02-15 12:00:00', 'UTC')).setTimezoneByUtcOffsetMinutes(0);

        expect(isAllowedMonth1Base(date, 1, CalendarType.Gregorian)).toBe(true);
    });

    it('should allow the last month for the Gregorian calendar', () => {
        const date = parseDateTimeFromUnixTime(toUnixTime('2024-02-15 12:00:00', 'UTC')).setTimezoneByUtcOffsetMinutes(0);

        expect(isAllowedMonth1Base(date, 12, CalendarType.Gregorian)).toBe(true);
    });

    it('should reject month zero for the Gregorian calendar', () => {
        const date = parseDateTimeFromUnixTime(toUnixTime('2024-02-15 12:00:00', 'UTC')).setTimezoneByUtcOffsetMinutes(0);

        expect(isAllowedMonth1Base(date, 0, CalendarType.Gregorian)).toBe(false);
    });

    it('should reject month thirteen for the Gregorian calendar', () => {
        const date = parseDateTimeFromUnixTime(toUnixTime('2024-02-15 12:00:00', 'UTC')).setTimezoneByUtcOffsetMinutes(0);

        expect(isAllowedMonth1Base(date, 13, CalendarType.Gregorian)).toBe(false);
    });

    it('should allow the first month for the Buddhist calendar', () => {
        const date = parseDateTimeFromUnixTime(toUnixTime('2024-02-15 12:00:00', 'UTC')).setTimezoneByUtcOffsetMinutes(0);

        expect(isAllowedMonth1Base(date, 1, CalendarType.Buddhist)).toBe(true);
    });

    it('should allow the last month for the Buddhist calendar', () => {
        const date = parseDateTimeFromUnixTime(toUnixTime('2024-02-15 12:00:00', 'UTC')).setTimezoneByUtcOffsetMinutes(0);

        expect(isAllowedMonth1Base(date, 12, CalendarType.Buddhist)).toBe(true);
    });

    it('should reject month zero for the Buddhist calendar', () => {
        const date = parseDateTimeFromUnixTime(toUnixTime('2024-02-15 12:00:00', 'UTC')).setTimezoneByUtcOffsetMinutes(0);

        expect(isAllowedMonth1Base(date, 0, CalendarType.Buddhist)).toBe(false);
    });

    it('should reject month thirteen for the Buddhist calendar', () => {
        const date = parseDateTimeFromUnixTime(toUnixTime('2024-02-15 12:00:00', 'UTC')).setTimezoneByUtcOffsetMinutes(0);

        expect(isAllowedMonth1Base(date, 13, CalendarType.Buddhist)).toBe(false);
    });

    it('should allow the first month for the Persian calendar', () => {
        const date = parseDateTimeFromUnixTime(toUnixTime('2024-02-15 12:00:00', 'UTC')).setTimezoneByUtcOffsetMinutes(0);

        expect(isAllowedMonth1Base(date, 1, CalendarType.Persian)).toBe(true);
    });

    it('should allow the last month for the Persian calendar', () => {
        const date = parseDateTimeFromUnixTime(toUnixTime('2024-02-15 12:00:00', 'UTC')).setTimezoneByUtcOffsetMinutes(0);

        expect(isAllowedMonth1Base(date, 12, CalendarType.Persian)).toBe(true);
    });

    it('should reject month zero for the Persian calendar', () => {
        const date = parseDateTimeFromUnixTime(toUnixTime('2024-02-15 12:00:00', 'UTC')).setTimezoneByUtcOffsetMinutes(0);

        expect(isAllowedMonth1Base(date, 0, CalendarType.Persian)).toBe(false);
    });

    it('should reject month thirteen for the Persian calendar', () => {
        const date = parseDateTimeFromUnixTime(toUnixTime('2024-02-15 12:00:00', 'UTC')).setTimezoneByUtcOffsetMinutes(0);

        expect(isAllowedMonth1Base(date, 13, CalendarType.Persian)).toBe(false);
    });

    it('should reject the unsupported Chinese calendar', () => {
        const date = parseDateTimeFromUnixTime(toUnixTime('2024-02-15 12:00:00', 'UTC')).setTimezoneByUtcOffsetMinutes(0);

        expect(isAllowedMonth1Base(date, 1, CalendarType.Chinese)).toBe(false);
    });
});

describe('isAllowedDayOfMonth', () => {
    it('should allow the first Gregorian day', () => {
        const date = parseDateTimeFromUnixTime(toUnixTime('2024-02-15 12:00:00', 'UTC')).setTimezoneByUtcOffsetMinutes(0);

        expect(isAllowedDayOfMonth(date, 1, CalendarType.Gregorian)).toBe(true);
    });

    it('should allow Gregorian leap day', () => {
        const date = parseDateTimeFromUnixTime(toUnixTime('2024-02-15 12:00:00', 'UTC')).setTimezoneByUtcOffsetMinutes(0);

        expect(isAllowedDayOfMonth(date, 29, CalendarType.Gregorian)).toBe(true);
    });

    it('should reject Gregorian leap day in a common year', () => {
        const date = parseDateTimeFromUnixTime(toUnixTime('2023-02-15 12:00:00', 'UTC')).setTimezoneByUtcOffsetMinutes(0);

        expect(isAllowedDayOfMonth(date, 29, CalendarType.Gregorian)).toBe(false);
    });

    it('should reject Gregorian day zero', () => {
        const date = parseDateTimeFromUnixTime(toUnixTime('2024-02-15 12:00:00', 'UTC')).setTimezoneByUtcOffsetMinutes(0);

        expect(isAllowedDayOfMonth(date, 0, CalendarType.Gregorian)).toBe(false);
    });

    it('should reject day 31 in a thirty day Gregorian month', () => {
        const date = parseDateTimeFromUnixTime(toUnixTime('2024-04-15 12:00:00', 'UTC')).setTimezoneByUtcOffsetMinutes(0);

        expect(isAllowedDayOfMonth(date, 31, CalendarType.Gregorian)).toBe(false);
    });

    it('should allow Buddhist leap day', () => {
        const date = parseDateTimeFromUnixTime(toUnixTime('2024-02-15 12:00:00', 'UTC')).setTimezoneByUtcOffsetMinutes(0);

        expect(isAllowedDayOfMonth(date, 29, CalendarType.Buddhist)).toBe(true);
    });

    it('should reject Buddhist leap day in a common year', () => {
        const date = parseDateTimeFromUnixTime(toUnixTime('2023-02-15 12:00:00', 'UTC')).setTimezoneByUtcOffsetMinutes(0);

        expect(isAllowedDayOfMonth(date, 29, CalendarType.Buddhist)).toBe(false);
    });

    it('should reject Buddhist day zero', () => {
        const date = parseDateTimeFromUnixTime(toUnixTime('2024-02-15 12:00:00', 'UTC')).setTimezoneByUtcOffsetMinutes(0);

        expect(isAllowedDayOfMonth(date, 0, CalendarType.Buddhist)).toBe(false);
    });

    it('should reject the unsupported Chinese calendar', () => {
        const date = parseDateTimeFromUnixTime(toUnixTime('2024-02-15 12:00:00', 'UTC')).setTimezoneByUtcOffsetMinutes(0);

        expect(isAllowedDayOfMonth(date, 1, CalendarType.Chinese)).toBe(false);
    });

    it('should allow day 30 in the seventh Persian month', () => {
        const date = parseDateTimeFromUnixTime(toUnixTime('2024-09-22 12:00:00', 'UTC')).setTimezoneByUtcOffsetMinutes(0);

        expect(isAllowedDayOfMonth(date, 30, CalendarType.Persian)).toBe(true);
    });

    it('should allow day 29 in the last month of a Persian common year', () => {
        const date = parseDateTimeFromUnixTime(toUnixTime('2024-03-19 12:00:00', 'UTC')).setTimezoneByUtcOffsetMinutes(0);

        expect(isAllowedDayOfMonth(date, 29, CalendarType.Persian)).toBe(true);
    });

    it('should reject day 32 in the first Persian month', () => {
        const date = parseDateTimeFromUnixTime(toUnixTime('2024-03-20 12:00:00', 'UTC')).setTimezoneByUtcOffsetMinutes(0);

        expect(isAllowedDayOfMonth(date, 32, CalendarType.Persian)).toBe(false);
    });

    it('should allow day 31 in the first Persian month', () => {
        const date = parseDateTimeFromUnixTime(toUnixTime('2024-03-20 12:00:00', 'UTC')).setTimezoneByUtcOffsetMinutes(0);

        expect(isAllowedDayOfMonth(date, 31, CalendarType.Persian)).toBe(true);
    });

    it('should reject day 31 in the seventh Persian month', () => {
        const date = parseDateTimeFromUnixTime(toUnixTime('2024-09-22 12:00:00', 'UTC')).setTimezoneByUtcOffsetMinutes(0);

        expect(isAllowedDayOfMonth(date, 31, CalendarType.Persian)).toBe(false);
    });

    it('should allow day 30 in the last month of a Persian leap year', () => {
        const date = parseDateTimeFromUnixTime(toUnixTime('2025-03-20 12:00:00', 'UTC')).setTimezoneByUtcOffsetMinutes(0);

        expect(isAllowedDayOfMonth(date, 30, CalendarType.Persian)).toBe(true);
    });

    it('should reject day 30 in the last month of a Persian common year', () => {
        const date = parseDateTimeFromUnixTime(toUnixTime('2024-03-19 12:00:00', 'UTC')).setTimezoneByUtcOffsetMinutes(0);

        expect(isAllowedDayOfMonth(date, 30, CalendarType.Persian)).toBe(false);
    });

    it('should reject day zero in the Persian calendar', () => {
        const date = parseDateTimeFromUnixTime(toUnixTime('2024-03-20 12:00:00', 'UTC')).setTimezoneByUtcOffsetMinutes(0);

        expect(isAllowedDayOfMonth(date, 0, CalendarType.Persian)).toBe(false);
    });
});

describe('getUtcOffsetByUtcOffsetMinutes', () => {
    it('should format zero', () => {
        expect(getUtcOffsetByUtcOffsetMinutes(0)).toBe('+00:00');
    });

    it('should format positive whole hours', () => {
        expect(getUtcOffsetByUtcOffsetMinutes(480)).toBe('+08:00');
    });

    it('should format negative whole hours', () => {
        expect(getUtcOffsetByUtcOffsetMinutes(-300)).toBe('-05:00');
    });

    it('should format positive half hours', () => {
        expect(getUtcOffsetByUtcOffsetMinutes(330)).toBe('+05:30');
    });

    it('should format negative half hours', () => {
        expect(getUtcOffsetByUtcOffsetMinutes(-210)).toBe('-03:30');
    });

    it('should format quarter hours', () => {
        expect(getUtcOffsetByUtcOffsetMinutes(345)).toBe('+05:45');
    });

    it('should format a positive minute', () => {
        expect(getUtcOffsetByUtcOffsetMinutes(1)).toBe('+00:01');
    });

    it('should format a negative minute', () => {
        expect(getUtcOffsetByUtcOffsetMinutes(-1)).toBe('-00:01');
    });

    it('should format the easternmost supported timezone', () => {
        expect(getUtcOffsetByUtcOffsetMinutes(840)).toBe('+14:00');
    });

    it('should format the westernmost supported timezone', () => {
        expect(getUtcOffsetByUtcOffsetMinutes(-720)).toBe('-12:00');
    });

});

describe('getUtcOffsetMinutesByUtcOffset', () => {
    it('should parse UTC', () => {
        expect(getUtcOffsetMinutesByUtcOffset('Z')).toBe(0);
    });

    it('should parse lowercase UTC', () => {
        expect(getUtcOffsetMinutesByUtcOffset('z')).toBe(0);
    });

    it('should parse zero', () => {
        expect(getUtcOffsetMinutesByUtcOffset('+00:00')).toBe(0);
    });

    it('should parse positive hours', () => {
        expect(getUtcOffsetMinutesByUtcOffset('+08:00')).toBe(480);
    });

    it('should parse negative hours', () => {
        expect(getUtcOffsetMinutesByUtcOffset('-05:00')).toBe(-300);
    });

    it('should parse positive half hours', () => {
        expect(getUtcOffsetMinutesByUtcOffset('+05:30')).toBe(330);
    });

    it('should parse negative half hours', () => {
        expect(getUtcOffsetMinutesByUtcOffset('-03:30')).toBe(-210);
    });

    it('should parse quarter hours', () => {
        expect(getUtcOffsetMinutesByUtcOffset('+05:45')).toBe(345);
    });

    it('should parse a positive minute', () => {
        expect(getUtcOffsetMinutesByUtcOffset('+00:01')).toBe(1);
    });

    it('should parse a negative minute', () => {
        expect(getUtcOffsetMinutesByUtcOffset('-00:01')).toBe(-1);
    });

    it('should parse compact positive offsets', () => {
        expect(getUtcOffsetMinutesByUtcOffset('+0545')).toBe(345);
    });

    it('should parse compact negative offsets', () => {
        expect(getUtcOffsetMinutesByUtcOffset('-0330')).toBe(-210);
    });

    it('should parse the maximum accepted offset', () => {
        expect(getUtcOffsetMinutesByUtcOffset('+14:00')).toBe(840);
    });

    it('should parse the minimum accepted offset', () => {
        expect(getUtcOffsetMinutesByUtcOffset('-12:00')).toBe(-720);
    });

    it('should normalize a negative zero offset', () => {
        expect(getUtcOffsetMinutesByUtcOffset('-00:00')).toBe(0);
    });

    it('should parse an hours only offset', () => {
        expect(getUtcOffsetMinutesByUtcOffset('+08')).toBe(480);
    });

    it('should reject a timezone beyond the easternmost offset', () => {
        expect(getUtcOffsetMinutesByUtcOffset('+14:01')).toBeUndefined();
    });

    it('should reject a timezone beyond the westernmost offset', () => {
        expect(getUtcOffsetMinutesByUtcOffset('-12:01')).toBeUndefined();
    });

    it('should reject empty input', () => {
        expect(getUtcOffsetMinutesByUtcOffset('')).toBeUndefined();
    });

    it('should reject a missing sign', () => {
        expect(getUtcOffsetMinutesByUtcOffset('08:00')).toBeUndefined();
    });

    it('should reject incomplete hours', () => {
        expect(getUtcOffsetMinutesByUtcOffset('+8:00')).toBeUndefined();
    });

    it('should reject incomplete minutes', () => {
        expect(getUtcOffsetMinutesByUtcOffset('+08:0')).toBeUndefined();
    });

    it('should reject an incorrect separator', () => {
        expect(getUtcOffsetMinutesByUtcOffset('+08/00')).toBeUndefined();
    });

    it('should reject an invalid hour', () => {
        expect(getUtcOffsetMinutesByUtcOffset('+24:00')).toBeUndefined();
    });

    it('should reject an invalid minute', () => {
        expect(getUtcOffsetMinutesByUtcOffset('+08:60')).toBeUndefined();
    });

    it('should reject letters in the offset', () => {
        expect(getUtcOffsetMinutesByUtcOffset('+0a:00')).toBeUndefined();
    });

    it('should reject partially numeric minutes', () => {
        expect(getUtcOffsetMinutesByUtcOffset('+08:3a')).toBeUndefined();
    });

    it('should reject trailing text', () => {
        expect(getUtcOffsetMinutesByUtcOffset('+08:00x')).toBeUndefined();
    });

    it('should reject surrounding whitespace', () => {
        expect(getUtcOffsetMinutesByUtcOffset(' +08:00')).toBeUndefined();
    });

    it('should reject localized digits', () => {
        expect(getUtcOffsetMinutesByUtcOffset('+٠٨:٠٠')).toBeUndefined();
    });

});

describe('formatDateTimeToParts', () => {
    const options: DateTimeFormatOptions = {
        numeralSystem: NumeralSystem.WesternArabicNumerals,
        calendarType: CalendarType.Gregorian,
        localeData: moment.localeData('en'),
        chineseCalendarLocaleData: chineseCalendarLocaleData,
        persianCalendarLocaleData: persianCalendarLocaleData
    };

    it('should retain literals and mark only requested tokens editable', () => {
        const date = parseDateTimeFromUnixTime(toUnixTime('2024-02-29 14:30:05', 'UTC')).setTimezoneByUtcOffsetMinutes(0);

        expect(formatDateTimeToParts(date, 'YYYY-MM-DD', options, 'YM')).toEqual([
            { token: 'YYYY', value: '2024', editable: true },
            { token: '-', value: '-', editable: false },
            { token: 'MM', value: '02', editable: true },
            { token: '-', value: '-', editable: false },
            { token: 'DD', value: '29', editable: false }
        ]);
    });

    it('should leave all parts read only without editable tokens', () => {
        const date = parseDateTimeFromUnixTime(toUnixTime('2024-02-29 14:30:05', 'UTC')).setTimezoneByUtcOffsetMinutes(0);

        expect(date.formatToParts('HH:mm:ss', options)).toEqual([
            { token: 'HH', value: '14', editable: false },
            { token: ':', value: ':', editable: false },
            { token: 'mm', value: '30', editable: false },
            { token: ':', value: ':', editable: false },
            { token: 'ss', value: '05', editable: false }
        ]);
    });

    it('should support textual months and twelve hour time', () => {
        const date = parseDateTimeFromUnixTime(toUnixTime('2024-02-29 14:30:05', 'UTC')).setTimezoneByUtcOffsetMinutes(0);

        expect(formatDateTimeToParts(date, 'MMMM hh A', options, 'MhA')).toEqual([
            { token: 'MMMM', value: 'February', editable: true },
            { token: ' ', value: ' ', editable: false },
            { token: 'hh', value: '02', editable: true },
            { token: ' ', value: ' ', editable: false },
            { token: 'A', value: 'PM', editable: true }
        ]);
    });

    it('should format localized digits without changing token names', () => {
        const date = parseDateTimeFromUnixTime(toUnixTime('2024-02-29 14:30:05', 'UTC')).setTimezoneByUtcOffsetMinutes(0);

        expect(formatDateTimeToParts(date, 'YYYY', { ...options, numeralSystem: NumeralSystem.PersianDigits }, 'Y')).toEqual([
            { token: 'YYYY', value: '۲۰۲۴', editable: true }
        ]);
    });

    it('should format a Buddhist year', () => {
        const date = parseDateTimeFromUnixTime(toUnixTime('2024-02-29 14:30:05', 'UTC')).setTimezoneByUtcOffsetMinutes(0);

        expect(formatDateTimeToParts(date, 'YYYY', { ...options, calendarType: CalendarType.Buddhist }, 'Y')).toEqual([
            { token: 'YYYY', value: '2567', editable: true }
        ]);
    });

    it('should format the Persian new year', () => {
        const date = parseDateTimeFromUnixTime(toUnixTime('2024-03-20 14:30:05', 'UTC')).setTimezoneByUtcOffsetMinutes(0);

        expect(formatDateTimeToParts(date, 'YYYY/M/D', { ...options, calendarType: CalendarType.Persian }, 'YMD')).toEqual([
            { token: 'YYYY', value: '1403', editable: true },
            { token: '/', value: '/', editable: false },
            { token: 'M', value: '1', editable: true },
            { token: '/', value: '/', editable: false },
            { token: 'D', value: '1', editable: true }
        ]);
    });

    it('should return no parts for an empty format', () => {
        const date = parseDateTimeFromUnixTime(toUnixTime('2024-02-29 14:30:05', 'UTC')).setTimezoneByUtcOffsetMinutes(0);

        expect(formatDateTimeToParts(date, '', options, 'YMD')).toEqual([]);
    });
});

describe('parseDateTimeFromKnownDateTimeFormat', () => {
    const options: DateTimeFormatOptions = {
        numeralSystem: NumeralSystem.WesternArabicNumerals,
        calendarType: CalendarType.Gregorian,
        localeData: moment.localeData('en'),
        chineseCalendarLocaleData: chineseCalendarLocaleData,
        persianCalendarLocaleData: persianCalendarLocaleData
    };

    it('should parse DefaultDateTime', () => {
        const actual = parseDateTimeFromKnownDateTimeFormat('2024-03-05 14:30:15', KnownDateTimeFormat.DefaultDateTime, options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-03-05');
        expect(actual?.getHour()).toBe(14);
        expect(actual?.getMinute()).toBe(30);
        expect(actual?.getSecond()).toBe(15);
    });

    it('should parse DefaultDateTimeWithTimezone', () => {
        const actual = parseDateTimeFromKnownDateTimeFormat('2024-03-05 14:30:15+08:00', KnownDateTimeFormat.DefaultDateTimeWithTimezone, options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-03-05');
        expect(actual?.getHour()).toBe(14);
        expect(actual?.getMinute()).toBe(30);
        expect(actual?.getSecond()).toBe(15);
        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(480);
    });

    it('should parse DefaultDateTimeWithoutSecond', () => {
        const actual = parseDateTimeFromKnownDateTimeFormat('2024-03-05 14:30', KnownDateTimeFormat.DefaultDateTimeWithoutSecond, options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-03-05');
        expect(actual?.getHour()).toBe(14);
        expect(actual?.getMinute()).toBe(30);
        expect(actual?.getSecond()).toBe(0);
    });

    it('should parse DefaultDate', () => {
        const actual = parseDateTimeFromKnownDateTimeFormat('2024-03-05', KnownDateTimeFormat.DefaultDate, options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-03-05');
        expect(actual?.getHour()).toBe(0);
        expect(actual?.getMinute()).toBe(0);
        expect(actual?.getSecond()).toBe(0);
    });

    it('should parse RFC3339', () => {
        const actual = parseDateTimeFromKnownDateTimeFormat('2024-03-05T14:30:15-05:30', KnownDateTimeFormat.RFC3339, options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-03-05');
        expect(actual?.getHour()).toBe(14);
        expect(actual?.getMinute()).toBe(30);
        expect(actual?.getSecond()).toBe(15);
        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(-330);
    });

    it('should parse YYYYMMDDSlashWithTime', () => {
        const actual = parseDateTimeFromKnownDateTimeFormat('2024/03/05 14:30:15', KnownDateTimeFormat.YYYYMMDDSlashWithTime, options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-03-05');
        expect(actual?.getHour()).toBe(14);
        expect(actual?.getMinute()).toBe(30);
        expect(actual?.getSecond()).toBe(15);
    });

    it('should parse MMDDYYYYSlashWithTime', () => {
        const actual = parseDateTimeFromKnownDateTimeFormat('03/05/2024 14:30:15', KnownDateTimeFormat.MMDDYYYYSlashWithTime, options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-03-05');
        expect(actual?.getHour()).toBe(14);
        expect(actual?.getMinute()).toBe(30);
        expect(actual?.getSecond()).toBe(15);
    });

    it('should parse DDMMYYYYSlashWithTime', () => {
        const actual = parseDateTimeFromKnownDateTimeFormat('05/03/2024 14:30:15', KnownDateTimeFormat.DDMMYYYYSlashWithTime, options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-03-05');
        expect(actual?.getHour()).toBe(14);
        expect(actual?.getMinute()).toBe(30);
        expect(actual?.getSecond()).toBe(15);
    });

    it('should parse YYYYMMDDDotWithTime', () => {
        const actual = parseDateTimeFromKnownDateTimeFormat('2024.03.05 14:30:15', KnownDateTimeFormat.YYYYMMDDDotWithTime, options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-03-05');
        expect(actual?.getHour()).toBe(14);
        expect(actual?.getMinute()).toBe(30);
        expect(actual?.getSecond()).toBe(15);
    });

    it('should parse MMDDYYYYDotWithTime', () => {
        const actual = parseDateTimeFromKnownDateTimeFormat('03.05.2024 14:30:15', KnownDateTimeFormat.MMDDYYYYDotWithTime, options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-03-05');
        expect(actual?.getHour()).toBe(14);
        expect(actual?.getMinute()).toBe(30);
        expect(actual?.getSecond()).toBe(15);
    });

    it('should parse DDMMYYYYDotWithTime', () => {
        const actual = parseDateTimeFromKnownDateTimeFormat('05.03.2024 14:30:15', KnownDateTimeFormat.DDMMYYYYDotWithTime, options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-03-05');
        expect(actual?.getHour()).toBe(14);
        expect(actual?.getMinute()).toBe(30);
        expect(actual?.getSecond()).toBe(15);
    });

    it('should parse MMDDYYYYDash', () => {
        const actual = parseDateTimeFromKnownDateTimeFormat('03-05-2024', KnownDateTimeFormat.MMDDYYYYDash, options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-03-05');
    });

    it('should parse DDMMYYYYDash', () => {
        const actual = parseDateTimeFromKnownDateTimeFormat('05-03-2024', KnownDateTimeFormat.DDMMYYYYDash, options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-03-05');
    });

    it('should parse YYYYMMDDSlash', () => {
        const actual = parseDateTimeFromKnownDateTimeFormat('2024/03/05', KnownDateTimeFormat.YYYYMMDDSlash, options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-03-05');
    });

    it('should parse MMDDYYYYSlash', () => {
        const actual = parseDateTimeFromKnownDateTimeFormat('03/05/2024', KnownDateTimeFormat.MMDDYYYYSlash, options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-03-05');
    });

    it('should parse DDMMYYYYSlash', () => {
        const actual = parseDateTimeFromKnownDateTimeFormat('05/03/2024', KnownDateTimeFormat.DDMMYYYYSlash, options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-03-05');
    });

    it('should parse YYYYMDSlash', () => {
        const actual = parseDateTimeFromKnownDateTimeFormat('2024/3/5', KnownDateTimeFormat.YYYYMDSlash, options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-03-05');
    });

    it('should parse MDYYYYSlash', () => {
        const actual = parseDateTimeFromKnownDateTimeFormat('3/5/2024', KnownDateTimeFormat.MDYYYYSlash, options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-03-05');
    });

    it('should parse DMYYYYSlash', () => {
        const actual = parseDateTimeFromKnownDateTimeFormat('5/3/2024', KnownDateTimeFormat.DMYYYYSlash, options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-03-05');
    });

    it('should parse YYYYMMDDDot', () => {
        const actual = parseDateTimeFromKnownDateTimeFormat('2024.03.05', KnownDateTimeFormat.YYYYMMDDDot, options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-03-05');
    });

    it('should parse MMDDYYYYDot', () => {
        const actual = parseDateTimeFromKnownDateTimeFormat('03.05.2024', KnownDateTimeFormat.MMDDYYYYDot, options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-03-05');
    });

    it('should parse DDMMYYYYDot', () => {
        const actual = parseDateTimeFromKnownDateTimeFormat('05.03.2024', KnownDateTimeFormat.DDMMYYYYDot, options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-03-05');
    });

    it('should parse YYYYMDDot', () => {
        const actual = parseDateTimeFromKnownDateTimeFormat('2024.3.5', KnownDateTimeFormat.YYYYMDDot, options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-03-05');
    });

    it('should parse MDYYYYDot', () => {
        const actual = parseDateTimeFromKnownDateTimeFormat('3.5.2024', KnownDateTimeFormat.MDYYYYDot, options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-03-05');
    });

    it('should parse DMYYYYDot', () => {
        const actual = parseDateTimeFromKnownDateTimeFormat('5.3.2024', KnownDateTimeFormat.DMYYYYDot, options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-03-05');
    });

    it('should parse YYYYMMDD', () => {
        const actual = parseDateTimeFromKnownDateTimeFormat('20240305', KnownDateTimeFormat.YYYYMMDD, options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-03-05');
    });

    it('should parse MMDDYYDash', () => {
        const actual = parseDateTimeFromKnownDateTimeFormat('03-05-24', KnownDateTimeFormat.MMDDYYDash, options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-03-05');
    });

    it('should parse MMDDYYSlash', () => {
        const actual = parseDateTimeFromKnownDateTimeFormat('03/05/24', KnownDateTimeFormat.MMDDYYSlash, options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-03-05');
    });

    it('should reject text that does not match the known format', () => {
        const actual = parseDateTimeFromKnownDateTimeFormat('2024/03/05', KnownDateTimeFormat.DefaultDate, options);

        expect(actual).toBeUndefined();
    });
});

describe('parseDateTimeFromString', () => {
    const options: DateTimeFormatOptions = {
        numeralSystem: NumeralSystem.WesternArabicNumerals,
        calendarType: CalendarType.Gregorian,
        localeData: moment.localeData('en'),
        chineseCalendarLocaleData: chineseCalendarLocaleData,
        persianCalendarLocaleData: persianCalendarLocaleData
    };

    it('should parse a Gregorian leap day', () => {
        const date = parseDateTimeFromString('2024-02-29 14:30:05', 'YYYY-MM-DD HH:mm:ss', options);

        expect(date?.getGregorianCalendarYear()).toBe(2024);
        expect(date?.getGregorianCalendarMonth()).toBe(2);
        expect(date?.getGregorianCalendarDay()).toBe(29);
        expect(date?.getHour()).toBe(14);
        expect(date?.getMinute()).toBe(30);
        expect(date?.getSecond()).toBe(5);
    });

    it('should parse a date without a time', () => {
        const date = parseDateTimeFromString('2024-02-29', 'YYYY-MM-DD', options);

        expect(date?.getGregorianCalendarYear()).toBe(2024);
        expect(date?.getGregorianCalendarMonth()).toBe(2);
        expect(date?.getGregorianCalendarDay()).toBe(29);
        expect(date?.getHour()).toBe(0);
        expect(date?.getMinute()).toBe(0);
        expect(date?.getSecond()).toBe(0);
    });

    it('should parse compact numeric dates', () => {
        const date = parseDateTimeFromString('20240229', 'YYYYMMDD', options);

        expect(date?.getGregorianCalendarYear()).toBe(2024);
        expect(date?.getGregorianCalendarMonth()).toBe(2);
        expect(date?.getGregorianCalendarDay()).toBe(29);
        expect(date?.getHour()).toBe(0);
        expect(date?.getMinute()).toBe(0);
        expect(date?.getSecond()).toBe(0);
    });

    it('should parse a two digit Gregorian year', () => {
        const date = parseDateTimeFromString('02/29/24', 'MM/DD/YY', options);

        expect(date?.getGregorianCalendarYear()).toBe(2024);
        expect(date?.getGregorianCalendarMonth()).toBe(2);
        expect(date?.getGregorianCalendarDay()).toBe(29);
        expect(date?.getHour()).toBe(0);
        expect(date?.getMinute()).toBe(0);
        expect(date?.getSecond()).toBe(0);
    });

    it('should default a year month to its first day', () => {
        const date = parseDateTimeFromString('2024-02', 'YYYY-MM', options);

        expect(date?.getGregorianCalendarYear()).toBe(2024);
        expect(date?.getGregorianCalendarMonth()).toBe(2);
        expect(date?.getGregorianCalendarDay()).toBe(1);
        expect(date?.getHour()).toBe(0);
        expect(date?.getMinute()).toBe(0);
        expect(date?.getSecond()).toBe(0);
    });

    it('should default a year to January first', () => {
        const date = parseDateTimeFromString('2024', 'YYYY', options);

        expect(date?.getGregorianCalendarYear()).toBe(2024);
        expect(date?.getGregorianCalendarMonth()).toBe(1);
        expect(date?.getGregorianCalendarDay()).toBe(1);
        expect(date?.getHour()).toBe(0);
        expect(date?.getMinute()).toBe(0);
        expect(date?.getSecond()).toBe(0);
    });

    it('should reject a Gregorian invalid leap day', () => {
        expect(parseDateTimeFromString('2025-02-29', 'YYYY-MM-DD', options)).toBeUndefined();
    });

    it('should reject month thirteen', () => {
        expect(parseDateTimeFromString('2024-13-01', 'YYYY-MM-DD', options)).toBeUndefined();
    });

    it('should reject day zero', () => {
        expect(parseDateTimeFromString('2024-01-00', 'YYYY-MM-DD', options)).toBeUndefined();
    });

    it('should parse single digit hour minute and second tokens', () => {
        const date = parseDateTimeFromString('2024-2-9 1:2:3 PM', 'YYYY-M-D h:m:s A', options);

        expect(date?.getGregorianCalendarYear()).toBe(2024);
        expect(date?.getGregorianCalendarMonth()).toBe(2);
        expect(date?.getGregorianCalendarDay()).toBe(9);
        expect(date?.getHour()).toBe(13);
        expect(date?.getMinute()).toBe(2);
        expect(date?.getSecond()).toBe(3);
    });

    it('should parse a named month and PM', () => {
        const date = parseDateTimeFromString('February 29, 2024 02:30:05 PM', 'MMMM D, YYYY hh:mm:ss A', options);

        expect(date?.getGregorianCalendarYear()).toBe(2024);
        expect(date?.getGregorianCalendarMonth()).toBe(2);
        expect(date?.getGregorianCalendarDay()).toBe(29);
        expect(date?.getHour()).toBe(14);
        expect(date?.getMinute()).toBe(30);
        expect(date?.getSecond()).toBe(5);
    });

    it('should parse midnight in twelve hour time', () => {
        const date = parseDateTimeFromString('Feb 29, 2024 12:00 AM', 'MMM D, YYYY hh:mm A', options);

        expect(date?.getGregorianCalendarYear()).toBe(2024);
        expect(date?.getGregorianCalendarMonth()).toBe(2);
        expect(date?.getGregorianCalendarDay()).toBe(29);
        expect(date?.getHour()).toBe(0);
        expect(date?.getMinute()).toBe(0);
        expect(date?.getSecond()).toBe(0);
    });

    it('should parse noon in twelve hour time', () => {
        const date = parseDateTimeFromString('Feb 29, 2024 12:00 PM', 'MMM D, YYYY hh:mm A', options);

        expect(date?.getGregorianCalendarYear()).toBe(2024);
        expect(date?.getGregorianCalendarMonth()).toBe(2);
        expect(date?.getGregorianCalendarDay()).toBe(29);
        expect(date?.getHour()).toBe(12);
        expect(date?.getMinute()).toBe(0);
        expect(date?.getSecond()).toBe(0);
    });

    it('should reject an invalid time', () => {
        expect(parseDateTimeFromString('2024-02-29 25:30', 'YYYY-MM-DD HH:mm', options)).toBeUndefined();
    });

    it('should reject an invalid twelve hour time', () => {
        expect(parseDateTimeFromString('2024-02-29 00:30 PM', 'YYYY-MM-DD hh:mm A', options)).toBeUndefined();
    });

    it('should accept a localized meridiem without relying on Moment locale parsing', () => {
        const localeData = { ...options.localeData, months: () => options.localeData.months(), monthsShort: () => options.localeData.monthsShort(), weekdays: () => options.localeData.weekdays(), weekdaysShort: () => options.localeData.weekdaysShort(), weekdaysMin: () => options.localeData.weekdaysMin(), meridiem: (hour: number) => hour < 12 ? '上午' : '下午' };
        const date = parseDateTimeFromString('2024年2月29日 下午 02:30:05', 'YYYY年M月D日 A hh:mm:ss', { ...options, localeData: localeData });

        expect(date?.getGregorianCalendarYear()).toBe(2024);
        expect(date?.getGregorianCalendarMonth()).toBe(2);
        expect(date?.getGregorianCalendarDay()).toBe(29);
        expect(date?.getHour()).toBe(14);
        expect(date?.getMinute()).toBe(30);
        expect(date?.getSecond()).toBe(5);
    });

    it('should parse a date with a matching weekday name', () => {
        const date = parseDateTimeFromString('Thursday 2024-02-29', 'dddd YYYY-MM-DD', options);

        expect(date?.getGregorianCalendarYear()).toBe(2024);
        expect(date?.getGregorianCalendarMonth()).toBe(2);
        expect(date?.getGregorianCalendarDay()).toBe(29);
        expect(date?.getHour()).toBe(0);
        expect(date?.getMinute()).toBe(0);
        expect(date?.getSecond()).toBe(0);
    });

    it('should match short weekday names', () => {
        const date = parseDateTimeFromString('Thu 2024-02-29', 'ddd YYYY-MM-DD', options);

        expect(date?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-02-29');
    });

    it('should match minimum weekday names', () => {
        const date = parseDateTimeFromString('Th 2024-02-29', 'dd YYYY-MM-DD', options);

        expect(date?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-02-29');
    });

    it('should reject a mismatched weekday', () => {
        expect(parseDateTimeFromString('Friday 2024-02-29', 'dddd YYYY-MM-DD', options)).toBeUndefined();
    });

    it('should parse bracketed literal text', () => {
        const date = parseDateTimeFromString('2024-02-29 at 14:30:05', 'YYYY-MM-DD [at] HH:mm:ss', options);

        expect(date?.getGregorianCalendarYear()).toBe(2024);
        expect(date?.getGregorianCalendarMonth()).toBe(2);
        expect(date?.getGregorianCalendarDay()).toBe(29);
        expect(date?.getHour()).toBe(14);
        expect(date?.getMinute()).toBe(30);
        expect(date?.getSecond()).toBe(5);
    });

    it('should match literal regular expression characters directly', () => {
        const date = parseDateTimeFromString('2024.02.29 (14:30:05)', 'YYYY.MM.DD (HH:mm:ss)', options);

        expect(date?.getGregorianCalendarYear()).toBe(2024);
        expect(date?.getGregorianCalendarMonth()).toBe(2);
        expect(date?.getGregorianCalendarDay()).toBe(29);
        expect(date?.getHour()).toBe(14);
        expect(date?.getMinute()).toBe(30);
        expect(date?.getSecond()).toBe(5);
    });

    it('should treat regular expression special characters as literals on both sides of a token', () => {
        const date = parseDateTimeFromString('.*2024.*', '.*YYYY.*', options);

        expect(date?.getGregorianCalendarYear()).toBe(2024);
    });

    it('should reject a mismatched separator', () => {
        expect(parseDateTimeFromString('2024/02/29', 'YYYY-MM-DD', options)).toBeUndefined();
    });

    it('should reject trailing text', () => {
        expect(parseDateTimeFromString('2024-02-29abc', 'YYYY-MM-DD', options)).toBeUndefined();
    });

    it('should parse a Z designator as UTC', () => {
        const date = parseDateTimeFromString('2024-02-29T14:30:05Z', 'YYYY-MM-DDTHH:mm:ssZ', options);

        expect(date?.getGregorianCalendarYear()).toBe(2024);
        expect(date?.getGregorianCalendarMonth()).toBe(2);
        expect(date?.getGregorianCalendarDay()).toBe(29);
        expect(date?.getHour()).toBe(14);
        expect(date?.getMinute()).toBe(30);
        expect(date?.getSecond()).toBe(5);
        expect(date?.getTimezoneUtcOffsetMinutes()).toBe(0);
    });

    it('should apply a positive timezone offset', () => {
        const date = parseDateTimeFromKnownDateTimeFormat('2024-02-29T14:30:05+08:00', KnownDateTimeFormat.RFC3339, options);

        expect(date?.getGregorianCalendarYear()).toBe(2024);
        expect(date?.getGregorianCalendarMonth()).toBe(2);
        expect(date?.getGregorianCalendarDay()).toBe(29);
        expect(date?.getHour()).toBe(14);
        expect(date?.getMinute()).toBe(30);
        expect(date?.getSecond()).toBe(5);
        expect(date?.getTimezoneUtcOffsetMinutes()).toBe(480);

    });

    it('should apply a negative timezone offset', () => {
        const date = parseDateTimeFromKnownDateTimeFormat('2024-02-29T14:30:05-05:30', KnownDateTimeFormat.RFC3339, options);

        expect(date?.getGregorianCalendarYear()).toBe(2024);
        expect(date?.getGregorianCalendarMonth()).toBe(2);
        expect(date?.getGregorianCalendarDay()).toBe(29);
        expect(date?.getHour()).toBe(14);
        expect(date?.getMinute()).toBe(30);
        expect(date?.getSecond()).toBe(5);
        expect(date?.getTimezoneUtcOffsetMinutes()).toBe(-330);

    });

    it('should retain a timezone offset smaller than sixteen minutes', () => {
        const date = parseDateTimeFromKnownDateTimeFormat('2024-02-29T14:30:05+00:05', KnownDateTimeFormat.RFC3339, options);

        expect(date?.getGregorianCalendarYear()).toBe(2024);
        expect(date?.getGregorianCalendarMonth()).toBe(2);
        expect(date?.getGregorianCalendarDay()).toBe(29);
        expect(date?.getHour()).toBe(14);
        expect(date?.getMinute()).toBe(30);
        expect(date?.getSecond()).toBe(5);
        expect(date?.getTimezoneUtcOffsetMinutes()).toBe(5);

    });

    it('should reject an invalid timezone', () => {
        expect(parseDateTimeFromString('2024-02-29T14:30:05+25:00', 'YYYY-MM-DDTHH:mm:ssZ', options)).toBeUndefined();
    });

    it('should parse a Buddhist leap day', () => {
        const date = parseDateTimeFromString('2567年2月29日 14:30:05', 'YYYY年M月D日 HH:mm:ss', { ...options, calendarType: CalendarType.Buddhist });

        expect(date?.getGregorianCalendarYear()).toBe(2024);
        expect(date?.getGregorianCalendarMonth()).toBe(2);
        expect(date?.getGregorianCalendarDay()).toBe(29);
        expect(date?.getHour()).toBe(14);
        expect(date?.getMinute()).toBe(30);
        expect(date?.getSecond()).toBe(5);
    });

    it('should reject a Buddhist invalid leap day', () => {
        expect(parseDateTimeFromString('2568-02-29', 'YYYY-MM-DD', { ...options, calendarType: CalendarType.Buddhist })).toBeUndefined();
    });

    it('should parse Persian new year', () => {
        const date = parseDateTimeFromString('1403/01/01 14:30:05', 'YYYY/MM/DD HH:mm:ss', { ...options, calendarType: CalendarType.Persian });

        expect(date?.getGregorianCalendarYear()).toBe(2024);
        expect(date?.getGregorianCalendarMonth()).toBe(3);
        expect(date?.getGregorianCalendarDay()).toBe(20);
        expect(date?.getHour()).toBe(14);
        expect(date?.getMinute()).toBe(30);
        expect(date?.getSecond()).toBe(5);
    });

    it('should parse Persian leap day with Persian digits', () => {
        const date = parseDateTimeFromString('۱۴۰۳/۱۲/۳۰ ۱۴:۳۰:۰۵', 'YYYY/MM/DD HH:mm:ss', { ...options, calendarType: CalendarType.Persian, numeralSystem: NumeralSystem.PersianDigits });

        expect(date?.getGregorianCalendarYear()).toBe(2025);
        expect(date?.getGregorianCalendarMonth()).toBe(3);
        expect(date?.getGregorianCalendarDay()).toBe(20);
        expect(date?.getHour()).toBe(14);
        expect(date?.getMinute()).toBe(30);
        expect(date?.getSecond()).toBe(5);
    });

    it('should parse a Persian named month', () => {
        const date = parseDateTimeFromString('1 فروردین 1403', 'D MMMM YYYY', { ...options, calendarType: CalendarType.Persian });

        expect(date?.getGregorianCalendarYear()).toBe(2024);
        expect(date?.getGregorianCalendarMonth()).toBe(3);
        expect(date?.getGregorianCalendarDay()).toBe(20);
        expect(date?.getHour()).toBe(0);
        expect(date?.getMinute()).toBe(0);
        expect(date?.getSecond()).toBe(0);
    });

    it('should reject a Persian invalid leap day', () => {
        expect(parseDateTimeFromString('1402-12-30', 'YYYY-MM-DD', { ...options, calendarType: CalendarType.Persian })).toBeUndefined();
    });

    it('should parse Eastern Arabic digits', () => {
        const date = parseDateTimeFromString('٢٠٢٤-٠٢-٢٩ ١٤:٣٠:٠٥', 'YYYY-MM-DD HH:mm:ss', { ...options, numeralSystem: NumeralSystem.EasternArabicNumerals });

        expect(date?.getGregorianCalendarYear()).toBe(2024);
        expect(date?.getGregorianCalendarMonth()).toBe(2);
        expect(date?.getGregorianCalendarDay()).toBe(29);
        expect(date?.getHour()).toBe(14);
        expect(date?.getMinute()).toBe(30);
        expect(date?.getSecond()).toBe(5);
    });

    it('should parse known formats using the requested calendar', () => {
        const date = parseDateTimeFromKnownDateTimeFormat('2567-02-29 14:30:05', KnownDateTimeFormat.DefaultDateTime, { ...options, calendarType: CalendarType.Buddhist });

        expect(date?.getGregorianCalendarYear()).toBe(2024);
        expect(date?.getGregorianCalendarMonth()).toBe(2);
        expect(date?.getGregorianCalendarDay()).toBe(29);
        expect(date?.getHour()).toBe(14);
        expect(date?.getMinute()).toBe(30);
        expect(date?.getSecond()).toBe(5);
    });

    it('should reject fractional second tokens that are not defined for formatting', () => {
        expect(parseDateTimeFromString('2024-02-29T14:30:05.123Z', 'YYYY-MM-DDTHH:mm:ss.SSSZ', options)).toBeUndefined();
    });

    it('should reject a lowercase meridiem token that is not defined for formatting', () => {
        expect(parseDateTimeFromString('2024-02-29 02:30 pm', 'YYYY-MM-DD hh:mm a', options)).toBeUndefined();
    });

});

describe('parseDateTimeFromString edge cases', () => {
    const options: DateTimeFormatOptions = {
        numeralSystem: NumeralSystem.WesternArabicNumerals,
        calendarType: CalendarType.Gregorian,
        localeData: moment.localeData('en'),
        chineseCalendarLocaleData: chineseCalendarLocaleData,
        persianCalendarLocaleData: persianCalendarLocaleData
    };

    beforeEach(() => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date('2024-05-15T12:00:00Z'));
        moment.tz.setDefault('UTC');
    });

    afterEach(() => {
        moment.tz.setDefault();
        vi.useRealTimers();
    });

    it('should reject an empty input', () => {
        expect(parseDateTimeFromString('', 'YYYY-MM-DD', options)).toBeUndefined();
    });

    it('should reject an empty format', () => {
        expect(parseDateTimeFromString('', '', options)).toBeUndefined();
    });

    it('should reject a format without parsed tokens', () => {
        expect(parseDateTimeFromString('hello', '[hello]', options)).toBeUndefined();
    });

    it('should reject a year when the format requires a full date', () => {
        expect(parseDateTimeFromString('2024', 'YYYY-MM-DD', options)).toBeUndefined();
    });

    it('should reject a year and month when the format requires a full date', () => {
        expect(parseDateTimeFromString('2024-02', 'YYYY-MM-DD', options)).toBeUndefined();
    });

    it('should reject a missing day after the date separator', () => {
        expect(parseDateTimeFromString('2024-02-', 'YYYY-MM-DD', options)).toBeUndefined();
    });

    it('should reject a missing minute field', () => {
        expect(parseDateTimeFromString('2024-02-29 14:', 'YYYY-MM-DD HH:mm', options)).toBeUndefined();
    });

    it('should reject a missing trailing literal', () => {
        expect(parseDateTimeFromString('2024-02', 'YYYY-MM-', options)).toBeUndefined();
    });

    it('should parse a zero padded year below one hundred', () => {
        const actual = parseDateTimeFromString('0099-12-31', 'YYYY-MM-DD', options);

        expect(actual?.getGregorianCalendarYear()).toBe(99);
        expect(actual?.getGregorianCalendarMonth()).toBe(12);
        expect(actual?.getGregorianCalendarDay()).toBe(31);
        expect(actual?.getHour()).toBe(0);
        expect(actual?.getMinute()).toBe(0);
        expect(actual?.getSecond()).toBe(0);
        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(0);
    });

    it('should resolve the lower two digit year boundary', () => {
        const actual = parseDateTimeFromString('68-12-31', 'YY-MM-DD', options);

        expect(actual?.getGregorianCalendarYear()).toBe(2068);
        expect(actual?.getGregorianCalendarMonth()).toBe(12);
        expect(actual?.getGregorianCalendarDay()).toBe(31);
        expect(actual?.getHour()).toBe(0);
        expect(actual?.getMinute()).toBe(0);
        expect(actual?.getSecond()).toBe(0);
        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(0);
    });

    it('should resolve the upper two digit year boundary', () => {
        const actual = parseDateTimeFromString('69-12-31', 'YY-MM-DD', options);

        expect(actual?.getGregorianCalendarYear()).toBe(1969);
        expect(actual?.getGregorianCalendarMonth()).toBe(12);
        expect(actual?.getGregorianCalendarDay()).toBe(31);
        expect(actual?.getHour()).toBe(0);
        expect(actual?.getMinute()).toBe(0);
        expect(actual?.getSecond()).toBe(0);
        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(0);
    });

    it('should reject one digit padded year', () => {
        expect(parseDateTimeFromString('2-02-29', 'YYYY-MM-DD', options)).toBeUndefined();
    });

    it('should reject two digit padded year', () => {
        expect(parseDateTimeFromString('24-02-29', 'YYYY-MM-DD', options)).toBeUndefined();
    });

    it('should reject a short padded year', () => {
        expect(parseDateTimeFromString('024-02-29', 'YYYY-MM-DD', options)).toBeUndefined();
    });

    it('should reject a negative year', () => {
        expect(parseDateTimeFromString('-5', 'YYYY', options)).toBeUndefined();
    });

    it('should reject a five digit year', () => {
        expect(parseDateTimeFromString('22010', 'YYYY', options)).toBeUndefined();
    });

    it('should reject one digit short year', () => {
        expect(parseDateTimeFromString('4-02-29', 'YY-MM-DD', options)).toBeUndefined();
    });

    it('should reject a four digit year for a short year token', () => {
        expect(parseDateTimeFromString('2012', 'YY', options)).toBeUndefined();
    });

    it('should parse two digit values with unpadded date and time tokens', () => {
        const actual = parseDateTimeFromString('2024-11-18 23:12:16', 'YYYY-M-D H:m:s', options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-11-18');
        expect(actual?.getHour()).toBe(23);
        expect(actual?.getMinute()).toBe(12);
        expect(actual?.getSecond()).toBe(16);
    });

    it('should parse a two digit unpadded twelve hour value', () => {
        const actual = parseDateTimeFromString('11 PM', 'h A', options);

        expect(actual?.getHour()).toBe(23);
    });

    it('should parse zeros in unpadded time tokens', () => {
        const actual = parseDateTimeFromString('2024-2-9 0:0:0', 'YYYY-M-D H:m:s', options);

        expect(actual?.getGregorianCalendarYear()).toBe(2024);
        expect(actual?.getGregorianCalendarMonth()).toBe(2);
        expect(actual?.getGregorianCalendarDay()).toBe(9);
        expect(actual?.getHour()).toBe(0);
        expect(actual?.getMinute()).toBe(0);
        expect(actual?.getSecond()).toBe(0);
        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(0);
    });

    it('should reject a zero padded month for the M token', () => {
        expect(parseDateTimeFromString('2024-02-29', 'YYYY-M-DD', options)).toBeUndefined();
    });

    it('should reject a missing padded month digit', () => {
        expect(parseDateTimeFromString('2024-2-29', 'YYYY-MM-DD', options)).toBeUndefined();
    });

    it('should reject a format with a trailing token that has no remaining text to consume', () => {
        expect(parseDateTimeFromString('2024 02', 'YYYY MM DD', options)).toBeUndefined();
    });

    it('should reject a zero padded day for the D token', () => {
        expect(parseDateTimeFromString('2024-2-09', 'YYYY-M-D', options)).toBeUndefined();
    });

    it('should reject short padded day', () => {
        expect(parseDateTimeFromString('2024-02-9', 'YYYY-MM-DD', options)).toBeUndefined();
    });

    it('should reject a zero padded hour for the H token', () => {
        expect(parseDateTimeFromString('2024-2-9 01', 'YYYY-M-D H', options)).toBeUndefined();
    });

    it('should reject a short padded hour', () => {
        expect(parseDateTimeFromString('3:30', 'HH:mm', options)).toBeUndefined();
    });

    it('should reject a zero padded twelve hour value for the h token', () => {
        expect(parseDateTimeFromString('2024-2-9 01 PM', 'YYYY-M-D h A', options)).toBeUndefined();
    });

    it('should reject a zero padded minute for the m token', () => {
        expect(parseDateTimeFromString('2024-2-9 1:02', 'YYYY-M-D H:m', options)).toBeUndefined();
    });

    it('should reject short padded minute', () => {
        expect(parseDateTimeFromString('14:3', 'HH:mm', options)).toBeUndefined();
    });

    it('should reject a zero padded second for the s token', () => {
        expect(parseDateTimeFromString('2024-2-9 1:2:03', 'YYYY-M-D H:m:s', options)).toBeUndefined();
    });

    it('should reject short padded second', () => {
        expect(parseDateTimeFromString('14:30:5', 'HH:mm:ss', options)).toBeUndefined();
    });

    it('should parse a leap day in year zero', () => {
        const actual = parseDateTimeFromString('0000-02-29', 'YYYY-MM-DD', options);

        expect(actual?.getGregorianCalendarYear()).toBe(0);
        expect(actual?.getGregorianCalendarMonth()).toBe(2);
        expect(actual?.getGregorianCalendarDay()).toBe(29);
        expect(actual?.getHour()).toBe(0);
        expect(actual?.getMinute()).toBe(0);
        expect(actual?.getSecond()).toBe(0);
        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(0);
    });

    it('should parse a leap day in a leap century', () => {
        const actual = parseDateTimeFromString('2000-02-29', 'YYYY-MM-DD', options);

        expect(actual?.getGregorianCalendarYear()).toBe(2000);
        expect(actual?.getGregorianCalendarMonth()).toBe(2);
        expect(actual?.getGregorianCalendarDay()).toBe(29);
        expect(actual?.getHour()).toBe(0);
        expect(actual?.getMinute()).toBe(0);
        expect(actual?.getSecond()).toBe(0);
        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(0);
    });

    it('should reject a leap day in a nonleap century', () => {
        expect(parseDateTimeFromString('1900-02-29', 'YYYY-MM-DD', options)).toBeUndefined();
    });

    it('should reject month zero', () => {
        expect(parseDateTimeFromString('2024-00-01', 'YYYY-MM-DD', options)).toBeUndefined();
    });

    it('should reject day thirty two', () => {
        expect(parseDateTimeFromString('2024-01-32', 'YYYY-MM-DD', options)).toBeUndefined();
    });

    it('should reject February thirtieth in a leap year', () => {
        expect(parseDateTimeFromString('2024-02-30', 'YYYY-MM-DD', options)).toBeUndefined();
    });

    it('should reject a zero twelve hour value', () => {
        expect(parseDateTimeFromString('00 PM', 'hh A', options)).toBeUndefined();
    });

    it('should reject an overflowing twelve hour value', () => {
        expect(parseDateTimeFromString('13 PM', 'hh A', options)).toBeUndefined();
    });

    it('should reject minute overflow', () => {
        expect(parseDateTimeFromString('2024-02-29 14:60', 'YYYY-MM-DD HH:mm', options)).toBeUndefined();
    });

    it('should reject second overflow', () => {
        expect(parseDateTimeFromString('2024-02-29 14:30:60', 'YYYY-MM-DD HH:mm:ss', options)).toBeUndefined();
    });

    it('should parse a compact month day year', () => {
        const actual = parseDateTimeFromString('12021999', 'MMDDYYYY', options);

        expect(actual?.getGregorianCalendarYear()).toBe(1999);
        expect(actual?.getGregorianCalendarMonth()).toBe(12);
        expect(actual?.getGregorianCalendarDay()).toBe(2);
        expect(actual?.getHour()).toBe(0);
        expect(actual?.getMinute()).toBe(0);
        expect(actual?.getSecond()).toBe(0);
        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(0);
    });

    it('should parse a compact day month year', () => {
        const actual = parseDateTimeFromString('12021999', 'DDMMYYYY', options);

        expect(actual?.getGregorianCalendarYear()).toBe(1999);
        expect(actual?.getGregorianCalendarMonth()).toBe(2);
        expect(actual?.getGregorianCalendarDay()).toBe(12);
        expect(actual?.getHour()).toBe(0);
        expect(actual?.getMinute()).toBe(0);
        expect(actual?.getSecond()).toBe(0);
        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(0);
    });

    it('should parse a compact date with a named month', () => {
        const actual = parseDateTimeFromString('10Sep2001', 'DDMMMYYYY', options);

        expect(actual?.getGregorianCalendarYear()).toBe(2001);
        expect(actual?.getGregorianCalendarMonth()).toBe(9);
        expect(actual?.getGregorianCalendarDay()).toBe(10);
        expect(actual?.getHour()).toBe(0);
        expect(actual?.getMinute()).toBe(0);
        expect(actual?.getSecond()).toBe(0);
        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(0);
    });

    it('should consume only zero for an hour followed by minutes', () => {
        const actual = parseDateTimeFromString('00', 'Hm', options);

        expect(actual?.getGregorianCalendarYear()).toBe(2024);
        expect(actual?.getGregorianCalendarMonth()).toBe(5);
        expect(actual?.getGregorianCalendarDay()).toBe(15);
        expect(actual?.getHour()).toBe(0);
        expect(actual?.getMinute()).toBe(0);
        expect(actual?.getSecond()).toBe(0);
        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(0);
    });

    it('should consume only zero for a minute followed by seconds', () => {
        const actual = parseDateTimeFromString('0:012', 'H:mss', options);

        expect(actual?.getGregorianCalendarYear()).toBe(2024);
        expect(actual?.getGregorianCalendarMonth()).toBe(5);
        expect(actual?.getGregorianCalendarDay()).toBe(15);
        expect(actual?.getHour()).toBe(0);
        expect(actual?.getMinute()).toBe(0);
        expect(actual?.getSecond()).toBe(12);
        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(0);
    });

    it('should consume only zero for a second followed by minutes', () => {
        const actual = parseDateTimeFromString('034 0', 'smm H', options);

        expect(actual?.getGregorianCalendarYear()).toBe(2024);
        expect(actual?.getGregorianCalendarMonth()).toBe(5);
        expect(actual?.getGregorianCalendarDay()).toBe(15);
        expect(actual?.getHour()).toBe(0);
        expect(actual?.getMinute()).toBe(34);
        expect(actual?.getSecond()).toBe(0);
        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(0);
    });

    it('should roll hour 24 without minutes into the next day', () => {
        const actual = parseDateTimeFromString('2024-01-01 24', 'YYYY-MM-DD HH', options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-01-02');
        expect(actual?.getHour()).toBe(0);
        expect(actual?.getMinute()).toBe(0);
        expect(actual?.getSecond()).toBe(0);
    });

    it('should roll midnight into the next month', () => {
        const actual = parseDateTimeFromString('2024-02-29 24:00:00', 'YYYY-MM-DD HH:mm:ss', options);

        expect(actual?.getGregorianCalendarYear()).toBe(2024);
        expect(actual?.getGregorianCalendarMonth()).toBe(3);
        expect(actual?.getGregorianCalendarDay()).toBe(1);
        expect(actual?.getHour()).toBe(0);
        expect(actual?.getMinute()).toBe(0);
        expect(actual?.getSecond()).toBe(0);
        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(0);
    });

    it('should roll midnight into the next year', () => {
        const actual = parseDateTimeFromString('2024-12-31 24:00:00', 'YYYY-MM-DD HH:mm:ss', options);

        expect(actual?.getGregorianCalendarYear()).toBe(2025);
        expect(actual?.getGregorianCalendarMonth()).toBe(1);
        expect(actual?.getGregorianCalendarDay()).toBe(1);
        expect(actual?.getHour()).toBe(0);
        expect(actual?.getMinute()).toBe(0);
        expect(actual?.getSecond()).toBe(0);
        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(0);
    });

    it('should reject midnight with nonzero minutes', () => {
        expect(parseDateTimeFromString('2024-02-29 24:01:00', 'YYYY-MM-DD HH:mm:ss', options)).toBeUndefined();
    });

    it('should reject midnight with nonzero seconds', () => {
        expect(parseDateTimeFromString('2024-02-29 24:00:01', 'YYYY-MM-DD HH:mm:ss', options)).toBeUndefined();
    });

    it('should accept a midnight rollover and the following weekday', () => {
        const actual = parseDateTimeFromString('2024-02-29 24:00 Friday', 'YYYY-MM-DD HH:mm dddd', options);

        expect(actual?.getGregorianCalendarYear()).toBe(2024);
        expect(actual?.getGregorianCalendarMonth()).toBe(3);
        expect(actual?.getGregorianCalendarDay()).toBe(1);
        expect(actual?.getHour()).toBe(0);
        expect(actual?.getMinute()).toBe(0);
        expect(actual?.getSecond()).toBe(0);
        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(0);
    });

    it('should reject a midnight rollover and the original weekday', () => {
        expect(parseDateTimeFromString('2024-02-29 24:00 Thursday', 'YYYY-MM-DD HH:mm dddd', options)).toBeUndefined();
    });

    it('should reject a month without a year', () => {
        expect(parseDateTimeFromString('02', 'MM', options)).toBeUndefined();
    });

    it('should reject a day without a month', () => {
        expect(parseDateTimeFromString('09', 'DD', options)).toBeUndefined();
    });

    it('should reject a year and day without a month', () => {
        expect(parseDateTimeFromString('2024 09', 'YYYY DD', options)).toBeUndefined();
    });

    it('should reject a named month without a year', () => {
        expect(parseDateTimeFromString('January 15', 'MMMM DD', options)).toBeUndefined();
    });

    it('should reject minutes without an hour', () => {
        expect(parseDateTimeFromString('00', 'mm', options)).toBeUndefined();
    });

    it('should reject seconds without minutes', () => {
        expect(parseDateTimeFromString('12:00', 'HH:ss', options)).toBeUndefined();
    });

    it('should reject minutes and seconds without an hour', () => {
        expect(parseDateTimeFromString('30:15', 'mm:ss', options)).toBeUndefined();
    });

    it('should reject a weekday alone', () => {
        expect(parseDateTimeFromString('Thursday', 'dddd', options)).toBeUndefined();
    });

    it('should reject a weekday with only a year', () => {
        expect(parseDateTimeFromString('2023 Thursday', 'YYYY dddd', options)).toBeUndefined();
    });

    it('should reject a weekday with only a month', () => {
        expect(parseDateTimeFromString('05 Th', 'MM dd', options)).toBeUndefined();
    });

    it('should reject a weekday with only a day', () => {
        expect(parseDateTimeFromString('16 Thu', 'DD ddd', options)).toBeUndefined();
    });

    it('should reject a short weekday with only a time', () => {
        expect(parseDateTimeFromString('Thu 14:30', 'ddd HH:mm', options)).toBeUndefined();
    });

    it('should reject a weekday without a year', () => {
        expect(parseDateTimeFromString('02-29 Thursday', 'MM-DD dddd', options)).toBeUndefined();
    });

    it('should reject a weekday without a month', () => {
        expect(parseDateTimeFromString('2024 29 Mon', 'YYYY DD ddd', options)).toBeUndefined();
    });

    it('should reject a weekday without a day', () => {
        expect(parseDateTimeFromString('2024-02 Th', 'YYYY-MM dd', options)).toBeUndefined();
    });

    it('should reject a meridiem without date or time fields', () => {
        expect(parseDateTimeFromString('PM', 'A', options)).toBeUndefined();
    });

    it('should reject a weekday and time with a timezone but no date', () => {
        expect(parseDateTimeFromString('Mon 03:59 +12:00', 'ddd HH:mm Z', options)).toBeUndefined();
    });

    it('should reject a day without a month even with an explicit offset', () => {
        expect(parseDateTimeFromString('30 +08:00', 'DD Z', options)).toBeUndefined();
    });

    it('should use the last year token', () => {
        const actual = parseDateTimeFromString('24 2023-02-28', 'YY YYYY-MM-DD', options);

        expect(actual?.getGregorianCalendarYear()).toBe(2023);
        expect(actual?.getGregorianCalendarMonth()).toBe(2);
        expect(actual?.getGregorianCalendarDay()).toBe(28);
        expect(actual?.getHour()).toBe(0);
        expect(actual?.getMinute()).toBe(0);
        expect(actual?.getSecond()).toBe(0);
        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(0);
    });

    it('should use the last short year token', () => {
        const actual = parseDateTimeFromString('2023 24-02-29', 'YYYY YY-MM-DD', options);

        expect(actual?.getGregorianCalendarYear()).toBe(2024);
        expect(actual?.getGregorianCalendarMonth()).toBe(2);
        expect(actual?.getGregorianCalendarDay()).toBe(29);
        expect(actual?.getHour()).toBe(0);
        expect(actual?.getMinute()).toBe(0);
        expect(actual?.getSecond()).toBe(0);
        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(0);
    });

    it('should use the last month token', () => {
        const actual = parseDateTimeFromString('March 02 2024 29', 'MMMM MM YYYY DD', options);

        expect(actual?.getGregorianCalendarYear()).toBe(2024);
        expect(actual?.getGregorianCalendarMonth()).toBe(2);
        expect(actual?.getGregorianCalendarDay()).toBe(29);
        expect(actual?.getHour()).toBe(0);
        expect(actual?.getMinute()).toBe(0);
        expect(actual?.getSecond()).toBe(0);
        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(0);
    });

    it('should use the last day token', () => {
        const actual = parseDateTimeFromString('2024-02-29 28', 'YYYY-MM-DD D', options);

        expect(actual?.getGregorianCalendarYear()).toBe(2024);
        expect(actual?.getGregorianCalendarMonth()).toBe(2);
        expect(actual?.getGregorianCalendarDay()).toBe(28);
        expect(actual?.getHour()).toBe(0);
        expect(actual?.getMinute()).toBe(0);
        expect(actual?.getSecond()).toBe(0);
        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(0);
    });

    it('should use the last hour token', () => {
        const actual = parseDateTimeFromString('2024-02-29 16 03', 'YYYY-MM-DD HH hh', options);

        expect(actual?.getGregorianCalendarYear()).toBe(2024);
        expect(actual?.getGregorianCalendarMonth()).toBe(2);
        expect(actual?.getGregorianCalendarDay()).toBe(29);
        expect(actual?.getHour()).toBe(3);
        expect(actual?.getMinute()).toBe(0);
        expect(actual?.getSecond()).toBe(0);
        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(0);
    });

    it('should use the last minute token', () => {
        const actual = parseDateTimeFromString('00:30 5', 'HH:mm m', options);

        expect(actual?.getGregorianCalendarYear()).toBe(2024);
        expect(actual?.getGregorianCalendarMonth()).toBe(5);
        expect(actual?.getGregorianCalendarDay()).toBe(15);
        expect(actual?.getHour()).toBe(0);
        expect(actual?.getMinute()).toBe(5);
        expect(actual?.getSecond()).toBe(0);
        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(0);
    });

    it('should use the last second token', () => {
        const actual = parseDateTimeFromString('00:00:30 5', 'HH:mm:ss s', options);

        expect(actual?.getGregorianCalendarYear()).toBe(2024);
        expect(actual?.getGregorianCalendarMonth()).toBe(5);
        expect(actual?.getGregorianCalendarDay()).toBe(15);
        expect(actual?.getHour()).toBe(0);
        expect(actual?.getMinute()).toBe(0);
        expect(actual?.getSecond()).toBe(5);
        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(0);
    });

    it('should use the last weekday token', () => {
        const actual = parseDateTimeFromString('2024-02-29 Monday Thu', 'YYYY-MM-DD dddd ddd', options);

        expect(actual?.getGregorianCalendarYear()).toBe(2024);
        expect(actual?.getGregorianCalendarMonth()).toBe(2);
        expect(actual?.getGregorianCalendarDay()).toBe(29);
        expect(actual?.getHour()).toBe(0);
        expect(actual?.getMinute()).toBe(0);
        expect(actual?.getSecond()).toBe(0);
        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(0);
    });

    it('should use the last meridiem token', () => {
        const actual = parseDateTimeFromString('02 AM PM', 'hh A A', options);

        expect(actual?.getGregorianCalendarYear()).toBe(2024);
        expect(actual?.getGregorianCalendarMonth()).toBe(5);
        expect(actual?.getGregorianCalendarDay()).toBe(15);
        expect(actual?.getHour()).toBe(14);
        expect(actual?.getMinute()).toBe(0);
        expect(actual?.getSecond()).toBe(0);
        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(0);
    });

    it('should use the last timezone token', () => {
        const actual = parseDateTimeFromString('2024-02-29 02:30 +08 -03:30', 'YYYY-MM-DD HH:mm Z Z', options);

        expect(actual?.getGregorianCalendarYear()).toBe(2024);
        expect(actual?.getGregorianCalendarMonth()).toBe(2);
        expect(actual?.getGregorianCalendarDay()).toBe(29);
        expect(actual?.getHour()).toBe(2);
        expect(actual?.getMinute()).toBe(30);
        expect(actual?.getSecond()).toBe(0);
        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(-210);
    });

    it('should reject a zero month before a valid replacement', () => {
        expect(parseDateTimeFromString('2024 0 2', 'YYYY M M', options)).toBeUndefined();
    });

    it('should reject a zero day before a valid replacement', () => {
        expect(parseDateTimeFromString('2024-01 0 2', 'YYYY-MM D D', options)).toBeUndefined();
    });

    it('should reject a zero twelve hour value before a valid replacement', () => {
        expect(parseDateTimeFromString('0 2', 'h h', options)).toBeUndefined();
    });

    it('should reject a twelve hour flag followed by a twenty four hour value', () => {
        expect(parseDateTimeFromString('03 16', 'hh HH', options)).toBeUndefined();
    });

    it('should reject a twelve hour flag followed by zero', () => {
        expect(parseDateTimeFromString('03 00', 'hh HH', options)).toBeUndefined();
    });

    it('should reject an invalid timezone before a valid replacement', () => {
        expect(parseDateTimeFromString('2024-02-29 +14:01 +00:00', 'YYYY-MM-DD Z Z', options)).toBeUndefined();
    });

    it('should reject invalid timezone minutes before a valid replacement', () => {
        expect(parseDateTimeFromString('+01:60 Z', 'Z Z', options)).toBeUndefined();
    });

    it('should parse AM immediately after minutes', () => {
        const actual = parseDateTimeFromString('2012-09-03T03:00AM', 'YYYY-MM-DDThh:mmA', options);

        expect(actual?.getGregorianCalendarYear()).toBe(2012);
        expect(actual?.getGregorianCalendarMonth()).toBe(9);
        expect(actual?.getGregorianCalendarDay()).toBe(3);
        expect(actual?.getHour()).toBe(3);
        expect(actual?.getMinute()).toBe(0);
        expect(actual?.getSecond()).toBe(0);
        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(0);
    });

    it('should parse PM immediately after minutes', () => {
        const actual = parseDateTimeFromString('2012-09-03T03:00PM', 'YYYY-MM-DDThh:mmA', options);

        expect(actual?.getGregorianCalendarYear()).toBe(2012);
        expect(actual?.getGregorianCalendarMonth()).toBe(9);
        expect(actual?.getGregorianCalendarDay()).toBe(3);
        expect(actual?.getHour()).toBe(15);
        expect(actual?.getMinute()).toBe(0);
        expect(actual?.getSecond()).toBe(0);
        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(0);
    });

    it('should parse a lowercase AM', () => {
        const actual = parseDateTimeFromString('2024-02-29 12:30 am', 'YYYY-MM-DD hh:mm A', options);

        expect(actual?.getGregorianCalendarYear()).toBe(2024);
        expect(actual?.getGregorianCalendarMonth()).toBe(2);
        expect(actual?.getGregorianCalendarDay()).toBe(29);
        expect(actual?.getHour()).toBe(0);
        expect(actual?.getMinute()).toBe(30);
        expect(actual?.getSecond()).toBe(0);
        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(0);
    });

    it('should parse a zero twenty four hour value with PM', () => {
        const actual = parseDateTimeFromString('2024-02-29 00 PM', 'YYYY-MM-DD HH A', options);

        expect(actual?.getGregorianCalendarYear()).toBe(2024);
        expect(actual?.getGregorianCalendarMonth()).toBe(2);
        expect(actual?.getGregorianCalendarDay()).toBe(29);
        expect(actual?.getHour()).toBe(12);
        expect(actual?.getMinute()).toBe(0);
        expect(actual?.getSecond()).toBe(0);
        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(0);
    });

    it('should parse an afternoon twenty four hour value with AM', () => {
        const actual = parseDateTimeFromString('2024-02-29 13 AM', 'YYYY-MM-DD HH A', options);

        expect(actual?.getGregorianCalendarYear()).toBe(2024);
        expect(actual?.getGregorianCalendarMonth()).toBe(2);
        expect(actual?.getGregorianCalendarDay()).toBe(29);
        expect(actual?.getHour()).toBe(13);
        expect(actual?.getMinute()).toBe(0);
        expect(actual?.getSecond()).toBe(0);
        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(0);
    });

    it('should roll an hour twenty four value combined with a meridiem token into the next day', () => {
        const actual = parseDateTimeFromString('2024-02-29 24 PM', 'YYYY-MM-DD HH A', options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-03-01');
        expect(actual?.getHour()).toBe(0);
        expect(actual?.getMinute()).toBe(0);
        expect(actual?.getSecond()).toBe(0);
    });

    it('should parse a date and meridiem without an hour', () => {
        const actual = parseDateTimeFromString('2024-02-29 PM', 'YYYY-MM-DD A', options);

        expect(actual?.getGregorianCalendarYear()).toBe(2024);
        expect(actual?.getGregorianCalendarMonth()).toBe(2);
        expect(actual?.getGregorianCalendarDay()).toBe(29);
        expect(actual?.getHour()).toBe(0);
        expect(actual?.getMinute()).toBe(0);
        expect(actual?.getSecond()).toBe(0);
        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(0);
    });

    it('should reject an unconfigured P.M. immediately after minutes', () => {
        expect(parseDateTimeFromString('2012-09-03T03:00P.M.', 'YYYY-MM-DDThh:mmA', options)).toBeUndefined();
    });

    it('should reject an unconfigured one letter PM', () => {
        expect(parseDateTimeFromString('2024-02-29 02:30 P', 'YYYY-MM-DD hh:mm A', options)).toBeUndefined();
    });

    it('should reject an unconfigured dotted PM', () => {
        expect(parseDateTimeFromString('2024-02-29 02:30 P.M.', 'YYYY-MM-DD hh:mm A', options)).toBeUndefined();
    });

    it('should reject an unconfigured dotted AM', () => {
        expect(parseDateTimeFromString('2024-02-29 12:30 A.M.', 'YYYY-MM-DD hh:mm A', options)).toBeUndefined();
    });

    it('should reject an unconfigured dotted one letter AM', () => {
        expect(parseDateTimeFromString('02 A..', 'hh A', options)).toBeUndefined();
    });

    it('should reject an unconfigured dotted one letter PM', () => {
        expect(parseDateTimeFromString('02 P..', 'hh A', options)).toBeUndefined();
    });

    it('should parse localized AM with bracketed date and time literals', () => {
        const localeData = Object.create(options.localeData);
        localeData.meridiem = (hour: number) => hour < 12 ? '上午' : '下午';
        const actual = parseDateTimeFromString('2024年2月29日 上午 12时5分', 'YYYY[年]M[月]D[日] A h[时]m[分]', { ...options, localeData: localeData });

        expect(actual?.getGregorianCalendarYear()).toBe(2024);
        expect(actual?.getGregorianCalendarMonth()).toBe(2);
        expect(actual?.getGregorianCalendarDay()).toBe(29);
        expect(actual?.getHour()).toBe(0);
        expect(actual?.getMinute()).toBe(5);
        expect(actual?.getSecond()).toBe(0);
        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(0);
    });

    it('should parse localized PM with bracketed date and time literals', () => {
        const localeData = Object.create(options.localeData);
        localeData.meridiem = (hour: number) => hour < 12 ? '上午' : '下午';
        const actual = parseDateTimeFromString('2024年2月29日 下午 3时5分', 'YYYY[年]M[月]D[日] A h[时]m[分]', { ...options, localeData: localeData });

        expect(actual?.getGregorianCalendarYear()).toBe(2024);
        expect(actual?.getGregorianCalendarMonth()).toBe(2);
        expect(actual?.getGregorianCalendarDay()).toBe(29);
        expect(actual?.getHour()).toBe(15);
        expect(actual?.getMinute()).toBe(5);
        expect(actual?.getSecond()).toBe(0);
        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(0);
    });

    it('should parse a configured Chinese morning', () => {
        const localeData = Object.create(options.localeData);
        localeData.meridiem = (hour: number) => hour < 12 ? '上午' : '下午';
        const actual = parseDateTimeFromString('2024-02-29 上午 9:00', 'YYYY-MM-DD A h:mm', { ...options, localeData: localeData });

        expect(actual?.getHour()).toBe(9);
        expect(actual?.getMinute()).toBe(0);
    });

    it('should parse a configured Chinese afternoon', () => {
        const localeData = Object.create(options.localeData);
        localeData.meridiem = (hour: number) => hour < 12 ? '上午' : '下午';
        const actual = parseDateTimeFromString('2024-02-29 下午 3:00', 'YYYY-MM-DD A h:mm', { ...options, localeData: localeData });

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-02-29');
        expect(actual?.getHour()).toBe(15);
        expect(actual?.getMinute()).toBe(0);
    });

    it('should reject noon outside the configured Chinese meridiems', () => {
        const localeData = Object.create(options.localeData);
        localeData.meridiem = (hour: number) => hour < 12 ? '上午' : '下午';
        expect(parseDateTimeFromString('2024-02-29 中午 11:30', 'YYYY-MM-DD A h:mm', { ...options, localeData: localeData })).toBeUndefined();
    });

    it('should reject evening outside the configured Chinese meridiems', () => {
        const localeData = Object.create(options.localeData);
        localeData.meridiem = (hour: number) => hour < 12 ? '上午' : '下午';
        expect(parseDateTimeFromString('2024-02-29 晚上 9:00', 'YYYY-MM-DD A h:mm', { ...options, localeData: localeData })).toBeUndefined();
    });

    it('should reject dawn outside the configured Chinese meridiems', () => {
        const localeData = Object.create(options.localeData);
        localeData.meridiem = (hour: number) => hour < 12 ? '上午' : '下午';
        expect(parseDateTimeFromString('2024-02-29 凌晨 3:00', 'YYYY-MM-DD A h:mm', { ...options, localeData: localeData })).toBeUndefined();
    });

    it('should reject early morning outside the configured Chinese meridiems', () => {
        const localeData = Object.create(options.localeData);
        localeData.meridiem = (hour: number) => hour < 12 ? '上午' : '下午';
        expect(parseDateTimeFromString('2024-02-29 早上 6:00', 'YYYY-MM-DD A h:mm', { ...options, localeData: localeData })).toBeUndefined();
    });

    it('should reject English PM outside the configured Chinese meridiems', () => {
        const localeData = Object.create(options.localeData);
        localeData.meridiem = (hour: number) => hour < 12 ? '上午' : '下午';

        expect(parseDateTimeFromString('2024-02-29 02:30 PM', 'YYYY-MM-DD hh:mm A', { ...options, localeData: localeData })).toBeUndefined();
    });

    it('should reject English AM outside the configured Chinese meridiems', () => {
        const localeData = Object.create(options.localeData);
        localeData.meridiem = (hour: number) => hour < 12 ? '上午' : '下午';

        expect(parseDateTimeFromString('2024-02-29 02:30 AM', 'YYYY-MM-DD hh:mm A', { ...options, localeData: localeData })).toBeUndefined();
    });

    it('should accept a dotted meridiem when explicitly configured', () => {
        const localeData = Object.create(options.localeData);
        localeData.meridiem = (hour: number) => hour < 12 ? 'A.M.' : 'P.M.';
        const actual = parseDateTimeFromString('2024-02-29 02:30 p.m.', 'YYYY-MM-DD hh:mm A', { ...options, localeData: localeData });

        expect(actual?.getHour()).toBe(14);
        expect(actual?.getMinute()).toBe(30);
    });

    it('should reject an undotted meridiem when only dotted names are configured', () => {
        const localeData = Object.create(options.localeData);
        localeData.meridiem = (hour: number) => hour < 12 ? 'A.M.' : 'P.M.';

        expect(parseDateTimeFromString('2024-02-29 02:30 PM', 'YYYY-MM-DD hh:mm A', { ...options, localeData: localeData })).toBeUndefined();
    });

    it('should match named months case insensitively', () => {
        const actual = parseDateTimeFromString('fEbRuArY 29 2024', 'MMMM DD YYYY', options);

        expect(actual?.getGregorianCalendarYear()).toBe(2024);
        expect(actual?.getGregorianCalendarMonth()).toBe(2);
        expect(actual?.getGregorianCalendarDay()).toBe(29);
        expect(actual?.getHour()).toBe(0);
        expect(actual?.getMinute()).toBe(0);
        expect(actual?.getSecond()).toBe(0);
        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(0);
    });

    it('should parse January with MMM ignoring case', () => {
        const actual = parseDateTimeFromString('2024 JAN 15', 'YYYY MMM DD', options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-01-15');
    });

    it('should parse January with MMMM ignoring case', () => {
        const actual = parseDateTimeFromString('2024 JANUARY 15', 'YYYY MMMM DD', options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-01-15');
    });

    it('should parse February with MMM ignoring case', () => {
        const actual = parseDateTimeFromString('2024 feb 15', 'YYYY MMM DD', options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-02-15');
    });

    it('should parse February with MMMM ignoring case', () => {
        const actual = parseDateTimeFromString('2024 february 15', 'YYYY MMMM DD', options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-02-15');
    });

    it('should parse March with MMM ignoring case', () => {
        const actual = parseDateTimeFromString('2024 MAR 15', 'YYYY MMM DD', options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-03-15');
    });

    it('should parse March with MMMM ignoring case', () => {
        const actual = parseDateTimeFromString('2024 MARCH 15', 'YYYY MMMM DD', options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-03-15');
    });

    it('should parse April with MMM ignoring case', () => {
        const actual = parseDateTimeFromString('2024 apr 15', 'YYYY MMM DD', options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-04-15');
    });

    it('should parse April with MMMM ignoring case', () => {
        const actual = parseDateTimeFromString('2024 april 15', 'YYYY MMMM DD', options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-04-15');
    });

    it('should parse May with MMM ignoring case', () => {
        const actual = parseDateTimeFromString('2024 MAY 15', 'YYYY MMM DD', options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-05-15');
    });

    it('should parse May with MMMM ignoring case', () => {
        const actual = parseDateTimeFromString('2024 MAY 15', 'YYYY MMMM DD', options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-05-15');
    });

    it('should parse June with MMM ignoring case', () => {
        const actual = parseDateTimeFromString('2024 jun 15', 'YYYY MMM DD', options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-06-15');
    });

    it('should parse June with MMMM ignoring case', () => {
        const actual = parseDateTimeFromString('2024 june 15', 'YYYY MMMM DD', options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-06-15');
    });

    it('should parse July with MMM ignoring case', () => {
        const actual = parseDateTimeFromString('2024 JUL 15', 'YYYY MMM DD', options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-07-15');
    });

    it('should parse July with MMMM ignoring case', () => {
        const actual = parseDateTimeFromString('2024 JULY 15', 'YYYY MMMM DD', options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-07-15');
    });

    it('should parse August with MMM ignoring case', () => {
        const actual = parseDateTimeFromString('2024 aug 15', 'YYYY MMM DD', options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-08-15');
    });

    it('should parse August with MMMM ignoring case', () => {
        const actual = parseDateTimeFromString('2024 august 15', 'YYYY MMMM DD', options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-08-15');
    });

    it('should parse September with MMM ignoring case', () => {
        const actual = parseDateTimeFromString('2024 SEP 15', 'YYYY MMM DD', options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-09-15');
    });

    it('should parse September with MMMM ignoring case', () => {
        const actual = parseDateTimeFromString('2024 SEPTEMBER 15', 'YYYY MMMM DD', options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-09-15');
    });

    it('should parse October with MMM ignoring case', () => {
        const actual = parseDateTimeFromString('2024 oct 15', 'YYYY MMM DD', options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-10-15');
    });

    it('should parse October with MMMM ignoring case', () => {
        const actual = parseDateTimeFromString('2024 october 15', 'YYYY MMMM DD', options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-10-15');
    });

    it('should parse November with MMM ignoring case', () => {
        const actual = parseDateTimeFromString('2024 NOV 15', 'YYYY MMM DD', options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-11-15');
    });

    it('should parse November with MMMM ignoring case', () => {
        const actual = parseDateTimeFromString('2024 NOVEMBER 15', 'YYYY MMMM DD', options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-11-15');
    });

    it('should parse December with MMM ignoring case', () => {
        const actual = parseDateTimeFromString('2024 dec 15', 'YYYY MMM DD', options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-12-15');
    });

    it('should parse December with MMMM ignoring case', () => {
        const actual = parseDateTimeFromString('2024 december 15', 'YYYY MMMM DD', options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-12-15');
    });

    it('should reject a long month for a short month token', () => {
        expect(parseDateTimeFromString('2024 January', 'YYYY MMM', options)).toBeUndefined();
    });

    it('should reject a short month for a long month token', () => {
        expect(parseDateTimeFromString('2024 Jan', 'YYYY MMMM', options)).toBeUndefined();
    });

    it('should reject an unknown month name', () => {
        expect(parseDateTimeFromString('Fake 29 2024', 'MMMM DD YYYY', options)).toBeUndefined();
    });

    it('should accept trailing letters immediately after a matched month name when no separator follows (diverges from moment strict parsing)', () => {
        const actual = parseDateTimeFromString('2024 JanuaryPM', 'YYYY MMMMA', options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-01-01');
        expect(actual?.getHour()).toBe(0);
    });

    it('should parse a Russian month name explicitly defined in the locale', () => {
        const localeData = Object.create(options.localeData);
        localeData.months = () => 'января_февраля_марта_апреля_мая_июня_июля_августа_сентября_октября_ноября_декабря'.split('_');
        const actual = parseDateTimeFromString('5 марта 2024', 'D MMMM YYYY', { ...options, localeData: localeData });

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-03-05');
    });

    it('should reject a Russian month variant missing from the locale', () => {
        const localeData = Object.create(options.localeData);
        localeData.months = () => 'января_февраля_марта_апреля_мая_июня_июля_августа_сентября_октября_ноября_декабря'.split('_');

        expect(parseDateTimeFromString('5 март 2024', 'D MMMM YYYY', { ...options, localeData: localeData })).toBeUndefined();
    });

    it('should parse a Dutch short month explicitly defined in the locale', () => {
        const localeData = Object.create(options.localeData);
        localeData.monthsShort = () => 'jan_feb_mrt_apr_mei_jun_jul_aug_sep_okt_nov_dec'.split('_');
        const actual = parseDateTimeFromString('2024-jan-05', 'YYYY-MMM-DD', { ...options, localeData: localeData });

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-01-05');
    });

    it('should reject a dotted Dutch month missing from the locale', () => {
        const localeData = Object.create(options.localeData);
        localeData.monthsShort = () => 'jan_feb_mrt_apr_mei_jun_jul_aug_sep_okt_nov_dec'.split('_');

        expect(parseDateTimeFromString('2024-jan.-05', 'YYYY-MMM-DD', { ...options, localeData: localeData })).toBeUndefined();
    });

    it('should reject a month name from another locale', () => {
        const localeData = Object.create(options.localeData);
        localeData.months = () => 'января_февраля_марта_апреля_мая_июня_июля_августа_сентября_октября_ноября_декабря'.split('_');

        expect(parseDateTimeFromString('5 March 2024', 'D MMMM YYYY', { ...options, localeData: localeData })).toBeUndefined();
    });

    it('should match weekday names case insensitively', () => {
        const actual = parseDateTimeFromString('tHuRsDaY 2024-02-29', 'dddd YYYY-MM-DD', options);

        expect(actual?.getGregorianCalendarYear()).toBe(2024);
        expect(actual?.getGregorianCalendarMonth()).toBe(2);
        expect(actual?.getGregorianCalendarDay()).toBe(29);
        expect(actual?.getHour()).toBe(0);
        expect(actual?.getMinute()).toBe(0);
        expect(actual?.getSecond()).toBe(0);
        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(0);
    });

    it('should parse Su with dd ignoring case', () => {
        const actual = parseDateTimeFromString('2024-01-07 SU', 'YYYY-MM-DD dd', options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-01-07');
    });

    it('should parse Mo with dd ignoring case', () => {
        const actual = parseDateTimeFromString('2024-01-08 mo', 'YYYY-MM-DD dd', options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-01-08');
    });

    it('should parse Tu with dd ignoring case', () => {
        const actual = parseDateTimeFromString('2024-01-09 TU', 'YYYY-MM-DD dd', options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-01-09');
    });

    it('should parse We with dd ignoring case', () => {
        const actual = parseDateTimeFromString('2024-01-10 we', 'YYYY-MM-DD dd', options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-01-10');
    });

    it('should parse Th with dd ignoring case', () => {
        const actual = parseDateTimeFromString('2024-01-11 TH', 'YYYY-MM-DD dd', options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-01-11');
    });

    it('should parse Fr with dd ignoring case', () => {
        const actual = parseDateTimeFromString('2024-01-12 fr', 'YYYY-MM-DD dd', options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-01-12');
    });

    it('should parse Sa with dd ignoring case', () => {
        const actual = parseDateTimeFromString('2024-01-13 SA', 'YYYY-MM-DD dd', options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-01-13');
    });

    it('should parse Sun with ddd ignoring case', () => {
        const actual = parseDateTimeFromString('2024-01-07 SUN', 'YYYY-MM-DD ddd', options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-01-07');
    });

    it('should parse Mon with ddd ignoring case', () => {
        const actual = parseDateTimeFromString('2024-01-08 mon', 'YYYY-MM-DD ddd', options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-01-08');
    });

    it('should parse Tue with ddd ignoring case', () => {
        const actual = parseDateTimeFromString('2024-01-09 TUE', 'YYYY-MM-DD ddd', options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-01-09');
    });

    it('should parse Wed with ddd ignoring case', () => {
        const actual = parseDateTimeFromString('2024-01-10 wed', 'YYYY-MM-DD ddd', options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-01-10');
    });

    it('should parse Thu with ddd ignoring case', () => {
        const actual = parseDateTimeFromString('2024-01-11 THU', 'YYYY-MM-DD ddd', options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-01-11');
    });

    it('should parse Fri with ddd ignoring case', () => {
        const actual = parseDateTimeFromString('2024-01-12 fri', 'YYYY-MM-DD ddd', options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-01-12');
    });

    it('should parse Sat with ddd ignoring case', () => {
        const actual = parseDateTimeFromString('2024-01-13 SAT', 'YYYY-MM-DD ddd', options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-01-13');
    });

    it('should parse Sunday with dddd ignoring case', () => {
        const actual = parseDateTimeFromString('2024-01-07 SUNDAY', 'YYYY-MM-DD dddd', options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-01-07');
    });

    it('should parse Monday with dddd ignoring case', () => {
        const actual = parseDateTimeFromString('2024-01-08 monday', 'YYYY-MM-DD dddd', options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-01-08');
    });

    it('should parse Tuesday with dddd ignoring case', () => {
        const actual = parseDateTimeFromString('2024-01-09 TUESDAY', 'YYYY-MM-DD dddd', options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-01-09');
    });

    it('should parse Wednesday with dddd ignoring case', () => {
        const actual = parseDateTimeFromString('2024-01-10 wednesday', 'YYYY-MM-DD dddd', options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-01-10');
    });

    it('should parse Thursday with dddd ignoring case', () => {
        const actual = parseDateTimeFromString('2024-01-11 THURSDAY', 'YYYY-MM-DD dddd', options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-01-11');
    });

    it('should parse Friday with dddd ignoring case', () => {
        const actual = parseDateTimeFromString('2024-01-12 friday', 'YYYY-MM-DD dddd', options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-01-12');
    });

    it('should parse Saturday with dddd ignoring case', () => {
        const actual = parseDateTimeFromString('2024-01-13 SATURDAY', 'YYYY-MM-DD dddd', options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-01-13');
    });

    it('should reject a minimum weekday for a short weekday token', () => {
        expect(parseDateTimeFromString('2024-01-01 Mo', 'YYYY-MM-DD ddd', options)).toBeUndefined();
    });

    it('should reject a short weekday for a minimum weekday token', () => {
        expect(parseDateTimeFromString('2024-01-01 Mon', 'YYYY-MM-DD dd', options)).toBeUndefined();
    });

    it('should reject a long weekday for a short weekday token', () => {
        expect(parseDateTimeFromString('2024-01-01 Monday', 'YYYY-MM-DD ddd', options)).toBeUndefined();
    });

    it('should reject a short weekday for a long weekday token', () => {
        expect(parseDateTimeFromString('2024-01-01 Mon', 'YYYY-MM-DD dddd', options)).toBeUndefined();
    });

    it('should reject an unknown minimum weekday', () => {
        expect(parseDateTimeFromString('2024-01-01 a', 'YYYY-MM-DD dd', options)).toBeUndefined();
    });

    it('should reject an unknown short weekday', () => {
        expect(parseDateTimeFromString('2024-01-01 a', 'YYYY-MM-DD ddd', options)).toBeUndefined();
    });

    it('should reject an unknown long weekday', () => {
        expect(parseDateTimeFromString('2024-01-01 a', 'YYYY-MM-DD dddd', options)).toBeUndefined();
    });

    it('should parse a weekday explicitly defined in the locale', () => {
        const localeData = Object.create(options.localeData);
        localeData.weekdaysShort = () => '周日_周一_周二_周三_周四_周五_周六'.split('_');
        const actual = parseDateTimeFromString('2024-02-29 周四', 'YYYY-MM-DD ddd', { ...options, localeData: localeData });

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-02-29');
    });

    it('should reject an unconfigured weekday alias', () => {
        const localeData = Object.create(options.localeData);
        localeData.weekdaysShort = () => '周日_周一_周二_周三_周四_周五_周六'.split('_');

        expect(parseDateTimeFromString('2024-02-29 Thu', 'YYYY-MM-DD ddd', { ...options, localeData: localeData })).toBeUndefined();
    });

    it('should parse bracketed token characters', () => {
        const actual = parseDateTimeFromString('2024-02-29 MM', 'YYYY-MM-DD [MM]', options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-02-29');
    });

    it('should parse an unmatched opening bracket as a literal', () => {
        const actual = parseDateTimeFromString('2024[', 'YYYY[', options);

        expect(actual?.getGregorianCalendarYear()).toBe(2024);
        expect(actual?.getGregorianCalendarMonth()).toBe(1);
        expect(actual?.getGregorianCalendarDay()).toBe(1);
        expect(actual?.getHour()).toBe(0);
        expect(actual?.getMinute()).toBe(0);
        expect(actual?.getSecond()).toBe(0);
        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(0);
    });

    it('should parse an opening bracket before bracketed text', () => {
        const actual = parseDateTimeFromString('2024[x', 'YYYY[[x]', options);

        expect(actual?.getGregorianCalendarYear()).toBe(2024);
        expect(actual?.getGregorianCalendarMonth()).toBe(1);
        expect(actual?.getGregorianCalendarDay()).toBe(1);
        expect(actual?.getHour()).toBe(0);
        expect(actual?.getMinute()).toBe(0);
        expect(actual?.getSecond()).toBe(0);
        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(0);
    });

    it('should retain a trailing closing bracket in literal text', () => {
        const actual = parseDateTimeFromString('2024aM]', 'YYYY[a]M]', options);

        expect(actual?.getGregorianCalendarYear()).toBe(2024);
        expect(actual?.getGregorianCalendarMonth()).toBe(1);
        expect(actual?.getGregorianCalendarDay()).toBe(1);
        expect(actual?.getHour()).toBe(0);
        expect(actual?.getMinute()).toBe(0);
        expect(actual?.getSecond()).toBe(0);
        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(0);
    });

    it('should retain a backslash in bracketed literal text', () => {
        const actual = parseDateTimeFromString('2024 x\\y', 'YYYY [x\\y]', options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-01-01');
    });

    it('should parse a trailing backslash as literal text', () => {
        const actual = parseDateTimeFromString('2024\\', 'YYYY\\', options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-01-01');
    });

    it('should reject backslash escaped token characters', () => {
        expect(parseDateTimeFromString('2024-02-29 M', 'YYYY-MM-DD \\M', options)).toBeUndefined();
    });

    it('should reject backslash escaped multi character tokens', () => {
        expect(parseDateTimeFromString('2024-02-29 MM', 'YYYY-MM-DD \\MM', options)).toBeUndefined();
    });

    it('should reject a missing backslash in bracketed literal text', () => {
        expect(parseDateTimeFromString('2024 xy', 'YYYY [x\\y]', options)).toBeUndefined();
    });

    it('should reject a nested opening bracket', () => {
        const actual = parseDateTimeFromString('2024-02-29 [', 'YYYY-MM-DD [[]', options);

        expect(actual).toBeUndefined();
    });

    it('should reject a literal with the wrong case', () => {
        expect(parseDateTimeFromString('2024-02-29t14:30:05', 'YYYY-MM-DDTHH:mm:ss', options)).toBeUndefined();
    });

    it('should reject a bracketed literal with the wrong case', () => {
        expect(parseDateTimeFromString('2024-02-29 at', 'YYYY-MM-DD [AT]', options)).toBeUndefined();
    });

    it('should reject leading whitespace', () => {
        expect(parseDateTimeFromString(' 2024-02-29', 'YYYY-MM-DD', options)).toBeUndefined();
    });

    it('should reject trailing whitespace', () => {
        expect(parseDateTimeFromString('2024-02-29 ', 'YYYY-MM-DD', options)).toBeUndefined();
    });

    it('should reject an empty bracketed literal', () => {
        expect(parseDateTimeFromString('2024', 'YYYY[]', options)).toBeUndefined();
    });

    it('should reject a missing literal backslash before a token', () => {
        expect(parseDateTimeFromString('2024-02-29 X', 'YYYY-MM-DD \\M', options)).toBeUndefined();
    });

    it('should normalize a negative zero timezone', () => {
        const actual = parseDateTimeFromString('2024-01-01-00:00', 'YYYY-MM-DDZ', options);

        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(0);
        expect(actual?.format('Z', options)).toBe('+00:00');
    });

    it('should parse an hours only timezone', () => {
        const actual = parseDateTimeFromString('2024-02-29 14:30+08', 'YYYY-MM-DD HH:mmZ', options);

        expect(actual?.getGregorianCalendarYear()).toBe(2024);
        expect(actual?.getGregorianCalendarMonth()).toBe(2);
        expect(actual?.getGregorianCalendarDay()).toBe(29);
        expect(actual?.getHour()).toBe(14);
        expect(actual?.getMinute()).toBe(30);
        expect(actual?.getSecond()).toBe(0);
        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(480);
    });

    it('should parse a compact timezone', () => {
        const actual = parseDateTimeFromString('2024-02-29 14:30+0545', 'YYYY-MM-DD HH:mmZ', options);

        expect(actual?.getGregorianCalendarYear()).toBe(2024);
        expect(actual?.getGregorianCalendarMonth()).toBe(2);
        expect(actual?.getGregorianCalendarDay()).toBe(29);
        expect(actual?.getHour()).toBe(14);
        expect(actual?.getMinute()).toBe(30);
        expect(actual?.getSecond()).toBe(0);
        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(345);
    });

    it('should retain a negative timezone offset smaller than sixteen minutes', () => {
        const actual = parseDateTimeFromString('2024-02-29 14:30-00:15', 'YYYY-MM-DD HH:mmZ', options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-02-29');
        expect(actual?.getHour()).toBe(14);
        expect(actual?.getMinute()).toBe(30);
        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(-15);
        expect(actual?.getUnixTime()).toBe(1709217900);
    });

    it('should parse a compact negative timezone offset smaller than sixteen minutes', () => {
        const actual = parseDateTimeFromString('2024-02-29 14:30-0015', 'YYYY-MM-DD HH:mmZ', options);

        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(-15);
        expect(actual?.getUnixTime()).toBe(1709217900);
    });

    it('should parse the maximum positive timezone', () => {
        const actual = parseDateTimeFromString('2024-02-29 14:30+14:00', 'YYYY-MM-DD HH:mmZ', options);

        expect(actual?.getGregorianCalendarYear()).toBe(2024);
        expect(actual?.getGregorianCalendarMonth()).toBe(2);
        expect(actual?.getGregorianCalendarDay()).toBe(29);
        expect(actual?.getHour()).toBe(14);
        expect(actual?.getMinute()).toBe(30);
        expect(actual?.getSecond()).toBe(0);
        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(840);
    });

    it('should parse the maximum timezone offset at twelve thirty', () => {
        const actual = parseDateTimeFromString('2024-02-29 12:30+14:00', 'YYYY-MM-DD HH:mmZ', options);

        expect(actual?.getGregorianCalendarYear()).toBe(2024);
        expect(actual?.getGregorianCalendarMonth()).toBe(2);
        expect(actual?.getGregorianCalendarDay()).toBe(29);
        expect(actual?.getHour()).toBe(12);
        expect(actual?.getMinute()).toBe(30);
        expect(actual?.getSecond()).toBe(0);
        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(840);
    });

    it('should parse the minimum negative timezone', () => {
        const actual = parseDateTimeFromString('2024-02-29 14:30-12:00', 'YYYY-MM-DD HH:mmZ', options);

        expect(actual?.getGregorianCalendarYear()).toBe(2024);
        expect(actual?.getGregorianCalendarMonth()).toBe(2);
        expect(actual?.getGregorianCalendarDay()).toBe(29);
        expect(actual?.getHour()).toBe(14);
        expect(actual?.getMinute()).toBe(30);
        expect(actual?.getSecond()).toBe(0);
        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(-720);
    });

    it('should parse the minimum timezone offset at twelve thirty', () => {
        const actual = parseDateTimeFromString('2024-02-29 12:30-12:00', 'YYYY-MM-DD HH:mmZ', options);

        expect(actual?.getGregorianCalendarYear()).toBe(2024);
        expect(actual?.getGregorianCalendarMonth()).toBe(2);
        expect(actual?.getGregorianCalendarDay()).toBe(29);
        expect(actual?.getHour()).toBe(12);
        expect(actual?.getMinute()).toBe(30);
        expect(actual?.getSecond()).toBe(0);
        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(-720);
    });

    it('should reject a positive offset beyond fourteen hours', () => {
        expect(parseDateTimeFromString('2024-02-29 14:30+14:01', 'YYYY-MM-DD HH:mmZ', options)).toBeUndefined();
    });

    it('should reject a negative offset beyond twelve hours', () => {
        expect(parseDateTimeFromString('2024-02-29 14:30-12:01', 'YYYY-MM-DD HH:mmZ', options)).toBeUndefined();
    });

    it('should reject a one digit time zone hour', () => {
        expect(parseDateTimeFromString('2024-02-29 14:30+8', 'YYYY-MM-DD HH:mmZ', options)).toBeUndefined();
    });

    it('should reject a time zone with a colon but no minutes', () => {
        expect(parseDateTimeFromString('2024-02-29 14:30+08:', 'YYYY-MM-DD HH:mmZ', options)).toBeUndefined();
    });

    it('should match the weekday before applying the timezone offset', () => {
        const actual = parseDateTimeFromString('Mon 2024-01-01 03:59 +12:00', 'ddd YYYY-MM-DD HH:mm Z', options);

        expect(actual?.getGregorianCalendarYear()).toBe(2024);
        expect(actual?.getGregorianCalendarMonth()).toBe(1);
        expect(actual?.getGregorianCalendarDay()).toBe(1);
        expect(actual?.getHour()).toBe(3);
        expect(actual?.getMinute()).toBe(59);
        expect(actual?.getSecond()).toBe(0);
        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(720);
    });

    it('should reject the UTC weekday when the local weekday differs', () => {
        expect(parseDateTimeFromString('Sun 2024-01-01 03:59 +12:00', 'ddd YYYY-MM-DD HH:mm Z', options)).toBeUndefined();
    });

    it('should reject an invalid leap day with an explicit offset', () => {
        expect(parseDateTimeFromString('2023-02-29+12:00', 'YYYY-MM-DDZ', options)).toBeUndefined();
    });

    it('should reject a minute overflow with an explicit offset', () => {
        expect(parseDateTimeFromString('12:60+08:00', 'HH:mmZ', options)).toBeUndefined();
    });

    it('should reject nonzero minutes at hour 24 with an explicit offset', () => {
        expect(parseDateTimeFromString('24:01+08:00', 'HH:mmZ', options)).toBeUndefined();
    });

    it('should apply a positive timezone at the start of 1200', () => {
        const actual = parseDateTimeFromString('1200-01-01 00:00:00+01:00', 'YYYY-MM-DD HH:mm:ssZ', options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('1200-01-01');
        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(60);
        expect(actual?.getUnixTime()).toBe(-24298880400);
    });

    it('should apply a negative timezone at the start of 1200', () => {
        const actual = parseDateTimeFromString('1200-01-01 00:00:00-01:00', 'YYYY-MM-DD HH:mm:ssZ', options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('1200-01-01');
        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(-60);
        expect(actual?.getUnixTime()).toBe(-24298873200);
    });

    it('should apply a positive timezone at the start of 1970', () => {
        const actual = parseDateTimeFromString('1970-01-01 00:00:00+01:00', 'YYYY-MM-DD HH:mm:ssZ', options);

        expect(actual?.getUnixTime()).toBe(-3600);
    });

    it('should apply a negative timezone at the start of 1970', () => {
        const actual = parseDateTimeFromString('1970-01-01 00:00:00-01:00', 'YYYY-MM-DD HH:mm:ssZ', options);

        expect(actual?.getUnixTime()).toBe(3600);
    });

    it('should apply a positive timezone at the start of 2000', () => {
        const actual = parseDateTimeFromString('2000-01-01 00:00:00+01:00', 'YYYY-MM-DD HH:mm:ssZ', options);

        expect(actual?.getUnixTime()).toBe(946681200);
    });

    it('should apply a negative timezone at the start of 2000', () => {
        const actual = parseDateTimeFromString('2000-01-01 00:00:00-01:00', 'YYYY-MM-DD HH:mm:ssZ', options);

        expect(actual?.getUnixTime()).toBe(946688400);
    });

    it('should roll midnight into the next year with an explicit offset', () => {
        const actual = parseDateTimeFromString('2024-12-31 24:00-03:30', 'YYYY-MM-DD HH:mmZ', options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2025-01-01');
        expect(actual?.getHour()).toBe(0);
        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(-210);
    });

    it('should preserve the explicit offset time during a daylight saving gap in the default timezone', () => {
        moment.tz.setDefault('America/New_York');
        const actual = parseDateTimeFromString('2024-03-10 02:30+08:00', 'YYYY-MM-DD HH:mmZ', options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-03-10');
        expect(actual?.getHour()).toBe(2);
        expect(actual?.getMinute()).toBe(30);
        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(480);
    });

    it('should default a time to today in the UTC default timezone', () => {
        const actual = parseDateTimeFromString('14:30:05', 'HH:mm:ss', options);

        expect(actual?.getGregorianCalendarYear()).toBe(2024);
        expect(actual?.getGregorianCalendarMonth()).toBe(5);
        expect(actual?.getGregorianCalendarDay()).toBe(15);
        expect(actual?.getHour()).toBe(14);
        expect(actual?.getMinute()).toBe(30);
        expect(actual?.getSecond()).toBe(5);
        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(0);
    });

    it('should default a time to today in the Moment default timezone', () => {
        vi.setSystemTime(new Date('2024-01-01T23:30:00Z'));
        moment.tz.setDefault('Asia/Shanghai');
        const actual = parseDateTimeFromString('01:00', 'HH:mm', options);

        expect(actual?.getGregorianCalendarYear()).toBe(2024);
        expect(actual?.getGregorianCalendarMonth()).toBe(1);
        expect(actual?.getGregorianCalendarDay()).toBe(2);
        expect(actual?.getHour()).toBe(1);
        expect(actual?.getMinute()).toBe(0);
        expect(actual?.getSecond()).toBe(0);
        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(480);
    });

    it('should default a UTC time to the current date in the default timezone', () => {
        vi.setSystemTime(new Date('2024-01-01T23:30:00Z'));
        moment.tz.setDefault('Asia/Shanghai');
        const actual = parseDateTimeFromString('01:00Z', 'HH:mmZ', options);

        expect(actual?.getGregorianCalendarYear()).toBe(2024);
        expect(actual?.getGregorianCalendarMonth()).toBe(1);
        expect(actual?.getGregorianCalendarDay()).toBe(2);
        expect(actual?.getHour()).toBe(1);
        expect(actual?.getMinute()).toBe(0);
        expect(actual?.getSecond()).toBe(0);
        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(0);
    });

    it('should default a UTC time to the previous date in the default timezone', () => {
        vi.setSystemTime(new Date('2024-01-01T00:30:00Z'));
        moment.tz.setDefault('America/New_York');
        const actual = parseDateTimeFromString('01:00Z', 'HH:mmZ', options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2023-12-31');
        expect(actual?.getHour()).toBe(1);
        expect(actual?.getMinute()).toBe(0);
        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(0);
        expect(actual?.getUnixTime()).toBe(1703984400);
    });

    it('should default to the current date in the default timezone with a positive explicit offset', () => {
        vi.setSystemTime(new Date('2024-01-01T23:30:45Z'));
        moment.tz.setDefault('America/New_York');
        const actual = parseDateTimeFromString('01:00+12:00', 'HH:mmZ', options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-01-01');
        expect(actual?.getHour()).toBe(1);
        expect(actual?.getSecond()).toBe(0);
        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(720);
    });

    it('should default to the current date in the default timezone with a negative explicit offset', () => {
        vi.setSystemTime(new Date('2024-01-01T00:30:45Z'));
        moment.tz.setDefault('Asia/Shanghai');
        const actual = parseDateTimeFromString('23:00-12:00', 'HH:mmZ', options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-01-01');
        expect(actual?.getHour()).toBe(23);
        expect(actual?.getMinute()).toBe(0);
        expect(actual?.getSecond()).toBe(0);
        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(-720);
    });

    it('should roll a timezone time at hour 24 from the current date in the default timezone', () => {
        vi.setSystemTime(new Date('2024-01-01T23:30:45Z'));
        const actual = parseDateTimeFromString('24:00+12:00', 'HH:mmZ', options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-01-02');
        expect(actual?.getHour()).toBe(0);
        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(720);
    });

    it('should preserve the last second before a daylight saving gap', () => {
        moment.tz.setDefault('America/New_York');
        const actual = parseDateTimeFromString('2024-03-10 01:59:59', 'YYYY-MM-DD HH:mm:ss', options);

        expect(actual?.getHour()).toBe(1);
        expect(actual?.getMinute()).toBe(59);
        expect(actual?.getSecond()).toBe(59);
        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(-300);
    });

    it('should advance the first second of a daylight saving gap', () => {
        moment.tz.setDefault('America/New_York');
        const actual = parseDateTimeFromString('2024-03-10 02:00:00', 'YYYY-MM-DD HH:mm:ss', options);

        expect(actual?.getHour()).toBe(3);
        expect(actual?.getMinute()).toBe(0);
        expect(actual?.getSecond()).toBe(0);
        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(-240);
    });

    it('should advance a nonexistent time past a daylight saving gap', () => {
        moment.tz.setDefault('America/New_York');
        const actual = parseDateTimeFromString('2024-03-10 02:30', 'YYYY-MM-DD HH:mm', options);

        expect(actual?.getGregorianCalendarYear()).toBe(2024);
        expect(actual?.getGregorianCalendarMonth()).toBe(3);
        expect(actual?.getGregorianCalendarDay()).toBe(10);
        expect(actual?.getHour()).toBe(3);
        expect(actual?.getMinute()).toBe(30);
        expect(actual?.getSecond()).toBe(0);
        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(-240);
    });

    it('should advance the last second of a daylight saving gap', () => {
        moment.tz.setDefault('America/New_York');
        const actual = parseDateTimeFromString('2024-03-10 02:59:59', 'YYYY-MM-DD HH:mm:ss', options);

        expect(actual?.getHour()).toBe(3);
        expect(actual?.getMinute()).toBe(59);
        expect(actual?.getSecond()).toBe(59);
        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(-240);
    });

    it('should preserve the first second after a daylight saving gap', () => {
        moment.tz.setDefault('America/New_York');
        const actual = parseDateTimeFromString('2024-03-10 03:00:00', 'YYYY-MM-DD HH:mm:ss', options);

        expect(actual?.getHour()).toBe(3);
        expect(actual?.getMinute()).toBe(0);
        expect(actual?.getSecond()).toBe(0);
        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(-240);
    });

    it('should move a nonexistent time backward when configured', () => {
        const originalMoveInvalidForward = moment.tz.moveInvalidForward;
        moment.tz.moveInvalidForward = false;
        moment.tz.setDefault('America/New_York');

        try {
            const actual = parseDateTimeFromString('2024-03-10 02:30', 'YYYY-MM-DD HH:mm', options);

            expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-03-10');
            expect(actual?.getHour()).toBe(1);
            expect(actual?.getMinute()).toBe(30);
            expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(-300);
        } finally {
            moment.tz.moveInvalidForward = originalMoveInvalidForward;
        }
    });

    it('should preserve the last second before a repeated daylight saving hour', () => {
        moment.tz.setDefault('America/New_York');
        const actual = parseDateTimeFromString('2024-11-03 00:59:59', 'YYYY-MM-DD HH:mm:ss', options);

        expect(actual?.getHour()).toBe(0);
        expect(actual?.getMinute()).toBe(59);
        expect(actual?.getSecond()).toBe(59);
        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(-240);
    });

    it('should use the earlier offset at the start of a repeated daylight saving hour', () => {
        moment.tz.setDefault('America/New_York');
        const actual = parseDateTimeFromString('2024-11-03 01:00:00', 'YYYY-MM-DD HH:mm:ss', options);

        expect(actual?.getHour()).toBe(1);
        expect(actual?.getMinute()).toBe(0);
        expect(actual?.getSecond()).toBe(0);
        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(-240);
    });

    it('should use the earlier offset when parsing a repeated daylight saving time', () => {
        moment.tz.setDefault('America/New_York');
        const actual = parseDateTimeFromString('2024-11-03 01:30', 'YYYY-MM-DD HH:mm', options);

        expect(actual?.getGregorianCalendarYear()).toBe(2024);
        expect(actual?.getGregorianCalendarMonth()).toBe(11);
        expect(actual?.getGregorianCalendarDay()).toBe(3);
        expect(actual?.getHour()).toBe(1);
        expect(actual?.getMinute()).toBe(30);
        expect(actual?.getSecond()).toBe(0);
        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(-240);
    });

    it('should use the earlier offset at the end of a repeated daylight saving hour', () => {
        moment.tz.setDefault('America/New_York');
        const actual = parseDateTimeFromString('2024-11-03 01:59:59', 'YYYY-MM-DD HH:mm:ss', options);

        expect(actual?.getHour()).toBe(1);
        expect(actual?.getMinute()).toBe(59);
        expect(actual?.getSecond()).toBe(59);
        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(-240);
    });

    it('should preserve the first second after a repeated daylight saving hour', () => {
        moment.tz.setDefault('America/New_York');
        const actual = parseDateTimeFromString('2024-11-03 02:00:00', 'YYYY-MM-DD HH:mm:ss', options);

        expect(actual?.getHour()).toBe(2);
        expect(actual?.getMinute()).toBe(0);
        expect(actual?.getSecond()).toBe(0);
        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(-300);
    });

    it('should use the later offset for a repeated daylight saving time when configured', () => {
        const originalMoveAmbiguousForward = moment.tz.moveAmbiguousForward;
        moment.tz.moveAmbiguousForward = true;
        moment.tz.setDefault('America/New_York');

        try {
            const actual = parseDateTimeFromString('2024-11-03 01:30', 'YYYY-MM-DD HH:mm', options);

            expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-11-03');
            expect(actual?.getHour()).toBe(1);
            expect(actual?.getMinute()).toBe(30);
            expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(-300);
        } finally {
            moment.tz.moveAmbiguousForward = originalMoveAmbiguousForward;
        }
    });

    it('should advance a skipped date in Apia to the following Saturday', () => {
        moment.tz.setDefault('Pacific/Apia');
        const actual = parseDateTimeFromString('2011-12-30 12:00', 'YYYY-MM-DD HH:mm', options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2011-12-31');
        expect(actual?.getHour()).toBe(12);
        expect(actual?.getMinute()).toBe(0);
        expect(actual?.getWeekDay()).toBe(WeekDay.Saturday);
        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(840);
    });

    it('should default a Buddhist year to January first', () => {
        const actual = parseDateTimeFromString('2567', 'YYYY', { ...options, calendarType: CalendarType.Buddhist });

        expect(actual?.getGregorianCalendarYear()).toBe(2024);
        expect(actual?.getGregorianCalendarMonth()).toBe(1);
        expect(actual?.getGregorianCalendarDay()).toBe(1);
        expect(actual?.getHour()).toBe(0);
        expect(actual?.getMinute()).toBe(0);
        expect(actual?.getSecond()).toBe(0);
    });

    it('should parse a two digit Buddhist year in the current century', () => {
        const actual = parseDateTimeFromString('67', 'YY', { ...options, calendarType: CalendarType.Buddhist });

        expect(actual?.getGregorianCalendarYear()).toBe(2024);
        expect(actual?.getGregorianCalendarMonth()).toBe(1);
        expect(actual?.getGregorianCalendarDay()).toBe(1);
        expect(actual?.getHour()).toBe(0);
        expect(actual?.getMinute()).toBe(0);
        expect(actual?.getSecond()).toBe(0);
    });

    it('should use the local Buddhist century for a short year with an explicit offset', () => {
        vi.setSystemTime(new Date(2057, 0, 1, 0, 30));
        const actual = parseDateTimeFromString('00 +08:00', 'YY Z', { ...options, calendarType: CalendarType.Buddhist });

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2057-01-01');
    });

    it('should roll over midnight on a Buddhist leap day', () => {
        const actual = parseDateTimeFromString('2567-02-29 24:00', 'YYYY-MM-DD HH:mm', { ...options, calendarType: CalendarType.Buddhist });

        expect(actual?.getGregorianCalendarYear()).toBe(2024);
        expect(actual?.getGregorianCalendarMonth()).toBe(3);
        expect(actual?.getGregorianCalendarDay()).toBe(1);
        expect(actual?.getHour()).toBe(0);
        expect(actual?.getMinute()).toBe(0);
        expect(actual?.getSecond()).toBe(0);
    });

    it('should reject a Buddhist month without a year', () => {
        expect(parseDateTimeFromString('02', 'MM', { ...options, calendarType: CalendarType.Buddhist })).toBeUndefined();
    });

    it('should use the Moment default date for a time without Persian date fields', () => {
        vi.setSystemTime(new Date('2024-01-01T02:00:00Z'));
        moment.tz.setDefault('America/New_York');
        const actual = parseDateTimeFromString('10:30', 'HH:mm', { ...options, calendarType: CalendarType.Persian });

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2023-12-31');
        expect(actual?.getHour()).toBe(10);
        expect(actual?.getMinute()).toBe(30);
        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(-300);
    });

    it('should default a Persian year to its first day', () => {
        const actual = parseDateTimeFromString('1403', 'YYYY', { ...options, calendarType: CalendarType.Persian });

        expect(actual?.getGregorianCalendarYear()).toBe(2024);
        expect(actual?.getGregorianCalendarMonth()).toBe(3);
        expect(actual?.getGregorianCalendarDay()).toBe(20);
        expect(actual?.getHour()).toBe(0);
        expect(actual?.getMinute()).toBe(0);
        expect(actual?.getSecond()).toBe(0);
    });

    it('should parse a two digit Persian year in the current century', () => {
        const actual = parseDateTimeFromString('03', 'YY', { ...options, calendarType: CalendarType.Persian });

        expect(actual?.getGregorianCalendarYear()).toBe(2024);
        expect(actual?.getGregorianCalendarMonth()).toBe(3);
        expect(actual?.getGregorianCalendarDay()).toBe(20);
        expect(actual?.getHour()).toBe(0);
        expect(actual?.getMinute()).toBe(0);
        expect(actual?.getSecond()).toBe(0);
    });

    it('should use the local Persian century for a short year with an explicit offset', () => {
        vi.setSystemTime(new Date(2021, 2, 21, 0, 30));
        const actual = parseDateTimeFromString('00 +08:00', 'YY Z', { ...options, calendarType: CalendarType.Persian });

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2021-03-21');
    });

    it('should parse a Persian abbreviated month name', () => {
        const actual = parseDateTimeFromString('1 فرو 1403', 'D MMM YYYY', { ...options, calendarType: CalendarType.Persian });

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-03-20');
    });

    it('should roll over midnight at the Persian year boundary', () => {
        const actual = parseDateTimeFromString('1402-12-29 24:00', 'YYYY-MM-DD HH:mm', { ...options, calendarType: CalendarType.Persian });

        expect(actual?.getGregorianCalendarYear()).toBe(2024);
        expect(actual?.getGregorianCalendarMonth()).toBe(3);
        expect(actual?.getGregorianCalendarDay()).toBe(20);
        expect(actual?.getHour()).toBe(0);
        expect(actual?.getMinute()).toBe(0);
        expect(actual?.getSecond()).toBe(0);
    });

    it('should reject a Persian month without a year', () => {
        expect(parseDateTimeFromString('01', 'MM', { ...options, calendarType: CalendarType.Persian })).toBeUndefined();
    });

    it('should reject a Persian month without a year even with an explicit offset', () => {
        expect(parseDateTimeFromString('01 +12:00', 'MM Z', { ...options, calendarType: CalendarType.Persian })).toBeUndefined();
    });

    it('should reject a Persian day without a month', () => {
        expect(parseDateTimeFromString('01', 'DD', { ...options, calendarType: CalendarType.Persian })).toBeUndefined();
    });

    it('should reject the unsupported Chinese calendar', () => {
        expect(parseDateTimeFromString('2024-02-29', 'YYYY-MM-DD', { ...options, calendarType: CalendarType.Chinese })).toBeUndefined();
    });

    it('should round trip long month and weekday names with twelve hour time and a timezone', () => {
        const date = parseDateTimeFromUnixTime(toUnixTime('2024-02-29 14:30:05', 'UTC'));
        const format = 'dddd, D MMMM YYYY hh:mm:ss A Z';
        const formatted = date.format(format, options);
        const actual = parseDateTimeFromString(formatted, format, options);

        expect(formatted).toBe('Thursday, 29 February 2024 02:30:05 PM +00:00');
        expect(actual?.getUnixTime()).toBe(date.getUnixTime());
        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(date.getTimezoneUtcOffsetMinutes());
    });

    it('should round trip short month and weekday names with twenty four hour time and a timezone', () => {
        const date = parseDateTimeFromUnixTime(toUnixTime('2024-02-29 14:30:05', 'UTC'));
        const format = 'ddd, DD MMM YYYY HH:mm:ss Z';
        const formatted = date.format(format, options);
        const actual = parseDateTimeFromString(formatted, format, options);

        expect(formatted).toBe('Thu, 29 Feb 2024 14:30:05 +00:00');
        expect(actual?.getUnixTime()).toBe(date.getUnixTime());
        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(date.getTimezoneUtcOffsetMinutes());
    });

    it('should round trip a configured Chinese morning with date and time literals', () => {
        const localeData = Object.create(options.localeData);
        localeData.meridiem = (hour: number) => hour < 12 ? '上午' : '下午';
        const localizedOptions = { ...options, localeData: localeData };
        const date = parseDateTimeFromUnixTime(toUnixTime('2024-02-29 00:05:06', 'UTC'));
        const format = 'YYYY年M月D日 A h时m分s秒';
        const formatted = date.format(format, localizedOptions);
        const actual = parseDateTimeFromString(formatted, format, localizedOptions);

        expect(formatted).toBe('2024年2月29日 上午 12时5分6秒');
        expect(actual?.getUnixTime()).toBe(date.getUnixTime());
    });

    it('should round trip a configured Chinese afternoon with date and time literals', () => {
        const localeData = Object.create(options.localeData);
        localeData.meridiem = (hour: number) => hour < 12 ? '上午' : '下午';
        const localizedOptions = { ...options, localeData: localeData };
        const date = parseDateTimeFromUnixTime(toUnixTime('2024-02-29 12:05:06', 'UTC'));
        const format = 'YYYY年M月D日 A h时m分s秒';
        const formatted = date.format(format, localizedOptions);
        const actual = parseDateTimeFromString(formatted, format, localizedOptions);

        expect(formatted).toBe('2024年2月29日 下午 12时5分6秒');
        expect(actual?.getUnixTime()).toBe(date.getUnixTime());
    });

});

describe('DateTime.getDayDifference', () => {
    const timezone = 'Asia/Shanghai';

    beforeEach(() => {
        moment.tz.setDefault(timezone);
    });

    afterEach(() => {
        moment.tz.setDefault();
    });

    it('should ignore time of day without changing either instance', () => {
        const startTime = toUnixTime('2024-01-03 01:02:03', timezone);
        const endTime = toUnixTime('2024-01-03 23:59:59', timezone);
        const startDate = parseDateTimeFromUnixTime(startTime);
        const endDate = parseDateTimeFromUnixTime(endTime);

        expect(startDate.getDayDifference(endDate)).toBe(0);
        expect(startDate.getUnixTime()).toBe(startTime);
        expect(endDate.getUnixTime()).toBe(endTime);
    });

    it('should count adjacent dates even when less than a day has elapsed', () => {
        const startDate = parseDateTimeFromUnixTime(toUnixTime('2024-01-03 23:59:59', timezone));
        const endDate = parseDateTimeFromUnixTime(toUnixTime('2024-01-04 00:00:00', timezone));

        expect(startDate.getDayDifference(endDate)).toBe(1);
    });

    it('should return a negative difference for an earlier date', () => {
        const startDate = parseDateTimeFromUnixTime(toUnixTime('2024-01-04 01:00:00', timezone));
        const endDate = parseDateTimeFromUnixTime(toUnixTime('2024-01-02 23:00:00', timezone));

        expect(startDate.getDayDifference(endDate)).toBe(-2);
    });

    it('should retain an explicit fixed timezone instead of using the default timezone', () => {
        moment.tz.setDefault('UTC');
        const startDate = parseDateTimeFromUnixTime(toUnixTime('2024-01-01 09:59:59', 'UTC')).setTimezoneByUtcOffsetMinutes(840);
        const endDate = parseDateTimeFromUnixTime(toUnixTime('2024-01-01 10:00:00', 'UTC')).setTimezoneByUtcOffsetMinutes(840);

        expect(startDate.getDayDifference(endDate)).toBe(1);
        expect(startDate.getTimezoneUtcOffsetMinutes()).toBe(840);
        expect(endDate.getTimezoneUtcOffsetMinutes()).toBe(840);
    });

    it('should interpret the other instance in the calling instance timezone', () => {
        const startDate = parseDateTimeFromUnixTime(toUnixTime('2024-01-01 09:59:59', 'UTC')).setTimezoneByUtcOffsetMinutes(840);
        const endDate = parseDateTimeFromUnixTime(toUnixTime('2024-01-01 10:00:00', 'UTC')).setTimezoneByUtcOffsetMinutes(0);

        expect(startDate.getDayDifference(endDate)).toBe(1);
        expect(endDate.getTimezoneUtcOffsetMinutes()).toBe(0);
    });

    it('should retain an IANA timezone after the default timezone changes', () => {
        const startDate = parseDateTimeFromUnixTime(toUnixTime('2024-01-03 23:59:59', 'America/New_York')).setTimezoneByIANATimeZoneName('America/New_York');
        const endDate = parseDateTimeFromUnixTime(toUnixTime('2024-01-04 00:00:00', 'America/New_York')).setTimezoneByIANATimeZoneName('America/New_York');
        moment.tz.setDefault('Asia/Tokyo');

        expect(startDate.getDayDifference(endDate)).toBe(1);
    });

    it('should count a 23-hour date when daylight saving time starts', () => {
        const startDate = parseDateTimeFromUnixTime(toUnixTime('2024-03-10 00:00:00', 'America/New_York')).setTimezoneByIANATimeZoneName('America/New_York');
        const endDate = parseDateTimeFromUnixTime(toUnixTime('2024-03-11 00:00:00', 'America/New_York')).setTimezoneByIANATimeZoneName('America/New_York');

        expect(startDate.getDayDifference(endDate)).toBe(1);
    });

    it('should count a 25-hour date when daylight saving time ends', () => {
        const startDate = parseDateTimeFromUnixTime(toUnixTime('2024-11-03 00:00:00', 'America/New_York')).setTimezoneByIANATimeZoneName('America/New_York');
        const endDate = parseDateTimeFromUnixTime(toUnixTime('2024-11-04 00:00:00', 'America/New_York')).setTimezoneByIANATimeZoneName('America/New_York');

        expect(startDate.getDayDifference(endDate)).toBe(1);
    });
});

describe('getDayDifference', () => {
    beforeEach(() => {
        moment.tz.setDefault('Asia/Shanghai');
    });

    afterEach(() => {
        moment.tz.setDefault();
    });

    it('should return zero for the same date', () => {
        expect(getDayDifference({ year: 2024, month: 1, day: 3 }, { year: 2024, month: 1, day: 3 })).toBe(0);
    });

    it('should count dates across a year boundary', () => {
        expect(getDayDifference({ year: 2023, month: 12, day: 31 }, { year: 2024, month: 1, day: 2 })).toBe(2);
    });

    it('should return a negative difference for an earlier date', () => {
        expect(getDayDifference({ year: 2024, month: 1, day: 2 }, { year: 2023, month: 12, day: 31 })).toBe(-2);
    });

    it('should include the leap day', () => {
        expect(getDayDifference({ year: 2024, month: 2, day: 28 }, { year: 2024, month: 3, day: 1 })).toBe(2);
    });

    it('should preserve the default timezone when daylight saving time starts', () => {
        moment.tz.setDefault('America/New_York');

        expect(getDayDifference({ year: 2024, month: 3, day: 10 }, { year: 2024, month: 3, day: 11 })).toBe(1);
    });

    it('should preserve the default timezone when daylight saving time ends', () => {
        moment.tz.setDefault('America/New_York');

        expect(getDayDifference({ year: 2024, month: 11, day: 3 }, { year: 2024, month: 11, day: 4 })).toBe(1);
    });

    it('should retain the existing truncated difference when daylight saving time skips midnight', () => {
        moment.tz.setDefault('America/Santiago');

        expect(getDayDifference({ year: 2024, month: 9, day: 8 }, { year: 2024, month: 9, day: 9 })).toBe(0);
    });
});

describe('getShiftedDateRange', () => {
    afterEach(() => {
        moment.tz.setDefault();
    });

    describe('in timezone without DST (Asia/Shanghai)', () => {
        const timezone = 'Asia/Shanghai';

        beforeEach(() => {
            moment.tz.setDefault(timezone);
        });

        it('should shift one full month to the next month', () => {
            const minTime = toUnixTime('2024-01-01 00:00:00', timezone);
            const maxTime = toUnixTime('2024-01-31 23:59:59', timezone);

            expect(getShiftedDateRange(minTime, maxTime, 1)).toEqual({
                minTime: toUnixTime('2024-02-01 00:00:00', timezone),
                maxTime: toUnixTime('2024-02-29 23:59:59', timezone)
            });
        });

        it('should shift one full month to the previous month', () => {
            const minTime = toUnixTime('2024-03-01 00:00:00', timezone);
            const maxTime = toUnixTime('2024-03-31 23:59:59', timezone);

            expect(getShiftedDateRange(minTime, maxTime, -1)).toEqual({
                minTime: toUnixTime('2024-02-01 00:00:00', timezone),
                maxTime: toUnixTime('2024-02-29 23:59:59', timezone)
            });
        });

        it('should shift multiple full months by the same number of months', () => {
            const minTime = toUnixTime('2024-01-01 00:00:00', timezone);
            const maxTime = toUnixTime('2024-03-31 23:59:59', timezone);

            expect(getShiftedDateRange(minTime, maxTime, 1)).toEqual({
                minTime: toUnixTime('2024-04-01 00:00:00', timezone),
                maxTime: toUnixTime('2024-06-30 23:59:59', timezone)
            });
        });

        it('should shift multiple full months forward and backward by two ranges', () => {
            const minTime = toUnixTime('2024-01-01 00:00:00', timezone);
            const maxTime = toUnixTime('2024-03-31 23:59:59', timezone);

            expect(getShiftedDateRange(minTime, maxTime, 2)).toEqual({
                minTime: toUnixTime('2024-07-01 00:00:00', timezone),
                maxTime: toUnixTime('2024-09-30 23:59:59', timezone)
            });

            expect(getShiftedDateRange(minTime, maxTime, -2)).toEqual({
                minTime: toUnixTime('2023-07-01 00:00:00', timezone),
                maxTime: toUnixTime('2023-09-30 23:59:59', timezone)
            });
        });

        it('should shift full months across years', () => {
            const minTime = toUnixTime('2024-11-01 00:00:00', timezone);
            const maxTime = toUnixTime('2024-12-31 23:59:59', timezone);

            expect(getShiftedDateRange(minTime, maxTime, 1)).toEqual({
                minTime: toUnixTime('2025-01-01 00:00:00', timezone),
                maxTime: toUnixTime('2025-02-28 23:59:59', timezone)
            });
        });

        it('should clamp a full month starting on the 31st when shifting into leap February', () => {
            const minTime = toUnixTime('2024-01-31 00:00:00', timezone);
            const maxTime = toUnixTime('2024-02-28 23:59:59', timezone);

            expect(getShiftedDateRange(minTime, maxTime, 1)).toEqual({
                minTime: toUnixTime('2024-02-29 00:00:00', timezone),
                maxTime: toUnixTime('2024-03-28 23:59:59', timezone)
            });

            expect(getShiftedDateRange(minTime, maxTime, -1)).toEqual({
                minTime: toUnixTime('2023-12-31 00:00:00', timezone),
                maxTime: toUnixTime('2024-01-30 23:59:59', timezone)
            });
        });

        it('should shift a full month starting in the middle of a month by two months', () => {
            const minTime = toUnixTime('2024-01-15 00:00:00', timezone);
            const maxTime = toUnixTime('2024-02-14 23:59:59', timezone);

            expect(getShiftedDateRange(minTime, maxTime, 2)).toEqual({
                minTime: toUnixTime('2024-03-15 00:00:00', timezone),
                maxTime: toUnixTime('2024-04-14 23:59:59', timezone)
            });

            expect(getShiftedDateRange(minTime, maxTime, -2)).toEqual({
                minTime: toUnixTime('2023-11-15 00:00:00', timezone),
                maxTime: toUnixTime('2023-12-14 23:59:59', timezone)
            });
        });

        it('should shift a full month identified from its end across months of different lengths', () => {
            const minTime = toUnixTime('2024-03-01 00:00:00', timezone);
            const maxTime = toUnixTime('2024-03-30 23:59:59', timezone);

            expect(getShiftedDateRange(minTime, maxTime, 1)).toEqual({
                minTime: toUnixTime('2024-03-31 00:00:00', timezone),
                maxTime: toUnixTime('2024-04-29 23:59:59', timezone)
            });

            expect(getShiftedDateRange(minTime, maxTime, -1)).toEqual({
                minTime: toUnixTime('2024-02-01 00:00:00', timezone),
                maxTime: toUnixTime('2024-02-29 23:59:59', timezone)
            });

            expect(getShiftedDateRange(minTime, maxTime, 2)).toEqual({
                minTime: toUnixTime('2024-04-30 00:00:00', timezone),
                maxTime: toUnixTime('2024-05-29 23:59:59', timezone)
            });

            expect(getShiftedDateRange(minTime, maxTime, -2)).toEqual({
                minTime: toUnixTime('2024-01-01 00:00:00', timezone),
                maxTime: toUnixTime('2024-01-31 23:59:59', timezone)
            });
        });

        it('should preserve hours minutes and seconds when shifting a full month by two months', () => {
            const minTime = toUnixTime('2024-01-15 12:34:56', timezone);
            const maxTime = toUnixTime('2024-02-15 12:34:55', timezone);

            expect(getShiftedDateRange(minTime, maxTime, 2)).toEqual({
                minTime: toUnixTime('2024-03-15 12:34:56', timezone),
                maxTime: toUnixTime('2024-04-15 12:34:55', timezone)
            });

            expect(getShiftedDateRange(minTime, maxTime, -2)).toEqual({
                minTime: toUnixTime('2023-11-15 12:34:56', timezone),
                maxTime: toUnixTime('2023-12-15 12:34:55', timezone)
            });
        });

        it('should clamp a full year starting at midday on a leap day to February 28', () => {
            const minTime = toUnixTime('2024-02-29 12:34:56', timezone);
            const maxTime = toUnixTime('2025-02-28 12:34:55', timezone);

            expect(getShiftedDateRange(minTime, maxTime, 1)).toEqual({
                minTime: toUnixTime('2025-02-28 12:34:56', timezone),
                maxTime: toUnixTime('2026-02-28 12:34:55', timezone)
            });
        });

        it('should preserve hours minutes and seconds when shifting a full year backward by two years', () => {
            const minTime = toUnixTime('2024-03-15 12:34:56', timezone);
            const maxTime = toUnixTime('2025-03-15 12:34:55', timezone);

            expect(getShiftedDateRange(minTime, maxTime, -2)).toEqual({
                minTime: toUnixTime('2022-03-15 12:34:56', timezone),
                maxTime: toUnixTime('2023-03-15 12:34:55', timezone)
            });
        });

        it('should shift one full calendar year to the next year', () => {
            const minTime = toUnixTime('2024-01-01 00:00:00', timezone);
            const maxTime = toUnixTime('2024-12-31 23:59:59', timezone);

            expect(getShiftedDateRange(minTime, maxTime, 1)).toEqual({
                minTime: toUnixTime('2025-01-01 00:00:00', timezone),
                maxTime: toUnixTime('2025-12-31 23:59:59', timezone)
            });
        });

        it('should shift multiple full calendar years by the number of years in the range', () => {
            const minTime = toUnixTime('2023-01-01 00:00:00', timezone);
            const maxTime = toUnixTime('2024-12-31 23:59:59', timezone);

            expect(getShiftedDateRange(minTime, maxTime, 2)).toEqual({
                minTime: toUnixTime('2027-01-01 00:00:00', timezone),
                maxTime: toUnixTime('2028-12-31 23:59:59', timezone)
            });

            expect(getShiftedDateRange(minTime, maxTime, -1)).toEqual({
                minTime: toUnixTime('2021-01-01 00:00:00', timezone),
                maxTime: toUnixTime('2022-12-31 23:59:59', timezone)
            });
        });

        it('should shift a mid-month full year by two years in both directions', () => {
            const minTime = toUnixTime('2024-03-15 00:00:00', timezone);
            const maxTime = toUnixTime('2025-03-14 23:59:59', timezone);

            expect(getShiftedDateRange(minTime, maxTime, 2)).toEqual({
                minTime: toUnixTime('2026-03-15 00:00:00', timezone),
                maxTime: toUnixTime('2027-03-14 23:59:59', timezone)
            });

            expect(getShiftedDateRange(minTime, maxTime, -2)).toEqual({
                minTime: toUnixTime('2022-03-15 00:00:00', timezone),
                maxTime: toUnixTime('2023-03-14 23:59:59', timezone)
            });
        });

        it('should shift a full year starting on a leap day by two years', () => {
            const minTime = toUnixTime('2024-02-29 00:00:00', timezone);
            const maxTime = toUnixTime('2025-02-28 23:59:59', timezone);

            expect(getShiftedDateRange(minTime, maxTime, 2)).toEqual({
                minTime: toUnixTime('2026-03-01 00:00:00', timezone),
                maxTime: toUnixTime('2027-02-28 23:59:59', timezone)
            });

            expect(getShiftedDateRange(minTime, maxTime, -2)).toEqual({
                minTime: toUnixTime('2022-02-28 00:00:00', timezone),
                maxTime: toUnixTime('2023-02-27 23:59:59', timezone)
            });
        });

        it('should shift a mid-month full year by one year in both directions', () => {
            const minTime = toUnixTime('2024-03-15 00:00:00', timezone);
            const maxTime = toUnixTime('2025-03-14 23:59:59', timezone);

            expect(getShiftedDateRange(minTime, maxTime, 1)).toEqual({
                minTime: toUnixTime('2025-03-15 00:00:00', timezone),
                maxTime: toUnixTime('2026-03-14 23:59:59', timezone)
            });
            expect(getShiftedDateRange(minTime, maxTime, -1)).toEqual({
                minTime: toUnixTime('2023-03-15 00:00:00', timezone),
                maxTime: toUnixTime('2024-03-14 23:59:59', timezone)
            });
        });

        it('should shift one full month which does not start at the beginning of a month', () => {
            const minTime = toUnixTime('2024-01-15 00:00:00', timezone);
            const maxTime = toUnixTime('2024-02-14 23:59:59', timezone);

            expect(getShiftedDateRange(minTime, maxTime, 1)).toEqual({
                minTime: toUnixTime('2024-02-15 00:00:00', timezone),
                maxTime: toUnixTime('2024-03-14 23:59:59', timezone)
            });
            expect(getShiftedDateRange(minTime, maxTime, -1)).toEqual({
                minTime: toUnixTime('2023-12-15 00:00:00', timezone),
                maxTime: toUnixTime('2024-01-14 23:59:59', timezone)
            });
        });

        it('should shift one full day to the next day', () => {
            const minTime = toUnixTime('2024-05-10 00:00:00', timezone);
            const maxTime = toUnixTime('2024-05-10 23:59:59', timezone);

            expect(getShiftedDateRange(minTime, maxTime, 1)).toEqual({
                minTime: toUnixTime('2024-05-11 00:00:00', timezone),
                maxTime: toUnixTime('2024-05-11 23:59:59', timezone)
            });
        });

        it('should shift multiple full days by the same number of days', () => {
            const minTime = toUnixTime('2024-05-10 00:00:00', timezone);
            const maxTime = toUnixTime('2024-05-16 23:59:59', timezone);

            expect(getShiftedDateRange(minTime, maxTime, 1)).toEqual({
                minTime: toUnixTime('2024-05-17 00:00:00', timezone),
                maxTime: toUnixTime('2024-05-23 23:59:59', timezone)
            });
            expect(getShiftedDateRange(minTime, maxTime, -1)).toEqual({
                minTime: toUnixTime('2024-05-03 00:00:00', timezone),
                maxTime: toUnixTime('2024-05-09 23:59:59', timezone)
            });
        });

        it('should shift multiple full days forward and backward by two ranges', () => {
            const minTime = toUnixTime('2024-05-10 00:00:00', timezone);
            const maxTime = toUnixTime('2024-05-16 23:59:59', timezone);

            expect(getShiftedDateRange(minTime, maxTime, 2)).toEqual({
                minTime: toUnixTime('2024-05-24 00:00:00', timezone),
                maxTime: toUnixTime('2024-05-30 23:59:59', timezone)
            });

            expect(getShiftedDateRange(minTime, maxTime, -2)).toEqual({
                minTime: toUnixTime('2024-04-26 00:00:00', timezone),
                maxTime: toUnixTime('2024-05-02 23:59:59', timezone)
            });
        });

        it('should shift a single-second range by one second per range', () => {
            const minTime = toUnixTime('2024-05-10 10:00:00', timezone);
            const maxTime = toUnixTime('2024-05-10 10:00:00', timezone);
            const range = maxTime - minTime + 1;

            expect(getShiftedDateRange(minTime, maxTime, 1)).toEqual({
                minTime: minTime + range,
                maxTime: maxTime + range
            });
            expect(getShiftedDateRange(minTime, maxTime, -2)).toEqual({
                minTime: minTime - range * 2,
                maxTime: maxTime - range * 2
            });
        });

        it('should use exact seconds when only the end is one second before the end of a day', () => {
            const minTime = toUnixTime('2024-05-10 00:00:00', timezone);
            const maxTime = toUnixTime('2024-05-12 23:59:58', timezone);
            const range = maxTime - minTime + 1;

            expect(getShiftedDateRange(minTime, maxTime, 1)).toEqual({
                minTime: minTime + range,
                maxTime: maxTime + range
            });
            expect(getShiftedDateRange(minTime, maxTime, -2)).toEqual({
                minTime: minTime - range * 2,
                maxTime: maxTime - range * 2
            });
        });

        it('should use exact seconds for a range one second shorter than a full month', () => {
            const minTime = toUnixTime('2024-01-15 12:34:56', timezone);
            const maxTime = toUnixTime('2024-02-15 12:34:54', timezone);
            const range = maxTime - minTime + 1;

            expect(getShiftedDateRange(minTime, maxTime, 1)).toEqual({
                minTime: minTime + range,
                maxTime: maxTime + range
            });
            expect(getShiftedDateRange(minTime, maxTime, -2)).toEqual({
                minTime: minTime - range * 2,
                maxTime: maxTime - range * 2
            });
        });

        it('should use exact seconds for a range one second longer than a full month', () => {
            const minTime = toUnixTime('2024-01-15 12:34:56', timezone);
            const maxTime = toUnixTime('2024-02-15 12:34:56', timezone);
            const range = maxTime - minTime + 1;

            expect(getShiftedDateRange(minTime, maxTime, 1)).toEqual({
                minTime: minTime + range,
                maxTime: maxTime + range
            });
            expect(getShiftedDateRange(minTime, maxTime, -2)).toEqual({
                minTime: minTime - range * 2,
                maxTime: maxTime - range * 2
            });
        });

        it('should use exact seconds for a range one second shorter than a full year', () => {
            const minTime = toUnixTime('2024-03-15 12:34:56', timezone);
            const maxTime = toUnixTime('2025-03-15 12:34:54', timezone);
            const range = maxTime - minTime + 1;

            expect(getShiftedDateRange(minTime, maxTime, 1)).toEqual({
                minTime: minTime + range,
                maxTime: maxTime + range
            });
            expect(getShiftedDateRange(minTime, maxTime, -2)).toEqual({
                minTime: minTime - range * 2,
                maxTime: maxTime - range * 2
            });
        });

        it('should use exact seconds for a range one second longer than a full year', () => {
            const minTime = toUnixTime('2024-03-15 12:34:56', timezone);
            const maxTime = toUnixTime('2025-03-15 12:34:56', timezone);
            const range = maxTime - minTime + 1;

            expect(getShiftedDateRange(minTime, maxTime, 1)).toEqual({
                minTime: minTime + range,
                maxTime: maxTime + range
            });
            expect(getShiftedDateRange(minTime, maxTime, -2)).toEqual({
                minTime: minTime - range * 2,
                maxTime: maxTime - range * 2
            });
        });

        it('should shift two full months starting in the middle of a month by local days', () => {
            const minTime = toUnixTime('2024-01-15 00:00:00', timezone);
            const maxTime = toUnixTime('2024-03-14 23:59:59', timezone);

            expect(getShiftedDateRange(minTime, maxTime, 1)).toEqual({
                minTime: toUnixTime('2024-03-15 00:00:00', timezone),
                maxTime: toUnixTime('2024-05-13 23:59:59', timezone)
            });

            expect(getShiftedDateRange(minTime, maxTime, -1)).toEqual({
                minTime: toUnixTime('2023-11-16 00:00:00', timezone),
                maxTime: toUnixTime('2024-01-14 23:59:59', timezone)
            });
        });

        it('should shift two full years starting in the middle of a month by local days', () => {
            const minTime = toUnixTime('2024-03-15 00:00:00', timezone);
            const maxTime = toUnixTime('2026-03-14 23:59:59', timezone);

            expect(getShiftedDateRange(minTime, maxTime, 1)).toEqual({
                minTime: toUnixTime('2026-03-15 00:00:00', timezone),
                maxTime: toUnixTime('2028-03-13 23:59:59', timezone)
            });

            expect(getShiftedDateRange(minTime, maxTime, -1)).toEqual({
                minTime: toUnixTime('2022-03-16 00:00:00', timezone),
                maxTime: toUnixTime('2024-03-14 23:59:59', timezone)
            });
        });

        it('should shift by range length in seconds when only the start time is not at the beginning of a day', () => {
            const minTime = toUnixTime('2024-05-10 00:00:01', timezone);
            const maxTime = toUnixTime('2024-05-12 23:59:59', timezone);
            const range = maxTime - minTime + 1;

            expect(getShiftedDateRange(minTime, maxTime, 1)).toEqual({
                minTime: minTime + range,
                maxTime: maxTime + range
            });
        });

        it('should include the leap day when shifting one full year ending in February back to a leap year', () => {
            const minTime = toUnixTime('2024-03-01 00:00:00', timezone);
            const maxTime = toUnixTime('2025-02-28 23:59:59', timezone);

            expect(getShiftedDateRange(minTime, maxTime, -1)).toEqual({
                minTime: toUnixTime('2023-03-01 00:00:00', timezone),
                maxTime: toUnixTime('2024-02-29 23:59:59', timezone)
            });
        });

        it('should not leave a gap between consecutive full years across a leap day', () => {
            const minTime = toUnixTime('2022-03-01 00:00:00', timezone);
            const maxTime = toUnixTime('2023-02-28 23:59:59', timezone);

            const range1 = getShiftedDateRange(minTime, maxTime, 1);
            const range2 = getShiftedDateRange(range1.minTime, range1.maxTime, 1);

            expect(range1.maxTime + 1).toBe(range2.minTime);
            expect(range2).toEqual({
                minTime: toUnixTime('2024-03-01 00:00:00', timezone),
                maxTime: toUnixTime('2025-02-28 23:59:59', timezone)
            });
        });

        it('should not overlap when shifting one full year which starts at a leap day', () => {
            const minTime = toUnixTime('2024-02-29 00:00:00', timezone);
            const maxTime = toUnixTime('2025-02-28 23:59:59', timezone);

            expect(getShiftedDateRange(minTime, maxTime, 1)).toEqual({
                minTime: toUnixTime('2025-03-01 00:00:00', timezone),
                maxTime: toUnixTime('2026-02-28 23:59:59', timezone)
            });
            expect(getShiftedDateRange(minTime, maxTime, -1)).toEqual({
                minTime: toUnixTime('2023-02-28 00:00:00', timezone),
                maxTime: toUnixTime('2024-02-28 23:59:59', timezone)
            });
        });

        it('should not overlap when shifting one full month which starts at the end of a month', () => {
            const minTime = toUnixTime('2022-12-31 00:00:00', timezone);
            const maxTime = toUnixTime('2023-01-30 23:59:59', timezone);

            const range1 = getShiftedDateRange(minTime, maxTime, 1);
            const range2 = getShiftedDateRange(range1.minTime, range1.maxTime, 1);

            expect(range1).toEqual({
                minTime: toUnixTime('2023-01-31 00:00:00', timezone),
                maxTime: toUnixTime('2023-02-27 23:59:59', timezone)
            });
            expect(range1.maxTime + 1).toBe(range2.minTime);
        });

        it('should shift by range length in seconds for arbitrary range', () => {
            const minTime = toUnixTime('2024-05-10 10:00:00', timezone);
            const maxTime = toUnixTime('2024-05-10 12:59:59', timezone);

            expect(getShiftedDateRange(minTime, maxTime, 1)).toEqual({
                minTime: minTime + 3 * 3600,
                maxTime: maxTime + 3 * 3600
            });
            expect(getShiftedDateRange(minTime, maxTime, -2)).toEqual({
                minTime: minTime - 6 * 3600,
                maxTime: maxTime - 6 * 3600
            });
        });
    });

    describe('in timezone with DST (America/New_York)', () => {
        const timezone = 'America/New_York';

        beforeEach(() => {
            moment.tz.setDefault(timezone);
        });

        it('should keep local time for full months across spring forward', () => {
            const minTime = toUnixTime('2024-02-01 00:00:00', timezone);
            const maxTime = toUnixTime('2024-03-31 23:59:59', timezone);

            expect(getShiftedDateRange(minTime, maxTime, 1)).toEqual({
                minTime: toUnixTime('2024-04-01 00:00:00', timezone),
                maxTime: toUnixTime('2024-05-31 23:59:59', timezone)
            });
        });

        it('should keep local time for full months across fall back', () => {
            const minTime = toUnixTime('2024-10-01 00:00:00', timezone);
            const maxTime = toUnixTime('2024-10-31 23:59:59', timezone);

            expect(getShiftedDateRange(minTime, maxTime, 1)).toEqual({
                minTime: toUnixTime('2024-11-01 00:00:00', timezone),
                maxTime: toUnixTime('2024-11-30 23:59:59', timezone)
            });
            expect(getShiftedDateRange(minTime, maxTime, 2)).toEqual({
                minTime: toUnixTime('2024-12-01 00:00:00', timezone),
                maxTime: toUnixTime('2024-12-31 23:59:59', timezone)
            });
        });

        it('should keep local time for one full calendar year across DST changes', () => {
            const minTime = toUnixTime('2024-01-01 00:00:00', timezone);
            const maxTime = toUnixTime('2024-12-31 23:59:59', timezone);

            expect(getShiftedDateRange(minTime, maxTime, 1)).toEqual({
                minTime: toUnixTime('2025-01-01 00:00:00', timezone),
                maxTime: toUnixTime('2025-12-31 23:59:59', timezone)
            });
        });

        it('should keep local time for one full year which starts in DST and ends in standard time', () => {
            const minTime = toUnixTime('2024-07-01 00:00:00', timezone);
            const maxTime = toUnixTime('2025-06-30 23:59:59', timezone);

            expect(getShiftedDateRange(minTime, maxTime, 1)).toEqual({
                minTime: toUnixTime('2025-07-01 00:00:00', timezone),
                maxTime: toUnixTime('2026-06-30 23:59:59', timezone)
            });
        });

        it('should keep local time for one full month across spring forward', () => {
            const minTime = toUnixTime('2024-02-15 00:00:00', timezone);
            const maxTime = toUnixTime('2024-03-14 23:59:59', timezone);

            expect(getShiftedDateRange(minTime, maxTime, 1)).toEqual({
                minTime: toUnixTime('2024-03-15 00:00:00', timezone),
                maxTime: toUnixTime('2024-04-14 23:59:59', timezone)
            });
        });

        it('should preserve midday when shifting a full month across spring forward', () => {
            const minTime = toUnixTime('2024-02-15 12:34:56', timezone);
            const maxTime = toUnixTime('2024-03-15 12:34:55', timezone);

            expect(getShiftedDateRange(minTime, maxTime, 1)).toEqual({
                minTime: toUnixTime('2024-03-15 12:34:56', timezone),
                maxTime: toUnixTime('2024-04-15 12:34:55', timezone)
            });
        });

        it('should preserve midday when shifting a full month backward across fall back', () => {
            const minTime = toUnixTime('2024-10-15 12:34:56', timezone);
            const maxTime = toUnixTime('2024-11-15 12:34:55', timezone);

            expect(getShiftedDateRange(minTime, maxTime, -1)).toEqual({
                minTime: toUnixTime('2024-09-15 12:34:56', timezone),
                maxTime: toUnixTime('2024-10-15 12:34:55', timezone)
            });
        });

        it('should preserve midday when shifting a full year backward across different DST start dates', () => {
            const minTime = toUnixTime('2024-03-10 12:34:56', timezone);
            const maxTime = toUnixTime('2025-03-10 12:34:55', timezone);

            expect(getShiftedDateRange(minTime, maxTime, -1)).toEqual({
                minTime: toUnixTime('2023-03-10 12:34:56', timezone),
                maxTime: toUnixTime('2024-03-10 12:34:55', timezone)
            });
        });

        it('should shift multiple full days across spring forward by local days', () => {
            const minTime = toUnixTime('2024-03-08 00:00:00', timezone);
            const maxTime = toUnixTime('2024-03-10 23:59:59', timezone);

            expect(getShiftedDateRange(minTime, maxTime, 1)).toEqual({
                minTime: toUnixTime('2024-03-11 00:00:00', timezone),
                maxTime: toUnixTime('2024-03-13 23:59:59', timezone)
            });
            expect(getShiftedDateRange(minTime, maxTime, -1)).toEqual({
                minTime: toUnixTime('2024-03-05 00:00:00', timezone),
                maxTime: toUnixTime('2024-03-07 23:59:59', timezone)
            });
        });

        it('should shift multiple full days across fall back by local days', () => {
            const minTime = toUnixTime('2024-11-02 00:00:00', timezone);
            const maxTime = toUnixTime('2024-11-04 23:59:59', timezone);

            expect(getShiftedDateRange(minTime, maxTime, 1)).toEqual({
                minTime: toUnixTime('2024-11-05 00:00:00', timezone),
                maxTime: toUnixTime('2024-11-07 23:59:59', timezone)
            });
            expect(getShiftedDateRange(minTime, maxTime, -1)).toEqual({
                minTime: toUnixTime('2024-10-30 00:00:00', timezone),
                maxTime: toUnixTime('2024-11-01 23:59:59', timezone)
            });
        });

        it('should shift the 23-hour day of spring forward to the next local day', () => {
            const minTime = toUnixTime('2024-03-10 00:00:00', timezone);
            const maxTime = toUnixTime('2024-03-10 23:59:59', timezone);

            expect(maxTime - minTime + 1).toBe(23 * 3600);
            expect(getShiftedDateRange(minTime, maxTime, 1)).toEqual({
                minTime: toUnixTime('2024-03-11 00:00:00', timezone),
                maxTime: toUnixTime('2024-03-11 23:59:59', timezone)
            });
        });

        it('should shift the day before the 23-hour day of spring forward to the 23-hour day', () => {
            const minTime = toUnixTime('2024-03-09 00:00:00', timezone);
            const maxTime = toUnixTime('2024-03-09 23:59:59', timezone);

            expect(getShiftedDateRange(minTime, maxTime, 1)).toEqual({
                minTime: toUnixTime('2024-03-10 00:00:00', timezone),
                maxTime: toUnixTime('2024-03-10 23:59:59', timezone)
            });
        });

        it('should shift the 25-hour day of fall back to the next local day', () => {
            const minTime = toUnixTime('2024-11-03 00:00:00', timezone);
            const maxTime = toUnixTime('2024-11-03 23:59:59', timezone);

            expect(maxTime - minTime + 1).toBe(25 * 3600);
            expect(getShiftedDateRange(minTime, maxTime, 1)).toEqual({
                minTime: toUnixTime('2024-11-04 00:00:00', timezone),
                maxTime: toUnixTime('2024-11-04 23:59:59', timezone)
            });
            expect(getShiftedDateRange(minTime, maxTime, -1)).toEqual({
                minTime: toUnixTime('2024-11-02 00:00:00', timezone),
                maxTime: toUnixTime('2024-11-02 23:59:59', timezone)
            });
        });

        it('should shift by exact seconds for arbitrary range across spring forward', () => {
            const minTime = toUnixTime('2024-03-10 00:30:00', timezone);
            const maxTime = toUnixTime('2024-03-10 01:29:59', timezone);

            expect(maxTime - minTime + 1).toBe(3600);
            expect(getShiftedDateRange(minTime, maxTime, 1)).toEqual({
                minTime: minTime + 3600,
                maxTime: maxTime + 3600
            });
        });

        it('should shift by exact seconds for arbitrary range across fall back', () => {
            const minTime = toUnixTime('2024-11-03 00:30:00', timezone);
            const maxTime = toUnixTime('2024-11-03 03:29:59', timezone);
            const range = maxTime - minTime + 1;

            expect(range).toBe(4 * 3600);
            expect(getShiftedDateRange(minTime, maxTime, 1)).toEqual({
                minTime: minTime + range,
                maxTime: maxTime + range
            });
            expect(getShiftedDateRange(minTime, maxTime, -1)).toEqual({
                minTime: minTime - range,
                maxTime: maxTime - range
            });
        });
    });

    describe('in timezone whose DST changes at midnight (America/Santiago)', () => {
        const timezone = 'America/Santiago';

        beforeEach(() => {
            moment.tz.setDefault(timezone);
        });

        it('should shift the 23-hour day of DST start (midnight does not exist) to the next local day', () => {
            const minTime = toUnixTime('2024-09-08 00:00:00', timezone);
            const maxTime = toUnixTime('2024-09-08 23:59:59', timezone);

            expect(maxTime - minTime + 1).toBe(23 * 3600);
            expect(getShiftedDateRange(minTime, maxTime, 1)).toEqual({
                minTime: toUnixTime('2024-09-09 00:00:00', timezone),
                maxTime: toUnixTime('2024-09-09 23:59:59', timezone)
            });
        });

        it('should shift the day before DST start to the day whose midnight does not exist', () => {
            const minTime = toUnixTime('2024-09-07 00:00:00', timezone);
            const maxTime = toUnixTime('2024-09-07 23:59:59', timezone);

            expect(getShiftedDateRange(minTime, maxTime, 1)).toEqual({
                minTime: toUnixTime('2024-09-08 00:00:00', timezone),
                maxTime: toUnixTime('2024-09-08 23:59:59', timezone)
            });
        });

        it('should shift multiple full days across DST start at midnight', () => {
            const minTime = toUnixTime('2024-09-06 00:00:00', timezone);
            const maxTime = toUnixTime('2024-09-08 23:59:59', timezone);

            expect(getShiftedDateRange(minTime, maxTime, 1)).toEqual({
                minTime: toUnixTime('2024-09-09 00:00:00', timezone),
                maxTime: toUnixTime('2024-09-11 23:59:59', timezone)
            });
            expect(getShiftedDateRange(minTime, maxTime, -1)).toEqual({
                minTime: toUnixTime('2024-09-03 00:00:00', timezone),
                maxTime: toUnixTime('2024-09-05 23:59:59', timezone)
            });
        });

        it('should keep local time for full months across DST start at midnight', () => {
            const minTime = toUnixTime('2024-08-01 00:00:00', timezone);
            const maxTime = toUnixTime('2024-09-30 23:59:59', timezone);

            expect(getShiftedDateRange(minTime, maxTime, 1)).toEqual({
                minTime: toUnixTime('2024-10-01 00:00:00', timezone),
                maxTime: toUnixTime('2024-11-30 23:59:59', timezone)
            });
        });

        it('should keep local time for full months across DST end at midnight', () => {
            const minTime = toUnixTime('2024-03-01 00:00:00', timezone);
            const maxTime = toUnixTime('2024-03-31 23:59:59', timezone);

            expect(getShiftedDateRange(minTime, maxTime, 1)).toEqual({
                minTime: toUnixTime('2024-04-01 00:00:00', timezone),
                maxTime: toUnixTime('2024-04-30 23:59:59', timezone)
            });
            expect(getShiftedDateRange(minTime, maxTime, 2)).toEqual({
                minTime: toUnixTime('2024-05-01 00:00:00', timezone),
                maxTime: toUnixTime('2024-05-31 23:59:59', timezone)
            });
        });

        it('should keep local time for one full calendar year across DST changes', () => {
            const minTime = toUnixTime('2024-01-01 00:00:00', timezone);
            const maxTime = toUnixTime('2024-12-31 23:59:59', timezone);

            expect(getShiftedDateRange(minTime, maxTime, 1)).toEqual({
                minTime: toUnixTime('2025-01-01 00:00:00', timezone),
                maxTime: toUnixTime('2025-12-31 23:59:59', timezone)
            });
        });

        it('should keep local time for one full year which starts and ends in standard time', () => {
            const minTime = toUnixTime('2024-07-01 00:00:00', timezone);
            const maxTime = toUnixTime('2025-06-30 23:59:59', timezone);

            expect(getShiftedDateRange(minTime, maxTime, 1)).toEqual({
                minTime: toUnixTime('2025-07-01 00:00:00', timezone),
                maxTime: toUnixTime('2026-06-30 23:59:59', timezone)
            });
        });

        it('should keep local time for one full month across DST start at midnight', () => {
            const minTime = toUnixTime('2024-08-15 00:00:00', timezone);
            const maxTime = toUnixTime('2024-09-14 23:59:59', timezone);

            expect(getShiftedDateRange(minTime, maxTime, 1)).toEqual({
                minTime: toUnixTime('2024-09-15 00:00:00', timezone),
                maxTime: toUnixTime('2024-10-14 23:59:59', timezone)
            });
        });

        it('should end at the end of a day when shifting a full month forward to a day without midnight', () => {
            const minTime = toUnixTime('2024-08-08 00:00:00', timezone);
            const maxTime = toUnixTime('2024-09-07 23:59:59', timezone);

            expect(getShiftedDateRange(minTime, maxTime, 1)).toEqual({
                minTime: toUnixTime('2024-09-08 00:00:00', timezone),
                maxTime: toUnixTime('2024-10-07 23:59:59', timezone)
            });
        });

        it('should end at the end of a day when shifting a full month backward to a day without midnight', () => {
            const minTime = toUnixTime('2024-10-08 00:00:00', timezone);
            const maxTime = toUnixTime('2024-11-07 23:59:59', timezone);

            expect(getShiftedDateRange(minTime, maxTime, -1)).toEqual({
                minTime: toUnixTime('2024-09-08 00:00:00', timezone),
                maxTime: toUnixTime('2024-10-07 23:59:59', timezone)
            });
        });

        it('should end at the end of a day when shifting a full year forward to a day without midnight', () => {
            const minTime = toUnixTime('2023-09-08 00:00:00', timezone);
            const maxTime = toUnixTime('2024-09-07 23:59:59', timezone);

            expect(getShiftedDateRange(minTime, maxTime, 1)).toEqual({
                minTime: toUnixTime('2024-09-08 00:00:00', timezone),
                maxTime: toUnixTime('2025-09-07 23:59:59', timezone)
            });
        });

        it('should end at the end of a day when shifting a full year backward to a day without midnight', () => {
            const minTime = toUnixTime('2025-09-08 00:00:00', timezone);
            const maxTime = toUnixTime('2026-09-07 23:59:59', timezone);

            expect(getShiftedDateRange(minTime, maxTime, -1)).toEqual({
                minTime: toUnixTime('2024-09-08 00:00:00', timezone),
                maxTime: toUnixTime('2025-09-07 23:59:59', timezone)
            });
        });

        it('should shift multiple full days across DST end at midnight by local days', () => {
            const minTime = toUnixTime('2024-04-04 00:00:00', timezone);
            const maxTime = toUnixTime('2024-04-07 00:00:00', timezone) - 1;

            expect(getShiftedDateRange(minTime, maxTime, 1)).toEqual({
                minTime: toUnixTime('2024-04-07 00:00:00', timezone),
                maxTime: toUnixTime('2024-04-10 00:00:00', timezone) - 1
            });
            expect(getShiftedDateRange(minTime, maxTime, -1)).toEqual({
                minTime: toUnixTime('2024-04-01 00:00:00', timezone),
                maxTime: toUnixTime('2024-04-04 00:00:00', timezone) - 1
            });
        });

        it('should shift the 25-hour day of DST end (midnight is repeated) to the next local day', () => {
            const minTime = toUnixTime('2024-04-06 00:00:00', timezone);
            const maxTime = toUnixTime('2024-04-07 00:00:00', timezone) - 1;

            expect(maxTime - minTime + 1).toBe(25 * 3600);
            expect(getShiftedDateRange(minTime, maxTime, 1)).toEqual({
                minTime: toUnixTime('2024-04-07 00:00:00', timezone),
                maxTime: toUnixTime('2024-04-08 00:00:00', timezone) - 1
            });
            expect(getShiftedDateRange(minTime, maxTime, -1)).toEqual({
                minTime: toUnixTime('2024-04-05 00:00:00', timezone),
                maxTime: toUnixTime('2024-04-06 00:00:00', timezone) - 1
            });
        });

        it('should shift by exact seconds for arbitrary range across DST start at midnight', () => {
            const minTime = toUnixTime('2024-09-07 23:30:00', timezone);
            const maxTime = toUnixTime('2024-09-08 01:29:59', timezone);

            expect(maxTime - minTime + 1).toBe(3600);
            expect(getShiftedDateRange(minTime, maxTime, 1)).toEqual({
                minTime: minTime + 3600,
                maxTime: maxTime + 3600
            });
        });

        it('should keep local time for one full year which starts at the day without midnight', () => {
            const minTime = toUnixTime('2024-09-08 00:00:00', timezone);
            const maxTime = toUnixTime('2025-09-07 23:59:59', timezone);

            expect(getShiftedDateRange(minTime, maxTime, 1)).toEqual({
                minTime: toUnixTime('2025-09-08 00:00:00', timezone),
                maxTime: toUnixTime('2026-09-07 23:59:59', timezone)
            });
            expect(getShiftedDateRange(minTime, maxTime, -1)).toEqual({
                minTime: toUnixTime('2023-09-08 00:00:00', timezone),
                maxTime: toUnixTime('2024-09-07 23:59:59', timezone)
            });
        });

        it('should keep local time for one full month which starts at the day without midnight', () => {
            const minTime = toUnixTime('2024-09-08 00:00:00', timezone);
            const maxTime = toUnixTime('2024-10-07 23:59:59', timezone);

            expect(getShiftedDateRange(minTime, maxTime, 1)).toEqual({
                minTime: toUnixTime('2024-10-08 00:00:00', timezone),
                maxTime: toUnixTime('2024-11-07 23:59:59', timezone)
            });
            expect(getShiftedDateRange(minTime, maxTime, -1)).toEqual({
                minTime: toUnixTime('2024-08-08 00:00:00', timezone),
                maxTime: toUnixTime('2024-09-07 23:59:59', timezone)
            });
        });

        it('should shift by exact seconds for arbitrary range across DST end at midnight', () => {
            const minTime = toUnixTime('2024-04-06 22:30:00', timezone);
            const maxTime = toUnixTime('2024-04-07 02:29:59', timezone);
            const range = maxTime - minTime + 1;

            expect(range).toBe(5 * 3600);
            expect(getShiftedDateRange(minTime, maxTime, 1)).toEqual({
                minTime: minTime + range,
                maxTime: maxTime + range
            });
            expect(getShiftedDateRange(minTime, maxTime, -1)).toEqual({
                minTime: minTime - range,
                maxTime: maxTime - range
            });
        });
    });

    describe('in timezone whose DST starts at midnight on the first day of a month (America/Asuncion)', () => {
        const timezone = 'America/Asuncion';

        beforeEach(() => {
            moment.tz.setDefault(timezone);
        });

        it('should shift the full month whose first day has no midnight to the next month', () => {
            const minTime = toUnixTime('2023-10-01 00:00:00', timezone);
            const maxTime = toUnixTime('2023-10-31 23:59:59', timezone);

            expect(getShiftedDateRange(minTime, maxTime, 1)).toEqual({
                minTime: toUnixTime('2023-11-01 00:00:00', timezone),
                maxTime: toUnixTime('2023-11-30 23:59:59', timezone)
            });
        });

        it('should shift the full month whose first day has no midnight to the previous month', () => {
            const minTime = toUnixTime('2023-10-01 00:00:00', timezone);
            const maxTime = toUnixTime('2023-10-31 23:59:59', timezone);

            expect(getShiftedDateRange(minTime, maxTime, -1)).toEqual({
                minTime: toUnixTime('2023-09-01 00:00:00', timezone),
                maxTime: toUnixTime('2023-09-30 23:59:59', timezone)
            });
        });

        it('should shift the previous full month to the month whose first day has no midnight', () => {
            const minTime = toUnixTime('2023-09-01 00:00:00', timezone);
            const maxTime = toUnixTime('2023-09-30 23:59:59', timezone);

            expect(getShiftedDateRange(minTime, maxTime, 1)).toEqual({
                minTime: toUnixTime('2023-10-01 00:00:00', timezone),
                maxTime: toUnixTime('2023-10-31 23:59:59', timezone)
            });
        });

        it('should shift multiple full months starting from the month whose first day has no midnight', () => {
            const minTime = toUnixTime('2023-10-01 00:00:00', timezone);
            const maxTime = toUnixTime('2023-12-31 23:59:59', timezone);

            expect(getShiftedDateRange(minTime, maxTime, 1)).toEqual({
                minTime: toUnixTime('2024-01-01 00:00:00', timezone),
                maxTime: toUnixTime('2024-03-31 23:59:59', timezone)
            });
        });
    });

    describe('in timezone with half-hour DST changes (Australia/Lord_Howe)', () => {
        const timezone = 'Australia/Lord_Howe';

        beforeEach(() => {
            moment.tz.setDefault(timezone);
        });

        it('should shift the 23.5-hour day of DST start to adjacent local days', () => {
            const minTime = toUnixTime('2024-10-06 00:00:00', timezone);
            const maxTime = toUnixTime('2024-10-06 23:59:59', timezone);

            expect(maxTime - minTime + 1).toBe(23.5 * 3600);

            expect(getShiftedDateRange(minTime, maxTime, 1)).toEqual({
                minTime: toUnixTime('2024-10-07 00:00:00', timezone),
                maxTime: toUnixTime('2024-10-07 23:59:59', timezone)
            });

            expect(getShiftedDateRange(minTime, maxTime, -1)).toEqual({
                minTime: toUnixTime('2024-10-05 00:00:00', timezone),
                maxTime: toUnixTime('2024-10-05 23:59:59', timezone)
            });
        });

        it('should shift the 24.5-hour day of DST end to adjacent local days', () => {
            const minTime = toUnixTime('2024-04-07 00:00:00', timezone);
            const maxTime = toUnixTime('2024-04-07 23:59:59', timezone);

            expect(maxTime - minTime + 1).toBe(24.5 * 3600);

            expect(getShiftedDateRange(minTime, maxTime, 1)).toEqual({
                minTime: toUnixTime('2024-04-08 00:00:00', timezone),
                maxTime: toUnixTime('2024-04-08 23:59:59', timezone)
            });

            expect(getShiftedDateRange(minTime, maxTime, -1)).toEqual({
                minTime: toUnixTime('2024-04-06 00:00:00', timezone),
                maxTime: toUnixTime('2024-04-06 23:59:59', timezone)
            });
        });

        it('should shift multiple full days forward by two ranges across half-hour DST start', () => {
            const minTime = toUnixTime('2024-10-05 00:00:00', timezone);
            const maxTime = toUnixTime('2024-10-07 23:59:59', timezone);

            expect(getShiftedDateRange(minTime, maxTime, 2)).toEqual({
                minTime: toUnixTime('2024-10-11 00:00:00', timezone),
                maxTime: toUnixTime('2024-10-13 23:59:59', timezone)
            });
        });

        it('should shift multiple full days backward by two ranges across half-hour DST end', () => {
            const minTime = toUnixTime('2024-04-06 00:00:00', timezone);
            const maxTime = toUnixTime('2024-04-08 23:59:59', timezone);

            expect(getShiftedDateRange(minTime, maxTime, -2)).toEqual({
                minTime: toUnixTime('2024-03-31 00:00:00', timezone),
                maxTime: toUnixTime('2024-04-02 23:59:59', timezone)
            });
        });

        it('should preserve full days when shifting a full month across half-hour DST start', () => {
            const minTime = toUnixTime('2024-09-15 00:00:00', timezone);
            const maxTime = toUnixTime('2024-10-14 23:59:59', timezone);

            expect(getShiftedDateRange(minTime, maxTime, 1)).toEqual({
                minTime: toUnixTime('2024-10-15 00:00:00', timezone),
                maxTime: toUnixTime('2024-11-14 23:59:59', timezone)
            });
        });
    });

    describe('in timezone with DST in the southern hemisphere (Australia/Sydney)', () => {
        const timezone = 'Australia/Sydney';

        beforeEach(() => {
            moment.tz.setDefault(timezone);
        });

        it('should keep local time for full months across DST end', () => {
            const minTime = toUnixTime('2024-03-01 00:00:00', timezone);
            const maxTime = toUnixTime('2024-03-31 23:59:59', timezone);

            expect(getShiftedDateRange(minTime, maxTime, 1)).toEqual({
                minTime: toUnixTime('2024-04-01 00:00:00', timezone),
                maxTime: toUnixTime('2024-04-30 23:59:59', timezone)
            });
        });

        it('should shift the 25-hour day of DST end to the next local day', () => {
            const minTime = toUnixTime('2024-04-07 00:00:00', timezone);
            const maxTime = toUnixTime('2024-04-07 23:59:59', timezone);

            expect(maxTime - minTime + 1).toBe(25 * 3600);
            expect(getShiftedDateRange(minTime, maxTime, 1)).toEqual({
                minTime: toUnixTime('2024-04-08 00:00:00', timezone),
                maxTime: toUnixTime('2024-04-08 23:59:59', timezone)
            });
        });

        it('should shift the 23-hour day of DST start to the next local day', () => {
            const minTime = toUnixTime('2024-10-06 00:00:00', timezone);
            const maxTime = toUnixTime('2024-10-06 23:59:59', timezone);

            expect(maxTime - minTime + 1).toBe(23 * 3600);
            expect(getShiftedDateRange(minTime, maxTime, 1)).toEqual({
                minTime: toUnixTime('2024-10-07 00:00:00', timezone),
                maxTime: toUnixTime('2024-10-07 23:59:59', timezone)
            });
        });
    });
});

describe('getAllBillingCyclesStartAndEndUnixTimes', () => {
    const timezone = 'Europe/Berlin';
    const options: DateTimeFormatOptions = {
        numeralSystem: NumeralSystem.WesternArabicNumerals,
        calendarType: CalendarType.Gregorian,
        localeData: moment.localeData('en'),
        chineseCalendarLocaleData: chineseCalendarLocaleData,
        persianCalendarLocaleData: persianCalendarLocaleData
    };

    function getCycles(startTime: string, endTime: string, statementDate: number): string[][] {
        return getAllBillingCyclesStartAndEndUnixTimes(toUnixTime(startTime, timezone), toUnixTime(endTime, timezone), statementDate)
            .map(cycle => [
                `${cycle.year}-${cycle.month0base + 1}`,
                parseDateTimeFromUnixTime(cycle.minUnixTime).setTimezoneByIANATimeZoneName(timezone).format('YYYY-MM-DD HH:mm:ss', options),
                parseDateTimeFromUnixTime(cycle.maxUnixTime).setTimezoneByIANATimeZoneName(timezone).format('YYYY-MM-DD HH:mm:ss', options)
            ]);
    }

    beforeEach(() => {
        moment.tz.setDefault(timezone);
    });

    afterEach(() => {
        moment.tz.setDefault();
    });

    it('should end the February cycle on the statement date 28 in a non-leap year', () => {
        expect(getCycles('2025-01-10 00:00:00', '2025-02-27 23:59:59', 28)).toEqual([
            ['2025-1', '2024-12-29 00:00:00', '2025-01-28 23:59:59'],
            ['2025-2', '2025-01-29 00:00:00', '2025-02-28 23:59:59']
        ]);
    });

    it('should end the February cycle on the statement date 28 in a leap year', () => {
        expect(getCycles('2024-01-10 00:00:00', '2024-03-10 23:59:59', 28)).toEqual([
            ['2024-1', '2023-12-29 00:00:00', '2024-01-28 23:59:59'],
            ['2024-2', '2024-01-29 00:00:00', '2024-02-28 23:59:59'],
            ['2024-3', '2024-02-29 00:00:00', '2024-03-28 23:59:59']
        ]);
    });

    it('should return contiguous cycles across February 28 of a non-leap year', () => {
        const cycles = getAllBillingCyclesStartAndEndUnixTimes(toUnixTime('2026-01-01 00:00:00', timezone), toUnixTime('2026-12-31 23:59:59', timezone), 28);

        expect(cycles.length).toBe(13);

        for (let i = 0; i < cycles.length; i++) {
            const date = parseDateTimeFromUnixTime(cycles[i]!.maxUnixTime).setTimezoneByIANATimeZoneName(timezone);

            expect(date.getGregorianCalendarDay()).toBe(28);
            expect(date.getHour()).toBe(23);
            expect(date.getMinute()).toBe(59);
            expect(date.getSecond()).toBe(59);

            if (i > 0) {
                expect(cycles[i]!.minUnixTime).toBe(cycles[i - 1]!.maxUnixTime + 1);
            }
        }
    });
});

describe('getCombinedDateTimeWithYear', () => {

    it('should preserve the month day and time when changing a Gregorian year', () => {
        const date = new Date(2024, 6, 15, 14, 30, 5, 123);
        const result = getCombinedDateTimeWithYear(date, NumeralSystem.WesternArabicNumerals, CalendarType.Gregorian, 2025);

        expect(result).toEqual(new Date(2025, 6, 15, 14, 30, 5, 123));
        expect(date).toEqual(new Date(2024, 6, 15, 14, 30, 5, 123));
    });

    it('should convert a Buddhist year into a Gregorian year', () => {
        const date = new Date(2024, 6, 15, 14, 30, 5, 123);
        const result = getCombinedDateTimeWithYear(date, NumeralSystem.WesternArabicNumerals, CalendarType.Buddhist, 2568);

        expect(result).toEqual(new Date(2025, 6, 15, 14, 30, 5, 123));
        expect(date).toEqual(new Date(2024, 6, 15, 14, 30, 5, 123));
    });

    it('should change the Persian year while retaining its month and day', () => {
        const date = new Date(2024, 2, 20, 14, 30, 5, 123);
        const result = getCombinedDateTimeWithYear(date, NumeralSystem.WesternArabicNumerals, CalendarType.Persian, 1404);

        expect(result).toEqual(new Date(2025, 2, 21, 14, 30, 5, 123));
        expect(date).toEqual(new Date(2024, 2, 20, 14, 30, 5, 123));
    });

    it('should retain the date for the unsupported Chinese calendar', () => {
        const date = new Date(2024, 6, 15, 14, 30, 5, 123);
        const result = getCombinedDateTimeWithYear(date, NumeralSystem.WesternArabicNumerals, CalendarType.Chinese, 2025);

        expect(result).toEqual(new Date(2024, 6, 15, 14, 30, 5, 123));
        expect(date).toEqual(new Date(2024, 6, 15, 14, 30, 5, 123));
    });

    it('should clamp leap day while retaining the month and time', () => {
        const date = new Date(2024, 1, 29, 14, 30, 5);
        const result = getCombinedDateTimeWithYear(date, NumeralSystem.WesternArabicNumerals, CalendarType.Gregorian, 2025);

        expect(result).toEqual(new Date(2025, 1, 28, 14, 30, 5));
        expect(date).toEqual(new Date(2024, 1, 29, 14, 30, 5));
    });

    it('should clamp leap day for a Buddhist year', () => {
        const result = getCombinedDateTimeWithYear(new Date(2024, 1, 29, 14, 30, 5), NumeralSystem.WesternArabicNumerals, CalendarType.Buddhist, 2568);

        expect(result).toEqual(new Date(2025, 1, 28, 14, 30, 5));
    });
});

describe('getCombinedDateTimeWithMonth', () => {

    it('should preserve a day that exists in the target month', () => {
        const date = new Date(2024, 0, 15, 14, 30, 5, 123);
        const result = getCombinedDateTimeWithMonth(date, NumeralSystem.WesternArabicNumerals, CalendarType.Gregorian, 12);

        expect(result).toEqual(new Date(2024, 11, 15, 14, 30, 5, 123));
        expect(date).toEqual(new Date(2024, 0, 15, 14, 30, 5, 123));
    });

    it('should change the Persian month while retaining its year and day', () => {
        const date = new Date(2024, 2, 20, 14, 30, 5, 123);
        const result = getCombinedDateTimeWithMonth(date, NumeralSystem.WesternArabicNumerals, CalendarType.Persian, 2);

        expect(result).toEqual(new Date(2024, 3, 20, 14, 30, 5, 123));
        expect(date).toEqual(new Date(2024, 2, 20, 14, 30, 5, 123));
    });

    it('should retain the date for the unsupported Chinese calendar', () => {
        const date = new Date(2024, 0, 15, 14, 30, 5, 123);
        const result = getCombinedDateTimeWithMonth(date, NumeralSystem.WesternArabicNumerals, CalendarType.Chinese, 2);

        expect(result).toEqual(new Date(2024, 0, 15, 14, 30, 5, 123));
        expect(date).toEqual(new Date(2024, 0, 15, 14, 30, 5, 123));
    });

    it('should clamp the day to the last day of February', () => {
        const date = new Date(2026, 0, 31, 14, 30, 5);
        const result = getCombinedDateTimeWithMonth(date, NumeralSystem.WesternArabicNumerals, CalendarType.Gregorian, 2);

        expect(result).toEqual(new Date(2026, 1, 28, 14, 30, 5));
        expect(date).toEqual(new Date(2026, 0, 31, 14, 30, 5));
    });

    it('should retain leap day when changing the month in a leap year', () => {
        const result = getCombinedDateTimeWithMonth(new Date(2024, 0, 31, 14, 30, 5), NumeralSystem.WesternArabicNumerals, CalendarType.Gregorian, 2);

        expect(result).toEqual(new Date(2024, 1, 29, 14, 30, 5));
    });

    it('should clamp the day for the Buddhist calendar', () => {
        const result = getCombinedDateTimeWithMonth(new Date(2026, 2, 31, 14, 30, 5), NumeralSystem.WesternArabicNumerals, CalendarType.Buddhist, 4);

        expect(result).toEqual(new Date(2026, 3, 30, 14, 30, 5));
    });
});

describe('getCombinedDateTimeWithDay', () => {
    it('should change the Gregorian day without changing the date source or time', () => {
        const date = new Date(2024, 1, 15, 14, 30, 5, 123);
        const result = getCombinedDateTimeWithDay(date, NumeralSystem.WesternArabicNumerals, CalendarType.Gregorian, 29);

        expect(result).toEqual(new Date(2024, 1, 29, 14, 30, 5, 123));
        expect(date).toEqual(new Date(2024, 1, 15, 14, 30, 5, 123));
    });

    it('should change the Buddhist day', () => {
        const date = new Date(2024, 1, 15, 14, 30, 5, 123);
        const result = getCombinedDateTimeWithDay(date, NumeralSystem.WesternArabicNumerals, CalendarType.Buddhist, 1);

        expect(result).toEqual(new Date(2024, 1, 1, 14, 30, 5, 123));
        expect(date).toEqual(new Date(2024, 1, 15, 14, 30, 5, 123));
    });

    it('should change the Persian day while retaining its year and month', () => {
        const date = new Date(2024, 2, 20, 14, 30, 5, 123);
        const result = getCombinedDateTimeWithDay(date, NumeralSystem.WesternArabicNumerals, CalendarType.Persian, 2);

        expect(result).toEqual(new Date(2024, 2, 21, 14, 30, 5, 123));
        expect(date).toEqual(new Date(2024, 2, 20, 14, 30, 5, 123));
    });

    it('should retain the date for the unsupported Chinese calendar', () => {
        const date = new Date(2024, 1, 15, 14, 30, 5, 123);
        const result = getCombinedDateTimeWithDay(date, NumeralSystem.WesternArabicNumerals, CalendarType.Chinese, 1);

        expect(result).toEqual(new Date(2024, 1, 15, 14, 30, 5, 123));
        expect(date).toEqual(new Date(2024, 1, 15, 14, 30, 5, 123));
    });
});

describe('getCombinedDateWithTimeValues', () => {
    it('should use 24 hour time and preserve the source date', () => {
        const date = new Date(2024, 1, 29, 14, 30, 5, 123);
        const result = getCombinedDateWithTimeValues(date, NumeralSystem.WesternArabicNumerals, '23', '59', '58', 'PM', true);

        expect(result).toEqual(new Date(2024, 1, 29, 23, 59, 58, 123));
        expect(date).toEqual(new Date(2024, 1, 29, 14, 30, 5, 123));
    });

    it('should handle midnight in 24 hour time', () => {
        const date = new Date(2024, 1, 29, 14, 30, 5, 123);
        const result = getCombinedDateWithTimeValues(date, NumeralSystem.WesternArabicNumerals, '00', '00', '00', 'PM', true);

        expect(result).toEqual(new Date(2024, 1, 29, 0, 0, 0, 123));
        expect(date).toEqual(new Date(2024, 1, 29, 14, 30, 5, 123));
    });

    it('should convert twelve AM to midnight', () => {
        const date = new Date(2024, 1, 29, 14, 30, 5, 123);
        const result = getCombinedDateWithTimeValues(date, NumeralSystem.WesternArabicNumerals, '12', '00', '00', 'AM', false);

        expect(result).toEqual(new Date(2024, 1, 29, 0, 0, 0, 123));
        expect(date).toEqual(new Date(2024, 1, 29, 14, 30, 5, 123));
    });

    it('should convert twelve PM to noon', () => {
        const date = new Date(2024, 1, 29, 14, 30, 5, 123);
        const result = getCombinedDateWithTimeValues(date, NumeralSystem.WesternArabicNumerals, '12', '00', '00', 'PM', false);

        expect(result).toEqual(new Date(2024, 1, 29, 12, 0, 0, 123));
        expect(date).toEqual(new Date(2024, 1, 29, 14, 30, 5, 123));
    });

    it('should retain an AM hour', () => {
        const date = new Date(2024, 1, 29, 14, 30, 5, 123);
        const result = getCombinedDateWithTimeValues(date, NumeralSystem.WesternArabicNumerals, '9', '01', '02', 'AM', false);

        expect(result).toEqual(new Date(2024, 1, 29, 9, 1, 2, 123));
        expect(date).toEqual(new Date(2024, 1, 29, 14, 30, 5, 123));
    });

    it('should convert a PM hour', () => {
        const date = new Date(2024, 1, 29, 14, 30, 5, 123);
        const result = getCombinedDateWithTimeValues(date, NumeralSystem.WesternArabicNumerals, '9', '01', '02', 'PM', false);

        expect(result).toEqual(new Date(2024, 1, 29, 21, 1, 2, 123));
        expect(date).toEqual(new Date(2024, 1, 29, 14, 30, 5, 123));
    });

    it('should parse Persian digits', () => {
        const date = new Date(2024, 1, 29, 14, 30, 5, 123);
        const result = getCombinedDateWithTimeValues(date, NumeralSystem.PersianDigits, '۲۳', '۵۹', '۵۸', 'PM', true);

        expect(result).toEqual(new Date(2024, 1, 29, 23, 59, 58, 123));
        expect(date).toEqual(new Date(2024, 1, 29, 14, 30, 5, 123));
    });

    it('should parse Eastern Arabic digits', () => {
        const date = new Date(2024, 1, 29, 14, 30, 5, 123);
        const result = getCombinedDateWithTimeValues(date, NumeralSystem.EasternArabicNumerals, '١٢', '٣٠', '٠٥', 'PM', false);

        expect(result).toEqual(new Date(2024, 1, 29, 12, 30, 5, 123));
        expect(date).toEqual(new Date(2024, 1, 29, 14, 30, 5, 123));
    });

});

describe('generateCalendarGridData', () => {
    const timezone = 'Asia/Shanghai';

    beforeEach(() => {
        moment.tz.setDefault(timezone);
    });

    afterEach(() => {
        moment.tz.setDefault();
    });

    it('should include a single date when the range starts and ends during that day', () => {
        const startTime = toUnixTime('2024-01-03 12:00:00', timezone);
        const endTime = toUnixTime('2024-01-03 18:00:00', timezone);

        expect(generateCalendarGridData(startTime, endTime, WeekDay.Monday.type)).toEqual({
            weeks: [0],
            datePositions: {
                '2024-01-03': [0, 2]
            },
            data: [[0, 2, 0]]
        });
    });

    it('should keep a complete week in one column when Monday is the first day', () => {
        const startTime = toUnixTime('2024-01-01 00:00:00', timezone);
        const endTime = toUnixTime('2024-01-07 23:59:59', timezone);

        expect(generateCalendarGridData(startTime, endTime, WeekDay.Monday.type)).toEqual({
            weeks: [0],
            datePositions: {
                '2024-01-01': [0, 0],
                '2024-01-02': [0, 1],
                '2024-01-03': [0, 2],
                '2024-01-04': [0, 3],
                '2024-01-05': [0, 4],
                '2024-01-06': [0, 5],
                '2024-01-07': [0, 6]
            },
            data: [[0, 0, 0], [0, 1, 0], [0, 2, 0], [0, 3, 0], [0, 4, 0], [0, 5, 0], [0, 6, 0]]
        });
    });

    it('should start a new column on Sunday when Sunday is the first day', () => {
        const startTime = toUnixTime('2024-01-06 00:00:00', timezone);
        const endTime = toUnixTime('2024-01-08 23:59:59', timezone);

        expect(generateCalendarGridData(startTime, endTime, WeekDay.Sunday.type)).toEqual({
            weeks: [0, 1],
            datePositions: {
                '2024-01-06': [0, 6],
                '2024-01-07': [1, 0],
                '2024-01-08': [1, 1]
            },
            data: [[0, 6, 0], [1, 0, 0], [1, 1, 0]]
        });
    });

    it('should start a new column on Saturday when Saturday is the first day', () => {
        const startTime = toUnixTime('2024-01-05 00:00:00', timezone);
        const endTime = toUnixTime('2024-01-07 23:59:59', timezone);

        expect(generateCalendarGridData(startTime, endTime, WeekDay.Saturday.type)).toEqual({
            weeks: [0, 1],
            datePositions: {
                '2024-01-05': [0, 6],
                '2024-01-06': [1, 0],
                '2024-01-07': [1, 1]
            },
            data: [[0, 6, 0], [1, 0, 0], [1, 1, 0]]
        });
    });

    it('should keep partial weeks across a year boundary without adding dates outside the range', () => {
        const startTime = toUnixTime('2023-12-30 00:00:00', timezone);
        const endTime = toUnixTime('2024-01-02 23:59:59', timezone);

        expect(generateCalendarGridData(startTime, endTime, WeekDay.Monday.type)).toEqual({
            weeks: [0, 1],
            datePositions: {
                '2023-12-30': [0, 5],
                '2023-12-31': [0, 6],
                '2024-01-01': [1, 0],
                '2024-01-02': [1, 1]
            },
            data: [[0, 5, 0], [0, 6, 0], [1, 0, 0], [1, 1, 0]]
        });
    });

    it('should include February 29 in a leap year', () => {
        const startTime = toUnixTime('2024-02-28 00:00:00', timezone);
        const endTime = toUnixTime('2024-03-01 23:59:59', timezone);

        expect(generateCalendarGridData(startTime, endTime, WeekDay.Monday.type)).toEqual({
            weeks: [0],
            datePositions: {
                '2024-02-28': [0, 2],
                '2024-02-29': [0, 3],
                '2024-03-01': [0, 4]
            },
            data: [[0, 2, 0], [0, 3, 0], [0, 4, 0]]
        });
    });

    it('should move directly from February 28 to March 1 in a non-leap year', () => {
        const startTime = toUnixTime('2023-02-28 00:00:00', timezone);
        const endTime = toUnixTime('2023-03-01 23:59:59', timezone);

        expect(generateCalendarGridData(startTime, endTime, WeekDay.Monday.type)).toEqual({
            weeks: [0],
            datePositions: {
                '2023-02-28': [0, 1],
                '2023-03-01': [0, 2]
            },
            data: [[0, 1, 0], [0, 2, 0]]
        });
    });

    it('should preserve consecutive dates when daylight saving time starts', () => {
        moment.tz.setDefault('America/New_York');
        const startTime = toUnixTime('2024-03-09 00:00:00', 'America/New_York');
        const endTime = toUnixTime('2024-03-11 23:59:59', 'America/New_York');

        expect(generateCalendarGridData(startTime, endTime, WeekDay.Monday.type)).toEqual({
            weeks: [0, 1],
            datePositions: {
                '2024-03-09': [0, 5],
                '2024-03-10': [0, 6],
                '2024-03-11': [1, 0]
            },
            data: [[0, 5, 0], [0, 6, 0], [1, 0, 0]]
        });
    });

    it('should preserve consecutive dates when daylight saving time ends', () => {
        moment.tz.setDefault('America/New_York');
        const startTime = toUnixTime('2024-11-02 00:00:00', 'America/New_York');
        const endTime = toUnixTime('2024-11-04 23:59:59', 'America/New_York');

        expect(generateCalendarGridData(startTime, endTime, WeekDay.Monday.type)).toEqual({
            weeks: [0, 1],
            datePositions: {
                '2024-11-02': [0, 5],
                '2024-11-03': [0, 6],
                '2024-11-04': [1, 0]
            },
            data: [[0, 5, 0], [0, 6, 0], [1, 0, 0]]
        });
    });
});
