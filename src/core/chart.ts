import type { BigDecimal } from '@/core/numeral.ts';
import type { ColorValue } from '@/core/color.ts';
import type { Coordinate } from '@/core/coordinate.ts';

export enum ChartValueType {
    Amount = 'amount',
    Percent = 'percent',
    Number = 'number'
}

export enum TransactionCalendarHeatmapOutlierColorMode {
    Disabled = 'disabled',
    TopCount = 'topCount',
    AboveAmount = 'aboveAmount'
}

export interface CategoricalChartSourceDataItem {
    id?: string;
    name: string;
    value: BigDecimal;
    percent?: number;
    hidden?: boolean;
    color?: ColorValue;
}

export interface AxisChartSourceDataItem {
    id?: string;
    name: string;
    values: BigDecimal[];
    displayOrders: number[];
    hidden?: boolean;
    color?: ColorValue;
}

export interface TrendsChartSourceDataItem {
    id?: string;
    name: string;
    items: { value: BigDecimal }[];
    displayOrders: number[];
    percent?: number;
    hidden?: boolean;
    color?: ColorValue;
}

export interface CalendarChartSourceDataItem {
    id: string;
    value: BigDecimal;
    hidden?: boolean;
}

export interface MapChartSourceDataItem {
    id: string;
    value: BigDecimal;
    path: Coordinate[];
    center: Coordinate;
}
