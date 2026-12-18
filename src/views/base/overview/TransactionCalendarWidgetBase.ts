import { ref, computed } from 'vue';

import { useI18n } from '@/locales/helpers.ts';

import { useSettingsStore } from '@/stores/setting.ts';
import { useUserStore } from '@/stores/user.ts';
import type { TransactionTotalAmount } from '@/stores/transaction.ts';
import { useOverviewStore } from '@/stores/overview.ts';

import { DateRange } from '@/core/datetime.ts';
import type { TextualYearMonthDay } from '@/core/datetime.ts';
import { TransactionType, TransactionAmountType } from '@/core/transaction.ts';

import {
    getLocalDatetimeFromUnixTime,
    getSameDateTimeWithBrowserTimezone,
    getCurrentDateTime,
    parseDateTimeFromUnixTime,
    getUnixTimeBeforeUnixTime,
    getUnixTimeAfterUnixTime,
    getValidMonthDayOrCurrentDayShortDate
} from '@/lib/datetime.ts';

export interface CommonTransactionCalendarWidgetProps {
    totalAmountType?: number;
    transactionTypes: number[];
    showAmount: boolean;
}

export function useTransactionCalendarWidgetBase(props: CommonTransactionCalendarWidgetProps) {
    const { parseDateTimeFromDefaultDate } = useI18n();

    const settingsStore = useSettingsStore();
    const userStore = useUserStore();
    const overviewStore = useOverviewStore();

    const showAmountInCalendar = computed<boolean>(() => props.showAmount && settingsStore.appSettings.showAmountInHomePage);
    const defaultCurrency = computed<string>(() => userStore.currentUserDefaultCurrency);

    const showIncome = computed<boolean>(() => props.transactionTypes.includes(TransactionType.Income));
    const showExpense = computed<boolean>(() => props.transactionTypes.includes(TransactionType.Expense));
    const dailyTotalAmounts = computed<Record<string, TransactionTotalAmount>>(() =>
        props.totalAmountType === TransactionAmountType.IncomeAndExpense
        ? overviewStore.currentMonthTransactionIncomeExpenseDailyTotalAmounts
        : overviewStore.currentMonthTransactionInflowOutflowDailyTotalAmounts);

    const currentCalendarDate = ref<TextualYearMonthDay>(getValidMonthDayOrCurrentDayShortDate(overviewStore.transactionDataRange.thisMonth.startTime, getCurrentDateTime().getGregorianCalendarYearDashMonthDashDay()));
    const transactionCalendarMinDate = computed<Date>(() => getLocalDatetimeFromUnixTime(getSameDateTimeWithBrowserTimezone(parseDateTimeFromUnixTime(overviewStore.transactionDataRange.thisMonth.startTime)).getUnixTime()));
    const transactionCalendarMaxDate = computed<Date>(() => getLocalDatetimeFromUnixTime(getSameDateTimeWithBrowserTimezone(parseDateTimeFromUnixTime(overviewStore.transactionDataRange.thisMonth.endTime)).getUnixTime()));

    function getTransactionListUrl(date: TextualYearMonthDay): string {
        const dateTime = parseDateTimeFromDefaultDate(date);

        if (!dateTime) {
            return '';
        }

        const minTime = dateTime.getUnixTime();
        const maxTime = getUnixTimeBeforeUnixTime(getUnixTimeAfterUnixTime(minTime, 1, 'days'), 1, 'seconds');
        const type = props.totalAmountType !== TransactionAmountType.InflowsAndOutflows && props.transactionTypes.length === 1 ? props.transactionTypes[0] as TransactionType : undefined;
        return `/transaction/list?${overviewStore.getTransactionListPageParams({
            type: type,
            dateType: DateRange.Custom.type,
            minTime,
            maxTime
        })}`;
    }

    return {
        // computed states
        currentCalendarDate,
        showAmountInCalendar,
        showIncome,
        showExpense,
        defaultCurrency,
        dailyTotalAmounts,
        transactionCalendarMinDate,
        transactionCalendarMaxDate,
        // functions
        getTransactionListUrl
    };
}
