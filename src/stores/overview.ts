import { ref, computed } from 'vue';
import { defineStore } from 'pinia';

import { useSettingsStore } from './setting.ts';
import { useUserStore } from './user.ts';
import { useAccountsStore } from './account.ts';
import { useTransactionCategoriesStore } from './transactionCategory.ts';
import { type TransactionTotalAmount, type TransactionDailyTotalAmounts, useTransactionsStore } from './transaction.ts';
import { useTransactionTemplatesStore } from './transactionTemplate.ts';
import { useExchangeRatesStore } from './exchangeRates.ts';

import { itemAndIndex, entries, keys } from '@/core/base.ts';
import { type StartEndTime, type WritableStartEndTime, DateRange} from '@/core/datetime.ts';
import { TimezoneTypeForStatistics } from '@/core/timezone.ts';
import { KeywordMatchMode } from '@/core/text.ts';
import { TransactionType } from '@/core/transaction.ts';
import { ScheduledTransactionStatus } from '@/core/template.ts';
import type { OverviewRecentTransactionsQuery } from '@/core/overview_layout.ts';

import { KnownErrorCode } from '@/consts/api.ts';

import {
    type TransactionInfoResponse,
    type TransactionAmountsRequestType,
    type TransactionAmountsRequestParams,
    type TransactionInfoPageWrapperResponse,
    type TransactionUnreconciledCountItem,
    type TransactionStatisticResponse,
    type TransactionStatisticAssetTrendsResponseItem,
    type TransactionAmountsResponse,
    type TransactionDailyAmountsResponseItem,
    type TransactionOverviewData,
    ALL_TRANSACTION_AMOUNTS_REQUEST_TYPE,
    LATEST_12MONTHS_TRANSACTION_AMOUNTS_REQUEST_TYPES
} from '@/models/transaction.ts';
import type {
    TransactionTemplate,
    ScheduledTransactionOccurrenceResponse
} from '@/models/transaction_template.ts';

import {
    isDefined,
    isNumber,
    isEquals,
    isObjectEmpty,
    normalizeInteger,
    getObjectOwnFieldCount,
    objectFieldWithValueToArrayItem,
    objectValueToArrayItem
} from '@/lib/common.ts';
import {
    BIG_DECIMAL_ZERO,
    parseBigDecimal
} from '@/lib/numeral.ts';
import {
    parseDateTimeFromUnixTime,
    getUnixTimeBeforeUnixTime,
    getUnixTimeAfterUnixTime,
    getTodayFirstUnixTime,
    getTodayLastUnixTime,
    getThisWeekFirstUnixTime,
    getThisWeekLastUnixTime,
    getThisMonthFirstUnixTime,
    getThisMonthLastUnixTime,
    getThisYearFirstUnixTime,
    getThisYearLastUnixTime
} from '@/lib/datetime.ts';

import { getFinalAccountIdsByFilteredAccountIds } from '@/lib/account.ts';
import { getFinalCategoryIdsByFilteredCategoryIds } from '@/lib/category.ts';
import services, { type ApiResponsePromise } from '@/lib/services.ts';
import logger from '@/lib/logger.ts';

interface TransactionDataRange extends Record<TransactionAmountsRequestType, WritableStartEndTime> {
    today: {
        startTime: number;
        endTime: number;
    };
    thisWeek: {
        startTime: number;
        endTime: number;
    };
    thisMonth: {
        startTime: number;
        endTime: number;
    };
    thisYear: {
        startTime: number;
        endTime: number;
    };
    lastMonth: {
        startTime: number;
        endTime: number;
    };
    monthBeforeLastMonth: {
        startTime: number;
        endTime: number;
    };
    monthBeforeLast2Months: {
        startTime: number;
        endTime: number;
    };
    monthBeforeLast3Months: {
        startTime: number;
        endTime: number;
    };
    monthBeforeLast4Months: {
        startTime: number;
        endTime: number;
    };
    monthBeforeLast5Months: {
        startTime: number;
        endTime: number;
    };
    monthBeforeLast6Months: {
        startTime: number;
        endTime: number;
    };
    monthBeforeLast7Months: {
        startTime: number;
        endTime: number;
    };
    monthBeforeLast8Months: {
        startTime: number;
        endTime: number;
    };
    monthBeforeLast9Months: {
        startTime: number;
        endTime: number;
    };
    monthBeforeLast10Months: {
        startTime: number;
        endTime: number;
    };
}

interface TransactionOverviewOptions {
    loadedMonths: number;
}

export const useOverviewStore = defineStore('overview', () => {
    const settingsStore = useSettingsStore();
    const userStore = useUserStore();
    const accountsStore = useAccountsStore();
    const transactionCategoriesStore = useTransactionCategoriesStore();
    const transactionsStore = useTransactionsStore();
    const transactionTemplatesStore = useTransactionTemplatesStore();
    const exchangeRatesStore = useExchangeRatesStore();

    const transactionDataRange = ref<TransactionDataRange>(getTransactionDateRange());

    const transactionOverviewOptions = ref<TransactionOverviewOptions>({
        loadedMonths: 1
    });

    const transactionOverviewData = ref<TransactionAmountsResponse>({});
    const transactionOverviewStateInvalid = ref<boolean>(true);
    const transactionUnreconciledCounts = ref<TransactionUnreconciledCountItem[]>([]);
    const transactionUnreconciledCountsStateInvalid = ref<boolean>(true);
    const transactionUnreconciledCountsAccountIds = ref<string[]>([]);
    const transactionCategoryStatisticsData = ref<Record<number, TransactionStatisticResponse>>({});
    const transactionCategoryStatisticsStateInvalid = ref<Record<number, boolean>>({});
    const transactionAssetTrendsData = ref<TransactionStatisticAssetTrendsResponseItem[]>([]);
    const transactionAssetTrendsStateInvalid = ref<boolean>(true);
    const recentTransactions = ref<Record<string, TransactionInfoResponse[]>>({});
    const recentTransactionsStateInvalid = ref<Record<string, boolean>>({});
    const currentMonthTransactions = ref<TransactionInfoResponse[]>([]);
    const currentMonthTransactionInflowOutflowDailyTotalAmounts = ref<Record<string, TransactionTotalAmount>>({});
    const currentMonthTransactionIncomeExpenseDailyTotalAmounts = ref<Record<string, TransactionTotalAmount>>({});
    const currentMonthTransactionsStateInvalid = ref<boolean>(true);
    const transactionDailyAmountsData = ref<TransactionDailyAmountsResponseItem[]>([]);
    const transactionDailyAmountsStateInvalid = ref<boolean>(true);
    const currentMonthScheduledTransactions = ref<TransactionTemplate[]>([]);
    const currentMonthScheduledTransactionOccurrences = ref<ScheduledTransactionOccurrenceResponse[]>([]);

    const transactionOverview = computed<TransactionOverviewData>(() => {
        const overviewData = transactionOverviewData.value;

        if (!overviewData || !overviewData.thisMonth) {
            return {
                thisMonth: {
                    valid: false,
                    incomeAmount: BIG_DECIMAL_ZERO,
                    expenseAmount: BIG_DECIMAL_ZERO,
                    incompleteIncomeAmount: false,
                    incompleteExpenseAmount: false
                }
            } as TransactionOverviewData;
        }

        const finalOverviewData: TransactionOverviewData = {};
        const defaultCurrency = userStore.currentUserDefaultCurrency;

        ALL_TRANSACTION_AMOUNTS_REQUEST_TYPE.forEach(field => {
            const item = overviewData[field];

            if (!item) {
                return;
            }

            let totalIncomeAmount = BIG_DECIMAL_ZERO;
            let totalExpenseAmount = BIG_DECIMAL_ZERO;
            let hasUnCalculatedTotalIncome = false;
            let hasUnCalculatedTotalExpense = false;

            if (item.amounts) {
                for (const amount of item.amounts) {
                    if (amount.currency !== defaultCurrency) {
                        const incomeAmount = exchangeRatesStore.getExchangedAmount(parseBigDecimal(amount.incomeAmount), amount.currency, defaultCurrency);
                        const expenseAmount = exchangeRatesStore.getExchangedAmount(parseBigDecimal(amount.expenseAmount), amount.currency, defaultCurrency);

                        if (incomeAmount) {
                            totalIncomeAmount = totalIncomeAmount.add(incomeAmount.truncate());
                        } else {
                            hasUnCalculatedTotalIncome = true;
                        }

                        if (expenseAmount) {
                            totalExpenseAmount = totalExpenseAmount.add(expenseAmount.truncate());
                        } else {
                            hasUnCalculatedTotalExpense = true;
                        }
                    } else {
                        totalIncomeAmount = totalIncomeAmount.add(parseBigDecimal(amount.incomeAmount));
                        totalExpenseAmount = totalExpenseAmount.add(parseBigDecimal(amount.expenseAmount));
                    }
                }
            }

            finalOverviewData[field] = {
                valid: true,
                incomeAmount: totalIncomeAmount,
                expenseAmount: totalExpenseAmount,
                incompleteIncomeAmount: hasUnCalculatedTotalIncome,
                incompleteExpenseAmount: hasUnCalculatedTotalExpense,
                amounts: item.amounts || []
            };
        });

        return finalOverviewData;
    });

    function getTransactionDateRange(): TransactionDataRange {
        const dateRange: TransactionDataRange = {
            today: { startTime: 0, endTime: 0 },
            thisWeek: { startTime: 0, endTime: 0 },
            thisMonth: { startTime: 0, endTime: 0 },
            thisYear: { startTime: 0, endTime: 0 },
            lastMonth: { startTime: 0, endTime: 0 },
            monthBeforeLastMonth: { startTime: 0, endTime: 0 },
            monthBeforeLast2Months: { startTime: 0, endTime: 0 },
            monthBeforeLast3Months: { startTime: 0, endTime: 0 },
            monthBeforeLast4Months: { startTime: 0, endTime: 0 },
            monthBeforeLast5Months: { startTime: 0, endTime: 0 },
            monthBeforeLast6Months: { startTime: 0, endTime: 0 },
            monthBeforeLast7Months: { startTime: 0, endTime: 0 },
            monthBeforeLast8Months: { startTime: 0, endTime: 0 },
            monthBeforeLast9Months: { startTime: 0, endTime: 0 },
            monthBeforeLast10Months: { startTime: 0, endTime: 0 }
        };

        initTransactionDateRange(dateRange);
        return dateRange;
    }

    function getRecentTransactionsQueryCacheKey(query: OverviewRecentTransactionsQuery): string {
        const normalizedQuery = {...query, count: 0 };
        return JSON.stringify(normalizedQuery);
    }

    function initTransactionDateRange(dateRange: TransactionDataRange): void {
        dateRange.today.startTime = getTodayFirstUnixTime();
        dateRange.today.endTime = getTodayLastUnixTime();

        dateRange.thisWeek.startTime = getThisWeekFirstUnixTime(userStore.currentUserFirstDayOfWeek);
        dateRange.thisWeek.endTime = getThisWeekLastUnixTime(userStore.currentUserFirstDayOfWeek);

        dateRange.thisMonth.startTime = getThisMonthFirstUnixTime();
        dateRange.thisMonth.endTime = getThisMonthLastUnixTime();

        dateRange.thisYear.startTime = getThisYearFirstUnixTime();
        dateRange.thisYear.endTime = getThisYearLastUnixTime();

        dateRange.lastMonth.startTime = getUnixTimeBeforeUnixTime(getThisMonthFirstUnixTime(), 1, 'months');
        dateRange.lastMonth.endTime = getUnixTimeBeforeUnixTime(getThisMonthFirstUnixTime(), 1, 'seconds');

        dateRange.monthBeforeLastMonth.startTime = getUnixTimeBeforeUnixTime(dateRange.lastMonth.startTime, 1, 'months');
        dateRange.monthBeforeLastMonth.endTime = getUnixTimeBeforeUnixTime(dateRange.lastMonth.startTime, 1, 'seconds');

        dateRange.monthBeforeLast2Months.startTime = getUnixTimeBeforeUnixTime(dateRange.monthBeforeLastMonth.startTime, 1, 'months');
        dateRange.monthBeforeLast2Months.endTime = getUnixTimeBeforeUnixTime(dateRange.monthBeforeLastMonth.startTime, 1, 'seconds');

        for (let i = 3; i <= 10; i++) {
            dateRange[`monthBeforeLast${i}Months` as TransactionAmountsRequestType].startTime = getUnixTimeBeforeUnixTime(dateRange[`monthBeforeLast${i - 1}Months` as TransactionAmountsRequestType].startTime, 1, 'months');
            dateRange[`monthBeforeLast${i}Months` as TransactionAmountsRequestType].endTime = getUnixTimeBeforeUnixTime(dateRange[`monthBeforeLast${i - 1}Months` as TransactionAmountsRequestType].startTime, 1, 'seconds');
        }
    }

    function updateTransactionDateRange(): void {
        initTransactionDateRange(transactionDataRange.value);
    }

    function updateTransactionOverviewInvalidState(invalidState: boolean): void {
        transactionOverviewStateInvalid.value = invalidState;
        transactionUnreconciledCountsStateInvalid.value = invalidState;

        for (const dateType of keys(transactionCategoryStatisticsData.value)) {
            transactionCategoryStatisticsStateInvalid.value[parseInt(dateType)] = invalidState;
        }

        transactionAssetTrendsStateInvalid.value = invalidState;

        for (const query of keys(recentTransactions.value)) {
            recentTransactionsStateInvalid.value[query] = invalidState;
        }

        currentMonthTransactionsStateInvalid.value = invalidState;
        transactionDailyAmountsStateInvalid.value = invalidState;
    }

    function resetTransactionOverview(): void {
        updateTransactionDateRange();
        transactionOverviewOptions.value.loadedMonths = 1;
        transactionOverviewData.value = {};
        transactionOverviewStateInvalid.value = true;
        transactionUnreconciledCounts.value = [];
        transactionUnreconciledCountsStateInvalid.value = true;
        transactionUnreconciledCountsAccountIds.value = [];
        transactionCategoryStatisticsData.value = {};
        transactionCategoryStatisticsStateInvalid.value = {};
        transactionAssetTrendsData.value = [];
        transactionAssetTrendsStateInvalid.value = true;
        recentTransactions.value = {};
        recentTransactionsStateInvalid.value = {};
        currentMonthTransactions.value = [];
        currentMonthTransactionInflowOutflowDailyTotalAmounts.value = {};
        currentMonthTransactionIncomeExpenseDailyTotalAmounts.value = {};
        currentMonthTransactionsStateInvalid.value = true;
        transactionDailyAmountsData.value = [];
        transactionDailyAmountsStateInvalid.value = true;
        currentMonthScheduledTransactions.value = [];
        currentMonthScheduledTransactionOccurrences.value = [];
    }

    function loadTransactionOverview({ force, months }: { force: boolean, months?: number }): Promise<TransactionAmountsResponse> {
        const requestedMonths: number = normalizeInteger(months, 1, 1, 12);
        let dateChanged: boolean = false;
        let rangeChanged: boolean = false;

        if (transactionDataRange.value.today.startTime !== getTodayFirstUnixTime()
            || transactionDataRange.value.thisWeek.startTime !== getThisWeekFirstUnixTime(userStore.currentUserFirstDayOfWeek)) {
            dateChanged = true;
            updateTransactionDateRange();
        }

        if (requestedMonths > transactionOverviewOptions.value.loadedMonths) {
            rangeChanged = true;
        }

        if (!dateChanged && !rangeChanged && !force && !transactionOverviewStateInvalid.value) {
            return new Promise((resolve) => {
                resolve(transactionOverviewData.value);
            });
        }

        const requestParams: TransactionAmountsRequestParams = {
            useTransactionTimezone: settingsStore.appSettings.timezoneUsedForStatisticsInHomePage === TimezoneTypeForStatistics.TransactionTimezone.type,
            today: transactionDataRange.value.today,
            thisWeek: transactionDataRange.value.thisWeek,
            thisMonth: transactionDataRange.value.thisMonth,
            thisYear: transactionDataRange.value.thisYear
        };

        const requestedMonthTypes: TransactionAmountsRequestType[] = LATEST_12MONTHS_TRANSACTION_AMOUNTS_REQUEST_TYPES.slice(-requestedMonths, -1);

        for (const requestType of requestedMonthTypes) {
            requestParams[requestType] = transactionDataRange.value[requestType];
        }

        const excludeAccountIds: string[] = objectFieldWithValueToArrayItem(settingsStore.appSettings.overviewAccountFilterInHomePage, true);
        const excludeCategoryIds: string[] = objectFieldWithValueToArrayItem(settingsStore.appSettings.overviewTransactionCategoryFilterInHomePage, true);
        const tagFilter: string = settingsStore.appSettings.overviewTransactionTagFilterInHomePage;

        return new Promise((resolve, reject) => {
            services.getTransactionAmounts(requestParams, excludeAccountIds, excludeCategoryIds, tagFilter).then(response => {
                const data = response.data;

                if (!data || !data.success || !data.result) {
                    reject({ message: 'Unable to retrieve transaction overview' });
                    return;
                }

                if (transactionOverviewStateInvalid.value) {
                    transactionOverviewStateInvalid.value = false;
                }

                if (force && data.result && isEquals(transactionOverviewData.value, data.result)) {
                    reject({ message: 'Data is up to date', isUpToDate: true });
                    return;
                }

                transactionOverviewData.value = data.result;
                transactionOverviewOptions.value.loadedMonths = requestedMonths;

                resolve(data.result);
            }).catch(error => {
                if (force) {
                    logger.error('failed to force load transaction overview', error);
                } else {
                    logger.error('failed to load transaction overview', error);
                }

                if (error.response && error.response.data && error.response.data.errorMessage) {
                    reject({ error: error.response.data });
                } else if (!error.processed) {
                    reject({ message: 'Unable to retrieve transaction overview' });
                } else {
                    reject(error);
                }
            });
        });
    }

    function loadTransactionUnreconciledCounts({ force, accountIds }: { force: boolean, accountIds: string[] }): Promise<TransactionUnreconciledCountItem[]> {
        const requestedAccountIds = [...accountIds].sort();
        const accountIdsChanged = !isEquals(transactionUnreconciledCountsAccountIds.value, requestedAccountIds);

        if (!accountIdsChanged && !force && !transactionUnreconciledCountsStateInvalid.value) {
            return Promise.resolve(transactionUnreconciledCounts.value);
        }

        return new Promise((resolve, reject) => {
            services.getUnreconciledTransactionCounts({
                accountIds: requestedAccountIds
            }).then(response => {
                const data = response.data;

                if (!data || !data.success || !data.result || !data.result.items) {
                    reject({ message: 'Unable to retrieve unreconciled transaction counts' });
                    return;
                }

                if (transactionUnreconciledCountsStateInvalid.value) {
                    transactionUnreconciledCountsStateInvalid.value = false;
                }

                transactionUnreconciledCountsAccountIds.value = requestedAccountIds;

                if (!accountIdsChanged && force && data.result && isEquals(transactionUnreconciledCounts.value, data.result.items)) {
                    reject({ message: 'Data is up to date', isUpToDate: true });
                    return;
                }

                transactionUnreconciledCounts.value = data.result.items;

                resolve(data.result.items);
            }).catch(error => {
                logger.error('failed to retrieve unreconciled transaction counts', error);

                if (error.response && error.response.data && error.response.data.errorCode === KnownErrorCode.UserLastReconciledTimeNotEnabled) {
                    transactionUnreconciledCounts.value = [];
                    transactionUnreconciledCountsAccountIds.value = requestedAccountIds;
                    transactionUnreconciledCountsStateInvalid.value = false;
                    resolve([]);
                } else if (error.response && error.response.data && error.response.data.errorMessage) {
                    reject({ error: error.response.data });
                } else if (!error.processed) {
                    reject({ message: 'Unable to retrieve unreconciled transaction counts' });
                } else {
                    reject(error);
                }
            });
        });
    }

    function loadTransactionCategoryStatistics({ force, dateType }: { force: boolean, dateType: number }): Promise<TransactionStatisticResponse> {
        if (transactionDataRange.value.today.startTime !== getTodayFirstUnixTime()) {
            updateTransactionDateRange();
            transactionCategoryStatisticsData.value = {};
            transactionCategoryStatisticsStateInvalid.value = {};
        }

        if (!force && !transactionCategoryStatisticsStateInvalid.value[dateType] && transactionCategoryStatisticsData.value[dateType]) {
            return Promise.resolve(transactionCategoryStatisticsData.value[dateType]);
        }

        let requestDateRange: StartEndTime | null = null;

        if (dateType === DateRange.ThisMonth.type) {
            requestDateRange = transactionDataRange.value.thisMonth;
        } else if (dateType === DateRange.ThisYear.type) {
            requestDateRange = transactionDataRange.value.thisYear;
        }

        if (!requestDateRange) {
            return Promise.reject({ message: 'Invalid date range' });
        }

        return new Promise((resolve, reject) => {
            services.getTransactionStatistics({
                startTime: requestDateRange.startTime,
                endTime: requestDateRange.endTime,
                tagFilter: settingsStore.appSettings.overviewTransactionTagFilterInHomePage,
                keyword: '',
                matchMode: KeywordMatchMode.Default.type,
                useTransactionTimezone: settingsStore.appSettings.timezoneUsedForStatisticsInHomePage === TimezoneTypeForStatistics.TransactionTimezone.type
            }).then(response => {
                const data = response.data;

                if (!data || !data.success || !data.result) {
                    reject({ message: 'Unable to retrieve transaction statistics' });
                    return;
                }

                if (transactionCategoryStatisticsStateInvalid.value[dateType]) {
                    transactionCategoryStatisticsStateInvalid.value[dateType] = false;
                }

                if (force && data.result && isEquals(transactionCategoryStatisticsData.value[dateType], data.result)) {
                    reject({ message: 'Data is up to date', isUpToDate: true });
                    return;
                }

                transactionCategoryStatisticsData.value[dateType] = data.result;

                resolve(data.result);
            }).catch(error => {
                logger.error('failed to retrieve transaction statistics', error);

                if (error.response && error.response.data && error.response.data.errorMessage) {
                    reject({ error: error.response.data });
                } else if (!error.processed) {
                    reject({ message: 'Unable to retrieve transaction statistics' });
                } else {
                    reject(error);
                }
            });
        });
    }

    function loadTransactionAssetTrends({ force, months }: { force: boolean, months: number }): Promise<TransactionStatisticAssetTrendsResponseItem[]> {
        if (!force && !transactionAssetTrendsStateInvalid.value) {
            return Promise.resolve(transactionAssetTrendsData.value);
        }

        const endTime = transactionDataRange.value.thisMonth.endTime;
        const startTime = getUnixTimeBeforeUnixTime(transactionDataRange.value.thisMonth.startTime, Math.max(1, months) - 1, 'months');

        return new Promise((resolve, reject) => {
            services.getTransactionStatisticsAssetTrends({
                startTime: startTime,
                endTime: endTime
            }).then(response => {
                const data = response.data;

                if (!data || !data.success || !data.result) {
                    reject({ message: 'Unable to retrieve transaction statistics' });
                    return;
                }

                if (transactionAssetTrendsStateInvalid.value) {
                    transactionAssetTrendsStateInvalid.value = false;
                }

                if (force && data.result && isEquals(transactionAssetTrendsData.value, data.result)) {
                    reject({ message: 'Data is up to date', isUpToDate: true });
                    return;
                }

                transactionAssetTrendsData.value = data.result;

                resolve(data.result);
            }).catch(error => {
                logger.error('failed to retrieve transaction statistics', error);

                if (error.response && error.response.data && error.response.data.errorMessage) {
                    reject({ error: error.response.data });
                } else if (!error.processed) {
                    reject({ message: 'Unable to retrieve transaction statistics' });
                } else {
                    reject(error);
                }
            });
        });
    }

    function loadRecentTransactions({ force, queries }: { force: boolean, queries: Record<string, OverviewRecentTransactionsQuery> }): Promise<Record<string, TransactionInfoResponse[]>> {
        const widetIdCacheKeyMap: Record<string, string> = {};
        const cacheKeyQueryMap: Record<string, OverviewRecentTransactionsQuery> = {};

        for (const [widgetId, query] of entries(queries)) {
            const cacheKey = getRecentTransactionsQueryCacheKey(query);
            widetIdCacheKeyMap[widgetId] = cacheKey;

            const existsQuery = cacheKeyQueryMap[cacheKey];

            if (!existsQuery || existsQuery.count < query.count) {
                cacheKeyQueryMap[cacheKey] = query;
            }
        }

        const result: Record<string, TransactionInfoResponse[]> = {};
        let missedCacheKeyQueryMap: Record<string, OverviewRecentTransactionsQuery> = {};

        if (!force) {
            for (const [widgetId, query] of entries(queries)) {
                const cacheKey = widetIdCacheKeyMap[widgetId];

                if (!cacheKey) {
                    continue;
                }

                const cachedTransactions = recentTransactions.value[cacheKey];

                if (cachedTransactions && cachedTransactions.length >= query.count && !recentTransactionsStateInvalid.value[cacheKey]) {
                    result[widgetId] = cachedTransactions;
                } else {
                    missedCacheKeyQueryMap[cacheKey] = cacheKeyQueryMap[cacheKey] ?? query;
                }
            }
        } else {
            missedCacheKeyQueryMap = cacheKeyQueryMap;
        }

        if (getObjectOwnFieldCount(missedCacheKeyQueryMap) < 1) {
            return Promise.resolve(result);
        }

        const promises: ApiResponsePromise<TransactionInfoPageWrapperResponse>[] = [];
        const missedQueries: OverviewRecentTransactionsQuery[] = objectValueToArrayItem(missedCacheKeyQueryMap);

        return new Promise((resolve, reject) => {
            for (const query of missedQueries) {
                promises.push(services.getTransactions({
                    maxTime: 0,
                    minTime: 0,
                    count: query.count,
                    page: 1,
                    withCount: false,
                    withPictures: false,
                    mustHavePictures: false,
                    type: 0,
                    categoryIds: query.categoryIds.join(','),
                    accountIds: query.accountIds.join(','),
                    tagFilter: query.tagFilter,
                    amountFilter: query.amountFilter,
                    keyword: query.keyword,
                    matchMode: KeywordMatchMode.Default.type
                }));
            }

            Promise.all(promises).then(responses => {
                let hasError = false;

                for (const [response, index] of itemAndIndex(responses)) {
                    const query = missedQueries[index];

                    if (!query) {
                        continue;
                    }

                    const cacheKey = getRecentTransactionsQueryCacheKey(query);
                    const data = response.data;

                    if (!data || !data.success || !data.result) {
                        hasError = true;
                        continue;
                    }

                    if (recentTransactionsStateInvalid.value[cacheKey]) {
                        recentTransactionsStateInvalid.value[cacheKey] = false;
                    }

                    recentTransactions.value[cacheKey] = data.result.items;
                }

                if (hasError) {
                    reject({ message: 'Unable to retrieve transaction list' });
                    return;
                }

                for (const [widgetId, query] of entries(queries)) {
                    const cacheKey = widetIdCacheKeyMap[widgetId];

                    if (!cacheKey) {
                        continue;
                    }

                    const cachedTransactions = recentTransactions.value[cacheKey];

                    if (cachedTransactions && cachedTransactions.length >= query.count) {
                        result[widgetId] = cachedTransactions;
                    }
                }

                resolve(result);
            }).catch(error => {
                logger.error('failed to retrieve transaction list', error);

                if (error.response && error.response.data && error.response.data.errorMessage) {
                    reject({ error: error.response.data });
                } else if (!error.processed) {
                    reject({ message: 'Unable to retrieve transaction list' });
                } else {
                    reject(error);
                }
            });
        });
    }

    function loadCurrentMonthTransactions({ force }: { force: boolean }): Promise<TransactionDailyTotalAmounts> {
        if (transactionDataRange.value.today.startTime !== getTodayFirstUnixTime()) {
            updateTransactionDateRange();
            currentMonthTransactions.value = [];
            currentMonthTransactionInflowOutflowDailyTotalAmounts.value = {};
            currentMonthTransactionIncomeExpenseDailyTotalAmounts.value = {};
            currentMonthTransactionsStateInvalid.value = true;
        }

        if (!force && !currentMonthTransactionsStateInvalid.value) {
            return Promise.resolve({
                inflowOutflowDailyTotalAmounts: currentMonthTransactionInflowOutflowDailyTotalAmounts.value,
                incomeExpenseDailyTotalAmounts: currentMonthTransactionIncomeExpenseDailyTotalAmounts.value
            });
        }

        return new Promise((resolve, reject) => {
            Promise.all([
                accountsStore.loadAllAccounts({ force: false }),
                transactionCategoriesStore.loadAllCategories({ force: false })
            ]).then(() => {
                const currentMonth = parseDateTimeFromUnixTime(transactionDataRange.value.thisMonth.startTime);
                let accountIds = '';
                let categoryIds = '';

                if (!isObjectEmpty(settingsStore.appSettings.overviewAccountFilterInHomePage)) {
                    accountIds = getFinalAccountIdsByFilteredAccountIds(accountsStore.allAccountsMap, settingsStore.appSettings.overviewAccountFilterInHomePage);
                }

                if (!isObjectEmpty(settingsStore.appSettings.overviewTransactionCategoryFilterInHomePage)) {
                    categoryIds = getFinalCategoryIdsByFilteredCategoryIds(transactionCategoriesStore.allTransactionCategoriesMap, settingsStore.appSettings.overviewTransactionCategoryFilterInHomePage);
                }

                services.getAllTransactionsByMonth({
                    year: currentMonth.getGregorianCalendarYear(),
                    month: currentMonth.getGregorianCalendarMonth(),
                    type: 0,
                    categoryIds: categoryIds,
                    accountIds: accountIds,
                    tagFilter: settingsStore.appSettings.overviewTransactionTagFilterInHomePage,
                    amountFilter: '',
                    keyword: '',
                    matchMode: KeywordMatchMode.Default.type,
                    mustHavePictures: false,
                    withPictures: false
                }).then(response => {
                    const data = response.data;

                    if (!data || !data.success || !data.result) {
                        reject({ message: 'Unable to retrieve transaction list' });
                        return;
                    }

                    if (currentMonthTransactionsStateInvalid.value) {
                        currentMonthTransactionsStateInvalid.value = false;
                    }

                    if (force && data.result && isEquals(currentMonthTransactions.value, data.result.items)) {
                        reject({ message: 'Data is up to date', isUpToDate: true });
                        return;
                    }

                    currentMonthTransactions.value = data.result.items;

                    const dailyTotalAmounts = transactionsStore.getCurrentMonthTransactionDailyTotalAmounts(currentMonthTransactions.value, accountIds);
                    currentMonthTransactionInflowOutflowDailyTotalAmounts.value = dailyTotalAmounts.inflowOutflowDailyTotalAmounts;
                    currentMonthTransactionIncomeExpenseDailyTotalAmounts.value = dailyTotalAmounts.incomeExpenseDailyTotalAmounts;

                    resolve(dailyTotalAmounts);
                }).catch(error => {
                    logger.error('failed to retrieve transaction list', error);

                    if (error.response && error.response.data && error.response.data.errorMessage) {
                        reject({ error: error.response.data });
                    } else if (!error.processed) {
                        reject({ message: 'Unable to retrieve transaction list' });
                    } else {
                        reject(error);
                    }
                });
            }).catch(error => {
                logger.error('failed to load accounts or categories', error);
                reject(error);
            });
        });
    }

    function loadTransactionDailyAmounts({ force, months }: { force: boolean, months: number }): Promise<TransactionDailyAmountsResponseItem[]> {
        if (transactionDataRange.value.today.startTime !== getTodayFirstUnixTime()) {
            updateTransactionDateRange();
            transactionDailyAmountsData.value = [];
            transactionDailyAmountsStateInvalid.value = true;
        }

        if (!force && !transactionDailyAmountsStateInvalid.value) {
            return Promise.resolve(transactionDailyAmountsData.value);
        }

        const excludeAccountIds = objectFieldWithValueToArrayItem(settingsStore.appSettings.overviewAccountFilterInHomePage, true);
        const excludeCategoryIds = objectFieldWithValueToArrayItem(settingsStore.appSettings.overviewTransactionCategoryFilterInHomePage, true);
        const endTime = transactionDataRange.value.today.endTime;
        const startTime = getUnixTimeAfterUnixTime(getUnixTimeBeforeUnixTime(transactionDataRange.value.today.startTime, Math.max(1, months), 'months'), 1, 'days');

        return new Promise((resolve, reject) => {
            services.getTransactionDailyAmounts({
                startTime: startTime,
                endTime: endTime,
                useTransactionTimezone: settingsStore.appSettings.timezoneUsedForStatisticsInHomePage === TimezoneTypeForStatistics.TransactionTimezone.type,
                excludeAccountIds: excludeAccountIds,
                excludeCategoryIds: excludeCategoryIds,
                tagFilter: settingsStore.appSettings.overviewTransactionTagFilterInHomePage
            }).then(response => {
                const data = response.data;

                if (!data || !data.success || !data.result) {
                    reject({ message: 'Unable to retrieve transaction overview' });
                    return;
                }

                if (transactionDailyAmountsStateInvalid.value) {
                    transactionDailyAmountsStateInvalid.value = false;
                }

                if (force && data.result && isEquals(transactionDailyAmountsData.value, data.result)) {
                    reject({ message: 'Data is up to date', isUpToDate: true });
                    return;
                }

                transactionDailyAmountsData.value = data.result;

                resolve(data.result);
            }).catch(error => {
                logger.error('failed to retrieve transaction overview', error);

                if (error.response && error.response.data && error.response.data.errorMessage) {
                    reject({ error: error.response.data });
                } else if (!error.processed) {
                    reject({ message: 'Unable to retrieve transaction overview' });
                } else {
                    reject(error);
                }
            });
        });
    }

    function loadCurrentMonthScheduledTransactions(): Promise<void> {
        const monthStartDateTime = parseDateTimeFromUnixTime(transactionDataRange.value.thisMonth.startTime);

        return Promise.all([
            transactionTemplatesStore.loadAllScheduledTransactions({ status: ScheduledTransactionStatus.Active }),
            transactionTemplatesStore.loadScheduledTransactionsInMonth({
                year: monthStartDateTime.getGregorianCalendarYear(),
                month: monthStartDateTime.getGregorianCalendarMonth()
            })
        ]).then(result => {
            currentMonthScheduledTransactions.value = result[0];
            currentMonthScheduledTransactionOccurrences.value = result[1];
        }).catch(error => {
            logger.error('failed to load current month scheduled transactions', error);
            throw error;
        });
    }

    function getRecentTransactions(query: OverviewRecentTransactionsQuery): TransactionInfoResponse[] {
        const cacheKey = getRecentTransactionsQueryCacheKey(query);
        return recentTransactions.value[cacheKey] ?? [];
    }

    function getTransactionListPageParams({ type, dateType, minTime, maxTime, categoryIds }: { type?: TransactionType, dateType?: number, minTime?: number, maxTime?: number, categoryIds?: string[] }): string {
        const querys: string[] = [];

        if (isDefined(type)) {
            querys.push('type=' + type);
        }

        if (isDefined(dateType)) {
            querys.push('dateType=' + dateType);

            if (dateType === DateRange.Custom.type) {
                if (isNumber(minTime) && minTime > 0) {
                    querys.push('minTime=' + minTime);
                }

                if (isNumber(maxTime) && maxTime > 0) {
                    querys.push('maxTime=' + maxTime);
                }
            }
        }

        if (categoryIds && categoryIds.length > 0) {
            querys.push('categoryIds=' + categoryIds.join(','));
        } else if (!isObjectEmpty(settingsStore.appSettings.overviewTransactionCategoryFilterInHomePage)) {
            querys.push('categoryIds=' + getFinalCategoryIdsByFilteredCategoryIds(transactionCategoriesStore.allTransactionCategoriesMap, settingsStore.appSettings.overviewTransactionCategoryFilterInHomePage));
        }

        if (!isObjectEmpty(settingsStore.appSettings.overviewAccountFilterInHomePage)) {
            querys.push('accountIds=' + getFinalAccountIdsByFilteredAccountIds(accountsStore.allAccountsMap, settingsStore.appSettings.overviewAccountFilterInHomePage));
        }

        if (settingsStore.appSettings.overviewTransactionTagFilterInHomePage) {
            querys.push('tagFilter=' + encodeURIComponent(settingsStore.appSettings.overviewTransactionTagFilterInHomePage));
        }

        return querys.join('&');
    }

    return {
        // states
        transactionDataRange,
        transactionOverviewOptions,
        transactionOverviewData,
        transactionOverviewStateInvalid,
        transactionUnreconciledCounts,
        transactionCategoryStatisticsData,
        transactionAssetTrendsData,
        recentTransactions,
        currentMonthTransactionInflowOutflowDailyTotalAmounts,
        currentMonthTransactionIncomeExpenseDailyTotalAmounts,
        currentMonthTransactionsStateInvalid,
        currentMonthScheduledTransactions,
        currentMonthScheduledTransactionOccurrences,
        transactionDailyAmountsData,
        // computed states,
        transactionOverview,
        // functions
        updateTransactionOverviewInvalidState,
        resetTransactionOverview,
        loadTransactionOverview,
        loadTransactionUnreconciledCounts,
        loadTransactionCategoryStatistics,
        loadTransactionAssetTrends,
        loadRecentTransactions,
        loadCurrentMonthTransactions,
        loadTransactionDailyAmounts,
        loadCurrentMonthScheduledTransactions,
        getRecentTransactions,
        getTransactionListPageParams
    };
});
