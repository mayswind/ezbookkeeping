import type { BigDecimal } from '@/core/numeral.ts';
import { AccountType } from '@/core/account.ts';
import { CategoryType } from '@/core/category.ts';

import type { Account } from '@/models/account.ts';
import type { TransactionCategory } from '@/models/transaction_category.ts';
import type {
    TransactionStatisticAssetTrendsResponseItem,
    TransactionStatisticTrendsResponseItem
} from '@/models/transaction.ts';
import { type GoalInfoResponse, GoalType, GoalAssetMode } from '@/models/goal.ts';

import {
    type ExchangeAmountFunction,
    type YearMonthDayValue,
    getDaysInMonth,
    getNumericYearMonth,
    shiftYearMonth,
    sumAmountsByPrimaryCategory
} from '@/lib/category_budget.ts';
import { parseBigDecimal } from '@/lib/numeral.ts';

export type { ExchangeAmountFunction, YearMonthDayValue };

// Number of month-end values loaded for account balance and total assets goals (this month and the 12 before it)
export const GOAL_VALUE_HISTORY_MONTHS: number = 13;
// Number of months of income and expense loaded for monthly saving goals (this month and the 11 before it)
export const GOAL_SAVING_HISTORY_MONTHS: number = 12;
// Number of full months used to calculate the current saving habit
export const GOAL_RATE_MONTHS: number = 6;
// Number of full months shown in the hit / miss history of monthly saving goals
export const GOAL_SAVING_HISTORY_DISPLAY_MONTHS: number = 6;
// Forecasts further away than this are considered unreachable
export const GOAL_MAX_FORECAST_MONTHS: number = 50 * 12;

export const AVERAGE_DAYS_PER_MONTH: number = 365.2425 / 12;

const MILLISECONDS_PER_DAY: number = 24 * 60 * 60 * 1000;

export enum GoalStatus {
    Reached = 'reached',
    OnTrack = 'onTrack',
    Behind = 'behind',
    NoDeadline = 'noDeadline'
}

export interface GoalMonthValue {
    readonly yearMonth: number; // e.g. 202610
    readonly value: number; // in cents, in the goal currency
    readonly complete: boolean; // false for the current month, whose value is only "so far"
}

export interface GoalForecast {
    readonly months: number; // fractional months from today
    readonly date: YearMonthDayValue;
}

export interface GoalRateRange {
    readonly low: number; // 25th percentile of monthly changes
    readonly high: number; // 75th percentile of monthly changes
}

export interface GoalSavingHistoryItem {
    readonly yearMonth: number;
    readonly value: number;
    readonly hit: boolean;
}

export interface GoalProgress {
    readonly current: number;
    readonly target: number;
    readonly percent: number; // 0 - 100, for progress bars
    readonly rawPercent: number; // not clamped, can be negative or above 100
    readonly remaining: number; // never negative
    readonly reached: boolean;
    readonly hasDeadline: boolean;
    readonly requiredPerMonth: number | null; // amount needed per month to reach the target by the target date
    readonly expectedNow: number | null; // where the goal should be today to reach the target on time (pace marker)
    readonly expectedPercent: number | null; // expectedNow as 0 - 100 of target, for the pace marker on progress bars
    readonly monthlyRate: number | null; // average monthly change (types 0 / 1) or average monthly saving (type 2) over full months
    readonly forecast: GoalForecast | null; // projected reach date at the current habit (types 0 / 1)
    readonly projectedMonthEnd: number | null; // expected saving at the end of this month (type 2)
    readonly history: GoalSavingHistoryItem[]; // last full months since the start month (type 2), oldest first
    readonly status: GoalStatus;
}

// ---------------------------------------------------------------------------
// dates
// ---------------------------------------------------------------------------

function toDayNumber(date: YearMonthDayValue): number {
    return Math.round(Date.UTC(date.year, date.month - 1, date.day) / MILLISECONDS_PER_DAY);
}

function fromDayNumber(dayNumber: number): YearMonthDayValue {
    const date = new Date(dayNumber * MILLISECONDS_PER_DAY);

    return {
        year: date.getUTCFullYear(),
        month: date.getUTCMonth() + 1,
        day: date.getUTCDate()
    };
}

// Parses "YYYY-MM-DD" (or "YYYY-MM", which means the first day of the month), returns null for empty or invalid text
export function parseGoalDate(text: string | undefined | null): YearMonthDayValue | null {
    if (!text) {
        return null;
    }

    const parts = text.split('-');

    if (parts.length !== 2 && parts.length !== 3) {
        return null;
    }

    const year = parseInt(parts[0] as string, 10);
    const month = parseInt(parts[1] as string, 10);
    const day = parts.length === 3 ? parseInt(parts[2] as string, 10) : 1;

    if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day) || month < 1 || month > 12 || day < 1) {
        return null;
    }

    if (day > getDaysInMonth(getNumericYearMonth(year, month))) {
        return null;
    }

    return { year, month, day };
}

export function formatGoalDate(date: YearMonthDayValue): string {
    return `${date.year.toString().padStart(4, '0')}-${date.month.toString().padStart(2, '0')}-${date.day.toString().padStart(2, '0')}`;
}

export function compareGoalDates(a: YearMonthDayValue, b: YearMonthDayValue): number {
    return toDayNumber(a) - toDayNumber(b);
}

export function getGoalDateYearMonth(date: YearMonthDayValue): number {
    return getNumericYearMonth(date.year, date.month);
}

// Fractional number of months from one date to another (negative when "to" is before "from")
export function getMonthsBetween(from: YearMonthDayValue, to: YearMonthDayValue): number {
    return (toDayNumber(to) - toDayNumber(from)) / AVERAGE_DAYS_PER_MONTH;
}

export function addMonthsToDate(date: YearMonthDayValue, months: number): YearMonthDayValue {
    return fromDayNumber(toDayNumber(date) + Math.round(months * AVERAGE_DAYS_PER_MONTH));
}

// The year months of a series ending at the month of today, oldest first
export function getGoalSeriesYearMonths(today: YearMonthDayValue, months: number): number[] {
    const currentYearMonth = getNumericYearMonth(today.year, today.month);
    const yearMonths: number[] = [];

    for (let i = months - 1; i >= 0; i--) {
        yearMonths.push(shiftYearMonth(currentYearMonth, -i));
    }

    return yearMonths;
}

// ---------------------------------------------------------------------------
// accounts
// ---------------------------------------------------------------------------

// Whether the balance of this (non-parent) account counts toward the goal value.
// Total assets / net worth goals skip hidden accounts and accounts excluded from totals, the same way the accounts page totals do.
export function isAccountIncludedInGoal(goal: GoalInfoResponse, account: Account, allAccountsMap: Record<string, Account>, excludeAccountIds?: Record<string, boolean>): boolean {
    if (account.type === AccountType.MultiSubAccounts.type) {
        return false;
    }

    if (goal.type === GoalType.AccountBalance) {
        return account.id === goal.accountId || (account.parentId !== '0' && account.parentId === goal.accountId);
    }

    if (goal.type !== GoalType.TotalAssets) {
        return false;
    }

    const parentAccount = account.parentId && account.parentId !== '0' ? allAccountsMap[account.parentId] : undefined;

    if (account.hidden || (parentAccount && parentAccount.hidden)) {
        return false;
    }

    if (excludeAccountIds && excludeAccountIds[account.id]) {
        return false;
    }

    if (goal.assetMode === GoalAssetMode.NetWorth) {
        return account.isAsset || account.isLiability;
    }

    return account.isAsset;
}

function addAccountBalance(total: number, balance: string, account: Account, currency: string, convert: ExchangeAmountFunction): number {
    let amount: BigDecimal | null = parseBigDecimal(balance);

    if (account.currency !== currency) {
        amount = convert(amount, account.currency);

        if (!amount) {
            return total;
        }

        amount = amount.truncate();
    }

    // liability balances are stored as negative numbers, so adding them gives the net worth
    return total + amount.toDoubleNumber();
}

// Current value of an account balance or total assets goal from the account list (in cents, in the goal currency).
// `convert` converts an amount from the given currency into the goal currency.
export function computeCurrentGoalValue(goal: GoalInfoResponse, allAccountsMap: Record<string, Account>, convert: ExchangeAmountFunction, excludeAccountIds?: Record<string, boolean>): number {
    let total = 0;

    for (const account of Object.values(allAccountsMap)) {
        if (isAccountIncludedInGoal(goal, account, allAccountsMap, excludeAccountIds)) {
            total = addAccountBalance(total, account.balance, account, goal.currency, convert);
        }
    }

    return total;
}

// ---------------------------------------------------------------------------
// series
// ---------------------------------------------------------------------------

function getYearMonthDayKey(year: number, month: number, day: number): number {
    return year * 10000 + month * 100 + day;
}

// Month-end values of an account balance or total assets goal for the last `months` months (oldest first, the last one is this month so far),
// from the `getTransactionStatisticsAssetTrends` response. The response only has days on which an account changed,
// so like the asset trends page the last known closing balance of each account is carried forward.
export function buildMonthEndValueSeries(assetTrends: TransactionStatisticAssetTrendsResponseItem[], allAccountsMap: Record<string, Account>, goal: GoalInfoResponse, convert: ExchangeAmountFunction, today: YearMonthDayValue, options?: { months?: number; excludeAccountIds?: Record<string, boolean> }): GoalMonthValue[] {
    if (goal.type !== GoalType.AccountBalance && goal.type !== GoalType.TotalAssets) {
        return [];
    }

    const yearMonths = getGoalSeriesYearMonths(today, options?.months ?? GOAL_VALUE_HISTORY_MONTHS);
    const currentYearMonth = getNumericYearMonth(today.year, today.month);
    const sortedItems = [...assetTrends].sort((a, b) => getYearMonthDayKey(a.year, a.month, a.day) - getYearMonthDayKey(b.year, b.month, b.day));
    const lastClosingBalances: Record<string, string> = {};
    const result: GoalMonthValue[] = [];
    let itemIndex = 0;

    for (const yearMonth of yearMonths) {
        const lastDay = yearMonth === currentYearMonth ? today.day : getDaysInMonth(yearMonth);
        const cutoffKey = yearMonth * 100 + lastDay;

        while (itemIndex < sortedItems.length) {
            const item = sortedItems[itemIndex] as TransactionStatisticAssetTrendsResponseItem;

            if (getYearMonthDayKey(item.year, item.month, item.day) > cutoffKey) {
                break;
            }

            for (const dataItem of item.items) {
                lastClosingBalances[dataItem.accountId] = dataItem.accountClosingBalance;
            }

            itemIndex++;
        }

        let total = 0;

        for (const [accountId, balance] of Object.entries(lastClosingBalances)) {
            const account = allAccountsMap[accountId];

            if (account && isAccountIncludedInGoal(goal, account, allAccountsMap, options?.excludeAccountIds)) {
                total = addAccountBalance(total, balance, account, goal.currency, convert);
            }
        }

        result.push({
            yearMonth: yearMonth,
            value: total,
            complete: yearMonth < currentYearMonth
        });
    }

    return result;
}

// Income minus expense of each of the last `months` months (oldest first, the last one is this month so far, transfers excluded),
// from the `getTransactionStatisticsTrends` response, converted into `currency` (the goal currency) by `convert`.
export function buildMonthlySavingSeries(trends: TransactionStatisticTrendsResponseItem[], allCategoriesMap: Record<string, TransactionCategory>, allAccountsMap: Record<string, Account>, currency: string, convert: ExchangeAmountFunction, today: YearMonthDayValue, months?: number): GoalMonthValue[] {
    const yearMonths = getGoalSeriesYearMonths(today, months ?? GOAL_SAVING_HISTORY_MONTHS);
    const currentYearMonth = getNumericYearMonth(today.year, today.month);
    const savingsByMonth: Record<number, number> = {};

    for (const monthItem of trends) {
        const yearMonth = getNumericYearMonth(monthItem.year, monthItem.month);
        const income = sumAmountsByPrimaryCategory(monthItem.items, CategoryType.Income, allCategoriesMap, allAccountsMap, currency, convert);
        const expense = sumAmountsByPrimaryCategory(monthItem.items, CategoryType.Expense, allCategoriesMap, allAccountsMap, currency, convert);
        let saving = savingsByMonth[yearMonth] ?? 0;

        for (const amount of Object.values(income.amounts)) {
            saving += amount;
        }

        for (const amount of Object.values(expense.amounts)) {
            saving -= amount;
        }

        savingsByMonth[yearMonth] = saving;
    }

    return yearMonths.map(yearMonth => ({
        yearMonth: yearMonth,
        value: savingsByMonth[yearMonth] ?? 0,
        complete: yearMonth < currentYearMonth
    }));
}

// ---------------------------------------------------------------------------
// habits and forecasts
// ---------------------------------------------------------------------------

function getCompleteValues(series: GoalMonthValue[]): number[] {
    return series.filter(item => item.complete).map(item => item.value);
}

// Full-month values for measuring a habit: months before there was any balance are dropped,
// so the first balance (e.g. opening balances entered when starting to use the app) does not count as growth
function getHabitValues(series: GoalMonthValue[]): number[] {
    const values = getCompleteValues(series);
    const firstIndex = values.findIndex(value => value !== 0);

    return firstIndex < 0 ? [] : values.slice(firstIndex);
}

function getMonthlyChanges(series: GoalMonthValue[]): number[] {
    const values = getHabitValues(series);
    const changes: number[] = [];

    for (let i = 1; i < values.length; i++) {
        changes.push((values[i] as number) - (values[i - 1] as number));
    }

    return changes;
}

function getPercentile(sortedValues: number[], percentile: number): number {
    const position = (sortedValues.length - 1) * percentile;
    const lowerIndex = Math.floor(position);
    const upperIndex = Math.ceil(position);
    const lower = sortedValues[lowerIndex] as number;
    const upper = sortedValues[upperIndex] as number;

    return lower + (upper - lower) * (position - lowerIndex);
}

// Average monthly change of a month-end value series over the last `months` full months, null when there are less than two full months
export function averageMonthlyRate(series: GoalMonthValue[], months?: number): number | null {
    const values = getHabitValues(series).slice(-((months ?? GOAL_RATE_MONTHS) + 1));

    if (values.length < 2) {
        return null;
    }

    return ((values[values.length - 1] as number) - (values[0] as number)) / (values.length - 1);
}

// Average of a monthly saving series over the last `months` full months, null when there is no full month
export function averageMonthlySaving(series: GoalMonthValue[], months?: number): number | null {
    const values = getCompleteValues(series).slice(-(months ?? GOAL_RATE_MONTHS));

    if (!values.length) {
        return null;
    }

    return values.reduce((sum, value) => sum + value, 0) / values.length;
}

// 25th and 75th percentile of the monthly changes between full months, for the "slower / stronger months" band
export function rateRange(series: GoalMonthValue[]): GoalRateRange | null {
    const changes = getMonthlyChanges(series).sort((a, b) => a - b);

    if (!changes.length) {
        return null;
    }

    return {
        low: getPercentile(changes, 0.25),
        high: getPercentile(changes, 0.75)
    };
}

// When the value reaches the target if it keeps changing by `ratePerMonth`; null when it never does (rate <= 0) or takes over 50 years
export function forecastGoal(current: number, target: number, ratePerMonth: number | null, today: YearMonthDayValue): GoalForecast | null {
    if (current >= target) {
        return { months: 0, date: today };
    }

    if (ratePerMonth === null || !Number.isFinite(ratePerMonth) || ratePerMonth <= 0) {
        return null;
    }

    const months = (target - current) / ratePerMonth;

    if (months > GOAL_MAX_FORECAST_MONTHS) {
        return null;
    }

    return {
        months: months,
        date: addMonthsToDate(today, months)
    };
}

// Expected saving at the end of this month: saved so far plus the average monthly saving for the rest of the month
export function forecastMonthEnd(savedSoFar: number, avgMonthly: number, today: YearMonthDayValue): number {
    const totalDays = getDaysInMonth(getNumericYearMonth(today.year, today.month));
    const daysLeft = Math.max(totalDays - today.day, 0);

    return Math.round(savedSoFar + avgMonthly * daysLeft / totalDays);
}

// ---------------------------------------------------------------------------
// status
// ---------------------------------------------------------------------------

// Where an account balance or total assets goal should be today to reach the target on its target date:
// a straight line from the start amount on the start date to the target amount on the target date.
export function getExpectedGoalValue(goal: GoalInfoResponse, today: YearMonthDayValue): number | null {
    if (goal.type === GoalType.MonthlySaving) {
        return null;
    }

    const startDate = parseGoalDate(goal.startDate);
    const targetDate = parseGoalDate(goal.targetDate);

    if (!startDate || !targetDate) {
        return null;
    }

    const totalDays = toDayNumber(targetDate) - toDayNumber(startDate);

    if (totalDays <= 0) {
        return goal.targetAmount;
    }

    const elapsedRatio = Math.min(Math.max((toDayNumber(today) - toDayNumber(startDate)) / totalDays, 0), 1);

    return Math.round(goal.startAmount + (goal.targetAmount - goal.startAmount) * elapsedRatio);
}

// Whether a forecast reaches the target on or before the goal's target date (false when there is no forecast or target date)
export function isForecastOnTime(goal: GoalInfoResponse, forecast: GoalForecast | null): boolean {
    const targetDate = parseGoalDate(goal.targetDate);

    if (!forecast || !targetDate) {
        return false;
    }

    return compareGoalDates(forecast.date, targetDate) <= 0;
}

// Amount needed per month from today to reach the target on the target date (at least one month is assumed), null when there is no target date or it has passed
export function getRequiredPerMonth(goal: GoalInfoResponse, current: number, today: YearMonthDayValue): number | null {
    const targetDate = parseGoalDate(goal.targetDate);

    if (goal.type === GoalType.MonthlySaving || !targetDate || compareGoalDates(today, targetDate) > 0) {
        return null;
    }

    const remaining = Math.max(goal.targetAmount - current, 0);
    const monthsLeft = Math.max(getMonthsBetween(today, targetDate), 1);

    return Math.round(remaining / monthsLeft);
}

// Status of an unreached account balance or total assets goal with a target date:
// on track when the forecast reaches the target in time or the value is at or above the straight-line pace
export function getGoalDeadlineStatus(goal: GoalInfoResponse, current: number, forecast: GoalForecast | null, today: YearMonthDayValue): GoalStatus {
    if (current >= goal.targetAmount) {
        return GoalStatus.Reached;
    }

    const targetDate = parseGoalDate(goal.targetDate);

    if (goal.type === GoalType.MonthlySaving || !targetDate) {
        return GoalStatus.NoDeadline;
    }

    if (compareGoalDates(today, targetDate) > 0) {
        return GoalStatus.Behind;
    }

    if (isForecastOnTime(goal, forecast)) {
        return GoalStatus.OnTrack;
    }

    const expectedNow = getExpectedGoalValue(goal, today);

    if (expectedNow !== null && current >= expectedNow) {
        return GoalStatus.OnTrack;
    }

    return GoalStatus.Behind;
}

function getPercent(value: number, target: number): number {
    return target > 0 ? value / target * 100 : 0;
}

function clampPercent(percent: number): number {
    return Math.min(Math.max(percent, 0), 100);
}

// Progress and status of a goal.
// - Account balance / total assets: `currentValue` is the value now (see computeCurrentGoalValue), `monthSeries` comes from buildMonthEndValueSeries.
// - Monthly saving: `currentValue` is this month's saving so far (the last item of buildMonthlySavingSeries), `monthSeries` comes from buildMonthlySavingSeries.
export function computeGoalStatus(goal: GoalInfoResponse, currentValue: number, monthSeries: GoalMonthValue[], today: YearMonthDayValue): GoalProgress {
    const target = goal.targetAmount;
    const rawPercent = getPercent(currentValue, target);
    const reached = currentValue >= target;
    const remaining = Math.max(target - currentValue, 0);

    if (goal.type === GoalType.MonthlySaving) {
        const currentYearMonth = getNumericYearMonth(today.year, today.month);
        const startDate = parseGoalDate(goal.startDate);
        const startYearMonth = startDate ? getGoalDateYearMonth(startDate) : 0;
        const totalDays = getDaysInMonth(currentYearMonth);
        const monthlyRate = averageMonthlySaving(monthSeries);
        const projectedMonthEnd = monthlyRate !== null ? forecastMonthEnd(currentValue, monthlyRate, today) : null;
        const expectedNow = Math.round(target * Math.min(today.day, totalDays) / totalDays);
        const history: GoalSavingHistoryItem[] = monthSeries
            .filter(item => item.complete && item.yearMonth >= startYearMonth && item.yearMonth < currentYearMonth)
            .slice(-GOAL_SAVING_HISTORY_DISPLAY_MONTHS)
            .map(item => ({ yearMonth: item.yearMonth, value: item.value, hit: item.value >= target }));
        let status = GoalStatus.OnTrack;

        if (reached) {
            status = GoalStatus.Reached;
        } else if (projectedMonthEnd !== null && projectedMonthEnd < target) {
            status = GoalStatus.Behind;
        }

        return {
            current: currentValue,
            target: target,
            percent: clampPercent(rawPercent),
            rawPercent: rawPercent,
            remaining: remaining,
            reached: reached,
            hasDeadline: false,
            requiredPerMonth: null,
            expectedNow: expectedNow,
            expectedPercent: clampPercent(getPercent(expectedNow, target)),
            monthlyRate: monthlyRate,
            forecast: null,
            projectedMonthEnd: projectedMonthEnd,
            history: history,
            status: status
        };
    }

    const hasDeadline = !!parseGoalDate(goal.targetDate);
    const monthlyRate = averageMonthlyRate(monthSeries);
    const forecast = forecastGoal(currentValue, target, monthlyRate, today);
    const expectedNow = hasDeadline ? getExpectedGoalValue(goal, today) : null;

    return {
        current: currentValue,
        target: target,
        percent: clampPercent(rawPercent),
        rawPercent: rawPercent,
        remaining: remaining,
        reached: reached,
        hasDeadline: hasDeadline,
        requiredPerMonth: reached ? null : getRequiredPerMonth(goal, currentValue, today),
        expectedNow: expectedNow,
        expectedPercent: expectedNow !== null ? clampPercent(getPercent(expectedNow, target)) : null,
        monthlyRate: monthlyRate,
        forecast: forecast,
        projectedMonthEnd: null,
        history: [],
        status: getGoalDeadlineStatus(goal, currentValue, forecast, today)
    };
}
