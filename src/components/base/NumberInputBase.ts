import { computed, watch } from 'vue';

import { useI18n } from '@/locales/helpers.ts';
import {
    type CommonNumberInputProps,
    type CommonNumberInputEmits,
    useCommonNumberInputBase
} from '@/components/base/CommonNumberInputBase.ts';

import { NumeralSystem, DecimalSeparator, DigitGroupingSymbol } from '@/core/numeral.ts';

import { isDefined, isString, isNumber, replaceAll, removeAll } from '@/lib/common.ts';

export interface NumberInputProps extends CommonNumberInputProps {
    minValue?: number;
    maxValue?: number;
    maxDecimalCount?: number;
}

export type NumberInputEmits = CommonNumberInputEmits;

export function useNumberInputBase(props: NumberInputProps, emit: CommonNumberInputEmits) {
    const {
        getCurrentNumeralSystemType,
        getCurrentDecimalSeparator,
        getCurrentDigitGroupingSymbol
    } = useI18n();

    const {
        currentValue,
        onKeyUpDown,
        onPaste
    } = useCommonNumberInputBase(props, emit, props.maxDecimalCount ?? -1, getFormattedValue(props.modelValue), parseNumber, getFormattedValue, getValidFormattedValue);

    const numeralSystem = computed<NumeralSystem>(() => getCurrentNumeralSystemType());

    function parseNumber(value: string): number {
        if (!value) {
            return 0;
        }

        const digitGroupingSymbolType: DigitGroupingSymbol = getCurrentDigitGroupingSymbol();
        const digitGroupingSymbol: string = digitGroupingSymbolType.symbol;
        const alternateDigitGroupingSymbol: string | undefined = digitGroupingSymbolType.alternate?.symbol;

        const decimalSeparator: DecimalSeparator = getCurrentDecimalSeparator();
        const decimalSeparatorSymbol: string = decimalSeparator.symbol;
        const alternateDecimalSeparatorSymbol: string | undefined = decimalSeparator.alternate?.symbol;

        value = removeAll(value, digitGroupingSymbol);

        if (isString(alternateDigitGroupingSymbol) && alternateDigitGroupingSymbol !== decimalSeparatorSymbol) {
            value = removeAll(value, alternateDigitGroupingSymbol);
        }

        if (isString(alternateDecimalSeparatorSymbol) && alternateDecimalSeparatorSymbol !== digitGroupingSymbolType.symbol && value.indexOf(decimalSeparatorSymbol) >= 0 && value.indexOf(alternateDecimalSeparatorSymbol) >= 0) {
            return Number.NaN;
        }

        let finalValue = '';
        for (let i = 0; i < value.length; i++) {
            const ch = value.charAt(i);

            if (!NumeralSystem.WesternArabicNumerals.isDigit(ch) && !numeralSystem.value.isDigit(ch) && ch !== '-' && ch !== decimalSeparatorSymbol && (!isString(alternateDecimalSeparatorSymbol) || alternateDecimalSeparatorSymbol === digitGroupingSymbolType.symbol || ch !== alternateDecimalSeparatorSymbol)) {
                break;
            }

            finalValue += ch;
        }

        finalValue = numeralSystem.value.replaceLocalizedDigitsToWesternArabicDigits(finalValue);

        if (decimalSeparator !== DecimalSeparator.Dot) {
            finalValue = replaceAll(finalValue, decimalSeparatorSymbol, DecimalSeparator.Dot.symbol);

            if (isString(alternateDecimalSeparatorSymbol) && alternateDecimalSeparatorSymbol !== digitGroupingSymbolType.symbol) {
                finalValue = replaceAll(finalValue, alternateDecimalSeparatorSymbol, DecimalSeparator.Dot.symbol);
            }
        }

        return parseFloat(finalValue);
    }

    function getValidFormattedValue(value: number, textualValue: string): string {
        if (isNumber(props.minValue) && value < props.minValue) {
            return getFormattedValue(props.minValue, numeralSystem.value);
        }

        if (isNumber(props.maxValue) && value > props.maxValue) {
            return getFormattedValue(props.maxValue, numeralSystem.value);
        }

        const decimalSeparator: DecimalSeparator = getCurrentDecimalSeparator();
        const decimalSeparatorSymbol: string = decimalSeparator.symbol;

        const digitGroupingSymbolType: DigitGroupingSymbol = getCurrentDigitGroupingSymbol();
        const digitGroupingSymbol: string = digitGroupingSymbolType.symbol;
        const alternateDigitGroupingSymbol: string | undefined = digitGroupingSymbolType.alternate?.symbol;

        let finalValue: string = removeAll(textualValue, digitGroupingSymbol);

        if (isString(alternateDigitGroupingSymbol) && alternateDigitGroupingSymbol !== decimalSeparatorSymbol) {
            finalValue = removeAll(finalValue, alternateDigitGroupingSymbol);
        }

        return replaceAll(finalValue, DecimalSeparator.Dot.symbol, decimalSeparatorSymbol);
    }

    function getFormattedValue(value: number, customNumeralSystem?: NumeralSystem): string {
        if (!isDefined(customNumeralSystem)) {
            customNumeralSystem = getCurrentNumeralSystemType();
        }

        if (!Number.isNaN(value) && Number.isFinite(value)) {
            const decimalSeparator: DecimalSeparator = getCurrentDecimalSeparator();

            if (isNumber(props.maxDecimalCount) && props.maxDecimalCount >= 0) {
                return replaceAll(customNumeralSystem.replaceWesternArabicDigitsToLocalizedDigits(value.toFixed(props.maxDecimalCount)), DecimalSeparator.Dot.symbol, decimalSeparator.symbol);
            } else {
                return replaceAll(customNumeralSystem.replaceWesternArabicDigitsToLocalizedDigits(value.toString(10)), DecimalSeparator.Dot.symbol, decimalSeparator.symbol);
            }
        }

        return customNumeralSystem.digitZero;
    }

    watch(() => props.modelValue, (newValue) => {
        const numericCurrentValue = parseNumber(currentValue.value);

        if (newValue !== numericCurrentValue) {
            const newStringValue = getFormattedValue(newValue, numeralSystem.value);

            if (!(newStringValue === numeralSystem.value.digitZero && currentValue.value === '')) {
                currentValue.value = newStringValue;
            }
        }
    });

    watch(currentValue, (newValue) => {
        let actualNumeralSystem: NumeralSystem | undefined = undefined;
        let finalValue = '';

        if (newValue) {
            const digitGroupingSymbolType: DigitGroupingSymbol = getCurrentDigitGroupingSymbol();
            const decimalSeparator: DecimalSeparator = getCurrentDecimalSeparator();
            const decimalSeparatorSymbol: string = decimalSeparator.symbol;
            const alternateDecimalSeparatorSymbol: string | undefined = decimalSeparator.alternate?.symbol;

            if (newValue[0] === '-' || newValue[0] === decimalSeparatorSymbol || (isString(alternateDecimalSeparatorSymbol) && alternateDecimalSeparatorSymbol !== digitGroupingSymbolType.symbol && newValue[0] === alternateDecimalSeparatorSymbol)) {
                actualNumeralSystem = NumeralSystem.detect(newValue.charAt(1));
            } else {
                actualNumeralSystem = NumeralSystem.detect(newValue.charAt(0));
            }

            if (actualNumeralSystem && (actualNumeralSystem.type === NumeralSystem.WesternArabicNumerals.type || actualNumeralSystem.type === numeralSystem.value.type)) {
                for (let i = 0; i < newValue.length; i++) {
                    const ch = newValue.charAt(i);

                    if (!NumeralSystem.WesternArabicNumerals.isDigit(ch) && !numeralSystem.value.isDigit(ch) && ch !== '-' && ch !== decimalSeparatorSymbol && (!isString(alternateDecimalSeparatorSymbol) || alternateDecimalSeparatorSymbol === digitGroupingSymbolType.symbol || ch !== alternateDecimalSeparatorSymbol)) {
                        break;
                    }

                    finalValue += newValue[i];
                }

                finalValue = numeralSystem.value.replaceWesternArabicDigitsToLocalizedDigits(finalValue);
            } else if (newValue === '-' || newValue === decimalSeparatorSymbol || (isString(alternateDecimalSeparatorSymbol) && alternateDecimalSeparatorSymbol !== digitGroupingSymbolType.symbol && newValue === alternateDecimalSeparatorSymbol) || newValue === `-${decimalSeparatorSymbol}` || (isString(alternateDecimalSeparatorSymbol) && alternateDecimalSeparatorSymbol !== digitGroupingSymbolType.symbol && newValue === `-${alternateDecimalSeparatorSymbol}`)) {
                finalValue = newValue;
            }

            if (isString(alternateDecimalSeparatorSymbol) && alternateDecimalSeparatorSymbol !== digitGroupingSymbolType.symbol) {
                finalValue = replaceAll(finalValue, alternateDecimalSeparatorSymbol, decimalSeparatorSymbol);
            }
        }

        if (finalValue !== newValue) {
            currentValue.value = finalValue;
        } else {
            let value: number = parseNumber(finalValue);

            if (Number.isNaN(value) || !Number.isFinite(value)) {
                value = 0;
            }

            emit('update:modelValue', value);
        }
    });

    return {
        // states
        currentValue,
        // functions
        onKeyUpDown,
        onPaste
    }
}
