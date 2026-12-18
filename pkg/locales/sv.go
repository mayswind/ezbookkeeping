package locales

import (
	"github.com/mayswind/ezbookkeeping/pkg/core"
)

var sv = &LocaleTextItems{
	GlobalTextItems: &GlobalTextItems{
		AppName: "ezBookkeeping",
	},
	DefaultTypes: &DefaultTypes{
		DecimalSeparator:    core.DECIMAL_SEPARATOR_COMMA,
		DigitGroupingSymbol: core.DIGIT_GROUPING_SYMBOL_SPACE,
	},
	DataConverterTextItems: &DataConverterTextItems{
		Alipay:       "Alipay",
		WeChatWallet: "Plånbok",
	},
	VerifyEmailTextItems: &VerifyEmailTextItems{
		Title:                     "Verifiera e-postadress",
		SalutationFormat:          "Hej %s,",
		DescriptionAboveBtn:       "Klicka på länken nedan för att bekräfta din e-postadress.",
		VerifyEmail:               "Verifiera e-postadress",
		DescriptionBelowBtnFormat: "Om du inte har registrerat ett konto hos %s kan du bortse från det här meddelandet. Om du inte kan klicka på länken ovan, kopiera adressen och klistra in den i din webbläsare. Verifieringslänken upphör att gälla efter %v minuter.",
	},
	ForgetPasswordMailTextItems: &ForgetPasswordMailTextItems{
		Title:                     "Återställ ditt lösenord",
		SalutationFormat:          "Hej %s,",
		DescriptionAboveBtn:       "Vi har nyligen tagit emot en begäran om att återställa ditt lösenord. Klicka på länken nedan för att välja ett nytt lösenord.",
		ResetPassword:             "Återställ lösenord",
		DescriptionBelowBtnFormat: "Om du inte har begärt att återställa ditt lösenord kan du bortse från det här meddelandet. Om du inte kan klicka på länken ovan, kopiera adressen och klistra in den i din webbläsare. Länken för lösenordsåterställning upphör att gälla efter %v minuter.",
	},
}
