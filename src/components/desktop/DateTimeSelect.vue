<template>
    <v-text-field
        ref="textInput"
        class="date-time-select"
        :class="{ 'date-time-select-editable': !disabled && !readonly }"
        autocomplete="off"
        persistent-placeholder
        :density="density"
        :variant="variant"
        :readonly="readonly"
        :disabled="disabled"
        :clearable="!emptyValue ? clearable : false"
        :label="label"
        :model-value="displayDateTime"
        @beforeinput.prevent
        @compositionend="onInputCompositionEnd"
        @focus="onInputFocused"
        @blur="onInputBlur"
        @mousedown="onInputMouseDown"
        @mouseup="onInputMouseUp"
        @click="onInputClick"
        @click:clear="onInputClear"
        @keydown="onInputKeyDown"
        @paste="onPaste"
    >
        <span class="date-time-select-text-width" aria-hidden="true">{{ displayDateTime }}</span>
        <template #append-inner>
            <v-icon class="menu-toggle-icon" role="button" tabindex="-1"
                    :aria-label="label" :aria-expanded="menuOpened"
                    :icon="mdiMenuDown" :disabled="disabled || readonly"
                    @mousedown.prevent
                    @click.stop="menuOpened = !menuOpened" />
            <v-menu activator="parent" content-class="date-time-select-menu"
                    min-width="320" :width="menuWidth"
                    :target="textInput?.$el" :disabled="disabled || readonly"
                    :open-on-click="false" :close-on-content-click="false"
                     v-model="menuOpened">
                <v-card>
                    <date-time-picker :is-dark-mode="isDarkMode"
                                      :enable-time-picker="false"
                                      :vertical="true"
                                      :show-alternate-dates="true"
                                      v-model="dateTime">
                    </date-time-picker>
                    <div class="date-time-select-time-picker-container"
                         @focusin="onTimePickerFocused"
                         @click="onTimePickerFocused"
                         @keydown="onTimePickerKeyDown">
                        <v-btn class="px-3" color="primary" variant="flat"
                               v-if="!is24Hour && isMeridiemIndicatorFirst"
                               @click="toggleMeridiemIndicator">
                            {{ tt(`datetime.${currentMeridiemIndicator}.content`) }}
                        </v-btn>
                        <div class="date-time-select-time-fields" dir="ltr">
                            <v-autocomplete eager
                                            density="compact"
                                            max-width="70px"
                                            item-title="value"
                                            item-value="value"
                                            auto-select-first="exact"
                                            :items="hourItems"
                                            :hide-no-data="true"
                                            v-model="currentHour"
                            />
                            <span>:</span>
                            <v-autocomplete eager
                                            density="compact"
                                            max-width="70px"
                                            item-title="value"
                                            item-value="value"
                                            auto-select-first="exact"
                                            :items="minuteItems"
                                            :hide-no-data="true"
                                            v-model="currentMinute"
                            />
                            <span>:</span>
                            <v-autocomplete eager
                                            density="compact"
                                            max-width="70px"
                                            item-title="value"
                                            item-value="value"
                                            auto-select-first="exact"
                                            :items="secondItems"
                                            :hide-no-data="true"
                                            v-model="currentSecond"
                            />
                        </div>
                        <v-btn class="px-3" color="primary" variant="flat"
                               v-if="!is24Hour && !isMeridiemIndicatorFirst"
                               @click="toggleMeridiemIndicator">
                            {{ tt(`datetime.${currentMeridiemIndicator}.content`) }}
                        </v-btn>
                    </div>
                </v-card>
            </v-menu>
        </template>
    </v-text-field>
</template>

<script setup lang="ts">
import { VTextField } from 'vuetify/components/VTextField';

import { ref, computed, useTemplateRef, watch, nextTick } from 'vue';
import { useTheme } from 'vuetify';

import { useI18n } from '@/locales/helpers.ts';
import { type TimePickerValue, useDateTimeSelectionBase } from '@/components/base/DateTimeSelectionBase.ts';

import type { NameValue } from '@/core/base.ts';
import { NumeralSystem } from '@/core/numeral.ts';
import {
    type DateTime,
    type DateTimePart,
    type DateFormatOrder,
    MeridiemIndicator,
    KnownDateTimeFormat
} from '@/core/datetime.ts';
import {
    CalendarType,
    DateDisplayType
} from '@/core/calendar.ts';
import { ThemeType } from '@/core/theme.ts';

import {
    isString,
    isInteger
} from '@/lib/common.ts';
import {
    isAllowedYear,
    isAllowedMonth1Base,
    isAllowedDayOfMonth,
    getHourIn12HourFormat,
    getLocalDatetimeFromUnixTime,
    getSameDateTimeWithBrowserTimezone,
    parseDateTimeFromUnixTimeWithTimezoneOffset,
    getAMOrPM,
    getCombinedDateTimeWithYear,
    getCombinedDateTimeWithMonth,
    getCombinedDateTimeWithDay,
    getCombinedDateWithTimeValues
} from '@/lib/datetime.ts';
import type { ComponentDensity, InputVariant } from '@/lib/ui/desktop.ts';

import {
    mdiMenuDown
} from '@mdi/js';

const props = defineProps<{
    density?: ComponentDensity;
    variant?: InputVariant;
    modelValue: number;
    timezoneUtcOffset: number;
    emptyValue?: boolean;
    disabled?: boolean;
    readonly?: boolean;
    clearable?: boolean;
    label?: string;
}>();

const emit = defineEmits<{
    (e: 'update:modelValue', value: number): void;
    (e: 'clear:modelValue'): void;
    (e: 'error', message: string): void;
}>();

const theme = useTheme();
const {
    tt,
    getAllMeridiemIndicators,
    getAllLongMonthNames,
    getAllShortMonthNames,
    getCurrentDateDisplayType,
    getCurrentNumeralSystemType,
    getLongDateFormatOrder,
    getShortDateFormatOrder,
    parseDateTimeFromLongDateTime,
    parseDateTimeFromShortDateTime,
    parseDateTimeFromKnownDateTimeFormat,
    formatDateTimeToLongDateTimeParts,
    formatDateTimeToLongDateTime
} = useI18n();

const {
    is24Hour,
    isHourTwoDigits,
    isMinuteTwoDigits,
    isSecondTwoDigits,
    isMeridiemIndicatorFirst,
    getLocalDatetimeFromSameDateTimeOfUnixTime,
    getUnixTimeFromSameDateTimeOfLocalDatetime,
    getDisplayTimeValue,
    generateAllHours,
    generateAllMinutesOrSeconds
} = useDateTimeSelectionBase();

const textInput = useTemplateRef<VTextField>('textInput');

const editing = ref<boolean>(false);
const inputMouseDown = ref<boolean>(false);
const editingValue = ref<string>('');
const selectedPartIndex = ref<number>(0);
const menuOpened = ref<boolean>(false);
const menuWidth = ref<number>(320);

const isDarkMode = computed<boolean>(() => theme.global.name.value === ThemeType.Dark);
const numeralSystem = computed<NumeralSystem>(() => getCurrentNumeralSystemType());
const dateDisplayType = computed<DateDisplayType>(() => getCurrentDateDisplayType());
const longDateFormatOrder = computed<DateFormatOrder>(() => getLongDateFormatOrder());
const shortDateFormatOrder = computed<DateFormatOrder>(() => getShortDateFormatOrder());
const longMonthNames = computed<string[]>(() => getAllLongMonthNames(dateDisplayType.value.calendarType));
const shortMonthNames = computed<string[]>(() => getAllShortMonthNames(dateDisplayType.value.calendarType));

const dateTimeParts = computed<DateTimePart[]>(() => formatDateTimeToLongDateTimeParts(parseDateTimeFromUnixTimeWithTimezoneOffset(props.modelValue, props.timezoneUtcOffset), 'YMDHhmsA'));
const editableParts = computed<DateTimePart[]>(() => dateTimeParts.value.filter(part => part.editable));
const monthNames = computed<string[]>(() => editableParts.value[selectedPartIndex.value]?.token === 'MMM' ? shortMonthNames.value : longMonthNames.value);
const hourItems = computed<TimePickerValue[]>(() => generateAllHours(1, isHourTwoDigits.value));
const minuteItems = computed<TimePickerValue[]>(() => generateAllMinutesOrSeconds(1, isMinuteTwoDigits.value));
const secondItems = computed<TimePickerValue[]>(() => generateAllMinutesOrSeconds(1, isSecondTwoDigits.value));

const dateTime = computed<Date>({
    get: () => {
        return getLocalDatetimeFromSameDateTimeOfUnixTime(props.modelValue, props.timezoneUtcOffset);
    },
    set: (value: Date | null) => {
        if (!value) {
            emit('clear:modelValue');
            return;
        }

        const unixTime = getUnixTimeFromSameDateTimeOfLocalDatetime(value, props.timezoneUtcOffset);

        if (unixTime < 0) {
            emit('error', 'Date is too early');
            return;
        }

        emit('update:modelValue', unixTime);
    }
});

const displayDateTime = computed<string>(() => {
    if (!editing.value) {
        return props.emptyValue ? tt('None') : formatDateTimeToLongDateTime(parseDateTimeFromUnixTimeWithTimezoneOffset(props.modelValue, props.timezoneUtcOffset));
    }

    let index = -1;

    return dateTimeParts.value.map(part => {
        if (part.editable) {
            index++;
        }

        if (part.editable && index === selectedPartIndex.value && editingValue.value) {
            return editingValue.value;
        } else {
            return part.value;
        }
    }).join('');
});

const currentMeridiemIndicator = computed<string>({
    get: () => {
        return getAMOrPM(dateTime.value.getHours())
    },
    set: (value: string) => {
        if (value !== MeridiemIndicator.AM.name && value !== MeridiemIndicator.PM.name) {
            return;
        }

        dateTime.value = getCombinedDateWithTimeValues(dateTime.value, numeralSystem.value, currentHour.value, currentMinute.value, currentSecond.value, value, is24Hour.value);
    }
});
const currentHour = computed<string>({
    get: () => {
        return getDisplayTimeValue(is24Hour.value ? dateTime.value.getHours() : getHourIn12HourFormat(dateTime.value.getHours()), isHourTwoDigits.value);
    },
    set: (value: string) => {
        const hour = numeralSystem.value.parseInt(value);

        if (!isInteger(hour) || hour < 0 || (is24Hour.value ? hour > 23 : hour > 12)) {
            return;
        }

        dateTime.value = getCombinedDateWithTimeValues(dateTime.value, numeralSystem.value, value, currentMinute.value, currentSecond.value, currentMeridiemIndicator.value, is24Hour.value);
    }
});
const currentMinute = computed<string>({
    get: () => {
        return getDisplayTimeValue(dateTime.value.getMinutes(), isMinuteTwoDigits.value);
    },
    set: (value: string) => {
        const minute = numeralSystem.value.parseInt(value);

        if (!isInteger(minute) || minute < 0 || minute > 59) {
            return;
        }

        dateTime.value = getCombinedDateWithTimeValues(dateTime.value, numeralSystem.value, currentHour.value, value, currentSecond.value, currentMeridiemIndicator.value, is24Hour.value);
    }
});
const currentSecond = computed<string>({
    get: () => {
        return getDisplayTimeValue(dateTime.value.getSeconds(), isSecondTwoDigits.value);
    },
    set: (value: string) => {
        const second = numeralSystem.value.parseInt(value);

        if (!isInteger(second) || second < 0 || second > 59) {
            return;
        }

        dateTime.value = getCombinedDateWithTimeValues(dateTime.value, numeralSystem.value, currentHour.value, currentMinute.value, value, currentMeridiemIndicator.value, is24Hour.value);
    }
});

function selectDateTimePart(index: number): void {
    selectedPartIndex.value = Math.max(0, Math.min(index, editableParts.value.length - 1));

    nextTick(() => {
        const input = textInput.value?.$el.querySelector('input');
        let offset = 0;
        let partIndex = -1;

        for (const part of dateTimeParts.value) {
            if (part.editable) {
                partIndex++;
            }

            if (part.editable && partIndex === selectedPartIndex.value) {
                input?.setSelectionRange(offset, offset + (editingValue.value || part.value).length);
                return;
            }

            offset += part.value.length;
        }
    });
}

function updateDateTimePart(value: string): boolean {
    const token = editableParts.value[selectedPartIndex.value]?.token;

    if (!isString(token)) {
        return false;
    }

    if (token[0] === 'Y') {
        const year = numeralSystem.value.parseInt(value);

        if (!isInteger(year) || year < 1 || !isAllowedYear(year, dateDisplayType.value.calendarType)) {
            return false;
        }

        dateTime.value = getCombinedDateTimeWithYear(dateTime.value, numeralSystem.value, dateDisplayType.value.calendarType, year);
    } else if (token[0] === 'M') {
        const dt = parseDateTimeFromUnixTimeWithTimezoneOffset(props.modelValue, props.timezoneUtcOffset);
        const monthIndex = token === 'MMMM' || token === 'MMM' ? monthNames.value.findIndex(name => name.toLowerCase() === value.toLowerCase()) : -1;
        const month = monthIndex >= 0 ? monthIndex + 1 : numeralSystem.value.parseInt(value);

        if (!isInteger(month) || month < 1 || !isAllowedMonth1Base(dt, month, dateDisplayType.value.calendarType)) {
            return false;
        }

        dateTime.value = getCombinedDateTimeWithMonth(dateTime.value, numeralSystem.value, dateDisplayType.value.calendarType, month);
    } else if (token[0] === 'D') {
        const dt = parseDateTimeFromUnixTimeWithTimezoneOffset(props.modelValue, props.timezoneUtcOffset);
        const day = numeralSystem.value.parseInt(value);

        if (!isInteger(day) || day < 1 || !isAllowedDayOfMonth(dt, day, dateDisplayType.value.calendarType)) {
            return false;
        }

        dateTime.value = getCombinedDateTimeWithDay(dateTime.value, numeralSystem.value, dateDisplayType.value.calendarType, day);
    } else if (token[0] === 'H' || token[0] === 'h') {
        const hour = numeralSystem.value.parseInt(value);

        if (!isInteger(hour) || hour < (is24Hour.value ? 0 : 1) || hour > (is24Hour.value ? 23 : 12)) {
            return false;
        }

        currentHour.value = value;
    } else if (token[0] === 'm') {
        const minute = numeralSystem.value.parseInt(value);

        if (!isInteger(minute) || minute < 0 || minute > 59) {
            return false;
        }

        currentMinute.value = value;
    } else if (token[0] === 's') {
        const second = numeralSystem.value.parseInt(value);

        if (!isInteger(second) || second < 0 || second > 59) {
            return false;
        }

        currentSecond.value = value;
    } else if (token === 'A') {
        const allMeridiemIndicators: NameValue[] = getAllMeridiemIndicators();

        for (const indicator of allMeridiemIndicators) {
            if (value.toLowerCase() === indicator.name.toLowerCase() || value.toLowerCase() === indicator.value.toLowerCase()) {
                currentMeridiemIndicator.value = indicator.value;
                return true;
            }
        }

        return false;
    }

    return true;
}

function setDateTimePart(): void {
    if (editingValue.value) {
        updateDateTimePart(editingValue.value);
        editingValue.value = '';
    }
}

function setTimeInputFocus(container: HTMLElement, inputIndex: number): void {
    nextTick(() => {
        setTimeout(() => {
            const input = container.querySelectorAll<HTMLInputElement>('input[role="combobox"]')[inputIndex];

            input?.focus();
            input?.select();
        }, 50);
    });
}

function toggleMeridiemIndicator(): void {
    if (currentMeridiemIndicator.value === MeridiemIndicator.AM.name) {
        currentMeridiemIndicator.value = MeridiemIndicator.PM.name;
    } else {
        currentMeridiemIndicator.value = MeridiemIndicator.AM.name;
    }
}

function inputDateTimePartText(text: string): void {
    const token = editableParts.value[selectedPartIndex.value]?.token;
    const value = editingValue.value + text;
    const names = token === 'A' ? getAllMeridiemIndicators().map(indicator => indicator.name) : monthNames.value;
    const matchedNames = names.filter(name => name.toLowerCase().startsWith(value.toLowerCase()));

    if (matchedNames.length > 0) {
        editingValue.value = value;

        if (matchedNames.length === 1 && updateDateTimePart(matchedNames[0]!)) {
            editingValue.value = '';
            selectDateTimePart(selectedPartIndex.value + 1);
        }
    }
}

function pasteDateTimePart(text: string): void {
    const token = editableParts.value[selectedPartIndex.value]?.token;
    let value = '';

    if (!isString(token)) {
        return;
    }

    if (token === 'YYYY' && text.length === 4) {
        value = text;
    } else if (token === 'YY' && text.length === 2) {
        value = text;
    } else if (token === 'MMMM' || token === 'MMM') {
        if (monthNames.value.some(name => name.toLowerCase() === text.toLowerCase())
            || (text.length <= 2 && Array.from(text).every(character => numeralSystem.value.isDigit(character)))) {
            value = text;
        }
    } else if ((token === 'MM' || token === 'M' || token[0] === 'D' || token[0] === 'H' || token[0] === 'h' || token[0] === 'm' || token[0] === 's') && text.length <= 2) {
        value = text;
    } else if (token === 'A') {
        const allMeridiemIndicators: NameValue[] = getAllMeridiemIndicators();

        for (const indicator of allMeridiemIndicators) {
            if (text.toLowerCase() === indicator.name.toLowerCase()) {
                value = text;
                break;
            }
        }
    }

    if (updateDateTimePart(value)) {
        editingValue.value = '';
        selectDateTimePart(selectedPartIndex.value);
    }
}

function onPaste(event: ClipboardEvent): void {
    event.preventDefault();

    if (!event.clipboardData || props.readonly || props.disabled) {
        return;
    }

    let text = event.clipboardData.getData('Text');

    if (!text) {
        return;
    }

    text = numeralSystem.value.replaceLocalizedDigitsToWesternArabicDigits(text).trim();

    const formats = KnownDateTimeFormat.detect(text, longDateFormatOrder.value, shortDateFormatOrder.value);
    let dt: DateTime | undefined = undefined;

    if (formats && (formats.length === 1 || (formats.length > 1 && formats[0]!.type === longDateFormatOrder.value && formats[0]!.type === shortDateFormatOrder.value))) {
        dt = parseDateTimeFromKnownDateTimeFormat(text, formats[0] as KnownDateTimeFormat, dateDisplayType.value.calendarType);

        if (!dt && dateDisplayType.value.calendarType !== CalendarType.Gregorian) {
            dt = parseDateTimeFromKnownDateTimeFormat(text, formats[0] as KnownDateTimeFormat, CalendarType.Gregorian);
        }

        if (dt) {
            dateTime.value = getLocalDatetimeFromUnixTime(getSameDateTimeWithBrowserTimezone(dt).getUnixTime());
            return;
        }
    }

    dt = parseDateTimeFromLongDateTime(text, dateDisplayType.value.calendarType);

    if (!dt && dateDisplayType.value.calendarType !== CalendarType.Gregorian) {
        dt = parseDateTimeFromLongDateTime(text, CalendarType.Gregorian);
    }

    if (dt) {
        dateTime.value = getLocalDatetimeFromUnixTime(getSameDateTimeWithBrowserTimezone(dt).getUnixTime());
        return;
    }

    dt = parseDateTimeFromShortDateTime(text, dateDisplayType.value.calendarType);

    if (!dt && dateDisplayType.value.calendarType !== CalendarType.Gregorian) {
        dt = parseDateTimeFromShortDateTime(text, CalendarType.Gregorian);
    }

    if (dt) {
        dateTime.value = getLocalDatetimeFromUnixTime(getSameDateTimeWithBrowserTimezone(dt).getUnixTime());
        return;
    }

    if (editing.value && event.target === textInput.value?.$el.querySelector('input')) {
        pasteDateTimePart(text);
    }
}

function onInputCompositionEnd(event: CompositionEvent): void {
    if (!editing.value || props.readonly || props.disabled) {
        return;
    }

    const token = editableParts.value[selectedPartIndex.value]?.token;

    if ((token === 'MMMM' || token === 'MMM' || token === 'A') && event.data) {
        inputDateTimePartText(event.data);
    }

    if (event.target instanceof HTMLInputElement) {
        event.target.value = displayDateTime.value;
    }

    selectDateTimePart(selectedPartIndex.value);
}

function onInputFocused(event: FocusEvent): void {
    if (props.readonly || props.disabled) {
        return;
    }

    editing.value = true;
    editingValue.value = '';

    if (!inputMouseDown.value) {
        const fromFollowingElement = event.target instanceof Node && event.relatedTarget instanceof Node
            && (event.target.compareDocumentPosition(event.relatedTarget) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
        selectDateTimePart(fromFollowingElement ? editableParts.value.length - 1 : 0);
    }
}

function onInputBlur(): void {
    if (!editing.value) {
        return;
    }

    setDateTimePart();
    editing.value = false;
    inputMouseDown.value = false;
}

function onInputMouseDown(event: MouseEvent): void {
    inputMouseDown.value = event.target instanceof HTMLInputElement;
}

function onInputMouseUp(): void {
    inputMouseDown.value = false;
}

function onInputClick(event: MouseEvent): void {
    inputMouseDown.value = false;

    if (props.readonly || props.disabled) {
        return;
    }

    if (!(event.target instanceof HTMLInputElement)) {
        if (event.target instanceof HTMLElement && event.target.closest('.v-field') === textInput.value?.$el.querySelector('.v-field')) {
            menuOpened.value = !menuOpened.value;
        }

        return;
    }

    if (!editing.value) {
        return;
    }

    const position = event.target.selectionStart || 0;
    let offset = 0;
    let index = 0;

    for (const part of dateTimeParts.value) {
        const length = part.editable && index === selectedPartIndex.value ? (editingValue.value || part.value).length : part.value.length;

        if (position < offset + length) {
            setDateTimePart();
            selectDateTimePart(part.editable ? index : index - 1);
            return;
        }

        offset += length;

        if (part.editable) {
            index++;
        }
    }

    setDateTimePart();
    selectDateTimePart(index - 1);
}

function onInputClear(): void {
    if (!props.readonly && !props.disabled && props.clearable) {
        editingValue.value = '';
        emit('clear:modelValue');
    }
}

function onInputKeyDown(event: KeyboardEvent): void {
    if (!editing.value || props.readonly || props.disabled || event.target !== textInput.value?.$el.querySelector('input')) {
        return;
    }

    if (event.isComposing || event.key === 'Process') {
        return;
    }

    if (event.key === 'Escape') {
        if (menuOpened.value) {
            menuOpened.value = false;
            event.stopPropagation();
            event.preventDefault();
            return;
        } else {
            return;
        }
    }

    if (event.key === 'F4' || (event.altKey && event.key === 'ArrowDown')) {
        event.preventDefault();
        menuOpened.value = !menuOpened.value;
        return;
    }

    if (event.ctrlKey || event.metaKey || event.altKey || event.key.startsWith('F')) {
        return;
    }

    event.stopPropagation();

    if (event.key === 'Tab') {
        setDateTimePart();

        if ((event.shiftKey && selectedPartIndex.value === 0) || (!event.shiftKey && selectedPartIndex.value === editableParts.value.length - 1)) {
            return;
        }
    }

    event.preventDefault();

    const token = editableParts.value[selectedPartIndex.value]?.token || '';

    if (event.key === 'Delete') {
        editingValue.value = '';
    } else if (event.key === 'Backspace') {
        editingValue.value = (editingValue.value || editableParts.value[selectedPartIndex.value]?.value || '').slice(0, -1);
    } else if (event.key === 'Enter') {
        setDateTimePart();
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight' || event.key === 'Tab') {
        setDateTimePart();
        selectDateTimePart(selectedPartIndex.value + (event.key === 'ArrowLeft' || event.shiftKey ? -1 : 1));
        return;
    } else if (event.key === 'Home' || event.key === 'End') {
        setDateTimePart();
        selectDateTimePart(event.key === 'Home' ? 0 : editableParts.value.length - 1);
        return;
    } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
        setDateTimePart();

        nextTick(() => {
            if (token && (token[0] === 'Y' || token === 'MM' || token === 'M' || token[0] === 'D' || token[0] === 'H' || token[0] === 'h' || token[0] === 'm' || token[0] === 's')) {
                const value = numeralSystem.value.parseInt(editableParts.value[selectedPartIndex.value]?.value || '');
                const newValue = value + (event.key === 'ArrowUp' ? 1 : -1);
                updateDateTimePart(newValue.toString());
            } else if (token === 'MMMM' || token === 'MMM') {
                const value = monthNames.value.findIndex(name => name === editableParts.value[selectedPartIndex.value]?.value) + 1;
                const newValue = value + (event.key === 'ArrowUp' ? 1 : -1);
                updateDateTimePart(newValue.toString());
            } else if (token === 'A') {
                toggleMeridiemIndicator();
            }

            selectDateTimePart(selectedPartIndex.value);
        });
        return;
    } else if (token && (token[0] === 'Y' || token === 'MM' || token === 'M' || token[0] === 'D' || token[0] === 'H' || token[0] === 'h' || token[0] === 'm' || token[0] === 's') && event.key.length === 1 && numeralSystem.value.isDigit(event.key)) {
        const maxLength = token[0] === 'Y' ? 4 : 2;
        editingValue.value = (editingValue.value.length >= maxLength ? '' : editingValue.value) + event.key;

        if (editingValue.value.length === maxLength && updateDateTimePart(editingValue.value)) {
            editingValue.value = '';
            selectDateTimePart(selectedPartIndex.value + 1);
            return;
        }
    } else if ((token === 'MMMM' || token === 'MMM') && event.key.length === 1) {
        inputDateTimePartText(event.key);
    } else if (token === 'A' && event.key.length === 1) {
        if (event.key.toLowerCase() === 'a' || event.key.toLowerCase() === 'p') {
            editingValue.value = '';
            currentMeridiemIndicator.value = event.key.toLowerCase() === 'p' ? MeridiemIndicator.PM.name : MeridiemIndicator.AM.name;
        } else {
            inputDateTimePartText(event.key);
        }
    }

    selectDateTimePart(selectedPartIndex.value);
}

function onTimePickerFocused(e: Event): void {
    if (e.target instanceof HTMLInputElement && e.target.role === 'combobox') {
        const input = e.target;

        nextTick(() => {
            input.focus();
            input.select();
        });
    }
}

function onTimePickerKeyDown(e: KeyboardEvent): void {
    if (!(e.currentTarget instanceof HTMLElement) || !(e.target instanceof HTMLInputElement)) {
        return;
    }

    const container = e.currentTarget;
    const inputs = Array.from(container.querySelectorAll<HTMLInputElement>('input[role="combobox"]'));
    const inputIndex = inputs.indexOf(e.target);
    const type = ['hour', 'minute', 'second'][inputIndex];

    if (!type) {
        return;
    }

    if (e.altKey || e.ctrlKey || e.metaKey || (e.key.indexOf('F') === 0 && (e.key.length === 2 || e.key.length === 3))
        || e.key === 'ArrowLeft' || e.key === 'ArrowRight'
        || e.key === 'Home' || e.key === 'End'
        || e.key === 'Backspace' || e.key === 'Delete' || e.key === 'Del') {
        return;
    }

    if (e.key.length === 1 && numeralSystem.value.isDigit(e.key)) {
        return;
    }

    let value = '';

    if (e.target instanceof HTMLInputElement) {
        const input = e.target as HTMLInputElement;
        value = input.value;
    }

    if (value && (e.key === 'Tab' || e.key === 'Enter')) {
        if (type === 'hour') {
            currentHour.value = value;
        } else if (type === 'minute') {
            currentMinute.value = value;
        } else if (type === 'second') {
            currentSecond.value = value;
        }
    }

    if (e.shiftKey && e.key === 'Tab') {
        if (type === 'minute') {
            setTimeInputFocus(container, 0);
        } else if (type === 'second') {
            setTimeInputFocus(container, 1);
        }

        e.preventDefault();
        e.stopPropagation();
        return;
    }

    if (!e.shiftKey && (e.key === 'Tab' || e.key === 'Enter')) {
        if (type === 'hour') {
            setTimeInputFocus(container, 1);

            e.preventDefault();
            e.stopPropagation();
            return;
        } else if (type === 'minute') {
            setTimeInputFocus(container, 2);

            e.preventDefault();
            e.stopPropagation();
            return;
        }
    }

    e.preventDefault();
}

watch(() => props.modelValue, () => {
    editingValue.value = '';

    if (editing.value) {
        selectDateTimePart(selectedPartIndex.value);
    }
});

watch(menuOpened, (newValue) => {
    if (newValue) {
        menuWidth.value = Math.max(320, textInput.value?.$el.getBoundingClientRect().width || 0);
    }
});
</script>

<style>
.date-time-select {
    input {
        caret-color: transparent;
        font-variant-numeric: tabular-nums;
    }

    .v-field__input {
        display: grid;
        grid-template-columns: minmax(0, max-content);
        font-variant-numeric: tabular-nums;

        input {
            width: 100%;
            cursor: text;
        }
    }
}

.date-time-select .v-field__input input,
.date-time-select-text-width {
    grid-area: 1 / 1;
    min-width: 0;
}

.date-time-select-text-width {
    visibility: hidden;
    white-space: pre;
    pointer-events: none;
}

.date-time-select-editable .v-field {
    cursor: pointer;
}

.date-time-select-menu {
    max-height: inherit !important;

    .dp--menu {
        border: 0;
    }
}

.date-time-select-time-picker-container {
    display: flex;
    align-items: center;
    justify-content: center;
    padding: var(--dp-menu-padding);
    padding-bottom: 0;
    column-gap: 8px;

    .v-autocomplete {
        &.v-input--density-compact {
            --v-input-control-height: 38px;
            --v-field-input-padding-top: 4px;
            --v-field-input-padding-bottom: 4px;

            .v-field {
                --v-field-padding-start: 12px;
                --v-field-padding-end: 0;
            }

            .v-field__input {
                min-height: 38px !important;
            }

            .v-field__append-inner .v-autocomplete__menu-icon {
                margin-inline-start: 0;
            }
        }

        .v-field--appended {
            padding-inline-end: 8px;
        }
    }
}

.date-time-select-time-fields {
    display: contents;
}

html[dir="rtl"] .date-time-select-time-fields {
    display: flex;
    align-items: center;
    column-gap: inherit;

    .v-autocomplete {
        min-width: 70px;
    }
}
</style>
