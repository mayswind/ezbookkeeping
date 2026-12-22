import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { DEFAULT_CONTENT as chineseCalendarLocaleData } from '@/locales/calendar/chinese/index.ts';
import { DEFAULT_CONTENT as persianCalendarLocaleData } from '@/locales/calendar/persian/index.ts';

import { NumeralSystem } from '@/core/numeral.ts';
import { type DateTimeFormatOptions, type DateTimeLocaleData, WeekDay, KnownDateTimeFormat } from '@/core/datetime.ts';
import { FiscalYearStart } from '@/core/fiscalyear.ts';
import { CalendarType } from '@/core/calendar.ts';

import {
    setDefaultTimezone,
    getAllowedGregorianYearRange,
    getCurrentDateTime,
    isAllowedYear,
    isAllowedMonth1Base,
    isAllowedDayOfMonth,
    getYear0BasedMonthObjectFromUnixTime,
    isUnixTimeYearMonthDayEquals,
    isUnixTimeYearMonthDayHourEquals,
    getUtcOffsetByUtcOffsetMinutes,
    getUtcOffsetMinutesByUtcOffset,
    getTimezoneOffsetMinutes,
    getSameDateTimeWithCurrentTimezone,
    getSameDateTimeWithBrowserTimezone,
    getSameDateTimeWithTimezoneOffset,
    getYearMonthDayDateTime,
    parseDateTimeFromUnixTime,
    parseDateTimeFromKnownDateTimeFormat,
    parseDateTimeFromString,
    formatDateTimeToParts,
    formatGregorianCalendarYearDashMonthDashDay,
    formatGregorianCalendarMonthDashDay,
    getGregorianCalendarYearMonthDays,
    getUnixTimeBeforeUnixTime,
    getUnixTimeAfterUnixTime,
    getDayDifference,
    isDateRangeMatchFullYears,
    isDateRangeMatchFullMonths,
    getTodayFirstUnixTime,
    getTodayLastUnixTime,
    getThisWeekFirstUnixTime,
    getThisWeekLastUnixTime,
    getThisMonthFirstUnixTime,
    getThisMonthLastUnixTime,
    getThisMonthSpecifiedDayFirstUnixTime,
    getThisMonthSpecifiedDayLastUnixTime,
    getThisYearFirstUnixTime,
    getThisYearLastUnixTime,
    getYearFirstDateTimeBySpecifiedDateTime,
    getYearLastDateTimeBySpecifiedUnixTime,
    getQuarterFirstTimeTimeBySpecifiedUnixTime,
    getQuarterLastTimeTimeBySpecifiedUnixTime,
    getMonthFirstDateTimeBySpecifiedUnixTime,
    getMonthLastDateTimeBySpecifiedUnixTime,
    getDayFirstDateTimeBySpecifiedUnixTime,
    getDayLastDateTimeBySpecifiedUnixTime,
    getBillingCycleFirstUnixTimeBySpecifiedUnixTime,
    getBillingCycleLastUnixTimeBySpecifiedUnixTime,
    getYearFirstUnixTime,
    getYearLastUnixTime,
    getQuarterFirstUnixTime,
    getQuarterLastUnixTime,
    getYearMonthFirstUnixTime,
    getYearMonthLastUnixTime,
    getAllBillingCyclesStartAndEndUnixTimes,
    getShiftedDateRange,
    getCombinedDateTimeWithYear,
    getCombinedDateTimeWithMonth,
    getCombinedDateTimeWithDay,
    getCombinedDateWithTimeValues,
    getFiscalYearFromUnixTime,
    getFiscalYearStartDateTime,
    getFiscalYearEndDateTime,
    getFiscalYearStartUnixTime,
    getFiscalYearEndUnixTime,
    getCurrentFiscalYear,
    getFiscalYearTimeRangeFromUnixTime,
    getFiscalYearTimeRangeFromYear,
    generateCalendarGridData
} from '@/lib/datetime.ts';

const englishLocaleData: DateTimeLocaleData = {
    months: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
    monthsShort: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
    weekdays: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
    weekdaysShort: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    weekdaysMin: ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'],
    meridiem: ['AM', 'PM']
};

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

describe('NativeDateTime', () => {
    const options: DateTimeFormatOptions = {
        numeralSystem: NumeralSystem.WesternArabicNumerals,
        calendarType: CalendarType.Gregorian,
        localeData: englishLocaleData,
        chineseCalendarLocaleData: chineseCalendarLocaleData,
        persianCalendarLocaleData: persianCalendarLocaleData
    };

    afterEach(() => {
        setDefaultTimezone();
    });

    describe('historical timezone offsets', () => {
        it('should retain a named timezone offset containing seconds', () => {
            const date = parseDateTimeFromUnixTime(Date.parse('1900-01-01T00:00:00Z') / 1000).setTimezoneByIANATimeZoneName('Europe/Paris');

            expect(date.getTimezoneUtcOffsetMinutes()).toBe(9.35);
            expect(date.format('YYYY-MM-DD HH:mm:ssZ', options)).toBe('1900-01-01 00:09:21+00:09');
        });

        it('should retain a negative named timezone offset containing seconds', () => {
            const date = parseDateTimeFromUnixTime(Date.parse('1880-01-01T00:00:00Z') / 1000).setTimezoneByIANATimeZoneName('America/New_York');

            expect(date.format('YYYY-MM-DD HH:mm:ssZ', options)).toBe('1879-12-31 19:03:58-04:56');
        });

        it('should preserve historical wall time when adding a calendar day', () => {
            const date = parseDateTimeFromUnixTime(Date.parse('1900-01-01T00:00:00Z') / 1000).setTimezoneByIANATimeZoneName('Europe/Paris');
            const actual = date.add(1, 'days');

            expect(actual.getUnixTime()).toBe(Date.parse('1900-01-02T00:00:00Z') / 1000);
            expect(actual.format('YYYY-MM-DD HH:mm:ssZ', options)).toBe('1900-01-02 00:09:21+00:09');
        });

        it('should parse wall time with a historical named timezone offset', () => {
            setDefaultTimezone('Europe/Paris');

            const actual = parseDateTimeFromString('1900-01-01 00:09:21', 'YYYY-MM-DD HH:mm:ss', options);

            expect(actual?.getUnixTime()).toBe(Date.parse('1900-01-01T00:00:00Z') / 1000);
            expect(actual?.format('YYYY-MM-DD HH:mm:ssZ', options)).toBe('1900-01-01 00:09:21+00:09');
        });
    });

    describe('system local timezone boundaries', () => {
        it('should retain the local calendar fields and offset after the system timezone changes', () => {
            vi.stubEnv('TZ', 'UTC');
            const original = parseDateTimeFromUnixTime(0);
            vi.stubEnv('TZ', 'Asia/Tokyo');
            const actual = parseDateTimeFromUnixTime(0);

            expect(original.getHour()).toBe(0);
            expect(original.getTimezoneUtcOffsetMinutes()).toBe(0);
            expect(original.format('YYYY-MM-DD HH:mm:ssZ', options)).toBe('1970-01-01 00:00:00+00:00');
            expect(actual.getHour()).toBe(9);
            expect(actual.getTimezoneUtcOffsetMinutes()).toBe(540);
        });

        afterEach(() => {
            vi.unstubAllEnvs();
        });

        it('should preserve seconds in a historical system local timezone offset', () => {
            vi.stubEnv('TZ', 'Europe/Paris');

            const date = parseDateTimeFromUnixTime(Date.parse('1900-01-01T00:00:00Z') / 1000);

            expect(date.getTimezoneUtcOffsetMinutes()).toBe(9.35);
            expect(date.format('YYYY-MM-DD HH:mm:ssZ', options)).toBe('1900-01-01 00:09:21+00:09');
        });

        it('should preserve historical local wall time when adding a day', () => {
            vi.stubEnv('TZ', 'Europe/Paris');

            const date = parseDateTimeFromUnixTime(Date.parse('1900-01-01T00:00:00Z') / 1000);
            const actual = date.add(1, 'days');

            expect(actual.getUnixTime()).toBe(Date.parse('1900-01-02T00:00:00Z') / 1000);
            expect(actual.format('YYYY-MM-DD HH:mm:ssZ', options)).toBe('1900-01-02 00:09:21+00:09');
        });

        it('should preserve the second repeated hour when adding zero days', () => {
            vi.stubEnv('TZ', 'America/New_York');

            const date = parseDateTimeFromUnixTime(Date.parse('2024-11-03T06:30:00Z') / 1000);
            const actual = date.add(0, 'days');

            expect(actual).not.toBe(date);
            expect(actual.getUnixTime()).toBe(date.getUnixTime());
            expect(actual.format('YYYY-MM-DD HH:mm:ssZ', options)).toBe('2024-11-03 01:30:00-05:00');
        });

        it('should preserve the second repeated hour when adding zero months', () => {
            vi.stubEnv('TZ', 'America/New_York');

            const date = parseDateTimeFromUnixTime(Date.parse('2024-11-03T06:30:00Z') / 1000);

            expect(date.add(0, 'months').getUnixTime()).toBe(date.getUnixTime());
        });

        it('should preserve the second repeated hour when adding zero years', () => {
            vi.stubEnv('TZ', 'America/New_York');

            const date = parseDateTimeFromUnixTime(Date.parse('2024-11-03T06:30:00Z') / 1000);

            expect(date.add(0, 'years').getUnixTime()).toBe(date.getUnixTime());
        });

        it('should preserve the second repeated hour with an empty set object', () => {
            vi.stubEnv('TZ', 'America/New_York');

            const date = parseDateTimeFromUnixTime(Date.parse('2024-11-03T06:30:00Z') / 1000);
            const actual = date.set({});

            expect(actual).not.toBe(date);
            expect(actual.getUnixTime()).toBe(date.getUnixTime());
            expect(actual.format('YYYY-MM-DD HH:mm:ssZ', options)).toBe('2024-11-03 01:30:00-05:00');
        });
    });

    describe('invalid timezone cache keys', () => {
        it('should retain the original timezone for a constructor property name', () => {
            const date = parseDateTimeFromUnixTime(0).setTimezoneByUtcOffsetMinutes(480);
            const actual = date.setTimezoneByIANATimeZoneName('constructor');

            expect(actual).not.toBe(date);
            expect(actual.getUnixTime()).toBe(0);
            expect(actual.getTimezoneUtcOffsetMinutes()).toBe(480);
        });

        it('should retain the original timezone for a prototype property name', () => {
            const date = parseDateTimeFromUnixTime(0).setTimezoneByIANATimeZoneName('Asia/Tokyo');
            const actual = date.setTimezoneByIANATimeZoneName('__proto__');

            expect(actual.getUnixTime()).toBe(0);
            expect(actual.getTimezoneUtcOffsetMinutes()).toBe(540);
        });
    });

    describe('constructor', () => {
        it('should preserve milliseconds through timezone changes and calendar arithmetic', () => {
            const original = parseDateTimeFromUnixTime(1709217005.999).setTimezoneByUtcOffsetMinutes(0);
            const actual = original.setTimezoneByIANATimeZoneName('Asia/Tokyo').add(1, 'days');

            expect(actual.getUnixTime()).toBe(1709303405);
            expect(actual.set({ millisecond: 1000 }).getUnixTime()).toBe(1709303406);
            expect(original.set({ millisecond: 1000 }).getUnixTime()).toBe(1709217006);
        });

        it('should retain Date precision when a timestamp contains a fractional millisecond', () => {
            const actual = parseDateTimeFromUnixTime(-0.0005).setTimezoneByUtcOffsetMinutes(0);

            expect(actual.getUnixTime()).toBe(0);
            expect(actual.getGregorianCalendarYear()).toBe(1970);
        });

        it('should give derived objects independent calendar caches', () => {
            const date = parseDateTimeFromUnixTime(1707523200).setTimezoneByUtcOffsetMinutes(0);
            const chineseOptions = { ...options, calendarType: CalendarType.Chinese };

            expect(date.getLocalizedCalendarDay(chineseOptions)).toBe('初一');

            const actual = date.add(1, 'days');

            expect(actual.getLocalizedCalendarDay(chineseOptions)).toBe('初二');
            expect(date.getLocalizedCalendarDay(chineseOptions)).toBe('初一');
        });
    });

    describe('wallDate', () => {
        it('should preserve cached calendar fields when querying the last day of a month', () => {
            const original = parseDateTimeFromUnixTime(1708007405).setTimezoneByUtcOffsetMinutes(0);

            expect(original.getMaxDayOfGregorianCalendarMonth()).toBe(29);
            expect(original.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-02-15');
            expect(original.getHour()).toBe(14);
            expect(original.getUnixTime()).toBe(1708007405);
        });

        it('should keep calendar arithmetic results independent of the cached input date', () => {
            const original = parseDateTimeFromUnixTime(1708007405).setTimezoneByUtcOffsetMinutes(0);
            const nextDay = original.add(1, 'days');
            const nextMonth = original.set({ month: 3 });

            expect(original.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-02-15');
            expect(nextDay.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-02-16');
            expect(nextMonth.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-03-15');
            expect(original.getUnixTime()).toBe(1708007405);
        });

        it('should project an instant across midnight with a fixed offset', () => {
            const date = parseDateTimeFromUnixTime(0).setTimezoneByUtcOffsetMinutes(-1);

            expect(date.toGregorianCalendarYearMonthDay()).toEqual({ year: 1969, month: 12, day: 31 });
            expect(date.getHour()).toBe(23);
            expect(date.getMinute()).toBe(59);
        });
    });

    describe('getMillisecondUnixTimeFromWallDate', () => {
        it('should move a skipped date to the next available local date', () => {
            const date = parseDateTimeFromUnixTime(1325203200).setTimezoneByIANATimeZoneName('Pacific/Apia');
            const actual = date.set({ dayOfMonth: 30, hour: 12 });

            expect(actual.getGregorianCalendarYearDashMonthDashDay()).toBe('2011-12-31');
            expect(actual.getHour()).toBe(12);
        });
    });

    describe('getUnixTime', () => {
        it('should floor fractional seconds before the Unix epoch', () => {
            const date = parseDateTimeFromUnixTime(-0.001);

            expect(date.getUnixTime()).toBe(-1);
            expect(date.set({ millisecond: 1000 }).getUnixTime()).toBe(0);
        });
    });

    describe('getLocalizedCalendarYear', () => {
        it('should read the Gregorian calendar value', () => {
            const date = parseDateTimeFromUnixTime(1709217005).setTimezoneByUtcOffsetMinutes(0);

            expect(date.getLocalizedCalendarYear(options)).toBe('2024');
        });

        it('should convert the Persian new year', () => {
            const date = parseDateTimeFromUnixTime(1710892800).setTimezoneByUtcOffsetMinutes(0);

            expect(date.getLocalizedCalendarYear({ ...options, calendarType: CalendarType.Persian })).toBe('1403');
        });

        it('should convert the Chinese new year', () => {
            const date = parseDateTimeFromUnixTime(1707523200).setTimezoneByUtcOffsetMinutes(0);

            expect(date.getLocalizedCalendarYear({ ...options, calendarType: CalendarType.Chinese })).toBe('二〇二四');
        });

        it('should convert a Buddhist year', () => {
            const date = parseDateTimeFromUnixTime(1709217005).setTimezoneByUtcOffsetMinutes(0);

            expect(date.getLocalizedCalendarYear({ ...options, calendarType: CalendarType.Buddhist })).toBe('2567');
        });
    });

    describe('getGregorianCalendarYear', () => {
        it('should read the value in the instance timezone', () => {
            const date = parseDateTimeFromUnixTime(1709217005).setTimezoneByUtcOffsetMinutes(0);

            expect(date.getGregorianCalendarYear()).toBe(2024);
        });
    });

    describe('getGregorianCalendarQuarter', () => {
        it('should read the value in the instance timezone', () => {
            const date = parseDateTimeFromUnixTime(1709217005).setTimezoneByUtcOffsetMinutes(0);

            expect(date.getGregorianCalendarQuarter()).toBe(1);
        });

        it('should count the last quarter of the year', () => {
            const date = parseDateTimeFromUnixTime(1709217005).setTimezoneByUtcOffsetMinutes(0);

            expect(date.set({ month: 12 }).getGregorianCalendarQuarter()).toBe(4);
        });
    });

    describe('getLocalizedCalendarQuarter', () => {
        it('should use the Gregorian quarter for a localized calendar', () => {
            const date = parseDateTimeFromUnixTime(1709217005).setTimezoneByUtcOffsetMinutes(0);

            expect(date.getLocalizedCalendarQuarter({ ...options, calendarType: CalendarType.Persian })).toBe(1);
        });
    });

    describe('getGregorianCalendarMonth', () => {
        it('should read the value in the instance timezone', () => {
            const date = parseDateTimeFromUnixTime(1709217005).setTimezoneByUtcOffsetMinutes(0);

            expect(date.getGregorianCalendarMonth()).toBe(2);
        });
    });

    describe('getGregorianCalendarMonthDisplayName', () => {
        it('should use the supplied locale array', () => {
            const date = parseDateTimeFromUnixTime(1709217005).setTimezoneByUtcOffsetMinutes(0);

            expect(date.getGregorianCalendarMonthDisplayName(options)).toBe('February');
        });

        it('should return empty text when locale names are missing', () => {
            const date = parseDateTimeFromUnixTime(1709217005).setTimezoneByUtcOffsetMinutes(0);

            expect(date.getGregorianCalendarMonthDisplayName({ ...options, localeData: { ...englishLocaleData, months: [], monthsShort: [], weekdays: [], weekdaysShort: [], weekdaysMin: [] } })).toBe('');
        });
    });

    describe('getGregorianCalendarMonthDisplayShortName', () => {
        it('should use the supplied locale array', () => {
            const date = parseDateTimeFromUnixTime(1709217005).setTimezoneByUtcOffsetMinutes(0);

            expect(date.getGregorianCalendarMonthDisplayShortName(options)).toBe('Feb');
        });

        it('should return empty text when locale names are missing', () => {
            const date = parseDateTimeFromUnixTime(1709217005).setTimezoneByUtcOffsetMinutes(0);

            expect(date.getGregorianCalendarMonthDisplayShortName({ ...options, localeData: { ...englishLocaleData, months: [], monthsShort: [], weekdays: [], weekdaysShort: [], weekdaysMin: [] } })).toBe('');
        });
    });

    describe('getLocalizedCalendarMonth', () => {
        it('should read the Gregorian calendar value', () => {
            const date = parseDateTimeFromUnixTime(1709217005).setTimezoneByUtcOffsetMinutes(0);

            expect(date.getLocalizedCalendarMonth(options)).toBe('2');
        });

        it('should convert the Persian new year', () => {
            const date = parseDateTimeFromUnixTime(1710892800).setTimezoneByUtcOffsetMinutes(0);

            expect(date.getLocalizedCalendarMonth({ ...options, calendarType: CalendarType.Persian })).toBe('1');
        });

        it('should convert the Chinese new year', () => {
            const date = parseDateTimeFromUnixTime(1707523200).setTimezoneByUtcOffsetMinutes(0);

            expect(date.getLocalizedCalendarMonth({ ...options, calendarType: CalendarType.Chinese })).toBe('正月');
        });
    });

    describe('getLocalizedCalendarMonthDisplayName', () => {
        it('should use the supplied locale array', () => {
            const date = parseDateTimeFromUnixTime(1709217005).setTimezoneByUtcOffsetMinutes(0);

            expect(date.getLocalizedCalendarMonthDisplayName(options)).toBe('February');
        });

        it('should return empty text when locale names are missing', () => {
            const date = parseDateTimeFromUnixTime(1709217005).setTimezoneByUtcOffsetMinutes(0);

            expect(date.getLocalizedCalendarMonthDisplayName({ ...options, localeData: { ...englishLocaleData, months: [], monthsShort: [], weekdays: [], weekdaysShort: [], weekdaysMin: [] } })).toBe('');
        });

        it('should use Persian month names', () => {
            const date = parseDateTimeFromUnixTime(1710892800).setTimezoneByUtcOffsetMinutes(0);

            expect(date.getLocalizedCalendarMonthDisplayName({ ...options, calendarType: CalendarType.Persian })).toBe(persianCalendarLocaleData.monthNames[0]);
        });

        it('should use Chinese month names', () => {
            const date = parseDateTimeFromUnixTime(1707523200).setTimezoneByUtcOffsetMinutes(0);

            expect(date.getLocalizedCalendarMonthDisplayName({ ...options, calendarType: CalendarType.Chinese })).toBe('正月');
        });
    });

    describe('getLocalizedCalendarMonthDisplayShortName', () => {
        it('should use the supplied locale array', () => {
            const date = parseDateTimeFromUnixTime(1709217005).setTimezoneByUtcOffsetMinutes(0);

            expect(date.getLocalizedCalendarMonthDisplayShortName(options)).toBe('Feb');
        });

        it('should return empty text when locale names are missing', () => {
            const date = parseDateTimeFromUnixTime(1709217005).setTimezoneByUtcOffsetMinutes(0);

            expect(date.getLocalizedCalendarMonthDisplayShortName({ ...options, localeData: { ...englishLocaleData, months: [], monthsShort: [], weekdays: [], weekdaysShort: [], weekdaysMin: [] } })).toBe('');
        });

        it('should use Persian month names', () => {
            const date = parseDateTimeFromUnixTime(1710892800).setTimezoneByUtcOffsetMinutes(0);

            expect(date.getLocalizedCalendarMonthDisplayShortName({ ...options, calendarType: CalendarType.Persian })).toBe(persianCalendarLocaleData.monthShortNames[0]);
        });

        it('should use Chinese month names', () => {
            const date = parseDateTimeFromUnixTime(1707523200).setTimezoneByUtcOffsetMinutes(0);

            expect(date.getLocalizedCalendarMonthDisplayShortName({ ...options, calendarType: CalendarType.Chinese })).toBe('正月');
        });
    });

    describe('getGregorianCalendarDay', () => {
        it('should read the value in the instance timezone', () => {
            const date = parseDateTimeFromUnixTime(1709217005).setTimezoneByUtcOffsetMinutes(0);

            expect(date.getGregorianCalendarDay()).toBe(29);
        });
    });

    describe('getLocalizedCalendarDay', () => {
        it('should read the Gregorian calendar value', () => {
            const date = parseDateTimeFromUnixTime(1709217005).setTimezoneByUtcOffsetMinutes(0);

            expect(date.getLocalizedCalendarDay(options)).toBe('29');
        });

        it('should convert the Persian new year', () => {
            const date = parseDateTimeFromUnixTime(1710892800).setTimezoneByUtcOffsetMinutes(0);

            expect(date.getLocalizedCalendarDay({ ...options, calendarType: CalendarType.Persian })).toBe('1');
        });

        it('should convert the Chinese new year', () => {
            const date = parseDateTimeFromUnixTime(1707523200).setTimezoneByUtcOffsetMinutes(0);

            expect(date.getLocalizedCalendarDay({ ...options, calendarType: CalendarType.Chinese })).toBe('初一');
        });
    });

    describe('isLocalizedCalendarFirstDayOfMonth', () => {
        it('should recognize a Gregorian month start', () => {
            const date = parseDateTimeFromUnixTime(1706745600).setTimezoneByUtcOffsetMinutes(0);

            expect(date.isLocalizedCalendarFirstDayOfMonth({ ...options, calendarType: CalendarType.Gregorian })).toBe(true);
        });

        it('should reject a Gregorian day within a month', () => {
            const date = parseDateTimeFromUnixTime(1709217005).setTimezoneByUtcOffsetMinutes(0);

            expect(date.isLocalizedCalendarFirstDayOfMonth({ ...options, calendarType: CalendarType.Gregorian })).toBe(false);
        });

        it('should recognize the Chinese new year', () => {
            const date = parseDateTimeFromUnixTime(1707523200).setTimezoneByUtcOffsetMinutes(0);

            expect(date.isLocalizedCalendarFirstDayOfMonth({ ...options, calendarType: CalendarType.Chinese })).toBe(true);
        });

        it('should recognize the Persian new year', () => {
            const date = parseDateTimeFromUnixTime(1710892800).setTimezoneByUtcOffsetMinutes(0);

            expect(date.isLocalizedCalendarFirstDayOfMonth({ ...options, calendarType: CalendarType.Persian })).toBe(true);
        });
    });

    describe('getGregorianCalendarYearDashMonthDashDay', () => {
        it('should read the value in the instance timezone', () => {
            const date = parseDateTimeFromUnixTime(1709217005).setTimezoneByUtcOffsetMinutes(0);

            expect(date.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-02-29');
        });
    });

    describe('getGregorianCalendarYearDashMonth', () => {
        it('should read the value in the instance timezone', () => {
            const date = parseDateTimeFromUnixTime(1709217005).setTimezoneByUtcOffsetMinutes(0);

            expect(date.getGregorianCalendarYearDashMonth()).toBe('2024-02');
        });
    });

    describe('getMaxDayOfGregorianCalendarMonth', () => {
        it('should read the value in the instance timezone', () => {
            const date = parseDateTimeFromUnixTime(1709217005).setTimezoneByUtcOffsetMinutes(0);

            expect(date.getMaxDayOfGregorianCalendarMonth()).toBe(29);
        });
    });

    describe('getFirstDateTimeOfGregorianCalendarMonth', () => {
        it('should return the leap month boundary without changing the input', () => {
            const date = parseDateTimeFromUnixTime(1709217005).setTimezoneByUtcOffsetMinutes(0);
            const actual = date.getFirstDateTimeOfGregorianCalendarMonth();

            expect(actual.getUnixTime()).toBe(1706745600);
            expect(date.getUnixTime()).toBe(1709217005);
        });
    });

    describe('getLastDateTimeOfGregorianCalendarMonth', () => {
        it('should return the leap month boundary without changing the input', () => {
            const date = parseDateTimeFromUnixTime(1709217005).setTimezoneByUtcOffsetMinutes(0);
            const actual = date.getLastDateTimeOfGregorianCalendarMonth();

            expect(actual.getUnixTime()).toBe(1709251199);
            expect(actual.set({ millisecond: 1000 }).getUnixTime()).toBe(1709251200);
            expect(date.getUnixTime()).toBe(1709217005);
        });
    });

    describe('getFirstDateTimeOfGregorianCalendarDay', () => {
        it('should resolve Berlin spring transition', () => {
            const date = parseDateTimeFromUnixTime(Date.parse('2026-03-29T12:00:00+02:00') / 1000).setTimezoneByIANATimeZoneName('Europe/Berlin');
            const actual = date.getFirstDateTimeOfGregorianCalendarDay();

            expect(actual.format('YYYY-MM-DD HH:mm:ssZ', options)).toBe('2026-03-29 00:00:00+01:00');
            expect(actual.getUnixTime()).toBe(Date.parse('2026-03-29T00:00:00+01:00') / 1000);
            expect(date.getUnixTime()).toBe(Date.parse('2026-03-29T12:00:00+02:00') / 1000);
        });

        it('should resolve Berlin autumn transition', () => {
            const date = parseDateTimeFromUnixTime(Date.parse('2026-10-25T12:00:00+01:00') / 1000).setTimezoneByIANATimeZoneName('Europe/Berlin');
            const actual = date.getFirstDateTimeOfGregorianCalendarDay();

            expect(actual.format('YYYY-MM-DD HH:mm:ssZ', options)).toBe('2026-10-25 00:00:00+02:00');
            expect(actual.getUnixTime()).toBe(Date.parse('2026-10-25T00:00:00+02:00') / 1000);
            expect(date.getUnixTime()).toBe(Date.parse('2026-10-25T12:00:00+01:00') / 1000);
        });

        it('should resolve Sydney spring transition', () => {
            const date = parseDateTimeFromUnixTime(Date.parse('2026-10-04T12:00:00+11:00') / 1000).setTimezoneByIANATimeZoneName('Australia/Sydney');
            const actual = date.getFirstDateTimeOfGregorianCalendarDay();

            expect(actual.format('YYYY-MM-DD HH:mm:ssZ', options)).toBe('2026-10-04 00:00:00+10:00');
            expect(actual.getUnixTime()).toBe(Date.parse('2026-10-04T00:00:00+10:00') / 1000);
            expect(date.getUnixTime()).toBe(Date.parse('2026-10-04T12:00:00+11:00') / 1000);
        });

        it('should resolve Sydney autumn transition', () => {
            const date = parseDateTimeFromUnixTime(Date.parse('2026-04-05T12:00:00+10:00') / 1000).setTimezoneByIANATimeZoneName('Australia/Sydney');
            const actual = date.getFirstDateTimeOfGregorianCalendarDay();

            expect(actual.format('YYYY-MM-DD HH:mm:ssZ', options)).toBe('2026-04-05 00:00:00+11:00');
            expect(actual.getUnixTime()).toBe(Date.parse('2026-04-05T00:00:00+11:00') / 1000);
            expect(date.getUnixTime()).toBe(Date.parse('2026-04-05T12:00:00+10:00') / 1000);
        });

        it('should resolve Lord Howe half-hour transition', () => {
            const date = parseDateTimeFromUnixTime(Date.parse('2026-10-04T12:00:00+11:00') / 1000).setTimezoneByIANATimeZoneName('Australia/Lord_Howe');
            const actual = date.getFirstDateTimeOfGregorianCalendarDay();

            expect(actual.format('YYYY-MM-DD HH:mm:ssZ', options)).toBe('2026-10-04 00:00:00+10:30');
            expect(actual.getUnixTime()).toBe(Date.parse('2026-10-04T00:00:00+10:30') / 1000);
            expect(date.getUnixTime()).toBe(Date.parse('2026-10-04T12:00:00+11:00') / 1000);
        });

        it('should resolve Santiago missing midnight', () => {
            const date = parseDateTimeFromUnixTime(Date.parse('2026-09-06T12:00:00-03:00') / 1000).setTimezoneByIANATimeZoneName('America/Santiago');
            const actual = date.getFirstDateTimeOfGregorianCalendarDay();

            expect(actual.format('YYYY-MM-DD HH:mm:ssZ', options)).toBe('2026-09-06 01:00:00-03:00');
            expect(actual.getUnixTime()).toBe(Date.parse('2026-09-06T01:00:00-03:00') / 1000);
            expect(date.getUnixTime()).toBe(Date.parse('2026-09-06T12:00:00-03:00') / 1000);
        });

        it('should resolve Havana missing midnight', () => {
            const date = parseDateTimeFromUnixTime(Date.parse('2026-03-08T12:00:00-04:00') / 1000).setTimezoneByIANATimeZoneName('America/Havana');
            const actual = date.getFirstDateTimeOfGregorianCalendarDay();

            expect(actual.format('YYYY-MM-DD HH:mm:ssZ', options)).toBe('2026-03-08 01:00:00-04:00');
            expect(actual.getUnixTime()).toBe(Date.parse('2026-03-08T01:00:00-04:00') / 1000);
            expect(date.getUnixTime()).toBe(Date.parse('2026-03-08T12:00:00-04:00') / 1000);
        });

        it('should resolve Cairo missing midnight', () => {
            const date = parseDateTimeFromUnixTime(Date.parse('2026-04-24T12:00:00+03:00') / 1000).setTimezoneByIANATimeZoneName('Africa/Cairo');
            const actual = date.getFirstDateTimeOfGregorianCalendarDay();

            expect(actual.format('YYYY-MM-DD HH:mm:ssZ', options)).toBe('2026-04-24 01:00:00+03:00');
            expect(actual.getUnixTime()).toBe(Date.parse('2026-04-24T01:00:00+03:00') / 1000);
            expect(date.getUnixTime()).toBe(Date.parse('2026-04-24T12:00:00+03:00') / 1000);
        });

        it('should resolve the date before Apia skipped an entire day', () => {
            const date = parseDateTimeFromUnixTime(Date.parse('2011-12-29T12:00:00-10:00') / 1000).setTimezoneByIANATimeZoneName('Pacific/Apia');
            const actual = date.getFirstDateTimeOfGregorianCalendarDay();

            expect(actual.format('YYYY-MM-DD HH:mm:ssZ', options)).toBe('2011-12-29 00:00:00-10:00');
            expect(actual.getUnixTime()).toBe(Date.parse('2011-12-29T00:00:00-10:00') / 1000);
            expect(date.getUnixTime()).toBe(Date.parse('2011-12-29T12:00:00-10:00') / 1000);
        });

        it('should resolve the date after Apia skipped an entire day', () => {
            const date = parseDateTimeFromUnixTime(Date.parse('2011-12-31T12:00:00+14:00') / 1000).setTimezoneByIANATimeZoneName('Pacific/Apia');
            const actual = date.getFirstDateTimeOfGregorianCalendarDay();

            expect(actual.format('YYYY-MM-DD HH:mm:ssZ', options)).toBe('2011-12-31 00:00:00+14:00');
            expect(actual.getUnixTime()).toBe(Date.parse('2011-12-31T00:00:00+14:00') / 1000);
            expect(date.getUnixTime()).toBe(Date.parse('2011-12-31T12:00:00+14:00') / 1000);
        });

        it('should resolve Berlin future leap day', () => {
            const date = parseDateTimeFromUnixTime(Date.parse('2040-02-29T12:00:00+01:00') / 1000).setTimezoneByIANATimeZoneName('Europe/Berlin');
            const actual = date.getFirstDateTimeOfGregorianCalendarDay();

            expect(actual.format('YYYY-MM-DD HH:mm:ssZ', options)).toBe('2040-02-29 00:00:00+01:00');
            expect(actual.getUnixTime()).toBe(Date.parse('2040-02-29T00:00:00+01:00') / 1000);
            expect(date.getUnixTime()).toBe(Date.parse('2040-02-29T12:00:00+01:00') / 1000);
        });

        it('should resolve Berlin future leap year end', () => {
            const date = parseDateTimeFromUnixTime(Date.parse('2040-12-31T12:00:00+01:00') / 1000).setTimezoneByIANATimeZoneName('Europe/Berlin');
            const actual = date.getFirstDateTimeOfGregorianCalendarDay();

            expect(actual.format('YYYY-MM-DD HH:mm:ssZ', options)).toBe('2040-12-31 00:00:00+01:00');
            expect(actual.getUnixTime()).toBe(Date.parse('2040-12-31T00:00:00+01:00') / 1000);
            expect(date.getUnixTime()).toBe(Date.parse('2040-12-31T12:00:00+01:00') / 1000);
        });

        it('should resolve Sydney future leap year end', () => {
            const date = parseDateTimeFromUnixTime(Date.parse('2040-12-31T12:00:00+11:00') / 1000).setTimezoneByIANATimeZoneName('Australia/Sydney');
            const actual = date.getFirstDateTimeOfGregorianCalendarDay();

            expect(actual.format('YYYY-MM-DD HH:mm:ssZ', options)).toBe('2040-12-31 00:00:00+11:00');
            expect(actual.getUnixTime()).toBe(Date.parse('2040-12-31T00:00:00+11:00') / 1000);
            expect(date.getUnixTime()).toBe(Date.parse('2040-12-31T12:00:00+11:00') / 1000);
        });

        it('should retain the later Havana midnight when the instance uses standard time', () => {
            const date = parseDateTimeFromUnixTime(Date.parse('2025-11-02T12:00:00-05:00') / 1000).setTimezoneByIANATimeZoneName('America/Havana');
            const actual = date.getFirstDateTimeOfGregorianCalendarDay();

            expect(actual.format('YYYY-MM-DD HH:mm:ssZ', options)).toBe('2025-11-02 00:00:00-05:00');
            expect(actual.getUnixTime()).toBe(Date.parse('2025-11-02T00:00:00-05:00') / 1000);
        });

        it('should preserve the westernmost fixed offset', () => {
            const date = parseDateTimeFromUnixTime(0).setTimezoneByUtcOffsetMinutes(-720).set({ year: 2026, month: 10, dayOfMonth: 4, hour: 12, minute: 34, second: 56, millisecond: 789 });
            const actual = date.getFirstDateTimeOfGregorianCalendarDay();

            expect(actual.getGregorianCalendarYearDashMonthDashDay()).toBe('2026-10-04');
            expect(actual.getHour()).toBe(0);
            expect(actual.getTimezoneUtcOffsetMinutes()).toBe(-720);
            expect(actual.getUnixTime()).toBe(Date.parse('2026-10-04T00:00:00Z') / 1000 - -720 * 60);
        });

        it('should preserve the easternmost fixed offset', () => {
            const date = parseDateTimeFromUnixTime(0).setTimezoneByUtcOffsetMinutes(840).set({ year: 2026, month: 10, dayOfMonth: 4, hour: 12, minute: 34, second: 56, millisecond: 789 });
            const actual = date.getFirstDateTimeOfGregorianCalendarDay();

            expect(actual.getGregorianCalendarYearDashMonthDashDay()).toBe('2026-10-04');
            expect(actual.getHour()).toBe(0);
            expect(actual.getTimezoneUtcOffsetMinutes()).toBe(840);
            expect(actual.getUnixTime()).toBe(Date.parse('2026-10-04T00:00:00Z') / 1000 - 840 * 60);
        });

        it('should preserve a quarter-hour fixed offset', () => {
            const date = parseDateTimeFromUnixTime(0).setTimezoneByUtcOffsetMinutes(345).set({ year: 2026, month: 10, dayOfMonth: 4, hour: 12, minute: 34, second: 56, millisecond: 789 });
            const actual = date.getFirstDateTimeOfGregorianCalendarDay();

            expect(actual.getGregorianCalendarYearDashMonthDashDay()).toBe('2026-10-04');
            expect(actual.getHour()).toBe(0);
            expect(actual.getTimezoneUtcOffsetMinutes()).toBe(345);
            expect(actual.getUnixTime()).toBe(Date.parse('2026-10-04T00:00:00Z') / 1000 - 345 * 60);
        });

        it('should return the leap month boundary without changing the input', () => {
            const date = parseDateTimeFromUnixTime(1709217005).setTimezoneByUtcOffsetMinutes(0);
            const actual = date.getFirstDateTimeOfGregorianCalendarDay();

            expect(actual.getUnixTime()).toBe(1709164800);
            expect(date.getUnixTime()).toBe(1709217005);
        });
    });

    describe('getLastDateTimeOfGregorianCalendarDay', () => {
        it('should resolve Berlin spring transition', () => {
            const date = parseDateTimeFromUnixTime(Date.parse('2026-03-29T12:00:00+02:00') / 1000).setTimezoneByIANATimeZoneName('Europe/Berlin');
            const actual = date.getLastDateTimeOfGregorianCalendarDay();

            expect(actual.format('YYYY-MM-DD HH:mm:ssZ', options)).toBe('2026-03-29 23:59:59+02:00');
            expect(actual.getUnixTime()).toBe(Date.parse('2026-03-29T23:59:59+02:00') / 1000);
            expect(date.getUnixTime()).toBe(Date.parse('2026-03-29T12:00:00+02:00') / 1000);
            expect(actual.set({ millisecond: 1000 }).getUnixTime()).toBe(actual.getUnixTime() + 1);
        });

        it('should resolve Berlin autumn transition', () => {
            const date = parseDateTimeFromUnixTime(Date.parse('2026-10-25T12:00:00+01:00') / 1000).setTimezoneByIANATimeZoneName('Europe/Berlin');
            const actual = date.getLastDateTimeOfGregorianCalendarDay();

            expect(actual.format('YYYY-MM-DD HH:mm:ssZ', options)).toBe('2026-10-25 23:59:59+01:00');
            expect(actual.getUnixTime()).toBe(Date.parse('2026-10-25T23:59:59+01:00') / 1000);
            expect(date.getUnixTime()).toBe(Date.parse('2026-10-25T12:00:00+01:00') / 1000);
            expect(actual.set({ millisecond: 1000 }).getUnixTime()).toBe(actual.getUnixTime() + 1);
        });

        it('should resolve Sydney spring transition', () => {
            const date = parseDateTimeFromUnixTime(Date.parse('2026-10-04T12:00:00+11:00') / 1000).setTimezoneByIANATimeZoneName('Australia/Sydney');
            const actual = date.getLastDateTimeOfGregorianCalendarDay();

            expect(actual.format('YYYY-MM-DD HH:mm:ssZ', options)).toBe('2026-10-04 23:59:59+11:00');
            expect(actual.getUnixTime()).toBe(Date.parse('2026-10-04T23:59:59+11:00') / 1000);
            expect(date.getUnixTime()).toBe(Date.parse('2026-10-04T12:00:00+11:00') / 1000);
            expect(actual.set({ millisecond: 1000 }).getUnixTime()).toBe(actual.getUnixTime() + 1);
        });

        it('should resolve Sydney autumn transition', () => {
            const date = parseDateTimeFromUnixTime(Date.parse('2026-04-05T12:00:00+10:00') / 1000).setTimezoneByIANATimeZoneName('Australia/Sydney');
            const actual = date.getLastDateTimeOfGregorianCalendarDay();

            expect(actual.format('YYYY-MM-DD HH:mm:ssZ', options)).toBe('2026-04-05 23:59:59+10:00');
            expect(actual.getUnixTime()).toBe(Date.parse('2026-04-05T23:59:59+10:00') / 1000);
            expect(date.getUnixTime()).toBe(Date.parse('2026-04-05T12:00:00+10:00') / 1000);
            expect(actual.set({ millisecond: 1000 }).getUnixTime()).toBe(actual.getUnixTime() + 1);
        });

        it('should resolve Lord Howe half-hour transition', () => {
            const date = parseDateTimeFromUnixTime(Date.parse('2026-10-04T12:00:00+11:00') / 1000).setTimezoneByIANATimeZoneName('Australia/Lord_Howe');
            const actual = date.getLastDateTimeOfGregorianCalendarDay();

            expect(actual.format('YYYY-MM-DD HH:mm:ssZ', options)).toBe('2026-10-04 23:59:59+11:00');
            expect(actual.getUnixTime()).toBe(Date.parse('2026-10-04T23:59:59+11:00') / 1000);
            expect(date.getUnixTime()).toBe(Date.parse('2026-10-04T12:00:00+11:00') / 1000);
            expect(actual.set({ millisecond: 1000 }).getUnixTime()).toBe(actual.getUnixTime() + 1);
        });

        it('should resolve Santiago missing midnight', () => {
            const date = parseDateTimeFromUnixTime(Date.parse('2026-09-06T12:00:00-03:00') / 1000).setTimezoneByIANATimeZoneName('America/Santiago');
            const actual = date.getLastDateTimeOfGregorianCalendarDay();

            expect(actual.format('YYYY-MM-DD HH:mm:ssZ', options)).toBe('2026-09-06 23:59:59-03:00');
            expect(actual.getUnixTime()).toBe(Date.parse('2026-09-06T23:59:59-03:00') / 1000);
            expect(date.getUnixTime()).toBe(Date.parse('2026-09-06T12:00:00-03:00') / 1000);
            expect(actual.set({ millisecond: 1000 }).getUnixTime()).toBe(actual.getUnixTime() + 1);
        });

        it('should resolve Havana missing midnight', () => {
            const date = parseDateTimeFromUnixTime(Date.parse('2026-03-08T12:00:00-04:00') / 1000).setTimezoneByIANATimeZoneName('America/Havana');
            const actual = date.getLastDateTimeOfGregorianCalendarDay();

            expect(actual.format('YYYY-MM-DD HH:mm:ssZ', options)).toBe('2026-03-08 23:59:59-04:00');
            expect(actual.getUnixTime()).toBe(Date.parse('2026-03-08T23:59:59-04:00') / 1000);
            expect(date.getUnixTime()).toBe(Date.parse('2026-03-08T12:00:00-04:00') / 1000);
            expect(actual.set({ millisecond: 1000 }).getUnixTime()).toBe(actual.getUnixTime() + 1);
        });

        it('should resolve Cairo missing midnight', () => {
            const date = parseDateTimeFromUnixTime(Date.parse('2026-04-24T12:00:00+03:00') / 1000).setTimezoneByIANATimeZoneName('Africa/Cairo');
            const actual = date.getLastDateTimeOfGregorianCalendarDay();

            expect(actual.format('YYYY-MM-DD HH:mm:ssZ', options)).toBe('2026-04-24 23:59:59+03:00');
            expect(actual.getUnixTime()).toBe(Date.parse('2026-04-24T23:59:59+03:00') / 1000);
            expect(date.getUnixTime()).toBe(Date.parse('2026-04-24T12:00:00+03:00') / 1000);
            expect(actual.set({ millisecond: 1000 }).getUnixTime()).toBe(actual.getUnixTime() + 1);
        });

        it('should resolve the date before Apia skipped an entire day', () => {
            const date = parseDateTimeFromUnixTime(Date.parse('2011-12-29T12:00:00-10:00') / 1000).setTimezoneByIANATimeZoneName('Pacific/Apia');
            const actual = date.getLastDateTimeOfGregorianCalendarDay();

            expect(actual.format('YYYY-MM-DD HH:mm:ssZ', options)).toBe('2011-12-29 23:59:59-10:00');
            expect(actual.getUnixTime()).toBe(Date.parse('2011-12-29T23:59:59-10:00') / 1000);
            expect(date.getUnixTime()).toBe(Date.parse('2011-12-29T12:00:00-10:00') / 1000);
            expect(actual.set({ millisecond: 1000 }).getUnixTime()).toBe(actual.getUnixTime() + 1);
        });

        it('should resolve the date after Apia skipped an entire day', () => {
            const date = parseDateTimeFromUnixTime(Date.parse('2011-12-31T12:00:00+14:00') / 1000).setTimezoneByIANATimeZoneName('Pacific/Apia');
            const actual = date.getLastDateTimeOfGregorianCalendarDay();

            expect(actual.format('YYYY-MM-DD HH:mm:ssZ', options)).toBe('2011-12-31 23:59:59+14:00');
            expect(actual.getUnixTime()).toBe(Date.parse('2011-12-31T23:59:59+14:00') / 1000);
            expect(date.getUnixTime()).toBe(Date.parse('2011-12-31T12:00:00+14:00') / 1000);
            expect(actual.set({ millisecond: 1000 }).getUnixTime()).toBe(actual.getUnixTime() + 1);
        });

        it('should resolve Berlin future leap day', () => {
            const date = parseDateTimeFromUnixTime(Date.parse('2040-02-29T12:00:00+01:00') / 1000).setTimezoneByIANATimeZoneName('Europe/Berlin');
            const actual = date.getLastDateTimeOfGregorianCalendarDay();

            expect(actual.format('YYYY-MM-DD HH:mm:ssZ', options)).toBe('2040-02-29 23:59:59+01:00');
            expect(actual.getUnixTime()).toBe(Date.parse('2040-02-29T23:59:59+01:00') / 1000);
            expect(date.getUnixTime()).toBe(Date.parse('2040-02-29T12:00:00+01:00') / 1000);
            expect(actual.set({ millisecond: 1000 }).getUnixTime()).toBe(actual.getUnixTime() + 1);
        });

        it('should resolve Berlin future leap year end', () => {
            const date = parseDateTimeFromUnixTime(Date.parse('2040-12-31T12:00:00+01:00') / 1000).setTimezoneByIANATimeZoneName('Europe/Berlin');
            const actual = date.getLastDateTimeOfGregorianCalendarDay();

            expect(actual.format('YYYY-MM-DD HH:mm:ssZ', options)).toBe('2040-12-31 23:59:59+01:00');
            expect(actual.getUnixTime()).toBe(Date.parse('2040-12-31T23:59:59+01:00') / 1000);
            expect(date.getUnixTime()).toBe(Date.parse('2040-12-31T12:00:00+01:00') / 1000);
            expect(actual.set({ millisecond: 1000 }).getUnixTime()).toBe(actual.getUnixTime() + 1);
        });

        it('should resolve Sydney future leap year end', () => {
            const date = parseDateTimeFromUnixTime(Date.parse('2040-12-31T12:00:00+11:00') / 1000).setTimezoneByIANATimeZoneName('Australia/Sydney');
            const actual = date.getLastDateTimeOfGregorianCalendarDay();

            expect(actual.format('YYYY-MM-DD HH:mm:ssZ', options)).toBe('2040-12-31 23:59:59+11:00');
            expect(actual.getUnixTime()).toBe(Date.parse('2040-12-31T23:59:59+11:00') / 1000);
            expect(date.getUnixTime()).toBe(Date.parse('2040-12-31T12:00:00+11:00') / 1000);
            expect(actual.set({ millisecond: 1000 }).getUnixTime()).toBe(actual.getUnixTime() + 1);
        });

        it('should retain the earlier repeated Cairo hour when the instance uses daylight time', () => {
            const date = parseDateTimeFromUnixTime(Date.parse('2026-10-29T12:00:00+03:00') / 1000).setTimezoneByIANATimeZoneName('Africa/Cairo');
            const actual = date.getLastDateTimeOfGregorianCalendarDay();

            expect(actual.format('YYYY-MM-DD HH:mm:ssZ', options)).toBe('2026-10-29 23:59:59+03:00');
            expect(actual.getUnixTime()).toBe(Date.parse('2026-10-29T23:59:59+03:00') / 1000);
        });

        it('should retain the later repeated Cairo hour when the instance uses standard time', () => {
            const date = parseDateTimeFromUnixTime(Date.parse('2026-10-29T23:30:00+02:00') / 1000).setTimezoneByIANATimeZoneName('Africa/Cairo');
            const actual = date.getLastDateTimeOfGregorianCalendarDay();

            expect(actual.format('YYYY-MM-DD HH:mm:ssZ', options)).toBe('2026-10-29 23:59:59+02:00');
            expect(actual.getUnixTime()).toBe(Date.parse('2026-10-29T23:59:59+02:00') / 1000);
        });

        it('should return the leap month boundary without changing the input', () => {
            const date = parseDateTimeFromUnixTime(1709217005).setTimezoneByUtcOffsetMinutes(0);
            const actual = date.getLastDateTimeOfGregorianCalendarDay();

            expect(actual.getUnixTime()).toBe(1709251199);
            expect(actual.set({ millisecond: 1000 }).getUnixTime()).toBe(1709251200);
            expect(date.getUnixTime()).toBe(1709217005);
        });
    });

    describe('getWeekDay', () => {
        it('should read the value in the instance timezone', () => {
            const date = parseDateTimeFromUnixTime(1709217005).setTimezoneByUtcOffsetMinutes(0);

            expect(date.getWeekDay()).toBe(WeekDay.Thursday);
        });
    });

    describe('getWeekDayDisplayName', () => {
        it('should use the supplied locale array', () => {
            const date = parseDateTimeFromUnixTime(1709217005).setTimezoneByUtcOffsetMinutes(0);

            expect(date.getWeekDayDisplayName(options)).toBe('Thursday');
        });

        it('should return empty text when locale names are missing', () => {
            const date = parseDateTimeFromUnixTime(1709217005).setTimezoneByUtcOffsetMinutes(0);

            expect(date.getWeekDayDisplayName({ ...options, localeData: { ...englishLocaleData, months: [], monthsShort: [], weekdays: [], weekdaysShort: [], weekdaysMin: [] } })).toBe('');
        });
    });

    describe('getWeekDayDisplayShortName', () => {
        it('should use the supplied locale array', () => {
            const date = parseDateTimeFromUnixTime(1709217005).setTimezoneByUtcOffsetMinutes(0);

            expect(date.getWeekDayDisplayShortName(options)).toBe('Thu');
        });

        it('should return empty text when locale names are missing', () => {
            const date = parseDateTimeFromUnixTime(1709217005).setTimezoneByUtcOffsetMinutes(0);

            expect(date.getWeekDayDisplayShortName({ ...options, localeData: { ...englishLocaleData, months: [], monthsShort: [], weekdays: [], weekdaysShort: [], weekdaysMin: [] } })).toBe('');
        });
    });

    describe('getWeekDayDisplayMinName', () => {
        it('should use the supplied locale array', () => {
            const date = parseDateTimeFromUnixTime(1709217005).setTimezoneByUtcOffsetMinutes(0);

            expect(date.getWeekDayDisplayMinName(options)).toBe('Th');
        });

        it('should return empty text when locale names are missing', () => {
            const date = parseDateTimeFromUnixTime(1709217005).setTimezoneByUtcOffsetMinutes(0);

            expect(date.getWeekDayDisplayMinName({ ...options, localeData: { ...englishLocaleData, months: [], monthsShort: [], weekdays: [], weekdaysShort: [], weekdaysMin: [] } })).toBe('');
        });
    });

    describe('getHour', () => {
        it('should read the value in the instance timezone', () => {
            const date = parseDateTimeFromUnixTime(1709217005).setTimezoneByUtcOffsetMinutes(0);

            expect(date.getHour()).toBe(14);
        });
    });

    describe('getMinute', () => {
        it('should read the value in the instance timezone', () => {
            const date = parseDateTimeFromUnixTime(1709217005).setTimezoneByUtcOffsetMinutes(0);

            expect(date.getMinute()).toBe(30);
        });
    });

    describe('getSecond', () => {
        it('should read the value in the instance timezone', () => {
            const date = parseDateTimeFromUnixTime(1709217005).setTimezoneByUtcOffsetMinutes(0);

            expect(date.getSecond()).toBe(5);
        });
    });

    describe('getDisplayAMPM', () => {
        it('should select the supplied afternoon text', () => {
            const date = parseDateTimeFromUnixTime(1709217005).setTimezoneByUtcOffsetMinutes(0);

            expect(date.getDisplayAMPM({ ...options, localeData: { ...englishLocaleData, meridiem: ['上午', '下午'] } })).toBe('下午');
        });

        it('should select the supplied morning text at midnight', () => {
            const date = parseDateTimeFromUnixTime(1709217005).setTimezoneByUtcOffsetMinutes(0);

            expect(date.set({ hour: 0 }).getDisplayAMPM(options)).toBe('AM');
        });
    });

    describe('getTimezoneUtcOffsetMinutes', () => {
        it('should use the offset for Dublin winter negative daylight saving time', () => {
            const date = parseDateTimeFromUnixTime(Date.parse('2026-01-01T00:00:00Z') / 1000).setTimezoneByIANATimeZoneName('Europe/Dublin');

            expect(date.getTimezoneUtcOffsetMinutes()).toBe(0);
            expect(date.getUnixTime()).toBe(Date.parse('2026-01-01T00:00:00Z') / 1000);
        });

        it('should use the offset for Dublin summer standard time', () => {
            const date = parseDateTimeFromUnixTime(Date.parse('2026-07-01T00:00:00Z') / 1000).setTimezoneByIANATimeZoneName('Europe/Dublin');

            expect(date.getTimezoneUtcOffsetMinutes()).toBe(60);
            expect(date.getUnixTime()).toBe(Date.parse('2026-07-01T00:00:00Z') / 1000);
        });

        it('should use the offset for Casablanca before Ramadan', () => {
            const date = parseDateTimeFromUnixTime(Date.parse('2019-01-01T00:00:00Z') / 1000).setTimezoneByIANATimeZoneName('Africa/Casablanca');

            expect(date.getTimezoneUtcOffsetMinutes()).toBe(60);
            expect(date.getUnixTime()).toBe(Date.parse('2019-01-01T00:00:00Z') / 1000);
        });

        it('should use the offset for Casablanca during Ramadan', () => {
            const date = parseDateTimeFromUnixTime(Date.parse('2019-05-15T00:00:00Z') / 1000).setTimezoneByIANATimeZoneName('Africa/Casablanca');

            expect(date.getTimezoneUtcOffsetMinutes()).toBe(0);
            expect(date.getUnixTime()).toBe(Date.parse('2019-05-15T00:00:00Z') / 1000);
        });

        it('should use the offset for Casablanca after Ramadan', () => {
            const date = parseDateTimeFromUnixTime(Date.parse('2019-07-01T00:00:00Z') / 1000).setTimezoneByIANATimeZoneName('Africa/Casablanca');

            expect(date.getTimezoneUtcOffsetMinutes()).toBe(60);
            expect(date.getUnixTime()).toBe(Date.parse('2019-07-01T00:00:00Z') / 1000);
        });

        it('should use the offset for Sao Tome first hour of 2018', () => {
            const date = parseDateTimeFromUnixTime(Date.parse('2018-01-01T00:30:00Z') / 1000).setTimezoneByIANATimeZoneName('Africa/Sao_Tome');

            expect(date.getTimezoneUtcOffsetMinutes()).toBe(0);
            expect(date.getUnixTime()).toBe(Date.parse('2018-01-01T00:30:00Z') / 1000);
        });

        it('should use the offset for Sao Tome after the 2018 offset change', () => {
            const date = parseDateTimeFromUnixTime(Date.parse('2018-01-01T01:30:00Z') / 1000).setTimezoneByIANATimeZoneName('Africa/Sao_Tome');

            expect(date.getTimezoneUtcOffsetMinutes()).toBe(60);
            expect(date.getUnixTime()).toBe(Date.parse('2018-01-01T01:30:00Z') / 1000);
        });

        it('should use the offset for Moscow before the permanent offset reduction', () => {
            const date = parseDateTimeFromUnixTime(Date.parse('2013-01-01T00:00:00Z') / 1000).setTimezoneByIANATimeZoneName('Europe/Moscow');

            expect(date.getTimezoneUtcOffsetMinutes()).toBe(240);
            expect(date.getUnixTime()).toBe(Date.parse('2013-01-01T00:00:00Z') / 1000);
        });

        it('should use the offset for Moscow after the permanent offset reduction', () => {
            const date = parseDateTimeFromUnixTime(Date.parse('2014-12-31T00:00:00Z') / 1000).setTimezoneByIANATimeZoneName('Europe/Moscow');

            expect(date.getTimezoneUtcOffsetMinutes()).toBe(180);
            expect(date.getUnixTime()).toBe(Date.parse('2014-12-31T00:00:00Z') / 1000);
        });

        it('should use the offset at the instance date', () => {
            const date = parseDateTimeFromUnixTime(1719792000).setTimezoneByIANATimeZoneName('America/New_York');

            expect(date.getTimezoneUtcOffsetMinutes()).toBe(-240);
        });
    });

    describe('setTimezoneByUtcOffsetMinutes', () => {
        it('should preserve an instant and its milliseconds when switching timezone', () => {
            const original = parseDateTimeFromUnixTime(-0.001);
            const actual = original.setTimezoneByIANATimeZoneName('Asia/Shanghai').setTimezoneByUtcOffsetMinutes(1);

            expect(original.getUnixTime()).toBe(-1);
            expect(actual.getUnixTime()).toBe(-1);
            expect(actual.set({ millisecond: 1000 }).getUnixTime()).toBe(0);
            expect(actual.getTimezoneUtcOffsetMinutes()).toBe(1);
        });
    });

    describe('setTimezoneByIANATimeZoneName', () => {
        it('should keep the timezone when an invalid named timezone is requested', () => {
            const logError = vi.spyOn(console, 'error').mockImplementation(() => {});
            const original = parseDateTimeFromUnixTime(0).setTimezoneByUtcOffsetMinutes(480);

            try {
                const actual = original.setTimezoneByIANATimeZoneName('Invalid/Timezone');

                expect(actual.getUnixTime()).toBe(0);
                expect(actual.getHour()).toBe(8);
                expect(actual.getTimezoneUtcOffsetMinutes()).toBe(480);
                expect(logError).toHaveBeenCalledOnce();
            } finally {
                logError.mockRestore();
            }
        });

        it('should preserve the instant while changing the displayed date', () => {
            const date = parseDateTimeFromUnixTime(1709217005).setTimezoneByUtcOffsetMinutes(0);
            const actual = date.setTimezoneByIANATimeZoneName('Asia/Tokyo');

            expect(actual.getHour()).toBe(23);
            expect(actual.getUnixTime()).toBe(1709217005);
            expect(date.getHour()).toBe(14);
        });
    });

    describe('add', () => {
        it('should reject fractional seconds without changing milliseconds or timezone', () => {
            const original = parseDateTimeFromUnixTime(1709217005.999).setTimezoneByUtcOffsetMinutes(480);
            expect(() => original.add(0.001, 'seconds')).toThrow(new Error('amount must be an integer'));
            expect(original.set({ millisecond: 1000 }).getUnixTime()).toBe(1709217006);
            expect(original.getTimezoneUtcOffsetMinutes()).toBe(480);
            expect(original.getUnixTime()).toBe(1709217005);
        });

        it('should preserve a fixed minute offset across daylight saving changes', () => {
            const original = parseDateTimeFromUnixTime(1709969400).setTimezoneByUtcOffsetMinutes(-299);
            const actual = original.add(1, 'days');

            expect(actual.getUnixTime() - original.getUnixTime()).toBe(86400);
            expect(actual.getTimezoneUtcOffsetMinutes()).toBe(-299);
            expect(original.getTimezoneUtcOffsetMinutes()).toBe(-299);
        });

        it('should keep the local hour when adding a day across a daylight saving gap', () => {
            const original = parseDateTimeFromUnixTime(1710003600).setTimezoneByIANATimeZoneName('America/New_York');
            const actual = original.add(1, 'days');

            expect(original.getHour()).toBe(12);
            expect(actual.getHour()).toBe(12);
            expect(actual.getUnixTime() - original.getUnixTime()).toBe(82800);
        });

        it('should add elapsed hours across a daylight saving gap', () => {
            const original = parseDateTimeFromUnixTime(1710003600).setTimezoneByIANATimeZoneName('America/New_York');
            const actual = original.add(24, 'hours');

            expect(actual.getHour()).toBe(13);
            expect(actual.getUnixTime() - original.getUnixTime()).toBe(86400);
        });

        it('should advance a nonexistent time when adding a calendar day', () => {
            const original = parseDateTimeFromUnixTime(1709969400).setTimezoneByIANATimeZoneName('America/New_York');
            const actual = original.add(1, 'days');

            expect(actual.getUnixTime()).toBe(1710055800);
            expect(actual.getHour()).toBe(3);
            expect(actual.getMinute()).toBe(30);
        });

        it('should reject a negative fractional number of calendar days', () => {
            const original = parseDateTimeFromUnixTime(0).setTimezoneByUtcOffsetMinutes(0);

            expect(() => original.add(-1.5, 'days')).toThrow(new Error('amount must be an integer'));
            expect(original.getUnixTime()).toBe(0);
        });

        it('should reject fractional years', () => {
            setDefaultTimezone('UTC');
            const original = getYearMonthDayDateTime(2024, 1, 31);

            expect(() => original.add(0.125, 'years')).toThrow(new Error('amount must be an integer'));
            expect(original.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-01-31');
        });
    });

    describe('subtract', () => {
        it('should reject fractional seconds without changing milliseconds or timezone', () => {
            const original = parseDateTimeFromUnixTime(1709217005.999).setTimezoneByUtcOffsetMinutes(-210);
            expect(() => original.subtract(0.001, 'seconds')).toThrow(new Error('amount must be an integer'));
            expect(original.set({ millisecond: 1000 }).getUnixTime()).toBe(1709217006);
            expect(original.getTimezoneUtcOffsetMinutes()).toBe(-210);
            expect(original.getUnixTime()).toBe(1709217005);
        });

        it('should reject a negative fractional number of calendar days', () => {
            const original = parseDateTimeFromUnixTime(0).setTimezoneByUtcOffsetMinutes(0);
            expect(() => original.subtract(-1.5, 'days')).toThrow(new Error('amount must be an integer'));
            expect(original.getUnixTime()).toBe(0);
        });

        it('should clamp a leap day when subtracting a year', () => {
            const date = parseDateTimeFromUnixTime(1709217005).setTimezoneByUtcOffsetMinutes(0);
            const actual = date.subtract(1, 'years');

            expect(actual.getGregorianCalendarYearDashMonthDashDay()).toBe('2023-02-28');
            expect(date.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-02-29');
        });
    });

    describe('getDayDifference', () => {
        it('should count calendar days across Berlin spring transition', () => {
            const startDate = parseDateTimeFromUnixTime(Date.parse('2026-03-28T00:00:00+01:00') / 1000).setTimezoneByIANATimeZoneName('Europe/Berlin');
            const endDate = parseDateTimeFromUnixTime(Date.parse('2026-03-30T00:00:00+02:00') / 1000).setTimezoneByIANATimeZoneName('Europe/Berlin');

            expect((endDate.getUnixTime() - startDate.getUnixTime()) / 3600).toBe(47);
            expect(startDate.getDayDifference(endDate)).toBe(2);
        });

        it('should count calendar days across Berlin autumn transition', () => {
            const startDate = parseDateTimeFromUnixTime(Date.parse('2026-10-24T00:00:00+02:00') / 1000).setTimezoneByIANATimeZoneName('Europe/Berlin');
            const endDate = parseDateTimeFromUnixTime(Date.parse('2026-10-26T00:00:00+01:00') / 1000).setTimezoneByIANATimeZoneName('Europe/Berlin');

            expect((endDate.getUnixTime() - startDate.getUnixTime()) / 3600).toBe(49);
            expect(startDate.getDayDifference(endDate)).toBe(2);
        });

        it('should count calendar days across Sydney spring transition', () => {
            const startDate = parseDateTimeFromUnixTime(Date.parse('2026-10-03T00:00:00+10:00') / 1000).setTimezoneByIANATimeZoneName('Australia/Sydney');
            const endDate = parseDateTimeFromUnixTime(Date.parse('2026-10-05T00:00:00+11:00') / 1000).setTimezoneByIANATimeZoneName('Australia/Sydney');

            expect((endDate.getUnixTime() - startDate.getUnixTime()) / 3600).toBe(47);
            expect(startDate.getDayDifference(endDate)).toBe(2);
        });

        it('should count calendar days across Sydney autumn transition', () => {
            const startDate = parseDateTimeFromUnixTime(Date.parse('2026-04-04T00:00:00+11:00') / 1000).setTimezoneByIANATimeZoneName('Australia/Sydney');
            const endDate = parseDateTimeFromUnixTime(Date.parse('2026-04-06T00:00:00+10:00') / 1000).setTimezoneByIANATimeZoneName('Australia/Sydney');

            expect((endDate.getUnixTime() - startDate.getUnixTime()) / 3600).toBe(49);
            expect(startDate.getDayDifference(endDate)).toBe(2);
        });

        it('should count calendar days across Lord Howe half-hour transition', () => {
            const startDate = parseDateTimeFromUnixTime(Date.parse('2026-10-03T00:00:00+10:30') / 1000).setTimezoneByIANATimeZoneName('Australia/Lord_Howe');
            const endDate = parseDateTimeFromUnixTime(Date.parse('2026-10-05T00:00:00+11:00') / 1000).setTimezoneByIANATimeZoneName('Australia/Lord_Howe');

            expect((endDate.getUnixTime() - startDate.getUnixTime()) / 3600).toBe(47.5);
            expect(startDate.getDayDifference(endDate)).toBe(2);
        });

        it('should count calendar days across Berlin winter to summer', () => {
            const startDate = parseDateTimeFromUnixTime(Date.parse('2026-01-01T00:00:00+01:00') / 1000).setTimezoneByIANATimeZoneName('Europe/Berlin');
            const endDate = parseDateTimeFromUnixTime(Date.parse('2026-07-01T00:00:00+02:00') / 1000).setTimezoneByIANATimeZoneName('Europe/Berlin');

            expect((endDate.getUnixTime() - startDate.getUnixTime()) / 3600).toBe(4343);
            expect(startDate.getDayDifference(endDate)).toBe(181);
        });

        it('should count calendar days across reverse Berlin spring transition', () => {
            const startDate = parseDateTimeFromUnixTime(Date.parse('2026-03-30T00:00:00+02:00') / 1000).setTimezoneByIANATimeZoneName('Europe/Berlin');
            const endDate = parseDateTimeFromUnixTime(Date.parse('2026-03-29T00:00:00+01:00') / 1000).setTimezoneByIANATimeZoneName('Europe/Berlin');

            expect((endDate.getUnixTime() - startDate.getUnixTime()) / 3600).toBe(-23);
            expect(startDate.getDayDifference(endDate)).toBe(-1);
        });

        const timezone = 'Asia/Shanghai';

        beforeEach(() => {
            setDefaultTimezone(timezone);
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
            setDefaultTimezone('UTC');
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
            setDefaultTimezone('Asia/Tokyo');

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

        it('should throw for an invalid date', () => {
            const date = parseDateTimeFromUnixTime(NaN);

            expect(() => date.getDayDifference(parseDateTimeFromUnixTime(0))).toThrow(new Error('amount must be an integer'));
        });
    });

    describe('set', () => {
        it('should retain the later occurrence when setting a repeated hour', () => {
            const original = parseDateTimeFromUnixTime(1730615400).setTimezoneByIANATimeZoneName('America/New_York');
            const actual = original.set({ minute: 45 });

            expect(actual.getUnixTime()).toBe(1730616300);
            expect(actual.getTimezoneUtcOffsetMinutes()).toBe(-300);
        });

        it('should handle a thirty minute daylight saving gap', () => {
            const original = parseDateTimeFromUnixTime(1728142200).setTimezoneByIANATimeZoneName('Australia/Lord_Howe');
            const actual = original.set({ hour: 2, minute: 15 });

            expect(actual.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-10-06');
            expect(actual.getHour()).toBe(2);
            expect(actual.getMinute()).toBe(45);
            expect(actual.getTimezoneUtcOffsetMinutes()).toBe(660);
        });

        it('should clamp the year before setting the month', () => {
            setDefaultTimezone('UTC');
            const original = getYearMonthDayDateTime(2024, 2, 29).set({ hour: 12 });
            const actual = original.set({ year: 2023, month: 3 });

            expect(actual.getGregorianCalendarYearDashMonthDashDay()).toBe('2023-03-28');
            expect(original.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-02-29');
        });

        it('should preserve omitted fields and set milliseconds', () => {
            const date = parseDateTimeFromUnixTime(1709217005).setTimezoneByUtcOffsetMinutes(0);
            const actual = date.set({ second: 6, millisecond: 999 });

            expect(actual.getHour()).toBe(14);
            expect(actual.getMinute()).toBe(30);
            expect(actual.getSecond()).toBe(6);
            expect(actual.set({ millisecond: 1000 }).getUnixTime()).toBe(1709217007);
            expect(date.getSecond()).toBe(5);
        });
    });

    describe('toGregorianCalendarYearMonthDay', () => {
        it('should export the instance calendar fields', () => {
            const date = parseDateTimeFromUnixTime(1709217005).setTimezoneByUtcOffsetMinutes(0);

            expect(date.toGregorianCalendarYearMonthDay()).toEqual({ year: 2024, month: 2, day: 29 });
        });
    });

    describe('toGregorianCalendarYear0BasedMonth', () => {
        it('should export the instance calendar fields', () => {
            const date = parseDateTimeFromUnixTime(1709217005).setTimezoneByUtcOffsetMinutes(0);

            expect(date.toGregorianCalendarYear0BasedMonth()).toEqual({ year: 2024, month0base: 1 });
        });
    });

    describe('format', () => {
        it('should format every supported token', () => {
            const date = parseDateTimeFromUnixTime(1709217005).setTimezoneByUtcOffsetMinutes(0);

            expect(date.format('YY|YYYY|M|MM|MMM|MMMM|D|DD|dd|ddd|dddd|H|HH|h|hh|m|mm|s|ss|A|Z', options))
                .toBe('24|2024|2|02|Feb|February|29|29|Th|Thu|Thursday|14|14|2|02|30|30|5|05|PM|+00:00');
        });

        it('should format localized digits and literal text', () => {
            const date = parseDateTimeFromUnixTime(1709217005).setTimezoneByUtcOffsetMinutes(0);

            expect(date.format('YYYY-MM-DD HH:mm:ss A Z!', { ...options, numeralSystem: NumeralSystem.PersianDigits })).toBe('۲۰۲۴-۰۲-۲۹ ۱۴:۳۰:۰۵ PM +۰۰:۰۰!');
        });
    });

    describe('formatToParts', () => {
        it('should mark only the requested tokens as editable', () => {
            const date = parseDateTimeFromUnixTime(1709217005).setTimezoneByUtcOffsetMinutes(0);

            expect(date.formatToParts('YYYY-MM', options, 'Y')).toEqual([
                { token: 'YYYY', value: '2024', editable: true },
                { token: '-', value: '-', editable: false },
                { token: 'MM', value: '02', editable: false }
            ]);
        });
    });

    describe('parse', () => {
        it('should parse Santiago missing midnight without an instance offset preference', () => {
            setDefaultTimezone('America/Santiago');
            const actual = parseDateTimeFromString('2026-09-06', 'YYYY-MM-DD', options);

            expect(actual?.format('YYYY-MM-DD HH:mm:ssZ', options)).toBe('2026-09-06 01:00:00-03:00');
            expect(actual?.getUnixTime()).toBe(Date.parse('2026-09-06T01:00:00-03:00') / 1000);
        });

        it('should parse Havana repeated midnight without an instance offset preference', () => {
            setDefaultTimezone('America/Havana');
            const actual = parseDateTimeFromString('2026-11-01', 'YYYY-MM-DD', options);

            expect(actual?.format('YYYY-MM-DD HH:mm:ssZ', options)).toBe('2026-11-01 00:00:00-04:00');
            expect(actual?.getUnixTime()).toBe(Date.parse('2026-11-01T00:00:00-04:00') / 1000);
        });

        it('should parse Cairo missing midnight without an instance offset preference', () => {
            setDefaultTimezone('Africa/Cairo');
            const actual = parseDateTimeFromString('2026-04-24', 'YYYY-MM-DD', options);

            expect(actual?.format('YYYY-MM-DD HH:mm:ssZ', options)).toBe('2026-04-24 01:00:00+03:00');
            expect(actual?.getUnixTime()).toBe(Date.parse('2026-04-24T01:00:00+03:00') / 1000);
        });

        it('should validate a complete date and preserve an explicit minute offset', () => {
            const actual = parseDateTimeFromString('2024-02-29 14:30:05+00:01', 'YYYY-MM-DD HH:mm:ssZ', options);

            expect(actual?.getUnixTime()).toBe(1709216945);
            expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(1);
        });

        it('should reject an invalid leap day', () => {
            expect(parseDateTimeFromString('2023-02-29', 'YYYY-MM-DD', options)).toBeUndefined();
        });
    });

    describe('ofUnixTime', () => {
        it('should capture the current default timezone', () => {
            setDefaultTimezone('Asia/Tokyo');
            const date = parseDateTimeFromUnixTime(0);
            setDefaultTimezone('UTC');

            expect(date.getHour()).toBe(9);
            expect(date.getUnixTime()).toBe(0);
        });
    });

    describe('ofFullDateTime', () => {
        it('should construct a year below one hundred without adding nineteen centuries', () => {
            setDefaultTimezone('UTC');
            const date = getYearMonthDayDateTime(99, 1, 2);

            expect(date.getGregorianCalendarYear()).toBe(99);
            expect(date.getGregorianCalendarMonth()).toBe(1);
            expect(date.getGregorianCalendarDay()).toBe(2);
        });
    });

    describe('now', () => {
        it('should capture the current instant and default timezone', () => {
            vi.useFakeTimers();
            vi.setSystemTime(new Date('2024-02-29T14:30:05.999Z'));
            setDefaultTimezone('Asia/Tokyo');

            try {
                const date = getCurrentDateTime();

                expect(date.getUnixTime()).toBe(1709217005);
                expect(date.getHour()).toBe(23);
                expect(date.set({ millisecond: 1000 }).getUnixTime()).toBe(1709217006);
            } finally {
                vi.useRealTimers();
            }
        });
    });

    describe('doFormat', () => {
        it('should keep unknown characters and truncate a short year', () => {
            const date = parseDateTimeFromUnixTime(1709217005).setTimezoneByUtcOffsetMinutes(0);

            expect(date.format('YY/M/D!', options)).toBe('24/2/29!');
        });
    });

    describe('getChineseDateInfo', () => {
        it('should reuse calendar information when reading multiple fields', () => {
            const date = parseDateTimeFromUnixTime(1707523200).setTimezoneByUtcOffsetMinutes(0);
            const chineseOptions = { ...options, calendarType: CalendarType.Chinese };

            expect(date.getLocalizedCalendarYear(chineseOptions)).toBe('二〇二四');
            expect(date.getLocalizedCalendarMonth(chineseOptions)).toBe('正月');
            expect(date.getLocalizedCalendarDay(chineseOptions)).toBe('初一');
        });
    });

    describe('getPersianDateInfo', () => {
        it('should retain the original calendar after creating a modified instance', () => {
            const date = parseDateTimeFromUnixTime(1710892800).setTimezoneByUtcOffsetMinutes(0);
            const persianOptions = { ...options, calendarType: CalendarType.Persian };

            expect(date.getLocalizedCalendarDay(persianOptions)).toBe('1');
            expect(date.add(1, 'days').getLocalizedCalendarDay(persianOptions)).toBe('2');
            expect(date.getLocalizedCalendarDay(persianOptions)).toBe('1');
        });
    });

    describe('isGregorianCalendarYearFirstTime', () => {
        it('should recognize a complete calendar range', () => {
            setDefaultTimezone('UTC');
            const firstTime = Date.parse('2024-01-01T00:00:00Z') / 1000;
            const lastTime = Date.parse('2024-12-31T23:59:59Z') / 1000;

            expect(isDateRangeMatchFullYears(firstTime, lastTime)).toBe(true);
        });

        it('should reject a range missing the boundary second', () => {
            setDefaultTimezone('UTC');
            const firstTime = Date.parse('2024-01-01T00:00:00Z') / 1000;
            const lastTime = Date.parse('2024-12-31T23:59:59Z') / 1000;

            expect(isDateRangeMatchFullYears(firstTime + 1, lastTime)).toBe(false);
        });
    });

    describe('isGregorianCalendarYearLastTime', () => {
        it('should reject a range missing the boundary second', () => {
            setDefaultTimezone('UTC');
            const firstTime = Date.parse('2024-01-01T00:00:00Z') / 1000;
            const lastTime = Date.parse('2024-12-31T23:59:59Z') / 1000;

            expect(isDateRangeMatchFullYears(firstTime, lastTime - 1)).toBe(false);
        });
    });

    describe('isGregorianCalendarMonthFirstTime', () => {
        it('should recognize a complete calendar range', () => {
            setDefaultTimezone('UTC');
            const firstTime = Date.parse('2024-02-01T00:00:00Z') / 1000;
            const lastTime = Date.parse('2024-02-29T23:59:59Z') / 1000;

            expect(isDateRangeMatchFullMonths(firstTime, lastTime)).toBe(true);
        });

        it('should reject a range missing the boundary second', () => {
            setDefaultTimezone('UTC');
            const firstTime = Date.parse('2024-02-01T00:00:00Z') / 1000;
            const lastTime = Date.parse('2024-02-29T23:59:59Z') / 1000;

            expect(isDateRangeMatchFullMonths(firstTime + 1, lastTime)).toBe(false);
        });
    });

    describe('isGregorianCalendarMonthLastTime', () => {
        it('should reject a range missing the boundary second', () => {
            setDefaultTimezone('UTC');
            const firstTime = Date.parse('2024-02-01T00:00:00Z') / 1000;
            const lastTime = Date.parse('2024-02-29T23:59:59Z') / 1000;

            expect(isDateRangeMatchFullMonths(firstTime, lastTime - 1)).toBe(false);
        });
    });

    describe('parseTokens', () => {
        it('should match adjacent tokens', () => {
            setDefaultTimezone('UTC');
            const date = parseDateTimeFromString('20240229', 'YYYYMMDD', options);

            expect(date?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-02-29');
        });
    });

    describe('parseTokenText', () => {
        it('should match a supplied month name', () => {
            setDefaultTimezone('UTC');
            const date = parseDateTimeFromString('2024 February 29', 'YYYY MMMM DD', options);

            expect(date?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-02-29');
        });
    });

    describe('parseNumericToken', () => {
        it('should use the short year pivot', () => {
            setDefaultTimezone('UTC');
            const date = parseDateTimeFromString('69-01-02', 'YY-MM-DD', options);

            expect(date?.getGregorianCalendarYearDashMonthDashDay()).toBe('1969-01-02');
        });
    });

    describe('parseTimezoneText', () => {
        it('should read a compact timezone offset', () => {
            setDefaultTimezone('UTC');
            const date = parseDateTimeFromString('2024-02-29+0545', 'YYYY-MM-DDZ', options);

            expect(date?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-02-29');
        });
    });

    describe('parseDigitText', () => {
        it('should read unpadded single digits', () => {
            setDefaultTimezone('UTC');
            const date = parseDateTimeFromString('2024-2-9', 'YYYY-M-D', options);

            expect(date?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-02-09');
        });
    });
});

describe('setDefaultTimezone', () => {
    afterEach(() => {
        setDefaultTimezone();
    });

    it('should apply a changed default timezone only to new instances', () => {
        setDefaultTimezone('Asia/Shanghai');
        const original = parseDateTimeFromUnixTime(0);
        setDefaultTimezone('America/New_York');
        const actual = parseDateTimeFromUnixTime(0);

        expect(original.getHour()).toBe(8);
        expect(original.getTimezoneUtcOffsetMinutes()).toBe(480);
        expect(actual.getHour()).toBe(19);
        expect(actual.getTimezoneUtcOffsetMinutes()).toBe(-300);
        expect(original.add(1, 'days').getHour()).toBe(8);
    });

    it('should restore the browser timezone when an invalid default is requested', () => {
        const logError = vi.spyOn(console, 'error').mockImplementation(() => {});
        setDefaultTimezone('Asia/Shanghai');

        try {
            setDefaultTimezone('Invalid/Timezone');
            const actual = parseDateTimeFromUnixTime(0);

            expect(actual.getTimezoneUtcOffsetMinutes()).toBe(0 - new Date(0).getTimezoneOffset());
            expect(logError).toHaveBeenCalledOnce();
        } finally {
            logError.mockRestore();
        }
    });

    it('should restore the browser timezone when the default is cleared', () => {
        setDefaultTimezone('Asia/Shanghai');
        setDefaultTimezone();
        const actual = parseDateTimeFromUnixTime(0);
        const expected = new Date(0);

        expect(actual.getHour()).toBe(expected.getHours());
        expect(actual.getTimezoneUtcOffsetMinutes()).toBe(0 - expected.getTimezoneOffset());
    });
});

describe('getAllowedGregorianYearRange', () => {
    beforeEach(() => {
        vi.useFakeTimers();
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('should start at 2000 and end five years after the current year', () => {
        vi.setSystemTime(new Date(2024, 5, 15, 12, 0, 0));

        expect(getAllowedGregorianYearRange()).toEqual([2000, 2029]);
    });

    it('should keep the same range until the last second of the year', () => {
        vi.setSystemTime(new Date(2024, 11, 31, 23, 59, 59));

        expect(getAllowedGregorianYearRange()).toEqual([2000, 2029]);
    });

    it('should advance the end year at the start of a new year', () => {
        vi.setSystemTime(new Date(2025, 0, 1, 0, 0, 0));

        expect(getAllowedGregorianYearRange()).toEqual([2000, 2030]);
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

describe('getYear0BasedMonthObjectFromUnixTime', () => {
    it('should return January 1970 for a local date near the Unix epoch', () => {
        const unixTime = new Date(1970, 0, 1, 12, 0, 0).getTime() / 1000;

        expect(getYear0BasedMonthObjectFromUnixTime(unixTime)).toEqual({ year: 1970, month0base: 0 });
    });

    it('should return December 1969 for a negative Unix time', () => {
        const unixTime = new Date(1969, 11, 30, 12, 0, 0).getTime() / 1000;

        expect(getYear0BasedMonthObjectFromUnixTime(unixTime)).toEqual({ year: 1969, month0base: 11 });
    });

    it('should return month zero at the start of a year', () => {
        const unixTime = new Date(2024, 0, 1, 0, 0, 0).getTime() / 1000;

        expect(getYear0BasedMonthObjectFromUnixTime(unixTime)).toEqual({ year: 2024, month0base: 0 });
    });

    it('should return month eleven at the end of a year', () => {
        const unixTime = new Date(2024, 11, 31, 23, 59, 59).getTime() / 1000;

        expect(getYear0BasedMonthObjectFromUnixTime(unixTime)).toEqual({ year: 2024, month0base: 11 });
    });

    it('should return month one for a leap day', () => {
        const unixTime = new Date(2024, 1, 29, 12, 0, 0).getTime() / 1000;

        expect(getYear0BasedMonthObjectFromUnixTime(unixTime)).toEqual({ year: 2024, month0base: 1 });
    });
});

describe('isUnixTimeYearMonthDayEquals', () => {
    it('should return true for identical Unix times including zero', () => {
        expect(isUnixTimeYearMonthDayEquals(0, 0)).toBe(true);
    });

    it('should ignore hours, minutes and seconds within the same local day', () => {
        const unixTime1 = new Date(2024, 5, 15, 0, 0, 0).getTime() / 1000;
        const unixTime2 = new Date(2024, 5, 15, 23, 59, 59).getTime() / 1000;

        expect(isUnixTimeYearMonthDayEquals(unixTime1, unixTime2)).toBe(true);
    });

    it('should return false for different years with the same month and day', () => {
        const unixTime1 = new Date(2023, 5, 15, 12, 0, 0).getTime() / 1000;
        const unixTime2 = new Date(2024, 5, 15, 12, 0, 0).getTime() / 1000;

        expect(isUnixTimeYearMonthDayEquals(unixTime1, unixTime2)).toBe(false);
    });

    it('should return false for different months with the same year and day', () => {
        const unixTime1 = new Date(2024, 5, 15, 12, 0, 0).getTime() / 1000;
        const unixTime2 = new Date(2024, 6, 15, 12, 0, 0).getTime() / 1000;

        expect(isUnixTimeYearMonthDayEquals(unixTime1, unixTime2)).toBe(false);
    });

    it('should return false for different days in the same month', () => {
        const unixTime1 = new Date(2024, 5, 15, 12, 0, 0).getTime() / 1000;
        const unixTime2 = new Date(2024, 5, 16, 12, 0, 0).getTime() / 1000;

        expect(isUnixTimeYearMonthDayEquals(unixTime1, unixTime2)).toBe(false);
    });

    it('should return false across midnight at the end of a leap day', () => {
        const unixTime1 = new Date(2024, 1, 29, 23, 59, 59).getTime() / 1000;
        const unixTime2 = new Date(2024, 2, 1, 0, 0, 0).getTime() / 1000;

        expect(isUnixTimeYearMonthDayEquals(unixTime1, unixTime2)).toBe(false);
    });

    it('should return false across midnight at the end of a year', () => {
        const unixTime1 = new Date(2024, 11, 31, 23, 59, 59).getTime() / 1000;
        const unixTime2 = new Date(2025, 0, 1, 0, 0, 0).getTime() / 1000;

        expect(isUnixTimeYearMonthDayEquals(unixTime1, unixTime2)).toBe(false);
    });
});

describe('isUnixTimeYearMonthDayHourEquals', () => {
    it('should return true for identical Unix times including zero', () => {
        expect(isUnixTimeYearMonthDayHourEquals(0, 0)).toBe(true);
    });

    it('should ignore minutes and seconds within the same local hour', () => {
        const unixTime1 = new Date(2024, 5, 15, 12, 0, 0).getTime() / 1000;
        const unixTime2 = new Date(2024, 5, 15, 12, 59, 59).getTime() / 1000;

        expect(isUnixTimeYearMonthDayHourEquals(unixTime1, unixTime2)).toBe(true);
    });

    it('should return false for different years with the same month, day and hour', () => {
        const unixTime1 = new Date(2023, 5, 15, 12, 0, 0).getTime() / 1000;
        const unixTime2 = new Date(2024, 5, 15, 12, 0, 0).getTime() / 1000;

        expect(isUnixTimeYearMonthDayHourEquals(unixTime1, unixTime2)).toBe(false);
    });

    it('should return false for different months with the same year, day and hour', () => {
        const unixTime1 = new Date(2024, 5, 15, 12, 0, 0).getTime() / 1000;
        const unixTime2 = new Date(2024, 6, 15, 12, 0, 0).getTime() / 1000;

        expect(isUnixTimeYearMonthDayHourEquals(unixTime1, unixTime2)).toBe(false);
    });

    it('should return false for different days with the same year, month and hour', () => {
        const unixTime1 = new Date(2024, 5, 15, 12, 0, 0).getTime() / 1000;
        const unixTime2 = new Date(2024, 5, 16, 12, 0, 0).getTime() / 1000;

        expect(isUnixTimeYearMonthDayHourEquals(unixTime1, unixTime2)).toBe(false);
    });

    it('should return false across an hour boundary on the same local day', () => {
        const unixTime1 = new Date(2024, 5, 15, 12, 59, 59).getTime() / 1000;
        const unixTime2 = new Date(2024, 5, 15, 13, 0, 0).getTime() / 1000;

        expect(isUnixTimeYearMonthDayHourEquals(unixTime1, unixTime2)).toBe(false);
    });

    it('should return false across midnight at the end of a leap day', () => {
        const unixTime1 = new Date(2024, 1, 29, 23, 59, 59).getTime() / 1000;
        const unixTime2 = new Date(2024, 2, 1, 0, 0, 0).getTime() / 1000;

        expect(isUnixTimeYearMonthDayHourEquals(unixTime1, unixTime2)).toBe(false);
    });

    it('should return false across midnight at the end of a year', () => {
        const unixTime1 = new Date(2024, 11, 31, 23, 59, 59).getTime() / 1000;
        const unixTime2 = new Date(2025, 0, 1, 0, 0, 0).getTime() / 1000;

        expect(isUnixTimeYearMonthDayHourEquals(unixTime1, unixTime2)).toBe(false);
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

describe('getTimezoneOffsetMinutes', () => {
    afterEach(() => {
        setDefaultTimezone();
    });

    it('should calculate named timezone offsets for the requested instant', () => {
        expect(getTimezoneOffsetMinutes(1704067200, 'America/New_York')).toBe(-300);
        expect(getTimezoneOffsetMinutes(1719792000, 'America/New_York')).toBe(-240);
    });

    it('should use the configured default when no timezone is specified', () => {
        setDefaultTimezone('Asia/Kathmandu');

        expect(getTimezoneOffsetMinutes(1704067200)).toBe(345);
    });
});

describe('getSameDateTimeWithCurrentTimezone', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date('2030-01-31T13:24:35.678Z'));
    });

    afterEach(() => {
        setDefaultTimezone();
        vi.useRealTimers();
    });

    it('should preserve the source wall time in the configured timezone without changing the source', () => {
        setDefaultTimezone('Asia/Kathmandu');
        const original = parseDateTimeFromUnixTime(Date.parse('2024-02-29T14:30:05.999+09:00') / 1000).setTimezoneByUtcOffsetMinutes(540);
        const actual = getSameDateTimeWithCurrentTimezone(original);

        expect(actual.getUnixTime()).toBe(Date.parse('2024-02-29T14:30:05+05:45') / 1000);
        expect(actual.getTimezoneUtcOffsetMinutes()).toBe(345);
        expect(original.getUnixTime()).toBe(Date.parse('2024-02-29T14:30:05+09:00') / 1000);
        expect(original.getTimezoneUtcOffsetMinutes()).toBe(540);
    });

    it('should use the summer offset of the copied date instead of the current winter offset', () => {
        setDefaultTimezone('America/New_York');
        const original = parseDateTimeFromUnixTime(Date.parse('2024-07-01T00:30:45Z') / 1000).setTimezoneByUtcOffsetMinutes(0);
        const actual = getSameDateTimeWithCurrentTimezone(original);

        expect(actual.getUnixTime()).toBe(Date.parse('2024-07-01T00:30:45-04:00') / 1000);
        expect(actual.getTimezoneUtcOffsetMinutes()).toBe(-240);
    });

    it('should use the winter offset of the copied date instead of the current summer offset', () => {
        vi.setSystemTime(new Date('2030-07-31T13:24:35.678Z'));
        setDefaultTimezone('America/New_York');
        const original = parseDateTimeFromUnixTime(Date.parse('2024-01-01T23:30:45Z') / 1000).setTimezoneByUtcOffsetMinutes(0);
        const actual = getSameDateTimeWithCurrentTimezone(original);

        expect(actual.getUnixTime()).toBe(Date.parse('2024-01-01T23:30:45-05:00') / 1000);
        expect(actual.getTimezoneUtcOffsetMinutes()).toBe(-300);
    });
});

describe('getSameDateTimeWithBrowserTimezone', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date('2030-01-31T13:24:35.678Z'));
        setDefaultTimezone('Asia/Shanghai');
        const originalDateTimeFormat = Intl.DateTimeFormat;
        vi.spyOn(Intl, 'DateTimeFormat').mockImplementation(function (locales, options) {
            return new originalDateTimeFormat(locales, { ...options, timeZone: options?.timeZone ?? 'America/New_York' });
        });
    });

    afterEach(() => {
        vi.restoreAllMocks();
        setDefaultTimezone();
        vi.useRealTimers();
    });

    it('should preserve the source wall time in the browser timezone instead of the configured timezone', () => {
        const original = parseDateTimeFromUnixTime(Date.parse('2024-02-29T14:30:05.999+09:00') / 1000).setTimezoneByUtcOffsetMinutes(540);
        const actual = getSameDateTimeWithBrowserTimezone(original);

        expect(actual.getUnixTime()).toBe(Date.parse('2024-02-29T14:30:05-05:00') / 1000);
        expect(actual.getTimezoneUtcOffsetMinutes()).toBe(-300);
        expect(original.getUnixTime()).toBe(Date.parse('2024-02-29T14:30:05+09:00') / 1000);
        expect(original.getTimezoneUtcOffsetMinutes()).toBe(540);
    });

    it('should use the browser summer offset for the copied date', () => {
        const original = parseDateTimeFromUnixTime(Date.parse('2024-07-01T00:30:45Z') / 1000).setTimezoneByUtcOffsetMinutes(0);
        const actual = getSameDateTimeWithBrowserTimezone(original);

        expect(actual.getUnixTime()).toBe(Date.parse('2024-07-01T00:30:45-04:00') / 1000);
        expect(actual.getTimezoneUtcOffsetMinutes()).toBe(-240);
    });

    it('should use the browser winter offset even when the current date is in summer', () => {
        vi.setSystemTime(new Date('2030-07-31T13:24:35.678Z'));
        const original = parseDateTimeFromUnixTime(Date.parse('2024-01-01T23:30:45Z') / 1000).setTimezoneByUtcOffsetMinutes(0);
        const actual = getSameDateTimeWithBrowserTimezone(original);

        expect(actual.getUnixTime()).toBe(Date.parse('2024-01-01T23:30:45-05:00') / 1000);
        expect(actual.getTimezoneUtcOffsetMinutes()).toBe(-300);
    });
});

describe('getSameDateTimeWithTimezoneOffset', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date('2030-01-31T13:24:35.678Z'));
        setDefaultTimezone('America/New_York');
    });

    afterEach(() => {
        setDefaultTimezone();
        vi.useRealTimers();
    });

    it('should preserve the source wall time with a positive fractional-hour offset without changing the source', () => {
        const original = parseDateTimeFromUnixTime(Date.parse('2024-02-29T14:30:05.999+09:00') / 1000).setTimezoneByUtcOffsetMinutes(540);
        const actual = getSameDateTimeWithTimezoneOffset(original, 345);

        expect(actual.getUnixTime()).toBe(Date.parse('2024-02-29T14:30:05+05:45') / 1000);
        expect(actual.getTimezoneUtcOffsetMinutes()).toBe(345);
        expect(original.getUnixTime()).toBe(Date.parse('2024-02-29T14:30:05+09:00') / 1000);
        expect(original.getTimezoneUtcOffsetMinutes()).toBe(540);
    });

    it('should preserve the source wall time with a negative offset across a UTC year boundary', () => {
        const original = parseDateTimeFromUnixTime(Date.parse('2024-12-31T23:30:45Z') / 1000).setTimezoneByUtcOffsetMinutes(0);
        const actual = getSameDateTimeWithTimezoneOffset(original, -210);

        expect(actual.getUnixTime()).toBe(Date.parse('2024-12-31T23:30:45-03:30') / 1000);
        expect(actual.getTimezoneUtcOffsetMinutes()).toBe(-210);
    });

    it('should use a zero offset instead of the configured timezone', () => {
        const original = parseDateTimeFromUnixTime(Date.parse('2024-01-01T00:30:45+09:00') / 1000).setTimezoneByUtcOffsetMinutes(540);
        const actual = getSameDateTimeWithTimezoneOffset(original, 0);

        expect(actual.getUnixTime()).toBe(Date.parse('2024-01-01T00:30:45Z') / 1000);
        expect(actual.getTimezoneUtcOffsetMinutes()).toBe(0);
    });

    it('should keep the requested fixed offset during daylight saving time', () => {
        const original = parseDateTimeFromUnixTime(Date.parse('2024-07-01T00:30:45Z') / 1000).setTimezoneByUtcOffsetMinutes(0);
        const actual = getSameDateTimeWithTimezoneOffset(original, -300);

        expect(actual.getUnixTime()).toBe(Date.parse('2024-07-01T00:30:45-05:00') / 1000);
        expect(actual.getTimezoneUtcOffsetMinutes()).toBe(-300);
    });
});

describe('formatDateTimeToParts', () => {
    const options: DateTimeFormatOptions = {
        numeralSystem: NumeralSystem.WesternArabicNumerals,
        calendarType: CalendarType.Gregorian,
        localeData: englishLocaleData,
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

describe('Gregorian calendar date formatting', () => {
    const options: DateTimeFormatOptions = {
        numeralSystem: NumeralSystem.WesternArabicNumerals,
        calendarType: CalendarType.Gregorian,
        localeData: englishLocaleData,
        chineseCalendarLocaleData: chineseCalendarLocaleData,
        persianCalendarLocaleData: persianCalendarLocaleData
    };

    describe('formatGregorianCalendarYearDashMonthDashDay', () => {
        it('should pad a single digit month and day', () => {
            expect(formatGregorianCalendarYearDashMonthDashDay('2024-03-05', 'YYYY-MM-DD', options)).toBe('2024-03-05');
        });

        it('should support reordered date fields without padding', () => {
            expect(formatGregorianCalendarYearDashMonthDashDay('2024-03-05', 'D/M/YYYY', options)).toBe('5/3/2024');
        });

        it('should format the last day of a year with a short year', () => {
            expect(formatGregorianCalendarYearDashMonthDashDay('2024-12-31', 'YY-MM-DD', options)).toBe('24-12-31');
        });

        it('should format a leap day with a textual month and weekday', () => {
            expect(formatGregorianCalendarYearDashMonthDashDay('2024-02-29', 'dddd, D MMMM YYYY', options)).toBe('Thursday, 29 February 2024');
        });

        it('should convert a Gregorian date to the Buddhist calendar', () => {
            expect(formatGregorianCalendarYearDashMonthDashDay('2024-03-05', 'YYYY-MM-DD', { ...options, calendarType: CalendarType.Buddhist })).toBe('2567-03-05');
        });

        it('should convert a Gregorian date to the Persian calendar', () => {
            expect(formatGregorianCalendarYearDashMonthDashDay('2024-03-20', 'YYYY-MM-DD', { ...options, calendarType: CalendarType.Persian })).toBe('1403-01-01');
        });

        it('should format localized digits', () => {
            expect(formatGregorianCalendarYearDashMonthDashDay('2024-03-05', 'YYYY-MM-DD', { ...options, numeralSystem: NumeralSystem.PersianDigits })).toBe('۲۰۲۴-۰۳-۰۵');
        });

        it('should return an empty string for an empty format', () => {
            expect(formatGregorianCalendarYearDashMonthDashDay('2024-03-05', '', options)).toBe('');
        });
    });

    describe('formatGregorianCalendarMonthDashDay', () => {
        beforeEach(() => {
            vi.useFakeTimers();
            vi.setSystemTime(new Date(2024, 5, 15, 12, 0, 0));
        });

        afterEach(() => {
            vi.useRealTimers();
        });

        it('should pad a single digit month and day', () => {
            expect(formatGregorianCalendarMonthDashDay('03-05', 'MM-DD', options)).toBe('03-05');
        });

        it('should support reordered date fields without padding', () => {
            expect(formatGregorianCalendarMonthDashDay('03-05', 'D/M', options)).toBe('5/3');
        });

        it('should format the last day of a year', () => {
            expect(formatGregorianCalendarMonthDashDay('12-31', 'MM-DD', options)).toBe('12-31');
        });

        it('should format a leap day in the current leap year', () => {
            expect(formatGregorianCalendarMonthDashDay('02-29', 'MMMM D', options)).toBe('February 29');
        });

        it('should use the current year for a format containing a year', () => {
            expect(formatGregorianCalendarMonthDashDay('03-05', 'YYYY-MM-DD', options)).toBe('2024-03-05');
        });

        it('should format an abbreviated month name', () => {
            expect(formatGregorianCalendarMonthDashDay('03-05', 'MMM D', options)).toBe('Mar 5');
        });

        it('should format localized digits', () => {
            expect(formatGregorianCalendarMonthDashDay('03-05', 'MM-DD', { ...options, numeralSystem: NumeralSystem.PersianDigits })).toBe('۰۳-۰۵');
        });

        it('should return an empty string for an empty format', () => {
            expect(formatGregorianCalendarMonthDashDay('03-05', '', options)).toBe('');
        });
    });
});

describe('parseDateTimeFromKnownDateTimeFormat', () => {
    const options: DateTimeFormatOptions = {
        numeralSystem: NumeralSystem.WesternArabicNumerals,
        calendarType: CalendarType.Gregorian,
        localeData: englishLocaleData,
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
        localeData: englishLocaleData,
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
        const localeData: DateTimeLocaleData = { ...options.localeData, months: options.localeData.months, monthsShort: options.localeData.monthsShort, weekdays: options.localeData.weekdays, weekdaysShort: options.localeData.weekdaysShort, weekdaysMin: options.localeData.weekdaysMin, meridiem: ['上午', '下午'] };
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

    it('should match brackets as literal characters', () => {
        const date = parseDateTimeFromString('2024-02-29 [at] 14:30:05', 'YYYY-MM-DD [at] HH:mm:ss', options);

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
        localeData: englishLocaleData,
        chineseCalendarLocaleData: chineseCalendarLocaleData,
        persianCalendarLocaleData: persianCalendarLocaleData
    };

    beforeEach(() => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date('2024-05-15T12:00:00Z'));
        setDefaultTimezone('UTC');
    });

    afterEach(() => {
        setDefaultTimezone();
        vi.useRealTimers();
    });

    it('should reject an empty input', () => {
        expect(parseDateTimeFromString('', 'YYYY-MM-DD', options)).toBeUndefined();
    });

    it('should reject an empty format', () => {
        expect(parseDateTimeFromString('', '', options)).toBeUndefined();
    });

    it('should reject a format without parsed tokens', () => {
        expect(parseDateTimeFromString('xyz', 'xyz', options)).toBeUndefined();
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

    it('should parse localized AM with date and time literals', () => {
        const localeData = Object.create(options.localeData);
        localeData.meridiem = ['上午', '下午'];
        const actual = parseDateTimeFromString('2024年2月29日 上午 12时5分', 'YYYY年M月D日 A h时m分', { ...options, localeData: localeData });

        expect(actual?.getGregorianCalendarYear()).toBe(2024);
        expect(actual?.getGregorianCalendarMonth()).toBe(2);
        expect(actual?.getGregorianCalendarDay()).toBe(29);
        expect(actual?.getHour()).toBe(0);
        expect(actual?.getMinute()).toBe(5);
        expect(actual?.getSecond()).toBe(0);
        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(0);
    });

    it('should parse localized PM with date and time literals', () => {
        const localeData = Object.create(options.localeData);
        localeData.meridiem = ['上午', '下午'];
        const actual = parseDateTimeFromString('2024年2月29日 下午 3时5分', 'YYYY年M月D日 A h时m分', { ...options, localeData: localeData });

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
        localeData.meridiem = ['上午', '下午'];
        const actual = parseDateTimeFromString('2024-02-29 上午 9:00', 'YYYY-MM-DD A h:mm', { ...options, localeData: localeData });

        expect(actual?.getHour()).toBe(9);
        expect(actual?.getMinute()).toBe(0);
    });

    it('should parse a configured Chinese afternoon', () => {
        const localeData = Object.create(options.localeData);
        localeData.meridiem = ['上午', '下午'];
        const actual = parseDateTimeFromString('2024-02-29 下午 3:00', 'YYYY-MM-DD A h:mm', { ...options, localeData: localeData });

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-02-29');
        expect(actual?.getHour()).toBe(15);
        expect(actual?.getMinute()).toBe(0);
    });

    it('should reject noon outside the configured Chinese meridiems', () => {
        const localeData = Object.create(options.localeData);
        localeData.meridiem = ['上午', '下午'];
        expect(parseDateTimeFromString('2024-02-29 中午 11:30', 'YYYY-MM-DD A h:mm', { ...options, localeData: localeData })).toBeUndefined();
    });

    it('should reject evening outside the configured Chinese meridiems', () => {
        const localeData = Object.create(options.localeData);
        localeData.meridiem = ['上午', '下午'];
        expect(parseDateTimeFromString('2024-02-29 晚上 9:00', 'YYYY-MM-DD A h:mm', { ...options, localeData: localeData })).toBeUndefined();
    });

    it('should reject dawn outside the configured Chinese meridiems', () => {
        const localeData = Object.create(options.localeData);
        localeData.meridiem = ['上午', '下午'];
        expect(parseDateTimeFromString('2024-02-29 凌晨 3:00', 'YYYY-MM-DD A h:mm', { ...options, localeData: localeData })).toBeUndefined();
    });

    it('should reject early morning outside the configured Chinese meridiems', () => {
        const localeData = Object.create(options.localeData);
        localeData.meridiem = ['上午', '下午'];
        expect(parseDateTimeFromString('2024-02-29 早上 6:00', 'YYYY-MM-DD A h:mm', { ...options, localeData: localeData })).toBeUndefined();
    });

    it('should reject English PM outside the configured Chinese meridiems', () => {
        const localeData = Object.create(options.localeData);
        localeData.meridiem = ['上午', '下午'];

        expect(parseDateTimeFromString('2024-02-29 02:30 PM', 'YYYY-MM-DD hh:mm A', { ...options, localeData: localeData })).toBeUndefined();
    });

    it('should reject English AM outside the configured Chinese meridiems', () => {
        const localeData = Object.create(options.localeData);
        localeData.meridiem = ['上午', '下午'];

        expect(parseDateTimeFromString('2024-02-29 02:30 AM', 'YYYY-MM-DD hh:mm A', { ...options, localeData: localeData })).toBeUndefined();
    });

    it('should accept a dotted meridiem when explicitly configured', () => {
        const localeData = Object.create(options.localeData);
        localeData.meridiem = ['A.M.', 'P.M.'];
        const actual = parseDateTimeFromString('2024-02-29 02:30 p.m.', 'YYYY-MM-DD hh:mm A', { ...options, localeData: localeData });

        expect(actual?.getHour()).toBe(14);
        expect(actual?.getMinute()).toBe(30);
    });

    it('should reject an undotted meridiem when only dotted names are configured', () => {
        const localeData = Object.create(options.localeData);
        localeData.meridiem = ['A.M.', 'P.M.'];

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
        localeData.months = 'января_февраля_марта_апреля_мая_июня_июля_августа_сентября_октября_ноября_декабря'.split('_');
        const actual = parseDateTimeFromString('5 марта 2024', 'D MMMM YYYY', { ...options, localeData: localeData });

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-03-05');
    });

    it('should reject a Russian month variant missing from the locale', () => {
        const localeData = Object.create(options.localeData);
        localeData.months = 'января_февраля_марта_апреля_мая_июня_июля_августа_сентября_октября_ноября_декабря'.split('_');

        expect(parseDateTimeFromString('5 март 2024', 'D MMMM YYYY', { ...options, localeData: localeData })).toBeUndefined();
    });

    it('should parse a Dutch short month explicitly defined in the locale', () => {
        const localeData = Object.create(options.localeData);
        localeData.monthsShort = 'jan_feb_mrt_apr_mei_jun_jul_aug_sep_okt_nov_dec'.split('_');
        const actual = parseDateTimeFromString('2024-jan-05', 'YYYY-MMM-DD', { ...options, localeData: localeData });

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-01-05');
    });

    it('should reject a dotted Dutch month missing from the locale', () => {
        const localeData = Object.create(options.localeData);
        localeData.monthsShort = 'jan_feb_mrt_apr_mei_jun_jul_aug_sep_okt_nov_dec'.split('_');

        expect(parseDateTimeFromString('2024-jan.-05', 'YYYY-MMM-DD', { ...options, localeData: localeData })).toBeUndefined();
    });

    it('should reject a month name from another locale', () => {
        const localeData = Object.create(options.localeData);
        localeData.months = 'января_февраля_марта_апреля_мая_июня_июля_августа_сентября_октября_ноября_декабря'.split('_');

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
        localeData.weekdaysShort = '周日_周一_周二_周三_周四_周五_周六'.split('_');
        const actual = parseDateTimeFromString('2024-02-29 周四', 'YYYY-MM-DD ddd', { ...options, localeData: localeData });

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-02-29');
    });

    it('should reject an unconfigured weekday alias', () => {
        const localeData = Object.create(options.localeData);
        localeData.weekdaysShort = '周日_周一_周二_周三_周四_周五_周六'.split('_');

        expect(parseDateTimeFromString('2024-02-29 Thu', 'YYYY-MM-DD ddd', { ...options, localeData: localeData })).toBeUndefined();
    });

    it('should round trip tokens inside literal brackets', () => {
        const date = parseDateTimeFromUnixTime(toUnixTime('2024-02-29 00:00:00', 'UTC'));
        const format = 'YYYY-MM-DD [MM]';
        const formatted = date.format(format, options);
        const actual = parseDateTimeFromString(formatted, format, options);

        expect(formatted).toBe('2024-02-29 [02]');
        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-02-29');
    });

    it('should reject bracket escaped token characters', () => {
        expect(parseDateTimeFromString('2024-02-29 MM', 'YYYY-MM-DD [MM]', options)).toBeUndefined();
    });

    it('should parse a trailing backslash as literal text', () => {
        const actual = parseDateTimeFromString('2024\\', 'YYYY\\', options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-01-01');
    });

    it('should reject backslash escaped token characters', () => {
        expect(parseDateTimeFromString('2024-02-29 M', 'YYYY-MM-DD \\M', options)).toBeUndefined();
    });

    it('should reject a literal with the wrong case', () => {
        expect(parseDateTimeFromString('2024-02-29t14:30:05', 'YYYY-MM-DDTHH:mm:ss', options)).toBeUndefined();
    });

    it('should reject leading whitespace', () => {
        expect(parseDateTimeFromString(' 2024-02-29', 'YYYY-MM-DD', options)).toBeUndefined();
    });

    it('should reject trailing whitespace', () => {
        expect(parseDateTimeFromString('2024-02-29 ', 'YYYY-MM-DD', options)).toBeUndefined();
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
        setDefaultTimezone('America/New_York');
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

    it('should default a time to today in the default timezone', () => {
        vi.setSystemTime(new Date('2024-01-01T23:30:00Z'));
        setDefaultTimezone('Asia/Shanghai');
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
        setDefaultTimezone('Asia/Shanghai');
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
        setDefaultTimezone('America/New_York');
        const actual = parseDateTimeFromString('01:00Z', 'HH:mmZ', options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2023-12-31');
        expect(actual?.getHour()).toBe(1);
        expect(actual?.getMinute()).toBe(0);
        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(0);
        expect(actual?.getUnixTime()).toBe(1703984400);
    });

    it('should default to the current date in the default timezone with a positive explicit offset', () => {
        vi.setSystemTime(new Date('2024-01-01T23:30:45Z'));
        setDefaultTimezone('America/New_York');
        const actual = parseDateTimeFromString('01:00+12:00', 'HH:mmZ', options);

        expect(actual?.getGregorianCalendarYearDashMonthDashDay()).toBe('2024-01-01');
        expect(actual?.getHour()).toBe(1);
        expect(actual?.getSecond()).toBe(0);
        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(720);
    });

    it('should default to the current date in the default timezone with a negative explicit offset', () => {
        vi.setSystemTime(new Date('2024-01-01T00:30:45Z'));
        setDefaultTimezone('Asia/Shanghai');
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
        setDefaultTimezone('America/New_York');
        const actual = parseDateTimeFromString('2024-03-10 01:59:59', 'YYYY-MM-DD HH:mm:ss', options);

        expect(actual?.getHour()).toBe(1);
        expect(actual?.getMinute()).toBe(59);
        expect(actual?.getSecond()).toBe(59);
        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(-300);
    });

    it('should advance the first second of a daylight saving gap', () => {
        setDefaultTimezone('America/New_York');
        const actual = parseDateTimeFromString('2024-03-10 02:00:00', 'YYYY-MM-DD HH:mm:ss', options);

        expect(actual?.getHour()).toBe(3);
        expect(actual?.getMinute()).toBe(0);
        expect(actual?.getSecond()).toBe(0);
        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(-240);
    });

    it('should advance a nonexistent time past a daylight saving gap', () => {
        setDefaultTimezone('America/New_York');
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
        setDefaultTimezone('America/New_York');
        const actual = parseDateTimeFromString('2024-03-10 02:59:59', 'YYYY-MM-DD HH:mm:ss', options);

        expect(actual?.getHour()).toBe(3);
        expect(actual?.getMinute()).toBe(59);
        expect(actual?.getSecond()).toBe(59);
        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(-240);
    });

    it('should preserve the first second after a daylight saving gap', () => {
        setDefaultTimezone('America/New_York');
        const actual = parseDateTimeFromString('2024-03-10 03:00:00', 'YYYY-MM-DD HH:mm:ss', options);

        expect(actual?.getHour()).toBe(3);
        expect(actual?.getMinute()).toBe(0);
        expect(actual?.getSecond()).toBe(0);
        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(-240);
    });

    it('should preserve the last second before a repeated daylight saving hour', () => {
        setDefaultTimezone('America/New_York');
        const actual = parseDateTimeFromString('2024-11-03 00:59:59', 'YYYY-MM-DD HH:mm:ss', options);

        expect(actual?.getHour()).toBe(0);
        expect(actual?.getMinute()).toBe(59);
        expect(actual?.getSecond()).toBe(59);
        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(-240);
    });

    it('should use the earlier offset at the start of a repeated daylight saving hour', () => {
        setDefaultTimezone('America/New_York');
        const actual = parseDateTimeFromString('2024-11-03 01:00:00', 'YYYY-MM-DD HH:mm:ss', options);

        expect(actual?.getHour()).toBe(1);
        expect(actual?.getMinute()).toBe(0);
        expect(actual?.getSecond()).toBe(0);
        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(-240);
    });

    it('should use the earlier offset when parsing a repeated daylight saving time', () => {
        setDefaultTimezone('America/New_York');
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
        setDefaultTimezone('America/New_York');
        const actual = parseDateTimeFromString('2024-11-03 01:59:59', 'YYYY-MM-DD HH:mm:ss', options);

        expect(actual?.getHour()).toBe(1);
        expect(actual?.getMinute()).toBe(59);
        expect(actual?.getSecond()).toBe(59);
        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(-240);
    });

    it('should preserve the first second after a repeated daylight saving hour', () => {
        setDefaultTimezone('America/New_York');
        const actual = parseDateTimeFromString('2024-11-03 02:00:00', 'YYYY-MM-DD HH:mm:ss', options);

        expect(actual?.getHour()).toBe(2);
        expect(actual?.getMinute()).toBe(0);
        expect(actual?.getSecond()).toBe(0);
        expect(actual?.getTimezoneUtcOffsetMinutes()).toBe(-300);
    });

    it('should advance a skipped date in Apia to the following Saturday', () => {
        setDefaultTimezone('Pacific/Apia');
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

    it('should use the default date for a time without Persian date fields', () => {
        vi.setSystemTime(new Date('2024-01-01T02:00:00Z'));
        setDefaultTimezone('America/New_York');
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
        localeData.meridiem = ['上午', '下午'];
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
        localeData.meridiem = ['上午', '下午'];
        const localizedOptions = { ...options, localeData: localeData };
        const date = parseDateTimeFromUnixTime(toUnixTime('2024-02-29 12:05:06', 'UTC'));
        const format = 'YYYY年M月D日 A h时m分s秒';
        const formatted = date.format(format, localizedOptions);
        const actual = parseDateTimeFromString(formatted, format, localizedOptions);

        expect(formatted).toBe('2024年2月29日 下午 12时5分6秒');
        expect(actual?.getUnixTime()).toBe(date.getUnixTime());
    });

});

describe('getGregorianCalendarYearMonthDays', () => {
    it('should return 31 days for January', () => {
        expect(getGregorianCalendarYearMonthDays({ year: 2023, month1base: 1 })).toBe(31);
    });

    it('should return 28 days for February in a common year', () => {
        expect(getGregorianCalendarYearMonthDays({ year: 2023, month1base: 2 })).toBe(28);
    });

    it('should return 31 days for March', () => {
        expect(getGregorianCalendarYearMonthDays({ year: 2023, month1base: 3 })).toBe(31);
    });

    it('should return 30 days for April', () => {
        expect(getGregorianCalendarYearMonthDays({ year: 2023, month1base: 4 })).toBe(30);
    });

    it('should return 31 days for May', () => {
        expect(getGregorianCalendarYearMonthDays({ year: 2023, month1base: 5 })).toBe(31);
    });

    it('should return 30 days for June', () => {
        expect(getGregorianCalendarYearMonthDays({ year: 2023, month1base: 6 })).toBe(30);
    });

    it('should return 31 days for July', () => {
        expect(getGregorianCalendarYearMonthDays({ year: 2023, month1base: 7 })).toBe(31);
    });

    it('should return 31 days for August', () => {
        expect(getGregorianCalendarYearMonthDays({ year: 2023, month1base: 8 })).toBe(31);
    });

    it('should return 30 days for September', () => {
        expect(getGregorianCalendarYearMonthDays({ year: 2023, month1base: 9 })).toBe(30);
    });

    it('should return 31 days for October', () => {
        expect(getGregorianCalendarYearMonthDays({ year: 2023, month1base: 10 })).toBe(31);
    });

    it('should return 30 days for November', () => {
        expect(getGregorianCalendarYearMonthDays({ year: 2023, month1base: 11 })).toBe(30);
    });

    it('should return 31 days for December', () => {
        expect(getGregorianCalendarYearMonthDays({ year: 2023, month1base: 12 })).toBe(31);
    });

    it('should return 29 days for February in a leap year', () => {
        expect(getGregorianCalendarYearMonthDays({ year: 2024, month1base: 2 })).toBe(29);
    });

    it('should return 28 days for February in a century year not divisible by 400', () => {
        expect(getGregorianCalendarYearMonthDays({ year: 1900, month1base: 2 })).toBe(28);
    });

    it('should return 29 days for February in a century year divisible by 400', () => {
        expect(getGregorianCalendarYearMonthDays({ year: 2000, month1base: 2 })).toBe(29);
    });

    it('should return 28 days for February in a future common century year', () => {
        expect(getGregorianCalendarYearMonthDays({ year: 2100, month1base: 2 })).toBe(28);
    });
});

describe('getUnixTimeBeforeUnixTime', () => {
    it('should keep the Unix time unchanged for a zero amount', () => {
        expect(getUnixTimeBeforeUnixTime(1234567890, 0, 'days')).toBe(1234567890);
    });

    it('should subtract seconds across the Unix epoch', () => {
        expect(getUnixTimeBeforeUnixTime(0, 1, 'seconds')).toBe(-1);
    });

    it('should subtract minutes', () => {
        expect(getUnixTimeBeforeUnixTime(120, 2, 'minutes')).toBe(0);
    });

    it('should subtract hours', () => {
        expect(getUnixTimeBeforeUnixTime(7200, 2, 'hours')).toBe(0);
    });

    it('should add time for a negative amount', () => {
        expect(getUnixTimeBeforeUnixTime(0, -2, 'minutes')).toBe(120);
    });

    it('should subtract a day across a year boundary', () => {
        const unixTime = new Date(2024, 0, 1, 12, 30, 45).getTime() / 1000;
        const expected = new Date(2023, 11, 31, 12, 30, 45).getTime() / 1000;

        expect(getUnixTimeBeforeUnixTime(unixTime, 1, 'days')).toBe(expected);
    });

    it('should subtract a month across a year boundary', () => {
        const unixTime = new Date(2024, 0, 15, 12, 30, 45).getTime() / 1000;
        const expected = new Date(2023, 11, 15, 12, 30, 45).getTime() / 1000;

        expect(getUnixTimeBeforeUnixTime(unixTime, 1, 'months')).toBe(expected);
    });

    it('should clamp the day to the last day of the previous month', () => {
        const unixTime = new Date(2024, 2, 31, 12, 30, 45).getTime() / 1000;
        const expected = new Date(2024, 1, 29, 12, 30, 45).getTime() / 1000;

        expect(getUnixTimeBeforeUnixTime(unixTime, 1, 'months')).toBe(expected);
    });

    it('should subtract multiple years', () => {
        const unixTime = new Date(2024, 5, 15, 12, 30, 45).getTime() / 1000;
        const expected = new Date(2022, 5, 15, 12, 30, 45).getTime() / 1000;

        expect(getUnixTimeBeforeUnixTime(unixTime, 2, 'years')).toBe(expected);
    });

    it('should clamp a leap day when subtracting a year', () => {
        const unixTime = new Date(2024, 1, 29, 12, 30, 45).getTime() / 1000;
        const expected = new Date(2023, 1, 28, 12, 30, 45).getTime() / 1000;

        expect(getUnixTimeBeforeUnixTime(unixTime, 1, 'years')).toBe(expected);
    });
});

describe('getUnixTimeAfterUnixTime', () => {
    it('should keep the Unix time unchanged for a zero amount', () => {
        expect(getUnixTimeAfterUnixTime(1234567890, 0, 'days')).toBe(1234567890);
    });

    it('should add seconds across the Unix epoch', () => {
        expect(getUnixTimeAfterUnixTime(-1, 1, 'seconds')).toBe(0);
    });

    it('should add minutes', () => {
        expect(getUnixTimeAfterUnixTime(0, 2, 'minutes')).toBe(120);
    });

    it('should add hours', () => {
        expect(getUnixTimeAfterUnixTime(0, 2, 'hours')).toBe(7200);
    });

    it('should subtract time for a negative amount', () => {
        expect(getUnixTimeAfterUnixTime(120, -2, 'minutes')).toBe(0);
    });

    it('should add a day across a year boundary', () => {
        const unixTime = new Date(2023, 11, 31, 12, 30, 45).getTime() / 1000;
        const expected = new Date(2024, 0, 1, 12, 30, 45).getTime() / 1000;

        expect(getUnixTimeAfterUnixTime(unixTime, 1, 'days')).toBe(expected);
    });

    it('should add a month across a year boundary', () => {
        const unixTime = new Date(2023, 11, 15, 12, 30, 45).getTime() / 1000;
        const expected = new Date(2024, 0, 15, 12, 30, 45).getTime() / 1000;

        expect(getUnixTimeAfterUnixTime(unixTime, 1, 'months')).toBe(expected);
    });

    it('should clamp the day to the last day of the next month', () => {
        const unixTime = new Date(2024, 0, 31, 12, 30, 45).getTime() / 1000;
        const expected = new Date(2024, 1, 29, 12, 30, 45).getTime() / 1000;

        expect(getUnixTimeAfterUnixTime(unixTime, 1, 'months')).toBe(expected);
    });

    it('should add multiple years', () => {
        const unixTime = new Date(2024, 5, 15, 12, 30, 45).getTime() / 1000;
        const expected = new Date(2026, 5, 15, 12, 30, 45).getTime() / 1000;

        expect(getUnixTimeAfterUnixTime(unixTime, 2, 'years')).toBe(expected);
    });

    it('should clamp a leap day when adding a year', () => {
        const unixTime = new Date(2024, 1, 29, 12, 30, 45).getTime() / 1000;
        const expected = new Date(2025, 1, 28, 12, 30, 45).getTime() / 1000;

        expect(getUnixTimeAfterUnixTime(unixTime, 1, 'years')).toBe(expected);
    });
});

describe('getDayDifference', () => {
    beforeEach(() => {
        setDefaultTimezone('Asia/Shanghai');
    });

    afterEach(() => {
        setDefaultTimezone();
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
        setDefaultTimezone('America/New_York');

        expect(getDayDifference({ year: 2024, month: 3, day: 10 }, { year: 2024, month: 3, day: 11 })).toBe(1);
    });

    it('should preserve the default timezone when daylight saving time ends', () => {
        setDefaultTimezone('America/New_York');

        expect(getDayDifference({ year: 2024, month: 11, day: 3 }, { year: 2024, month: 11, day: 4 })).toBe(1);
    });

    it('should retain the existing truncated difference when daylight saving time skips midnight', () => {
        setDefaultTimezone('America/Santiago');

        expect(getDayDifference({ year: 2024, month: 9, day: 8 }, { year: 2024, month: 9, day: 9 })).toBe(0);
    });
});

describe('Calendar period boundaries', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date(2024, 1, 15, 13, 24, 35, 678));
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    describe('getTodayFirstUnixTime', () => {
        it('should return the boundary of the current local day', () => {
            expect(getTodayFirstUnixTime()).toBe(new Date(2024, 1, 15, 0, 0, 0).getTime() / 1000);
        });

        it('should handle a leap day', () => {
            vi.setSystemTime(new Date(2024, 1, 29, 12, 30, 45, 678));

            expect(getTodayFirstUnixTime()).toBe(new Date(2024, 1, 29, 0, 0, 0).getTime() / 1000);
        });

        it('should handle the last day of a year', () => {
            vi.setSystemTime(new Date(2024, 11, 31, 12, 30, 45, 678));

            expect(getTodayFirstUnixTime()).toBe(new Date(2024, 11, 31, 0, 0, 0).getTime() / 1000);
        });
    });

    describe('getTodayLastUnixTime', () => {
        it('should return the boundary of the current local day', () => {
            expect(getTodayLastUnixTime()).toBe(new Date(2024, 1, 15, 23, 59, 59).getTime() / 1000);
        });

        it('should handle a leap day', () => {
            vi.setSystemTime(new Date(2024, 1, 29, 12, 30, 45, 678));

            expect(getTodayLastUnixTime()).toBe(new Date(2024, 1, 29, 23, 59, 59).getTime() / 1000);
        });

        it('should handle the last day of a year', () => {
            vi.setSystemTime(new Date(2024, 11, 31, 12, 30, 45, 678));

            expect(getTodayLastUnixTime()).toBe(new Date(2024, 11, 31, 23, 59, 59).getTime() / 1000);
        });
    });

    describe('getThisWeekFirstUnixTime', () => {
        it('should use Sunday as the first day of the week', () => {
            expect(getThisWeekFirstUnixTime(0)).toBe(new Date(2024, 1, 11, 0, 0, 0).getTime() / 1000);
        });

        it('should use Monday as the first day of the week', () => {
            expect(getThisWeekFirstUnixTime(1)).toBe(new Date(2024, 1, 12, 0, 0, 0).getTime() / 1000);
        });

        it('should use Saturday as the first day of the week', () => {
            expect(getThisWeekFirstUnixTime(6)).toBe(new Date(2024, 1, 10, 0, 0, 0).getTime() / 1000);
        });

        it('should handle Sunday in a week starting on Monday', () => {
            vi.setSystemTime(new Date(2024, 1, 18, 12, 30, 45));

            expect(getThisWeekFirstUnixTime(1)).toBe(new Date(2024, 1, 12, 0, 0, 0).getTime() / 1000);
        });

        it('should handle a week spanning two years', () => {
            vi.setSystemTime(new Date(2024, 0, 1, 12, 30, 45));

            expect(getThisWeekFirstUnixTime(0)).toBe(new Date(2023, 11, 31, 0, 0, 0).getTime() / 1000);
        });
    });

    describe('getThisWeekLastUnixTime', () => {
        it('should use Sunday as the first day of the week', () => {
            expect(getThisWeekLastUnixTime(0)).toBe(new Date(2024, 1, 17, 23, 59, 59).getTime() / 1000);
        });

        it('should use Monday as the first day of the week', () => {
            expect(getThisWeekLastUnixTime(1)).toBe(new Date(2024, 1, 18, 23, 59, 59).getTime() / 1000);
        });

        it('should use Saturday as the first day of the week', () => {
            expect(getThisWeekLastUnixTime(6)).toBe(new Date(2024, 1, 16, 23, 59, 59).getTime() / 1000);
        });

        it('should handle Sunday in a week starting on Monday', () => {
            vi.setSystemTime(new Date(2024, 1, 18, 12, 30, 45));

            expect(getThisWeekLastUnixTime(1)).toBe(new Date(2024, 1, 18, 23, 59, 59).getTime() / 1000);
        });

        it('should handle a week spanning two years', () => {
            vi.setSystemTime(new Date(2024, 0, 1, 12, 30, 45));

            expect(getThisWeekLastUnixTime(0)).toBe(new Date(2024, 0, 6, 23, 59, 59).getTime() / 1000);
        });
    });

    describe('getThisMonthFirstUnixTime', () => {
        it('should return the boundary of the current leap February', () => {
            expect(getThisMonthFirstUnixTime()).toBe(new Date(2024, 1, 1, 0, 0, 0).getTime() / 1000);
        });

        it('should handle February in a common year', () => {
            vi.setSystemTime(new Date(2023, 1, 15, 12, 30, 45));

            expect(getThisMonthFirstUnixTime()).toBe(new Date(2023, 1, 1, 0, 0, 0).getTime() / 1000);
        });

        it('should handle December at the end of a year', () => {
            vi.setSystemTime(new Date(2024, 11, 31, 12, 30, 45));

            expect(getThisMonthFirstUnixTime()).toBe(new Date(2024, 11, 1, 0, 0, 0).getTime() / 1000);
        });
    });

    describe('getThisMonthLastUnixTime', () => {
        it('should return the boundary of the current leap February', () => {
            expect(getThisMonthLastUnixTime()).toBe(new Date(2024, 1, 29, 23, 59, 59).getTime() / 1000);
        });

        it('should handle February in a common year', () => {
            vi.setSystemTime(new Date(2023, 1, 15, 12, 30, 45));

            expect(getThisMonthLastUnixTime()).toBe(new Date(2023, 1, 28, 23, 59, 59).getTime() / 1000);
        });

        it('should handle December at the end of a year', () => {
            vi.setSystemTime(new Date(2024, 11, 31, 12, 30, 45));

            expect(getThisMonthLastUnixTime()).toBe(new Date(2024, 11, 31, 23, 59, 59).getTime() / 1000);
        });
    });

    describe('getThisMonthSpecifiedDayFirstUnixTime', () => {
        it('should return midnight on the specified day', () => {
            expect(getThisMonthSpecifiedDayFirstUnixTime(20)).toBe(new Date(2024, 1, 20, 0, 0, 0).getTime() / 1000);
        });

        it('should handle the first day of the current month', () => {
            expect(getThisMonthSpecifiedDayFirstUnixTime(1)).toBe(new Date(2024, 1, 1, 0, 0, 0).getTime() / 1000);
        });

        it('should handle the last day of a leap February', () => {
            expect(getThisMonthSpecifiedDayFirstUnixTime(29)).toBe(new Date(2024, 1, 29, 0, 0, 0).getTime() / 1000);
        });
    });

    describe('getThisMonthSpecifiedDayLastUnixTime', () => {
        it('should return the last second of the specified day', () => {
            expect(getThisMonthSpecifiedDayLastUnixTime(20)).toBe(new Date(2024, 1, 20, 23, 59, 59).getTime() / 1000);
        });

        it('should handle the first day of the current month', () => {
            expect(getThisMonthSpecifiedDayLastUnixTime(1)).toBe(new Date(2024, 1, 1, 23, 59, 59).getTime() / 1000);
        });

        it('should handle the last day of a leap February', () => {
            expect(getThisMonthSpecifiedDayLastUnixTime(29)).toBe(new Date(2024, 1, 29, 23, 59, 59).getTime() / 1000);
        });

        it('should handle the last day of February in a common year', () => {
            vi.setSystemTime(new Date(2023, 1, 15, 13, 24, 35, 678));

            expect(getThisMonthSpecifiedDayLastUnixTime(28)).toBe(new Date(2023, 1, 28, 23, 59, 59).getTime() / 1000);
        });

        it('should handle the last day of a year', () => {
            vi.setSystemTime(new Date(2024, 11, 15, 13, 24, 35, 678));

            expect(getThisMonthSpecifiedDayLastUnixTime(31)).toBe(new Date(2024, 11, 31, 23, 59, 59).getTime() / 1000);
        });
    });

    describe('getThisYearFirstUnixTime', () => {
        it('should return the boundary of the current leap year', () => {
            expect(getThisYearFirstUnixTime()).toBe(new Date(2024, 0, 1, 0, 0, 0).getTime() / 1000);
        });

        it('should handle a common year', () => {
            vi.setSystemTime(new Date(2023, 6, 15, 12, 30, 45));

            expect(getThisYearFirstUnixTime()).toBe(new Date(2023, 0, 1, 0, 0, 0).getTime() / 1000);
        });

        it('should handle the last second of a year', () => {
            vi.setSystemTime(new Date(2024, 11, 31, 23, 59, 59));

            expect(getThisYearFirstUnixTime()).toBe(new Date(2024, 0, 1, 0, 0, 0).getTime() / 1000);
        });
    });

    describe('getThisYearLastUnixTime', () => {
        it('should return the boundary of the current leap year', () => {
            expect(getThisYearLastUnixTime()).toBe(new Date(2024, 11, 31, 23, 59, 59).getTime() / 1000);
        });

        it('should handle a common year', () => {
            vi.setSystemTime(new Date(2023, 6, 15, 12, 30, 45));

            expect(getThisYearLastUnixTime()).toBe(new Date(2023, 11, 31, 23, 59, 59).getTime() / 1000);
        });

        it('should handle the last second of a year', () => {
            vi.setSystemTime(new Date(2024, 11, 31, 23, 59, 59));

            expect(getThisYearLastUnixTime()).toBe(new Date(2024, 11, 31, 23, 59, 59).getTime() / 1000);
        });
    });

    describe('getYearFirstDateTimeBySpecifiedDateTime', () => {
        it('should return the boundary in the local timezone', () => {
            expect(getYearFirstDateTimeBySpecifiedDateTime(new Date(2024, 1, 15, 13, 24, 35, 678).getTime() / 1000).getUnixTime()).toBe(new Date(2024, 0, 1, 0, 0, 0).getTime() / 1000);
        });

        it('should accept an explicit zero UTC offset', () => {
            const result = getYearFirstDateTimeBySpecifiedDateTime(new Date('2024-02-15T13:24:35.678Z').getTime() / 1000, 0);

            expect(result.getUnixTime()).toBe(new Date('2024-01-01T00:00:00Z').getTime() / 1000);
            expect(result.getTimezoneUtcOffsetMinutes()).toBe(0);
        });

        it('should use the next year with a positive UTC offset', () => {
            const result = getYearFirstDateTimeBySpecifiedDateTime(new Date('2023-12-31T20:00:00Z').getTime() / 1000, 480);

            expect(result.getUnixTime()).toBe(new Date('2024-01-01T00:00:00+08:00').getTime() / 1000);
            expect(result.getTimezoneUtcOffsetMinutes()).toBe(480);
        });

        it('should use the previous year with a negative UTC offset', () => {
            const result = getYearFirstDateTimeBySpecifiedDateTime(new Date('2024-01-01T02:00:00Z').getTime() / 1000, -300);

            expect(result.getUnixTime()).toBe(new Date('2023-01-01T00:00:00-05:00').getTime() / 1000);
            expect(result.getTimezoneUtcOffsetMinutes()).toBe(-300);
        });

        it('should handle an input already at the year boundary', () => {
            expect(getYearFirstDateTimeBySpecifiedDateTime(new Date(2024, 0, 1, 0, 0, 0).getTime() / 1000).getUnixTime()).toBe(new Date(2024, 0, 1, 0, 0, 0).getTime() / 1000);
        });
    });

    describe('getYearLastDateTimeBySpecifiedUnixTime', () => {
        it('should return the boundary in the local timezone', () => {
            expect(getYearLastDateTimeBySpecifiedUnixTime(new Date(2024, 1, 15, 13, 24, 35, 678).getTime() / 1000).getUnixTime()).toBe(new Date(2024, 11, 31, 23, 59, 59).getTime() / 1000);
        });

        it('should accept an explicit zero UTC offset', () => {
            const result = getYearLastDateTimeBySpecifiedUnixTime(new Date('2024-02-15T13:24:35.678Z').getTime() / 1000, 0);

            expect(result.getUnixTime()).toBe(new Date('2024-12-31T23:59:59Z').getTime() / 1000);
            expect(result.getTimezoneUtcOffsetMinutes()).toBe(0);
        });

        it('should use the next year with a positive UTC offset', () => {
            const result = getYearLastDateTimeBySpecifiedUnixTime(new Date('2023-12-31T20:00:00Z').getTime() / 1000, 480);

            expect(result.getUnixTime()).toBe(new Date('2024-12-31T23:59:59+08:00').getTime() / 1000);
            expect(result.getTimezoneUtcOffsetMinutes()).toBe(480);
        });

        it('should use the previous year with a negative UTC offset', () => {
            const result = getYearLastDateTimeBySpecifiedUnixTime(new Date('2024-01-01T02:00:00Z').getTime() / 1000, -300);

            expect(result.getUnixTime()).toBe(new Date('2023-12-31T23:59:59-05:00').getTime() / 1000);
            expect(result.getTimezoneUtcOffsetMinutes()).toBe(-300);
        });

        it('should handle an input already at the year boundary', () => {
            expect(getYearLastDateTimeBySpecifiedUnixTime(new Date(2024, 11, 31, 23, 59, 59).getTime() / 1000).getUnixTime()).toBe(new Date(2024, 11, 31, 23, 59, 59).getTime() / 1000);
        });
    });

    describe('getQuarterFirstTimeTimeBySpecifiedUnixTime', () => {
        it('should return the boundary in the local timezone', () => {
            expect(getQuarterFirstTimeTimeBySpecifiedUnixTime(new Date(2024, 1, 15, 13, 24, 35, 678).getTime() / 1000).getUnixTime()).toBe(new Date(2024, 0, 1, 0, 0, 0).getTime() / 1000);
        });

        it('should accept an explicit zero UTC offset', () => {
            const result = getQuarterFirstTimeTimeBySpecifiedUnixTime(new Date('2024-02-15T13:24:35.678Z').getTime() / 1000, 0);

            expect(result.getUnixTime()).toBe(new Date('2024-01-01T00:00:00Z').getTime() / 1000);
            expect(result.getTimezoneUtcOffsetMinutes()).toBe(0);
        });

        it('should use the next year with a positive UTC offset', () => {
            const result = getQuarterFirstTimeTimeBySpecifiedUnixTime(new Date('2023-12-31T20:00:00Z').getTime() / 1000, 480);

            expect(result.getUnixTime()).toBe(new Date('2024-01-01T00:00:00+08:00').getTime() / 1000);
            expect(result.getTimezoneUtcOffsetMinutes()).toBe(480);
        });

        it('should use the previous year with a negative UTC offset', () => {
            const result = getQuarterFirstTimeTimeBySpecifiedUnixTime(new Date('2024-01-01T02:00:00Z').getTime() / 1000, -300);

            expect(result.getUnixTime()).toBe(new Date('2023-10-01T00:00:00-05:00').getTime() / 1000);
            expect(result.getTimezoneUtcOffsetMinutes()).toBe(-300);
        });

        it('should handle the second quarter', () => {
            expect(getQuarterFirstTimeTimeBySpecifiedUnixTime(new Date(2024, 5, 30, 23, 59, 59).getTime() / 1000).getUnixTime()).toBe(new Date(2024, 3, 1, 0, 0, 0).getTime() / 1000);
        });

        it('should handle the third quarter', () => {
            expect(getQuarterFirstTimeTimeBySpecifiedUnixTime(new Date(2024, 7, 31, 12, 30, 45).getTime() / 1000).getUnixTime()).toBe(new Date(2024, 6, 1, 0, 0, 0).getTime() / 1000);
        });

        it('should handle the fourth quarter', () => {
            expect(getQuarterFirstTimeTimeBySpecifiedUnixTime(new Date(2024, 11, 31, 23, 59, 59).getTime() / 1000).getUnixTime()).toBe(new Date(2024, 9, 1, 0, 0, 0).getTime() / 1000);
        });
    });

    describe('getQuarterLastTimeTimeBySpecifiedUnixTime', () => {
        it('should return the boundary in the local timezone', () => {
            expect(getQuarterLastTimeTimeBySpecifiedUnixTime(new Date(2024, 1, 15, 13, 24, 35, 678).getTime() / 1000).getUnixTime()).toBe(new Date(2024, 2, 31, 23, 59, 59).getTime() / 1000);
        });

        it('should accept an explicit zero UTC offset', () => {
            const result = getQuarterLastTimeTimeBySpecifiedUnixTime(new Date('2024-02-15T13:24:35.678Z').getTime() / 1000, 0);

            expect(result.getUnixTime()).toBe(new Date('2024-03-31T23:59:59Z').getTime() / 1000);
            expect(result.getTimezoneUtcOffsetMinutes()).toBe(0);
        });

        it('should use the next year with a positive UTC offset', () => {
            const result = getQuarterLastTimeTimeBySpecifiedUnixTime(new Date('2023-12-31T20:00:00Z').getTime() / 1000, 480);

            expect(result.getUnixTime()).toBe(new Date('2024-03-31T23:59:59+08:00').getTime() / 1000);
            expect(result.getTimezoneUtcOffsetMinutes()).toBe(480);
        });

        it('should use the previous year with a negative UTC offset', () => {
            const result = getQuarterLastTimeTimeBySpecifiedUnixTime(new Date('2024-01-01T02:00:00Z').getTime() / 1000, -300);

            expect(result.getUnixTime()).toBe(new Date('2023-12-31T23:59:59-05:00').getTime() / 1000);
            expect(result.getTimezoneUtcOffsetMinutes()).toBe(-300);
        });

        it('should handle the second quarter', () => {
            expect(getQuarterLastTimeTimeBySpecifiedUnixTime(new Date(2024, 5, 30, 23, 59, 59).getTime() / 1000).getUnixTime()).toBe(new Date(2024, 5, 30, 23, 59, 59).getTime() / 1000);
        });

        it('should handle the third quarter', () => {
            expect(getQuarterLastTimeTimeBySpecifiedUnixTime(new Date(2024, 7, 31, 12, 30, 45).getTime() / 1000).getUnixTime()).toBe(new Date(2024, 8, 30, 23, 59, 59).getTime() / 1000);
        });

        it('should handle the fourth quarter', () => {
            expect(getQuarterLastTimeTimeBySpecifiedUnixTime(new Date(2024, 11, 31, 23, 59, 59).getTime() / 1000).getUnixTime()).toBe(new Date(2024, 11, 31, 23, 59, 59).getTime() / 1000);
        });
    });

    describe('getMonthFirstDateTimeBySpecifiedUnixTime', () => {
        it('should return the boundary in the local timezone', () => {
            expect(getMonthFirstDateTimeBySpecifiedUnixTime(new Date(2024, 1, 15, 13, 24, 35, 678).getTime() / 1000).getUnixTime()).toBe(new Date(2024, 1, 1, 0, 0, 0).getTime() / 1000);
        });

        it('should accept an explicit zero UTC offset', () => {
            const result = getMonthFirstDateTimeBySpecifiedUnixTime(new Date('2024-02-15T13:24:35.678Z').getTime() / 1000, 0);

            expect(result.getUnixTime()).toBe(new Date('2024-02-01T00:00:00Z').getTime() / 1000);
            expect(result.getTimezoneUtcOffsetMinutes()).toBe(0);
        });

        it('should use the next year with a positive UTC offset', () => {
            const result = getMonthFirstDateTimeBySpecifiedUnixTime(new Date('2023-12-31T20:00:00Z').getTime() / 1000, 480);

            expect(result.getUnixTime()).toBe(new Date('2024-01-01T00:00:00+08:00').getTime() / 1000);
            expect(result.getTimezoneUtcOffsetMinutes()).toBe(480);
        });

        it('should use the previous year with a negative UTC offset', () => {
            const result = getMonthFirstDateTimeBySpecifiedUnixTime(new Date('2024-01-01T02:00:00Z').getTime() / 1000, -300);

            expect(result.getUnixTime()).toBe(new Date('2023-12-01T00:00:00-05:00').getTime() / 1000);
            expect(result.getTimezoneUtcOffsetMinutes()).toBe(-300);
        });

        it('should handle February in a common year', () => {
            expect(getMonthFirstDateTimeBySpecifiedUnixTime(new Date(2023, 1, 28, 12, 30, 45).getTime() / 1000).getUnixTime()).toBe(new Date(2023, 1, 1, 0, 0, 0).getTime() / 1000);
        });

        it('should handle a month with thirty days', () => {
            expect(getMonthFirstDateTimeBySpecifiedUnixTime(new Date(2024, 3, 30, 12, 30, 45).getTime() / 1000).getUnixTime()).toBe(new Date(2024, 3, 1, 0, 0, 0).getTime() / 1000);
        });
    });

    describe('getMonthLastDateTimeBySpecifiedUnixTime', () => {
        it('should return the boundary in the local timezone', () => {
            expect(getMonthLastDateTimeBySpecifiedUnixTime(new Date(2024, 1, 15, 13, 24, 35, 678).getTime() / 1000).getUnixTime()).toBe(new Date(2024, 1, 29, 23, 59, 59).getTime() / 1000);
        });

        it('should accept an explicit zero UTC offset', () => {
            const result = getMonthLastDateTimeBySpecifiedUnixTime(new Date('2024-02-15T13:24:35.678Z').getTime() / 1000, 0);

            expect(result.getUnixTime()).toBe(new Date('2024-02-29T23:59:59Z').getTime() / 1000);
            expect(result.getTimezoneUtcOffsetMinutes()).toBe(0);
        });

        it('should use the next year with a positive UTC offset', () => {
            const result = getMonthLastDateTimeBySpecifiedUnixTime(new Date('2023-12-31T20:00:00Z').getTime() / 1000, 480);

            expect(result.getUnixTime()).toBe(new Date('2024-01-31T23:59:59+08:00').getTime() / 1000);
            expect(result.getTimezoneUtcOffsetMinutes()).toBe(480);
        });

        it('should use the previous year with a negative UTC offset', () => {
            const result = getMonthLastDateTimeBySpecifiedUnixTime(new Date('2024-01-01T02:00:00Z').getTime() / 1000, -300);

            expect(result.getUnixTime()).toBe(new Date('2023-12-31T23:59:59-05:00').getTime() / 1000);
            expect(result.getTimezoneUtcOffsetMinutes()).toBe(-300);
        });

        it('should handle February in a common year', () => {
            expect(getMonthLastDateTimeBySpecifiedUnixTime(new Date(2023, 1, 28, 12, 30, 45).getTime() / 1000).getUnixTime()).toBe(new Date(2023, 1, 28, 23, 59, 59).getTime() / 1000);
        });

        it('should handle a month with thirty days', () => {
            expect(getMonthLastDateTimeBySpecifiedUnixTime(new Date(2024, 3, 30, 12, 30, 45).getTime() / 1000).getUnixTime()).toBe(new Date(2024, 3, 30, 23, 59, 59).getTime() / 1000);
        });
    });

    describe('getDayFirstDateTimeBySpecifiedUnixTime', () => {
        it('should return the boundary in the local timezone', () => {
            expect(getDayFirstDateTimeBySpecifiedUnixTime(new Date(2024, 1, 15, 13, 24, 35, 678).getTime() / 1000).getUnixTime()).toBe(new Date(2024, 1, 15, 0, 0, 0).getTime() / 1000);
        });

        it('should accept an explicit zero UTC offset', () => {
            const result = getDayFirstDateTimeBySpecifiedUnixTime(new Date('2024-02-15T13:24:35.678Z').getTime() / 1000, 0);

            expect(result.getUnixTime()).toBe(new Date('2024-02-15T00:00:00Z').getTime() / 1000);
            expect(result.getTimezoneUtcOffsetMinutes()).toBe(0);
        });

        it('should use the next year with a positive UTC offset', () => {
            const result = getDayFirstDateTimeBySpecifiedUnixTime(new Date('2023-12-31T20:00:00Z').getTime() / 1000, 480);

            expect(result.getUnixTime()).toBe(new Date('2024-01-01T00:00:00+08:00').getTime() / 1000);
            expect(result.getTimezoneUtcOffsetMinutes()).toBe(480);
        });

        it('should use the previous year with a negative UTC offset', () => {
            const result = getDayFirstDateTimeBySpecifiedUnixTime(new Date('2024-01-01T02:00:00Z').getTime() / 1000, -300);

            expect(result.getUnixTime()).toBe(new Date('2023-12-31T00:00:00-05:00').getTime() / 1000);
            expect(result.getTimezoneUtcOffsetMinutes()).toBe(-300);
        });

        it('should handle a leap day', () => {
            expect(getDayFirstDateTimeBySpecifiedUnixTime(new Date(2024, 1, 29, 12, 30, 45).getTime() / 1000).getUnixTime()).toBe(new Date(2024, 1, 29, 0, 0, 0).getTime() / 1000);
        });
    });

    describe('getDayLastDateTimeBySpecifiedUnixTime', () => {
        it('should return the boundary in the local timezone', () => {
            expect(getDayLastDateTimeBySpecifiedUnixTime(new Date(2024, 1, 15, 13, 24, 35, 678).getTime() / 1000).getUnixTime()).toBe(new Date(2024, 1, 15, 23, 59, 59).getTime() / 1000);
        });

        it('should accept an explicit zero UTC offset', () => {
            const result = getDayLastDateTimeBySpecifiedUnixTime(new Date('2024-02-15T13:24:35.678Z').getTime() / 1000, 0);

            expect(result.getUnixTime()).toBe(new Date('2024-02-15T23:59:59Z').getTime() / 1000);
            expect(result.getTimezoneUtcOffsetMinutes()).toBe(0);
        });

        it('should use the next year with a positive UTC offset', () => {
            const result = getDayLastDateTimeBySpecifiedUnixTime(new Date('2023-12-31T20:00:00Z').getTime() / 1000, 480);

            expect(result.getUnixTime()).toBe(new Date('2024-01-01T23:59:59+08:00').getTime() / 1000);
            expect(result.getTimezoneUtcOffsetMinutes()).toBe(480);
        });

        it('should use the previous year with a negative UTC offset', () => {
            const result = getDayLastDateTimeBySpecifiedUnixTime(new Date('2024-01-01T02:00:00Z').getTime() / 1000, -300);

            expect(result.getUnixTime()).toBe(new Date('2023-12-31T23:59:59-05:00').getTime() / 1000);
            expect(result.getTimezoneUtcOffsetMinutes()).toBe(-300);
        });

        it('should handle a leap day', () => {
            expect(getDayLastDateTimeBySpecifiedUnixTime(new Date(2024, 1, 29, 12, 30, 45).getTime() / 1000).getUnixTime()).toBe(new Date(2024, 1, 29, 23, 59, 59).getTime() / 1000);
        });
    });

    describe('getBillingCycleFirstUnixTimeBySpecifiedUnixTime', () => {
        it('should use the previous month when before the statement date', () => {
            expect(getBillingCycleFirstUnixTimeBySpecifiedUnixTime(new Date(2024, 2, 10, 13, 24, 35).getTime() / 1000, 15).getUnixTime()).toBe(new Date(2024, 1, 16, 0, 0, 0).getTime() / 1000);
        });

        it('should include the statement date in the ending cycle', () => {
            expect(getBillingCycleFirstUnixTimeBySpecifiedUnixTime(new Date(2024, 2, 15, 23, 59, 59).getTime() / 1000, 15).getUnixTime()).toBe(new Date(2024, 1, 16, 0, 0, 0).getTime() / 1000);
        });

        it('should start the next cycle on the day after the statement date', () => {
            expect(getBillingCycleFirstUnixTimeBySpecifiedUnixTime(new Date(2024, 2, 16, 0, 0, 0).getTime() / 1000, 15).getUnixTime()).toBe(new Date(2024, 2, 16, 0, 0, 0).getTime() / 1000);
        });

        it('should handle a cycle spanning two years', () => {
            expect(getBillingCycleFirstUnixTimeBySpecifiedUnixTime(new Date(2024, 0, 10, 13, 24, 35).getTime() / 1000, 15).getUnixTime()).toBe(new Date(2023, 11, 16, 0, 0, 0).getTime() / 1000);
        });

        it('should accept the first day of a month as the statement date', () => {
            expect(getBillingCycleFirstUnixTimeBySpecifiedUnixTime(new Date(2024, 2, 1, 13, 24, 35).getTime() / 1000, 1).getUnixTime()).toBe(new Date(2024, 1, 2, 0, 0, 0).getTime() / 1000);
        });

        it('should handle a previous month shorter than the statement date', () => {
            expect(getBillingCycleFirstUnixTimeBySpecifiedUnixTime(new Date(2024, 2, 15, 13, 24, 35).getTime() / 1000, 30).getUnixTime()).toBe(new Date(2024, 2, 1, 0, 0, 0).getTime() / 1000);
        });

        it('should accept an explicit zero UTC offset', () => {
            const result = getBillingCycleFirstUnixTimeBySpecifiedUnixTime(new Date('2024-03-16T00:00:00Z').getTime() / 1000, 15, 0);

            expect(result.getUnixTime()).toBe(new Date('2024-03-16T00:00:00Z').getTime() / 1000);
            expect(result.getTimezoneUtcOffsetMinutes()).toBe(0);
        });

        it('should select the next cycle using a positive UTC offset', () => {
            const result = getBillingCycleFirstUnixTimeBySpecifiedUnixTime(new Date('2024-03-15T20:00:00Z').getTime() / 1000, 15, 480);

            expect(result.getUnixTime()).toBe(new Date('2024-03-16T00:00:00+08:00').getTime() / 1000);
            expect(result.getTimezoneUtcOffsetMinutes()).toBe(480);
        });

        it('should select the ending cycle using a negative UTC offset', () => {
            const result = getBillingCycleFirstUnixTimeBySpecifiedUnixTime(new Date('2024-03-16T02:00:00Z').getTime() / 1000, 15, -300);

            expect(result.getUnixTime()).toBe(new Date('2024-02-16T00:00:00-05:00').getTime() / 1000);
            expect(result.getTimezoneUtcOffsetMinutes()).toBe(-300);
        });
    });

    describe('getBillingCycleLastUnixTimeBySpecifiedUnixTime', () => {
        it('should use the previous month when before the statement date', () => {
            expect(getBillingCycleLastUnixTimeBySpecifiedUnixTime(new Date(2024, 2, 10, 13, 24, 35).getTime() / 1000, 15).getUnixTime()).toBe(new Date(2024, 2, 15, 23, 59, 59).getTime() / 1000);
        });

        it('should include the statement date in the ending cycle', () => {
            expect(getBillingCycleLastUnixTimeBySpecifiedUnixTime(new Date(2024, 2, 15, 23, 59, 59).getTime() / 1000, 15).getUnixTime()).toBe(new Date(2024, 2, 15, 23, 59, 59).getTime() / 1000);
        });

        it('should start the next cycle on the day after the statement date', () => {
            expect(getBillingCycleLastUnixTimeBySpecifiedUnixTime(new Date(2024, 2, 16, 0, 0, 0).getTime() / 1000, 15).getUnixTime()).toBe(new Date(2024, 3, 15, 23, 59, 59).getTime() / 1000);
        });

        it('should handle a cycle spanning two years', () => {
            expect(getBillingCycleLastUnixTimeBySpecifiedUnixTime(new Date(2024, 0, 10, 13, 24, 35).getTime() / 1000, 15).getUnixTime()).toBe(new Date(2024, 0, 15, 23, 59, 59).getTime() / 1000);
        });

        it('should accept the first day of a month as the statement date', () => {
            expect(getBillingCycleLastUnixTimeBySpecifiedUnixTime(new Date(2024, 2, 1, 13, 24, 35).getTime() / 1000, 1).getUnixTime()).toBe(new Date(2024, 2, 1, 23, 59, 59).getTime() / 1000);
        });

        it('should handle a previous month shorter than the statement date', () => {
            expect(getBillingCycleLastUnixTimeBySpecifiedUnixTime(new Date(2024, 2, 15, 13, 24, 35).getTime() / 1000, 30).getUnixTime()).toBe(new Date(2024, 2, 31, 23, 59, 59).getTime() / 1000);
        });

        it('should accept an explicit zero UTC offset', () => {
            const result = getBillingCycleLastUnixTimeBySpecifiedUnixTime(new Date('2024-03-16T00:00:00Z').getTime() / 1000, 15, 0);

            expect(result.getUnixTime()).toBe(new Date('2024-04-15T23:59:59Z').getTime() / 1000);
            expect(result.getTimezoneUtcOffsetMinutes()).toBe(0);
        });

        it('should select the next cycle using a positive UTC offset', () => {
            const result = getBillingCycleLastUnixTimeBySpecifiedUnixTime(new Date('2024-03-15T20:00:00Z').getTime() / 1000, 15, 480);

            expect(result.getUnixTime()).toBe(new Date('2024-04-15T23:59:59+08:00').getTime() / 1000);
            expect(result.getTimezoneUtcOffsetMinutes()).toBe(480);
        });

        it('should select the ending cycle using a negative UTC offset', () => {
            const result = getBillingCycleLastUnixTimeBySpecifiedUnixTime(new Date('2024-03-16T02:00:00Z').getTime() / 1000, 15, -300);

            expect(result.getUnixTime()).toBe(new Date('2024-03-15T23:59:59-05:00').getTime() / 1000);
            expect(result.getTimezoneUtcOffsetMinutes()).toBe(-300);
        });
    });

    describe('getYearFirstUnixTime', () => {
        it('should return the boundary of a leap year', () => {
            expect(getYearFirstUnixTime(2024)).toBe(new Date(2024, 0, 1, 0, 0, 0).getTime() / 1000);
        });

        it('should return the boundary of a common year', () => {
            expect(getYearFirstUnixTime(2023)).toBe(new Date(2023, 0, 1, 0, 0, 0).getTime() / 1000);
        });

        it('should handle a year before the Unix epoch', () => {
            expect(getYearFirstUnixTime(1969)).toBe(new Date(1969, 0, 1, 0, 0, 0).getTime() / 1000);
        });
    });

    describe('getYearLastUnixTime', () => {
        it('should return the boundary of a leap year', () => {
            expect(getYearLastUnixTime(2024)).toBe(new Date(2024, 11, 31, 23, 59, 59).getTime() / 1000);
        });

        it('should return the boundary of a common year', () => {
            expect(getYearLastUnixTime(2023)).toBe(new Date(2023, 11, 31, 23, 59, 59).getTime() / 1000);
        });

        it('should handle a year before the Unix epoch', () => {
            expect(getYearLastUnixTime(1969)).toBe(new Date(1969, 11, 31, 23, 59, 59).getTime() / 1000);
        });
    });

    describe('getQuarterFirstUnixTime', () => {
        it('should return the boundary of the first quarter', () => {
            expect(getQuarterFirstUnixTime({ year: 2024, quarter: 1 })).toBe(new Date(2024, 0, 1, 0, 0, 0).getTime() / 1000);
        });

        it('should return the boundary of the second quarter', () => {
            expect(getQuarterFirstUnixTime({ year: 2024, quarter: 2 })).toBe(new Date(2024, 3, 1, 0, 0, 0).getTime() / 1000);
        });

        it('should return the boundary of the third quarter', () => {
            expect(getQuarterFirstUnixTime({ year: 2024, quarter: 3 })).toBe(new Date(2024, 6, 1, 0, 0, 0).getTime() / 1000);
        });

        it('should return the boundary of the fourth quarter', () => {
            expect(getQuarterFirstUnixTime({ year: 2024, quarter: 4 })).toBe(new Date(2024, 9, 1, 0, 0, 0).getTime() / 1000);
        });
    });

    describe('getQuarterLastUnixTime', () => {
        it('should return the boundary of the first quarter', () => {
            expect(getQuarterLastUnixTime({ year: 2024, quarter: 1 })).toBe(new Date(2024, 2, 31, 23, 59, 59).getTime() / 1000);
        });

        it('should return the boundary of the second quarter', () => {
            expect(getQuarterLastUnixTime({ year: 2024, quarter: 2 })).toBe(new Date(2024, 5, 30, 23, 59, 59).getTime() / 1000);
        });

        it('should return the boundary of the third quarter', () => {
            expect(getQuarterLastUnixTime({ year: 2024, quarter: 3 })).toBe(new Date(2024, 8, 30, 23, 59, 59).getTime() / 1000);
        });

        it('should return the boundary of the fourth quarter', () => {
            expect(getQuarterLastUnixTime({ year: 2024, quarter: 4 })).toBe(new Date(2024, 11, 31, 23, 59, 59).getTime() / 1000);
        });
    });

    describe('getYearMonthFirstUnixTime', () => {
        it('should accept a zero based month object', () => {
            expect(getYearMonthFirstUnixTime({ year: 2024, month0base: 1 })).toBe(new Date(2024, 1, 1, 0, 0, 0).getTime() / 1000);
        });

        it('should accept a one based month object', () => {
            expect(getYearMonthFirstUnixTime({ year: 2024, month1base: 2 })).toBe(new Date(2024, 1, 1, 0, 0, 0).getTime() / 1000);
        });

        it('should accept a textual year and month', () => {
            expect(getYearMonthFirstUnixTime('2024-02')).toBe(new Date(2024, 1, 1, 0, 0, 0).getTime() / 1000);
        });

        it('should handle January with a zero based month', () => {
            expect(getYearMonthFirstUnixTime({ year: 2024, month0base: 0 })).toBe(new Date(2024, 0, 1, 0, 0, 0).getTime() / 1000);
        });

        it('should handle December with a one based month', () => {
            expect(getYearMonthFirstUnixTime({ year: 2024, month1base: 12 })).toBe(new Date(2024, 11, 1, 0, 0, 0).getTime() / 1000);
        });

        it('should handle February in a common year', () => {
            expect(getYearMonthFirstUnixTime('2023-02')).toBe(new Date(2023, 1, 1, 0, 0, 0).getTime() / 1000);
        });

        it('should handle a month with thirty days', () => {
            expect(getYearMonthFirstUnixTime('2024-04')).toBe(new Date(2024, 3, 1, 0, 0, 0).getTime() / 1000);
        });

        it('should return zero for an empty string', () => {
            expect(getYearMonthFirstUnixTime('')).toBe(0);
        });

        it('should return zero for an invalid textual month', () => {
            expect(getYearMonthFirstUnixTime('2024-13')).toBe(0);
        });

        it('should return zero for a negative zero based month', () => {
            expect(getYearMonthFirstUnixTime({ year: 2024, month0base: -1 })).toBe(0);
        });

        it('should return zero for a zero based month above eleven', () => {
            expect(getYearMonthFirstUnixTime({ year: 2024, month0base: 12 })).toBe(0);
        });

        it('should return zero for a one based month below one', () => {
            expect(getYearMonthFirstUnixTime({ year: 2024, month1base: 0 })).toBe(0);
        });

        it('should return zero for a one based month above twelve', () => {
            expect(getYearMonthFirstUnixTime({ year: 2024, month1base: 13 })).toBe(0);
        });

        it('should return zero for an invalid year', () => {
            expect(getYearMonthFirstUnixTime({ year: 0, month1base: 1 })).toBe(0);
        });
    });

    describe('getYearMonthLastUnixTime', () => {
        it('should accept a zero based month object', () => {
            expect(getYearMonthLastUnixTime({ year: 2024, month0base: 1 })).toBe(new Date(2024, 1, 29, 23, 59, 59).getTime() / 1000);
        });

        it('should accept a one based month object', () => {
            expect(getYearMonthLastUnixTime({ year: 2024, month1base: 2 })).toBe(new Date(2024, 1, 29, 23, 59, 59).getTime() / 1000);
        });

        it('should accept a textual year and month', () => {
            expect(getYearMonthLastUnixTime('2024-02')).toBe(new Date(2024, 1, 29, 23, 59, 59).getTime() / 1000);
        });

        it('should handle January with a zero based month', () => {
            expect(getYearMonthLastUnixTime({ year: 2024, month0base: 0 })).toBe(new Date(2024, 0, 31, 23, 59, 59).getTime() / 1000);
        });

        it('should handle December with a one based month', () => {
            expect(getYearMonthLastUnixTime({ year: 2024, month1base: 12 })).toBe(new Date(2024, 11, 31, 23, 59, 59).getTime() / 1000);
        });

        it('should handle February in a common year', () => {
            expect(getYearMonthLastUnixTime('2023-02')).toBe(new Date(2023, 1, 28, 23, 59, 59).getTime() / 1000);
        });

        it('should handle a month with thirty days', () => {
            expect(getYearMonthLastUnixTime('2024-04')).toBe(new Date(2024, 3, 30, 23, 59, 59).getTime() / 1000);
        });
    });
});

describe('getShiftedDateRange', () => {
    afterEach(() => {
        setDefaultTimezone();
    });

    describe('in timezone without DST (Asia/Shanghai)', () => {
        const timezone = 'Asia/Shanghai';

        beforeEach(() => {
            setDefaultTimezone(timezone);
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
            setDefaultTimezone(timezone);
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
            setDefaultTimezone(timezone);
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
            setDefaultTimezone(timezone);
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
            setDefaultTimezone(timezone);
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
            setDefaultTimezone(timezone);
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
        localeData: englishLocaleData,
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
        setDefaultTimezone(timezone);
    });

    afterEach(() => {
        setDefaultTimezone();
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

describe('Fiscal year date calculations', () => {
    const januaryFirstDay = FiscalYearStart.JanuaryFirstDay.value;
    const aprilFirstDay = FiscalYearStart.parse('04-01')?.value || 0;
    const aprilFifteenthDay = FiscalYearStart.parse('04-15')?.value || 0;
    const marchFirstDay = FiscalYearStart.parse('03-01')?.value || 0;
    const decemberLastDay = FiscalYearStart.parse('12-31')?.value || 0;

    beforeEach(() => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date(2030, 0, 31, 13, 24, 35, 678));
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    describe('getFiscalYearFromUnixTime', () => {
        it('should use the calendar year for a January 1 start', () => {
            expect(getFiscalYearFromUnixTime(new Date(2024, 5, 15, 13, 24, 35, 678).getTime() / 1000, januaryFirstDay)).toBe(2024);
        });

        it('should stay in the ending fiscal year just before the start date', () => {
            expect(getFiscalYearFromUnixTime(new Date(2024, 2, 31, 23, 59, 59).getTime() / 1000, aprilFirstDay)).toBe(2024);
        });

        it('should enter the next fiscal year exactly at the start date', () => {
            expect(getFiscalYearFromUnixTime(new Date(2024, 3, 1, 0, 0, 0).getTime() / 1000, aprilFirstDay)).toBe(2025);
        });

        it('should use the same cycle after the calendar year changes', () => {
            expect(getFiscalYearFromUnixTime(new Date(2025, 0, 15, 13, 24, 35).getTime() / 1000, aprilFirstDay)).toBe(2025);
        });

        it('should handle the day before a start in the middle of a month', () => {
            expect(getFiscalYearFromUnixTime(new Date(2024, 3, 14, 23, 59, 59).getTime() / 1000, aprilFifteenthDay)).toBe(2024);
        });

        it('should handle a start in the middle of a month', () => {
            expect(getFiscalYearFromUnixTime(new Date(2024, 3, 15, 0, 0, 0).getTime() / 1000, aprilFifteenthDay)).toBe(2025);
        });

        it('should include a leap day in the fiscal year', () => {
            expect(getFiscalYearFromUnixTime(new Date(2024, 1, 29, 13, 24, 35).getTime() / 1000, marchFirstDay)).toBe(2024);
        });

        it('should handle a fiscal year starting on December 31', () => {
            expect(getFiscalYearFromUnixTime(new Date(2024, 11, 31, 0, 0, 0).getTime() / 1000, decemberLastDay)).toBe(2025);
        });

        it('should accept an explicit zero UTC offset', () => {
            expect(getFiscalYearFromUnixTime(new Date('2024-03-31T23:59:59Z').getTime() / 1000, aprilFirstDay, 0)).toBe(2024);
        });

        it('should enter the next fiscal year using a positive UTC offset', () => {
            expect(getFiscalYearFromUnixTime(new Date('2024-03-31T20:00:00Z').getTime() / 1000, aprilFirstDay, 480)).toBe(2025);
        });

        it('should retain the ending fiscal year using a negative UTC offset', () => {
            expect(getFiscalYearFromUnixTime(new Date('2024-04-01T02:00:00Z').getTime() / 1000, aprilFirstDay, -300)).toBe(2024);
        });

        it('should use the next calendar year for a January 1 start with a positive offset', () => {
            expect(getFiscalYearFromUnixTime(new Date('2023-12-31T20:00:00Z').getTime() / 1000, januaryFirstDay, 480)).toBe(2024);
        });

        it('should use the previous calendar year for a January 1 start with a negative offset', () => {
            expect(getFiscalYearFromUnixTime(new Date('2024-01-01T02:00:00Z').getTime() / 1000, januaryFirstDay, -300)).toBe(2023);
        });
    });

    describe('getFiscalYearStartDateTime', () => {
        it('should use the calendar year for a January 1 start', () => {
            const result = getFiscalYearStartDateTime(new Date(2024, 5, 15, 13, 24, 35, 678).getTime() / 1000, januaryFirstDay);

            expect(result.getUnixTime()).toBe(new Date(2024, 0, 1, 0, 0, 0).getTime() / 1000);
        });

        it('should stay in the ending fiscal year just before the start date', () => {
            const result = getFiscalYearStartDateTime(new Date(2024, 2, 31, 23, 59, 59).getTime() / 1000, aprilFirstDay);

            expect(result.getUnixTime()).toBe(new Date(2023, 3, 1, 0, 0, 0).getTime() / 1000);
        });

        it('should enter the next fiscal year exactly at the start date', () => {
            const result = getFiscalYearStartDateTime(new Date(2024, 3, 1, 0, 0, 0).getTime() / 1000, aprilFirstDay);

            expect(result.getUnixTime()).toBe(new Date(2024, 3, 1, 0, 0, 0).getTime() / 1000);
        });

        it('should use the same cycle after the calendar year changes', () => {
            const result = getFiscalYearStartDateTime(new Date(2025, 0, 15, 13, 24, 35).getTime() / 1000, aprilFirstDay);

            expect(result.getUnixTime()).toBe(new Date(2024, 3, 1, 0, 0, 0).getTime() / 1000);
        });

        it('should handle the day before a start in the middle of a month', () => {
            const result = getFiscalYearStartDateTime(new Date(2024, 3, 14, 23, 59, 59).getTime() / 1000, aprilFifteenthDay);

            expect(result.getUnixTime()).toBe(new Date(2023, 3, 15, 0, 0, 0).getTime() / 1000);
        });

        it('should handle a start in the middle of a month', () => {
            const result = getFiscalYearStartDateTime(new Date(2024, 3, 15, 0, 0, 0).getTime() / 1000, aprilFifteenthDay);

            expect(result.getUnixTime()).toBe(new Date(2024, 3, 15, 0, 0, 0).getTime() / 1000);
        });

        it('should include a leap day in the fiscal year', () => {
            const result = getFiscalYearStartDateTime(new Date(2024, 1, 29, 13, 24, 35).getTime() / 1000, marchFirstDay);

            expect(result.getUnixTime()).toBe(new Date(2023, 2, 1, 0, 0, 0).getTime() / 1000);
        });

        it('should handle a fiscal year starting on December 31', () => {
            const result = getFiscalYearStartDateTime(new Date(2024, 11, 31, 0, 0, 0).getTime() / 1000, decemberLastDay);

            expect(result.getUnixTime()).toBe(new Date(2024, 11, 31, 0, 0, 0).getTime() / 1000);
        });

        it('should accept an explicit zero UTC offset', () => {
            const result = getFiscalYearStartDateTime(new Date('2024-03-31T23:59:59Z').getTime() / 1000, aprilFirstDay, 0);

            expect(result.getUnixTime()).toBe(new Date('2023-04-01T00:00:00Z').getTime() / 1000);
            expect(result.getTimezoneUtcOffsetMinutes()).toBe(0);
        });

        it('should enter the next fiscal year using a positive UTC offset', () => {
            const result = getFiscalYearStartDateTime(new Date('2024-03-31T20:00:00Z').getTime() / 1000, aprilFirstDay, 480);

            expect(result.getUnixTime()).toBe(new Date('2024-04-01T00:00:00+08:00').getTime() / 1000);
            expect(result.getTimezoneUtcOffsetMinutes()).toBe(480);
        });

        it('should retain the ending fiscal year using a negative UTC offset', () => {
            const result = getFiscalYearStartDateTime(new Date('2024-04-01T02:00:00Z').getTime() / 1000, aprilFirstDay, -300);

            expect(result.getUnixTime()).toBe(new Date('2023-04-01T00:00:00-05:00').getTime() / 1000);
            expect(result.getTimezoneUtcOffsetMinutes()).toBe(-300);
        });

        it('should use the next calendar year for a January 1 start with a positive offset', () => {
            const result = getFiscalYearStartDateTime(new Date('2023-12-31T20:00:00Z').getTime() / 1000, januaryFirstDay, 480);

            expect(result.getUnixTime()).toBe(new Date('2024-01-01T00:00:00+08:00').getTime() / 1000);
            expect(result.getTimezoneUtcOffsetMinutes()).toBe(480);
        });

        it('should use the previous calendar year for a January 1 start with a negative offset', () => {
            const result = getFiscalYearStartDateTime(new Date('2024-01-01T02:00:00Z').getTime() / 1000, januaryFirstDay, -300);

            expect(result.getUnixTime()).toBe(new Date('2023-01-01T00:00:00-05:00').getTime() / 1000);
            expect(result.getTimezoneUtcOffsetMinutes()).toBe(-300);
        });
    });

    describe('getFiscalYearEndDateTime', () => {
        it('should use the calendar year for a January 1 start', () => {
            const result = getFiscalYearEndDateTime(new Date(2024, 5, 15, 13, 24, 35, 678).getTime() / 1000, januaryFirstDay);

            expect(result.getUnixTime()).toBe(new Date(2024, 11, 31, 23, 59, 59).getTime() / 1000);
        });

        it('should stay in the ending fiscal year just before the start date', () => {
            const result = getFiscalYearEndDateTime(new Date(2024, 2, 31, 23, 59, 59).getTime() / 1000, aprilFirstDay);

            expect(result.getUnixTime()).toBe(new Date(2024, 2, 31, 23, 59, 59).getTime() / 1000);
        });

        it('should enter the next fiscal year exactly at the start date', () => {
            const result = getFiscalYearEndDateTime(new Date(2024, 3, 1, 0, 0, 0).getTime() / 1000, aprilFirstDay);

            expect(result.getUnixTime()).toBe(new Date(2025, 2, 31, 23, 59, 59).getTime() / 1000);
        });

        it('should use the same cycle after the calendar year changes', () => {
            const result = getFiscalYearEndDateTime(new Date(2025, 0, 15, 13, 24, 35).getTime() / 1000, aprilFirstDay);

            expect(result.getUnixTime()).toBe(new Date(2025, 2, 31, 23, 59, 59).getTime() / 1000);
        });

        it('should handle the day before a start in the middle of a month', () => {
            const result = getFiscalYearEndDateTime(new Date(2024, 3, 14, 23, 59, 59).getTime() / 1000, aprilFifteenthDay);

            expect(result.getUnixTime()).toBe(new Date(2024, 3, 14, 23, 59, 59).getTime() / 1000);
        });

        it('should handle a start in the middle of a month', () => {
            const result = getFiscalYearEndDateTime(new Date(2024, 3, 15, 0, 0, 0).getTime() / 1000, aprilFifteenthDay);

            expect(result.getUnixTime()).toBe(new Date(2025, 3, 14, 23, 59, 59).getTime() / 1000);
        });

        it('should include a leap day in the fiscal year', () => {
            const result = getFiscalYearEndDateTime(new Date(2024, 1, 29, 13, 24, 35).getTime() / 1000, marchFirstDay);

            expect(result.getUnixTime()).toBe(new Date(2024, 1, 29, 23, 59, 59).getTime() / 1000);
        });

        it('should handle a fiscal year starting on December 31', () => {
            const result = getFiscalYearEndDateTime(new Date(2024, 11, 31, 0, 0, 0).getTime() / 1000, decemberLastDay);

            expect(result.getUnixTime()).toBe(new Date(2025, 11, 30, 23, 59, 59).getTime() / 1000);
        });

        it('should accept an explicit zero UTC offset', () => {
            const result = getFiscalYearEndDateTime(new Date('2024-03-31T23:59:59Z').getTime() / 1000, aprilFirstDay, 0);

            expect(result.getUnixTime()).toBe(new Date('2024-03-31T23:59:59Z').getTime() / 1000);
            expect(result.getTimezoneUtcOffsetMinutes()).toBe(0);
        });

        it('should enter the next fiscal year using a positive UTC offset', () => {
            const result = getFiscalYearEndDateTime(new Date('2024-03-31T20:00:00Z').getTime() / 1000, aprilFirstDay, 480);

            expect(result.getUnixTime()).toBe(new Date('2025-03-31T23:59:59+08:00').getTime() / 1000);
            expect(result.getTimezoneUtcOffsetMinutes()).toBe(480);
        });

        it('should retain the ending fiscal year using a negative UTC offset', () => {
            const result = getFiscalYearEndDateTime(new Date('2024-04-01T02:00:00Z').getTime() / 1000, aprilFirstDay, -300);

            expect(result.getUnixTime()).toBe(new Date('2024-03-31T23:59:59-05:00').getTime() / 1000);
            expect(result.getTimezoneUtcOffsetMinutes()).toBe(-300);
        });

        it('should use the next calendar year for a January 1 start with a positive offset', () => {
            const result = getFiscalYearEndDateTime(new Date('2023-12-31T20:00:00Z').getTime() / 1000, januaryFirstDay, 480);

            expect(result.getUnixTime()).toBe(new Date('2024-12-31T23:59:59+08:00').getTime() / 1000);
            expect(result.getTimezoneUtcOffsetMinutes()).toBe(480);
        });

        it('should use the previous calendar year for a January 1 start with a negative offset', () => {
            const result = getFiscalYearEndDateTime(new Date('2024-01-01T02:00:00Z').getTime() / 1000, januaryFirstDay, -300);

            expect(result.getUnixTime()).toBe(new Date('2023-12-31T23:59:59-05:00').getTime() / 1000);
            expect(result.getTimezoneUtcOffsetMinutes()).toBe(-300);
        });
    });

    describe('getFiscalYearStartUnixTime', () => {
        it('should use the calendar year for a January 1 start', () => {
            expect(getFiscalYearStartUnixTime(new Date(2024, 5, 15, 13, 24, 35, 678).getTime() / 1000, januaryFirstDay)).toBe(new Date(2024, 0, 1, 0, 0, 0).getTime() / 1000);
        });

        it('should stay in the ending fiscal year just before the start date', () => {
            expect(getFiscalYearStartUnixTime(new Date(2024, 2, 31, 23, 59, 59).getTime() / 1000, aprilFirstDay)).toBe(new Date(2023, 3, 1, 0, 0, 0).getTime() / 1000);
        });

        it('should enter the next fiscal year exactly at the start date', () => {
            expect(getFiscalYearStartUnixTime(new Date(2024, 3, 1, 0, 0, 0).getTime() / 1000, aprilFirstDay)).toBe(new Date(2024, 3, 1, 0, 0, 0).getTime() / 1000);
        });

        it('should enter the next fiscal year using a positive UTC offset', () => {
            expect(getFiscalYearStartUnixTime(new Date('2024-03-31T20:00:00Z').getTime() / 1000, aprilFirstDay, 480)).toBe(new Date('2024-04-01T00:00:00+08:00').getTime() / 1000);
        });

        it('should retain the ending fiscal year using a negative UTC offset', () => {
            expect(getFiscalYearStartUnixTime(new Date('2024-04-01T02:00:00Z').getTime() / 1000, aprilFirstDay, -300)).toBe(new Date('2023-04-01T00:00:00-05:00').getTime() / 1000);
        });
    });

    describe('getFiscalYearEndUnixTime', () => {
        it('should use the calendar year for a January 1 start', () => {
            expect(getFiscalYearEndUnixTime(new Date(2024, 5, 15, 13, 24, 35, 678).getTime() / 1000, januaryFirstDay)).toBe(new Date(2024, 11, 31, 23, 59, 59).getTime() / 1000);
        });

        it('should stay in the ending fiscal year just before the start date', () => {
            expect(getFiscalYearEndUnixTime(new Date(2024, 2, 31, 23, 59, 59).getTime() / 1000, aprilFirstDay)).toBe(new Date(2024, 2, 31, 23, 59, 59).getTime() / 1000);
        });

        it('should enter the next fiscal year exactly at the start date', () => {
            expect(getFiscalYearEndUnixTime(new Date(2024, 3, 1, 0, 0, 0).getTime() / 1000, aprilFirstDay)).toBe(new Date(2025, 2, 31, 23, 59, 59).getTime() / 1000);
        });

        it('should include a leap day in the fiscal year', () => {
            expect(getFiscalYearEndUnixTime(new Date(2024, 1, 29, 13, 24, 35).getTime() / 1000, marchFirstDay)).toBe(new Date(2024, 1, 29, 23, 59, 59).getTime() / 1000);
        });

        it('should enter the next fiscal year using a positive UTC offset', () => {
            expect(getFiscalYearEndUnixTime(new Date('2024-03-31T20:00:00Z').getTime() / 1000, aprilFirstDay, 480)).toBe(new Date('2025-03-31T23:59:59+08:00').getTime() / 1000);
        });

        it('should retain the ending fiscal year using a negative UTC offset', () => {
            expect(getFiscalYearEndUnixTime(new Date('2024-04-01T02:00:00Z').getTime() / 1000, aprilFirstDay, -300)).toBe(new Date('2024-03-31T23:59:59-05:00').getTime() / 1000);
        });
    });

    describe('getCurrentFiscalYear', () => {
        it('should use the calendar year for a January 1 start', () => {
            vi.setSystemTime(new Date((new Date(2024, 5, 15, 13, 24, 35, 678).getTime() / 1000) * 1000));

            expect(getCurrentFiscalYear(januaryFirstDay)).toBe(2024);
        });

        it('should stay in the ending fiscal year just before the start date', () => {
            vi.setSystemTime(new Date((new Date(2024, 2, 31, 23, 59, 59).getTime() / 1000) * 1000));

            expect(getCurrentFiscalYear(aprilFirstDay)).toBe(2024);
        });

        it('should enter the next fiscal year exactly at the start date', () => {
            vi.setSystemTime(new Date((new Date(2024, 3, 1, 0, 0, 0).getTime() / 1000) * 1000));

            expect(getCurrentFiscalYear(aprilFirstDay)).toBe(2025);
        });

        it('should handle the day before a start in the middle of a month', () => {
            vi.setSystemTime(new Date((new Date(2024, 3, 14, 23, 59, 59).getTime() / 1000) * 1000));

            expect(getCurrentFiscalYear(aprilFifteenthDay)).toBe(2024);
        });

        it('should handle a start in the middle of a month', () => {
            vi.setSystemTime(new Date((new Date(2024, 3, 15, 0, 0, 0).getTime() / 1000) * 1000));

            expect(getCurrentFiscalYear(aprilFifteenthDay)).toBe(2025);
        });

        it('should accept an explicit zero UTC offset', () => {
            vi.setSystemTime(new Date((new Date('2024-03-31T23:59:59Z').getTime() / 1000) * 1000));

            expect(getCurrentFiscalYear(aprilFirstDay, 0)).toBe(2024);
        });

        it('should enter the next fiscal year using a positive UTC offset', () => {
            vi.setSystemTime(new Date((new Date('2024-03-31T20:00:00Z').getTime() / 1000) * 1000));

            expect(getCurrentFiscalYear(aprilFirstDay, 480)).toBe(2025);
        });

        it('should retain the ending fiscal year using a negative UTC offset', () => {
            vi.setSystemTime(new Date((new Date('2024-04-01T02:00:00Z').getTime() / 1000) * 1000));

            expect(getCurrentFiscalYear(aprilFirstDay, -300)).toBe(2024);
        });
    });

    describe('getFiscalYearTimeRangeFromUnixTime', () => {
        it('should use the calendar year for a January 1 start', () => {
            expect(getFiscalYearTimeRangeFromUnixTime(new Date(2024, 5, 15, 13, 24, 35, 678).getTime() / 1000, januaryFirstDay)).toEqual({
                year: 2024,
                minUnixTime: new Date(2024, 0, 1, 0, 0, 0).getTime() / 1000,
                maxUnixTime: new Date(2024, 11, 31, 23, 59, 59).getTime() / 1000
            });
        });

        it('should stay in the ending fiscal year just before the start date', () => {
            expect(getFiscalYearTimeRangeFromUnixTime(new Date(2024, 2, 31, 23, 59, 59).getTime() / 1000, aprilFirstDay)).toEqual({
                year: 2024,
                minUnixTime: new Date(2023, 3, 1, 0, 0, 0).getTime() / 1000,
                maxUnixTime: new Date(2024, 2, 31, 23, 59, 59).getTime() / 1000
            });
        });

        it('should enter the next fiscal year exactly at the start date', () => {
            expect(getFiscalYearTimeRangeFromUnixTime(new Date(2024, 3, 1, 0, 0, 0).getTime() / 1000, aprilFirstDay)).toEqual({
                year: 2025,
                minUnixTime: new Date(2024, 3, 1, 0, 0, 0).getTime() / 1000,
                maxUnixTime: new Date(2025, 2, 31, 23, 59, 59).getTime() / 1000
            });
        });

        it('should handle a start in the middle of a month', () => {
            expect(getFiscalYearTimeRangeFromUnixTime(new Date(2024, 3, 15, 0, 0, 0).getTime() / 1000, aprilFifteenthDay)).toEqual({
                year: 2025,
                minUnixTime: new Date(2024, 3, 15, 0, 0, 0).getTime() / 1000,
                maxUnixTime: new Date(2025, 3, 14, 23, 59, 59).getTime() / 1000
            });
        });

        it('should include a leap day in the fiscal year', () => {
            expect(getFiscalYearTimeRangeFromUnixTime(new Date(2024, 1, 29, 13, 24, 35).getTime() / 1000, marchFirstDay)).toEqual({
                year: 2024,
                minUnixTime: new Date(2023, 2, 1, 0, 0, 0).getTime() / 1000,
                maxUnixTime: new Date(2024, 1, 29, 23, 59, 59).getTime() / 1000
            });
        });

        it('should accept an explicit zero UTC offset', () => {
            expect(getFiscalYearTimeRangeFromUnixTime(new Date('2024-03-31T23:59:59Z').getTime() / 1000, aprilFirstDay, 0)).toEqual({
                year: 2024,
                minUnixTime: new Date('2023-04-01T00:00:00Z').getTime() / 1000,
                maxUnixTime: new Date('2024-03-31T23:59:59Z').getTime() / 1000
            });
        });

        it('should enter the next fiscal year using a positive UTC offset', () => {
            expect(getFiscalYearTimeRangeFromUnixTime(new Date('2024-03-31T20:00:00Z').getTime() / 1000, aprilFirstDay, 480)).toEqual({
                year: 2025,
                minUnixTime: new Date('2024-04-01T00:00:00+08:00').getTime() / 1000,
                maxUnixTime: new Date('2025-03-31T23:59:59+08:00').getTime() / 1000
            });
        });

        it('should retain the ending fiscal year using a negative UTC offset', () => {
            expect(getFiscalYearTimeRangeFromUnixTime(new Date('2024-04-01T02:00:00Z').getTime() / 1000, aprilFirstDay, -300)).toEqual({
                year: 2024,
                minUnixTime: new Date('2023-04-01T00:00:00-05:00').getTime() / 1000,
                maxUnixTime: new Date('2024-03-31T23:59:59-05:00').getTime() / 1000
            });
        });
    });

    describe('getFiscalYearTimeRangeFromYear', () => {
        it('should use the calendar year for a January 1 start', () => {
            expect(getFiscalYearTimeRangeFromYear(2024, januaryFirstDay)).toEqual({
                year: 2024,
                minUnixTime: new Date(2024, 0, 1, 0, 0, 0).getTime() / 1000,
                maxUnixTime: new Date(2024, 11, 31, 23, 59, 59).getTime() / 1000
            });
        });

        it('should handle a common calendar year', () => {
            expect(getFiscalYearTimeRangeFromYear(2023, januaryFirstDay)).toEqual({
                year: 2023,
                minUnixTime: new Date(2023, 0, 1, 0, 0, 0).getTime() / 1000,
                maxUnixTime: new Date(2023, 11, 31, 23, 59, 59).getTime() / 1000
            });
        });

        it('should begin in the previous calendar year for an April 1 start', () => {
            expect(getFiscalYearTimeRangeFromYear(2024, aprilFirstDay)).toEqual({
                year: 2024,
                minUnixTime: new Date(2023, 3, 1, 0, 0, 0).getTime() / 1000,
                maxUnixTime: new Date(2024, 2, 31, 23, 59, 59).getTime() / 1000
            });
        });

        it('should handle a start in the middle of a month', () => {
            expect(getFiscalYearTimeRangeFromYear(2025, aprilFifteenthDay)).toEqual({
                year: 2025,
                minUnixTime: new Date(2024, 3, 15, 0, 0, 0).getTime() / 1000,
                maxUnixTime: new Date(2025, 3, 14, 23, 59, 59).getTime() / 1000
            });
        });

        it('should include February 29 when the ending year is a leap year', () => {
            expect(getFiscalYearTimeRangeFromYear(2024, marchFirstDay)).toEqual({
                year: 2024,
                minUnixTime: new Date(2023, 2, 1, 0, 0, 0).getTime() / 1000,
                maxUnixTime: new Date(2024, 1, 29, 23, 59, 59).getTime() / 1000
            });
        });

        it('should end on February 28 in a common year', () => {
            expect(getFiscalYearTimeRangeFromYear(2025, marchFirstDay)).toEqual({
                year: 2025,
                minUnixTime: new Date(2024, 2, 1, 0, 0, 0).getTime() / 1000,
                maxUnixTime: new Date(2025, 1, 28, 23, 59, 59).getTime() / 1000
            });
        });

        it('should handle a fiscal year starting on December 31', () => {
            expect(getFiscalYearTimeRangeFromYear(2025, decemberLastDay)).toEqual({
                year: 2025,
                minUnixTime: new Date(2024, 11, 31, 0, 0, 0).getTime() / 1000,
                maxUnixTime: new Date(2025, 11, 30, 23, 59, 59).getTime() / 1000
            });
        });
    });
});

describe('generateCalendarGridData', () => {
    const timezone = 'Asia/Shanghai';

    beforeEach(() => {
        setDefaultTimezone(timezone);
    });

    afterEach(() => {
        setDefaultTimezone();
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
        setDefaultTimezone('America/New_York');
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
        setDefaultTimezone('America/New_York');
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
