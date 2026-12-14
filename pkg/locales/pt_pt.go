package locales

import (
	"github.com/mayswind/ezbookkeeping/pkg/core"
)

var ptPT = &LocaleTextItems{
	GlobalTextItems: &GlobalTextItems{
		AppName: "ezBookkeeping",
	},
	DefaultTypes: &DefaultTypes{
		DecimalSeparator:    core.DECIMAL_SEPARATOR_COMMA,
		DigitGroupingSymbol: core.DIGIT_GROUPING_SYMBOL_DOT,
	},
	DataConverterTextItems: &DataConverterTextItems{
		Alipay:       "Alipay",
		WeChatWallet: "Carteira",
	},
	VerifyEmailTextItems: &VerifyEmailTextItems{
		Title:                     "Verificar E-mail",
		SalutationFormat:          "Olá %s,",
		DescriptionAboveBtn:       "Por favor, clique na ligação abaixo para confirmar o seu endereço de e-mail.",
		VerifyEmail:               "Verificar E-mail",
		DescriptionBelowBtnFormat: "Se não criou uma conta em %s, ignore este e-mail. Se não conseguir clicar na ligação acima, copie a URL acima e cole-a no seu navegador. A ligação de verificação de e-mail expirará após %v minutos.",
	},
	ForgetPasswordMailTextItems: &ForgetPasswordMailTextItems{
		Title:                     "Redefinir a Sua Palavra-passe",
		SalutationFormat:          "Olá %s,",
		DescriptionAboveBtn:       "Recebemos recentemente um pedido para redefinir a sua palavra-passe. Pode clicar na ligação abaixo para o fazer.",
		ResetPassword:             "Redefinir Palavra-passe",
		DescriptionBelowBtnFormat: "Se não solicitou a redefinição da sua palavra-passe, ignore este e-mail. Se não conseguir clicar na ligação acima, copie a URL acima e cole-a no seu navegador. A ligação de redefinição de palavra-passe expirará após %v minutos.",
	},
}
