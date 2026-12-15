<template>
    <v-card class="overview-widget scheduled-transaction-calendar-widget" :class="{ disabled: loading }">
        <template #title>
            <overview-widget-header :title="title || tt('Scheduled Transaction Calendar')" :icon="mdiCalendarMonthOutline" />
        </template>

        <v-card-text class="pa-0">
            <scheduled-transaction-calendar week-day-name-type="short"
                                            :class="{ disabled: loading }"
                                            :loading="loading" :show-alternate-date="showAlternateDate"
                                            :max-visible-items="maxVisibleItems"
                                            :model-value="currentYearMonth" :templates="templates" :occurrences="occurrences"
                                            @edit="navigateToScheduleList" @more="navigateToScheduleList" />
        </v-card-text>
    </v-card>
</template>

<script setup lang="ts">
import OverviewWidgetHeader from './OverviewWidgetHeader.vue';
import ScheduledTransactionCalendar from '@/components/common/ScheduledTransactionCalendar.vue';

import { computed } from 'vue';
import { useRouter } from 'vue-router';

import { useI18n } from '@/locales/helpers.ts';

import { useOverviewStore } from '@/stores/overview.ts';

import type { TextualYearMonth } from '@/core/datetime.ts';

import type { TransactionTemplate, ScheduledTransactionOccurrenceResponse } from '@/models/transaction_template.ts';

import { parseDateTimeFromUnixTime } from '@/lib/datetime.ts';

import {
    mdiCalendarMonthOutline
} from '@mdi/js';

const props = defineProps<{
    loading: boolean;
    editing?: boolean;
    title?: string;
    showAlternateDate: boolean;
    maxVisibleItems: number;
}>();

const router = useRouter();

const { tt } = useI18n();

const overviewStore = useOverviewStore();

const currentYearMonth = computed<TextualYearMonth>(() => parseDateTimeFromUnixTime(overviewStore.transactionDataRange.thisMonth.startTime).getGregorianCalendarYearDashMonth());
const templates = computed<TransactionTemplate[]>(() => overviewStore.currentMonthScheduledTransactions);
const occurrences = computed<ScheduledTransactionOccurrenceResponse[]>(() => overviewStore.currentMonthScheduledTransactionOccurrences);

function navigateToScheduleList(): void {
    if (props.loading || props.editing) {
        return;
    }

    router.push('/schedule/list');
}
</script>

<style>
.overview-widget.scheduled-transaction-calendar-widget {
    .v-card-text {
        display: flex;
        flex: 1 1 auto;
        min-height: 0;

        .scheduled-transaction-calendar {
            flex: 1 1 auto;
            min-height: 0;
        }

        .scheduled-calendar-grid {
            height: 100%;
            grid-template-rows: max-content;
            grid-auto-rows: minmax(0, 1fr);
            border-inline-start: 0;
        }

        .scheduled-calendar-weekday,
        .scheduled-calendar-day {
            &:nth-child(7n) {
                border-inline-end: 0;
            }

            &:nth-last-child(-n + 7) {
                border-bottom: 0;
            }
        }

        .scheduled-calendar-day {
            min-height: 0;
            padding: 4px;
            overflow: hidden;
        }

        .scheduled-calendar-date {
            display: flex;
            align-items: center;
            gap: 4px;
            width: fit-content;
            padding: 5px 4px;
            line-height: 1;
        }

        .scheduled-calendar-event {
            border-inline-start: 2px solid rgb(var(--ebk-primary-color));

            &.scheduled-calendar-event-income {
                border-inline-start-color: rgb(var(--v-theme-income));
                background: rgba(var(--v-theme-income), 0.12);
            }

            &.scheduled-calendar-event-expense {
                border-inline-start-color: rgb(var(--v-theme-expense));
                background: rgba(var(--v-theme-expense), 0.12);
            }

            &.scheduled-calendar-more {
                border-inline-start-color: transparent;
                background: transparent;
            }
        }
    }
}
</style>
