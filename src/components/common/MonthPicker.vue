<template>
    <vue-date-picker inline auto-apply
                     month-picker
                     :class="finalMonthPickerClass"
                     :config="{'modeHeight': 255}"
                     :input-attrs="{ clearable: !!clearable }"
                     :dark="isDarkMode"
                     :year-range="yearRange"
                     :year-first="isYearFirst"
                     :range="isDateRange ? { partialRange: false } : undefined"
                     v-model="dateTime">
        <template #year="{ value }">
            {{ getDisplayYear(value) }}
        </template>
        <template #year-overlay-value="{ value }">
            {{ getDisplayYear(value) }}
        </template>
        <template #month="{ value }">
            {{ getDisplayMonth(value) }}
        </template>
        <template #month-overlay-value="{ value }">
            {{ getDisplayMonth(value) }}
        </template>
    </vue-date-picker>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { VueDatePicker } from '@vuepic/vue-datepicker';

import { useI18n } from '@/locales/helpers.ts';

import type { Year0BasedMonth } from '@/core/datetime.ts';

import { isArray } from '@/lib/common.ts';
import { getAllowedGregorianYearRange, getYearMonthDayDateTime } from '@/lib/datetime.ts';

export interface MonthSelectionValue {
    year: number;
    month: number; // 0-based month (0 = January, 11 = December)
}

type SupportedModelValue = Year0BasedMonth | Year0BasedMonth[];

const props = defineProps<{
    modelValue: SupportedModelValue;
    monthPickerClass?: string;
    isDarkMode: boolean;
    clearable?: boolean;
}>();

const emit = defineEmits<{
    (e: 'update:modelValue', value: SupportedModelValue): void;
}>();

const {
    isLongDateMonthAfterYear,
    getCalendarDisplayShortYearFromDateTime,
    getCalendarDisplayShortMonthFromDateTime
} = useI18n();

const yearRange = getAllowedGregorianYearRange();

const isYearFirst = computed<boolean>(() => isLongDateMonthAfterYear());

const finalMonthPickerClass = computed<string>(() => {
    let classes = 'month-picker';

    if (props.monthPickerClass) {
        classes += ` ${props.monthPickerClass}`;
    }

    return classes;
});

const dateTime = computed<MonthSelectionValue | MonthSelectionValue[]>({
    get: () => {
        if (isArray(props.modelValue)) {
            return props.modelValue.map(item => getMonthSelectionValueFromYear0BasedMonth(item));
        } else {
            return getMonthSelectionValueFromYear0BasedMonth(props.modelValue);
        }
    },
    set: (value: MonthSelectionValue | MonthSelectionValue[]) => {
        if (isArray(value)) {
            emit('update:modelValue', value.map(item => getYear0BasedMonthFromMonthSelectionValue(item)));
        } else {
            emit('update:modelValue', getYear0BasedMonthFromMonthSelectionValue(value));
        }
    }
});

const isDateRange = computed<boolean>(() => isArray(props.modelValue));

function getMonthSelectionValueFromYear0BasedMonth(value: Year0BasedMonth): MonthSelectionValue {
    return {
        year: value.year,
        month: value.month0base
    };
}

function getYear0BasedMonthFromMonthSelectionValue(value: MonthSelectionValue): Year0BasedMonth {
    return {
        year: value.year,
        month0base: value.month
    };
}

function getDisplayYear(year: number): string {
    return getCalendarDisplayShortYearFromDateTime(getYearMonthDayDateTime(year, 1, 1));
}

function getDisplayMonth(month: number): string {
    if (isArray(dateTime.value)) {
        return getCalendarDisplayShortMonthFromDateTime(getYearMonthDayDateTime(dateTime.value[0]!.year, month + 1, 1));
    } else {
        return getCalendarDisplayShortMonthFromDateTime(getYearMonthDayDateTime(dateTime.value.year, month + 1, 1));
    }
}
</script>

<style>
.dp--main.month-picker .dp--instance-calendar .dp--menu--inner-stretched {
    padding: 0;
}

.dp--main.month-picker .dp--instance-calendar .dp--overlay.dp--overlay-relative .dp--overlay-container {
    height: 220px; /* total height is 255px, and the height of header if 35px */
}

.dp--main.month-picker .dp--instance-calendar .dp--overlay.dp--overlay-relative {
    background-color: transparent;
}
</style>
