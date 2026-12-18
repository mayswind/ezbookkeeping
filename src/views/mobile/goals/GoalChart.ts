import { GoalType } from '@/models/goal.ts';

import {
    type GoalRateRange,
    type YearMonthDayValue,
    addMonthsToDate,
    forecastGoal,
    getGoalDateYearMonth,
    getMonthsBetween,
    parseGoalDate
} from '@/lib/goal.ts';

import { type GoalView, getMonthEndDate } from './GoalPageBase.ts';

// the furthest a projection is drawn, in months from today
const GOAL_CHART_MAX_HORIZON_MONTHS: number = 36;

export interface GoalChartPoint {
    readonly x: number;
    readonly y: number;
}

export interface GoalChartBar {
    readonly x: number;
    readonly value: number;
    readonly extra: number; // expected rest of the month, drawn hatched on top
    readonly current: boolean;
    readonly muted: boolean; // before the goal started
}

export interface GoalChartColumn {
    readonly x: number;
    readonly readout: string;
}

export interface GoalChartXTick {
    readonly x: number;
    readonly label: string;
}

export interface GoalChartYTick {
    readonly value: number;
    readonly label: string;
}

export interface GoalChartModel {
    readonly kind: 'line' | 'bar';
    readonly xMin: number;
    readonly xMax: number;
    readonly yMin: number;
    readonly yMax: number;
    readonly actual: GoalChartPoint[];
    readonly projection: GoalChartPoint[];
    readonly pace: GoalChartPoint[];
    readonly band: GoalChartPoint[];
    readonly bars: GoalChartBar[];
    readonly target: number;
    readonly targetLabel: string;
    readonly deadlineX: number | null;
    readonly nowPoint: GoalChartPoint | null;
    readonly hitPoint: GoalChartPoint | null;
    readonly xTicks: GoalChartXTick[];
    readonly yTicks: GoalChartYTick[];
    readonly columns: GoalChartColumn[];
}

export interface GoalChartFormatters {
    readonly amount: (value: number) => string;
    readonly compactAmount: (value: number) => string;
    readonly shortMonth: (yearMonth: number) => string;
    readonly shortMonthYear: (yearMonth: number) => string;
}

function getNiceStep(range: number, count: number): number {
    const rough = range / Math.max(count, 1);

    if (rough <= 0) {
        return 1;
    }

    const magnitude = Math.pow(10, Math.floor(Math.log10(rough)));
    const normalized = rough / magnitude;
    let nice = 10;

    if (normalized <= 1) {
        nice = 1;
    } else if (normalized <= 2) {
        nice = 2;
    } else if (normalized <= 2.5) {
        nice = 2.5;
    } else if (normalized <= 5) {
        nice = 5;
    }

    return nice * magnitude;
}

function getYAxis(low: number, high: number, formatters: GoalChartFormatters): { yMin: number, yMax: number, yTicks: GoalChartYTick[] } {
    if (high <= low) {
        high = low + 100;
    }

    const step = getNiceStep(high - low, 4);
    const yMin = Math.floor(low / step) * step;
    const yMax = Math.ceil(high / step) * step;
    const yTicks: GoalChartYTick[] = [];

    for (let value = yMin; value <= yMax + step / 2; value += step) {
        yTicks.push({ value: value, label: formatters.compactAmount(value) });
    }

    return { yMin, yMax, yTicks };
}

function getYearMonthAfter(today: YearMonthDayValue, months: number): number {
    return getGoalDateYearMonth(addMonthsToDate(today, months));
}

// Line chart of an account balance or total assets goal: month-end values, projection at `rate`,
// the pace needed for the target date (when there is one) or the range of slow to strong months (when there is none)
export function buildGoalValueChart(view: GoalView, today: YearMonthDayValue, rate: number | null, range: GoalRateRange | null, formatters: GoalChartFormatters): GoalChartModel {
    const goal = view.goal;
    const current = view.progress.current;
    const target = goal.targetAmount;
    const startDate = parseGoalDate(goal.startDate);
    const targetDate = parseGoalDate(goal.targetDate);
    const deadlineX = targetDate ? getMonthsBetween(today, targetDate) : null;
    const forecast = forecastGoal(current, target, rate, today);

    const actual: GoalChartPoint[] = view.series.map(item => ({
        x: item.complete ? getMonthsBetween(today, getMonthEndDate(item.yearMonth)) : 0,
        y: item.value
    }));

    if (!actual.length) {
        actual.push({ x: 0, y: current });
    }

    const xMin = Math.min((actual[0] as GoalChartPoint).x, 0);
    let horizon = 12;

    if (forecast && forecast.months > 0) {
        horizon = Math.max(6, Math.ceil(forecast.months) + 2);
    }

    if (deadlineX !== null && deadlineX > 0) {
        horizon = Math.max(horizon, Math.ceil(deadlineX) + 1);
    }

    const xMax = Math.min(horizon, GOAL_CHART_MAX_HORIZON_MONTHS);
    const values: number[] = actual.map(point => point.y);
    values.push(target);

    // projection at the current (or what-if) habit, stopping where it reaches the target
    const projection: GoalChartPoint[] = [];
    let hitPoint: GoalChartPoint | null = null;

    if (!view.progress.reached && rate !== null) {
        const endX = forecast ? Math.min(forecast.months, xMax) : xMax;
        const endY = current + rate * endX;
        projection.push({ x: 0, y: current }, { x: endX, y: endY });
        values.push(endY);

        if (forecast && forecast.months <= xMax) {
            hitPoint = { x: forecast.months, y: target };
        }
    }

    // straight line from where the goal started to the target on the target date
    const pace: GoalChartPoint[] = [];

    if (startDate && deadlineX !== null && !view.progress.reached) {
        const startX = getMonthsBetween(today, startDate);

        if (deadlineX > startX) {
            const valueAt = (x: number): number => goal.startAmount + (target - goal.startAmount) * (x - startX) / (deadlineX - startX);
            const fromX = Math.max(startX, xMin);
            const toX = Math.min(deadlineX, xMax);

            if (toX > fromX) {
                pace.push({ x: fromX, y: valueAt(fromX) }, { x: toX, y: valueAt(toX) });
                values.push(valueAt(fromX));
            }
        }
    }

    // slow (25th percentile) to strong (75th percentile) months, when there is no target date
    const band: GoalChartPoint[] = [];

    if (deadlineX === null && range && range.high > 0 && !view.progress.reached) {
        const highX = Math.min((target - current) / range.high, xMax);
        const lowX = range.low > 0 ? Math.min((target - current) / range.low, xMax) : xMax;
        const highY = current + range.high * highX;

        band.push({ x: 0, y: current }, { x: highX, y: highY });

        // the strong months reach the target first, so the band follows the target line until the slow months do
        if (highY >= target - 1 && lowX > highX) {
            band.push({ x: lowX, y: target });
        }

        band.push({ x: lowX, y: current + range.low * lowX });
    }

    const low = Math.min(...values);
    const high = Math.max(...values);
    const padding = (high - low) * 0.1;
    const axis = getYAxis(low >= 0 ? Math.max(0, low - padding) : low - padding, high + padding * 0.5, formatters);

    const tickStep = xMax - xMin > 24 ? 6 : 3;
    const xTicks: GoalChartXTick[] = [];

    for (let x = Math.ceil(xMin / tickStep) * tickStep; x <= xMax; x += tickStep) {
        xTicks.push({ x: x, label: formatters.shortMonth(getYearMonthAfter(today, x)) });
    }

    const columns: GoalChartColumn[] = [];

    for (let i = 0; i < view.series.length; i++) {
        const item = view.series[i];
        const point = actual[i];

        if (item && point) {
            columns.push({
                x: point.x,
                readout: `${formatters.shortMonthYear(item.yearMonth)} · ${formatters.amount(item.value)}${item.complete ? '' : ' so far'}`
            });
        }
    }

    if (rate !== null && !view.progress.reached) {
        for (let x = 1; x <= Math.floor(xMax); x++) {
            const value = Math.min(current + rate * x, Math.max(target, current));
            columns.push({
                x: x,
                readout: `${formatters.shortMonthYear(getYearMonthAfter(today, x))} · ${formatters.amount(value)} projected`
            });
        }
    }

    return {
        kind: 'line',
        xMin: xMin,
        xMax: xMax,
        yMin: axis.yMin,
        yMax: axis.yMax,
        actual: actual,
        projection: projection,
        pace: pace,
        band: band,
        bars: [],
        target: target,
        targetLabel: `Goal ${formatters.amount(target)}`,
        deadlineX: deadlineX !== null && deadlineX >= xMin && deadlineX <= xMax ? deadlineX : null,
        nowPoint: { x: 0, y: current },
        hitPoint: hitPoint,
        xTicks: xTicks,
        yTicks: axis.yTicks,
        columns: columns
    };
}

// Bar chart of a monthly saving goal: saving of each month against the target, this month with the expected rest of the month
export function buildGoalSavingChart(view: GoalView, formatters: GoalChartFormatters): GoalChartModel {
    const goal = view.goal;
    const target = goal.targetAmount;
    const startDate = parseGoalDate(goal.startDate);
    const startYearMonth = startDate ? getGoalDateYearMonth(startDate) : 0;
    const projectedMonthEnd = view.progress.projectedMonthEnd;
    const bars: GoalChartBar[] = [];
    const columns: GoalChartColumn[] = [];
    const xTicks: GoalChartXTick[] = [];
    const values: number[] = [0, target];

    view.series.forEach((item, index) => {
        const current = !item.complete;
        const extra = current && projectedMonthEnd !== null ? Math.max(projectedMonthEnd - item.value, 0) : 0;

        bars.push({
            x: index,
            value: item.value,
            extra: extra,
            current: current,
            muted: item.yearMonth < startYearMonth
        });
        values.push(item.value, item.value + extra);

        let readout = `${formatters.shortMonthYear(item.yearMonth)} · ${formatters.amount(item.value)}`;

        if (current) {
            readout += projectedMonthEnd !== null ? ` so far, ~${formatters.amount(projectedMonthEnd)} expected` : ' so far';
        } else if (item.value >= target) {
            readout += ' · hit';
        } else {
            readout += ` · missed by ${formatters.amount(target - item.value)}`;
        }

        columns.push({ x: index, readout: readout });

        if ((view.series.length - 1 - index) % 2 === 0) {
            xTicks.push({ x: index, label: formatters.shortMonth(item.yearMonth) });
        }
    });

    const low = Math.min(...values);
    const high = Math.max(...values);
    const axis = getYAxis(low < 0 ? low * 1.1 : 0, high * 1.1, formatters);

    return {
        kind: 'bar',
        xMin: -0.5,
        xMax: Math.max(view.series.length, 1) - 0.5,
        yMin: axis.yMin,
        yMax: axis.yMax,
        actual: [],
        projection: [],
        pace: [],
        band: [],
        bars: bars,
        target: target,
        targetLabel: `Goal ${formatters.amount(target)}`,
        deadlineX: null,
        nowPoint: null,
        hitPoint: null,
        xTicks: xTicks,
        yTicks: axis.yTicks,
        columns: columns
    };
}

export function isValueGoal(type: GoalType): boolean {
    return type === GoalType.AccountBalance || type === GoalType.TotalAssets;
}
