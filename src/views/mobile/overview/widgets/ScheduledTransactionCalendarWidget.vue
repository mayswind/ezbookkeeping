<template>
    <f7-card class="no-margin-top margin-bottom" :class="{ disabled: loading }">
        <f7-card-content class="scheduled-transaction-calendar-widget no-padding">
            <scheduled-transaction-calendar week-day-name-type="short" date-align="center"
                                            :class="{ disabled: loading }"
                                            :loading="loading" :show-alternate-date="showAlternateDate"
                                            :max-visible-items="maxVisibleItems"
                                            :model-value="currentYearMonth" :templates="templates" :occurrences="occurrences"
                                            @edit="navigateToScheduleList" @more="navigateToScheduleList" />
        </f7-card-content>
    </f7-card>
</template>

<script setup lang="ts">
import ScheduledTransactionCalendar from '@/components/common/ScheduledTransactionCalendar.vue';

import { computed } from 'vue';

import { useOverviewStore } from '@/stores/overview.ts';

import type { TextualYearMonth } from '@/core/datetime.ts';
import { MobileOverviewWidgetNavigationType } from '@/core/overview_layout.ts';

import type { TransactionTemplate, ScheduledTransactionOccurrenceResponse } from '@/models/transaction_template.ts';

import { parseDateTimeFromUnixTime } from '@/lib/datetime.ts';

const props = defineProps<{
    loading: boolean;
    editing?: boolean;
    showAlternateDate: boolean;
    maxVisibleItems: number;
}>();

const emit = defineEmits<{
    (e: 'navigate', type: MobileOverviewWidgetNavigationType, path?: string): void;
}>();

const overviewStore = useOverviewStore();

const currentYearMonth = computed<TextualYearMonth>(() => parseDateTimeFromUnixTime(overviewStore.transactionDataRange.thisMonth.startTime).getGregorianCalendarYearDashMonth());
const templates = computed<TransactionTemplate[]>(() => overviewStore.currentMonthScheduledTransactions);
const occurrences = computed<ScheduledTransactionOccurrenceResponse[]>(() => overviewStore.currentMonthScheduledTransactionOccurrences);

function navigateToScheduleList(): void {
    if (props.loading || props.editing) {
        return;
    }

    emit('navigate', MobileOverviewWidgetNavigationType.Url, '/schedule/list');
}
</script>

<style>
.scheduled-transaction-calendar-widget {
    .scheduled-transaction-calendar {
        font-size: var(--dp-font-size);

        .scheduled-calendar-grid {
            overflow: hidden;
            border: 0;
            border-radius: var(--f7-block-inset-border-radius);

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
                min-height: 78px;
                padding: 4px;

                .scheduled-calendar-alternate-date {
                    font-size: var(--ebk-transaction-calendar-alternate-date-font-size);
                }

                .scheduled-calendar-event {
                    font-size: var(--ebk-transaction-calendar-amount-font-size);
                    padding-inline: 1px;

                    &.scheduled-calendar-event-income {
                        background: rgba(var(--ebk-amount-color-income), 0.12);
                    }

                    &.scheduled-calendar-event-expense {
                        background: rgba(var(--ebk-amount-color-expense), 0.12);
                    }

                    &.scheduled-calendar-more {
                        background: transparent;
                    }
                }
            }
        }
    }
}
</style>
