import { ref, computed } from 'vue';

import { useI18n } from '@/locales/helpers.ts';

import { NumeralSystem, DecimalSeparator, DigitGroupingSymbol } from '@/core/numeral.ts';

import { isString, replaceAll, removeAll } from '@/lib/common.ts';
import logger from '@/lib/logger.ts';

export interface CommonNumberInputProps {
    label?: string;
    placeholder?: string;
    disabled?: boolean;
    readonly?: boolean;
    modelValue: number;
}

export interface CommonNumberInputEmits {
    (e: 'update:modelValue', value: number): void;
    (e: 'enter'): void;
}

export type ParseNumberFunction = (value: string) => number;
export type FormatNumberFunction = (value: number) => string;
export type GetValidFormattedValueFunction = (value: number, textualValue: string, hasDecimalSeparator: boolean) => string;

export function useCommonNumberInputBase(props: CommonNumberInputProps, emit: CommonNumberInputEmits, maxDecimalCount: number, initValue: string, parseNumber: ParseNumberFunction, formatNumber: FormatNumberFunction, getValidFormattedValue: GetValidFormattedValueFunction) {
    const {
        getCurrentNumeralSystemType,
        getCurrentDecimalSeparator,
        getCurrentDigitGroupingSymbol
    } = useI18n();

    const currentValue = ref<string>(initValue);

    const numeralSystem = computed<NumeralSystem>(() => getCurrentNumeralSystemType());

    function onKeyUpDown(e: KeyboardEvent): void {
        if (e.altKey || e.ctrlKey || e.metaKey || (e.key.indexOf('F') === 0 && (e.key.length === 2 || e.key.length === 3))
            || e.key === 'ArrowLeft' || e.key === 'ArrowRight'
            || e.key === 'Home' || e.key === 'End' || e.key === 'Tab'
            || e.key === 'Backspace' || e.key === 'Delete' || e.key === 'Del') {
            return;
        }

        if (props.readonly || props.disabled) {
            e.preventDefault();
            return;
        }

        if (e.key === 'Enter') {
            emit('enter');
            e.preventDefault();
            return;
        }

        const digitGroupingSymbolType: DigitGroupingSymbol = getCurrentDigitGroupingSymbol();
        const digitGroupingSymbol: string = digitGroupingSymbolType.symbol;
        const alternateDigitGroupingSymbol: string | undefined = digitGroupingSymbolType.alternate?.symbol;

        const decimalSeparator: DecimalSeparator = getCurrentDecimalSeparator();
        const decimalSeparatorSymbol: string = decimalSeparator.symbol;
        const alternateDecimalSeparatorSymbol: string | undefined = decimalSeparator.alternate?.symbol;

        if (!NumeralSystem.WesternArabicNumerals.isDigit(e.key) && !numeralSystem.value.isDigit(e.key) && e.key !== '-' && e.key !== decimalSeparatorSymbol && (e.key !== alternateDecimalSeparatorSymbol || alternateDecimalSeparatorSymbol === digitGroupingSymbolType.symbol)) {
            e.preventDefault();
            return;
        }

        if (maxDecimalCount === 0 && (e.key === decimalSeparatorSymbol || (isString(alternateDecimalSeparatorSymbol) && alternateDecimalSeparatorSymbol !== digitGroupingSymbolType.symbol && e.key === alternateDecimalSeparatorSymbol))) {
            e.preventDefault();
            return;
        }

        if (!e.target) {
            return;
        }

        const target = e.target as HTMLInputElement;

        let str = target.value;

        if (str.indexOf(digitGroupingSymbol) >= 0) {
            str = removeAll(str, digitGroupingSymbol);
        }

        if (isString(alternateDigitGroupingSymbol) && alternateDigitGroupingSymbol !== decimalSeparatorSymbol && str.indexOf(alternateDigitGroupingSymbol) >= 0) {
            str = removeAll(str, alternateDigitGroupingSymbol);
        }

        if (e.key === '-' && str.lastIndexOf('-') > 0) {
            const lastMinusPos = str.lastIndexOf('-');
            target.value = str.substring(0, lastMinusPos) + str.substring(lastMinusPos + 1, str.length);
            currentValue.value = target.value;
            e.preventDefault();
            return;
        }

        const normalizedDecimalText = isString(alternateDecimalSeparatorSymbol) && alternateDecimalSeparatorSymbol !== digitGroupingSymbolType.symbol ? replaceAll(str, alternateDecimalSeparatorSymbol, decimalSeparatorSymbol) : str;

        if ((e.key === decimalSeparatorSymbol || (alternateDecimalSeparatorSymbol !== digitGroupingSymbolType.symbol && e.key === alternateDecimalSeparatorSymbol)) && normalizedDecimalText.indexOf(decimalSeparatorSymbol) !== normalizedDecimalText.lastIndexOf(decimalSeparatorSymbol)) {
            const lastDecimalSeparatorPos = normalizedDecimalText.lastIndexOf(decimalSeparatorSymbol);
            target.value = str.substring(0, lastDecimalSeparatorPos) + str.substring(lastDecimalSeparatorPos + 1, str.length);
            currentValue.value = target.value;
            e.preventDefault();
            return;
        }

        if ((e.key === decimalSeparatorSymbol && (str.indexOf(decimalSeparatorSymbol) === 0 || (str.indexOf(decimalSeparatorSymbol) === 1 && str.charAt(0) === '-'))) ||
            (isString(alternateDecimalSeparatorSymbol) && alternateDecimalSeparatorSymbol !== digitGroupingSymbolType.symbol && e.key === alternateDecimalSeparatorSymbol && (str.indexOf(alternateDecimalSeparatorSymbol) === 0 || (str.indexOf(alternateDecimalSeparatorSymbol) === 1 && str.charAt(0) === '-')))) {
            const negative = str.charAt(0) === '-';

            if (negative) {
                str = str.substring(1);
            }

            str = (negative ? `-${numeralSystem.value.digitZero}` : numeralSystem.value.digitZero) + str;
            target.value = str;
            currentValue.value = target.value;
            e.preventDefault();
            return;
        }

        let decimalLength = 0;
        let decimalIndex = str.indexOf(decimalSeparatorSymbol);

        if (decimalIndex < 0 && isString(alternateDecimalSeparatorSymbol) && alternateDecimalSeparatorSymbol !== digitGroupingSymbolType.symbol) {
            decimalIndex = str.indexOf(alternateDecimalSeparatorSymbol);
        }

        if (decimalIndex >= 0) {
            decimalLength = str.length - decimalIndex - 1;
        } else if ((str.startsWith(numeralSystem.value.digitZero) && str.length >= 2) || (str.startsWith(`-${numeralSystem.value.digitZero}`) && str.length >= 3)) {
            const negative = str.charAt(0) === '-';

            if (negative) {
                str = str.substring(1);
            }

            while (str.charAt(0) === numeralSystem.value.digitZero && (str.length >= 2 || e.key !== numeralSystem.value.digitZero)) {
                str = str.substring(1);
            }

            target.value = (negative ? '-' : '') + str;
            currentValue.value = target.value;
            e.preventDefault();
            return;
        }

        if (maxDecimalCount > 0 && decimalLength > maxDecimalCount) {
            target.value = str.substring(0, Math.min(decimalIndex + maxDecimalCount + 1, str.length - 1));
            currentValue.value = target.value;
            e.preventDefault();
            return;
        } else if (maxDecimalCount === 0 && decimalIndex >= 0) {
            target.value = str.substring(0, decimalIndex);
            currentValue.value = target.value;
            e.preventDefault();
            return;
        }

        try {
            const val = parseNumber(str);
            const finalValue = getValidFormattedValue(val, str, decimalIndex >= 0);

            if (finalValue !== str) {
                target.value = finalValue;
                currentValue.value = finalValue;
                e.preventDefault();
            }
        } catch (ex) {
            logger.warn('cannot parse input number, original value is ' + str, ex);
            target.value = numeralSystem.value.digitZero;
        }
    }

    function onPaste(e: ClipboardEvent): void {
        if (!e.clipboardData || props.readonly || props.disabled) {
            e.preventDefault();
            return;
        }

        const text = e.clipboardData.getData('Text');

        if (!text) {
            e.preventDefault();
            return;
        }

        const parsedText = parseNumber(text);

        if (Number.isNaN(parsedText) || !Number.isFinite(parsedText)) {
            e.preventDefault();
            return;
        }

        const inputEl = e.target as HTMLInputElement;
        const start = inputEl.selectionStart ?? 0;
        const end = inputEl.selectionEnd ?? 0;
        const fullText = currentValue.value.slice(0, start) + text + currentValue.value.slice(end);

        const value = parseNumber(fullText);

        if (Number.isNaN(value) || !Number.isFinite(value)) {
            e.preventDefault();
            return;
        }

        const textualValue = formatNumber(value);
        const digitGroupingSymbolType: DigitGroupingSymbol = getCurrentDigitGroupingSymbol();
        const decimalSeparator: DecimalSeparator = getCurrentDecimalSeparator();
        const decimalSeparatorSymbol: string = decimalSeparator.symbol;
        const alternateDecimalSeparatorSymbol: string | undefined = decimalSeparator.alternate?.symbol;

        const hasDecimalSeparator = fullText.indexOf(decimalSeparatorSymbol) >= 0 || (isString(alternateDecimalSeparatorSymbol) && alternateDecimalSeparatorSymbol !== digitGroupingSymbolType.symbol && fullText.indexOf(alternateDecimalSeparatorSymbol) >= 0);
        const pastedAmount = getValidFormattedValue(value, textualValue, hasDecimalSeparator);
        let newPos: number = start + text.length;

        if (pastedAmount.length !== fullText.length) {
            if (newPos > pastedAmount.length) {
                newPos = pastedAmount.length;
            } else {
                newPos = start;
            }
        }

        if (window.requestAnimationFrame) {
            window.requestAnimationFrame(() => {
                inputEl.selectionStart = inputEl.selectionEnd = newPos;
            });
        }

        currentValue.value = pastedAmount;
        e.preventDefault();
    }

    return {
        // states
        currentValue,
        // functions
        onKeyUpDown,
        onPaste
    };
}
