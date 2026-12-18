<template>
    <v-dialog width="1100" :persistent="false" v-model="showState">
        <v-card class="pa-2 pa-sm-4 pa-md-6" v-if="item">
            <template #title>
                <div class="d-flex align-start ga-4">
                    <div class="d-flex flex-column ga-1 goal-forecast-heading">
                        <span class="text-overline text-medium-emphasis goal-forecast-overline">{{ item.goal.name }} · {{ subtitle }}</span>
                        <span class="text-headline-small font-weight-bold goal-forecast-headline">{{ headline }}</span>
                        <span class="text-body-medium text-medium-emphasis goal-forecast-sub">{{ subline }}</span>
                    </div>
                    <v-spacer/>
                    <v-chip class="flex-shrink-0" size="small" variant="tonal" :color="badge.color">{{ badge.name }}</v-chip>
                </div>
            </template>

            <v-card-text>
                <div class="d-flex align-center justify-center goal-forecast-placeholder" v-if="!item.dataReady">
                    <v-progress-circular indeterminate v-if="loadingHistory"/>
                    <span class="text-medium-emphasis" v-else>History could not be loaded</span>
                </div>

                <template v-else-if="isSavingGoal">
                    <div class="d-flex flex-wrap align-center ga-4 text-body-small text-medium-emphasis mb-2">
                        <span v-if="savingHistorySummary">{{ savingHistorySummary }}</span>
                    </div>
                    <goal-saving-chart :months="item.series"
                                       :start-year-month="startYearMonth"
                                       :target="item.progress.target"
                                       :projected-month-end="item.progress.projectedMonthEnd"
                                       :currency="item.goal.currency"/>
                </template>

                <template v-else>
                    <div class="goal-what-if d-flex flex-wrap align-center ga-4 mb-4" v-if="!item.progress.reached">
                        <label class="text-body-medium font-weight-bold text-no-wrap" for="goal-what-if-rate">What if I save</label>
                        <v-slider id="goal-what-if-rate" class="goal-what-if-slider" color="primary" hide-details
                                  :min="0" :max="sliderMax" :step="sliderStep"
                                  v-model="whatIfRate"/>
                        <span class="text-title-medium font-weight-bold text-no-wrap goal-what-if-value">{{ formatGoalAmount(whatIfRate, item.goal.currency) }} / month</span>
                        <v-btn size="small" variant="outlined" color="default"
                               :disabled="averageRate === null || whatIfRate === roundedAverageRate"
                               @click="resetRate">Reset to my average</v-btn>
                    </div>
                    <goal-forecast-chart :history="historyPoints"
                                         :current="item.progress.current"
                                         :target="item.progress.target"
                                         :currency="item.goal.currency"
                                         :today="today"
                                         :rate="item.progress.reached ? null : whatIfRate"
                                         :forecast-x="forecast ? forecast.months : null"
                                         :band="item.goal.type === GoalType.TotalAssets ? item.rateRange : null"
                                         :pace="pace"
                                         :target-date-x="targetDateX"
                                         :value-name="valueName"
                                         :projection-name="whatIfRate === roundedAverageRate ? 'At your current habit' : 'At this pace'"
                                         :pace-name="targetDate ? `Pace needed for ${formatGoalDay(targetDate)}` : undefined"/>
                </template>

                <div class="text-body-small text-medium-emphasis mt-4">
                    Projections extend your own recent months forward. Hover the chart for each month's value.
                </div>
            </v-card-text>

            <v-card-actions>
                <v-btn color="default" variant="text" :prepend-icon="mdiPencilOutline" @click="emit('edit', item)">{{ tt('Edit') }}</v-btn>
                <v-btn color="error" variant="text" :prepend-icon="mdiDeleteOutline" @click="emit('delete', item)">{{ tt('Delete') }}</v-btn>
                <v-spacer/>
                <v-btn color="secondary" variant="tonal" @click="showState = false">{{ tt('Close') }}</v-btn>
            </v-card-actions>
        </v-card>
    </v-dialog>
</template>

<script setup lang="ts">
import GoalForecastChart, { type GoalForecastChartPace, type GoalForecastChartPoint } from '@/components/desktop/GoalForecastChart.vue';
import GoalSavingChart from '@/components/desktop/GoalSavingChart.vue';

import { ref, computed, watch } from 'vue';

import { useI18n } from '@/locales/helpers.ts';
import {
    type GoalViewItem,
    type GoalStatusDisplayInfo,
    useGoalDisplay,
    getGoalStatusDisplayInfo,
    getGoalSubtitle,
    getGoalValueName
} from '@/views/desktop/goals/GoalPageBase.ts';

import { GoalType } from '@/models/goal.ts';

import {
    type GoalForecast,
    type YearMonthDayValue,
    AVERAGE_DAYS_PER_MONTH,
    GOAL_RATE_MONTHS,
    GoalStatus,
    compareGoalDates,
    forecastGoal,
    getGoalDateYearMonth,
    getMonthsBetween,
    isForecastOnTime,
    parseGoalDate
} from '@/lib/goal.ts';
import { getDaysInMonth } from '@/lib/category_budget.ts';

import {
    mdiPencilOutline,
    mdiDeleteOutline
} from '@mdi/js';

const props = defineProps<{
    show: boolean;
    item: GoalViewItem | null;
    today: YearMonthDayValue;
    loadingHistory: boolean;
}>();

const emit = defineEmits<{
    (e: 'update:show', value: boolean): void;
    (e: 'edit', item: GoalViewItem): void;
    (e: 'delete', item: GoalViewItem): void;
}>();

const { tt } = useI18n();
const { formatGoalAmount, formatGoalDay, formatGoalMonth, formatGoalMonthName } = useGoalDisplay();

const whatIfRate = ref<number>(0);

const showState = computed<boolean>({
    get: () => props.show,
    set: (value: boolean) => emit('update:show', value)
});

const isSavingGoal = computed<boolean>(() => props.item?.goal.type === GoalType.MonthlySaving);
const subtitle = computed<string>(() => props.item ? getGoalSubtitle(props.item.goal, props.item.account) : '');
const valueName = computed<string>(() => props.item ? getGoalValueName(props.item.goal) : '');
const targetDate = computed<YearMonthDayValue | null>(() => props.item && !isSavingGoal.value ? parseGoalDate(props.item.goal.targetDate) : null);
const targetDateX = computed<number | null>(() => targetDate.value ? getMonthsBetween(props.today, targetDate.value) : null);
const startYearMonth = computed<number>(() => {
    const startDate = props.item ? parseGoalDate(props.item.goal.startDate) : null;
    return startDate ? getGoalDateYearMonth(startDate) : 0;
});

const averageRate = computed<number | null>(() => props.item?.progress.monthlyRate ?? null);
const roundedAverageRate = computed<number | null>(() => averageRate.value === null ? null : roundToStep(Math.max(averageRate.value, 0)));
const completeMonthCount = computed<number>(() => props.item ? props.item.series.filter(month => month.complete).length : 0);

const sliderMax = computed<number>(() => {
    const progress = props.item?.progress;

    if (!progress) {
        return 100;
    }

    const candidates = [
        (averageRate.value ?? 0) * 2,
        (progress.requiredPerMonth ?? 0) * 1.5,
        progress.remaining / 12
    ];

    return getNiceCeil(Math.max(...candidates, 100));
});

const sliderStep = computed<number>(() => getNiceCeil(sliderMax.value / 100));

const forecast = computed<GoalForecast | null>(() => {
    if (!props.item || isSavingGoal.value) {
        return null;
    }

    return forecastGoal(props.item.progress.current, props.item.progress.target, whatIfRate.value, props.today);
});

const historyPoints = computed<GoalForecastChartPoint[]>(() => {
    if (!props.item) {
        return [];
    }

    const points: GoalForecastChartPoint[] = [];

    for (const month of props.item.series) {
        if (!month.complete) {
            continue;
        }

        const year = Math.floor(month.yearMonth / 100);
        const monthOfYear = month.yearMonth % 100;
        const x = getMonthsBetween(props.today, { year: year, month: monthOfYear, day: getDaysInMonth(month.yearMonth) });

        if (x <= 0) {
            points.push({ x: x, value: month.value });
        }
    }

    return points;
});

const pace = computed<GoalForecastChartPace | null>(() => {
    const item = props.item;
    const startDate = item ? parseGoalDate(item.goal.startDate) : null;

    if (!item || !targetDate.value || !startDate || targetDateX.value === null || item.progress.reached) {
        return null;
    }

    return {
        fromX: getMonthsBetween(props.today, startDate),
        fromValue: item.goal.startAmount,
        toX: targetDateX.value,
        toValue: item.goal.targetAmount
    };
});

const badge = computed<GoalStatusDisplayInfo>(() => {
    const item = props.item;

    if (!item) {
        return getGoalStatusDisplayInfo(GoalType.AccountBalance, GoalStatus.NoDeadline);
    }

    if (isSavingGoal.value || item.progress.reached || !targetDate.value) {
        return getGoalStatusDisplayInfo(item.goal.type, item.progress.status);
    }

    if (whatIfRate.value === roundedAverageRate.value) {
        return getGoalStatusDisplayInfo(item.goal.type, item.progress.status);
    }

    // the badge follows the what-if rate
    return getGoalStatusDisplayInfo(item.goal.type, isForecastOnTime(item.goal, forecast.value) ? GoalStatus.OnTrack : GoalStatus.Behind);
});

const headline = computed<string>(() => {
    const item = props.item;

    if (!item) {
        return '';
    }

    const currency = item.goal.currency;
    const progress = item.progress;

    if (isSavingGoal.value) {
        const monthName = formatGoalMonthName(props.today.year * 100 + props.today.month);

        if (progress.reached) {
            return `You've saved ${formatGoalAmount(progress.current, currency)} in ${monthName} — goal hit`;
        } else if (progress.projectedMonthEnd === null) {
            return `${formatGoalAmount(progress.current, currency)} saved in ${monthName} so far`;
        } else if (progress.projectedMonthEnd >= progress.target) {
            return `${monthName} will likely land near ${formatGoalAmount(progress.projectedMonthEnd, currency)} — about ${formatGoalAmount(progress.projectedMonthEnd - progress.target, currency)} above your goal`;
        }

        return `${monthName} will likely land near ${formatGoalAmount(progress.projectedMonthEnd, currency)} — about ${formatGoalAmount(progress.target - progress.projectedMonthEnd, currency)} short`;
    }

    const target = formatGoalAmount(progress.target, currency);

    if (progress.reached) {
        return `You've reached ${target}`;
    } else if (!forecast.value) {
        return `At this pace you won't reach ${target}`;
    } else if (item.goal.type === GoalType.TotalAssets && whatIfRate.value === roundedAverageRate.value) {
        return `At your typical month you'll pass ${target} around ${formatGoalMonth(forecast.value.date)}`;
    } else if (whatIfRate.value === roundedAverageRate.value) {
        return `On your current habit you'll reach ${target} in ${formatGoalMonth(forecast.value.date)}`;
    }

    return `At this pace you'll reach ${target} in ${formatGoalMonth(forecast.value.date)}`;
});

const subline = computed<string>(() => {
    const item = props.item;

    if (!item) {
        return '';
    }

    const currency = item.goal.currency;
    const progress = item.progress;

    if (isSavingGoal.value) {
        if (progress.reached) {
            return `Your goal is ${formatGoalAmount(progress.target, currency)} a month. Anything more this month is a bonus.`;
        } else if (progress.projectedMonthEnd === null || progress.monthlyRate === null) {
            return 'There are no full months yet to learn your habit from, so the month end is not projected.';
        }

        const totalDays = getDaysInMonth(props.today.year * 100 + props.today.month);
        const daysLeft = Math.max(totalDays - props.today.day, 0);
        const extra = progress.projectedMonthEnd - progress.current;
        const parts = [`${formatGoalAmount(progress.current, currency)} saved so far, plus the ~${formatGoalAmount(extra, currency)} you usually net in a month's last ${daysLeft} days.`];

        if (progress.projectedMonthEnd < progress.target) {
            parts.push(`Spend ${formatGoalAmount(progress.target - progress.projectedMonthEnd, currency)} less before ${formatGoalDay({ year: props.today.year, month: props.today.month, day: totalDays })} to hit it.`);
        }

        return parts.join(' ');
    }

    if (progress.reached) {
        return `${valueName.value} is ${formatGoalAmount(progress.current, currency)} now.`;
    }

    const parts: string[] = [];

    if (targetDate.value && compareGoalDates(props.today, targetDate.value) > 0) {
        parts.push(`Your target date ${formatGoalDay(targetDate.value)} has passed.`);
    } else if (targetDate.value && forecast.value) {
        const weeks = Math.round(getMonthsBetween(forecast.value.date, targetDate.value) * AVERAGE_DAYS_PER_MONTH / 7);

        if (weeks > 0) {
            parts.push(`About ${weeks} weeks before your ${formatGoalDay(targetDate.value)} date.`);
        } else if (weeks === 0) {
            parts.push(`Right on your ${formatGoalDay(targetDate.value)} date.`);
        } else {
            parts.push(`About ${-weeks} weeks after your ${formatGoalDay(targetDate.value)} date — save ${formatGoalAmount(progress.requiredPerMonth ?? 0, currency)}/month to make it.`);
        }
    } else if (targetDate.value && progress.requiredPerMonth !== null) {
        parts.push(`Save ${formatGoalAmount(progress.requiredPerMonth, currency)}/month to make it by ${formatGoalDay(targetDate.value)}.`);
    }

    if (item.goal.type === GoalType.TotalAssets && item.rateRange && averageRate.value !== null && averageRate.value > 0) {
        const slow = forecastGoal(progress.current, progress.target, item.rateRange.low, props.today);
        const fast = forecastGoal(progress.current, progress.target, item.rateRange.high, props.today);
        parts.push(`You add about ${formatGoalAmount(averageRate.value, currency)} a month. In slower months (${formatGoalAmount(item.rateRange.low, currency)}) it's ${slow ? formatGoalMonth(slow.date) : 'out of reach'}; in stronger ones (${formatGoalAmount(item.rateRange.high, currency)}) ${fast ? formatGoalMonth(fast.date) : 'out of reach'}.`);
    } else if (averageRate.value !== null) {
        const months = Math.min(GOAL_RATE_MONTHS, Math.max(completeMonthCount.value - 1, 1));
        parts.push(`Your average over the last ${months} months is ${formatGoalAmount(averageRate.value, currency, true)}/month.`);
    } else {
        parts.push('There is not enough history yet to measure your habit.');
    }

    return parts.join(' ');
});

const savingHistorySummary = computed<string>(() => {
    const item = props.item;

    if (!item || !item.progress.history.length) {
        return '';
    }

    const hits = item.progress.history.filter(month => month.hit).length;
    const average = item.progress.monthlyRate;
    let text = `Hit ${hits} of the last ${item.progress.history.length} months`;

    if (average !== null) {
        text += ` · average ${formatGoalAmount(average, item.goal.currency)}`;
    }

    return text;
});

function getNiceCeil(value: number): number {
    if (value <= 1) {
        return 1;
    }

    const magnitude = Math.pow(10, Math.floor(Math.log10(value)));
    const normalized = value / magnitude;

    for (const nice of [1, 2, 2.5, 5, 10]) {
        if (normalized <= nice) {
            return nice * magnitude;
        }
    }

    return 10 * magnitude;
}

function roundToStep(value: number): number {
    const step = sliderStep.value;
    return Math.round(value / step) * step;
}

function resetRate(): void {
    const item = props.item;

    if (!item) {
        whatIfRate.value = 0;
        return;
    }

    if (roundedAverageRate.value !== null) {
        whatIfRate.value = roundedAverageRate.value;
    } else if (item.progress.requiredPerMonth !== null) {
        whatIfRate.value = roundToStep(item.progress.requiredPerMonth);
    } else {
        whatIfRate.value = 0;
    }
}

watch(() => [props.item?.goal.id, props.item?.dataReady, props.show], () => {
    resetRate();
}, { immediate: true });
</script>

<style>
.goal-forecast-heading {
    min-width: 0;
    white-space: normal;
}

.goal-forecast-overline {
    line-height: 1.4;
}

.goal-forecast-headline {
    line-height: 1.3;
}

.goal-forecast-sub {
    line-height: 1.5;
    max-width: 80ch;
}

.goal-forecast-placeholder {
    height: 320px;
}

.goal-what-if {
    padding: 8px 16px;
    border-radius: 12px;
    background-color: rgba(var(--v-theme-on-surface), 0.04);
}

.goal-what-if-slider {
    flex: 1 1 240px;
    min-width: 200px;
}

.goal-what-if-value {
    min-width: 140px;
    text-align: end;
    font-variant-numeric: tabular-nums;
}
</style>
