import { ref, computed } from 'vue';

import { useI18n } from '@/locales/helpers.ts';

import { useSettingsStore } from '@/stores/setting.ts';
import { useUserStore } from '@/stores/user.ts';
import { useAccountsStore } from '@/stores/account.ts';
import { useTransactionCategoriesStore } from '@/stores/transactionCategory.ts';
import { useExchangeRatesStore } from '@/stores/exchangeRates.ts';
import { useGoalsStore } from '@/stores/goal.ts';

import { KeywordMatchMode } from '@/core/text.ts';
import { TimezoneTypeForStatistics } from '@/core/timezone.ts';

import type { Account } from '@/models/account.ts';
import type {
    TransactionStatisticAssetTrendsResponseItem,
    TransactionStatisticTrendsResponseItem
} from '@/models/transaction.ts';
import { type Goal, GoalType, GoalAssetMode } from '@/models/goal.ts';

import {
    type ExchangeAmountFunction,
    type GoalMonthValue,
    type GoalProgress,
    type YearMonthDayValue,
    GoalStatus,
    GOAL_VALUE_HISTORY_MONTHS,
    GOAL_SAVING_HISTORY_MONTHS,
    buildMonthEndValueSeries,
    buildMonthlySavingSeries,
    computeCurrentGoalValue,
    computeGoalStatus,
    getGoalSeriesYearMonths,
    parseGoalDate
} from '@/lib/goal.ts';
import { getDaysInMonth, getNumericYearMonth, getTextualYearMonth } from '@/lib/category_budget.ts';
import { parseBigDecimal } from '@/lib/numeral.ts';
import { getCurrentUnixTime, getYearMonthDayDateTime, getYearMonthFirstUnixTime } from '@/lib/datetime.ts';
import services from '@/lib/services.ts';

import { getTodayYearMonthDay } from '@/views/base/statistics/CategoryBudgetReportBase.ts';

export interface GoalView {
    readonly goal: Goal;
    readonly progress: GoalProgress;
    readonly series: GoalMonthValue[];
    readonly accountMissing: boolean;
    readonly accountName: string;
}

export const GOAL_STATUS_NAMES: Record<GoalStatus, string> = {
    [GoalStatus.Reached]: 'Reached',
    [GoalStatus.OnTrack]: 'On track',
    [GoalStatus.Behind]: 'Behind',
    [GoalStatus.NoDeadline]: 'No target date'
};

export const GOAL_TYPE_OPTIONS: { type: GoalType, title: string, example: string }[] = [
    { type: GoalType.AccountBalance, title: 'Account balance', example: 'Have a set amount in one account' },
    { type: GoalType.TotalAssets, title: 'Total assets', example: 'Reach an amount across your accounts' },
    { type: GoalType.MonthlySaving, title: 'Monthly saving', example: 'Save a set amount every month' }
];

export function getGoalStatusName(status: GoalStatus, type: GoalType): string {
    if (type === GoalType.MonthlySaving && status === GoalStatus.Reached) {
        return 'Hit this month';
    }

    return GOAL_STATUS_NAMES[status];
}

export function getGoalStatusClass(status: GoalStatus): string {
    return `goal-mobile-status-${status}`;
}

export function getGoalTypeName(goal: Goal): string {
    if (goal.type === GoalType.AccountBalance) {
        return 'Account balance';
    } else if (goal.type === GoalType.TotalAssets) {
        return goal.assetMode === GoalAssetMode.NetWorth ? 'Net worth' : 'Total assets';
    } else {
        return 'Income − expense';
    }
}

// Whether the goal is done for good (monthly saving goals start over every month, so they never are)
export function isGoalFinished(view: GoalView): boolean {
    return view.goal.type !== GoalType.MonthlySaving && view.progress.reached;
}

export function getMonthEndDate(yearMonth: number): YearMonthDayValue {
    return {
        year: Math.floor(yearMonth / 100),
        month: yearMonth % 100,
        day: getDaysInMonth(yearMonth)
    };
}

export function getDaysLeftInMonth(today: YearMonthDayValue): number {
    return Math.max(getDaysInMonth(getNumericYearMonth(today.year, today.month)) - today.day, 0);
}

export function useGoalDisplay() {
    const {
        formatAmountToLocalizedNumeralsWithCurrency,
        formatNumberToLocalizedNumerals,
        formatGregorianTextualYearMonthDayToLongDate,
        formatDateTimeToGregorianLikeLongYearMonth,
        formatDateTimeToGregorianLikeShortYearMonth,
        formatDateTimeToGregorianLikeShortMonth,
        formatDateTimeToGregorianLikeLongMonth
    } = useI18n();

    // amounts are in cents
    function formatGoalAmount(amount: number, currency: string, withSign?: boolean): string {
        const rounded = Math.round(amount);
        const text = formatAmountToLocalizedNumeralsWithCurrency(parseBigDecimal(Math.abs(rounded)), currency);

        if (withSign && rounded > 0) {
            return '+' + text;
        } else if (rounded < 0) {
            return '-' + text;
        }

        return text;
    }

    // short amount for chart axes, e.g. 15k or 1.2M (amounts are in cents)
    function formatCompactAmount(amount: number): string {
        const value = amount / 100;
        const abs = Math.abs(value);

        if (abs >= 1000000) {
            return formatNumberToLocalizedNumerals(value / 1000000, abs >= 10000000 ? 0 : 1) + 'M';
        } else if (abs >= 1000) {
            return formatNumberToLocalizedNumerals(value / 1000, abs >= 10000 ? 0 : 1) + 'k';
        }

        return formatNumberToLocalizedNumerals(Math.round(value), 0);
    }

    function formatGoalDateText(date: string): string {
        const parsed = parseGoalDate(date);

        if (!parsed) {
            return '';
        }

        return formatGregorianTextualYearMonthDayToLongDate(`${parsed.year}-${parsed.month}-${parsed.day}`);
    }

    function formatDateValue(date: YearMonthDayValue): string {
        return formatGregorianTextualYearMonthDayToLongDate(`${date.year}-${date.month}-${date.day}`);
    }

    function formatMonthYear(date: YearMonthDayValue): string {
        return formatDateTimeToGregorianLikeLongYearMonth(getYearMonthDayDateTime(date.year, date.month, 1));
    }

    function formatShortMonthYear(yearMonth: number): string {
        return formatDateTimeToGregorianLikeShortYearMonth(getYearMonthDayDateTime(Math.floor(yearMonth / 100), yearMonth % 100, 1));
    }

    function formatShortMonth(yearMonth: number): string {
        return formatDateTimeToGregorianLikeShortMonth(getYearMonthDayDateTime(Math.floor(yearMonth / 100), yearMonth % 100, 1));
    }

    function formatLongMonth(yearMonth: number): string {
        return formatDateTimeToGregorianLikeLongMonth(getYearMonthDayDateTime(Math.floor(yearMonth / 100), yearMonth % 100, 1));
    }

    return {
        formatGoalAmount,
        formatCompactAmount,
        formatGoalDateText,
        formatDateValue,
        formatMonthYear,
        formatShortMonthYear,
        formatShortMonth,
        formatLongMonth
    };
}

export function useGoalPageBase() {
    const settingsStore = useSettingsStore();
    const userStore = useUserStore();
    const accountsStore = useAccountsStore();
    const transactionCategoriesStore = useTransactionCategoriesStore();
    const exchangeRatesStore = useExchangeRatesStore();
    const goalsStore = useGoalsStore();

    const today = ref<YearMonthDayValue>(getTodayYearMonthDay());
    const loading = ref<boolean>(true);
    const assetTrends = ref<TransactionStatisticAssetTrendsResponseItem[] | null>(null);
    const savingTrends = ref<TransactionStatisticTrendsResponseItem[] | null>(null);

    const defaultCurrency = computed<string>(() => userStore.currentUserDefaultCurrency);
    const excludeAccountIds = computed<Record<string, boolean>>(() => settingsStore.appSettings.totalAmountExcludeAccountIds);
    const allAccountsMap = computed<Record<string, Account>>(() => accountsStore.allAccountsMap);

    function getConverter(currency: string): ExchangeAmountFunction {
        return (amount, fromCurrency) => exchangeRatesStore.getExchangedAmount(amount, fromCurrency, currency);
    }

    function isAccountMissing(goal: Goal): boolean {
        return goal.type === GoalType.AccountBalance && !allAccountsMap.value[goal.accountId];
    }

    function getAccountName(goal: Goal): string {
        if (goal.type !== GoalType.AccountBalance) {
            return getGoalTypeName(goal);
        }

        const account = allAccountsMap.value[goal.accountId];

        if (!account) {
            return 'Account deleted';
        }

        const parent = account.parentId && account.parentId !== '0' ? allAccountsMap.value[account.parentId] : undefined;
        return parent ? `${parent.name} · ${account.name}` : account.name;
    }

    // current value of an account balance or total assets goal (in cents, in the goal currency)
    function getGoalCurrentValue(goal: Goal): number {
        return computeCurrentGoalValue(goal, allAccountsMap.value, getConverter(goal.currency), excludeAccountIds.value);
    }

    function getGoalSeries(goal: Goal): GoalMonthValue[] {
        if (goal.type === GoalType.MonthlySaving) {
            if (!savingTrends.value) {
                return [];
            }

            return buildMonthlySavingSeries(savingTrends.value, transactionCategoriesStore.allTransactionCategoriesMap, allAccountsMap.value,
                goal.currency, getConverter(goal.currency), today.value, GOAL_SAVING_HISTORY_MONTHS);
        }

        if (!assetTrends.value) {
            return [];
        }

        return buildMonthEndValueSeries(assetTrends.value, allAccountsMap.value, goal, getConverter(goal.currency), today.value, {
            months: GOAL_VALUE_HISTORY_MONTHS,
            excludeAccountIds: excludeAccountIds.value
        });
    }

    function buildGoalView(goal: Goal): GoalView {
        const series = getGoalSeries(goal);
        let current = 0;

        if (goal.type === GoalType.MonthlySaving) {
            const lastItem = series[series.length - 1];
            current = lastItem ? lastItem.value : 0;
        } else {
            current = getGoalCurrentValue(goal);
        }

        return {
            goal: goal,
            progress: computeGoalStatus(goal, current, series, today.value),
            series: series,
            accountMissing: isAccountMissing(goal),
            accountName: getAccountName(goal)
        };
    }

    // change of an account balance or total assets goal since the end of last month
    function getChangeThisMonth(view: GoalView): number | null {
        const lastComplete = [...view.series].reverse().find(item => item.complete);
        return lastComplete ? view.progress.current - lastComplete.value : null;
    }

    function loadAssetTrends(force: boolean): Promise<unknown> {
        if (!force && assetTrends.value) {
            return Promise.resolve();
        }

        const firstYearMonth = getGoalSeriesYearMonths(today.value, GOAL_VALUE_HISTORY_MONTHS)[0] as number;

        return services.getTransactionStatisticsAssetTrends({
            startTime: getYearMonthFirstUnixTime({ year: Math.floor(firstYearMonth / 100), month1base: firstYearMonth % 100 }),
            endTime: getCurrentUnixTime()
        }).then(response => {
            const data = response.data;

            if (!data || !data.success || !data.result) {
                throw { message: 'Unable to retrieve transaction statistics' };
            }

            assetTrends.value = data.result;
        });
    }

    function loadSavingTrends(force: boolean): Promise<unknown> {
        if (!force && savingTrends.value) {
            return Promise.resolve();
        }

        const yearMonths = getGoalSeriesYearMonths(today.value, GOAL_SAVING_HISTORY_MONTHS);

        return services.getTransactionStatisticsTrends({
            startYearMonth: getTextualYearMonth(yearMonths[0] as number),
            endYearMonth: getTextualYearMonth(yearMonths[yearMonths.length - 1] as number),
            tagFilter: '',
            keyword: '',
            matchMode: KeywordMatchMode.Default.type,
            useTransactionTimezone: settingsStore.appSettings.statistics.defaultTimezoneType === TimezoneTypeForStatistics.TransactionTimezone.type
        }).then(response => {
            const data = response.data;

            if (!data || !data.success || !data.result) {
                throw { message: 'Unable to retrieve transaction statistics' };
            }

            savingTrends.value = data.result;
        });
    }

    // loads only the statistics the given goal types need
    function loadTrendsForTypes(types: GoalType[], force: boolean): Promise<unknown> {
        const promises: Promise<unknown>[] = [];

        if (types.includes(GoalType.AccountBalance) || types.includes(GoalType.TotalAssets)) {
            promises.push(loadAssetTrends(force));
        }

        if (types.includes(GoalType.MonthlySaving)) {
            promises.push(loadSavingTrends(force));
        }

        return Promise.all(promises);
    }

    function loadBaseData(force: boolean): Promise<unknown> {
        return Promise.all([
            accountsStore.loadAllAccounts({ force: force }).catch(error => {
                // a forced reload rejects when the account list has not changed
                if (!error?.isUpToDate) {
                    throw error;
                }
            }),
            transactionCategoriesStore.loadAllCategories({ force: false }),
            goalsStore.loadAllGoals({ force: force })
        ]);
    }

    // loads accounts, categories, goals and the statistics the goals need
    function reload(force: boolean): Promise<unknown> {
        loading.value = true;
        today.value = getTodayYearMonthDay();

        return loadBaseData(force)
            .then(() => loadTrendsForTypes(goalsStore.allGoals.map(goal => goal.type), force))
            .then(result => {
                loading.value = false;
                return result;
            }).catch(error => {
                loading.value = false;
                throw error;
            });
    }

    return {
        // states
        today,
        loading,
        assetTrends,
        savingTrends,
        // computed states
        defaultCurrency,
        excludeAccountIds,
        allAccountsMap,
        // functions
        getConverter,
        getAccountName,
        getGoalCurrentValue,
        getGoalSeries,
        buildGoalView,
        getChangeThisMonth,
        loadTrendsForTypes,
        loadBaseData,
        reload
    };
}
