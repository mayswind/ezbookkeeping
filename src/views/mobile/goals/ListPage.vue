<template>
    <f7-page ptr @ptr:refresh="onRefresh" @page:afterin="onPageAfterIn">
        <f7-navbar>
            <f7-nav-left :back-link="tt('Back')"/>
            <f7-nav-title title="Goals"/>
            <f7-nav-right :class="{ disabled: loading }">
                <f7-link icon-f7="plus" href="/goals/add" v-if="canAddGoal"></f7-link>
            </f7-nav-right>
        </f7-navbar>

        <f7-card class="goal-mobile-plan-card">
            <goal-plan-editor ref="planEditor" @error="handleError"/>
        </f7-card>

        <template v-if="loading && !goalViews.length">
            <f7-card class="goal-mobile-card skeleton-text" :key="idx" v-for="idx in 3">
                <f7-card-content>
                    <div class="goal-mobile-card-header"><span class="goal-mobile-card-name">Goal name</span></div>
                    <div class="goal-mobile-card-amount">0.00 USD</div>
                    <goal-progress-bar :percent="0"/>
                    <div class="goal-mobile-card-footer"><span>Account</span><span>0.00 USD</span></div>
                </f7-card-content>
            </f7-card>
        </template>

        <f7-block class="text-align-center" v-else-if="!goalViews.length">
            <p>Set a goal for an account balance, your total assets, or how much you save each month. Progress comes from the transactions you already record.</p>
            <f7-button fill href="/goals/add">Add a goal</f7-button>
        </f7-block>

        <template v-else>
            <div class="goal-mobile-summary" v-if="summary.onTrack || summary.behind || summary.reached">
                <span class="goal-mobile-chip goal-mobile-status-onTrack" v-if="summary.onTrack"><b>{{ summary.onTrack }}</b> on track</span>
                <span class="goal-mobile-chip goal-mobile-status-behind" v-if="summary.behind"><b>{{ summary.behind }}</b> behind</span>
                <span class="goal-mobile-chip goal-mobile-status-reached" v-if="summary.reached"><b>{{ summary.reached }}</b> reached</span>
            </div>

            <f7-block class="text-align-center" v-if="!activeGoalViews.length">
                All your goals are reached. Add a new one to keep going.
            </f7-block>

            <f7-card class="goal-mobile-card" :key="view.goal.id" v-for="view in activeGoalViews"
                     @click="openGoal(view)">
                <f7-card-content>
                    <div class="goal-mobile-card-header">
                        <span class="goal-mobile-card-name">{{ view.goal.name }}</span>
                        <span class="goal-mobile-chip goal-mobile-chip-small" :class="getGoalStatusClass(view.progress.status)">
                            {{ getGoalStatusName(view.progress.status, view.goal.type) }}
                        </span>
                    </div>
                    <div class="goal-mobile-card-amount-row">
                        <span class="goal-mobile-card-amount">{{ formatGoalAmount(view.progress.current, view.goal.currency) }}</span>
                        <span class="goal-mobile-card-of" v-if="view.goal.type === GoalType.MonthlySaving">
                            {{ getSavingAmountNote(view) }}
                        </span>
                        <span class="goal-mobile-card-of" v-else>of {{ formatGoalAmount(view.goal.targetAmount, view.goal.currency) }}</span>
                    </div>
                    <goal-progress-bar :percent="view.progress.percent"
                                       :marker-percent="view.progress.hasDeadline ? view.progress.expectedPercent : null"/>
                    <div class="goal-mobile-card-footer" v-if="view.goal.type === GoalType.MonthlySaving">
                        <div class="goal-mobile-history" role="img" :aria-label="getHistoryAriaLabel(view)">
                            <span class="goal-mobile-history-cell" :class="{ 'goal-mobile-history-hit': item.hit }"
                                  :key="item.yearMonth" v-for="item in view.progress.history"></span>
                            <span class="goal-mobile-history-cell goal-mobile-history-current"
                                  :class="{ 'goal-mobile-history-hit': view.progress.reached }"></span>
                        </div>
                        <span>{{ getHistoryText(view) }}</span>
                    </div>
                    <div class="goal-mobile-card-footer" v-else>
                        <span :class="{ 'text-color-red': view.accountMissing }">{{ view.accountName }}</span>
                        <span :class="getFooterNoteClass(view)">{{ getFooterNote(view) }}</span>
                    </div>
                </f7-card-content>
            </f7-card>

            <template v-if="reachedGoalViews.length">
                <f7-list strong inset dividers>
                    <f7-list-item link="#" no-chevron :title="`Reached · ${reachedGoalViews.length}`" @click="showReached = !showReached">
                        <template #after>
                            <f7-icon :f7="showReached ? 'chevron_up' : 'chevron_down'"></f7-icon>
                        </template>
                    </f7-list-item>
                </f7-list>
                <f7-list strong inset dividers v-if="showReached">
                    <f7-list-item :key="view.goal.id" :title="view.goal.name"
                                  :footer="view.accountName"
                                  :after="formatGoalAmount(view.goal.targetAmount, view.goal.currency)"
                                  :link="`/goals/detail?id=${view.goal.id}`"
                                  v-for="view in reachedGoalViews">
                        <template #media>
                            <f7-icon class="goal-mobile-status-reached-icon" f7="checkmark_circle_fill"></f7-icon>
                        </template>
                    </f7-list-item>
                </f7-list>
            </template>
        </template>
    </f7-page>
</template>

<script setup lang="ts">
import GoalProgressBar from './GoalProgressBar.vue';
import GoalPlanEditor from '@/components/common/GoalPlanEditor.vue';

import { ref, computed, useTemplateRef } from 'vue';
import type { Router } from 'framework7/types';

import { useI18n } from '@/locales/helpers.ts';
import { useI18nUIComponents } from '@/lib/ui/mobile.ts';

import { useGoalsStore } from '@/stores/goal.ts';

import { GoalType, GOAL_MAX_COUNT } from '@/models/goal.ts';
import { GoalStatus, parseGoalDate } from '@/lib/goal.ts';

import {
    type GoalView,
    useGoalPageBase,
    useGoalDisplay,
    getGoalStatusName,
    getGoalStatusClass,
    getDaysLeftInMonth,
    isGoalFinished
} from './GoalPageBase.ts';

const props = defineProps<{
    f7router: Router.Router;
}>();

const { tt } = useI18n();
const { routeBackOnError, showToast } = useI18nUIComponents();
const { formatGoalAmount, formatMonthYear, formatLongMonth } = useGoalDisplay();
const { today, loading, buildGoalView, getChangeThisMonth, loadBaseData, loadTrendsForTypes, reload } = useGoalPageBase();

const goalsStore = useGoalsStore();

const loadingError = ref<unknown | null>(null);
const showReached = ref<boolean>(false);
const loaded = ref<boolean>(false);

const goalViews = computed<GoalView[]>(() => loaded.value ? goalsStore.allGoals.map(goal => buildGoalView(goal)) : []);
const activeGoalViews = computed<GoalView[]>(() => goalViews.value.filter(view => !isGoalFinished(view)));
const reachedGoalViews = computed<GoalView[]>(() => goalViews.value.filter(view => isGoalFinished(view)));
const canAddGoal = computed<boolean>(() => goalsStore.allGoals.length < GOAL_MAX_COUNT);

const summary = computed<{ onTrack: number, behind: number, reached: number }>(() => {
    let onTrack = 0;
    let behind = 0;

    for (const view of activeGoalViews.value) {
        if (view.progress.status === GoalStatus.OnTrack || view.progress.status === GoalStatus.Reached) {
            onTrack++;
        } else if (view.progress.status === GoalStatus.Behind) {
            behind++;
        }
    }

    return { onTrack, behind, reached: reachedGoalViews.value.length };
});

function getSavingAmountNote(view: GoalView): string {
    const yearMonth = today.value.year * 100 + today.value.month;
    const daysLeft = getDaysLeftInMonth(today.value);
    const monthName = formatLongMonth(yearMonth);

    if (daysLeft <= 0) {
        return `of ${formatGoalAmount(view.goal.targetAmount, view.goal.currency)} in ${monthName}`;
    }

    return `of ${formatGoalAmount(view.goal.targetAmount, view.goal.currency)} in ${monthName} · ${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} left`;
}

function getHistoryText(view: GoalView): string {
    const history = view.progress.history;

    if (!history.length) {
        return 'First month';
    }

    const hits = history.filter(item => item.hit).length;
    return `${hits} of last ${history.length} ${history.length === 1 ? 'month' : 'months'}`;
}

function getHistoryAriaLabel(view: GoalView): string {
    const items: string[] = view.progress.history.map(item => item.hit ? 'hit' : 'missed');
    items.push('in progress');
    return `Recent months: ${items.join(', ')}`;
}

function getFooterNote(view: GoalView): string {
    const progress = view.progress;

    if (progress.hasDeadline && progress.requiredPerMonth !== null && !progress.reached) {
        const targetDate = parseGoalDate(view.goal.targetDate);
        const perMonth = `${formatGoalAmount(progress.requiredPerMonth, view.goal.currency)}/mo`;
        return targetDate ? `${perMonth} to ${formatMonthYear(targetDate)}` : perMonth;
    }

    if (progress.hasDeadline && progress.requiredPerMonth === null && !progress.reached) {
        return 'Target date passed';
    }

    const change = getChangeThisMonth(view);

    if (change === null) {
        return '';
    }

    return `${formatGoalAmount(change, view.goal.currency, true)} this month`;
}

function getFooterNoteClass(view: GoalView): string {
    if (view.progress.hasDeadline && !view.progress.reached) {
        return view.progress.requiredPerMonth === null ? 'goal-mobile-text-behind' : '';
    }

    const change = getChangeThisMonth(view);

    if (change === null || Math.round(change) === 0) {
        return '';
    }

    return change > 0 ? 'goal-mobile-text-good' : 'goal-mobile-text-behind';
}

const planEditor = useTemplateRef<InstanceType<typeof GoalPlanEditor>>('planEditor');

function openGoal(view: GoalView): void {
    props.f7router.navigate(`/goals/detail?id=${view.goal.id}`);
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function handleError(error: any): void {
    if (!error?.processed) {
        showToast(error?.message || error);
    }
}

function onRefresh(done: () => void): void {
    planEditor.value?.reload(true);
    reload(true).then(() => {
        loaded.value = true;
        done();
    }).catch(error => {
        done();
        handleError(error);
    });
}

function onPageAfterIn(): void {
    if (loaded.value) {
        // goals may have been added or changed on another page, load the statistics a new goal type needs
        loadBaseData(false)
            .then(() => loadTrendsForTypes(goalsStore.allGoals.map(goal => goal.type), false))
            .catch(handleError);
    }

    routeBackOnError(props.f7router, loadingError);
}

reload(false).then(() => {
    loaded.value = true;
}).catch(error => {
    loadingError.value = error;
    handleError(error);
});
</script>

<style>
.goal-mobile-plan-card .goal-plan-content {
    max-height: 50vh;
}

.goal-mobile-plan-card .goal-plan-tool-active {
    color: var(--f7-theme-color);
}

.goal-mobile-summary {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    padding: 8px 16px 0;
    font-size: 12px;
}

.goal-mobile-chip {
    display: inline-block;
    padding: 5px 12px;
    border-radius: 999px;
    white-space: nowrap;
}

.goal-mobile-chip-small {
    padding: 3px 9px;
    font-size: 11px;
    font-weight: 600;
}

.goal-mobile-status-onTrack,
.goal-mobile-status-reached {
    background-color: rgba(52, 199, 89, 0.16);
    color: #24603f;
}

.goal-mobile-status-behind {
    background-color: rgba(255, 149, 0, 0.18);
    color: #8f4310;
}

.goal-mobile-status-noDeadline {
    background-color: rgba(127, 127, 127, 0.14);
}

.dark .goal-mobile-status-onTrack,
.dark .goal-mobile-status-reached {
    color: #7fd69b;
}

.dark .goal-mobile-status-behind {
    color: #ffb766;
}

.goal-mobile-status-reached-icon {
    color: #34c759;
}

.goal-mobile-text-good {
    color: #34c759;
    font-weight: 600;
}

.goal-mobile-text-behind {
    color: #ff9500;
    font-weight: 600;
}

.goal-mobile-card {
    cursor: pointer;
}

.goal-mobile-card .card-content {
    display: flex;
    flex-direction: column;
    gap: 10px;
}

.goal-mobile-card-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
}

.goal-mobile-card-name {
    font-size: 15px;
    font-weight: 600;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.goal-mobile-card-amount-row {
    display: flex;
    align-items: baseline;
    flex-wrap: wrap;
    gap: 6px;
}

.goal-mobile-card-amount {
    font-size: 20px;
    font-weight: 700;
}

.goal-mobile-card-of {
    font-size: 13px;
    opacity: 0.7;
}

.goal-mobile-card-footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    font-size: 12px;
}

.goal-mobile-card-footer > span:first-child {
    opacity: 0.7;
}

.goal-mobile-history {
    display: flex;
    gap: 4px;
}

.goal-mobile-history-cell {
    width: 14px;
    height: 14px;
    box-sizing: border-box;
    border-radius: 4px;
    border: 2px solid rgba(127, 127, 127, 0.3);
}

.goal-mobile-history-hit {
    border: none;
    background-color: var(--f7-theme-color);
}

.goal-mobile-history-current {
    border: 2px dashed var(--f7-theme-color);
}

.goal-mobile-history-current.goal-mobile-history-hit {
    border: none;
}
</style>
