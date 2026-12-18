import { ref, computed } from 'vue';

import { useI18n } from '@/locales/helpers.ts';
import { getTodayYearMonthDay, useCategoryBudgetDisplay } from '@/views/base/statistics/CategoryBudgetReportBase.ts';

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
import { type GoalInfoResponse, type Goal, GoalType, GoalAssetMode } from '@/models/goal.ts';

import {
    type ExchangeAmountFunction,
    type GoalMonthValue,
    type GoalProgress,
    type GoalRateRange,
    type YearMonthDayValue,
    GoalStatus,
    GOAL_VALUE_HISTORY_MONTHS,
    GOAL_SAVING_HISTORY_MONTHS,
    buildMonthEndValueSeries,
    buildMonthlySavingSeries,
    computeCurrentGoalValue,
    computeGoalStatus,
    getGoalSeriesYearMonths,
    averageMonthlySaving,
    rateRange
} from '@/lib/goal.ts';
import { getTextualYearMonth } from '@/lib/category_budget.ts';
import { parseBigDecimal } from '@/lib/numeral.ts';
import { getCurrentUnixTime, getYearMonthDayDateTime, getYearMonthFirstUnixTime } from '@/lib/datetime.ts';
import services from '@/lib/services.ts';

export interface GoalViewItem {
    readonly goal: Goal;
    readonly account: Account | null; // the account of an account balance goal, null when it was deleted
    readonly series: GoalMonthValue[]; // month-end values (types 0 / 1) or monthly savings (type 2), oldest first
    readonly progress: GoalProgress;
    readonly rateRange: GoalRateRange | null;
    readonly dataReady: boolean; // false while the history of this goal is still loading or failed to load
}

export interface GoalStatusDisplayInfo {
    readonly name: string;
    readonly color: string;
}

const GOAL_STATUS_DISPLAY: Record<GoalStatus, GoalStatusDisplayInfo> = {
    [GoalStatus.Reached]: { name: 'Reached', color: 'success' },
    [GoalStatus.OnTrack]: { name: 'On track', color: 'success' },
    [GoalStatus.Behind]: { name: 'Behind', color: 'warning' },
    [GoalStatus.NoDeadline]: { name: 'No target date', color: 'default' }
};

export function getGoalStatusDisplayInfo(type: GoalType, status: GoalStatus): GoalStatusDisplayInfo {
    if (type === GoalType.MonthlySaving && status === GoalStatus.Reached) {
        return { name: 'Hit this month', color: 'success' };
    }

    return GOAL_STATUS_DISPLAY[status];
}

// Monthly saving goals never finish, so only account balance and total assets goals move to the "Reached" list
export function isGoalCompleted(item: GoalViewItem): boolean {
    return item.goal.type !== GoalType.MonthlySaving && item.progress.reached;
}

export function getGoalTypeName(type: GoalType): string {
    switch (type) {
        case GoalType.AccountBalance:
            return 'Account balance';
        case GoalType.TotalAssets:
            return 'Total assets';
        default:
            return 'Monthly saving';
    }
}

export function getGoalValueName(goal: GoalInfoResponse): string {
    if (goal.type === GoalType.AccountBalance) {
        return 'Balance';
    } else if (goal.type === GoalType.TotalAssets) {
        return goal.assetMode === GoalAssetMode.NetWorth ? 'Net worth' : 'Total assets';
    }

    return 'Saved';
}

export function getGoalSubtitle(goal: GoalInfoResponse, account: Account | null): string {
    if (goal.type === GoalType.AccountBalance) {
        return `Account balance · ${account ? account.name : 'account deleted'}`;
    } else if (goal.type === GoalType.TotalAssets) {
        return goal.assetMode === GoalAssetMode.NetWorth ? 'Net worth · assets minus liabilities' : 'Total assets · all asset accounts';
    }

    return 'Monthly saving · income − expense';
}

export function useGoalDisplay() {
    const {
        formatAmountToLocalizedNumeralsWithCurrency,
        formatPercentToLocalizedNumerals,
        formatDateTimeToLongDate,
        formatDateTimeToGregorianLikeLongYearMonth,
        formatDateTimeToGregorianLikeLongMonth
    } = useI18n();
    const { getMonthShortName } = useCategoryBudgetDisplay();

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

    function formatGoalPercent(percent: number): string {
        return formatPercentToLocalizedNumerals(percent, 0, '<1');
    }

    function formatGoalDay(date: YearMonthDayValue): string {
        return formatDateTimeToLongDate(getYearMonthDayDateTime(date.year, date.month, date.day));
    }

    function formatGoalMonth(date: YearMonthDayValue): string {
        return formatDateTimeToGregorianLikeLongYearMonth(getYearMonthDayDateTime(date.year, date.month, 1));
    }

    function formatGoalYearMonth(yearMonth: number): string {
        return formatDateTimeToGregorianLikeLongYearMonth(getYearMonthDayDateTime(Math.floor(yearMonth / 100), yearMonth % 100, 1));
    }

    function formatGoalMonthName(yearMonth: number): string {
        return formatDateTimeToGregorianLikeLongMonth(getYearMonthDayDateTime(Math.floor(yearMonth / 100), yearMonth % 100, 1));
    }

    return {
        formatGoalAmount,
        formatGoalPercent,
        formatGoalDay,
        formatGoalMonth,
        formatGoalYearMonth,
        formatGoalMonthName,
        getMonthShortName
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
    const loadingHistory = ref<boolean>(false);
    const assetTrends = ref<TransactionStatisticAssetTrendsResponseItem[] | null>(null);
    const savingTrends = ref<TransactionStatisticTrendsResponseItem[] | null>(null);

    const defaultCurrency = computed<string>(() => userStore.currentUserDefaultCurrency);

    function getConvertFunction(currency: string): ExchangeAmountFunction {
        return (amount, fromCurrency) => exchangeRatesStore.getExchangedAmount(amount, fromCurrency, currency);
    }

    function getCurrentValue(goal: GoalInfoResponse): number {
        return computeCurrentGoalValue(goal, accountsStore.allAccountsMap, getConvertFunction(goal.currency), settingsStore.appSettings.totalAmountExcludeAccountIds);
    }

    function buildItem(goal: Goal): GoalViewItem {
        const account = goal.type === GoalType.AccountBalance ? (accountsStore.allAccountsMap[goal.accountId] ?? null) : null;
        const convert = getConvertFunction(goal.currency);
        let series: GoalMonthValue[] = [];
        let currentValue = 0;
        let dataReady = false;

        if (goal.type === GoalType.MonthlySaving) {
            if (savingTrends.value) {
                series = buildMonthlySavingSeries(savingTrends.value, transactionCategoriesStore.allTransactionCategoriesMap, accountsStore.allAccountsMap, goal.currency, convert, today.value, GOAL_SAVING_HISTORY_MONTHS);
                currentValue = series.length ? (series[series.length - 1] as GoalMonthValue).value : 0;
                dataReady = true;
            }
        } else {
            currentValue = getCurrentValue(goal);

            if (assetTrends.value) {
                series = buildMonthEndValueSeries(assetTrends.value, accountsStore.allAccountsMap, goal, convert, today.value, {
                    months: GOAL_VALUE_HISTORY_MONTHS,
                    excludeAccountIds: settingsStore.appSettings.totalAmountExcludeAccountIds
                });
                dataReady = true;
            }
        }

        return {
            goal: goal,
            account: account,
            series: series,
            progress: computeGoalStatus(goal, currentValue, series, today.value),
            rateRange: goal.type === GoalType.MonthlySaving ? null : rateRange(series),
            dataReady: dataReady
        };
    }

    const items = computed<GoalViewItem[]>(() => goalsStore.allGoals.map(goal => buildItem(goal)));
    const activeItems = computed<GoalViewItem[]>(() => items.value.filter(item => !isGoalCompleted(item)));
    const completedItems = computed<GoalViewItem[]>(() => items.value.filter(item => isGoalCompleted(item)));

    // Average saving over the last full months (in the default currency), used as a hint when creating monthly saving goals
    const averageSaving = computed<number | null>(() => {
        if (!savingTrends.value) {
            return null;
        }

        const series = buildMonthlySavingSeries(savingTrends.value, transactionCategoriesStore.allTransactionCategoriesMap, accountsStore.allAccountsMap, defaultCurrency.value, getConvertFunction(defaultCurrency.value), today.value, GOAL_SAVING_HISTORY_MONTHS);
        return averageMonthlySaving(series);
    });

    function loadAssetTrends(): Promise<void> {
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

    function loadSavingTrends(): Promise<void> {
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

    // Loads the history needed by the current goals (asset trends for balance goals, income and expense for saving goals)
    function loadHistory(force: boolean, options?: { savingTrends?: boolean }): Promise<void> {
        const promises: Promise<void>[] = [];
        const needsAssetTrends = goalsStore.allGoals.some(goal => goal.type !== GoalType.MonthlySaving);
        const needsSavingTrends = options?.savingTrends || goalsStore.allGoals.some(goal => goal.type === GoalType.MonthlySaving);

        if (needsAssetTrends && (force || !assetTrends.value)) {
            promises.push(loadAssetTrends());
        }

        if (needsSavingTrends && (force || !savingTrends.value)) {
            promises.push(loadSavingTrends());
        }

        if (!promises.length) {
            return Promise.resolve();
        }

        loadingHistory.value = true;

        return Promise.all(promises).then(() => {
            loadingHistory.value = false;
        }).catch(error => {
            loadingHistory.value = false;
            throw error;
        });
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    function ignoreUpToDate(error: any): void {
        if (error && error.isUpToDate) {
            return;
        }

        throw error;
    }

    function reload(force: boolean): Promise<void> {
        today.value = getTodayYearMonthDay();
        loading.value = true;

        return Promise.all([
            accountsStore.loadAllAccounts({ force: force }).catch(ignoreUpToDate),
            transactionCategoriesStore.loadAllCategories({ force: force }).catch(ignoreUpToDate),
            goalsStore.loadAllGoals({ force: true })
        ]).then(() => {
            loading.value = false;
            return loadHistory(force);
        }).catch(error => {
            loading.value = false;
            throw error;
        });
    }

    return {
        // states
        today,
        loading,
        loadingHistory,
        // computed states
        defaultCurrency,
        items,
        activeItems,
        completedItems,
        averageSaving,
        // functions
        getCurrentValue,
        loadHistory,
        reload
    };
}
