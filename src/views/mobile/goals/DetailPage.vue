<template>
    <f7-page ptr @ptr:refresh="onRefresh" @page:afterin="onPageAfterIn">
        <f7-navbar>
            <f7-nav-left :back-link="tt('Back')"/>
            <f7-nav-title :title="goal ? goal.name : 'Goal'"/>
            <f7-nav-right :class="{ disabled: loading || !goal }">
                <f7-link :text="tt('Edit')" :href="goal ? `/goals/edit?id=${goal.id}` : undefined"></f7-link>
            </f7-nav-right>
        </f7-navbar>

        <f7-card class="skeleton-text" v-if="loading && !view">
            <f7-card-content>
                <div class="goal-mobile-detail-overline">Goal type · Account</div>
                <div class="goal-mobile-detail-headline">On your current habit you will reach your goal</div>
                <div class="goal-mobile-detail-sub">About some weeks before your target date</div>
            </f7-card-content>
        </f7-card>

        <template v-else-if="view && goal">
            <f7-card>
                <f7-card-content class="goal-mobile-detail-summary">
                    <div class="goal-mobile-detail-header">
                        <span class="goal-mobile-detail-overline">{{ getGoalTypeName(goal) }}<template v-if="goal.type === GoalType.AccountBalance"> · <span :class="{ 'text-color-red': view.accountMissing }">{{ view.accountName }}</span></template></span>
                        <span class="goal-mobile-chip goal-mobile-chip-small" :class="getGoalStatusClass(badgeStatus)">{{ getGoalStatusName(badgeStatus, goal.type) }}</span>
                    </div>
                    <div class="goal-mobile-detail-headline">{{ story.headline }}</div>
                    <div class="goal-mobile-detail-sub" v-if="story.sub">{{ story.sub }}</div>
                    <div class="goal-mobile-card-amount-row">
                        <span class="goal-mobile-card-amount">{{ formatAmount(view.progress.current) }}</span>
                        <span class="goal-mobile-card-of">of {{ formatAmount(goal.targetAmount) }}{{ goal.type === GoalType.MonthlySaving ? ` in ${currentMonthName}` : '' }}</span>
                    </div>
                    <goal-progress-bar :percent="view.progress.percent"
                                       :marker-percent="view.progress.hasDeadline ? view.progress.expectedPercent : null"
                                       :projected-percent="projectedPercent"/>
                </f7-card-content>
            </f7-card>

            <template v-if="showWhatIf">
                <f7-block-title>What if I save</f7-block-title>
                <f7-block strong inset class="goal-mobile-whatif">
                    <div class="goal-mobile-whatif-header">
                        <span class="goal-mobile-whatif-value">{{ formatAmount(whatIfRate) }} / month</span>
                        <f7-link :class="{ disabled: !isWhatIfChanged }" @click="resetWhatIf">Reset to my average</f7-link>
                    </div>
                    <f7-range :min="0" :max="whatIfMax" :step="whatIfStep"
                              :value="whatIfRate" @range:change="onWhatIfChange"/>
                </f7-block>
            </template>

            <f7-card v-if="chartModel">
                <f7-card-content>
                    <div class="goal-mobile-legend">
                        <template v-if="chartModel.kind === 'line'">
                            <span><i class="goal-mobile-legend-line"></i>{{ goal.type === GoalType.AccountBalance ? 'Balance' : getGoalTypeName(goal) }}</span>
                            <span v-if="chartModel.projection.length"><i class="goal-mobile-legend-line goal-mobile-legend-dashed"></i>At this pace</span>
                            <span v-if="chartModel.pace.length"><i class="goal-mobile-legend-line goal-mobile-legend-pace"></i>Pace needed</span>
                            <span v-if="chartModel.band.length"><i class="goal-mobile-legend-box"></i>Slow to strong months</span>
                        </template>
                        <template v-else>
                            <span><i class="goal-mobile-legend-box goal-mobile-legend-solid"></i>Saved</span>
                            <span v-if="view.progress.projectedMonthEnd !== null"><i class="goal-mobile-legend-box goal-mobile-legend-hatch"></i>Expected rest of {{ currentMonthName }}</span>
                        </template>
                    </div>
                    <goal-forecast-chart :model="chartModel" :aria-label="story.headline"/>
                    <div class="goal-mobile-chart-note" v-if="chartNote">{{ chartNote }}</div>
                </f7-card-content>
            </f7-card>

            <f7-list strong inset dividers>
                <f7-list-item title="Monthly habit" :after="habitText"></f7-list-item>
                <f7-list-item title="Needed per month" :after="formatAmount(view.progress.requiredPerMonth)"
                              v-if="view.progress.requiredPerMonth !== null"></f7-list-item>
                <f7-list-item title="Expected by today" :after="formatAmount(view.progress.expectedNow)"
                              v-if="view.progress.hasDeadline && view.progress.expectedNow !== null && !view.progress.reached"></f7-list-item>
                <f7-list-item title="Still to go" :after="formatAmount(view.progress.remaining)"
                              v-if="goal.type !== GoalType.MonthlySaving && !view.progress.reached"></f7-list-item>
                <f7-list-item :title="goal.type === GoalType.MonthlySaving ? 'Counting from' : 'Started'" :after="startText"></f7-list-item>
                <f7-list-item title="Target date" :after="goal.targetDate ? formatGoalDateText(goal.targetDate) : 'None'"
                              v-if="goal.type !== GoalType.MonthlySaving"></f7-list-item>
            </f7-list>

            <f7-list strong inset>
                <f7-list-button color="red" @click="remove">Delete Goal</f7-list-button>
            </f7-list>
        </template>
    </f7-page>
</template>

<script setup lang="ts">
import GoalProgressBar from './GoalProgressBar.vue';
import GoalForecastChart from './GoalForecastChart.vue';

import { ref, computed, watch } from 'vue';
import type { Router } from 'framework7/types';

import { useI18n } from '@/locales/helpers.ts';
import { useI18nUIComponents, showLoading, hideLoading } from '@/lib/ui/mobile.ts';

import { useGoalsStore } from '@/stores/goal.ts';

import { type Goal, GoalType } from '@/models/goal.ts';
import {
    type GoalForecast,
    type GoalRateRange,
    GoalStatus,
    AVERAGE_DAYS_PER_MONTH,
    GOAL_RATE_MONTHS,
    forecastGoal,
    getMonthsBetween,
    getGoalDateYearMonth,
    isForecastOnTime,
    parseGoalDate,
    rateRange
} from '@/lib/goal.ts';

import {
    type GoalView,
    useGoalPageBase,
    useGoalDisplay,
    getGoalStatusName,
    getGoalStatusClass,
    getGoalTypeName,
    getDaysLeftInMonth,
    getMonthEndDate
} from './GoalPageBase.ts';
import {
    type GoalChartFormatters,
    type GoalChartModel,
    buildGoalValueChart,
    buildGoalSavingChart,
    isValueGoal
} from './GoalChart.ts';

const props = defineProps<{
    f7route: Router.Route;
    f7router: Router.Router;
}>();

const { tt } = useI18n();
const { routeBackOnError, showConfirm, showToast } = useI18nUIComponents();
const {
    formatGoalAmount,
    formatCompactAmount,
    formatGoalDateText,
    formatDateValue,
    formatMonthYear,
    formatShortMonth,
    formatShortMonthYear,
    formatLongMonth
} = useGoalDisplay();
const { today, loading, buildGoalView, reload } = useGoalPageBase();

const goalsStore = useGoalsStore();

const goalId = ref<string>(props.f7route.query['id'] || '');
const loaded = ref<boolean>(false);
const loadingError = ref<unknown | null>(null);
const whatIfRate = ref<number>(0);

const goal = computed<Goal | null>(() => goalsStore.getGoal(goalId.value));
const view = computed<GoalView | null>(() => loaded.value && goal.value ? buildGoalView(goal.value) : null);
const currentYearMonth = computed<number>(() => today.value.year * 100 + today.value.month);
const currentMonthName = computed<string>(() => formatLongMonth(currentYearMonth.value));

const averageRate = computed<number | null>(() => view.value ? view.value.progress.monthlyRate : null);
const range = computed<GoalRateRange | null>(() => view.value && isValueGoal(view.value.goal.type) ? rateRange(view.value.series) : null);

const showWhatIf = computed<boolean>(() => !!view.value && isValueGoal(view.value.goal.type) && !view.value.progress.reached);

const whatIfMax = computed<number>(() => {
    const candidates = [Math.abs(averageRate.value ?? 0) * 2, (view.value?.progress.requiredPerMonth ?? 0) * 1.5, 10000];
    const max = Math.max(...candidates);
    const step = getRoundStep(max);
    return Math.ceil(max / step) * step;
});

const whatIfStep = computed<number>(() => getRoundStep(whatIfMax.value / 50));
const isWhatIfChanged = computed<boolean>(() => Math.round(whatIfRate.value) !== Math.round(getDefaultWhatIfRate()));

// the rate used for the forecast: the what-if rate when it was changed, otherwise the average
const effectiveRate = computed<number | null>(() => {
    if (showWhatIf.value && isWhatIfChanged.value) {
        return whatIfRate.value;
    }

    return averageRate.value;
});

const effectiveForecast = computed<GoalForecast | null>(() => {
    if (!view.value || !isValueGoal(view.value.goal.type)) {
        return null;
    }

    return forecastGoal(view.value.progress.current, view.value.goal.targetAmount, effectiveRate.value, today.value);
});

const badgeStatus = computed<GoalStatus>(() => {
    if (!view.value) {
        return GoalStatus.NoDeadline;
    }

    const progress = view.value.progress;

    if (showWhatIf.value && isWhatIfChanged.value && progress.hasDeadline && progress.status !== GoalStatus.Reached) {
        return isForecastOnTime(view.value.goal, effectiveForecast.value) ? GoalStatus.OnTrack : GoalStatus.Behind;
    }

    return progress.status;
});

const projectedPercent = computed<number | null>(() => {
    if (!view.value || view.value.goal.type !== GoalType.MonthlySaving || view.value.progress.projectedMonthEnd === null || view.value.goal.targetAmount <= 0) {
        return null;
    }

    return view.value.progress.projectedMonthEnd / view.value.goal.targetAmount * 100;
});

const chartFormatters = computed<GoalChartFormatters>(() => {
    const currency = goal.value?.currency ?? '';

    return {
        amount: (value: number) => formatGoalAmount(value, currency),
        compactAmount: formatCompactAmount,
        shortMonth: formatShortMonth,
        shortMonthYear: formatShortMonthYear
    };
});

const chartModel = computed<GoalChartModel | null>(() => {
    if (!view.value) {
        return null;
    }

    if (view.value.goal.type === GoalType.MonthlySaving) {
        return view.value.series.length ? buildGoalSavingChart(view.value, chartFormatters.value) : null;
    }

    return buildGoalValueChart(view.value, today.value, effectiveRate.value, range.value, chartFormatters.value);
});

// full months since the goal started, for monthly saving goals
const savingMonths = computed<{ hits: number, total: number, average: number | null }>(() => {
    if (!view.value || view.value.goal.type !== GoalType.MonthlySaving) {
        return { hits: 0, total: 0, average: null };
    }

    const startDate = parseGoalDate(view.value.goal.startDate);
    const startYearMonth = startDate ? getGoalDateYearMonth(startDate) : 0;
    const months = view.value.series.filter(item => item.complete && item.yearMonth >= startYearMonth);
    const target = view.value.goal.targetAmount;

    return {
        hits: months.filter(item => item.value >= target).length,
        total: months.length,
        average: months.length ? months.reduce((sum, item) => sum + item.value, 0) / months.length : null
    };
});

const chartNote = computed<string>(() => {
    if (!view.value) {
        return '';
    }

    if (view.value.goal.type === GoalType.MonthlySaving) {
        const months = savingMonths.value;

        if (!months.total || months.average === null) {
            return '';
        }

        return `Hit ${months.hits} of the last ${months.total} ${months.total === 1 ? 'month' : 'months'} · average ${formatAmount(months.average)}`;
    }

    if (chartModel.value && !chartModel.value.hitPoint && effectiveForecast.value && effectiveForecast.value.months > 0) {
        return `Reached ${formatMonthYear(effectiveForecast.value.date)}, beyond the chart`;
    }

    return '';
});

const habitText = computed<string>(() => {
    const rate = averageRate.value;

    if (rate === null) {
        return 'Not enough history';
    }

    if (view.value?.goal.type === GoalType.MonthlySaving) {
        return `${formatAmount(rate)} / month`;
    }

    return `${formatGoalAmount(rate, goal.value?.currency ?? '', true)} / month`;
});

const startText = computed<string>(() => {
    if (!goal.value) {
        return '';
    }

    if (goal.value.type === GoalType.MonthlySaving) {
        const startDate = parseGoalDate(goal.value.startDate);
        return startDate ? formatMonthYear(startDate) : '';
    }

    return `${formatGoalDateText(goal.value.startDate)} · ${formatAmount(goal.value.startAmount)}`;
});

const story = computed<{ headline: string, sub: string }>(() => {
    if (!view.value) {
        return { headline: '', sub: '' };
    }

    if (view.value.goal.type === GoalType.MonthlySaving) {
        return getSavingStory(view.value);
    }

    return getValueStory(view.value);
});

function getRoundStep(value: number): number {
    if (value <= 100) {
        return 100;
    }

    const magnitude = Math.pow(10, Math.floor(Math.log10(value)));
    const normalized = value / magnitude;

    if (normalized <= 1) {
        return magnitude;
    } else if (normalized <= 2) {
        return 2 * magnitude;
    } else if (normalized <= 5) {
        return 5 * magnitude;
    }

    return 10 * magnitude;
}

function getDefaultWhatIfRate(): number {
    return Math.max(Math.round(averageRate.value ?? view.value?.progress.requiredPerMonth ?? 0), 0);
}

function formatAmount(amount: number | null): string {
    if (amount === null) {
        return '';
    }

    return formatGoalAmount(amount, goal.value?.currency ?? '');
}

function getValueStory(view: GoalView): { headline: string, sub: string } {
    const goal = view.goal;
    const progress = view.progress;
    const target = formatAmount(goal.targetAmount);
    const targetDate = parseGoalDate(goal.targetDate);
    const rate = effectiveRate.value;
    const forecast = effectiveForecast.value;
    const whatIf = showWhatIf.value && isWhatIfChanged.value;
    const averageText = averageRate.value !== null ? `Your average over the last ${GOAL_RATE_MONTHS} months is ${formatGoalAmount(averageRate.value, goal.currency, true)}/month.` : '';

    if (progress.reached) {
        return {
            headline: `You reached ${target}`,
            sub: progress.current > goal.targetAmount ? `You are ${formatAmount(progress.current - goal.targetAmount)} above your goal.` : ''
        };
    }

    if (rate === null) {
        return {
            headline: 'Not enough history to forecast yet',
            sub: progress.requiredPerMonth !== null && targetDate
                ? `Save ${formatAmount(progress.requiredPerMonth)}/month to reach ${target} by ${formatDateValue(targetDate)}. Forecasts appear after a couple of full months.`
                : 'Forecasts use the change between full months, so check back after a month or two.'
        };
    }

    if (!forecast) {
        const needed = progress.requiredPerMonth !== null && targetDate ? ` Save ${formatAmount(progress.requiredPerMonth)}/month to make it by ${formatDateValue(targetDate)}.` : '';

        return {
            headline: rate <= 0 ? `At this pace you won't reach ${target}` : `At this pace ${target} is more than 50 years away`,
            sub: (whatIf ? '' : averageText) + needed
        };
    }

    const reachText = formatMonthYear(forecast.date);
    const prefix = whatIf ? `Saving ${formatAmount(rate)} a month you'd reach ${target} in ${reachText}` : '';

    if (targetDate) {
        const onTime = isForecastOnTime(goal, forecast);
        const weeks = Math.round(Math.abs(getMonthsBetween(forecast.date, targetDate)) * AVERAGE_DAYS_PER_MONTH / 7);
        const dateText = formatDateValue(targetDate);
        let sub = '';

        if (onTime) {
            sub = weeks > 0 ? `About ${weeks} ${weeks === 1 ? 'week' : 'weeks'} before your ${dateText} date.` : `Right on your ${dateText} date.`;
        } else {
            sub = `About ${weeks} ${weeks === 1 ? 'week' : 'weeks'} after your ${dateText} date`;
            sub += progress.requiredPerMonth !== null ? ` — save ${formatAmount(progress.requiredPerMonth)}/month to make it.` : '.';
        }

        return {
            headline: prefix || (onTime ? `On your current habit you'll reach ${target} in ${reachText}` : `At this pace you'll reach ${target} in ${reachText}`),
            sub: whatIf ? sub : `${sub} ${averageText}`.trim()
        };
    }

    let sub = whatIf ? '' : `You add about ${formatAmount(rate)} a month.`;

    if (!whatIf && range.value && range.value.low > 0 && range.value.high > range.value.low) {
        const slow = forecastGoal(progress.current, goal.targetAmount, range.value.low, today.value);
        const fast = forecastGoal(progress.current, goal.targetAmount, range.value.high, today.value);

        if (slow && fast) {
            sub += ` In slower months (${formatAmount(range.value.low)}) it's ${formatMonthYear(slow.date)}; in stronger ones (${formatAmount(range.value.high)}) ${formatMonthYear(fast.date)}.`;
        }
    }

    return {
        headline: prefix || `At your typical month you'll pass ${target} around ${reachText}`,
        sub: sub.trim()
    };
}

function getSavingStory(view: GoalView): { headline: string, sub: string } {
    const progress = view.progress;
    const target = view.goal.targetAmount;
    const monthName = currentMonthName.value;
    const daysLeft = getDaysLeftInMonth(today.value);
    const saved = formatAmount(progress.current);

    if (progress.reached) {
        return {
            headline: `You've saved ${saved} in ${monthName} — goal hit`,
            sub: progress.current > target ? `That's ${formatAmount(progress.current - target)} more than your goal.` : ''
        };
    }

    const projected = progress.projectedMonthEnd;

    if (projected === null) {
        return {
            headline: `${saved} saved so far in ${monthName}`,
            sub: `${formatAmount(target - progress.current)} to go${daysLeft > 0 ? ` in the next ${daysLeft} ${daysLeft === 1 ? 'day' : 'days'}` : ''}. A forecast appears after your first full month.`
        };
    }

    const short = target - projected;
    const headline = short > 0
        ? `${monthName} will likely land near ${formatAmount(projected)} — about ${formatAmount(short)} short`
        : `${monthName} will likely land near ${formatAmount(projected)} — on target`;
    const usual = projected - progress.current;
    let sub = `${saved} saved so far`;

    if (daysLeft > 0 && Math.round(usual) !== 0) {
        sub += `, plus the ~${formatAmount(usual)} you usually ${usual > 0 ? 'net' : 'lose'} in a month's last ${daysLeft} ${daysLeft === 1 ? 'day' : 'days'}.`;
    } else {
        sub += '.';
    }

    if (short > 0) {
        sub += ` Spend ${formatAmount(short)} less before ${formatDateValue(getMonthEndDate(currentYearMonth.value))} to hit it.`;
    }

    return { headline, sub };
}

function onWhatIfChange(value: number): void {
    whatIfRate.value = value;
}

function resetWhatIf(): void {
    whatIfRate.value = getDefaultWhatIfRate();
}

function remove(): void {
    const currentGoal = goal.value;

    if (!currentGoal) {
        return;
    }

    showConfirm('Are you sure you want to delete this goal?', () => {
        showLoading();

        goalsStore.deleteGoal({ goal: currentGoal }).then(() => {
            hideLoading();
            showToast('Goal deleted');
            props.f7router.back();
        }).catch(error => {
            hideLoading();
            handleError(error);
        });
    });
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function handleError(error: any): void {
    if (!error?.processed) {
        showToast(error?.message || error);
    }
}

function load(force: boolean): Promise<void> {
    return reload(force).then(() => {
        if (!goalsStore.getGoal(goalId.value)) {
            throw { message: 'Unable to retrieve goal' };
        }

        loaded.value = true;
    });
}

function onRefresh(done: () => void): void {
    load(true).then(() => done()).catch(error => {
        done();
        handleError(error);
    });
}

function onPageAfterIn(): void {
    routeBackOnError(props.f7router, loadingError);
}

watch(averageRate, () => {
    whatIfRate.value = getDefaultWhatIfRate();
}, { immediate: true });

// the goal may have changed type or account on the edit page
watch(() => goal.value ? `${goal.value.type}-${goal.value.accountId}-${goal.value.assetMode}` : '', (newValue, oldValue) => {
    if (loaded.value && oldValue && newValue && newValue !== oldValue) {
        load(false).catch(handleError);
    }
});

load(false).catch(error => {
    loadingError.value = error;
    handleError(error);
});
</script>

<style>
.goal-mobile-detail-summary {
    display: flex;
    flex-direction: column;
    gap: 10px;
}

.goal-mobile-detail-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
}

.goal-mobile-detail-overline {
    font-size: 12px;
    opacity: 0.7;
}

.goal-mobile-detail-headline {
    font-size: 19px;
    font-weight: 700;
    line-height: 1.3;
}

.goal-mobile-detail-sub {
    font-size: 13px;
    opacity: 0.75;
    line-height: 1.45;
}

.goal-mobile-whatif-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin-bottom: 8px;
}

.goal-mobile-whatif-value {
    font-weight: 600;
}

.goal-mobile-legend {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 12px;
    font-size: 11px;
    opacity: 0.8;
}

.goal-mobile-legend > span {
    display: inline-flex;
    align-items: center;
    gap: 5px;
}

.goal-mobile-legend-line {
    display: inline-block;
    width: 16px;
    height: 0;
    border-top: 2.5px solid var(--f7-theme-color);
}

.goal-mobile-legend-dashed {
    border-top-style: dashed;
    border-top-width: 2px;
}

.goal-mobile-legend-pace {
    border-top: 2px dashed #8c847e;
}

.goal-mobile-legend-box {
    display: inline-block;
    width: 12px;
    height: 10px;
    border-radius: 2px;
    background-color: rgba(var(--f7-theme-color-rgb), 0.18);
}

.goal-mobile-legend-solid {
    background-color: var(--f7-theme-color);
}

.goal-mobile-legend-hatch {
    background: repeating-linear-gradient(45deg, var(--f7-theme-color) 0 2px, rgba(var(--f7-theme-color-rgb), 0.18) 2px 6px);
}

.goal-mobile-chart-note {
    font-size: 12px;
    opacity: 0.7;
    margin-top: 4px;
}
</style>
