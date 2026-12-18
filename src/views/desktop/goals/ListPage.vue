<template>
    <main-page-layout no-navbar>
        <template #content>
            <div class="goal-page">
                <div class="goal-page-header">
                    <div class="d-flex flex-column ga-1">
                        <div class="d-flex align-center ga-2">
                            <h1 class="text-headline-medium font-weight-bold">Goals</h1>
                            <v-btn density="compact" color="default" variant="text"
                                   :icon="true" :loading="loading || loadingHistory" @click="reloadGoals(true)">
                                <template #loader>
                                    <v-progress-circular indeterminate size="20"/>
                                </template>
                                <v-icon :icon="mdiRefresh" size="24" />
                                <v-tooltip activator="parent">{{ tt('Refresh') }}</v-tooltip>
                            </v-btn>
                        </div>
                        <p class="text-body-medium text-medium-emphasis">Progress is worked out from your accounts and transactions — nothing extra to log.</p>
                    </div>
                    <v-btn color="primary" size="large" :prepend-icon="mdiPlus"
                           :disabled="loading || items.length >= GOAL_MAX_COUNT" @click="add">New goal</v-btn>
                </div>

                <goal-plan-card ref="planCard" @error="onError"/>

                <div v-if="loading && !items.length">
                    <v-skeleton-loader type="card" class="mb-4" :key="idx" v-for="idx in 2"/>
                </div>

                <v-card variant="flat" class="goal-empty" v-else-if="!items.length">
                    <div class="d-flex flex-column align-center text-center py-12 ga-3">
                        <v-icon :icon="mdiBullseyeArrow" size="48" class="text-medium-emphasis"/>
                        <div class="text-title-large">No goals yet</div>
                        <div class="text-medium-emphasis goal-empty-text">
                            Pick something to aim for: a balance in one account, a total across all your accounts,
                            or an amount to save every month. Progress comes from the data you already keep.
                        </div>
                        <v-btn color="primary" :prepend-icon="mdiPlus" @click="add">New goal</v-btn>
                    </div>
                </v-card>

                <template v-else>
                    <div class="goal-summary">
                        <span class="goal-summary-chip goal-summary-active"><b>{{ activeItems.length }}</b> active</span>
                        <span class="goal-summary-chip goal-summary-on-track" v-if="onTrackCount"><b>{{ onTrackCount }}</b> on track</span>
                        <span class="goal-summary-chip goal-summary-behind" v-if="behindCount"><b>{{ behindCount }}</b> behind</span>
                        <span class="goal-summary-chip goal-summary-reached" v-if="completedItems.length"><b>{{ completedItems.length }}</b> reached</span>
                        <span class="text-body-small text-medium-emphasis ms-1">Click a goal to see where your habits are taking you</span>
                    </div>

                    <div class="goal-grid" v-if="activeItems.length">
                        <article class="goal-card" role="button" tabindex="0"
                                 :key="item.goal.id" v-for="item in activeItems"
                                 :aria-label="item.goal.name"
                                 @click="openForecast(item)"
                                 @keydown.enter.self="openForecast(item)"
                                 @keydown.space.self.prevent="openForecast(item)">
                            <div class="goal-card-header">
                                <div class="d-flex align-center ga-3 goal-card-title">
                                    <div class="goal-card-icon">
                                        <v-icon :icon="getGoalIcon(item.goal.type)" size="20"/>
                                    </div>
                                    <div class="goal-card-name">
                                        <h2 class="text-title-medium font-weight-bold goal-card-clamp" :title="item.goal.name">{{ item.goal.name }}</h2>
                                        <p class="text-body-small text-medium-emphasis goal-card-clamp" :title="getGoalSubtitle(item.goal, item.account)">{{ getGoalSubtitle(item.goal, item.account) }}</p>
                                    </div>
                                </div>
                                <div class="d-flex align-center ga-1 flex-shrink-0">
                                    <v-chip size="small" variant="tonal" :color="getStatusInfo(item).color" v-if="item.dataReady || item.goal.type !== GoalType.MonthlySaving">
                                        {{ getStatusInfo(item).name }}
                                    </v-chip>
                                    <goal-card-menu :item="item" @edit="edit" @delete="remove"/>
                                </div>
                            </div>

                            <template v-if="item.goal.type === GoalType.MonthlySaving && !item.dataReady">
                                <v-skeleton-loader type="heading, text" v-if="loadingHistory"/>
                                <div class="text-body-medium text-medium-emphasis" v-else>This month's saving could not be loaded.</div>
                            </template>

                            <template v-else>
                                <div class="goal-card-amount">
                                    <span class="goal-card-current">{{ formatGoalAmount(item.progress.current, item.goal.currency) }}</span>
                                    <span class="text-body-medium text-medium-emphasis">{{ getAmountCaption(item) }}</span>
                                </div>

                                <div class="d-flex flex-column ga-2">
                                    <div class="goal-progress">
                                        <div class="goal-progress-fill" :style="{ width: `${item.progress.percent}%` }"></div>
                                        <div class="goal-progress-pace" :style="{ insetInlineStart: `${item.progress.expectedPercent}%` }"
                                             v-if="item.progress.expectedPercent !== null && !item.progress.reached">
                                            <v-tooltip activator="parent" location="top">
                                                Expected by today: {{ formatGoalAmount(item.progress.expectedNow ?? 0, item.goal.currency) }}
                                            </v-tooltip>
                                        </div>
                                    </div>
                                    <div class="text-body-small text-medium-emphasis">{{ getProgressCaption(item) }}</div>
                                </div>

                                <div class="goal-card-footer" v-if="item.goal.type === GoalType.MonthlySaving">
                                    <div class="goal-history" role="img" :aria-label="getHistoryLabel(item)">
                                        <div class="goal-history-month" :key="month.yearMonth" v-for="month in item.progress.history">
                                            <div class="goal-history-cell" :class="month.hit ? 'goal-history-hit' : 'goal-history-missed'"></div>
                                            <span class="text-caption text-medium-emphasis">{{ getMonthShortName(month.yearMonth) }}</span>
                                            <v-tooltip activator="parent" location="top">
                                                {{ formatGoalYearMonth(month.yearMonth) }}: {{ formatGoalAmount(month.value, item.goal.currency) }} · {{ month.hit ? 'hit' : 'missed' }}
                                            </v-tooltip>
                                        </div>
                                        <div class="goal-history-month">
                                            <div class="goal-history-cell goal-history-current"></div>
                                            <span class="text-caption font-weight-bold">{{ getMonthShortName(currentYearMonth) }}</span>
                                        </div>
                                    </div>
                                    <span class="font-weight-bold" v-if="item.progress.history.length">
                                        {{ item.progress.history.filter(month => month.hit).length }} of last {{ item.progress.history.length }}
                                    </span>
                                    <span class="text-medium-emphasis" v-else>First month</span>
                                </div>

                                <div class="goal-card-footer" v-else-if="item.progress.hasDeadline">
                                    <span class="text-medium-emphasis">By {{ formatTargetDate(item) }}</span>
                                    <span class="font-weight-bold" v-if="item.progress.requiredPerMonth !== null">Needs {{ formatGoalAmount(item.progress.requiredPerMonth, item.goal.currency) }} / month</span>
                                    <span class="font-weight-bold text-warning" v-else>Target date passed</span>
                                </div>

                                <div class="goal-card-footer" v-else>
                                    <span class="text-medium-emphasis">This month</span>
                                    <span class="font-weight-bold" :class="getChangeClass(getThisMonthChange(item))">
                                        {{ getThisMonthChange(item) === null ? '-' : formatGoalAmount(getThisMonthChange(item) ?? 0, item.goal.currency, true) }}
                                    </span>
                                </div>
                            </template>
                        </article>
                    </div>

                    <div class="text-center text-medium-emphasis py-6" v-else>
                        Every goal is reached. Time to set a new one.
                    </div>

                    <section class="d-flex flex-column ga-3" v-if="completedItems.length">
                        <h2 class="goal-section-title text-medium-emphasis">Reached</h2>
                        <div class="goal-reached-row" role="button" tabindex="0"
                             :key="item.goal.id" v-for="item in completedItems"
                             @click="openForecast(item)"
                             @keydown.enter.self="openForecast(item)"
                             @keydown.space.self.prevent="openForecast(item)">
                            <div class="d-flex align-center flex-wrap ga-3">
                                <div class="goal-reached-check">
                                    <v-icon :icon="mdiCheck" size="16"/>
                                </div>
                                <span class="text-body-large font-weight-bold">{{ item.goal.name }}</span>
                                <span class="text-body-medium text-medium-emphasis">{{ getReachedDescription(item) }}</span>
                            </div>
                            <div class="d-flex align-center ga-1">
                                <span class="text-body-medium text-medium-emphasis">{{ getReachedTime(item) }}</span>
                                <goal-card-menu :item="item" @edit="edit" @delete="remove"/>
                            </div>
                        </div>
                    </section>
                </template>
            </div>
        </template>
    </main-page-layout>

    <edit-dialog ref="editDialog" :average-saving="averageSaving"/>
    <forecast-dialog v-model:show="showForecast" :item="forecastItem" :today="today" :loading-history="loadingHistory"
                     @edit="edit" @delete="remove"/>
    <confirm-dialog ref="confirmDialog"/>
    <snack-bar ref="snackbar"/>
</template>

<script setup lang="ts">
import SnackBar from '@/components/desktop/SnackBar.vue';
import ConfirmDialog from '@/components/desktop/ConfirmDialog.vue';
import GoalCardMenu from '@/components/desktop/GoalCardMenu.vue';
import GoalPlanCard from '@/components/desktop/GoalPlanCard.vue';
import EditDialog from '@/views/desktop/goals/dialogs/EditDialog.vue';
import ForecastDialog from '@/views/desktop/goals/dialogs/ForecastDialog.vue';

import { ref, computed, useTemplateRef } from 'vue';

import { useI18n } from '@/locales/helpers.ts';
import {
    type GoalViewItem,
    type GoalStatusDisplayInfo,
    useGoalDisplay,
    useGoalPageBase,
    getGoalStatusDisplayInfo,
    getGoalSubtitle
} from '@/views/desktop/goals/GoalPageBase.ts';

import { useGoalsStore } from '@/stores/goal.ts';

import { GoalType, GoalAssetMode, GOAL_MAX_COUNT } from '@/models/goal.ts';

import {
    type GoalMonthValue,
    GoalStatus,
    parseGoalDate
} from '@/lib/goal.ts';
import { getDaysInMonth, getNumericYearMonth } from '@/lib/category_budget.ts';

import {
    mdiBankOutline,
    mdiBullseyeArrow,
    mdiCalendarMonthOutline,
    mdiCheck,
    mdiPlus,
    mdiRefresh,
    mdiTrendingUp
} from '@mdi/js';

type SnackBarType = InstanceType<typeof SnackBar>;
type GoalPlanCardType = InstanceType<typeof GoalPlanCard>;
type ConfirmDialogType = InstanceType<typeof ConfirmDialog>;
type EditDialogType = InstanceType<typeof EditDialog>;

const { tt } = useI18n();
const {
    formatGoalAmount,
    formatGoalPercent,
    formatGoalDay,
    formatGoalYearMonth,
    formatGoalMonthName,
    getMonthShortName
} = useGoalDisplay();
const {
    today,
    loading,
    loadingHistory,
    items,
    activeItems,
    completedItems,
    averageSaving,
    loadHistory,
    reload
} = useGoalPageBase();

const goalsStore = useGoalsStore();

const snackbar = useTemplateRef<SnackBarType>('snackbar');
const planCard = useTemplateRef<GoalPlanCardType>('planCard');
const confirmDialog = useTemplateRef<ConfirmDialogType>('confirmDialog');
const editDialog = useTemplateRef<EditDialogType>('editDialog');

const showForecast = ref<boolean>(false);
const forecastGoalId = ref<string>('');

const currentYearMonth = computed<number>(() => getNumericYearMonth(today.value.year, today.value.month));
const forecastItem = computed<GoalViewItem | null>(() => items.value.find(item => item.goal.id === forecastGoalId.value) ?? null);

const onTrackCount = computed<number>(() => activeItems.value.filter(item => item.dataReady || item.goal.type !== GoalType.MonthlySaving)
    .filter(item => item.progress.status === GoalStatus.OnTrack || item.progress.status === GoalStatus.Reached).length);
const behindCount = computed<number>(() => activeItems.value.filter(item => item.dataReady || item.goal.type !== GoalType.MonthlySaving)
    .filter(item => item.progress.status === GoalStatus.Behind).length);

function getGoalIcon(type: GoalType): string {
    switch (type) {
        case GoalType.AccountBalance:
            return mdiBankOutline;
        case GoalType.TotalAssets:
            return mdiTrendingUp;
        default:
            return mdiCalendarMonthOutline;
    }
}

function getStatusInfo(item: GoalViewItem): GoalStatusDisplayInfo {
    return getGoalStatusDisplayInfo(item.goal.type, item.progress.status);
}

function getAmountCaption(item: GoalViewItem): string {
    if (item.goal.type === GoalType.MonthlySaving) {
        const daysLeft = Math.max(getDaysInMonth(currentYearMonth.value) - today.value.day, 0);
        return `saved in ${formatGoalMonthName(currentYearMonth.value)} · ${daysLeft === 1 ? '1 day' : `${daysLeft} days`} left`;
    }

    return `of ${formatGoalAmount(item.progress.target, item.goal.currency)}`;
}

function getProgressCaption(item: GoalViewItem): string {
    const progress = item.progress;
    const percent = formatGoalPercent(progress.rawPercent > 0 ? progress.rawPercent : 0);

    if (item.goal.type === GoalType.MonthlySaving) {
        return progress.reached ? `${percent} · goal hit this month` : `${percent} · ${formatGoalAmount(progress.remaining, item.goal.currency)} to go`;
    } else if (progress.expectedPercent !== null) {
        return `${percent} · pace mark shows where you should be today`;
    } else if (!progress.hasDeadline) {
        return `${percent} · no target date`;
    }

    return `${percent} · ${formatGoalAmount(progress.remaining, item.goal.currency)} to go`;
}

function formatTargetDate(item: GoalViewItem): string {
    const date = parseGoalDate(item.goal.targetDate);
    return date ? formatGoalDay(date) : '';
}

function getLastCompleteMonth(series: GoalMonthValue[]): GoalMonthValue | null {
    for (let i = series.length - 1; i >= 0; i--) {
        const month = series[i] as GoalMonthValue;

        if (month.complete) {
            return month;
        }
    }

    return null;
}

function getThisMonthChange(item: GoalViewItem): number | null {
    const lastMonth = getLastCompleteMonth(item.series);
    return lastMonth ? item.progress.current - lastMonth.value : null;
}

function getChangeClass(change: number | null): string {
    if (change === null || Math.round(change) === 0) {
        return '';
    }

    return change > 0 ? 'text-success' : 'text-error';
}

function getHistoryLabel(item: GoalViewItem): string {
    const months = item.progress.history.map(month => `${getMonthShortName(month.yearMonth)} ${month.hit ? 'hit' : 'missed'}`);
    months.push(`${getMonthShortName(currentYearMonth.value)} in progress`);
    return months.join(', ');
}

function getReachedDescription(item: GoalViewItem): string {
    const target = formatGoalAmount(item.progress.target, item.goal.currency);

    if (item.goal.type === GoalType.AccountBalance) {
        return item.account ? `${target} in ${item.account.name}` : target;
    }

    return `${target} ${item.goal.assetMode === GoalAssetMode.NetWorth ? 'net worth' : 'total assets'}`;
}

// The first month of the latest run of month ends at or above the target
function getReachedTime(item: GoalViewItem): string {
    const series = item.series;
    let reachedIndex = -1;

    for (let i = series.length - 1; i >= 0; i--) {
        if ((series[i] as GoalMonthValue).value >= item.progress.target) {
            reachedIndex = i;
        } else {
            break;
        }
    }

    if (reachedIndex > 0) {
        return `Reached in ${formatGoalYearMonth((series[reachedIndex] as GoalMonthValue).yearMonth)}`;
    }

    return 'Reached';
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function onError(error: any): void {
    if (error && !error.processed) {
        snackbar.value?.showError(error);
    }
}

function reloadGoals(force: boolean): void {
    if (force) {
        planCard.value?.reload(true);
    }

    reload(force).then(() => {
        if (force) {
            snackbar.value?.showMessage('Data has been updated');
        }
    }).catch(onError);
}

function openForecast(item: GoalViewItem): void {
    forecastGoalId.value = item.goal.id;
    showForecast.value = true;
}

function add(): void {
    // the average saving is a hint for monthly saving goals
    loadHistory(false, { savingTrends: true }).catch(() => {
        // the hint is optional
    });

    editDialog.value?.open().then(result => {
        snackbar.value?.showMessage(result.message);
        return loadHistory(false);
    }).catch(onError);
}

function edit(item: GoalViewItem): void {
    editDialog.value?.open({ goal: item.goal }).then(result => {
        snackbar.value?.showMessage(result.message);
        return loadHistory(false);
    }).catch(onError);
}

function remove(item: GoalViewItem): void {
    confirmDialog.value?.open('Are you sure you want to delete this goal?', { color: 'error' }).then(() => {
        return goalsStore.deleteGoal({ goal: item.goal });
    }).then(() => {
        if (forecastGoalId.value === item.goal.id) {
            showForecast.value = false;
        }

        snackbar.value?.showMessage('Goal deleted');
    }).catch(onError);
}

reloadGoals(false);
</script>

<style>
.goal-page {
    max-width: 1120px;
    margin: 0 auto;
    display: flex;
    flex-direction: column;
    gap: 24px;
    padding-bottom: 32px;
}

.goal-page-header {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    justify-content: space-between;
    gap: 16px;
}

.goal-empty-text {
    max-width: 56ch;
}

.goal-summary {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px;
    font-size: 0.8125rem;
}

.goal-summary-chip {
    padding: 6px 14px;
    border-radius: 999px;
}

.goal-summary-active {
    background-color: rgb(var(--v-theme-surface));
    border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}

.goal-summary-on-track {
    background-color: rgba(var(--v-theme-success), 0.14);
    color: rgb(var(--v-theme-success));
}

.goal-summary-behind {
    background-color: rgba(var(--v-theme-warning), 0.16);
    color: rgb(var(--v-theme-warning));
}

.goal-summary-reached {
    background-color: rgba(var(--v-theme-on-surface), 0.06);
}

.goal-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(330px, 1fr));
    gap: 20px;
}

.goal-card {
    display: flex;
    flex-direction: column;
    gap: 16px;
    padding: 22px;
    border-radius: 16px;
    background-color: rgb(var(--v-theme-surface));
    border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
    box-shadow: 0 1px 2px rgba(68, 48, 34, 0.05), 0 3px 10px rgba(68, 48, 34, 0.035);
    cursor: pointer;
    transition: border-color 0.15s ease;
}

.goal-card:hover {
    border-color: rgba(var(--v-theme-primary), 0.5);
}

.goal-card:focus-visible,
.goal-reached-row:focus-visible {
    outline: 2px solid rgb(var(--v-theme-primary));
    outline-offset: 2px;
}

.goal-card-header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 12px;
}

.goal-card-title,
.goal-card-name {
    min-width: 0;
}

.goal-card-title,
.goal-card-name {
    flex: 1 1 auto;
}

.goal-card-clamp {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    overflow: hidden;
    overflow-wrap: anywhere;
}

.goal-card-icon {
    flex: none;
    width: 40px;
    height: 40px;
    border-radius: 12px;
    display: flex;
    align-items: center;
    justify-content: center;
    background-color: rgba(var(--v-theme-primary), 0.14);
    color: rgb(var(--v-theme-primary));
}

.goal-card-amount {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 8px;
}

.goal-card-current {
    font-size: 1.625rem;
    font-weight: 700;
    letter-spacing: -0.01em;
    font-variant-numeric: tabular-nums;
}

.goal-progress {
    position: relative;
    height: 10px;
    border-radius: 999px;
    background-color: rgba(var(--v-theme-on-surface), 0.08);
}

.goal-progress-fill {
    height: 100%;
    border-radius: 999px;
    background-color: rgb(var(--v-theme-primary));
}

.goal-progress-pace {
    position: absolute;
    top: -4px;
    width: 2px;
    height: 18px;
    margin-inline-start: -1px;
    border-radius: 1px;
    background-color: rgb(var(--v-theme-on-surface));
}

.goal-card-footer {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
    margin-top: auto;
    padding-top: 14px;
    border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
    font-size: 0.8125rem;
}

.goal-history {
    display: flex;
    gap: 6px;
}

.goal-history-month {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
}

.goal-history-cell {
    width: 22px;
    height: 22px;
    border-radius: 6px;
    box-sizing: border-box;
}

.goal-history-hit {
    background-color: rgb(var(--v-theme-primary));
}

.goal-history-missed {
    border: 2px solid rgba(var(--v-theme-on-surface), 0.18);
}

.goal-history-current {
    border: 2px dashed rgb(var(--v-theme-primary));
}

.goal-section-title {
    margin-top: 8px;
    font-size: 0.875rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.06em;
}

.goal-reached-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 10px 12px 10px 20px;
    border-radius: 14px;
    background-color: rgb(var(--v-theme-surface));
    border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
    cursor: pointer;
}

.goal-reached-row:hover {
    border-color: rgba(var(--v-theme-primary), 0.5);
}

.goal-reached-check {
    width: 28px;
    height: 28px;
    border-radius: 999px;
    display: flex;
    align-items: center;
    justify-content: center;
    background-color: rgba(var(--v-theme-success), 0.14);
    color: rgb(var(--v-theme-success));
}
</style>
