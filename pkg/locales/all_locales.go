package locales

// DefaultLanguage represents the default language
var DefaultLanguage = en

// AllLanguages represents all the supported language
// To add new languages, please refer to https://ezbookkeeping.mayswind.net/translating
var AllLanguages = map[string]*LocaleInfo{
	"ar": {
		Content: ar,
	},
	"de": {
		Content: de,
	},
	"el": {
		Content: el,
	},
	"en": {
		Content: en,
	},
	"es": {
		Content: es,
	},
	"fr": {
		Content: fr,
	},
	"hi": {
		Content: hi,
	},
	"id": {
		Content: id,
	},
	"it": {
		Content: it,
	},
	"ja": {
		Content: ja,
	},
	"kn": {
		Content: kn,
	},
	"ko": {
		Content: ko,
	},
	"nl": {
		Content: nl,
	},
	"pl": {
		Content: pl,
	},
	"pt": {
		Content: pt,
	},
	"pt-BR": {
		Content: ptBR,
	},
	"ro": {
		Content: ro,
	},
	"ru": {
		Content: ru,
	},
	"sk": {
		Content: sk,
	},
	"sl": {
		Content: sl,
	},
	"sv": {
		Content: sv,
	},
	"ta": {
		Content: ta,
	},
	"th": {
		Content: th,
	},
	"tr": {
		Content: tr,
	},
	"uk": {
		Content: uk,
	},
	"vi": {
		Content: vi,
	},
	"zh-Hans": {
		Content: zhHans,
	},
	"zh-Hant": {
		Content: zhHant,
	},
}
