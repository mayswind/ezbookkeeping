import { describe, expect, test } from 'vitest';

import type { BigDecimal } from '@/core/numeral.ts';
import { AccountCategory, AccountType } from '@/core/account.ts';
import { CategoryType } from '@/core/category.ts';

import { type AccountInfoResponse, Account } from '@/models/account.ts';
import type { TransactionCategory } from '@/models/transaction_category.ts';
import type { TransactionStatisticAssetTrendsResponseItem, TransactionStatisticTrendsResponseItem } from '@/models/transaction.ts';
import { type GoalInfoResponse, Goal, GoalAssetMode, GoalType } from '@/models/goal.ts';

import {
    type GoalMonthValue,
    GoalStatus,
    addMonthsToDate,
    averageMonthlyRate,
    averageMonthlySaving,
    buildMonthEndValueSeries,
    buildMonthlySavingSeries,
    computeCurrentGoalValue,
    computeGoalStatus,
    forecastGoal,
    forecastMonthEnd,
    getExpectedGoalValue,
    getGoalDeadlineStatus,
    getGoalSeriesYearMonths,
    getMonthsBetween,
    getRequiredPerMonth,
    isForecastOnTime,
    parseGoalDate,
    formatGoalDate,
    rateRange
} from '@/lib/goal.ts';

const TODAY = { year: 2026, month: 12, day: 18 };

// 1 EUR = 2 USD, JPY has no exchange rate
function convertToUsd(amount: BigDecimal, fromCurrency: string): BigDecimal | null {
    if (fromCurrency === 'EUR') {
        return amount.multiply(2);
    }

    return null;
}

function accountResponse(id: string, category: AccountCategory, balance: string, extra?: Partial<AccountInfoResponse>): AccountInfoResponse {
    return {
        id: id,
        name: id,
        parentId: '0',
        category: category.type,
        type: AccountType.SingleAccount.type,
        icon: '1',
        iconType: 0,
        color: '000000',
        currency: 'USD',
        balance: balance,
        comment: '',
        displayOrder: 1,
        hidden: false,
        ...extra
    };
}

function accountsMap(responses: AccountInfoResponse[]): Record<string, Account> {
    const map: Record<string, Account> = {};

    for (const account of Account.ofMulti(responses)) {
        map[account.id] = account;

        for (const subAccount of account.subAccounts ?? []) {
            map[subAccount.id] = subAccount;
        }
    }

    return map;
}

const ACCOUNTS = accountsMap([
    accountResponse('cash', AccountCategory.Cash, '100000'),
    accountResponse('euro', AccountCategory.SavingsAccount, '50000', { currency: 'EUR' }),
    accountResponse('yen', AccountCategory.Cash, '999999', { currency: 'JPY' }),
    accountResponse('card', AccountCategory.CreditCard, '-30000'),
    accountResponse('hiddenCash', AccountCategory.Cash, '70000', { hidden: true }),
    accountResponse('broker', AccountCategory.InvestmentAccount, '0', {
        type: AccountType.MultiSubAccounts.type,
        currency: '---',
        subAccounts: [
            accountResponse('stocks', AccountCategory.InvestmentAccount, '20000', { parentId: 'broker' }),
            accountResponse('bonds', AccountCategory.InvestmentAccount, '5000', { parentId: 'broker' })
        ]
    }),
    accountResponse('hiddenParent', AccountCategory.Cash, '0', {
        type: AccountType.MultiSubAccounts.type,
        currency: '---',
        hidden: true,
        subAccounts: [
            accountResponse('hiddenChild', AccountCategory.Cash, '40000', { parentId: 'hiddenParent' })
        ]
    })
]);

function goal(extra: Partial<GoalInfoResponse>): GoalInfoResponse {
    return {
        id: '1',
        type: GoalType.TotalAssets,
        name: 'Goal',
        accountId: '0',
        assetMode: GoalAssetMode.TotalAssets,
        targetAmount: 1000000,
        startAmount: 0,
        currency: 'USD',
        startDate: '2026-01-01',
        targetDate: '',
        displayOrder: 1,
        ...extra
    };
}

function series(values: number[], lastIsCurrent: boolean = true, endYearMonth: number = 202612): GoalMonthValue[] {
    const yearMonths = getGoalSeriesYearMonths({ year: Math.floor(endYearMonth / 100), month: endYearMonth % 100, day: 1 }, values.length);
    return values.map((value, index) => ({
        yearMonth: yearMonths[index] as number,
        value: value,
        complete: !lastIsCurrent || index < values.length - 1
    }));
}

function trendItem(year: number, month: number, day: number, balances: Record<string, string>): TransactionStatisticAssetTrendsResponseItem {
    return {
        year,
        month,
        day,
        items: Object.entries(balances).map(([accountId, balance]) => ({ accountId, accountOpeningBalance: '0', accountClosingBalance: balance }))
    };
}

describe('Goal model', () => {
    test('builds create and modify requests that only keep the fields of the goal type', () => {
        const newGoal = Goal.createNewGoal(GoalType.MonthlySaving, 'USD', '2026-12-01');
        newGoal.name = 'Save';
        newGoal.accountId = 'cash';
        newGoal.assetMode = GoalAssetMode.NetWorth;
        newGoal.targetAmount = 100000;
        newGoal.targetDate = '2027-01-01';

        expect(newGoal.toCreateRequest()).toEqual({
            type: GoalType.MonthlySaving,
            name: 'Save',
            accountId: '0',
            assetMode: GoalAssetMode.TotalAssets,
            targetAmount: 100000,
            startAmount: 0,
            currency: 'USD',
            startDate: '2026-12-01',
            targetDate: ''
        });

        const existing = Goal.of(goal({ id: '7', type: GoalType.AccountBalance, accountId: 'cash', targetDate: '2027-06-30', startAmount: 500 }));
        expect(existing.hasTargetDate).toBe(true);
        expect(existing.toModifyRequest()).toEqual({
            id: '7',
            name: 'Goal',
            accountId: 'cash',
            assetMode: GoalAssetMode.TotalAssets,
            targetAmount: 1000000,
            startAmount: 500,
            currency: 'USD',
            startDate: '2026-01-01',
            targetDate: '2027-06-30'
        });
        expect(existing.clone()).toEqual(existing);
    });
});

describe('dates', () => {
    test('parses and formats goal dates', () => {
        expect(parseGoalDate('2027-06-30')).toEqual({ year: 2027, month: 6, day: 30 });
        expect(parseGoalDate('2027-06')).toEqual({ year: 2027, month: 6, day: 1 });
        expect(parseGoalDate('')).toBeNull();
        expect(parseGoalDate('2027-02-30')).toBeNull();
        expect(parseGoalDate('2027-13-01')).toBeNull();
        expect(formatGoalDate({ year: 2027, month: 6, day: 3 })).toBe('2027-06-03');
    });

    test('measures and adds fractional months', () => {
        expect(getMonthsBetween(TODAY, { year: 2027, month: 12, day: 18 })).toBeCloseTo(12, 1);
        expect(getMonthsBetween({ year: 2027, month: 12, day: 18 }, TODAY)).toBeCloseTo(-12, 1);
        expect(addMonthsToDate(TODAY, 12)).toEqual({ year: 2027, month: 12, day: 18 });
        expect(addMonthsToDate({ year: 2026, month: 12, day: 31 }, 0)).toEqual({ year: 2026, month: 12, day: 31 });
    });

    test('lists the year months of a series ending this month', () => {
        expect(getGoalSeriesYearMonths(TODAY, 3)).toEqual([202610, 202611, 202612]);
        expect(getGoalSeriesYearMonths({ year: 2026, month: 2, day: 1 }, 3)).toEqual([202512, 202601, 202602]);
    });
});

describe('computeCurrentGoalValue', () => {
    test('uses the selected account and its sub-accounts for account balance goals', () => {
        expect(computeCurrentGoalValue(goal({ type: GoalType.AccountBalance, accountId: 'cash' }), ACCOUNTS, convertToUsd)).toBe(100000);
        expect(computeCurrentGoalValue(goal({ type: GoalType.AccountBalance, accountId: 'broker' }), ACCOUNTS, convertToUsd)).toBe(25000);
        // hidden accounts still count when explicitly chosen
        expect(computeCurrentGoalValue(goal({ type: GoalType.AccountBalance, accountId: 'hiddenCash' }), ACCOUNTS, convertToUsd)).toBe(70000);
        expect(computeCurrentGoalValue(goal({ type: GoalType.AccountBalance, accountId: 'euro', currency: 'EUR' }), ACCOUNTS, convertToUsd)).toBe(50000);
    });

    test('sums visible asset accounts converted to the goal currency for total assets', () => {
        // cash 100000 + euro 50000 * 2 + stocks 20000 + bonds 5000; yen has no rate, hidden accounts and the card are skipped
        expect(computeCurrentGoalValue(goal({}), ACCOUNTS, convertToUsd)).toBe(225000);
        expect(computeCurrentGoalValue(goal({}), ACCOUNTS, convertToUsd, { cash: true })).toBe(125000);
    });

    test('subtracts liabilities for net worth', () => {
        expect(computeCurrentGoalValue(goal({ assetMode: GoalAssetMode.NetWorth }), ACCOUNTS, convertToUsd)).toBe(195000);
    });

    test('is zero for monthly saving goals', () => {
        expect(computeCurrentGoalValue(goal({ type: GoalType.MonthlySaving }), ACCOUNTS, convertToUsd)).toBe(0);
    });
});

describe('buildMonthEndValueSeries', () => {
    const assetTrends = [
        // the response is sorted by the server, but the function should not depend on it
        trendItem(2026, 11, 3, { cash: '80000', card: '-10000' }),
        trendItem(2026, 9, 15, { cash: '50000', euro: '10000', stocks: '1000', hiddenCash: '5000' }),
        trendItem(2026, 10, 31, { cash: '60000' }),
        trendItem(2026, 12, 10, { cash: '90000' }),
        trendItem(2026, 12, 25, { cash: '999999' }) // after today, ignored
    ];

    test('carries balances forward to each month end', () => {
        const result = buildMonthEndValueSeries(assetTrends, ACCOUNTS, goal({ type: GoalType.AccountBalance, accountId: 'cash' }), convertToUsd, TODAY, { months: 5 });

        expect(result).toEqual([
            { yearMonth: 202608, value: 0, complete: true },
            { yearMonth: 202609, value: 50000, complete: true },
            { yearMonth: 202610, value: 60000, complete: true },
            { yearMonth: 202611, value: 80000, complete: true },
            { yearMonth: 202612, value: 90000, complete: false }
        ]);
    });

    test('includes sub-accounts of a parent account', () => {
        const result = buildMonthEndValueSeries(assetTrends, ACCOUNTS, goal({ type: GoalType.AccountBalance, accountId: 'broker' }), convertToUsd, TODAY, { months: 2 });
        expect(result.map(item => item.value)).toEqual([1000, 1000]);
    });

    test('totals visible assets in the goal currency', () => {
        const result = buildMonthEndValueSeries(assetTrends, ACCOUNTS, goal({}), convertToUsd, TODAY, { months: 4 });
        // cash + euro * 2 + stocks, hidden cash skipped
        expect(result.map(item => item.value)).toEqual([71000, 81000, 101000, 111000]);
    });

    test('subtracts liabilities for net worth', () => {
        const result = buildMonthEndValueSeries(assetTrends, ACCOUNTS, goal({ assetMode: GoalAssetMode.NetWorth }), convertToUsd, TODAY, { months: 2 });
        expect(result.map(item => item.value)).toEqual([91000, 101000]);
    });

    test('defaults to 13 months and returns nothing for monthly saving goals', () => {
        expect(buildMonthEndValueSeries([], ACCOUNTS, goal({}), convertToUsd, TODAY)).toHaveLength(13);
        expect(buildMonthEndValueSeries(assetTrends, ACCOUNTS, goal({ type: GoalType.MonthlySaving }), convertToUsd, TODAY)).toEqual([]);
    });
});

describe('buildMonthlySavingSeries', () => {
    const categories: Record<string, TransactionCategory> = {
        salary: { id: 'salary', parentId: '0', type: CategoryType.Income } as TransactionCategory,
        food: { id: 'food', parentId: '0', type: CategoryType.Expense } as TransactionCategory,
        groceries: { id: 'groceries', parentId: 'food', type: CategoryType.Expense } as TransactionCategory
    };
    const trends: TransactionStatisticTrendsResponseItem[] = [
        {
            year: 2026,
            month: 11,
            items: [
                { categoryId: 'salary', accountId: 'cash', amount: '500000' },
                { categoryId: 'groceries', accountId: 'cash', amount: '120000' },
                { categoryId: 'food', accountId: 'euro', amount: '10000' },
                { categoryId: 'food', accountId: 'yen', amount: '10000' },
                { categoryId: 'transfer', accountId: 'cash', relatedAccountId: 'euro', amount: '99999' }
            ]
        },
        {
            year: 2026,
            month: 12,
            items: [
                { categoryId: 'salary', accountId: 'cash', amount: '100000' },
                { categoryId: 'food', accountId: 'cash', amount: '30000' }
            ]
        }
    ];

    test('subtracts expense from income per month in the goal currency and fills missing months', () => {
        expect(buildMonthlySavingSeries(trends, categories, ACCOUNTS, 'USD', convertToUsd, TODAY, 3)).toEqual([
            { yearMonth: 202610, value: 0, complete: true },
            { yearMonth: 202611, value: 500000 - 120000 - 20000, complete: true },
            { yearMonth: 202612, value: 70000, complete: false }
        ]);
    });

    test('defaults to 12 months', () => {
        expect(buildMonthlySavingSeries([], categories, ACCOUNTS, 'USD', convertToUsd, TODAY)).toHaveLength(12);
    });
});

describe('habits', () => {
    test('averages the change over full months only', () => {
        expect(averageMonthlyRate(series([1000, 2000, 4000, 99999]))).toBe(1500);
        expect(averageMonthlyRate(series([0, 0, 0, 1000, 2000, 3000, 4000, 5000, 6000, 7000], false), 3)).toBe(1000);
        expect(averageMonthlyRate(series([1000, 99999]))).toBeNull();
        expect(averageMonthlyRate([])).toBeNull();
    });

    test('ignores the months before there was any balance', () => {
        // opening balances entered in the 4th month must not count as growth
        expect(averageMonthlyRate(series([0, 0, 0, 50000, 51000, 52000, 99999]))).toBe(1000);
        expect(averageMonthlyRate(series([0, 0, 50000, 99999]))).toBeNull();
        expect(rateRange(series([0, 0, 50000, 50500, 51500, 99999]))).toEqual({ low: 625, high: 875 });
    });

    test('averages monthly savings over full months only', () => {
        expect(averageMonthlySaving(series([100, 200, 300, 99999]))).toBe(200);
        expect(averageMonthlySaving(series([100, 200, 300, 400, 500, 600, 700, 800], false))).toBe(550);
        expect(averageMonthlySaving(series([99999]))).toBeNull();
    });

    test('finds the 25th and 75th percentile of monthly changes', () => {
        // changes: 100, 300, 200, 400, 0
        expect(rateRange(series([50, 150, 450, 650, 1050, 1050, 99999]))).toEqual({ low: 100, high: 300 });
        expect(rateRange(series([100, 600, 99999]))).toEqual({ low: 500, high: 500 });
        expect(rateRange(series([100, 99999]))).toBeNull();
    });
});

describe('forecasts', () => {
    test('projects the reach date', () => {
        const forecast = forecastGoal(845000, 1500000, 145000, TODAY);
        expect(forecast?.months).toBeCloseTo(4.517, 2);
        expect(forecast?.date).toEqual(addMonthsToDate(TODAY, 655000 / 145000));
        expect(forecast?.date.year).toBe(2027);
        expect(forecast?.date.month).toBe(5);
    });

    test('is today once reached and null when never reached', () => {
        expect(forecastGoal(2000, 1000, 0, TODAY)).toEqual({ months: 0, date: TODAY });
        expect(forecastGoal(0, 1000, 0, TODAY)).toBeNull();
        expect(forecastGoal(0, 1000, -10, TODAY)).toBeNull();
        expect(forecastGoal(0, 1000, null, TODAY)).toBeNull();
        expect(forecastGoal(0, 100000000, 10, TODAY)).toBeNull();
    });

    test('projects the month end saving', () => {
        // December has 31 days, 13 are left after the 18th
        expect(forecastMonthEnd(64000, 93000, TODAY)).toBe(64000 + 39000);
        expect(forecastMonthEnd(64000, 93000, { year: 2026, month: 12, day: 31 })).toBe(64000);
    });
});

describe('deadline helpers', () => {
    const deadlineGoal = goal({ type: GoalType.AccountBalance, accountId: 'cash', startAmount: 0, targetAmount: 1200000, startDate: '2026-06-18', targetDate: '2027-06-18' });

    test('interpolates the expected value between the start and target date', () => {
        expect(getExpectedGoalValue(deadlineGoal, { year: 2026, month: 6, day: 18 })).toBe(0);
        expect(getExpectedGoalValue(deadlineGoal, TODAY)).toBeCloseTo(1200000 * 183 / 365, -1);
        expect(getExpectedGoalValue(deadlineGoal, { year: 2028, month: 1, day: 1 })).toBe(1200000);
        expect(getExpectedGoalValue(deadlineGoal, { year: 2026, month: 1, day: 1 })).toBe(0);
        expect(getExpectedGoalValue(goal({ targetDate: '' }), TODAY)).toBeNull();
        expect(getExpectedGoalValue(goal({ type: GoalType.MonthlySaving }), TODAY)).toBeNull();
    });

    test('calculates the amount needed per month', () => {
        expect(getRequiredPerMonth(deadlineGoal, 600000, TODAY)).toBeCloseTo(100000, -3);
        // less than a month left counts as one month
        expect(getRequiredPerMonth(deadlineGoal, 600000, { year: 2027, month: 6, day: 10 })).toBe(600000);
        expect(getRequiredPerMonth(deadlineGoal, 600000, { year: 2027, month: 7, day: 1 })).toBeNull();
        expect(getRequiredPerMonth(goal({}), 0, TODAY)).toBeNull();
    });

    test('checks whether a forecast is on time', () => {
        expect(isForecastOnTime(deadlineGoal, { months: 1, date: { year: 2027, month: 6, day: 18 } })).toBe(true);
        expect(isForecastOnTime(deadlineGoal, { months: 1, date: { year: 2027, month: 6, day: 19 } })).toBe(false);
        expect(isForecastOnTime(deadlineGoal, null)).toBe(false);
        expect(isForecastOnTime(goal({}), { months: 1, date: TODAY })).toBe(false);
    });

    test('is on track when the forecast is on time or the value is on pace', () => {
        const late = forecastGoal(100000, 1200000, 10000, TODAY);
        const onTime = forecastGoal(100000, 1200000, 200000, TODAY);

        expect(getGoalDeadlineStatus(deadlineGoal, 1200000, null, TODAY)).toBe(GoalStatus.Reached);
        expect(getGoalDeadlineStatus(deadlineGoal, 100000, onTime, TODAY)).toBe(GoalStatus.OnTrack);
        expect(getGoalDeadlineStatus(deadlineGoal, 100000, late, TODAY)).toBe(GoalStatus.Behind);
        expect(getGoalDeadlineStatus(deadlineGoal, 700000, late, TODAY)).toBe(GoalStatus.OnTrack);
        expect(getGoalDeadlineStatus(deadlineGoal, 1100000, onTime, { year: 2027, month: 7, day: 1 })).toBe(GoalStatus.Behind);
        expect(getGoalDeadlineStatus(goal({}), 0, null, TODAY)).toBe(GoalStatus.NoDeadline);
    });
});

describe('computeGoalStatus', () => {
    test('reports an account balance goal with a target date', () => {
        const accountGoal = goal({ type: GoalType.AccountBalance, accountId: 'cash', startAmount: 0, targetAmount: 1500000, startDate: '2026-06-30', targetDate: '2027-06-30' });
        const progress = computeGoalStatus(accountGoal, 845000, series([0, 120000, 290000, 380000, 560000, 725000, 845000]), TODAY);

        expect(progress.current).toBe(845000);
        expect(progress.target).toBe(1500000);
        expect(progress.percent).toBeCloseTo(56.33, 1);
        expect(progress.remaining).toBe(655000);
        expect(progress.reached).toBe(false);
        expect(progress.hasDeadline).toBe(true);
        // the empty month before the first deposit is not part of the habit: (725000 - 120000) / 4
        expect(progress.monthlyRate).toBe(151250);
        expect(progress.forecast?.date).toEqual(addMonthsToDate(TODAY, 655000 / 151250));
        expect(progress.requiredPerMonth).toBeCloseTo(655000 / getMonthsBetween(TODAY, { year: 2027, month: 6, day: 30 }), -1);
        expect(progress.expectedNow).toBeGreaterThan(700000);
        expect(progress.expectedPercent).toBeCloseTo((progress.expectedNow as number) / 15000, 5);
        expect(progress.status).toBe(GoalStatus.OnTrack);
        expect(progress.history).toEqual([]);
        expect(progress.projectedMonthEnd).toBeNull();
    });

    test('reports a total assets goal without a target date', () => {
        const progress = computeGoalStatus(goal({ targetAmount: 10000000 }), 7230000, series([5810000, 5900000, 6040000, 7230000]), TODAY);

        expect(progress.status).toBe(GoalStatus.NoDeadline);
        expect(progress.hasDeadline).toBe(false);
        expect(progress.requiredPerMonth).toBeNull();
        expect(progress.expectedNow).toBeNull();
        expect(progress.expectedPercent).toBeNull();
        expect(progress.monthlyRate).toBe(115000);
        expect(progress.forecast).not.toBeNull();
    });

    test('reports a reached goal and clamps the progress percent', () => {
        const progress = computeGoalStatus(goal({ targetAmount: 1000, targetDate: '2027-01-01' }), 1500, [], TODAY);

        expect(progress.status).toBe(GoalStatus.Reached);
        expect(progress.percent).toBe(100);
        expect(progress.rawPercent).toBe(150);
        expect(progress.remaining).toBe(0);
        expect(progress.requiredPerMonth).toBeNull();

        expect(computeGoalStatus(goal({ assetMode: GoalAssetMode.NetWorth }), -5000, [], TODAY).percent).toBe(0);
    });

    test('reports a monthly saving goal from this month so far and the habit', () => {
        const savingGoal = goal({ type: GoalType.MonthlySaving, targetAmount: 100000, startDate: '2026-08-01' });
        const savings = series([112000, 94000, 131000, 105000, 78000, 120000, 115000, 108000, 62000, 124000, 119000, 64000]);
        const progress = computeGoalStatus(savingGoal, 64000, savings, TODAY);

        // last 6 full months: Jun - Nov
        expect(progress.monthlyRate).toBeCloseTo((120000 + 115000 + 108000 + 62000 + 124000 + 119000) / 6, 5);
        expect(progress.projectedMonthEnd).toBe(forecastMonthEnd(64000, progress.monthlyRate as number, TODAY));
        expect(progress.status).toBe(GoalStatus.OnTrack);
        expect(progress.hasDeadline).toBe(false);
        expect(progress.forecast).toBeNull();
        expect(progress.expectedNow).toBe(Math.round(100000 * 18 / 31));
        // only full months since the start month
        expect(progress.history).toEqual([
            { yearMonth: 202608, value: 108000, hit: true },
            { yearMonth: 202609, value: 62000, hit: false },
            { yearMonth: 202610, value: 124000, hit: true },
            { yearMonth: 202611, value: 119000, hit: true }
        ]);
    });

    test('reports a monthly saving goal as behind or reached', () => {
        const savingGoal = goal({ type: GoalType.MonthlySaving, targetAmount: 100000, startDate: '2025-01-01' });
        const weakSavings = series([10000, 20000, 30000, 5000]);

        expect(computeGoalStatus(savingGoal, 5000, weakSavings, TODAY).status).toBe(GoalStatus.Behind);
        expect(computeGoalStatus(savingGoal, 100000, weakSavings, TODAY).status).toBe(GoalStatus.Reached);
        // no full month yet: nothing to project from
        expect(computeGoalStatus(savingGoal, 5000, series([5000]), TODAY).status).toBe(GoalStatus.OnTrack);
        expect(computeGoalStatus(savingGoal, 0, [], TODAY).history).toEqual([]);
        expect(computeGoalStatus(savingGoal, 0, series([1, 2, 3, 4, 5, 6, 7, 8, 9]), TODAY).history).toHaveLength(6);
    });
});
