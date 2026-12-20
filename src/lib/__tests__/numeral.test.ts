import { describe, expect, it, vi } from 'vitest';

import {
    type BigDecimal,
    type NumberFormatOptions,
    NumeralSystem,
    DecimalSeparator,
    DigitGroupingSymbol,
    DigitGroupingType
} from '@/core/numeral.ts';

import {
    BIG_DECIMAL_ZERO,
    BIG_DECIMAL_NEGATIVE_INFINITY,
    BIG_DECIMAL_POSITIVE_INFINITY,
    parseBigDecimal,
    isBigDecimal,
    appendDigitGroupingSymbolAndDecimalSeparator,
    parseAmount,
    formatAmount,
    formatNumber,
    formatBigDecimal,
    formatExchangeRateAmount,
    getAdaptiveDisplayAmountRate,
    formatPercent,
    formatHiddenPercent
} from '@/lib/numeral.ts';

const numberFormatOptions: NumberFormatOptions = {
    numeralSystem: NumeralSystem.WesternArabicNumerals,
    digitGrouping: DigitGroupingType.ThousandsSeparator,
    digitGroupingSymbol: DigitGroupingSymbol.Comma,
    decimalSeparator: DecimalSeparator.Dot
};

describe('BigDecimal predicates', () => {
	it.each([
        ['0', true, true, false, false, true, true],
        ['-0', true, true, false, false, true, true],
        ['1', false, true, true, false, true, false],
        ['-1', false, true, false, true, false, true],
        ['Infinity', false, false, true, false, true, false],
        ['-Infinity', false, false, false, true, false, true],
        ['NaN', false, false, false, false, false, false],
    ])(
        'should report the state of %s',
        (value, zero, finite, positive, negative, positiveOrZero, negativeOrZero) => {
            const decimal = parseBigDecimal(value);

            expect(decimal.isZero()).toBe(zero);
            expect(decimal.isFinite()).toBe(finite);
            expect(decimal.isPositive()).toBe(positive);
            expect(decimal.isNegative()).toBe(negative);
            expect(decimal.isPositiveOrZero()).toBe(positiveOrZero);
            expect(decimal.isNegativeOrZero()).toBe(negativeOrZero);
            expect(decimal.isPositiveInfinity()).toBe(value === 'Infinity');
            expect(decimal.isNegativeInfinity()).toBe(value === '-Infinity');
            expect(decimal.isNaN()).toBe(value === 'NaN');
        }
    );

	it('should expose zero and infinity constants', () => {
        expect(BIG_DECIMAL_ZERO.isZero()).toBe(true);
        expect(BIG_DECIMAL_POSITIVE_INFINITY.isPositiveInfinity()).toBe(true);
        expect(BIG_DECIMAL_NEGATIVE_INFINITY.isNegativeInfinity()).toBe(true);
    });
});

describe('BigDecimal comparisons', () => {
	it('should compare with BigDecimal operands', () => {
        const value = parseBigDecimal('1.00000000000000000001');
        const smaller = parseBigDecimal('1.00000000000000000000');

        expect(value.equals(parseBigDecimal('1.00000000000000000001'))).toBe(true);
        expect(value.notEquals(smaller)).toBe(true);
        expect(value.compareTo(smaller)).toBe(1);
        expect(value.greaterThan(smaller)).toBe(true);
        expect(value.greaterThanOrEqual(value)).toBe(true);
        expect(smaller.lessThan(value)).toBe(true);
        expect(smaller.lessThanOrEqual(value)).toBe(true);
    });

	it('should compare with number operands', () => {
        const value = parseBigDecimal('2');

        expect(value.equals(2)).toBe(true);
        expect(value.notEquals(3)).toBe(true);
        expect(value.compareTo(2)).toBe(0);
        expect(value.greaterThan(1)).toBe(true);
        expect(value.greaterThanOrEqual(2)).toBe(true);
        expect(value.lessThan(3)).toBe(true);
        expect(value.lessThanOrEqual(2)).toBe(true);
    });

	it('should handle undefined equality operands', () => {
        const value = parseBigDecimal('1');

        expect(value.equals(undefined)).toBe(false);
        expect(value.notEquals(undefined)).toBe(true);
    });

	it('should include both boundaries in between checks', () => {
        const value = parseBigDecimal('2');

        expect(value.between(parseBigDecimal('2'), 3)).toBe(true);
        expect(value.between(1, parseBigDecimal('2'))).toBe(true);
        expect(value.between(3, 1)).toBe(false);
    });

	it('should make comparisons involving NaN unordered', () => {
        const value = parseBigDecimal('NaN');

        expect(value.equals(value)).toBe(false);
        expect(value.notEquals(value)).toBe(true);
        expect(value.compareTo(0)).toBeNaN();
        expect(value.greaterThan(0)).toBe(false);
        expect(value.greaterThanOrEqual(0)).toBe(false);
        expect(value.lessThan(0)).toBe(false);
        expect(value.lessThanOrEqual(0)).toBe(false);
        expect(value.between(-1, 1)).toBe(false);
    });
});

describe('BigDecimal arithmetic', () => {
	it('should perform exact arithmetic with BigDecimal operands', () => {
        const value = parseBigDecimal('0.1');
        const operand = parseBigDecimal('0.2');

        expect(value.add(operand).toString()).toBe('0.3');
        expect(value.subtract(operand).toString()).toBe('-0.1');
        expect(value.multiply(operand).toString()).toBe('0.02');
        expect(value.divide(operand).toString()).toBe('0.5');
    });

	it('should perform arithmetic with number operands', () => {
        const value = parseBigDecimal('10');

        expect(value.add(2).toString()).toBe('12');
        expect(value.subtract(2).toString()).toBe('8');
        expect(value.multiply(2).toString()).toBe('20');
        expect(value.divide(2).toString()).toBe('5');
    });

	it('should preserve the original immutable value', () => {
        const value = parseBigDecimal('1');

        value.add(1);
        value.subtract(1);
        value.multiply(2);
        value.divide(2);

        expect(value.toString()).toBe('1');
    });

	it('should handle division by zero according to decimal.js semantics', () => {
        expect(parseBigDecimal('1').divide(0).isPositiveInfinity()).toBe(true);
        expect(parseBigDecimal('-1').divide(BIG_DECIMAL_ZERO).isNegativeInfinity()).toBe(true);
        expect(BIG_DECIMAL_ZERO.divide(0).isNaN()).toBe(true);
    });

	it('should negate values and return their signs', () => {
        expect(parseBigDecimal('12.3').negate().toString()).toBe('-12.3');
        expect(parseBigDecimal('-12.3').negate().toString()).toBe('12.3');
        expect(parseBigDecimal('9').sign().toString()).toBe('1');
        expect(parseBigDecimal('-9').sign().toString()).toBe('-1');
        expect(BIG_DECIMAL_ZERO.sign().toString()).toBe('0');
        expect(parseBigDecimal('-0').sign().toString()).toBe('0');
        expect(parseBigDecimal('NaN').sign().toString()).toBe('0');
    });
});

describe('BigDecimal mathematical functions', () => {
	it('should calculate powers with BigDecimal and number exponents', () => {
        expect(parseBigDecimal('2').pow(parseBigDecimal('10')).toString()).toBe('1024');
        expect(parseBigDecimal('2').pow(-2).toString()).toBe('0.25');
        expect(BIG_DECIMAL_ZERO.pow(0).toString()).toBe('1');
        expect(parseBigDecimal('-2').pow(parseBigDecimal('0.5')).isNaN()).toBe(true);
    });

	it('should calculate square roots and reject negative radicands', () => {
        expect(parseBigDecimal('2.25').sqrt().toString()).toBe('1.5');
        expect(BIG_DECIMAL_ZERO.sqrt().toString()).toBe('0');
        expect(parseBigDecimal('-1').sqrt().isNaN()).toBe(true);
    });

	it('should calculate natural logarithms at their boundaries', () => {
        expect(parseBigDecimal('1').log().toString()).toBe('0');
        expect(BIG_DECIMAL_ZERO.log().isNegativeInfinity()).toBe(true);
        expect(parseBigDecimal('-1').log().isNaN()).toBe(true);
    });

	it('should calculate exponentials', () => {
        expect(BIG_DECIMAL_ZERO.exp().toString()).toBe('1');
        expect(BIG_DECIMAL_NEGATIVE_INFINITY.exp().toString()).toBe('0');
        expect(BIG_DECIMAL_POSITIVE_INFINITY.exp().isPositiveInfinity()).toBe(true);
    });

	it('should calculate absolute and truncated values', () => {
        expect(parseBigDecimal('-12.34').abs().toString()).toBe('12.34');
        expect(parseBigDecimal('12.99').truncate().toString()).toBe('12');
        expect(parseBigDecimal('-12.99').truncate().toString()).toBe('-12');
        expect(BIG_DECIMAL_POSITIVE_INFINITY.truncate().isPositiveInfinity()).toBe(true);
    });
});

describe('BigDecimal.toSafeIntegerNumber', () => {
	it.each([
        ['9007199254740991', 9007199254740991],
        ['-9007199254740991', -9007199254740991],
        ['1', 1],
        ['-1', -1],
        ['0', 0],
        ['-0', -0],
    ])('should convert safe integer %s to a number', (value, expected) => {
        const result = parseBigDecimal(value).toSafeIntegerNumber();

        if (Object.is(expected, -0)) {
            expect(Object.is(result, -0)).toBe(true);
        } else {
            expect(result).toBe(expected);
        }
    });

	it('should convert a BigDecimal created from a number', () => {
        expect(parseBigDecimal(Number.MAX_SAFE_INTEGER).toSafeIntegerNumber()).toBe(Number.MAX_SAFE_INTEGER);
        expect(parseBigDecimal(Number.MIN_SAFE_INTEGER).toSafeIntegerNumber()).toBe(Number.MIN_SAFE_INTEGER);
    });

	it.each([
        '9007199254740992',
        '-9007199254740992',
        '1.5',
        'NaN',
        'Infinity',
        '-Infinity',
    ])('should reject unsafe integer conversion for %s', value => {
        expect(() => parseBigDecimal(value).toSafeIntegerNumber()).toThrow(
            'cannot be converted to a safe integer number'
        );
    });

	it('should validate the rounded double result near the safe integer boundary', () => {
        expect(parseBigDecimal('9007199254740991.1').toSafeIntegerNumber()).toBe(Number.MAX_SAFE_INTEGER);
        expect(parseBigDecimal('-9007199254740991.1').toSafeIntegerNumber()).toBe(Number.MIN_SAFE_INTEGER);
    });

	it('should include the converted value in the error message', () => {
        expect(() => parseBigDecimal('1.5').toSafeIntegerNumber()).toThrow(
            'big decimal value "1.5" cannot be converted to a safe integer number'
        );
        expect(() => parseBigDecimal('NaN').toSafeIntegerNumber()).toThrow(
            'big decimal value "NaN" cannot be converted to a safe integer number'
        );
    });
});

describe('BigDecimal.toDoubleNumber', () => {
	it.each([
        ['0', 0],
        ['-1.25', -1.25],
        ['1.25', 1.25],
        ['5e-324', Number.MIN_VALUE],
        ['1.7976931348623157e+308', Number.MAX_VALUE],
        ['Infinity', Number.POSITIVE_INFINITY],
        ['-Infinity', Number.NEGATIVE_INFINITY],
    ])('should convert %s to the expected double', (value, expected) => {
        expect(parseBigDecimal(value).toDoubleNumber()).toBe(expected);
    });

	it('should preserve negative zero', () => {
        expect(Object.is(parseBigDecimal('-0').toDoubleNumber(), -0)).toBe(true);
    });

	it('should return NaN for a decimal NaN', () => {
        expect(parseBigDecimal('NaN').toDoubleNumber()).toBeNaN();
    });

	it('should expose double precision loss', () => {
        expect(parseBigDecimal('9007199254740993').toDoubleNumber()).toBe(9007199254740992);
        expect(parseBigDecimal('1.00000000000000000001').toDoubleNumber()).toBe(1);
    });

	it('should overflow and underflow according to JavaScript number boundaries', () => {
        expect(parseBigDecimal('1e+309').toDoubleNumber()).toBe(Number.POSITIVE_INFINITY);
        expect(parseBigDecimal('-1e+309').toDoubleNumber()).toBe(Number.NEGATIVE_INFINITY);
        expect(parseBigDecimal('1e-325').toDoubleNumber()).toBe(0);
        expect(Object.is(parseBigDecimal('-1e-325').toDoubleNumber(), -0)).toBe(true);
    });
});

describe('BigDecimal.toString', () => {
	it('should serialize without exponential notation', () => {
        expect(parseBigDecimal('1e+25').toString()).toBe('10000000000000000000000000');
        expect(parseBigDecimal('1e-25').toString()).toBe('0.0000000000000000000000001');
    });

	it.each([
        ['NaN', 'NaN'],
        ['Infinity', 'Infinity'],
        ['-Infinity', '-Infinity'],
        ['-0', '0'],
    ])('should serialize special value %s as %s', (value, expected) => {
        expect(parseBigDecimal(value).toString()).toBe(expected);
    });
});

describe('parseBigDecimal', () => {
	it.each([
        ['0', '0'],
        ['-0', '0'],
        ['00123.4500', '123.45'],
        ['1e+21', '1000000000000000000000'],
        ['-99999999999999999999.99999999999999999999', '-99999999999999999999.99999999999999999999'],
    ])('should parse string %j without losing precision', (value, expected) => {
        expect(parseBigDecimal(value).toString()).toBe(expected);
    });

	it('should parse numbers', () => {
        expect(parseBigDecimal(123.45).toString()).toBe('123.45');
    });

	it('should return NaN for unsupported runtime values', () => {
        expect(parseBigDecimal(null as unknown as string).isNaN()).toBe(true);
    });

	it('should reject invalid decimal strings', () => {
        expect(() => parseBigDecimal('not-a-number')).toThrow();
    });
});

describe('isBigDecimal', () => {
	it('should identify values created by parseBigDecimal', () => {
        expect(isBigDecimal(parseBigDecimal('1'))).toBe(true);
    });

	it.each([0, '1', null, undefined, {}, Number.NaN])('should reject non-BigDecimal value %j', value => {
        expect(isBigDecimal(value)).toBe(false);
    });
});

describe('appendDigitGroupingSymbolAndDecimalSeparator', () => {
	it('should format empty text', () => {
		expect(appendDigitGroupingSymbolAndDecimalSeparator('', numberFormatOptions)).toBe('');
	});

	it('should format integers', () => {
		expect(appendDigitGroupingSymbolAndDecimalSeparator('1234567', numberFormatOptions)).toBe('1,234,567');
	});

	it('should format zero', () => {
		expect(appendDigitGroupingSymbolAndDecimalSeparator('0', numberFormatOptions)).toBe('0');
	});

	it('should format negative decimals', () => {
		expect(appendDigitGroupingSymbolAndDecimalSeparator('-1234.50', numberFormatOptions)).toBe('-1,234.50');
	});

	it('should format trailing decimal zeros', () => {
		expect(appendDigitGroupingSymbolAndDecimalSeparator('12.3400', numberFormatOptions)).toBe('12.3400');
	});

	it('should format trailing decimal separator', () => {
		expect(appendDigitGroupingSymbolAndDecimalSeparator('12.', numberFormatOptions)).toBe('12');
	});

	it('should format hidden amounts', () => {
		expect(appendDigitGroupingSymbolAndDecimalSeparator('***', numberFormatOptions)).toBe('*.**');
	});

	it('should format leading decimal separators', () => {
		expect(appendDigitGroupingSymbolAndDecimalSeparator('.5', numberFormatOptions)).toBe('.5');
	});

	it('should disable grouping', () => {
		expect(appendDigitGroupingSymbolAndDecimalSeparator('1234.56', { ...numberFormatOptions, digitGrouping: DigitGroupingType.None })).toBe('1234.56');
	});

	it('should work without a runtime grouping type', () => {
		expect(appendDigitGroupingSymbolAndDecimalSeparator('1234.56', { ...numberFormatOptions, digitGrouping: undefined as unknown as DigitGroupingType })).toBe('1234.56');
	});

	it('should fall back to default numeric symbols', () => {
		expect(appendDigitGroupingSymbolAndDecimalSeparator('1234.56', {} as NumberFormatOptions)).toBe('1234.56');
	});

	it('should apply Indian grouping', () => {
		expect(appendDigitGroupingSymbolAndDecimalSeparator('12345678.9', { ...numberFormatOptions, digitGrouping: DigitGroupingType.IndianNumberGrouping })).toBe('1,23,45,678.9');
	});

	it('should use comma decimals and dot grouping', () => {
		expect(appendDigitGroupingSymbolAndDecimalSeparator('1234.56', { ...numberFormatOptions, decimalSeparator: DecimalSeparator.Comma, digitGroupingSymbol: DigitGroupingSymbol.Dot })).toBe('1.234,56');
	});

	it('should format localized digits and Arabic separators', () => {
		expect(appendDigitGroupingSymbolAndDecimalSeparator('١٢٣٤.٥٦', { ...numberFormatOptions, numeralSystem: NumeralSystem.EasternArabicNumerals, decimalSeparator: DecimalSeparator.Arabic, digitGroupingSymbol: DigitGroupingSymbol.Arabic })).toBe('١٬٢٣٤٫٥٦');
	});

	it('should reject repeated separators', () => {
		expect(() => appendDigitGroupingSymbolAndDecimalSeparator('12.3.4', numberFormatOptions)).toThrow('is not a valid textual number');
	});

	it('should reject letters in the fractional part', () => {
		expect(() => appendDigitGroupingSymbolAndDecimalSeparator('12.3x', numberFormatOptions)).toThrow('is not a valid textual number');
	});
});

describe('parseAmount', () => {
	it('should preserve comma decimals with Arabic grouping', () => {
		expect(parseAmount('123,45', {
			numeralSystem: NumeralSystem.WesternArabicNumerals,
			decimalSeparator: DecimalSeparator.Comma,
			digitGroupingSymbol: DigitGroupingSymbol.Arabic,
			digitGrouping: DigitGroupingType.None
		})).toBe(12345);
	});

	it('should still accept Western aliases for Arabic separators', () => {
		expect(parseAmount('1,234.56', {
			numeralSystem: NumeralSystem.WesternArabicNumerals,
			decimalSeparator: DecimalSeparator.Arabic,
			digitGroupingSymbol: DigitGroupingSymbol.Arabic,
			digitGrouping: DigitGroupingType.None
		})).toBe(123456);
	});

	it('should reject mixed decimal symbols', () => {
		expect(parseAmount('1.2٫3', {
			numeralSystem: NumeralSystem.WesternArabicNumerals,
			decimalSeparator: DecimalSeparator.Arabic,
			digitGroupingSymbol: DigitGroupingSymbol.Arabic,
			digitGrouping: DigitGroupingType.None
		})).toBeNaN();
	});

	it('should parse empty text', () => {
		expect(parseAmount('', numberFormatOptions)).toBe(0);
	});

	it('should parse a lone minus', () => {
		expect(parseAmount('-', numberFormatOptions)).toBe(0);
	});

	it('should parse nonstring runtime input', () => {
		expect(parseAmount(null as unknown as string, numberFormatOptions)).toBe(0);
	});

	it('should parse zero', () => {
		expect(parseAmount('0', numberFormatOptions)).toBe(0);
	});

	it('should parse integer amounts', () => {
		expect(parseAmount('123', numberFormatOptions)).toBe(12300);
	});

	it('should parse grouped amounts', () => {
		expect(parseAmount('1,234.56', numberFormatOptions)).toBe(123456);
	});

	it('should parse negative amounts', () => {
		expect(parseAmount('-1,234.56', numberFormatOptions)).toBe(-123456);
	});

	it('should parse one fractional digit', () => {
		expect(parseAmount('12.3', numberFormatOptions)).toBe(1230);
	});

	it('should parse two fractional digits', () => {
		expect(parseAmount('12.34', numberFormatOptions)).toBe(1234);
	});

	it('should parse excess fractional digits by truncation', () => {
		expect(parseAmount('12.3499', numberFormatOptions)).toBe(1234);
	});

	it('should parse negative excess fractional digits toward zero', () => {
		expect(parseAmount('-12.3499', numberFormatOptions)).toBe(-1234);
	});

	it('should parse a leading decimal separator', () => {
		expect(parseAmount('.25', numberFormatOptions)).toBe(25);
	});

	it('should parse negative leading decimals', () => {
		expect(parseAmount('-.25', numberFormatOptions)).toBe(-25);
	});

	it('should parse a trailing decimal separator', () => {
		expect(parseAmount('12.', numberFormatOptions)).toBe(1200);
	});

	it('should return NaN for invalid text', () => {
		expect(parseAmount('invalid', numberFormatOptions)).toBeNaN();
	});

	it('should return NaN for invalid fractions', () => {
		expect(parseAmount('12.xx', numberFormatOptions)).toBeNaN();
	});

	it('should preserve existing integer prefix parsing', () => {
		expect(parseAmount('12abc', numberFormatOptions)).toBe(1200);
	});

	it('should use runtime defaults', () => {
		expect(parseAmount('1,234.56', {} as NumberFormatOptions)).toBe(123456);
	});

	it('should remove space grouping', () => {
		expect(parseAmount('1 234.56', { ...numberFormatOptions, digitGroupingSymbol: DigitGroupingSymbol.Space })).toBe(123456);
	});

	it('should remove apostrophe grouping', () => {
		expect(parseAmount("1'234.56", { ...numberFormatOptions, digitGroupingSymbol: DigitGroupingSymbol.Apostrophe })).toBe(123456);
	});

	it('should parse comma decimals and dot grouping', () => {
		expect(parseAmount('1.234,56', { ...numberFormatOptions, decimalSeparator: DecimalSeparator.Comma, digitGroupingSymbol: DigitGroupingSymbol.Dot })).toBe(123456);
	});

	it('should parse Persian digits', () => {
		expect(parseAmount('۱٬۲۳۴٫۵۶', { ...numberFormatOptions, numeralSystem: NumeralSystem.PersianDigits, decimalSeparator: DecimalSeparator.Arabic, digitGroupingSymbol: DigitGroupingSymbol.Arabic })).toBe(123456);
	});

	it('should parse Arabic digits with native separators', () => {
		expect(parseAmount('١٬٢٣٤٫٥٦', { ...numberFormatOptions, numeralSystem: NumeralSystem.EasternArabicNumerals, decimalSeparator: DecimalSeparator.Arabic, digitGroupingSymbol: DigitGroupingSymbol.Arabic })).toBe(123456);
	});

	it('should parse a leading alternate decimal', () => {
		expect(parseAmount('.5', { ...numberFormatOptions, decimalSeparator: DecimalSeparator.Arabic, digitGroupingSymbol: DigitGroupingSymbol.Arabic })).toBe(50);
	});

	it('should not treat dot grouping as an alternate decimal', () => {
		expect(parseAmount('1.234٫56', { ...numberFormatOptions, decimalSeparator: DecimalSeparator.Arabic, digitGroupingSymbol: DigitGroupingSymbol.Dot })).toBe(123456);
	});

	it('should accept native decimals with alternate grouping', () => {
		expect(parseAmount('1,234٫56', { ...numberFormatOptions, decimalSeparator: DecimalSeparator.Arabic, digitGroupingSymbol: DigitGroupingSymbol.Arabic })).toBe(123456);
	});

	it('should accept alternate decimals with native grouping', () => {
		expect(parseAmount('1٬234.56', { ...numberFormatOptions, decimalSeparator: DecimalSeparator.Arabic, digitGroupingSymbol: DigitGroupingSymbol.Arabic })).toBe(123456);
	});
});

describe('formatAmount', () => {
	it('should format zero', () => {
		expect(formatAmount(parseBigDecimal(0), numberFormatOptions)).toBe('0.00');
	});

	it('should format single minor units', () => {
		expect(formatAmount(parseBigDecimal(1), numberFormatOptions)).toBe('0.01');
	});

	it('should format two minor unit digits', () => {
		expect(formatAmount(parseBigDecimal(12), numberFormatOptions)).toBe('0.12');
	});

	it('should format whole units', () => {
		expect(formatAmount(parseBigDecimal(100), numberFormatOptions)).toBe('1.00');
	});

	it('should format grouped amounts', () => {
		expect(formatAmount(parseBigDecimal(123456), numberFormatOptions)).toBe('1,234.56');
	});

	it('should format negative minor units', () => {
		expect(formatAmount(parseBigDecimal(-1), numberFormatOptions)).toBe('-0.01');
	});

	it('should format negative grouped amounts', () => {
		expect(formatAmount(parseBigDecimal(-123456), numberFormatOptions)).toBe('-1,234.56');
	});

	it('should format fractional minor units by truncation', () => {
		expect(formatAmount(parseBigDecimal('123.99'), numberFormatOptions)).toBe('1.23');
	});

	it('should format negative fractional minor units toward zero', () => {
		expect(formatAmount(parseBigDecimal('-123.99'), numberFormatOptions)).toBe('-1.23');
	});

	it('should reject a missing amount', () => {
		expect(() => formatAmount(null as unknown as BigDecimal, numberFormatOptions)).toThrow('is not valid');
	});

	it('should use runtime defaults', () => {
		expect(formatAmount(parseBigDecimal(123456), {} as NumberFormatOptions)).toBe('1234.56');
	});

	it('should handle zero decimal count with whole units', () => {
		expect(formatAmount(parseBigDecimal(1200), { ...numberFormatOptions, decimalNumberCount: 0 })).toBe('12');
	});

	it('should handle zero decimal count with one significant digit', () => {
		expect(formatAmount(parseBigDecimal(1230), { ...numberFormatOptions, decimalNumberCount: 0 })).toBe('12.3');
	});

	it('should handle zero decimal count with two significant digits', () => {
		expect(formatAmount(parseBigDecimal(1234), { ...numberFormatOptions, decimalNumberCount: 0 })).toBe('12.34');
	});

	it('should handle one decimal count with a trailing zero', () => {
		expect(formatAmount(parseBigDecimal(1230), { ...numberFormatOptions, decimalNumberCount: 1 })).toBe('12.3');
	});

	it('should handle one decimal count with a significant second digit', () => {
		expect(formatAmount(parseBigDecimal(1234), { ...numberFormatOptions, decimalNumberCount: 1 })).toBe('12.34');
	});

	it('should handle two decimals including trailing zero', () => {
		expect(formatAmount(parseBigDecimal(1230), { ...numberFormatOptions, decimalNumberCount: 2 })).toBe('12.30');
	});

	it('should handle unsupported decimal count', () => {
		expect(formatAmount(parseBigDecimal(1230), { ...numberFormatOptions, decimalNumberCount: 3 })).toBe('12.30');
	});

	it('should handle trimming both zero decimals', () => {
		expect(formatAmount(parseBigDecimal(1200), { ...numberFormatOptions, trimTailZero: true })).toBe('12');
	});

	it('should handle trimming one trailing zero', () => {
		expect(formatAmount(parseBigDecimal(1230), { ...numberFormatOptions, trimTailZero: true })).toBe('12.3');
	});

	it('should handle preserving a leading fractional zero', () => {
		expect(formatAmount(parseBigDecimal(1201), { ...numberFormatOptions, trimTailZero: true })).toBe('12.01');
	});

	it('should handle preserving significant decimals', () => {
		expect(formatAmount(parseBigDecimal(1234), { ...numberFormatOptions, trimTailZero: true })).toBe('12.34');
	});

	it('should use Indian grouping', () => {
		expect(formatAmount(parseBigDecimal(123456789), { ...numberFormatOptions, digitGrouping: DigitGroupingType.IndianNumberGrouping })).toBe('12,34,567.89');
	});

	it('should format without grouping', () => {
		expect(formatAmount(parseBigDecimal(123456), { ...numberFormatOptions, digitGrouping: DigitGroupingType.None })).toBe('1234.56');
	});

	it('should apply Arabic numerals and symbols', () => {
		expect(formatAmount(parseBigDecimal(-123456), { ...numberFormatOptions, numeralSystem: NumeralSystem.EasternArabicNumerals, decimalSeparator: DecimalSeparator.Arabic, digitGroupingSymbol: DigitGroupingSymbol.Arabic })).toBe('-١٬٢٣٤٫٥٦');
	});

	it('should preserve an empty intermediate amount representation', () => {
		const format = vi.spyOn(NumeralSystem.WesternArabicNumerals, 'formatBigDecimal').mockReturnValueOnce('');

		try {
			expect(formatAmount(parseBigDecimal(123), numberFormatOptions)).toBe('');
		} finally {
			format.mockRestore();
		}
	});

	it('should format an amount without a runtime grouping type', () => {
		expect(formatAmount(parseBigDecimal(123456), { ...numberFormatOptions, digitGrouping: undefined as unknown as DigitGroupingType })).toBe('1234.56');
	});

	it('should default a nonnumeric decimal count', () => {
		expect(formatAmount(parseBigDecimal(1230), { ...numberFormatOptions, decimalNumberCount: '1' as unknown as number })).toBe('12.30');
	});

	it('should format comma decimals and dot grouping for amounts', () => {
		expect(formatAmount(parseBigDecimal(123456), { ...numberFormatOptions, decimalSeparator: DecimalSeparator.Comma, digitGroupingSymbol: DigitGroupingSymbol.Dot })).toBe('1.234,56');
	});

	it('should preserve exact minor units near the safe integer boundary', () => {
		expect(formatAmount(parseBigDecimal('9007199254740991'), numberFormatOptions)).toBe('90,071,992,547,409.91');
	});

	it('should trim fractional zeros using localized zero digits', () => {
		expect(formatAmount(parseBigDecimal(1230), { ...numberFormatOptions, numeralSystem: NumeralSystem.PersianDigits, decimalSeparator: DecimalSeparator.Arabic, trimTailZero: true })).toBe('۱۲٫۳');
	});

	it('should retain both fractional digits when neither is zero', () => {
		expect(formatAmount(parseBigDecimal(1234), { ...numberFormatOptions, decimalNumberCount: 2, trimTailZero: false })).toBe('12.34');
	});
});

describe('formatNumber', () => {
	it('should format zero', () => {
		expect(formatNumber(0, numberFormatOptions)).toBe('0');
	});

	it('should format negative decimals', () => {
		expect(formatNumber(-1234.56, numberFormatOptions)).toBe('-1,234.56');
	});

	it('should format unrounded fractional digits', () => {
		expect(formatNumber(12.34567, numberFormatOptions)).toBe('12.34567');
	});

	it('should use runtime defaults', () => {
		expect(formatNumber(1234.56, {} as NumberFormatOptions)).toBe('1234.56');
	});

	it('should truncate precision', () => {
		expect(formatNumber(12.349, numberFormatOptions, 2)).toBe('12.34');
	});

	it('should truncate negative values toward zero', () => {
		expect(formatNumber(-12.349, numberFormatOptions, 2)).toBe('-12.34');
	});

	it('should support zero precision', () => {
		expect(formatNumber(12.9, numberFormatOptions, 0)).toBe('12');
	});

	it('should support negative precision', () => {
		expect(formatNumber(129, numberFormatOptions, -1)).toBe('120');
	});

	it('should avoid padding decimal zeros', () => {
		expect(formatNumber(12.3, numberFormatOptions, 4)).toBe('12.3');
	});

	it('should localize digits and separators', () => {
		expect(formatNumber(1234.56, { ...numberFormatOptions, numeralSystem: NumeralSystem.PersianDigits, decimalSeparator: DecimalSeparator.Arabic, digitGroupingSymbol: DigitGroupingSymbol.Arabic })).toBe('۱٬۲۳۴٫۵۶');
	});

	it('should disable grouping', () => {
		expect(formatNumber(1234.56, { ...numberFormatOptions, digitGrouping: DigitGroupingType.None })).toBe('1234.56');
	});

	it('should preserve the existing failure for NaN number formatting', () => {
		expect(() => formatNumber(Number.NaN, numberFormatOptions)).toThrow('is not a valid textual number');
	});

	it('should preserve the existing failure for infinite number formatting', () => {
		expect(() => formatNumber(Number.POSITIVE_INFINITY, numberFormatOptions)).toThrow('is not a valid textual number');
	});

	it('should format integers without adding fractional zeros', () => {
		expect(formatNumber(1234, numberFormatOptions)).toBe('1,234');
	});
});

describe('formatBigDecimal', () => {
	it('should format zero', () => {
		expect(formatBigDecimal(parseBigDecimal(0), numberFormatOptions)).toBe('0');
	});

	it('should format negative decimals', () => {
		expect(formatBigDecimal(parseBigDecimal(-1234.56), numberFormatOptions)).toBe('-1,234.56');
	});

	it('should format unrounded fractional digits', () => {
		expect(formatBigDecimal(parseBigDecimal(12.34567), numberFormatOptions)).toBe('12.34567');
	});

	it('should use runtime defaults', () => {
		expect(formatBigDecimal(parseBigDecimal(1234.56), {} as NumberFormatOptions)).toBe('1234.56');
	});

	it('should truncate precision', () => {
		expect(formatBigDecimal(parseBigDecimal(12.349), numberFormatOptions, 2)).toBe('12.34');
	});

	it('should truncate negative values toward zero', () => {
		expect(formatBigDecimal(parseBigDecimal(-12.349), numberFormatOptions, 2)).toBe('-12.34');
	});

	it('should support zero precision', () => {
		expect(formatBigDecimal(parseBigDecimal(12.9), numberFormatOptions, 0)).toBe('12');
	});

	it('should support negative precision', () => {
		expect(formatBigDecimal(parseBigDecimal(129), numberFormatOptions, -1)).toBe('120');
	});

	it('should avoid padding decimal zeros', () => {
		expect(formatBigDecimal(parseBigDecimal(12.3), numberFormatOptions, 4)).toBe('12.3');
	});

	it('should localize digits and separators', () => {
		expect(formatBigDecimal(parseBigDecimal(1234.56), { ...numberFormatOptions, numeralSystem: NumeralSystem.PersianDigits, decimalSeparator: DecimalSeparator.Arabic, digitGroupingSymbol: DigitGroupingSymbol.Arabic })).toBe('۱٬۲۳۴٫۵۶');
	});

	it('should disable grouping', () => {
		expect(formatBigDecimal(parseBigDecimal(1234.56), { ...numberFormatOptions, digitGrouping: DigitGroupingType.None })).toBe('1234.56');
	});

	it('should preserve values beyond double precision', () => {
		expect(formatBigDecimal(parseBigDecimal('9007199254740993.123456'), numberFormatOptions)).toBe('9,007,199,254,740,993.123456');
	});

	it('should preserve the existing failure for infinite decimal formatting', () => {
		expect(() => formatBigDecimal(BIG_DECIMAL_POSITIVE_INFINITY, numberFormatOptions)).toThrow('is not a valid textual number');
	});

	it('should return empty text for a missing decimal without precision', () => {
		expect(formatBigDecimal(null as unknown as BigDecimal, numberFormatOptions)).toBe('');
	});

	it('should truncate a decimal below the smallest requested precision to zero', () => {
		expect(formatBigDecimal(parseBigDecimal('0.009'), numberFormatOptions, 2)).toBe('0');
	});
});

describe('formatPercent', () => {
	const formatOptions = {
        digitGrouping: DigitGroupingType.None,
        digitGroupingSymbol: DigitGroupingSymbol.Default,
        decimalSeparator: DecimalSeparator.Dot
    };

	it('should use the Western Arabic percent sign with Western Arabic numerals', () => {
        expect(formatPercent(12.5, 2, '<0.01', {
            ...formatOptions,
            numeralSystem: NumeralSystem.WesternArabicNumerals
        })).toBe('12.5%');
    });

	it('should use the Arabic percent sign and direction mark with Eastern Arabic numerals', () => {
        expect(formatPercent(12.5, 2, '<0.01', {
            ...formatOptions,
            numeralSystem: NumeralSystem.EasternArabicNumerals
        })).toBe('١٢.٥\u066A\u061C');
    });

	it('should use the Arabic percent sign with Persian digits', () => {
        expect(formatPercent(12.5, 2, '<0.01', {
            ...formatOptions,
            numeralSystem: NumeralSystem.PersianDigits
        })).toBe('۱۲.۵\u066A');
    });

	it('should localize the percent sign in the low precision threshold', () => {
        expect(formatPercent(0.005, 2, '<0.01', {
            ...formatOptions,
            numeralSystem: NumeralSystem.EasternArabicNumerals
        })).toBe('<٠.٠١\u066A\u061C');
    });

	it('should localize the percent sign in a threshold with a custom decimal separator', () => {
        expect(formatPercent(0.005, 2, '<0.01', {
            ...formatOptions,
            numeralSystem: NumeralSystem.PersianDigits,
            decimalSeparator: DecimalSeparator.Comma
        })).toBe('<۰,۰۱\u066A');
    });

	it('should format zero', () => {
		expect(formatPercent(0, 2, '<0.01', numberFormatOptions)).toBe('0%');
	});

	it('should format negative values', () => {
		expect(formatPercent(-12.349, 2, '<0.01', numberFormatOptions)).toBe('-12.34%');
	});

	it('should format exact threshold values', () => {
		expect(formatPercent(0.01, 2, '<0.01', numberFormatOptions)).toBe('0.01%');
	});

	it('should format positive threshold labels', () => {
		expect(formatPercent(0.005, 2, '<0.01', numberFormatOptions)).toBe('<0.01%');
	});

	it('should format small values without a threshold label', () => {
		expect(formatPercent(0.005, 2, '', numberFormatOptions)).toBe('0%');
	});

	it('should format zero precision', () => {
		expect(formatPercent(12.9, 0, '', numberFormatOptions)).toBe('12%');
	});

	it('should fall back to default symbols', () => {
		expect(formatPercent(12.5, 2, '', {} as NumberFormatOptions)).toBe('12.5%');
	});

	it('should use Arabic decimals in the threshold label', () => {
		expect(formatPercent(0.005, 2, '<0.01', { ...numberFormatOptions, numeralSystem: NumeralSystem.EasternArabicNumerals, decimalSeparator: DecimalSeparator.Arabic })).toBe('<٠٫٠١\u066A\u061C');
	});

	it('should apply grouping to large percentages', () => {
		expect(formatPercent(1234.56, 2, '', numberFormatOptions)).toBe('1,234.56%');
	});

	it('should use decimal truncation when formatting percentage precision', () => {
		expect(formatPercent(12.349, 2, '', numberFormatOptions)).toBe('12.34%');
	});

	it('should format a positive value without multiplying it by one hundred', () => {
		expect(formatPercent(0.5, 2, '', numberFormatOptions)).toBe('0.5%');
	});

	it('should use Arabic decimal separators in ordinary percentages', () => {
		expect(formatPercent(12.5, 2, '', { ...numberFormatOptions, decimalSeparator: DecimalSeparator.Arabic })).toBe('12٫5%');
	});
});

describe('formatHiddenPercent', () => {
	it('should format a hidden percent with the Western Arabic percent sign', () => {
        expect(formatHiddenPercent(NumeralSystem.WesternArabicNumerals, DecimalSeparator.Dot)).toBe('*.**%');
    });

	it('should format a hidden percent with the Eastern Arabic percent sign and direction mark', () => {
        expect(formatHiddenPercent(NumeralSystem.EasternArabicNumerals, DecimalSeparator.Dot)).toBe('*.**\u066A\u061C');
    });

	it('should use comma decimals', () => {
		expect(formatHiddenPercent(NumeralSystem.WesternArabicNumerals, DecimalSeparator.Comma)).toBe('*,**%');
	});

	it('should use Arabic decimals and directional percent sign', () => {
		expect(formatHiddenPercent(NumeralSystem.EasternArabicNumerals, DecimalSeparator.Arabic)).toBe('*٫**\u066A\u061C');
	});

	it('should use the Persian percent sign', () => {
		expect(formatHiddenPercent(NumeralSystem.PersianDigits, DecimalSeparator.Arabic)).toBe('*٫**\u066A');
	});
});

describe('formatExchangeRateAmount', () => {
	it('should format zero', () => {
		expect(formatExchangeRateAmount(parseBigDecimal(0), numberFormatOptions)).toBe('0');
	});

	it('should format integer rates', () => {
		expect(formatExchangeRateAmount(parseBigDecimal(1234), numberFormatOptions)).toBe('1,234');
	});

	it('should format small rates', () => {
		expect(formatExchangeRateAmount(parseBigDecimal('0.00123456'), numberFormatOptions)).toBe('0.001234');
	});

	it('should format very small rates', () => {
		expect(formatExchangeRateAmount(parseBigDecimal('0.00000123456'), numberFormatOptions)).toBe('0.000001234');
	});

	it('should format short fractional rates', () => {
		expect(formatExchangeRateAmount(parseBigDecimal('0.0001'), numberFormatOptions)).toBe('0.0001');
	});

	it('should format ordinary fractional rates', () => {
		expect(formatExchangeRateAmount(parseBigDecimal('1.234567'), numberFormatOptions)).toBe('1.2345');
	});

	it('should format large fractional rates', () => {
		expect(formatExchangeRateAmount(parseBigDecimal('123456.789'), numberFormatOptions)).toBe('123,456.7');
	});

	it('should format negative fractional rates', () => {
		expect(formatExchangeRateAmount(parseBigDecimal('-12.34567'), numberFormatOptions)).toBe('-12.34');
	});

	it('should use runtime defaults', () => {
		expect(formatExchangeRateAmount(parseBigDecimal('1234.5'), {} as NumberFormatOptions)).toBe('1234.5');
	});

	it('should localize rates', () => {
		expect(formatExchangeRateAmount(parseBigDecimal('0.00123456'), { ...numberFormatOptions, numeralSystem: NumeralSystem.EasternArabicNumerals, decimalSeparator: DecimalSeparator.Arabic })).toBe('٠٫٠٠١٢٣٤');
	});

	it('should format short integer rates without a separator', () => {
		expect(formatExchangeRateAmount(parseBigDecimal(2), numberFormatOptions)).toBe('2');
	});

	it('should preserve a trailing zero inside the trimmed exchange rate', () => {
		expect(formatExchangeRateAmount(parseBigDecimal('1.230056'), numberFormatOptions)).toBe('1.2300');
	});

	it('should keep a short fractional exchange rate unchanged', () => {
		expect(formatExchangeRateAmount(parseBigDecimal('1.25'), numberFormatOptions)).toBe('1.25');
	});
});

describe('getAdaptiveDisplayAmountRate', () => {
	it('should handle a larger first amount', () => {
		expect(getAdaptiveDisplayAmountRate(300, 100, numberFormatOptions)).toBe('3 : 1');
	});

	it('should handle a larger second amount', () => {
		expect(getAdaptiveDisplayAmountRate(100, 300, numberFormatOptions)).toBe('1 : 3');
	});

	it('should handle fractional ratios', () => {
		expect(getAdaptiveDisplayAmountRate(125, 100, numberFormatOptions)).toBe('1.25 : 1');
	});

	it('should handle a zero first amount without rates', () => {
		expect(getAdaptiveDisplayAmountRate(0, 100, numberFormatOptions)).toBe(null);
	});

	it('should handle a zero second amount without rates', () => {
		expect(getAdaptiveDisplayAmountRate(100, 0, numberFormatOptions)).toBe(null);
	});

	it('should handle equal amounts without rates', () => {
		expect(getAdaptiveDisplayAmountRate(100, 100, numberFormatOptions)).toBe(null);
	});

	it('should handle fallback rates with a larger source', () => {
		expect(getAdaptiveDisplayAmountRate(100, 100, numberFormatOptions, { rate: '3' }, { rate: '1' })).toBe('3 : 1');
	});

	it('should handle fallback rates with a larger target', () => {
		expect(getAdaptiveDisplayAmountRate(100, 100, numberFormatOptions, { rate: '1' }, { rate: '3' })).toBe('1 : 3');
	});

	it('should handle equal fallback rates', () => {
		expect(getAdaptiveDisplayAmountRate(100, 100, numberFormatOptions, { rate: '2' }, { rate: '2' })).toBe('1 : 1');
	});

	it('should handle a missing target rate', () => {
		expect(getAdaptiveDisplayAmountRate(100, 100, numberFormatOptions, { rate: '1' }, undefined)).toBe(null);
	});

	it('should handle a missing source rate', () => {
		expect(getAdaptiveDisplayAmountRate(100, 100, numberFormatOptions, undefined, { rate: '1' })).toBe(null);
	});

	it('should handle an empty source rate', () => {
		expect(getAdaptiveDisplayAmountRate(100, 100, numberFormatOptions, { rate: '' }, { rate: '1' })).toBe(null);
	});

	it('should handle an empty target rate', () => {
		expect(getAdaptiveDisplayAmountRate(100, 100, numberFormatOptions, { rate: '1' }, { rate: '' })).toBe(null);
	});

	it('should handle an invalid source rate', () => {
		expect(getAdaptiveDisplayAmountRate(100, 100, numberFormatOptions, { rate: 'invalid' }, { rate: '1' })).toBe(null);
	});

	it('should handle an invalid target rate', () => {
		expect(getAdaptiveDisplayAmountRate(100, 100, numberFormatOptions, { rate: '1' }, { rate: 'invalid' })).toBe(null);
	});

	it('should prefer unequal nonzero amounts over supplied rates', () => {
		expect(getAdaptiveDisplayAmountRate(300, 100, numberFormatOptions, { rate: '1' }, { rate: '9' })).toBe('3 : 1');
	});

	it('should use rates when an amount is zero', () => {
		expect(getAdaptiveDisplayAmountRate(0, 100, numberFormatOptions, { rate: '1' }, { rate: '2' })).toBe('1 : 2');
	});

	it('should use runtime defaults', () => {
		expect(getAdaptiveDisplayAmountRate(100, 200, {} as NumberFormatOptions)).toBe('1 : 2');
	});

	it('should localize both parts of the ratio', () => {
		expect(getAdaptiveDisplayAmountRate(125, 100, { ...numberFormatOptions, numeralSystem: NumeralSystem.EasternArabicNumerals, decimalSeparator: DecimalSeparator.Arabic })).toBe('١٫٢٥ : ١');
	});

	it('should format the inverse fractional amount ratio', () => {
		expect(getAdaptiveDisplayAmountRate(100, 125, numberFormatOptions)).toBe('1 : 1.25');
	});

	it('should use fallback rates when both amounts are zero', () => {
		expect(getAdaptiveDisplayAmountRate(0, 0, numberFormatOptions, { rate: '2' }, { rate: '1' })).toBe('2 : 1');
	});

	it('should use fallback rates when only the second amount is zero', () => {
		expect(getAdaptiveDisplayAmountRate(100, 0, numberFormatOptions, { rate: '2' }, { rate: '1' })).toBe('2 : 1');
	});

	it('should display a grouped amount ratio', () => {
		expect(getAdaptiveDisplayAmountRate(123456, 100, numberFormatOptions)).toBe('1,234.5 : 1');
	});
});
