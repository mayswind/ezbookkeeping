package exchangerates

import (
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"

	"github.com/gin-gonic/gin"
	"github.com/stretchr/testify/assert"

	"github.com/mayswind/ezbookkeeping/pkg/core"
	"github.com/mayswind/ezbookkeeping/pkg/errs"
	"github.com/mayswind/ezbookkeeping/pkg/models"
	"github.com/mayswind/ezbookkeeping/pkg/settings"
	"github.com/mayswind/ezbookkeeping/pkg/utils"
)

func TestExchangeRatesApiLatestExchangeRateHandler_CentralBankOfArgentinaDataSource(t *testing.T) {
	exchangeRateResponse := executeLatestExchangeRateHandler(t, settings.CentralBankOfArgentinaDataSource)

	if exchangeRateResponse == nil {
		return
	}

	assert.Equal(t, "ARS", exchangeRateResponse.BaseCurrency)

	supportedCurrencyCodes := []string{"AUD", "AWG", "BOB", "BRL", "CAD", "CHF", "CLP", "CNY", "COP", "CZK",
		"DKK", "EUR", "GBP", "HKD", "ILS", "INR", "JPY", "NIO", "NOK", "NZD", "PEN", "PYG", "RSD", "RUB",
		"SEK", "SGD", "TRY", "USD", "UYU", "VND", "ZAR"}

	checkExchangeRatesHaveSpecifiedCurrencies(t, exchangeRateResponse.BaseCurrency, supportedCurrencyCodes, exchangeRateResponse.ExchangeRates)
}

func TestExchangeRatesApiLatestExchangeRateHandler_NationalBankOfBelarusDataSource(t *testing.T) {
	exchangeRateResponse := executeLatestExchangeRateHandler(t, settings.NationalBankOfBelarusDataSource)

	if exchangeRateResponse == nil {
		return
	}

	assert.Equal(t, "BYN", exchangeRateResponse.BaseCurrency)

	supportedCurrencyCodes := []string{"AED", "AMD", "AUD", "BRL", "CAD", "CHF", "CNY", "CZK",
		"DKK", "EUR", "GBP", "INR", "IRR", "ISK", "JPY", "KGS", "KWD", "KZT", "MDL", "NOK",
		"NZD", "PLN", "RUB", "SEK", "SGD", "TRY", "UAH", "USD", "VND"}

	checkExchangeRatesHaveSpecifiedCurrencies(t, exchangeRateResponse.BaseCurrency, supportedCurrencyCodes, exchangeRateResponse.ExchangeRates)
}

func TestExchangeRatesApiLatestExchangeRateHandler_BankOfCanadaDataSource(t *testing.T) {
	exchangeRateResponse := executeLatestExchangeRateHandler(t, settings.BankOfCanadaDataSource)

	if exchangeRateResponse == nil {
		return
	}

	assert.Equal(t, "CAD", exchangeRateResponse.BaseCurrency)

	supportedCurrencyCodes := []string{"AUD", "BRL", "CHF", "CNY", "EUR", "GBP", "HKD", "IDR", "INR",
		"JPY", "KRW", "MXN", "MYR", "NOK", "NZD", "PEN", "PLN", "RUB", "SAR", "SEK", "SGD", "THB", "TRY", "TWD",
		"USD", "VND", "ZAR"}

	checkExchangeRatesHaveSpecifiedCurrencies(t, exchangeRateResponse.BaseCurrency, supportedCurrencyCodes, exchangeRateResponse.ExchangeRates)
}

func TestExchangeRatesApiLatestExchangeRateHandler_CzechNationalBankDataSource(t *testing.T) {
	exchangeRateResponse := executeLatestExchangeRateHandler(t, settings.CzechNationalBankDataSource)

	if exchangeRateResponse == nil {
		return
	}

	assert.Equal(t, "CZK", exchangeRateResponse.BaseCurrency)

	supportedCurrencyCodes := []string{"AED", "AFN", "ALL", "AMD", "AOA", "ARS", "AUD", "AWG", "AZN",
		"BAM", "BBD", "BDT", "BHD", "BIF", "BMD", "BND", "BOB", "BRL", "BSD", "BTN", "BWP", "BYN", "BZD",
		"CAD", "CDF", "CHF", "CLP", "CNY", "COP", "CRC", "CUP", "CVE", "DJF", "DKK", "DOP", "DZD",
		"EGP", "ERN", "ETB", "EUR", "FJD", "FKP", "GBP", "GEL", "GHS", "GIP", "GMD", "GNF", "GTQ", "GYD",
		"HKD", "HNL", "HTG", "HUF", "IDR", "ILS", "INR", "IQD", "IRR", "ISK", "JMD", "JOD", "JPY",
		"KES", "KGS", "KHR", "KMF", "KPW", "KRW", "KWD", "KYD", "KZT", "LAK", "LBP", "LKR", "LRD", "LSL", "LYD",
		"MAD", "MDL", "MGA", "MKD", "MMK", "MNT", "MOP", "MRU", "MUR", "MVR", "MWK", "MXN", "MYR", "MZN",
		"NAD", "NGN", "NIO", "NOK", "NPR", "NZD", "OMR", "PAB", "PEN", "PGK", "PHP", "PKR", "PLN", "PYG",
		"QAR", "RON", "RSD", "RUB", "RWF",
		"SAR", "SBD", "SCR", "SDG", "SEK", "SGD", "SHP", "SLE", "SOS", "SRD", "SSP", "STN", "SVC", "SYP", "SZL",
		"THB", "TJS", "TMT", "TND", "TOP", "TRY", "TTD", "TWD", "TZS", "UAH", "UGX", "USD", "UYU", "UZS",
		"VND", "VUV", "WST", "XAF", "XCD", "XCG", "XOF", "XPF", "YER", "ZAR", "ZMW"}

	checkExchangeRatesHaveSpecifiedCurrencies(t, exchangeRateResponse.BaseCurrency, supportedCurrencyCodes, exchangeRateResponse.ExchangeRates)
}

func TestExchangeRatesApiLatestExchangeRateHandler_DanmarksNationalbankDataSource(t *testing.T) {
	exchangeRateResponse := executeLatestExchangeRateHandler(t, settings.DanmarksNationalbankDataSource)

	if exchangeRateResponse == nil {
		return
	}

	assert.Equal(t, "DKK", exchangeRateResponse.BaseCurrency)

	supportedCurrencyCodes := []string{"AUD", "BRL", "CAD", "CHF", "CNY", "CZK", "EUR", "GBP", "HKD", "HUF",
		"IDR", "ILS", "INR", "ISK", "JPY", "KRW", "MXN", "MYR", "NOK", "NZD", "PHP", "PLN", "RON", "SEK", "SGD",
		"THB", "TRY", "USD", "ZAR"}

	checkExchangeRatesHaveSpecifiedCurrencies(t, exchangeRateResponse.BaseCurrency, supportedCurrencyCodes, exchangeRateResponse.ExchangeRates)
}

func TestExchangeRatesApiLatestExchangeRateHandler_EuroCentralBankDataSource(t *testing.T) {
	exchangeRateResponse := executeLatestExchangeRateHandler(t, settings.EuroCentralBankDataSource)

	if exchangeRateResponse == nil {
		return
	}

	assert.Equal(t, "EUR", exchangeRateResponse.BaseCurrency)

	supportedCurrencyCodes := []string{"AUD", "BRL", "CAD", "CHF", "CNY", "CZK", "DKK", "GBP", "HKD", "HUF",
		"IDR", "ILS", "INR", "ISK", "JPY", "KRW", "MXN", "MYR", "NOK", "NZD", "PHP", "PLN", "RON", "SEK", "SGD",
		"THB", "TRY", "USD", "ZAR"}

	checkExchangeRatesHaveSpecifiedCurrencies(t, exchangeRateResponse.BaseCurrency, supportedCurrencyCodes, exchangeRateResponse.ExchangeRates)
}

func TestExchangeRatesApiLatestExchangeRateHandler_NationalBankOfGeorgiaDataSource(t *testing.T) {
	exchangeRateResponse := executeLatestExchangeRateHandler(t, settings.NationalBankOfGeorgiaDataSource)

	if exchangeRateResponse == nil {
		return
	}

	assert.Equal(t, "GEL", exchangeRateResponse.BaseCurrency)

	supportedCurrencyCodes := []string{"AED", "AMD", "AUD", "AZN", "BRL", "BYN", "CAD", "CHF", "CNY", "CZK",
		"DKK", "EGP", "EUR", "GBP", "HKD", "HUF", "ILS", "INR", "IRR", "ISK", "JPY", "KGS", "KRW", "KWD", "KZT",
		"MDL", "NOK", "NZD", "PLN", "QAR", "RON", "RSD", "RUB", "SEK", "SGD", "TJS", "TMT", "TRY",
		"UAH", "USD", "UZS", "ZAR"}

	checkExchangeRatesHaveSpecifiedCurrencies(t, exchangeRateResponse.BaseCurrency, supportedCurrencyCodes, exchangeRateResponse.ExchangeRates)
}

func TestExchangeRatesApiLatestExchangeRateHandler_CentralBankOfHungaryDataSource(t *testing.T) {
	exchangeRateResponse := executeLatestExchangeRateHandler(t, settings.CentralBankOfHungaryDataSource)

	if exchangeRateResponse == nil {
		return
	}

	assert.Equal(t, "HUF", exchangeRateResponse.BaseCurrency)

	supportedCurrencyCodes := []string{"AUD", "BRL", "CAD", "CHF", "CNY", "CZK", "DKK", "EUR",
		"GBP", "HKD", "IDR", "ILS", "INR", "ISK", "JPY", "KRW", "MXN", "MYR", "NOK", "NZD",
		"PHP", "PLN", "RON", "RSD", "RUB", "SEK", "SGD", "THB", "TRY", "UAH", "USD", "ZAR"}

	checkExchangeRatesHaveSpecifiedCurrencies(t, exchangeRateResponse.BaseCurrency, supportedCurrencyCodes, exchangeRateResponse.ExchangeRates)
}

func TestExchangeRatesApiLatestExchangeRateHandler_BankOfIsraelDataSource(t *testing.T) {
	exchangeRateResponse := executeLatestExchangeRateHandler(t, settings.BankOfIsraelDataSource)

	if exchangeRateResponse == nil {
		return
	}

	assert.Equal(t, "ILS", exchangeRateResponse.BaseCurrency)

	supportedCurrencyCodes := []string{"AUD", "CAD", "CHF", "DKK", "EGP", "EUR", "GBP",
		"JOD", "JPY", "LBP", "NOK", "SEK", "USD", "ZAR"}

	checkExchangeRatesHaveSpecifiedCurrencies(t, exchangeRateResponse.BaseCurrency, supportedCurrencyCodes, exchangeRateResponse.ExchangeRates)
}

func TestExchangeRatesApiLatestExchangeRateHandler_BankOfItalyDataSource(t *testing.T) {
	exchangeRateResponse := executeLatestExchangeRateHandler(t, settings.BankOfItalyDataSource)

	if exchangeRateResponse == nil {
		return
	}

	assert.Equal(t, "EUR", exchangeRateResponse.BaseCurrency)

	supportedCurrencyCodes := []string{"AED", "AFN", "ALL", "AMD", "AOA", "ARS", "AUD", "AWG", "AZN",
		"BAM", "BBD", "BDT", "BHD", "BIF", "BMD", "BND", "BOB", "BRL", "BSD", "BTN", "BWP", "BZD",
		"CAD", "CDF", "CHF", "CLP", "CNY", "COP", "CRC", "CUP", "CVE", "CZK",
		"DJF", "DKK", "DOP", "DZD", "EGP", "ERN", "ETB", "FJD", "FKP",
		"GBP", "GEL", "GHS", "GIP", "GMD", "GNF", "GTQ", "GYD", "HKD", "HNL", "HTG", "HUF",
		"IDR", "ILS", "INR", "IQD", "ISK", "JMD", "JOD", "JPY",
		"KES", "KGS", "KHR", "KMF", "KRW", "KWD", "KYD", "KZT", "LAK", "LBP", "LKR", "LRD", "LSL", "LYD",
		"MAD", "MDL", "MGA", "MKD", "MMK", "MNT", "MOP", "MRU", "MUR", "MVR", "MWK", "MXN", "MYR", "MZN",
		"NAD", "NGN", "NIO", "NOK", "NPR", "NZD", "OMR", "PAB", "PEN", "PGK", "PHP", "PKR", "PLN", "PYG",
		"QAR", "RON", "RSD", "RWF",
		"SAR", "SBD", "SCR", "SDG", "SEK", "SGD", "SHP", "SLE", "SOS", "SRD", "SSP", "STN", "SVC", "SYP", "SZL",
		"THB", "TJS", "TMT", "TND", "TOP", "TRY", "TTD", "TWD", "TZS",
		"UAH", "UGX", "USD", "UYU", "UZS", "VES", "VND", "VUV", "WST",
		"XAF", "XCD", "XCG", "XOF", "XPF", "YER", "ZAR", "ZMW", "ZWG"}

	checkExchangeRatesHaveSpecifiedCurrencies(t, exchangeRateResponse.BaseCurrency, supportedCurrencyCodes, exchangeRateResponse.ExchangeRates)
}

func TestExchangeRatesApiLatestExchangeRateHandler_NationalBankOfKazakhstan(t *testing.T) {
	exchangeRateResponse := executeLatestExchangeRateHandler(t, settings.NationalBankOfKazakhstanDataSource)

	if exchangeRateResponse == nil {
		return
	}

	assert.Equal(t, "KZT", exchangeRateResponse.BaseCurrency)

	supportedCurrencyCodes := []string{"AED", "AMD", "AUD", "AZN", "BRL", "BYN", "CAD", "CHF", "CNY", "CZK",
		"DKK", "EGP", "EUR", "GBP", "GEL", "HKD", "HUF", "IDR", "ILS", "INR", "IRR", "JPY",
		"KGS", "KRW", "KWD", "MDL", "MNT", "MXN", "MYR", "NOK", "OMR", "PKR", "PLN", "QAR", "RON", "RUB",
		"SAR", "SEK", "SGD", "THB", "TJS", "TRY", "UAH", "USD", "UZS", "VND", "ZAR"}

	checkExchangeRatesHaveSpecifiedCurrencies(t, exchangeRateResponse.BaseCurrency, supportedCurrencyCodes, exchangeRateResponse.ExchangeRates)
}

func TestExchangeRatesApiLatestExchangeRateHandler_CentralBankOfMalaysiaDataSource(t *testing.T) {
	exchangeRateResponse := executeLatestExchangeRateHandler(t, settings.CentralBankOfMalaysiaDataSource)

	if exchangeRateResponse == nil {
		return
	}

	assert.Equal(t, "MYR", exchangeRateResponse.BaseCurrency)

	supportedCurrencyCodes := []string{"AED", "AUD", "BND", "CAD", "CHF", "CNY", "EGP", "EUR", "GBP",
		"HKD", "IDR", "INR", "JPY", "KHR", "KRW", "MMK", "NPR", "NZD", "PHP", "PKR", "SAR", "SGD",
		"THB", "TWD", "USD", "VND"}

	checkExchangeRatesHaveSpecifiedCurrencies(t, exchangeRateResponse.BaseCurrency, supportedCurrencyCodes, exchangeRateResponse.ExchangeRates)
}

func TestExchangeRatesApiLatestExchangeRateHandler_CentralBankOfMyanmarDataSource(t *testing.T) {
	exchangeRateResponse := executeLatestExchangeRateHandler(t, settings.CentralBankOfMyanmarDataSource)

	if exchangeRateResponse == nil {
		return
	}

	assert.Equal(t, "MMK", exchangeRateResponse.BaseCurrency)

	supportedCurrencyCodes := []string{"AUD", "BDT", "BND", "BRL", "CAD", "CHF", "CNY", "CZK", "DKK",
		"EGP", "EUR", "GBP", "HKD", "IDR", "ILS", "INR", "JPY", "KES", "KHR", "KRW", "KWD", "LAK", "LKR",
		"MYR", "NOK", "NPR", "NZD", "PHP", "PKR", "RSD", "RUB", "SAR", "SEK", "SGD", "THB", "USD", "VND", "ZAR"}

	checkExchangeRatesHaveSpecifiedCurrencies(t, exchangeRateResponse.BaseCurrency, supportedCurrencyCodes, exchangeRateResponse.ExchangeRates)
}

func TestExchangeRatesApiLatestExchangeRateHandler_NorgesBankDataSource(t *testing.T) {
	exchangeRateResponse := executeLatestExchangeRateHandler(t, settings.NorgesBankDataSource)

	if exchangeRateResponse == nil {
		return
	}

	assert.Equal(t, "NOK", exchangeRateResponse.BaseCurrency)

	supportedCurrencyCodes := []string{"AUD", "BDT", "BGN", "BRL", "BYN", "CAD", "CHF", "CNY", "CZK", "DKK",
		"EUR", "GBP", "HKD", "HUF", "IDR", "ILS", "INR", "ISK", "JPY", "KRW", "MMK", "MXN", "MYR", "NZD",
		"PHP", "PKR", "PLN", "RON", "RUB", "SEK", "SGD", "THB", "TRY", "TWD", "USD", "VND", "ZAR"}

	checkExchangeRatesHaveSpecifiedCurrencies(t, exchangeRateResponse.BaseCurrency, supportedCurrencyCodes, exchangeRateResponse.ExchangeRates)
}

func TestExchangeRatesApiLatestExchangeRateHandler_NationalBankOfPolandDataSource(t *testing.T) {
	exchangeRateResponse := executeLatestExchangeRateHandler(t, settings.NationalBankOfPolandDataSource)

	if exchangeRateResponse == nil {
		return
	}

	assert.Equal(t, "PLN", exchangeRateResponse.BaseCurrency)

	supportedCurrencyCodes := []string{"AED", "AFN", "ALL", "AMD", "AOA", "ARS", "AUD", "AWG", "AZN",
		"BAM", "BBD", "BDT", "BHD", "BIF", "BND", "BOB", "BRL", "BSD", "BWP", "BYN", "BZD",
		"CAD", "CDF", "CHF", "CLP", "CNY", "COP", "CRC", "CUP", "CVE", "CZK",
		"DJF", "DKK", "DOP", "DZD", "EGP", "ERN", "ETB", "EUR", "FJD",
		"GBP", "GEL", "GHS", "GIP", "GMD", "GNF", "GTQ", "GYD",
		"HKD", "HNL", "HTG", "HUF", "IDR", "ILS", "INR", "IQD", "IRR", "ISK",
		"JMD", "JOD", "JPY", "KES", "KGS", "KHR", "KMF", "KRW", "KWD", "KZT",
		"LAK", "LBP", "LKR", "LRD", "LSL", "LYD",
		"MAD", "MDL", "MGA", "MKD", "MMK", "MNT", "MOP", "MRU", "MUR", "MVR", "MWK", "MXN", "MYR", "MZN",
		"NAD", "NGN", "NIO", "NOK", "NPR", "NZD", "OMR", "PAB", "PEN", "PGK", "PHP", "PKR", "PYG",
		"QAR", "RON", "RSD", "RUB", "RWF",
		"SAR", "SBD", "SCR", "SDG", "SEK", "SGD", "SLE", "SOS", "SRD", "SSP", "STN", "SVC", "SYP", "SZL",
		"THB", "TJS", "TMT", "TND", "TOP", "TRY", "TTD", "TWD", "TZS", "UAH", "UGX", "USD", "UYU", "UZS",
		"VES", "VND", "VUV", "WST", "XAF", "XCD", "XCG", "XOF", "XPF", "YER", "ZAR", "ZMW", "ZWG"}

	checkExchangeRatesHaveSpecifiedCurrencies(t, exchangeRateResponse.BaseCurrency, supportedCurrencyCodes, exchangeRateResponse.ExchangeRates)
}

func TestExchangeRatesApiLatestExchangeRateHandler_NationalBankOfRomaniaDataSource(t *testing.T) {
	exchangeRateResponse := executeLatestExchangeRateHandler(t, settings.NationalBankOfRomaniaDataSource)

	if exchangeRateResponse == nil {
		return
	}

	assert.Equal(t, "RON", exchangeRateResponse.BaseCurrency)

	supportedCurrencyCodes := []string{"AED", "AUD", "BRL", "CAD", "CHF", "CNY", "CZK", "DKK", "EGP",
		"EUR", "GBP", "HKD", "HUF", "IDR", "ILS", "INR", "ISK", "JPY", "KRW", "MDL", "MXN", "MYR",
		"NOK", "NZD", "PHP", "PLN", "RSD", "RUB", "SEK", "SGD", "THB", "TRY", "UAH", "USD", "ZAR"}

	checkExchangeRatesHaveSpecifiedCurrencies(t, exchangeRateResponse.BaseCurrency, supportedCurrencyCodes, exchangeRateResponse.ExchangeRates)
}

func TestExchangeRatesApiLatestExchangeRateHandler_BankOfRussiaDataSource(t *testing.T) {
	exchangeRateResponse := executeLatestExchangeRateHandler(t, settings.BankOfRussiaDataSource)

	if exchangeRateResponse == nil {
		return
	}

	assert.Equal(t, "RUB", exchangeRateResponse.BaseCurrency)

	supportedCurrencyCodes := []string{"AED", "AMD", "AUD", "AZN", "BDT", "BHD", "BOB", "BRL", "BYN",
		"CAD", "CHF", "CNY", "CUP", "CZK", "DKK", "DZD", "EGP", "ETB", "EUR", "GBP", "GEL", "HKD", "HUF",
		"IDR", "INR", "IRR", "JPY", "KGS", "KRW", "KZT", "MDL", "MMK", "MNT", "NGN", "NOK", "NZD",
		"OMR", "PLN", "QAR", "RON", "RSD", "SAR", "SEK", "SGD", "THB", "TJS", "TMT", "TRY",
		"UAH", "USD", "UZS", "VND", "ZAR"}

	checkExchangeRatesHaveSpecifiedCurrencies(t, exchangeRateResponse.BaseCurrency, supportedCurrencyCodes, exchangeRateResponse.ExchangeRates)
}

func TestExchangeRatesApiLatestExchangeRateHandler_SwissNationalBankDataSource(t *testing.T) {
	exchangeRateResponse := executeLatestExchangeRateHandler(t, settings.SwissNationalBankDataSource)

	if exchangeRateResponse == nil {
		return
	}

	assert.Equal(t, "CHF", exchangeRateResponse.BaseCurrency)

	supportedCurrencyCodes := []string{"EUR", "GBP", "JPY", "USD"}

	checkExchangeRatesHaveSpecifiedCurrencies(t, exchangeRateResponse.BaseCurrency, supportedCurrencyCodes, exchangeRateResponse.ExchangeRates)
}

func TestExchangeRatesApiLatestExchangeRateHandler_NationalBankOfUkraineDataSource(t *testing.T) {
	exchangeRateResponse := executeLatestExchangeRateHandler(t, settings.NationalBankOfUkraineDataSource)

	if exchangeRateResponse == nil {
		return
	}

	assert.Equal(t, "UAH", exchangeRateResponse.BaseCurrency)

	supportedCurrencyCodes := []string{
		"AED", "AUD", "AZN", "BDT", "CAD", "CHF", "CNY", "CZK", "DKK",
		"DZD", "EGP", "EUR", "GBP", "GEL", "HKD", "HUF", "IDR", "ILS", "INR",
		"JPY", "KRW", "KZT", "LBP", "MDL", "MXN", "MYR", "NOK", "NZD", "PLN",
		"RON", "RSD", "SAR", "SEK", "SGD", "THB", "TND", "TRY", "USD", "VND", "ZAR"}

	checkExchangeRatesHaveSpecifiedCurrencies(t, exchangeRateResponse.BaseCurrency, supportedCurrencyCodes, exchangeRateResponse.ExchangeRates)
}

func TestExchangeRatesApiLatestExchangeRateHandler_CentralBankOfUzbekistanDataSource(t *testing.T) {
	exchangeRateResponse := executeLatestExchangeRateHandler(t, settings.CentralBankOfUzbekistanDataSource)

	if exchangeRateResponse == nil {
		return
	}

	assert.Equal(t, "UZS", exchangeRateResponse.BaseCurrency)

	supportedCurrencyCodes := []string{"AED", "AFN", "AMD", "ARS", "AUD", "AZN",
		"BDT", "BHD", "BND", "BRL", "BYN", "CAD", "CHF", "CNY", "CUP", "CZK",
		"DKK", "DZD", "EGP", "EUR", "GBP", "GEL", "HKD", "HUF", "IDR", "ILS", "INR", "IQD", "IRR", "ISK",
		"JOD", "JPY", "KGS", "KHR", "KRW", "KWD", "KZT", "LAK", "LBP", "LYD",
		"MAD", "MDL", "MMK", "MNT", "MXN", "MYR", "NOK", "NZD", "OMR", "PHP", "PKR", "PLN",
		"QAR", "RON", "RSD", "RUB", "SAR", "SDG", "SEK", "SGD", "SYP",
		"THB", "TJS", "TMT", "TND", "TRY", "UAH", "USD", "UYU", "VES", "VND", "YER", "ZAR"}

	checkExchangeRatesHaveSpecifiedCurrencies(t, exchangeRateResponse.BaseCurrency, supportedCurrencyCodes, exchangeRateResponse.ExchangeRates)
}

func executeLatestExchangeRateHandler(t *testing.T, dataSourceType string) *models.LatestExchangeRateResponse {
	if os.Getenv("BUILD_PIPELINE") == "1" && os.Getenv("CHECK_3RD_API") != "1" {
		return nil
	}

	config := &settings.Config{
		ExchangeRatesDataSource:     dataSourceType,
		ExchangeRatesRequestTimeout: 10000,
		ExchangeRatesProxy:          "system",
		ExchangeRatesSkipTLSVerify:  true,
	}

	err := InitializeExchangeRatesDataSource(config)
	assert.Nil(t, err)

	ginContext, _ := gin.CreateTestContext(httptest.NewRecorder())
	context := &core.WebContext{
		Context: ginContext,
	}

	exchangeRateResponse, err := Container.GetLatestExchangeRates(context, context.GetCurrentUid(), config)
	assert.Nil(t, err)
	assert.NotNil(t, exchangeRateResponse)

	return exchangeRateResponse
}

func checkExchangeRatesHaveSpecifiedCurrencies(t *testing.T, baseCurrency string, currencyCodes []string, exchangeRates []*models.LatestExchangeRate) {
	assert.Equal(t, len(currencyCodes)+1, len(exchangeRates))

	currencyCodesInExchangeRates := make(map[string]*models.LatestExchangeRate, len(exchangeRates))

	for i := 0; i < len(exchangeRates); i++ {
		exchangeRate := exchangeRates[i]
		currencyCodesInExchangeRates[exchangeRate.Currency] = exchangeRate
	}

	allCurrencyCodes := append(currencyCodes, baseCurrency)

	for i := 0; i < len(allCurrencyCodes); i++ {
		exchangeRate, has := currencyCodesInExchangeRates[allCurrencyCodes[i]]
		assert.True(t, has, allCurrencyCodes[i])

		if has {
			rate, err := utils.StringToFloat64(exchangeRate.Rate)
			assert.Nil(t, err)
			assert.Greater(t, rate, float64(0))
		}
	}
}

type mockExchangeRatesDataSource struct {
	requests  []*http.Request
	parseFunc func(c core.Context, content []byte) (*models.LatestExchangeRateResponse, error)
}

func (m *mockExchangeRatesDataSource) BuildRequests() ([]*http.Request, error) {
	return m.requests, nil
}

func (m *mockExchangeRatesDataSource) Parse(c core.Context, content []byte) (*models.LatestExchangeRateResponse, error) {
	return m.parseFunc(c, content)
}

type roundTripFunc func(*http.Request) (*http.Response, error)

func (f roundTripFunc) RoundTrip(req *http.Request) (*http.Response, error) {
	return f(req)
}

type failingReadCloser struct {
	closed bool
}

func (f *failingReadCloser) Read(_ []byte) (int, error) {
	return 0, errors.New("connection reset while reading body")
}

func (f *failingReadCloser) Close() error {
	f.closed = true
	return nil
}

type trackingReadCloser struct {
	io.Reader
	closed bool
}

func (r *trackingReadCloser) Close() error {
	r.closed = true
	return nil
}

func TestCommonHttpExchangeRatesDataProvider_EmptyRequestsReturnsErrorWithoutPanic(t *testing.T) {
	provider := &CommonHttpExchangeRatesDataProvider{
		dataSource: &mockExchangeRatesDataSource{
			requests: nil,
			parseFunc: func(c core.Context, content []byte) (*models.LatestExchangeRateResponse, error) {
				return nil, nil
			},
		},
		httpClient: &http.Client{},
	}

	resp, err := provider.GetLatestExchangeRates(core.NewNullContext(), 1, &settings.Config{})
	assert.Nil(t, resp)
	assert.Equal(t, errs.ErrFailedToRequestRemoteApi, err)
}

func TestCommonHttpExchangeRatesDataProvider_BodyReadErrorFailsInsteadOfParsingTruncatedBody(t *testing.T) {
	req, err := http.NewRequest(http.MethodGet, "https://example.invalid/rates", nil)
	assert.Nil(t, err)

	body := &failingReadCloser{}
	parseCalled := false

	provider := &CommonHttpExchangeRatesDataProvider{
		dataSource: &mockExchangeRatesDataSource{
			requests: []*http.Request{req},
			parseFunc: func(c core.Context, content []byte) (*models.LatestExchangeRateResponse, error) {
				parseCalled = true
				return &models.LatestExchangeRateResponse{BaseCurrency: "USD"}, nil
			},
		},
		httpClient: &http.Client{
			Transport: roundTripFunc(func(_ *http.Request) (*http.Response, error) {
				return &http.Response{
					StatusCode: http.StatusOK,
					Body:       body,
				}, nil
			}),
		},
	}

	resp, err := provider.GetLatestExchangeRates(core.NewNullContext(), 1, &settings.Config{})
	assert.Nil(t, resp)
	assert.Equal(t, errs.ErrFailedToRequestRemoteApi, err)
	assert.False(t, parseCalled)
	assert.True(t, body.closed)
}

func TestCommonHttpExchangeRatesDataProvider_ClosesResponseBodyBeforeNextRequest(t *testing.T) {
	req1, err := http.NewRequest(http.MethodGet, "https://example.invalid/rates-1", nil)
	assert.Nil(t, err)
	req2, err := http.NewRequest(http.MethodGet, "https://example.invalid/rates-2", nil)
	assert.Nil(t, err)

	body1 := &trackingReadCloser{Reader: strings.NewReader("first")}
	body2 := &trackingReadCloser{Reader: strings.NewReader("second")}
	firstClosedBeforeSecond := false
	callCount := 0

	provider := &CommonHttpExchangeRatesDataProvider{
		dataSource: &mockExchangeRatesDataSource{
			requests: []*http.Request{req1, req2},
			parseFunc: func(c core.Context, content []byte) (*models.LatestExchangeRateResponse, error) {
				if string(content) == "first" {
					return &models.LatestExchangeRateResponse{
						BaseCurrency:  "USD",
						ExchangeRates: models.LatestExchangeRateSlice{{Currency: "EUR", Rate: "0.9"}},
					}, nil
				}
				return &models.LatestExchangeRateResponse{
					BaseCurrency:  "USD",
					ExchangeRates: models.LatestExchangeRateSlice{{Currency: "GBP", Rate: "0.8"}},
				}, nil
			},
		},
		httpClient: &http.Client{
			Transport: roundTripFunc(func(_ *http.Request) (*http.Response, error) {
				callCount++
				if callCount == 1 {
					return &http.Response{StatusCode: http.StatusOK, Body: body1}, nil
				}
				firstClosedBeforeSecond = body1.closed
				return &http.Response{StatusCode: http.StatusOK, Body: body2}, nil
			}),
		},
	}

	resp, err := provider.GetLatestExchangeRates(core.NewNullContext(), 1, &settings.Config{})
	assert.Nil(t, err)
	assert.NotNil(t, resp)
	assert.True(t, firstClosedBeforeSecond)
	assert.True(t, body2.closed)
	assert.Equal(t, 3, len(resp.ExchangeRates))
}
