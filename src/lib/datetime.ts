import { type JalaaliDate, toJalaali, toGregorian, isValidJalaaliDate, jalaaliMonthLength } from 'jalaali-js';

import {
    itemAndIndex
} from '@/core/base.ts';
import {
    type ChineseCalendarLocaleData,
    CalendarType
} from '@/core/calendar.ts';
import {
    type DateTimeUnit,
    type DateTimeSetObject,
    type DateTime,
    type DateTimePart,
    type DateTimeFormatOptions,
    type TextualYearMonth,
    type TextualMonthDay,
    type TextualYearMonthDay,
    type YearUnixTime,
    type YearQuarter,
    type Year0BasedMonth,
    type Year1BasedMonth,
    type YearMonthRange,
    type YearMonthDay,
    type TimeRange,
    type TimeRangeAndDateType,
    type TimeDifference,
    type RecentMonthDateRange,
    type LocalizedRecentMonthDateRange,
    type CalendarGridData,
    type WeekDayValue,
    type DateFormat,
    type TimeFormat,
    YearQuarterUnixTime,
    YearMonthUnixTime,
    YearMonthDayUnixTime,
    WeekDay,
    MeridiemIndicator,
    KnownDateTimeFormat,
    DateRangeScene,
    DateRange,
    LANGUAGE_DEFAULT_DATE_TIME_FORMAT_VALUE
} from '@/core/datetime.ts';
import {
    type FiscalYearUnixTime,
    FiscalYearStart
} from '@/core/fiscalyear.ts';
import {
    NumeralSystem
} from '@/core/numeral.ts';

import {
    WESTERNMOST_TIMEZONE_UTC_OFFSET,
    EASTERNMOST_TIMEZONE_UTC_OFFSET,
} from '@/consts/timezone.ts';

import {
    isFunction,
    isDefined,
    isObject,
    isString,
    isNumber,
    isInteger,
    ofObject,
    getObjectOwnFieldCount
} from './common.ts';

import {
    type ChineseYearMonthDayInfo,
    getChineseYearMonthDayInfo
} from './calendar/chinese_calendar.ts';

import logger from './logger.ts';

interface DateTimeFormatResult {
    value: number | string;
    minNumeralLength?: number;
    maxLength?: number;
    hasNumeral?: boolean;
}

interface ParsedDateTimeValues {
    year?: number;
    isShortYear?: boolean;
    month?: number;
    day?: number;
    weekday?: number;
    hour?: number;
    has12HourToken?: boolean;
    minute?: number;
    second?: number;
    meridiem?: string;
    timezoneOffsetMinutes?: number;
}

type DateTimeTokenFormatFunction = (d: NativeDateTime, options: DateTimeFormatOptions) => DateTimeFormatResult;

function gregorianYearToBuddhistYear(gregorianYear: number): number {
    return gregorianYear + 543;
}

function buddhistYearToGregorianYear(buddhistYear: number): number {
    return buddhistYear - 543;
}

class NativeDateTime implements DateTime {
    static defaultTimezoneName: string = '';
    private static readonly cachedTimezoneFormatters: Record<string, Intl.DateTimeFormat> = {};

    private static readonly tokenFormatFuncs: Record<string, DateTimeTokenFormatFunction> = {
        'YY': (d: NativeDateTime, options: DateTimeFormatOptions) => ofObject<DateTimeFormatResult>({ value: d.getLocalizedCalendarYear(options), hasNumeral: true, minNumeralLength: 2, maxLength: 2 }),
        'YYYY': (d: NativeDateTime, options: DateTimeFormatOptions) => ofObject<DateTimeFormatResult>({ value: d.getLocalizedCalendarYear(options), hasNumeral: true, minNumeralLength: 4 }),
        'M': (d: NativeDateTime, options: DateTimeFormatOptions) => ofObject<DateTimeFormatResult>({ value: d.getLocalizedCalendarMonth(options), hasNumeral: true }),
        'MM': (d: NativeDateTime, options: DateTimeFormatOptions) => ofObject<DateTimeFormatResult>({ value: d.getLocalizedCalendarMonth(options), hasNumeral: true, minNumeralLength: 2 }),
        'MMM': (d: NativeDateTime, options: DateTimeFormatOptions) => ofObject<DateTimeFormatResult>({ value: d.getLocalizedCalendarMonthDisplayShortName(options) }),
        'MMMM': (d: NativeDateTime, options: DateTimeFormatOptions) => ofObject<DateTimeFormatResult>({ value: d.getLocalizedCalendarMonthDisplayName(options) }),
        'D': (d: NativeDateTime, options: DateTimeFormatOptions) => ofObject<DateTimeFormatResult>({ value: d.getLocalizedCalendarDay(options), hasNumeral: true }),
        'DD': (d: NativeDateTime, options: DateTimeFormatOptions) => ofObject<DateTimeFormatResult>({ value: d.getLocalizedCalendarDay(options), hasNumeral: true, minNumeralLength: 2 }),
        'dd': (d: NativeDateTime, options: DateTimeFormatOptions) => ofObject<DateTimeFormatResult>({ value: d.getWeekDayDisplayMinName(options) }),
        'ddd': (d: NativeDateTime, options: DateTimeFormatOptions) => ofObject<DateTimeFormatResult>({ value: d.getWeekDayDisplayShortName(options) }),
        'dddd': (d: NativeDateTime, options: DateTimeFormatOptions) => ofObject<DateTimeFormatResult>({ value: d.getWeekDayDisplayName(options) }),
        'H': (d: NativeDateTime) => ofObject<DateTimeFormatResult>({ value: d.getHour() }),
        'HH': (d: NativeDateTime) => ofObject<DateTimeFormatResult>({ value: d.getHour(), minNumeralLength: 2 }),
        'h': (d: NativeDateTime) => ofObject<DateTimeFormatResult>({ value: getHourIn12HourFormat(d.getHour()) }),
        'hh': (d: NativeDateTime) => ofObject<DateTimeFormatResult>({ value: getHourIn12HourFormat(d.getHour()), minNumeralLength: 2 }),
        'm': (d: NativeDateTime) => ofObject<DateTimeFormatResult>({ value: d.getMinute() }),
        'mm': (d: NativeDateTime) => ofObject<DateTimeFormatResult>({ value: d.getMinute(), minNumeralLength: 2 }),
        's': (d: NativeDateTime) => ofObject<DateTimeFormatResult>({ value: d.getSecond() }),
        'ss': (d: NativeDateTime) => ofObject<DateTimeFormatResult>({ value: d.getSecond(), minNumeralLength: 2 }),
        'A': (d: NativeDateTime, options: DateTimeFormatOptions) => ofObject<DateTimeFormatResult>({ value: d.getDisplayAMPM(options) }),
        'Z': (d: NativeDateTime) => ofObject<DateTimeFormatResult>({ value: getUtcOffsetByUtcOffsetMinutes(d.getTimezoneUtcOffsetMinutes()), hasNumeral: true }),
    };

    private readonly millisecondUnixTime: number;
    private readonly wallDate: Date;
    private readonly timezoneName: string | undefined;
    private readonly timezoneOffset: number | undefined;
    private chineseDateInfo?: ChineseYearMonthDayInfo | undefined = undefined;
    private persianDateInfo?: JalaaliDate | undefined = undefined;

    private constructor(millisecondUnixTime: number, timezoneNameOrOffset?: string | number) {
        const date = new Date(millisecondUnixTime);
        this.millisecondUnixTime = date.valueOf();

        if (isString(timezoneNameOrOffset) && timezoneNameOrOffset) {
            this.timezoneName = timezoneNameOrOffset;
            this.timezoneOffset = NativeDateTime.getTimezoneOffset(date, timezoneNameOrOffset);
        } else if (isInteger(timezoneNameOrOffset)) {
            this.timezoneName = undefined;
            this.timezoneOffset = timezoneNameOrOffset;
        } else {
            this.timezoneName = undefined;
            this.timezoneOffset = undefined;
        }

        if (isDefined(this.timezoneOffset)) {
            this.wallDate = new Date(this.millisecondUnixTime + this.timezoneOffset * 60000);
        } else {
            this.wallDate = new Date(0);
            this.wallDate.setUTCFullYear(date.getFullYear(), date.getMonth(), date.getDate());
            this.wallDate.setUTCHours(date.getHours(), date.getMinutes(), date.getSeconds(), date.getMilliseconds());
        }
    }

    public getUnixTime(): number {
        return Math.floor(this.millisecondUnixTime / 1000);
    }

    public getLocalizedCalendarYear(options: DateTimeFormatOptions): string {
        if (options && options.calendarType === CalendarType.Buddhist) {
            return gregorianYearToBuddhistYear(this.wallDate.getUTCFullYear()).toString();
        } else if (options && options.calendarType === CalendarType.Chinese) {
            return this.getChineseDateInfo(options.chineseCalendarLocaleData)?.displayYear ?? '';
        } else if (options && options.calendarType === CalendarType.Persian) {
            return this.getPersianDateInfo().jy.toString();
        }

        return this.wallDate.getUTCFullYear().toString();
    }

    public getGregorianCalendarYear(): number {
        return this.wallDate.getUTCFullYear();
    }

    public getGregorianCalendarQuarter(): number {
        return Math.floor((this.getGregorianCalendarMonth() - 1) / 3) + 1;
    }

    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    public getLocalizedCalendarQuarter(options: DateTimeFormatOptions): number {
        return Math.floor((this.getGregorianCalendarMonth() - 1) / 3) + 1;
    }

    public getGregorianCalendarMonth(): number {
        return this.wallDate.getUTCMonth() + 1;
    }

    public getGregorianCalendarMonthDisplayName(options: DateTimeFormatOptions): string {
        if (!options || !options.localeData) {
            return '';
        }

        const names = options.localeData.months;
        return names[this.getGregorianCalendarMonth() - 1] || '';
    }

    public getGregorianCalendarMonthDisplayShortName(options: DateTimeFormatOptions): string {
        if (!options || !options.localeData) {
            return '';
        }

        const names = options.localeData.monthsShort;
        return names[this.getGregorianCalendarMonth() - 1] || '';
    }

    public getLocalizedCalendarMonth(options: DateTimeFormatOptions): string {
        if (options && options.calendarType === CalendarType.Chinese) {
            return this.getChineseDateInfo(options.chineseCalendarLocaleData)?.displayMonth ?? '';
        } else if (options && options.calendarType === CalendarType.Persian) {
            return this.getPersianDateInfo().jm.toString();
        }

        return (this.wallDate.getUTCMonth() + 1).toString();
    }

    public getLocalizedCalendarMonthDisplayName(options: DateTimeFormatOptions): string {
        if (!options || !options.localeData) {
            return '';
        }

        if (options && options.calendarType === CalendarType.Chinese) {
            return this.getChineseDateInfo(options.chineseCalendarLocaleData)?.displayMonth ?? '';
        } else if (options && options.calendarType === CalendarType.Persian) {
            return options.persianCalendarLocaleData.monthNames[this.getPersianDateInfo().jm - 1] ?? '';
        }

        const names = options.localeData.months;
        return names[this.wallDate.getUTCMonth()] || '';
    }

    public getLocalizedCalendarMonthDisplayShortName(options: DateTimeFormatOptions): string {
        if (!options || !options.localeData) {
            return '';
        }

        if (options && options.calendarType === CalendarType.Chinese) {
            return this.getChineseDateInfo(options.chineseCalendarLocaleData)?.displayMonth ?? '';
        } else if (options && options.calendarType === CalendarType.Persian) {
            return options.persianCalendarLocaleData.monthShortNames[this.getPersianDateInfo().jm - 1] ?? '';
        }

        const names = options.localeData.monthsShort;
        return names[this.wallDate.getUTCMonth()] || '';
    }

    public getGregorianCalendarDay(): number {
        return this.wallDate.getUTCDate();
    }

    public getLocalizedCalendarDay(options: DateTimeFormatOptions): string {
        if (options && options.calendarType === CalendarType.Chinese) {
            return this.getChineseDateInfo(options.chineseCalendarLocaleData)?.displayDay ?? '';
        } else if (options && options.calendarType === CalendarType.Persian) {
            return this.getPersianDateInfo().jd.toString();
        }

        return this.wallDate.getUTCDate().toString();
    }

    public isLocalizedCalendarFirstDayOfMonth(options: DateTimeFormatOptions): boolean {
        if (options && options.calendarType === CalendarType.Chinese) {
            return this.getChineseDateInfo(options.chineseCalendarLocaleData)?.day === 1;
        } else if (options && options.calendarType === CalendarType.Persian) {
            return this.getPersianDateInfo().jd === 1;
        }

        return this.wallDate.getUTCDate() === 1;
    }

    public getGregorianCalendarYearDashMonthDashDay(): TextualYearMonthDay {
        return (this.wallDate.getUTCFullYear() + '-' + (this.wallDate.getUTCMonth() + 1).toString().padStart(2, NumeralSystem.WesternArabicNumerals.digitZero) + '-' + this.wallDate.getUTCDate().toString().padStart(2, NumeralSystem.WesternArabicNumerals.digitZero)) as TextualYearMonthDay;
    }

    public getGregorianCalendarYearDashMonth(): TextualYearMonth {
        return (this.wallDate.getUTCFullYear() + '-' + (this.wallDate.getUTCMonth() + 1).toString().padStart(2, NumeralSystem.WesternArabicNumerals.digitZero)) as TextualYearMonth;
    }

    public getMaxDayOfGregorianCalendarMonth(): number {
        const wallDate = new Date(this.wallDate.valueOf());
        wallDate.setUTCMonth(wallDate.getUTCMonth() + 1, 0);
        return wallDate.getUTCDate();
    }

    public getFirstDateTimeOfGregorianCalendarMonth(): DateTime {
        return this.set({ dayOfMonth: 1, hour: 0, minute: 0, second: 0, millisecond: 0 });
    }

    public getLastDateTimeOfGregorianCalendarMonth(): DateTime {
        return this.set({ dayOfMonth: this.getMaxDayOfGregorianCalendarMonth(), hour: 23, minute: 59, second: 59, millisecond: 999 });
    }

    public getFirstDateTimeOfGregorianCalendarDay(): DateTime {
        return this.set({ hour: 0, minute: 0, second: 0, millisecond: 0 });
    }

    public getLastDateTimeOfGregorianCalendarDay(): DateTime {
        return this.set({ hour: 23, minute: 59, second: 59, millisecond: 999 });
    }

    public getWeekDay(): WeekDay {
        return WeekDay.valueOf(this.wallDate.getUTCDay()) as WeekDay;
    }

    public getWeekDayDisplayName(options: DateTimeFormatOptions): string {
        if (!options || !options.localeData) {
            return '';
        }

        const names = options.localeData.weekdays;
        return names[this.wallDate.getUTCDay()] || '';
    }

    public getWeekDayDisplayShortName(options: DateTimeFormatOptions): string {
        if (!options || !options.localeData) {
            return '';
        }

        const names = options.localeData.weekdaysShort;
        return names[this.wallDate.getUTCDay()] || '';
    }

    public getWeekDayDisplayMinName(options: DateTimeFormatOptions): string {
        if (!options || !options.localeData) {
            return '';
        }

        const names = options.localeData.weekdaysMin;
        return names[this.wallDate.getUTCDay()] || '';
    }

    public getHour(): number {
        return this.wallDate.getUTCHours();
    }

    public getMinute(): number {
        return this.wallDate.getUTCMinutes();
    }

    public getSecond(): number {
        return this.wallDate.getUTCSeconds();
    }

    public getDisplayAMPM(options: DateTimeFormatOptions): string {
        if (!options || !options.localeData) {
            return '';
        }

        return options.localeData.meridiem[isPM(this.getHour()) ? 1 : 0];
    }

    public getTimezoneUtcOffsetMinutes(): number {
        return isDefined(this.timezoneOffset) ? this.timezoneOffset : (this.wallDate.valueOf() - this.millisecondUnixTime) / 60000;
    }

    public setTimezoneByUtcOffsetMinutes(utcOffset: number): DateTime {
        return new NativeDateTime(this.millisecondUnixTime, utcOffset);
    }

    public setTimezoneByIANATimeZoneName(timezoneName: string): DateTime {
        try {
            return new NativeDateTime(this.millisecondUnixTime, timezoneName);
        } catch (ex) {
            if (!(ex instanceof RangeError)) {
                throw ex;
            }

            logger.error(`cannot set timezone "${timezoneName}", because timezone is invalid`);
            return this.clone();
        }
    }

    public add(amount: number, unit: DateTimeUnit): DateTime {
        if (!isInteger(amount)) {
            logger.warn(`cannot add ${amount} ${unit} to date time, because amount is not an integer`);
            throw new Error('amount must be an integer');
        }

        if (amount === 0) {
            return this.clone();
        }

        if (unit === 'hours' || unit === 'minutes' || unit === 'seconds') {
            const scale = unit === 'hours' ? 3600000 : unit === 'minutes' ? 60000 : 1000;
            return this.cloneWithMillisecondUnixTime(this.millisecondUnixTime + amount * scale);
        }

        const wallDate = new Date(this.wallDate.valueOf());

        if (unit === 'days') {
            wallDate.setUTCDate(wallDate.getUTCDate() + amount);
        } else if (unit === 'months' || unit === 'years') {
            const months = amount * (unit === 'years' ? 12 : 1);
            const day = wallDate.getUTCDate();
            wallDate.setUTCMonth(wallDate.getUTCMonth() + months, 1);

            const lastDay = new Date(wallDate.valueOf());
            lastDay.setUTCMonth(lastDay.getUTCMonth() + 1, 0);
            wallDate.setUTCDate(Math.min(day, lastDay.getUTCDate()));
        }

        return this.cloneWithMillisecondUnixTime(NativeDateTime.getMillisecondUnixTimeFromWallDate(wallDate, this.timezoneName ?? this.timezoneOffset, this.getTimezoneUtcOffsetMinutes()));
    }

    public subtract(amount: number, unit: DateTimeUnit): DateTime {
        return this.add(-amount, unit);
    }

    public set(value: DateTimeSetObject): DateTime {
        if (getObjectOwnFieldCount(value) === 0) {
            return this.clone();
        }

        const wallDate = new Date(this.wallDate.valueOf());

        if (isInteger(value.year)) {
            const month = wallDate.getUTCMonth();
            const day = wallDate.getUTCDate();
            wallDate.setUTCFullYear(value.year, month, 1);

            const lastDay = new Date(wallDate.valueOf());
            lastDay.setUTCMonth(month + 1, 0);
            wallDate.setUTCDate(Math.min(day, lastDay.getUTCDate()));
        }

        if (isInteger(value.month)) {
            const day = wallDate.getUTCDate();
            wallDate.setUTCMonth(value.month - 1, 1);

            const lastDay = new Date(wallDate.valueOf());
            lastDay.setUTCMonth(lastDay.getUTCMonth() + 1, 0);
            wallDate.setUTCDate(Math.min(day, lastDay.getUTCDate()));
        }

        if (isInteger(value.dayOfMonth)) {
            wallDate.setUTCDate(value.dayOfMonth);
        }

        if (isInteger(value.hour)) {
            wallDate.setUTCHours(value.hour);
        }

        if (isInteger(value.minute)) {
            wallDate.setUTCMinutes(value.minute);
        }

        if (isInteger(value.second)) {
            wallDate.setUTCSeconds(value.second);
        }

        if (isInteger(value.millisecond)) {
            wallDate.setUTCMilliseconds(value.millisecond);
        }

        return this.cloneWithMillisecondUnixTime(NativeDateTime.getMillisecondUnixTimeFromWallDate(wallDate, this.timezoneName ?? this.timezoneOffset, this.getTimezoneUtcOffsetMinutes()));
    }

    public getDayDifference(dateTime: DateTime): number {
        const startDate = this.getFirstDateTimeOfGregorianCalendarDay();
        const endDate = this.add(dateTime.getUnixTime() - this.getUnixTime(), 'seconds').getFirstDateTimeOfGregorianCalendarDay();
        const offsetDifference = (endDate.getTimezoneUtcOffsetMinutes() - startDate.getTimezoneUtcOffsetMinutes()) * 60;
        return Math.trunc((endDate.getUnixTime() - startDate.getUnixTime() + offsetDifference) / 86400);
    }

    public toGregorianCalendarYearMonthDay(): YearMonthDay {
        return {
            year: this.wallDate.getUTCFullYear(),
            month: this.wallDate.getUTCMonth() + 1,
            day: this.wallDate.getUTCDate()
        };
    }

    public toGregorianCalendarYear0BasedMonth(): Year0BasedMonth {
        return {
            year: this.wallDate.getUTCFullYear(),
            month0base: this.wallDate.getUTCMonth()
        };
    }

    public format(format: string, options: DateTimeFormatOptions): string {
        let result = '';

        this.doFormat(format, options, (token: string, formattedValue: string) => {
            result += formattedValue;
        }, (token) => {
            result += token;
        });

        return result;
    }

    public formatToParts(format: string, options: DateTimeFormatOptions, editableTokens?: string): DateTimePart[] {
        const editableTokenRegex: RegExp | undefined = editableTokens ? new RegExp(`^[${editableTokens}]+$`) : undefined;
        const result: DateTimePart[] = [];

        this.doFormat(format, options, (token: string, formattedValue: string) => {
            result.push({
                token: token,
                value: formattedValue,
                editable: editableTokenRegex ? editableTokenRegex.test(token) : false
            });
        }, (token) => {
            result.push({
                token: token,
                value: token,
                editable: false
            });
        });

        return result;
    }

    public static parse(text: string, format: string, options: DateTimeFormatOptions): DateTime | undefined {
        const values = NativeDateTime.parseTokens(text, format, options);

        if (!values) {
            return undefined;
        }

        if ((isInteger(values.month) && !isInteger(values.year))
            || (isInteger(values.day) && !isInteger(values.month))
            || (isInteger(values.weekday) && !isInteger(values.day))
            || (isInteger(values.minute) && !isInteger(values.hour))
            || (isInteger(values.second) && !isInteger(values.minute))) {
            logger.warn(`cannot parse date time "${text}" with format "${format}", because missing dependent date time fields`);
            return undefined;
        }

        let { year, month, day, hour } = values;

        if (values.has12HourToken && isInteger(hour) && (hour < 1 || hour > 12)) {
            logger.warn(`cannot parse date time "${text}" with format "${format}", because 12-hour value "${hour}" is out of range`);
            return undefined;
        }

        if (values.meridiem && !isInteger(year) && !isInteger(hour)) {
            logger.warn(`cannot parse date time "${text}" with format "${format}", because meridiem requires an hour`);
            return undefined;
        }

        if (values.meridiem && isInteger(hour)) {
            const pmText = options.numeralSystem.replaceLocalizedDigitsToWesternArabicDigits(options.localeData.meridiem[1]);
            const isPM = values.meridiem.toLowerCase() === pmText.toLowerCase();

            if (isPM && hour < 12) {
                hour += 12;
            } else if (!isPM && hour === 12) {
                hour = 0;
            }
        }

        if (options.calendarType === CalendarType.Gregorian) {
            if (values.isShortYear && isInteger(year)) {
                year += year > 68 ? 1900 : 2000;
            }
        } else if (options.calendarType === CalendarType.Buddhist) {
            if (isInteger(year)) {
                if (values.isShortYear) {
                    const currentYear = gregorianYearToBuddhistYear(new Date().getFullYear());
                    year += Math.floor(currentYear / 100) * 100;
                }

                year = buddhistYearToGregorianYear(year);
            }
        } else if (options.calendarType === CalendarType.Persian) {
            if (isInteger(year)) {
                if (values.isShortYear) {
                    const currentYear = toJalaali(new Date()).jy;
                    year += Math.floor(currentYear / 100) * 100;
                }

                month = month ?? 1;
                day = day ?? 1;

                if (!isValidJalaaliDate(year, month, day)) {
                    logger.warn(`cannot parse date time "${text}" with format "${format}", because invalid persian date`);
                    return undefined;
                }

                const gregorianDate = toGregorian(year, month, day);
                year = gregorianDate.gy;
                month = gregorianDate.gm;
                day = gregorianDate.gd;
            }
        } else {
            logger.warn(`cannot parse date time "${text}" with format "${format}", because unsupported calendar type "${options.calendarType}"`);
            return undefined;
        }

        const currentDateTime = new NativeDateTime(Date.now(), NativeDateTime.defaultTimezoneName);
        const parsedYear = year ?? currentDateTime.getGregorianCalendarYear();
        const parsedMonth = month ?? (isInteger(year) ? 1 : currentDateTime.getGregorianCalendarMonth());
        const parsedDay = day ?? (isInteger(year) ? 1 : currentDateTime.getGregorianCalendarDay());
        const parsedHour = hour ?? 0;
        const minute = values.minute ?? 0;
        const second = values.second ?? 0;
        const wallDate = new Date(0);
        wallDate.setUTCFullYear(parsedYear, parsedMonth - 1, parsedDay);
        wallDate.setUTCHours(0, 0, 0, 0);

        if (wallDate.getUTCFullYear() !== parsedYear ||
            wallDate.getUTCMonth() !== parsedMonth - 1 ||
            wallDate.getUTCDate() !== parsedDay ||
            parsedHour < 0 || parsedHour > 24 || (parsedHour === 24 && (minute !== 0 || second !== 0)) ||
            minute < 0 || minute > 59 ||
            second < 0 || second > 59) {
            logger.warn(`cannot parse date time "${text}" with format "${format}", because date time is invalid`);
            return undefined;
        }

        wallDate.setUTCHours(parsedHour, minute, second, 0);

        const baseDateTime = isInteger(values.timezoneOffsetMinutes) ? new NativeDateTime(0, values.timezoneOffsetMinutes) : currentDateTime;
        const dateTime = baseDateTime.cloneWithMillisecondUnixTime(NativeDateTime.getMillisecondUnixTimeFromWallDate(wallDate, baseDateTime.timezoneName ?? baseDateTime.timezoneOffset));

        if (isInteger(values.weekday) && values.weekday !== dateTime.getWeekDay().type) {
            logger.warn(`cannot parse date time "${text}" with format "${format}", because weekday does not match the date`);
            return undefined;
        }

        return dateTime;
    }

    public static ofUnixTime(unixTime: number): DateTime {
        return new NativeDateTime(unixTime * 1000, NativeDateTime.defaultTimezoneName);
    }

    public static ofFullDateTime(year: number, month: number, day: number, hour: number, minute: number, second: number, millisecond: number): DateTime {
        return NativeDateTime.now().set({ year: year, month: month, dayOfMonth: day, hour: hour, minute: minute, second: second, millisecond: millisecond });
    }

    public static now(): DateTime {
        return new NativeDateTime(Date.now(), NativeDateTime.defaultTimezoneName);
    }

    private clone(): NativeDateTime {
        return this.cloneWithMillisecondUnixTime(this.millisecondUnixTime);
    }

    private cloneWithMillisecondUnixTime(millisecondUnixTime: number): NativeDateTime {
        if (isString(this.timezoneName) && this.timezoneName) {
            return new NativeDateTime(millisecondUnixTime, this.timezoneName);
        } else {
            return new NativeDateTime(millisecondUnixTime, this.timezoneOffset);
        }
    }

    private doFormat(format: string, options: DateTimeFormatOptions, matchedFunc: (token: string, formattedValue: string) => void, unmatchedFunc: (token: string) => void): void {
        let i = 0;

        while (i < format.length) {
            let matched = false;
            for (let len = 4; len > 0; len--) {
                const token = format.substring(i, i + len);
                const formatFunc = NativeDateTime.tokenFormatFuncs[token];

                if (isFunction(formatFunc)) {
                    const formattedResult: DateTimeFormatResult = formatFunc(this, options);
                    let formattedValue: string = formattedResult.value.toString();

                    if (isDefined(formattedResult.minNumeralLength)) {
                        formattedValue = formattedValue.padStart(formattedResult.minNumeralLength, NumeralSystem.WesternArabicNumerals.digitZero);
                    }

                    if (isDefined(formattedResult.maxLength) && formattedValue.length > formattedResult.maxLength) {
                        formattedValue = formattedValue.substring(formattedValue.length - formattedResult.maxLength);
                    }

                    if (isNumber(formattedResult.value)) {
                        if (options && options.numeralSystem) {
                            formattedValue = options.numeralSystem.replaceWesternArabicDigitsToLocalizedDigits(formattedValue);
                        }
                    } else if (isString(formattedValue)) {
                        if (formattedResult.hasNumeral && options && options.numeralSystem) {
                            formattedValue = options.numeralSystem.replaceWesternArabicDigitsToLocalizedDigits(formattedValue);
                        }
                    }

                    matchedFunc(token, formattedValue);
                    i += len;
                    matched = true;
                    break;
                }
            }

            if (!matched) {
                unmatchedFunc(format[i] as string);
                i++;
            }
        }
    }

    private getChineseDateInfo(localeData: ChineseCalendarLocaleData): ChineseYearMonthDayInfo | undefined {
        if (!this.chineseDateInfo) {
            const wallDate = this.wallDate;
            this.chineseDateInfo = getChineseYearMonthDayInfo({
                year: wallDate.getUTCFullYear(),
                month: wallDate.getUTCMonth() + 1,
                day: wallDate.getUTCDate()
            }, localeData);
        }

        return this.chineseDateInfo;
    }

    private getPersianDateInfo(): JalaaliDate {
        if (!this.persianDateInfo) {
            const wallDate = this.wallDate;
            this.persianDateInfo = toJalaali(wallDate.getUTCFullYear(), wallDate.getUTCMonth() + 1, wallDate.getUTCDate());
        }

        return this.persianDateInfo;
    }

    static isGregorianCalendarYearFirstTime(dateTime: NativeDateTime): boolean {
        const firstDateTime = dateTime.set({ month: 1, dayOfMonth: 1, hour: 0, minute: 0, second: 0, millisecond: 0 });
        return dateTime.getUnixTime() === firstDateTime.getUnixTime();
    }

    static isGregorianCalendarYearLastTime(dateTime: NativeDateTime): boolean {
        const lastDateTime = dateTime.set({ month: 12, dayOfMonth: 31, hour: 23, minute: 59, second: 59, millisecond: 999 });
        return dateTime.getUnixTime() === lastDateTime.getUnixTime();
    }

    static isGregorianCalendarMonthFirstTime(dateTime: NativeDateTime): boolean {
        return dateTime.getUnixTime() === dateTime.getFirstDateTimeOfGregorianCalendarMonth().getUnixTime();
    }

    static isGregorianCalendarMonthLastTime(dateTime: NativeDateTime): boolean {
        return dateTime.getUnixTime() === dateTime.getLastDateTimeOfGregorianCalendarMonth().getUnixTime();
    }

    private static getMillisecondUnixTimeFromWallDate(wallDate: Date, timezoneNameOrOffset?: string | number, preferredOffset?: number): number {
        const timezoneName = isString(timezoneNameOrOffset) ? timezoneNameOrOffset : undefined;
        const timezoneOffset = isInteger(timezoneNameOrOffset) ? timezoneNameOrOffset : undefined;

        if (!timezoneName) {
            if (isInteger(timezoneOffset)) {
                return wallDate.valueOf() - timezoneOffset * 60000;
            }

            const date = new Date(0);
            date.setFullYear(wallDate.getUTCFullYear(), wallDate.getUTCMonth(), wallDate.getUTCDate());
            date.setHours(wallDate.getUTCHours(), wallDate.getUTCMinutes(), wallDate.getUTCSeconds(), wallDate.getUTCMilliseconds());
            return date.valueOf();
        }

        if (!isInteger(wallDate.valueOf())) {
            return Number.NaN;
        }

        // Check both sides of timezone transitions, including skipped calendar dates.
        const offsets = new Set<number>();
        const wallTime = wallDate.valueOf();
        offsets.add(NativeDateTime.getTimezoneOffset(new Date(wallTime - 172800000), timezoneName));
        offsets.add(NativeDateTime.getTimezoneOffset(new Date(wallTime), timezoneName));
        offsets.add(NativeDateTime.getTimezoneOffset(new Date(wallTime + 172800000), timezoneName));

        let firstCandidate: number | undefined;
        let forwardCandidate: number | undefined;
        let forwardDifference = Infinity;

        for (const offset of offsets) {
            const candidate = wallTime - offset * 60000;
            const actualOffset = NativeDateTime.getTimezoneOffset(new Date(candidate), timezoneName);
            const difference = candidate + actualOffset * 60000 - wallTime;

            if (difference === 0) {
                if (offset === preferredOffset) {
                    return candidate;
                }

                firstCandidate = isDefined(firstCandidate) ? Math.min(firstCandidate, candidate) : candidate;
            } else if (difference > 0 && difference < forwardDifference) {
                forwardCandidate = candidate;
                forwardDifference = difference;
            }
        }

        return firstCandidate ?? forwardCandidate ?? Number.NaN;
    }

    private static getTimezoneOffset(date: Date, timezoneName: string): number {
        if (!isInteger(date.valueOf())) {
            return Number.NaN;
        }

        let formatter = NativeDateTime.cachedTimezoneFormatters[timezoneName];

        if (!formatter || !Object.prototype.hasOwnProperty.call(NativeDateTime.cachedTimezoneFormatters, timezoneName)) {
            formatter = new Intl.DateTimeFormat('en-US', {
                timeZone: timezoneName,
                calendar: 'gregory',
                numberingSystem: 'latn',
                era: 'short',
                year: 'numeric',
                month: '2-digit',
                day: '2-digit',
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
                hourCycle: 'h23'
            });

            NativeDateTime.cachedTimezoneFormatters[timezoneName] = formatter;
        }

        let era: string = '';
        let year: number = 0;
        let month: number = 0;
        let day: number = 0;
        let hour: number = 0;
        let minute: number = 0;
        let second: number = 0;

        for (const part of formatter.formatToParts(date)) {
            if (part.type === 'era') {
                era = part.value;
            } else if (part.type === 'year') {
                year = parseInt(part.value);
            } else if (part.type === 'month') {
                month = parseInt(part.value);
            } else if (part.type === 'day') {
                day = parseInt(part.value);
            } else if (part.type === 'hour') {
                hour = parseInt(part.value);
            } else if (part.type === 'minute') {
                minute = parseInt(part.value);
            } else if (part.type === 'second') {
                second = parseInt(part.value);
            }
        }

        if (era === 'BC') {
            year = 1 - year;
        }

        const wallDate = new Date(0);
        wallDate.setUTCFullYear(year, month - 1, day);
        wallDate.setUTCHours(hour, minute, second, date.getUTCMilliseconds());

        return (wallDate.valueOf() - date.valueOf()) / 60000;
    }

    private static parseTokens(text: string, format: string, options: DateTimeFormatOptions): ParsedDateTimeValues | undefined {
        const normalizedText = options.numeralSystem.replaceLocalizedDigitsToWesternArabicDigits(text);
        const values: ParsedDateTimeValues = {};
        let formatIndex = 0;
        let textIndex = 0;

        while (formatIndex < format.length) {
            let matched = false;

            for (let length = 4; length > 0; length--) {
                const token = format.substring(formatIndex, formatIndex + length);

                if (!isFunction(NativeDateTime.tokenFormatFuncs[token])) {
                    continue;
                }

                const tokenText = NativeDateTime.parseTokenText(normalizedText, textIndex, token, options, values);

                if (!isString(tokenText)) {
                    return undefined;
                }

                textIndex += tokenText.length;
                formatIndex += token.length;
                matched = true;
                break;
            }

            if (!matched) {
                if (normalizedText[textIndex] !== format[formatIndex]) {
                    return undefined;
                }

                textIndex++;
                formatIndex++;
            }
        }

        if (textIndex !== normalizedText.length || getObjectOwnFieldCount(values) < 1) {
            return undefined;
        }

        return values;
    }

    private static parseTokenText(text: string, textIndex: number, token: string, options: DateTimeFormatOptions, values: ParsedDateTimeValues): string | undefined {
        if (token === 'Z') {
            const timezoneText = NativeDateTime.parseTimezoneText(text, textIndex);

            if (!timezoneText) {
                return undefined;
            }

            values.timezoneOffsetMinutes = getUtcOffsetMinutesByUtcOffset(timezoneText);

            if (!isDefined(values.timezoneOffsetMinutes)) {
                logger.warn(`cannot parse date time text "${text}", because timezone "${timezoneText}" is not a valid utc offset`);
                return undefined;
            }

            return timezoneText;
        }

        let names: string[] = [];

        if (token === 'MMMM') {
            names = options.calendarType === CalendarType.Persian ? options.persianCalendarLocaleData.monthNames : options.localeData.months;
        } else if (token === 'MMM') {
            names = options.calendarType === CalendarType.Persian ? options.persianCalendarLocaleData.monthShortNames : options.localeData.monthsShort;
        } else if (token === 'dddd') {
            names = options.localeData.weekdays;
        } else if (token === 'ddd') {
            names = options.localeData.weekdaysShort;
        } else if (token === 'dd') {
            names = options.localeData.weekdaysMin;
        } else if (token === 'A') {
            names = options.localeData.meridiem;
        } else {
            return NativeDateTime.parseNumericToken(text, textIndex, token, values);
        }

        let matchedText: string | undefined = undefined;
        let matchedIndex = -1;

        for (const [name, index] of itemAndIndex(names)) {
            const normalizedName = options.numeralSystem.replaceLocalizedDigitsToWesternArabicDigits(name);
            const inputText = text.substring(textIndex, textIndex + normalizedName.length);

            if (inputText.toLowerCase() === normalizedName.toLowerCase() && (!matchedText || inputText.length > matchedText.length)) {
                matchedText = inputText;
                matchedIndex = index;
            }
        }

        if (!matchedText) {
            logger.warn(`cannot parse date time text "${text}", because cannot match any name for token "${token}" at text index ${textIndex}`);
            return undefined;
        }

        if (token === 'MMM' || token === 'MMMM') {
            values.month = matchedIndex + 1;
        } else if (token === 'A') {
            values.meridiem = matchedText;
        } else {
            values.weekday = matchedIndex;
        }

        return matchedText;
    }

    private static parseNumericToken(text: string, textIndex: number, token: string, values: ParsedDateTimeValues): string | undefined {
        const maxLength = token === 'YYYY' ? 4 : 2;
        const startsWithZero = token.length === 1 && text[textIndex] === '0';

        if (startsWithZero && (token === 'M' || token === 'D' || token === 'h')) {
            logger.warn(`cannot parse date time text "${text}", because token "${token}" does not allow leading zero at text index ${textIndex}`);
            return undefined;
        }

        const digits = NativeDateTime.parseDigitText(text, textIndex, token.length, startsWithZero ? 1 : maxLength);

        if (!digits) {
            logger.warn(`cannot parse date time text "${text}", because cannot parse digits for token "${token}" at text index ${textIndex}`);
            return undefined;
        }

        const value = parseInt(digits, 10);

        if (token === 'YYYY' || token === 'YY') {
            values.year = value;
            values.isShortYear = token === 'YY';
        } else if (token === 'M' || token === 'MM') {
            values.month = value;
        } else if (token === 'D' || token === 'DD') {
            values.day = value;
        } else if (token === 'H' || token === 'HH' || token === 'h' || token === 'hh') {
            values.hour = value;

            if (token === 'h' || token === 'hh') {
                values.has12HourToken = true;
            }
        } else if (token === 'm' || token === 'mm') {
            values.minute = value;
        } else if (token === 's' || token === 'ss') {
            values.second = value;
        } else {
            logger.warn(`cannot parse date time text "${text}", because unknown numeric token "${token}"`);
            return undefined;
        }

        return digits;
    }

    private static parseTimezoneText(text: string, textIndex: number): string | undefined {
        if (text[textIndex]?.toUpperCase() === 'Z') {
            return text[textIndex];
        }

        if (text[textIndex] !== '+' && text[textIndex] !== '-') {
            logger.warn(`cannot parse date time text "${text}", because timezone at text index ${textIndex} is neither "Z" nor starts with "+" or "-"`);
            return undefined;
        }

        const hours = NativeDateTime.parseDigitText(text, textIndex + 1, 2, 2);

        if (!hours) {
            logger.warn(`cannot parse date time text "${text}", because cannot parse timezone hours at text index ${textIndex + 1}`);
            return undefined;
        }

        let minuteIndex = textIndex + 3;

        if (text[minuteIndex] === ':') {
            minuteIndex++;
        }

        const minutes = NativeDateTime.parseDigitText(text, minuteIndex, 2, 2);

        if (!minutes) {
            if (minuteIndex === textIndex + 3) {
                return text.substring(textIndex, minuteIndex);
            }

            logger.warn(`cannot parse date time text "${text}", because cannot parse timezone minutes at text index ${minuteIndex}`);
            return undefined;
        }

        return text.substring(textIndex, minuteIndex + 2);
    }

    private static parseDigitText(text: string, textIndex: number, minLength: number, maxLength: number): string | undefined {
        let endIndex = textIndex;

        while (endIndex < text.length && endIndex - textIndex < maxLength) {
            if (!NumeralSystem.WesternArabicNumerals.isDigit(text[endIndex] as string)) {
                break;
            }

            endIndex++;
        }

        if (endIndex - textIndex < minLength) {
            logger.warn(`cannot parse date time text "${text}", because expected at least ${minLength} digit(s) at text index ${textIndex}`);
            return undefined;
        }

        return text.substring(textIndex, endIndex);
    }
}

export function setDefaultTimezone(timezoneName: string = ''): void {
    if (timezoneName) {
        try {
            new Intl.DateTimeFormat('en-US', { timeZone: timezoneName });
        } catch (ex) {
            if (!(ex instanceof RangeError)) {
                throw ex;
            }

            logger.error(`cannot set default timezone "${timezoneName}", because timezone is invalid`);
            timezoneName = '';
        }
    }

    NativeDateTime.defaultTimezoneName = timezoneName;
}

export function getAllowedGregorianYearRange(): [number, number] {
    return [2000, new Date().getFullYear() + 5];
}

export function isAllowedYear(year: number, calendarType: CalendarType): boolean {
    const [minYear, maxYear] = getAllowedGregorianYearRange();

    if (calendarType === CalendarType.Gregorian) {
        return year >= minYear && year <= maxYear;
    } else if (calendarType === CalendarType.Buddhist) {
        year = buddhistYearToGregorianYear(year);
        return year >= minYear && year <= maxYear;
    } else if (calendarType === CalendarType.Persian) {
        const minPersianYear = toJalaali(minYear, 1, 1).jy;
        const maxPersianYear = toJalaali(maxYear, 12, 31).jy;
        return year >= minPersianYear && year <= maxPersianYear;
    } else {
        return false;
    }
}

export function isAllowedMonth1Base(dateTime: DateTime, month1base: number, calendarType: CalendarType): boolean {
    if (calendarType === CalendarType.Gregorian) {
        return month1base >= 1 && month1base <= 12;
    } else if (calendarType === CalendarType.Buddhist) {
        return month1base >= 1 && month1base <= 12;
    } else if (calendarType === CalendarType.Persian) {
        return month1base >= 1 && month1base <= 12;
    } else {
        return false;
    }
}

export function isAllowedDayOfMonth(dateTime: DateTime, dayOfMonth: number, calendarType: CalendarType): boolean {
    if (calendarType === CalendarType.Gregorian) {
        return dayOfMonth >= 1 && dayOfMonth <= dateTime.getMaxDayOfGregorianCalendarMonth();
    } else if (calendarType === CalendarType.Buddhist) {
        return dayOfMonth >= 1 && dayOfMonth <= dateTime.getMaxDayOfGregorianCalendarMonth();
    } else if (calendarType === CalendarType.Persian) {
        const persianDate = toJalaali(dateTime.getGregorianCalendarYear(), dateTime.getGregorianCalendarMonth(), dateTime.getGregorianCalendarDay());
        return dayOfMonth >= 1 && dayOfMonth <= jalaaliMonthLength(persianDate.jy, persianDate.jm);
    } else {
        return false;
    }
}

export function isYear0BasedMonthValid(year: number, month0base: number): boolean {
    if (!isNumber(year) || !isNumber(month0base)) {
        return false;
    }

    return year > 0 && month0base >= 0 && month0base <= 11;
}

export function isYear1BasedMonthValid(year: number, month1base: number): boolean {
    if (!isNumber(year) || !isNumber(month1base)) {
        return false;
    }

    return year > 0 && month1base >= 1 && month1base <= 12;
}

export function getYear0BasedMonthObjectFromUnixTime(unixTime: number): Year0BasedMonth {
    const datetime = NativeDateTime.ofUnixTime(unixTime);

    return {
        year: datetime.getGregorianCalendarYear(),
        month0base: datetime.getGregorianCalendarMonth() - 1
    };
}

export function getYear0BasedMonthObjectFromString(yearMonth: TextualYearMonth | ''): Year0BasedMonth | null {
    if (!isString(yearMonth)) {
        return null;
    }

    const items = yearMonth.split('-');

    if (items.length !== 2) {
        return null;
    }

    const year = parseInt(items[0] as string);
    const month0base = parseInt(items[1] as string) - 1;

    if (!isYear0BasedMonthValid(year, month0base)) {
        return null;
    }

    return {
        year: year,
        month0base: month0base
    };
}

export function getYear1BasedMonthObjectFromString(yearMonth: TextualYearMonth | ''): Year1BasedMonth | null {
    if (!isString(yearMonth)) {
        return null;
    }

    const items = yearMonth.split('-');

    if (items.length !== 2) {
        return null;
    }

    const year = parseInt(items[0] as string);
    const month1base = parseInt(items[1] as string);

    if (!isYear1BasedMonthValid(year, month1base)) {
        return null;
    }

    return {
        year: year,
        month1base: month1base
    };
}

export function getYearMonthStringFromYear0BasedMonthObject(yearMonth: Year0BasedMonth | null): TextualYearMonth | '' {
    if (!yearMonth || !isYear0BasedMonthValid(yearMonth.year, yearMonth.month0base)) {
        return '';
    }

    return (`${yearMonth.year}-${yearMonth.month0base + 1}`) as TextualYearMonth;
}

export function getHourIn12HourFormat(hour: number): number {
    hour = hour % 12;

    if (hour === 0) {
        hour = 12;
    }

    return hour;
}

export function isPM(hour: number): boolean {
    if (hour > 11) {
        return true;
    } else {
        return false;
    }
}

export function isUnixTimeYearMonthDayEquals(unixTime1: number, unixTime2: number): boolean {
    const date1 = NativeDateTime.ofUnixTime(unixTime1);
    const date2 = NativeDateTime.ofUnixTime(unixTime2);

    return date1.getGregorianCalendarYear() === date2.getGregorianCalendarYear() && date1.getGregorianCalendarMonth() === date2.getGregorianCalendarMonth() && date1.getGregorianCalendarDay() === date2.getGregorianCalendarDay();
}

export function isUnixTimeYearMonthDayHourEquals(unixTime1: number, unixTime2: number): boolean {
    const date1 = NativeDateTime.ofUnixTime(unixTime1);
    const date2 = NativeDateTime.ofUnixTime(unixTime2);

    return date1.getGregorianCalendarYear() === date2.getGregorianCalendarYear() && date1.getGregorianCalendarMonth() === date2.getGregorianCalendarMonth() && date1.getGregorianCalendarDay() === date2.getGregorianCalendarDay() && date1.getHour() === date2.getHour();
}

export function getUtcOffsetByUtcOffsetMinutes(utcOffsetMinutes: number): string {
    const offsetHours = Math.trunc(Math.abs(utcOffsetMinutes) / 60);
    const offsetMinutes = Math.trunc(Math.abs(utcOffsetMinutes)) - offsetHours * 60;

    const finalOffsetHours = offsetHours.toString().padStart(2, NumeralSystem.WesternArabicNumerals.digitZero);
    const finalOffsetMinutes = offsetMinutes.toString().padStart(2, NumeralSystem.WesternArabicNumerals.digitZero);

    if (utcOffsetMinutes >= 0) {
        return `+${finalOffsetHours}:${finalOffsetMinutes}`;
    } else {
        return `-${finalOffsetHours}:${finalOffsetMinutes}`;
    }
}

export function getUtcOffsetMinutesByUtcOffset(utcOffset: string): number | undefined {
    if (utcOffset.toUpperCase() === 'Z') {
        return 0;
    }

    if ((utcOffset.length !== 3 && utcOffset.length !== 5 && utcOffset.length !== 6) || (utcOffset[0] !== '+' && utcOffset[0] !== '-')) {
        return undefined;
    }

    if (utcOffset.length === 6 && utcOffset[3] !== ':') {
        return undefined;
    }

    for (let index = 1; index < utcOffset.length; index++) {
        if (utcOffset.length === 6 && index === 3) {
            continue;
        }

        if (!NumeralSystem.WesternArabicNumerals.isDigit(utcOffset[index] as string)) {
            return undefined;
        }
    }

    const offsetHours = parseInt(utcOffset.substring(1, 3), 10);
    const offsetMinutes = utcOffset.length === 3 ? 0 : parseInt(utcOffset.substring(utcOffset.length - 2), 10);

    if (offsetHours > 23 || offsetMinutes > 59) {
        return undefined;
    }

    const totalOffsetMinutes = offsetHours * 60 + offsetMinutes;

    if ((utcOffset[0] === '+' && totalOffsetMinutes > EASTERNMOST_TIMEZONE_UTC_OFFSET)
        || (utcOffset[0] === '-' && totalOffsetMinutes > -WESTERNMOST_TIMEZONE_UTC_OFFSET)) {
        return undefined;
    }

    if (utcOffset[0] === '-' && totalOffsetMinutes !== 0) {
        return -totalOffsetMinutes;
    } else {
        return totalOffsetMinutes;
    }
}

export function getTimezoneOffset(unixTime: number, timezone?: string): string {
    return getUtcOffsetByUtcOffsetMinutes(getTimezoneOffsetMinutes(unixTime, timezone));
}

export function getTimezoneOffsetMinutes(unixTime: number, timezone?: string): number {
    const dateTime = NativeDateTime.ofUnixTime(unixTime);

    if (timezone) {
        return dateTime.setTimezoneByIANATimeZoneName(timezone).getTimezoneUtcOffsetMinutes();
    } else {
        return dateTime.getTimezoneUtcOffsetMinutes();
    }
}

export function getBrowserTimezoneOffset(unixTime: number): string {
    return getUtcOffsetByUtcOffsetMinutes(getBrowserTimezoneOffsetMinutes(unixTime));
}

export function getBrowserTimezoneOffsetMinutes(unixTime: number): number {
    const date = getLocalDatetimeFromUnixTime(getSameDateTimeWithBrowserTimezone(parseDateTimeFromUnixTime(unixTime)).getUnixTime());
    return -date.getTimezoneOffset();
}

export function getBrowserTimezoneName(): string {
    return new Intl.DateTimeFormat().resolvedOptions().timeZone;
}

export function getLocalDatetimeFromUnixTime(unixTime: number): Date {
    return new Date(unixTime * 1000);
}

export function getUnixTimeFromLocalDatetime(datetime: Date): number {
    return Math.floor(datetime.getTime() / 1000);
}

export function getSameDateTimeWithCurrentTimezone(dateTime: DateTime): DateTime {
    return NativeDateTime.now().set({
        year: dateTime.getGregorianCalendarYear(),
        month: dateTime.getGregorianCalendarMonth(),
        dayOfMonth: dateTime.getGregorianCalendarDay(),
        hour: dateTime.getHour(),
        minute: dateTime.getMinute(),
        second: dateTime.getSecond(),
        millisecond: 0
    });
}

export function getSameDateTimeWithBrowserTimezone(dateTime: DateTime): DateTime {
    return NativeDateTime.now().setTimezoneByIANATimeZoneName(getBrowserTimezoneName()).set({
        year: dateTime.getGregorianCalendarYear(),
        month: dateTime.getGregorianCalendarMonth(),
        dayOfMonth: dateTime.getGregorianCalendarDay(),
        hour: dateTime.getHour(),
        minute: dateTime.getMinute(),
        second: dateTime.getSecond(),
        millisecond: 0
    });
}

export function getSameDateTimeWithTimezoneOffset(dateTime: DateTime, utcOffset: number): DateTime {
    return NativeDateTime.now().setTimezoneByUtcOffsetMinutes(utcOffset).set({
        year: dateTime.getGregorianCalendarYear(),
        month: dateTime.getGregorianCalendarMonth(),
        dayOfMonth: dateTime.getGregorianCalendarDay(),
        hour: dateTime.getHour(),
        minute: dateTime.getMinute(),
        second: dateTime.getSecond(),
        millisecond: 0
    });
}

export function getCurrentDateTime(): DateTime {
    return NativeDateTime.now();
}

export function getCurrentUnixTime(): number {
    return NativeDateTime.now().getUnixTime();
}

export function getYearMonthDayDateTime(year: number, month: number, day: number): DateTime {
    return NativeDateTime.ofFullDateTime(year, month, day, 0, 0, 0, 0);
}

export function parseDateTimeFromUnixTime(unixTime: number): DateTime {
    return NativeDateTime.ofUnixTime(unixTime);
}

export function parseDateTimeFromUnixTimeWithBrowserTimezone(unixTime: number): DateTime {
    return NativeDateTime.ofUnixTime(unixTime).setTimezoneByIANATimeZoneName(getBrowserTimezoneName());
}

export function parseDateTimeFromUnixTimeWithTimezoneOffset(unixTime: number, utcOffset: number): DateTime {
    return NativeDateTime.ofUnixTime(unixTime).setTimezoneByUtcOffsetMinutes(utcOffset);
}

export function parseDateTimeFromKnownDateTimeFormat(dateTime: string, format: KnownDateTimeFormat, options: DateTimeFormatOptions): DateTime | undefined {
    return NativeDateTime.parse(dateTime, format.format, options);
}

export function parseDateTimeFromString(dateTime: string, format: string, options: DateTimeFormatOptions): DateTime | undefined {
    return NativeDateTime.parse(dateTime, format, options);
}

export function formatDateTime(dateTime: DateTime, format: string, options: DateTimeFormatOptions): string {
    return dateTime.format(format, options);
}

export function formatDateTimeToParts(dateTime: DateTime, format: string, options: DateTimeFormatOptions, editableTokens?: string): DateTimePart[] {
    return dateTime.formatToParts(format, options, editableTokens);
}

export function formatUnixTime(unixTime: number, format: string, options: DateTimeFormatOptions): string {
    return parseDateTimeFromUnixTime(unixTime).format(format, options);
}

export function formatCurrentTime(format: string, options: DateTimeFormatOptions): string {
    return NativeDateTime.now().format(format, options);
}

export function formatGregorianCalendarYearDashMonthDashDay(date: TextualYearMonthDay, format: string, options: DateTimeFormatOptions): string {
    return NativeDateTime.parse(date, KnownDateTimeFormat.DefaultDate.format, {
        ...options,
        calendarType: CalendarType.Gregorian
    })?.format(format, options) ?? '';
}

export function formatGregorianCalendarMonthDashDay(monthDay: TextualMonthDay, format: string, options: DateTimeFormatOptions): string {
    const year = NativeDateTime.now().getGregorianCalendarYear();
    return formatGregorianCalendarYearDashMonthDashDay(`${year}-${monthDay}`, format, options);
}

export function getLocalDateFromYearDashMonthDashDay(date: TextualYearMonthDay): Date | null {
    if (!isString(date)) {
        return null;
    }

    const items = date.split('-');

    if (items.length !== 3) {
        return null;
    }

    const year = parseInt(items[0] as string);
    const month = parseInt(items[1] as string);
    const day = parseInt(items[2] as string);

    if (!isNumber(year) || !isNumber(month) || !isNumber(day)) {
        return null;
    }

    if (year < 1000 || year > 9999 || month < 1 || month > 12 || day < 1 || day > 31) {
        return null;
    }

    const dateObj = new Date(year, month - 1, day);

    if (dateObj.getFullYear() !== year || dateObj.getMonth() !== (month - 1) || dateObj.getDate() !== day) {
        return null;
    }

    return dateObj;
}

export function getGregorianCalendarYearAndMonthFromLocalDate(date: Date): TextualYearMonthDay | '' {
    if (!date) {
        return '';
    }

    const year = date.getFullYear().toString().padStart(4, NumeralSystem.WesternArabicNumerals.digitZero);
    const month = (date.getMonth() + 1).toString().padStart(2, NumeralSystem.WesternArabicNumerals.digitZero);
    const day = (date.getDate()).toString().padStart(2, NumeralSystem.WesternArabicNumerals.digitZero);

    return (`${year}-${month}-${day}`) as TextualYearMonthDay;
}

export function getGregorianCalendarYearAndMonthFromUnixTime(unixTime: number): TextualYearMonth | '' {
    if (!unixTime) {
        return '';
    }

    return parseDateTimeFromUnixTime(unixTime).getGregorianCalendarYearDashMonth();
}

export function getGregorianCalendarYearMonthDays(yearMonth: Year1BasedMonth): number {
    return NativeDateTime.now().set({ year: yearMonth.year, month: yearMonth.month1base }).getMaxDayOfGregorianCalendarMonth();
}

export function getAMOrPM(hour: number): string {
    return isPM(hour) ? MeridiemIndicator.PM.name : MeridiemIndicator.AM.name;
}

export function getUnixTimeBeforeUnixTime(unixTime: number, amount: number, unit: DateTimeUnit): number {
    return NativeDateTime.ofUnixTime(unixTime).subtract(amount, unit).getUnixTime();
}

export function getUnixTimeAfterUnixTime(unixTime: number, amount: number, unit: DateTimeUnit): number {
    return NativeDateTime.ofUnixTime(unixTime).add(amount, unit).getUnixTime();
}

export function getDayDifference(yearMonthDay1: YearMonthDay, yearMonthDay2: YearMonthDay): number {
    const date1 = NativeDateTime.ofFullDateTime(yearMonthDay1.year, yearMonthDay1.month, yearMonthDay1.day, 0, 0, 0, 0);
    const date2 = NativeDateTime.ofFullDateTime(yearMonthDay2.year, yearMonthDay2.month, yearMonthDay2.day, 0, 0, 0, 0);
    return date1.getDayDifference(date2);
}

export function getTimeDifferenceHoursAndMinutes(timeDifferenceInMinutes: number): TimeDifference {
    const offsetHours = Math.trunc(Math.abs(timeDifferenceInMinutes) / 60);
    const offsetMinutes = Math.abs(timeDifferenceInMinutes) - offsetHours * 60;

    return {
        offsetHours: offsetHours,
        offsetMinutes: offsetMinutes,
    };
}

export function getTodayFirstUnixTime(): number {
    return NativeDateTime.now().getFirstDateTimeOfGregorianCalendarDay().getUnixTime();
}

export function getTodayLastUnixTime(): number {
    return NativeDateTime.now().getLastDateTimeOfGregorianCalendarDay().getUnixTime();
}

export function getThisWeekFirstUnixTime(firstDayOfWeek: WeekDayValue): number {
    const today = NativeDateTime.ofUnixTime(getTodayFirstUnixTime());

    if (!isNumber(firstDayOfWeek)) {
        firstDayOfWeek = 0;
    }

    let dayOfWeek = today.getWeekDay().type - firstDayOfWeek;

    if (dayOfWeek < 0) {
        dayOfWeek += 7;
    }

    return today.subtract(dayOfWeek, 'days').getUnixTime();
}

export function getThisWeekLastUnixTime(firstDayOfWeek: WeekDayValue): number {
    return NativeDateTime.ofUnixTime(getThisWeekFirstUnixTime(firstDayOfWeek)).add(7, 'days').subtract(1, 'seconds').getUnixTime();
}

export function getThisMonthFirstUnixTime(): number {
    return NativeDateTime.now().getFirstDateTimeOfGregorianCalendarMonth().getUnixTime();
}

export function getThisMonthLastUnixTime(): number {
    return NativeDateTime.now().getLastDateTimeOfGregorianCalendarMonth().getUnixTime();
}

export function getThisMonthSpecifiedDayFirstUnixTime(date: number): number {
    return NativeDateTime.now().set({ dayOfMonth: date, hour: 0, minute: 0, second: 0, millisecond: 0 }).getUnixTime();
}

export function getThisMonthSpecifiedDayLastUnixTime(date: number): number {
    return NativeDateTime.ofUnixTime(getThisMonthSpecifiedDayFirstUnixTime(date)).add(1, 'days').subtract(1, 'seconds').getUnixTime();
}

export function getThisYearFirstUnixTime(): number {
    const today = NativeDateTime.ofUnixTime(getTodayFirstUnixTime());
    return today.set({ month: 1, dayOfMonth: 1 }).getUnixTime();
}

export function getThisYearLastUnixTime(): number {
    return NativeDateTime.ofUnixTime(getThisYearFirstUnixTime()).add(1, 'years').subtract(1, 'seconds').getUnixTime();
}

export function getYearFirstDateTimeBySpecifiedDateTime(unixTime: number, utcOffset?: number): DateTime {
    let date = NativeDateTime.ofUnixTime(unixTime);

    if (isNumber(utcOffset)) {
        date = date.setTimezoneByUtcOffsetMinutes(utcOffset);
    }

    return date.set({ hour: 0, minute: 0, second: 0, millisecond: 0 }).set({ month: 1, dayOfMonth: 1 });
}

export function getYearLastDateTimeBySpecifiedUnixTime(unixTime: number, utcOffset?: number): DateTime {
    return getYearFirstDateTimeBySpecifiedDateTime(unixTime, utcOffset).add(1, 'years').subtract(1, 'seconds');
}

export function getQuarterFirstTimeTimeBySpecifiedUnixTime(unixTime: number, utcOffset?: number): DateTime {
    let date = NativeDateTime.ofUnixTime(unixTime);

    if (isNumber(utcOffset)) {
        date = date.setTimezoneByUtcOffsetMinutes(utcOffset);
    }

    date = date.set({ hour: 0, minute: 0, second: 0, millisecond: 0 });
    const month = date.getGregorianCalendarMonth();
    const quarterStartMonth = Math.floor((month - 1) / 3) * 3 + 1;
    return date.set({ month: quarterStartMonth, dayOfMonth: 1 });
}

export function getQuarterLastTimeTimeBySpecifiedUnixTime(unixTime: number, utcOffset?: number): DateTime {
    return getQuarterFirstTimeTimeBySpecifiedUnixTime(unixTime, utcOffset).add(3, 'months').subtract(1, 'seconds');
}

export function getMonthFirstDateTimeBySpecifiedUnixTime(unixTime: number, utcOffset?: number): DateTime {
    let date = NativeDateTime.ofUnixTime(unixTime);

    if (isNumber(utcOffset)) {
        date = date.setTimezoneByUtcOffsetMinutes(utcOffset);
    }

    return date.set({ hour: 0, minute: 0, second: 0, millisecond: 0 }).subtract(date.getGregorianCalendarDay() - 1, 'days');
}

export function getMonthLastDateTimeBySpecifiedUnixTime(unixTime: number, utcOffset?: number): DateTime {
    return getMonthFirstDateTimeBySpecifiedUnixTime(unixTime, utcOffset).add(1, 'months').subtract(1, 'seconds');
}

export function getDayFirstDateTimeBySpecifiedUnixTime(unixTime: number, utcOffset?: number): DateTime {
    let date = NativeDateTime.ofUnixTime(unixTime);

    if (isNumber(utcOffset)) {
        date = date.setTimezoneByUtcOffsetMinutes(utcOffset);
    }

    return date.set({ hour: 0, minute: 0, second: 0, millisecond: 0 });
}

export function getDayLastDateTimeBySpecifiedUnixTime(unixTime: number, utcOffset?: number): DateTime {
    return getDayFirstDateTimeBySpecifiedUnixTime(unixTime, utcOffset).add(1, 'days').subtract(1, 'seconds');
}

export function getBillingCycleFirstUnixTimeBySpecifiedUnixTime(unixTime: number, statementDate: number, utcOffset?: number): DateTime {
    let date = NativeDateTime.ofUnixTime(unixTime);

    if (isNumber(utcOffset)) {
        date = date.setTimezoneByUtcOffsetMinutes(utcOffset);
    }

    if (date.getGregorianCalendarDay() > statementDate) {
        date = date.set({ dayOfMonth: statementDate + 1, hour: 0, minute: 0, second: 0, millisecond: 0 });
    } else {
        date = date.set({ dayOfMonth: statementDate, hour: 0, minute: 0, second: 0, millisecond: 0 }).add(-1, 'months').add(1, 'days');
    }

    return date;
}

export function getBillingCycleLastUnixTimeBySpecifiedUnixTime(unixTime: number, statementDate: number, utcOffset?: number): DateTime {
    return getBillingCycleFirstUnixTimeBySpecifiedUnixTime(unixTime, statementDate, utcOffset).add(1, 'months').subtract(1, 'seconds');
}

export function getYearFirstUnixTime(year: number): number {
    return NativeDateTime.now().set({ year: year, month: 1, dayOfMonth: 1, hour: 0, minute: 0, second: 0, millisecond: 0 }).getUnixTime();
}

export function getYearLastUnixTime(year: number): number {
    return NativeDateTime.ofUnixTime(getYearFirstUnixTime(year)).add(1, 'years').subtract(1, 'seconds').getUnixTime();
}

export function getQuarterFirstUnixTime(yearQuarter: YearQuarter): number {
    return NativeDateTime.now().set({ year: yearQuarter.year, month: (yearQuarter.quarter - 1) * 3 + 1, dayOfMonth: 1, hour: 0, minute: 0, second: 0, millisecond: 0 }).getUnixTime();
}

export function getQuarterLastUnixTime(yearQuarter: YearQuarter): number {
    return NativeDateTime.ofUnixTime(getQuarterFirstUnixTime(yearQuarter)).add(3, 'months').subtract(1, 'seconds').getUnixTime();
}

export function getYearMonthFirstUnixTime(yearMonth: Year0BasedMonth | Year1BasedMonth | TextualYearMonth | ''): number {
    let yearMonthObj: Year0BasedMonth | null = null;

    if (isString(yearMonth)) {
        yearMonthObj = getYear0BasedMonthObjectFromString(yearMonth);
    } else if (isObject(yearMonth) && ('month0base' in yearMonth) && isYear0BasedMonthValid(yearMonth.year, yearMonth.month0base)) {
        yearMonthObj = yearMonth;
    } else if (isObject(yearMonth) && ('month1base' in yearMonth) && isYear0BasedMonthValid(yearMonth.year, yearMonth.month1base - 1)) {
        yearMonthObj = {
            year: yearMonth.year,
            month0base: yearMonth.month1base - 1
        };
    }

    if (!yearMonthObj) {
        return 0;
    }

    return NativeDateTime.now().set({ year: yearMonthObj.year, month: yearMonthObj.month0base + 1, dayOfMonth: 1, hour: 0, minute: 0, second: 0, millisecond: 0 }).getUnixTime();
}

export function getYearMonthLastUnixTime(yearMonth: Year0BasedMonth | Year1BasedMonth | TextualYearMonth | ''): number {
    return NativeDateTime.ofUnixTime(getYearMonthFirstUnixTime(yearMonth)).add(1, 'months').subtract(1, 'seconds').getUnixTime();
}

export function getStartEndYearMonthRange(startYearMonth: Year0BasedMonth | Year1BasedMonth | TextualYearMonth | '', endYearMonth: Year0BasedMonth | Year1BasedMonth | TextualYearMonth | ''): YearMonthRange | null {
    let startYearMonthObj: Year0BasedMonth | null = null;
    let endYearMonthObj: Year0BasedMonth | null = null;

    if (isString(startYearMonth)) {
        startYearMonthObj = getYear0BasedMonthObjectFromString(startYearMonth);
    } else if (isObject(startYearMonth) && ('month0base' in startYearMonth)) {
        startYearMonthObj = startYearMonth;
    } else if (isObject(startYearMonth) && ('month1base' in startYearMonth)) {
        startYearMonthObj = {
            year: startYearMonth.year,
            month0base: startYearMonth.month1base - 1
        };
    }

    if (isString(endYearMonth)) {
        endYearMonthObj = getYear0BasedMonthObjectFromString(endYearMonth);
    } else if (isObject(endYearMonth) && ('month0base' in endYearMonth)) {
        endYearMonthObj = endYearMonth;
    } else if (isObject(endYearMonth) && ('month1base' in endYearMonth)) {
        endYearMonthObj = {
            year: endYearMonth.year,
            month0base: endYearMonth.month1base - 1
        };
    }

    if (!startYearMonthObj || !endYearMonthObj) {
        return null;
    }

    return {
        startYearMonth: startYearMonthObj,
        endYearMonth: endYearMonthObj
    };
}

export function getAllYearsStartAndEndUnixTimes(startYearMonth: Year0BasedMonth | Year1BasedMonth | TextualYearMonth | '', endYearMonth: Year0BasedMonth | Year1BasedMonth | TextualYearMonth | ''): YearUnixTime[] {
    const allYearTimes: YearUnixTime[] = [];
    const range = getStartEndYearMonthRange(startYearMonth, endYearMonth);

    if (!range) {
        return allYearTimes;
    }

    for (let year = range.startYearMonth.year; year <= range.endYearMonth.year; year++) {
        const yearTime: YearUnixTime = {
            year: year,
            minUnixTime: getYearFirstUnixTime(year),
            maxUnixTime: getYearLastUnixTime(year),
        };

        allYearTimes.push(yearTime);
    }

    return allYearTimes;
}

export function getAllFiscalYearsStartAndEndUnixTimes(startYearMonth: Year0BasedMonth | Year1BasedMonth | TextualYearMonth | '', endYearMonth: Year0BasedMonth | Year1BasedMonth | TextualYearMonth | '', fiscalYearStartValue: number): FiscalYearUnixTime[] {
    // user selects date range: start=2024-01 and end=2026-12
    // result should be 4x FiscalYearUnixTime made up of:
    // - 2024-01->2024-06 (FY 24) - input start year-month->end of fiscal year in which the input start year-month falls
    // - 2024-07->2025-06 (FY 25) - complete fiscal year
    // - 2025-07->2026-06 (FY 26) - complete fiscal year
    // - 2026-07->2026-12 (FY 27) - start of fiscal year->end of fiscal year in which the input end year-month falls

    const allFiscalYearTimes: FiscalYearUnixTime[] = [];
    const range = getStartEndYearMonthRange(startYearMonth, endYearMonth);

    if (!range) {
        return allFiscalYearTimes;
    }

    const inputStartUnixTime = getYearMonthFirstUnixTime(range.startYearMonth);
    const inputEndUnixTime = getYearMonthLastUnixTime(range.endYearMonth);
    let fiscalYearStart = FiscalYearStart.valueOf(fiscalYearStartValue);

    if (!fiscalYearStart) {
        fiscalYearStart = FiscalYearStart.Default;
    }

    // Loop over 1 year before and 1 year after the input date range
    // to include fiscal years that start in the previous calendar year.
    for (let year = range.startYearMonth.year - 1; year <= range.endYearMonth.year + 1; year++) {
        const thisYearMonthUnixTime = getYearMonthFirstUnixTime({ year: year, month1base: fiscalYearStart.month });
        const fiscalStartTime = getFiscalYearStartUnixTime(thisYearMonthUnixTime, fiscalYearStart.value);
        const fiscalEndTime = getFiscalYearEndUnixTime(thisYearMonthUnixTime, fiscalYearStart.value);

        const fiscalYear = getFiscalYearFromUnixTime(fiscalStartTime, fiscalYearStart.value);

        if (fiscalStartTime <= inputEndUnixTime && fiscalEndTime >= inputStartUnixTime) {
            const fiscalYearTime: FiscalYearUnixTime = {
                year: fiscalYear,
                minUnixTime: fiscalStartTime,
                maxUnixTime: fiscalEndTime,
            };

            allFiscalYearTimes.push(fiscalYearTime);
        }

        if (fiscalStartTime > inputEndUnixTime) {
            break;
        }
    }

    return allFiscalYearTimes;
}

export function getAllQuartersStartAndEndUnixTimes(startYearMonth: Year0BasedMonth | Year1BasedMonth | TextualYearMonth | '', endYearMonth: Year0BasedMonth | Year1BasedMonth | TextualYearMonth | ''): YearQuarterUnixTime[] {
    const allYearQuarterTimes: YearQuarterUnixTime[] = [];
    const range = getStartEndYearMonthRange(startYearMonth, endYearMonth);

    if (!range) {
        return allYearQuarterTimes;
    }

    for (let year = range.startYearMonth.year, month0base = range.startYearMonth.month0base; year < range.endYearMonth.year || (year === range.endYearMonth.year && (Math.floor(month0base / 3) <= Math.floor(range.endYearMonth.month0base / 3))); ) {
        const yearQuarter: YearQuarter = {
            year: year,
            quarter: Math.floor((month0base / 3)) + 1
        };

        const minUnixTime = getQuarterFirstUnixTime(yearQuarter);
        const maxUnixTime = getQuarterLastUnixTime(yearQuarter);

        allYearQuarterTimes.push(YearQuarterUnixTime.of(yearQuarter, minUnixTime, maxUnixTime));

        if (year === range.endYearMonth.year && month0base >= range.endYearMonth.month0base) {
            break;
        }

        if (month0base >= 9) {
            year++;
            month0base = 0;
        } else {
            month0base += 3;
        }
    }

    return allYearQuarterTimes;
}

export function getAllMonthsStartAndEndUnixTimes(startYearMonth: Year0BasedMonth | Year1BasedMonth | TextualYearMonth | '', endYearMonth: Year0BasedMonth | Year1BasedMonth | TextualYearMonth | ''): YearMonthUnixTime[] {
    const allYearMonthTimes: YearMonthUnixTime[] = [];
    const range = getStartEndYearMonthRange(startYearMonth, endYearMonth);

    if (!range) {
        return allYearMonthTimes;
    }

    for (let year = range.startYearMonth.year, month0base = range.startYearMonth.month0base; year <= range.endYearMonth.year || month0base <= range.endYearMonth.month0base; ) {
        const yearMonth: Year0BasedMonth = {
            year: year,
            month0base: month0base
        };

        const minUnixTime = getYearMonthFirstUnixTime(yearMonth);
        const maxUnixTime = getYearMonthLastUnixTime(yearMonth);

        allYearMonthTimes.push(YearMonthUnixTime.of(yearMonth, minUnixTime, maxUnixTime));

        if (year === range.endYearMonth.year && month0base === range.endYearMonth.month0base) {
            break;
        }

        if (month0base >= 11) {
            year++;
            month0base = 0;
        } else {
            month0base++;
        }
    }

    return allYearMonthTimes;
}

export function getAllBillingCyclesStartAndEndUnixTimes(startUnixTime: number, endUnixTime: number, statementDate: number): YearMonthUnixTime[] {
    const allYearMonthTimes: YearMonthUnixTime[] = [];

    if (!startUnixTime || !endUnixTime) {
        return allYearMonthTimes;
    }

    let unixTime: number = startUnixTime;

    while (unixTime <= endUnixTime) {
        const currentDateTime = parseDateTimeFromUnixTime(unixTime);
        let currentBillingCycleMinDateTime: DateTime;
        let currentBillingCycleMaxDateTime: DateTime;

        if (currentDateTime.getGregorianCalendarDay() > statementDate) {
            const currentMonthMinDateTime = getMonthFirstDateTimeBySpecifiedUnixTime(unixTime);
            const nextMonthMinDateTime = currentMonthMinDateTime.add(1, 'months');
            currentBillingCycleMinDateTime = currentMonthMinDateTime.add(statementDate, 'days');
            currentBillingCycleMaxDateTime = nextMonthMinDateTime.add(statementDate, 'days').subtract(1, 'seconds');
        } else {
            const currentMonthMinDateTime = getMonthFirstDateTimeBySpecifiedUnixTime(unixTime);
            const previousMonthMinDateTime = currentMonthMinDateTime.add(-1, 'months');
            currentBillingCycleMinDateTime = previousMonthMinDateTime.add(statementDate, 'days');
            currentBillingCycleMaxDateTime = currentMonthMinDateTime.add(statementDate, 'days').subtract(1, 'seconds');
        }

        const yearMonth: Year0BasedMonth = {
            year: currentBillingCycleMaxDateTime.getGregorianCalendarYear(),
            month0base: currentBillingCycleMaxDateTime.getGregorianCalendarMonth() - 1
        };

        allYearMonthTimes.push(YearMonthUnixTime.of(yearMonth, currentBillingCycleMinDateTime.getUnixTime(), currentBillingCycleMaxDateTime.getUnixTime()));
        unixTime = currentBillingCycleMaxDateTime.getUnixTime() + 1;
    }

    return allYearMonthTimes;
}

export function getAllDaysStartAndEndUnixTimes(startUnixTime: number, endUnixTime: number): YearMonthDayUnixTime[] {
    const allYearMonthDayTimes: YearMonthDayUnixTime[] = [];

    if (!startUnixTime || !endUnixTime) {
        return allYearMonthDayTimes;
    }

    let unixTime: number = startUnixTime;

    while (unixTime <= endUnixTime) {
        const currentDateTime = parseDateTimeFromUnixTime(unixTime);
        const currentDayMinDateTime = getDayFirstDateTimeBySpecifiedUnixTime(unixTime);
        const currentDayMaxDateTime = getDayLastDateTimeBySpecifiedUnixTime(unixTime);

        allYearMonthDayTimes.push(YearMonthDayUnixTime.of(currentDateTime.toGregorianCalendarYearMonthDay(), currentDayMinDateTime.getUnixTime(), currentDayMaxDateTime.getUnixTime()));
        unixTime = currentDayMaxDateTime.getUnixTime() + 1;
    }

    return allYearMonthDayTimes;
}

export function getDateTimeFormatType<T extends DateFormat | TimeFormat>(allFormatMap: Record<string, T>, allFormatArray: T[], formatTypeValue: number, languageDefaultTypeName: string, systemDefaultFormatType: T): T {
    if (formatTypeValue > LANGUAGE_DEFAULT_DATE_TIME_FORMAT_VALUE && allFormatArray[formatTypeValue - 1] && allFormatArray[formatTypeValue - 1]!.typeName) {
        return allFormatArray[formatTypeValue - 1] as T;
    } else if (formatTypeValue === LANGUAGE_DEFAULT_DATE_TIME_FORMAT_VALUE && allFormatMap[languageDefaultTypeName] && allFormatMap[languageDefaultTypeName].typeName) {
        return allFormatMap[languageDefaultTypeName];
    } else {
        return systemDefaultFormatType;
    }
}

export function getShiftedDateRange(minTime: number, maxTime: number, scale: number): TimeRange {
    const minDateTime = parseDateTimeFromUnixTime(minTime).set({ millisecond: 0 });
    const maxDateTime = parseDateTimeFromUnixTime(maxTime).set({ millisecond: 999 });

    const firstDayOfMonth = minDateTime.getFirstDateTimeOfGregorianCalendarMonth();
    const lastDayOfMonth = maxDateTime.getLastDateTimeOfGregorianCalendarMonth();

    const isMinTimeStartOfDay = minDateTime.getFirstDateTimeOfGregorianCalendarDay().getUnixTime() === minDateTime.getUnixTime();
    const isMaxTimeEndOfDay = maxDateTime.getLastDateTimeOfGregorianCalendarDay().getUnixTime() === maxDateTime.getUnixTime();

    // check whether the date range matches full months
    if (firstDayOfMonth.getUnixTime() === minDateTime.getUnixTime() && lastDayOfMonth.getUnixTime() === maxDateTime.getUnixTime()) {
        const months = maxDateTime.getGregorianCalendarYear() * 12 + maxDateTime.getGregorianCalendarMonth() - minDateTime.getGregorianCalendarYear() * 12 - minDateTime.getGregorianCalendarMonth() + 1;
        const newMinDateTime = minDateTime.add(months * scale, 'months').getFirstDateTimeOfGregorianCalendarDay();
        const newMaxDateTime = newMinDateTime.add(months, 'months').getFirstDateTimeOfGregorianCalendarDay().subtract(1, 'seconds');

        return {
            minTime: newMinDateTime.getUnixTime(),
            maxTime: newMaxDateTime.getUnixTime()
        };
    }

    // check whether the date range matches one full year or month
    for (const unit of ['years', 'months'] as const) {
        const isMinAnchored = minDateTime.add(1, unit).subtract(1, 'seconds').getUnixTime() === maxDateTime.getUnixTime();

        if (!isMinAnchored && maxDateTime.subtract(1, unit).add(1, 'seconds').getUnixTime() !== minDateTime.getUnixTime()) {
            continue;
        }

        let newMinDateTime = minDateTime;
        let newMaxDateTime = maxDateTime;

        for (let i = 0; i < Math.abs(scale); i++) {
            if (scale > 0) {
                newMinDateTime = newMaxDateTime.add(1, 'seconds');

                if (isMinTimeStartOfDay) {
                    newMinDateTime = newMinDateTime.getFirstDateTimeOfGregorianCalendarDay();
                }

                newMaxDateTime = newMinDateTime.add(1, unit);

                if (isMinTimeStartOfDay && isMaxTimeEndOfDay) {
                    newMaxDateTime = newMaxDateTime.getFirstDateTimeOfGregorianCalendarDay();
                }

                newMaxDateTime = newMaxDateTime.subtract(1, 'seconds');
            } else {
                newMaxDateTime = newMinDateTime.subtract(1, 'seconds');
                newMinDateTime = newMinDateTime.subtract(1, unit);

                if (isMinTimeStartOfDay) {
                    newMinDateTime = newMinDateTime.getFirstDateTimeOfGregorianCalendarDay();
                }
            }
        }

        return {
            minTime: newMinDateTime.getUnixTime(),
            maxTime: newMaxDateTime.getUnixTime()
        };
    }

    // check whether the date range matches full days
    if (isMinTimeStartOfDay && isMaxTimeEndOfDay) {
        const days = minDateTime.getDayDifference(maxDateTime) + 1;
        const newMinDateTime = minDateTime.add(days * scale, 'days').getFirstDateTimeOfGregorianCalendarDay();
        const newMaxDateTime = newMinDateTime.add(days, 'days').getFirstDateTimeOfGregorianCalendarDay().subtract(1, 'seconds');

        return {
            minTime: newMinDateTime.getUnixTime(),
            maxTime: newMaxDateTime.getUnixTime()
        };
    }

    const range = (maxTime - minTime + 1) * scale;

    return {
        minTime: minTime + range,
        maxTime: maxTime + range
    };
}

export function getShiftedDateRangeAndDateType(minTime: number, maxTime: number, scale: number, firstDayOfWeek: WeekDayValue, fiscalYearStart: number, scene: DateRangeScene): TimeRangeAndDateType {
    const newDateRange = getShiftedDateRange(minTime, maxTime, scale);
    const newDateType = getDateTypeByDateRange(newDateRange.minTime, newDateRange.maxTime, firstDayOfWeek, fiscalYearStart, scene);

    return {
        dateType: newDateType,
        minTime: newDateRange.minTime,
        maxTime: newDateRange.maxTime
    };
}

export function getShiftedDateRangeAndDateTypeForBillingCycle(minTime: number, maxTime: number, scale: number, firstDayOfWeek: WeekDayValue, fiscalYearStart: number, scene: number, statementDate: number | undefined | null): TimeRangeAndDateType | null {
    if (!statementDate || !DateRange.PreviousBillingCycle.isAvailableForScene(scene) || !DateRange.CurrentBillingCycle.isAvailableForScene(scene)) {
        return null;
    }

    const previousBillingCycleRange = getDateRangeByBillingCycleDateType(DateRange.PreviousBillingCycle.type, firstDayOfWeek, fiscalYearStart, statementDate);
    const currentBillingCycleRange = getDateRangeByBillingCycleDateType(DateRange.CurrentBillingCycle.type, firstDayOfWeek, fiscalYearStart, statementDate);

    if (previousBillingCycleRange && getUnixTimeBeforeUnixTime(previousBillingCycleRange.maxTime, 1, 'months') === maxTime && getUnixTimeBeforeUnixTime(previousBillingCycleRange.minTime, 1, 'months') === minTime && scale === 1) {
        return previousBillingCycleRange;
    } else if (previousBillingCycleRange && previousBillingCycleRange.maxTime === maxTime && previousBillingCycleRange.minTime === minTime && scale === 1) {
        return currentBillingCycleRange;
    } else if (currentBillingCycleRange && currentBillingCycleRange.maxTime === maxTime && currentBillingCycleRange.minTime === minTime && scale === -1) {
        return previousBillingCycleRange;
    } else if (currentBillingCycleRange && getUnixTimeAfterUnixTime(currentBillingCycleRange.maxTime, 1, 'months') === maxTime && getUnixTimeAfterUnixTime(currentBillingCycleRange.minTime, 1, 'months') === minTime && scale === -1) {
        return currentBillingCycleRange;
    }

    return null;
}

export function getDateTypeByDateRange(minTime: number, maxTime: number, firstDayOfWeek: WeekDayValue, fiscalYearStart: number, scene: DateRangeScene): number {
    const allDateRanges = DateRange.values();
    let newDateType = DateRange.Custom.type;

    for (const dateRange of allDateRanges) {
        if (!dateRange.isAvailableForScene(scene)) {
            continue;
        }

        const range = getDateRangeByDateType(dateRange.type, firstDayOfWeek, fiscalYearStart);

        if (range && range.minTime === minTime && range.maxTime === maxTime) {
            newDateType = dateRange.type;
            break;
        }
    }

    return newDateType;
}

export function getDateTypeByBillingCycleDateRange(minTime: number, maxTime: number, firstDayOfWeek: WeekDayValue, fiscalYearStart: number, scene: DateRangeScene, statementDate: number | undefined | null): number | null {
    if (!statementDate || !DateRange.PreviousBillingCycle.isAvailableForScene(scene) || !DateRange.CurrentBillingCycle.isAvailableForScene(scene)) {
        return null;
    }

    const previousBillingCycleRange = getDateRangeByBillingCycleDateType(DateRange.PreviousBillingCycle.type, firstDayOfWeek, fiscalYearStart, statementDate);
    const currentBillingCycleRange = getDateRangeByBillingCycleDateType(DateRange.CurrentBillingCycle.type, firstDayOfWeek, fiscalYearStart, statementDate);

    if (previousBillingCycleRange && previousBillingCycleRange.maxTime === maxTime && previousBillingCycleRange.minTime === minTime) {
        return previousBillingCycleRange.dateType;
    } else if (currentBillingCycleRange && currentBillingCycleRange.maxTime === maxTime && currentBillingCycleRange.minTime === minTime) {
        return currentBillingCycleRange.dateType;
    }

    return null;
}

export function getDateRangeByDateType(dateType: number | undefined, firstDayOfWeek: WeekDayValue, fiscalYearStart: number): TimeRangeAndDateType | null {
    let maxTime = 0;
    let minTime = 0;

    if (dateType === DateRange.All.type) { // All
        maxTime = 0;
        minTime = 0;
    } else if (dateType === DateRange.Today.type) { // Today
        maxTime = getTodayLastUnixTime();
        minTime = getTodayFirstUnixTime();
    } else if (dateType === DateRange.Yesterday.type) { // Yesterday
        maxTime = getUnixTimeBeforeUnixTime(getTodayLastUnixTime(), 1, 'days');
        minTime = getUnixTimeBeforeUnixTime(getTodayFirstUnixTime(), 1, 'days');
    } else if (dateType === DateRange.LastSevenDays.type) { // Last 7 days
        maxTime = getTodayLastUnixTime();
        minTime = getUnixTimeBeforeUnixTime(getTodayFirstUnixTime(), 6, 'days');
    } else if (dateType === DateRange.LastThirtyDays.type) { // Last 30 days
        maxTime = getTodayLastUnixTime();
        minTime = getUnixTimeBeforeUnixTime(getTodayFirstUnixTime(), 29, 'days');
    } else if (dateType === DateRange.ThisWeek.type) { // This week
        maxTime = getThisWeekLastUnixTime(firstDayOfWeek);
        minTime = getThisWeekFirstUnixTime(firstDayOfWeek);
    } else if (dateType === DateRange.LastWeek.type) { // Last week
        maxTime = getUnixTimeBeforeUnixTime(getThisWeekLastUnixTime(firstDayOfWeek), 7, 'days');
        minTime = getUnixTimeBeforeUnixTime(getThisWeekFirstUnixTime(firstDayOfWeek), 7, 'days');
    } else if (dateType === DateRange.ThisMonth.type) { // This month
        maxTime = getThisMonthLastUnixTime();
        minTime = getThisMonthFirstUnixTime();
    } else if (dateType === DateRange.LastMonth.type) { // Last month
        maxTime = getUnixTimeBeforeUnixTime(getThisMonthFirstUnixTime(), 1, 'seconds');
        minTime = getUnixTimeBeforeUnixTime(getThisMonthFirstUnixTime(), 1, 'months');
    } else if (dateType === DateRange.ThisYear.type) { // This year
        maxTime = getThisYearLastUnixTime();
        minTime = getThisYearFirstUnixTime();
    } else if (dateType === DateRange.LastYear.type) { // Last year
        maxTime = getUnixTimeBeforeUnixTime(getThisYearLastUnixTime(), 1, 'years');
        minTime = getUnixTimeBeforeUnixTime(getThisYearFirstUnixTime(), 1, 'years');
    } else if (dateType === DateRange.ThisFiscalYear.type) { // This fiscal year
        maxTime = getFiscalYearEndUnixTime(getTodayFirstUnixTime(), fiscalYearStart);
        minTime = getFiscalYearStartUnixTime(getTodayFirstUnixTime(), fiscalYearStart);
    } else if (dateType === DateRange.LastFiscalYear.type) { // Last fiscal year
        maxTime = getUnixTimeBeforeUnixTime(getFiscalYearEndUnixTime(getTodayFirstUnixTime(), fiscalYearStart), 1, 'years');
        minTime = getUnixTimeBeforeUnixTime(getFiscalYearStartUnixTime(getTodayFirstUnixTime(), fiscalYearStart), 1, 'years');
    } else if (dateType === DateRange.RecentTwelveMonths.type) { // Recent 12 months
        maxTime = getThisMonthLastUnixTime();
        minTime = getUnixTimeBeforeUnixTime(getThisMonthFirstUnixTime(), 11, 'months');
    } else if (dateType === DateRange.RecentTwentyFourMonths.type) { // Recent 24 months
        maxTime = getThisMonthLastUnixTime();
        minTime = getUnixTimeBeforeUnixTime(getThisMonthFirstUnixTime(), 23, 'months');
    } else if (dateType === DateRange.RecentThirtySixMonths.type) { // Recent 36 months
        maxTime = getThisMonthLastUnixTime();
        minTime = getUnixTimeBeforeUnixTime(getThisMonthFirstUnixTime(), 35, 'months');
    } else if (dateType === DateRange.RecentTwoYears.type) { // Recent 2 years
        maxTime = getThisYearLastUnixTime();
        minTime = getUnixTimeBeforeUnixTime(getThisYearFirstUnixTime(), 1, 'years');
    } else if (dateType === DateRange.RecentThreeYears.type) { // Recent 3 years
        maxTime = getThisYearLastUnixTime();
        minTime = getUnixTimeBeforeUnixTime(getThisYearFirstUnixTime(), 2, 'years');
    } else if (dateType === DateRange.RecentFiveYears.type) { // Recent 5 years
        maxTime = getThisYearLastUnixTime();
        minTime = getUnixTimeBeforeUnixTime(getThisYearFirstUnixTime(), 4, 'years');
    } else if (dateType === DateRange.RecentTenYears.type) { // Recent 5 years
        maxTime = getThisYearLastUnixTime();
        minTime = getUnixTimeBeforeUnixTime(getThisYearFirstUnixTime(), 9, 'years');
    } else {
        return null;
    }

    return {
        dateType: dateType,
        maxTime: maxTime,
        minTime: minTime
    };
}

export function getDateRangeByBillingCycleDateType(dateType: number, firstDayOfWeek: WeekDayValue, fiscalYearStart: number, statementDate: number | undefined | null): TimeRangeAndDateType | null {
    let maxTime = 0;
    let minTime = 0;

    if (dateType === DateRange.PreviousBillingCycle.type || dateType === DateRange.CurrentBillingCycle.type) { // Previous Billing Cycle | Current Billing Cycle
        if (statementDate) {
            if (getCurrentDateTime().getGregorianCalendarDay() <= statementDate) {
                maxTime = getThisMonthSpecifiedDayLastUnixTime(statementDate);
                minTime = getUnixTimeBeforeUnixTime(getUnixTimeAfterUnixTime(getThisMonthSpecifiedDayFirstUnixTime(statementDate), 1, 'days'), 1, 'months');
            } else {
                maxTime = getUnixTimeAfterUnixTime(getThisMonthSpecifiedDayLastUnixTime(statementDate), 1, 'months');
                minTime = getUnixTimeAfterUnixTime(getThisMonthSpecifiedDayFirstUnixTime(statementDate), 1, 'days');
            }

            if (dateType === DateRange.PreviousBillingCycle.type) {
                maxTime = getUnixTimeBeforeUnixTime(maxTime, 1, 'months');
                minTime = getUnixTimeBeforeUnixTime(minTime, 1, 'months');
            }
        } else {
            let fallbackDateRange = null;

            if (dateType === DateRange.CurrentBillingCycle.type) { // same as This Month
                fallbackDateRange = getDateRangeByDateType(DateRange.ThisMonth.type, firstDayOfWeek, fiscalYearStart);
            } else if (dateType === DateRange.PreviousBillingCycle.type) { // same as Last Month
                fallbackDateRange = getDateRangeByDateType(DateRange.LastMonth.type, firstDayOfWeek, fiscalYearStart);
            }

            if (fallbackDateRange) {
                maxTime = fallbackDateRange.maxTime;
                minTime = fallbackDateRange.minTime;
            }
        }
    } else {
        return null;
    }

    return {
        dateType: dateType,
        maxTime: maxTime,
        minTime: minTime
    };
}

export function getDateRangeByLastReconciledTimeRangeDateType(dateType: number, lastReconciledTime: number | undefined | null): TimeRangeAndDateType | null {
    let maxTime = 0;
    let minTime = 0;

    if (dateType === DateRange.SinceLastReconciledTime.type) { // Since Last Reconciled Time
        if (lastReconciledTime) {
            maxTime = getTodayLastUnixTime();
            minTime = lastReconciledTime;
        } else {
            return null;
        }
    } else {
        return null;
    }

    return {
        dateType: dateType,
        maxTime: maxTime,
        minTime: minTime
    };
}

export function getRecentMonthDateRanges(monthCount: number): RecentMonthDateRange[] {
    const recentDateRanges: RecentMonthDateRange[] = [];
    const thisMonthFirstUnixTime = getThisMonthFirstUnixTime();

    for (let i = 0; i < monthCount; i++) {
        let minTime = thisMonthFirstUnixTime;

        if (i > 0) {
            minTime = getUnixTimeBeforeUnixTime(thisMonthFirstUnixTime, i, 'months');
        }

        const maxTime = getUnixTimeBeforeUnixTime(getUnixTimeAfterUnixTime(minTime, 1, 'months'), 1, 'seconds');
        let dateType = DateRange.Custom.type;
        const year = parseDateTimeFromUnixTime(minTime).getGregorianCalendarYear();
        const month = parseDateTimeFromUnixTime(minTime).getGregorianCalendarMonth();

        if (i === 0) {
            dateType = DateRange.ThisMonth.type;
        } else if (i === 1) {
            dateType = DateRange.LastMonth.type;
        }

        recentDateRanges.push({
            dateType: dateType,
            minTime: minTime,
            maxTime: maxTime,
            year: year,
            month: month
        });
    }

    return recentDateRanges;
}

export function getRecentDateRangeIndexByDateType(allRecentMonthDateRanges: LocalizedRecentMonthDateRange[], dateType: number): number {
    for (const [recentDateRange, index] of itemAndIndex(allRecentMonthDateRanges)) {
        if (!recentDateRange.isPreset && recentDateRange.dateType === dateType) {
            return index;
        }
    }

    return -1;
}

export function getRecentDateRangeIndex(allRecentMonthDateRanges: LocalizedRecentMonthDateRange[], dateType: number, minTime: number, maxTime: number, firstDayOfWeek: WeekDayValue, fiscalYearStart: number): number {
    let dateRange = getDateRangeByDateType(dateType, firstDayOfWeek, fiscalYearStart);

    if (dateRange && dateRange.dateType === DateRange.All.type) {
        return getRecentDateRangeIndexByDateType(allRecentMonthDateRanges, DateRange.All.type);
    }

    if (!dateRange && (!maxTime || !minTime)) {
        return getRecentDateRangeIndexByDateType(allRecentMonthDateRanges, DateRange.Custom.type);
    }

    if (!dateRange) {
        dateRange = {
            dateType: DateRange.Custom.type,
            maxTime: maxTime,
            minTime: minTime
        };
    }

    for (const [recentDateRange, index] of itemAndIndex(allRecentMonthDateRanges)) {
        if (recentDateRange.isPreset && recentDateRange.minTime === dateRange.minTime && recentDateRange.maxTime === dateRange.maxTime) {
            return index;
        }
    }

    return getRecentDateRangeIndexByDateType(allRecentMonthDateRanges, DateRange.Custom.type);
}

export function getFullMonthDateRange(minTime: number, maxTime: number, firstDayOfWeek: WeekDayValue, fiscalYearStart: number): TimeRangeAndDateType | null {
    if (isDateRangeMatchOneMonth(minTime, maxTime)) {
        return null;
    }

    if (!minTime) {
        return getDateRangeByDateType(DateRange.ThisMonth.type, firstDayOfWeek, fiscalYearStart);
    }

    const monthFirstDateTime = getMonthFirstDateTimeBySpecifiedUnixTime(minTime);
    const monthLastDateTime = getMonthLastDateTimeBySpecifiedUnixTime(minTime);
    const dateType = getDateTypeByDateRange(monthFirstDateTime.getUnixTime(), monthLastDateTime.getUnixTime(), firstDayOfWeek, fiscalYearStart, DateRangeScene.Normal);

    const dateRange: TimeRangeAndDateType = {
        dateType: dateType,
        maxTime: monthLastDateTime.getUnixTime(),
        minTime: monthFirstDateTime.getUnixTime()
    };

    return dateRange;
}

export function getCombinedDateTimeWithYear(date: Date, numeralSystem: NumeralSystem, calendarType: CalendarType, year: number): Date {
    const newDateTime = new Date(date.valueOf());

    if (calendarType === CalendarType.Gregorian) {
        newDateTime.setDate(1);
        newDateTime.setFullYear(year);
        newDateTime.setDate(Math.min(date.getDate(), new Date(year, date.getMonth() + 1, 0).getDate()));
    } if (calendarType === CalendarType.Buddhist) {
        const gregorianYear = buddhistYearToGregorianYear(year);
        newDateTime.setDate(1);
        newDateTime.setFullYear(gregorianYear);
        newDateTime.setDate(Math.min(date.getDate(), new Date(gregorianYear, date.getMonth() + 1, 0).getDate()));
    } else if (calendarType === CalendarType.Persian) {
        const persianDate = toJalaali(date.getFullYear(), date.getMonth() + 1, date.getDate());
        const day = Math.min(persianDate.jd, jalaaliMonthLength(year, persianDate.jm));
        const gregorianDate = toGregorian(year, persianDate.jm, day);
        newDateTime.setFullYear(gregorianDate.gy, gregorianDate.gm - 1, gregorianDate.gd);
    }

    return newDateTime;
}

export function getCombinedDateTimeWithMonth(date: Date, numeralSystem: NumeralSystem, calendarType: CalendarType, month1Base: number): Date {
    const newDateTime = new Date(date.valueOf());

    if (calendarType === CalendarType.Gregorian) {
        newDateTime.setDate(1);
        newDateTime.setMonth(month1Base - 1);
        newDateTime.setDate(Math.min(date.getDate(), new Date(date.getFullYear(), month1Base, 0).getDate()));
    } else if (calendarType === CalendarType.Buddhist) {
        newDateTime.setDate(1);
        newDateTime.setMonth(month1Base - 1);
        newDateTime.setDate(Math.min(date.getDate(), new Date(date.getFullYear(), month1Base, 0).getDate()));
    } else if (calendarType === CalendarType.Persian) {
        const persianDate = toJalaali(date.getFullYear(), date.getMonth() + 1, date.getDate());
        const day = Math.min(persianDate.jd, jalaaliMonthLength(persianDate.jy, month1Base));
        const gregorianDate = toGregorian(persianDate.jy, month1Base, day);
        newDateTime.setFullYear(gregorianDate.gy, gregorianDate.gm - 1, gregorianDate.gd);
    }

    return newDateTime;
}

export function getCombinedDateTimeWithDay(date: Date, numeralSystem: NumeralSystem, calendarType: CalendarType, dayOfMonth: number): Date {
    const newDateTime = new Date(date.valueOf());

    if (calendarType === CalendarType.Gregorian) {
        newDateTime.setDate(dayOfMonth);
    } else if (calendarType === CalendarType.Buddhist) {
        newDateTime.setDate(dayOfMonth);
    } else if (calendarType === CalendarType.Persian) {
        const persianDate = toJalaali(date.getFullYear(), date.getMonth() + 1, date.getDate());
        const gregorianDate = toGregorian(persianDate.jy, persianDate.jm, dayOfMonth);
        newDateTime.setFullYear(gregorianDate.gy, gregorianDate.gm - 1, gregorianDate.gd);
    }

    return newDateTime;
}

export function getCombinedDateWithTimeValues(date: Date, numeralSystem: NumeralSystem, hour: string, minute: string, second: string, meridiemIndicator: string, is24Hour: boolean): Date {
    const newDateTime = new Date(date.valueOf());
    let hours = numeralSystem.parseInt(hour);
    const minutes = numeralSystem.parseInt(minute);
    const seconds = numeralSystem.parseInt(second);

    if (!is24Hour) {
        if (hours === 12) {
            hours = 0;
        }

        if (meridiemIndicator === MeridiemIndicator.PM.name) {
            hours += 12;
        }
    }

    newDateTime.setHours(hours);
    newDateTime.setMinutes(minutes);
    newDateTime.setSeconds(seconds);

    return newDateTime;
}

export function getValidMonthDayOrCurrentDayShortDate(unixTime: number, currentShortDate: string): TextualYearMonthDay {
    const currentTime = getCurrentDateTime();
    const monthLastTime = getMonthLastDateTimeBySpecifiedUnixTime(unixTime);

    if (currentShortDate) {
        const yearMonthDay = currentShortDate.split('-');

        if (yearMonthDay.length === 3) {
            const currentDay = parseInt(yearMonthDay[2] as string);

            if (currentDay < monthLastTime.getGregorianCalendarDay()) {
                return monthLastTime.set({ dayOfMonth: currentDay }).getGregorianCalendarYearDashMonthDashDay();
            }
        }
    }

    if (monthLastTime.getGregorianCalendarYear() === currentTime.getGregorianCalendarYear() && monthLastTime.getGregorianCalendarMonth() === currentTime.getGregorianCalendarMonth()) {
        return currentTime.getGregorianCalendarYearDashMonthDashDay();
    }

    return monthLastTime.getGregorianCalendarYearDashMonthDashDay();
}

export function isDateRangeMatchFullYears(minTime: number, maxTime: number): boolean {
    const minDateTime = parseDateTimeFromUnixTime(minTime);
    const maxDateTime = parseDateTimeFromUnixTime(maxTime);
    return NativeDateTime.isGregorianCalendarYearFirstTime(minDateTime as NativeDateTime) && NativeDateTime.isGregorianCalendarYearLastTime(maxDateTime as NativeDateTime);
}

export function isDateRangeMatchFullMonths(minTime: number, maxTime: number): boolean {
    const minDateTime = parseDateTimeFromUnixTime(minTime);
    const maxDateTime = parseDateTimeFromUnixTime(maxTime);
    return NativeDateTime.isGregorianCalendarMonthFirstTime(minDateTime as NativeDateTime) && NativeDateTime.isGregorianCalendarMonthLastTime(maxDateTime as NativeDateTime);
}

export function isDateRangeMatchOneMonth(minTime: number, maxTime: number): boolean {
    const minDateTime = parseDateTimeFromUnixTime(minTime);
    const maxDateTime = parseDateTimeFromUnixTime(maxTime);

    if (minDateTime.getGregorianCalendarYear() !== maxDateTime.getGregorianCalendarYear() || minDateTime.getGregorianCalendarMonth() !== maxDateTime.getGregorianCalendarMonth()) {
        return false;
    }

    return NativeDateTime.isGregorianCalendarMonthFirstTime(minDateTime as NativeDateTime) && NativeDateTime.isGregorianCalendarMonthLastTime(maxDateTime as NativeDateTime);
}

export function getFiscalYearFromUnixTime(unixTime: number, fiscalYearStartValue: number, utcOffset?: number): number {
    let date = NativeDateTime.ofUnixTime(unixTime);

    if (isNumber(utcOffset)) {
        date = date.setTimezoneByUtcOffsetMinutes(utcOffset);
    }

    // For January 1 fiscal year start, fiscal year matches calendar year
    if (fiscalYearStartValue === FiscalYearStart.JanuaryFirstDay.value) {
        return date.getGregorianCalendarYear();
    }

    // Get date components
    const month = date.getGregorianCalendarMonth(); // 1-index
    const day = date.getGregorianCalendarDay();
    const year = date.getGregorianCalendarYear();

    let fiscalYearStart = FiscalYearStart.valueOf(fiscalYearStartValue);

    if (!fiscalYearStart) {
        fiscalYearStart = FiscalYearStart.Default;
    }

    // For other fiscal year starts:
    // If input time comes before the fiscal year start day in the calendar year,
    // it belongs to the fiscal year that ends in the current calendar year
    if (month < fiscalYearStart.month || (month === fiscalYearStart.month && day < fiscalYearStart.day)) {
        return year;
    }

    // If input time is on or after the fiscal year start day in the calendar year,
    // it belongs to the fiscal year that ends in the next calendar year
    return year + 1;
}

export function getFiscalYearStartDateTime(unixTime: number, fiscalYearStartValue: number, utcOffset?: number): DateTime {
    let date = NativeDateTime.ofUnixTime(unixTime);

    if (isNumber(utcOffset)) {
        date = date.setTimezoneByUtcOffsetMinutes(utcOffset);
    }

    // For January 1 fiscal year start, fiscal year start time is always January 1 in the input calendar year
    if (fiscalYearStartValue === FiscalYearStart.JanuaryFirstDay.value) {
        let finalDate = NativeDateTime.now();

        if (isNumber(utcOffset)) {
            finalDate = finalDate.setTimezoneByUtcOffsetMinutes(utcOffset);
        }

        return finalDate.set({ year: date.getGregorianCalendarYear(), month: 1, dayOfMonth: 1, hour: 0, minute: 0, second: 0, millisecond: 0 });
    }

    let fiscalYearStart = FiscalYearStart.valueOf(fiscalYearStartValue);

    if (!fiscalYearStart) {
        fiscalYearStart = FiscalYearStart.Default;
    }

    const month = date.getGregorianCalendarMonth(); // 1-index
    const day = date.getGregorianCalendarDay();
    const year = date.getGregorianCalendarYear();

    // For other fiscal year starts:
    // If input time comes before the fiscal year start day in the calendar year,
    // the relevant fiscal year has a start date in Calendar Year = Input Year, and end date in Calendar Year = Input Year + 1.
    // If input time comes on or after the fiscal year start day in the calendar year,
    // the relevant fiscal year has a start date in Calendar Year = Input Year - 1, and end date in Calendar Year = Input Year.
    let startYear = year - 1;
    if (month > fiscalYearStart.month || (month === fiscalYearStart.month && day >= fiscalYearStart.day)) {
        startYear = year;
    }

    let finalDate = NativeDateTime.now();

    if (isNumber(utcOffset)) {
        finalDate = finalDate.setTimezoneByUtcOffsetMinutes(utcOffset);
    }

    return finalDate.set({
        year: startYear,
        month: fiscalYearStart.month, // 1-index
        dayOfMonth: fiscalYearStart.day,
        hour: 0,
        minute: 0,
        second: 0,
        millisecond: 0,
    });
}

export function getFiscalYearEndDateTime(unixTime: number, fiscalYearStart: number, utcOffset?: number): DateTime {
    return getFiscalYearStartDateTime(unixTime, fiscalYearStart, utcOffset).add(1, 'years').subtract(1, 'seconds');
}

export function getFiscalYearStartUnixTime(unixTime: number, fiscalYearStart: number, utcOffset?: number): number {
    return getFiscalYearStartDateTime(unixTime, fiscalYearStart, utcOffset).getUnixTime();
}

export function getFiscalYearEndUnixTime(unixTime: number, fiscalYearStart: number, utcOffset?: number): number {
    return getFiscalYearEndDateTime(unixTime, fiscalYearStart, utcOffset).getUnixTime();
}

export function getCurrentFiscalYear(fiscalYearStart: number, utcOffset?: number): number {
    const date = NativeDateTime.now();
    return getFiscalYearFromUnixTime(date.getUnixTime(), fiscalYearStart, utcOffset);
}

export function getFiscalYearTimeRangeFromUnixTime(unixTime: number, fiscalYearStart: number, utcOffset?: number): FiscalYearUnixTime {
    const start = getFiscalYearStartUnixTime(unixTime, fiscalYearStart, utcOffset);
    const end = getFiscalYearEndUnixTime(unixTime, fiscalYearStart, utcOffset);
    return {
        year: getFiscalYearFromUnixTime(unixTime, fiscalYearStart, utcOffset),
        minUnixTime: start,
        maxUnixTime: end,
    };
}

export function getFiscalYearTimeRangeFromYear(year: number, fiscalYearStartValue: number): FiscalYearUnixTime {
    const fiscalYear = year;
    let fiscalYearStart = FiscalYearStart.valueOf(fiscalYearStartValue);

    if (!fiscalYearStart) {
        fiscalYearStart = FiscalYearStart.Default;
    }

    // For a specified fiscal year (e.g., 2023), the start date is in the previous calendar year
    // unless fiscal year starts on January 1
    const calendarStartYear = fiscalYearStartValue === FiscalYearStart.JanuaryFirstDay.value ? fiscalYear : fiscalYear - 1;

    // Create the timestamp for the start of the fiscal year
    const fiscalYearStartUnixTime = NativeDateTime.now().set({
        year: calendarStartYear,
        month: fiscalYearStart.month, // 1-index
        dayOfMonth: fiscalYearStart.day,
        hour: 0,
        minute: 0,
        second: 0,
        millisecond: 0,
    }).getUnixTime();

    // Fiscal year end is one year after start minus 1 second
    const fiscalYearEndUnixTime = NativeDateTime.ofUnixTime(fiscalYearStartUnixTime).add(1, 'years').subtract(1, 'seconds').getUnixTime();

    return {
        year: fiscalYear,
        minUnixTime: fiscalYearStartUnixTime,
        maxUnixTime: fiscalYearEndUnixTime,
    };
}

export function generateCalendarGridData(startUnixTime: number, endUnixTime: number, firstDayOfWeek: WeekDayValue): CalendarGridData {
    const startDate = parseDateTimeFromUnixTime(startUnixTime);
    const endDate = parseDateTimeFromUnixTime(endUnixTime);
    const offset = startDate.getWeekDay().getDisplayOrder(firstDayOfWeek);
    const dayCount = startDate.getDayDifference(endDate) + 1;
    const weekCount = Math.ceil((offset + dayCount) / 7);
    const weeks: number[] = [];
    const datePositions: Record<string, [number, number]> = {};
    const data: [number, number, number][] = [];

    for (let week = 0; week < weekCount; week++) {
        weeks.push(week);
    }

    for (let index = 0; index < dayCount; index++) {
        const date = startDate.add(index, 'days').getGregorianCalendarYearDashMonthDashDay();
        const week = Math.floor((offset + index) / 7);
        const day = (offset + index) % 7;
        datePositions[date] = [week, day];
        data.push([week, day, 0]);
    }

    return {
        weeks: weeks,
        datePositions: datePositions,
        data: data
    };
}
