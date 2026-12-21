package qif

import (
	"testing"

	"github.com/stretchr/testify/assert"
)

func TestNormalizeQifAmount(t *testing.T) {
	assert.Equal(t, "123.45", normalizeQifAmount("123.45"))
	assert.Equal(t, "-1234.56", normalizeQifAmount("-1,234.56"))
	assert.Equal(t, "1234567.89", normalizeQifAmount("1,234,567.89"))
	assert.Equal(t, "1234", normalizeQifAmount("1,234"))
	assert.Equal(t, "3250000", normalizeQifAmount("3,250,000"))
	assert.Equal(t, "-12.50", normalizeQifAmount("-12,50"))
	assert.Equal(t, "0.5", normalizeQifAmount("0,5"))
	assert.Equal(t, "1234.56", normalizeQifAmount("1.234,56"))
	assert.Equal(t, "1234567.89", normalizeQifAmount("1.234.567,89"))
}
