package locales

import (
	"github.com/mayswind/ezbookkeeping/pkg/core"
)

var ar = &LocaleTextItems{
	GlobalTextItems: &GlobalTextItems{
		AppName: "ezBookkeeping",
	},
	DefaultTypes: &DefaultTypes{
		DecimalSeparator:    core.DECIMAL_SEPARATOR_ARABIC,
		DigitGroupingSymbol: core.DIGIT_GROUPING_SYMBOL_ARABIC,
	},
	DataConverterTextItems: &DataConverterTextItems{
		Alipay:       "Alipay",
		WeChatWallet: "المحفظة",
	},
	VerifyEmailTextItems: &VerifyEmailTextItems{
		Title:                     "التحقق من البريد الإلكتروني",
		SalutationFormat:          "مرحبًا %s،",
		DescriptionAboveBtn:       "يرجى النقر على الرابط أدناه لتأكيد عنوان بريدك الإلكتروني.",
		VerifyEmail:               "التحقق من البريد الإلكتروني",
		DescriptionBelowBtnFormat: "إذا لم تنشئ حسابًا في %s، فيرجى تجاهل هذه الرسالة. وإذا تعذّر عليك النقر على الرابط أعلاه، فانسخ عنوان URL أعلاه والصقه في متصفحك. مدة صلاحية رابط التحقق من البريد الإلكتروني (بالدقائق): %v.",
	},
	ForgetPasswordMailTextItems: &ForgetPasswordMailTextItems{
		Title:                     "إعادة تعيين كلمة المرور",
		SalutationFormat:          "مرحبًا %s،",
		DescriptionAboveBtn:       "تلقينا مؤخرًا طلبًا لإعادة تعيين كلمة المرور الخاصة بك. يمكنك النقر على الرابط أدناه لإعادة تعيين كلمة المرور.",
		ResetPassword:             "إعادة تعيين كلمة المرور",
		DescriptionBelowBtnFormat: "إذا لم تطلب إعادة تعيين كلمة المرور، فيرجى تجاهل هذه الرسالة. وإذا تعذّر عليك النقر على الرابط أعلاه، فانسخ عنوان URL أعلاه والصقه في متصفحك. مدة صلاحية رابط إعادة تعيين كلمة المرور (بالدقائق): %v.",
	},
}
