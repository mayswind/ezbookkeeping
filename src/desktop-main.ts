import { createApp, ref } from 'vue';
import { createPinia } from 'pinia';
import { type I18n, type Composer, createI18n } from 'vue-i18n';

import { createVuetify } from 'vuetify';
import { VAlert } from 'vuetify/components/VAlert';
import { VApp } from 'vuetify/components/VApp';
import { VAvatar } from 'vuetify/components/VAvatar';
import { VAutocomplete } from 'vuetify/components/VAutocomplete';
import { VBadge } from 'vuetify/components/VBadge';
import { VBtn } from 'vuetify/components/VBtn';
import { VBtnGroup } from 'vuetify/components/VBtnGroup';
import { VBtnToggle } from 'vuetify/components/VBtnToggle';
import { VCard, VCardActions, VCardItem, VCardSubtitle, VCardText, VCardTitle } from 'vuetify/components/VCard';
import { VCheckbox, VCheckboxBtn } from 'vuetify/components/VCheckbox';
import { VChip } from 'vuetify/components/VChip';
import { VColorPicker } from 'vuetify/components/VColorPicker';
import { VDataTable } from 'vuetify/components/VDataTable';
import { VDialog } from 'vuetify/components/VDialog';
import { VDivider } from 'vuetify/components/VDivider';
import { VExpansionPanel, VExpansionPanelText, VExpansionPanelTitle, VExpansionPanels } from 'vuetify/components/VExpansionPanel';
import { VForm } from 'vuetify/components/VForm';
import { VContainer, VCol, VRow, VSpacer } from 'vuetify/components/VGrid';
import { VIcon } from 'vuetify/components/VIcon';
import { VImg } from 'vuetify/components/VImg';
import { VInput } from 'vuetify/components/VInput';
import { VLabel } from 'vuetify/components/VLabel';
import { VLayout } from 'vuetify/components/VLayout';
import { VList, VListGroup, VListImg, VListItem, VListItemAction, VListItemMedia, VListItemSubtitle, VListItemTitle, VListSubheader } from 'vuetify/components/VList';
import { VMain } from 'vuetify/components/VMain';
import { VMenu } from 'vuetify/components/VMenu';
import { VNavigationDrawer } from 'vuetify/components/VNavigationDrawer';
import { VOverlay } from 'vuetify/components/VOverlay';
import { VPagination } from 'vuetify/components/VPagination';
import { VProgressCircular } from 'vuetify/components/VProgressCircular';
import { VProgressLinear } from 'vuetify/components/VProgressLinear';
import { VSelect } from 'vuetify/components/VSelect';
import { VSkeletonLoader } from 'vuetify/components/VSkeletonLoader';
import { VSlideGroup, VSlideGroupItem } from 'vuetify/components/VSlideGroup';
import { VSnackbar } from 'vuetify/components/VSnackbar';
import { VSnackbarQueue } from 'vuetify/components/VSnackbarQueue';
import { VSwitch } from 'vuetify/components/VSwitch';
import { VTabs, VTab } from 'vuetify/components/VTabs';
import { VTable } from 'vuetify/components/VTable';
import { VTextarea } from 'vuetify/components/VTextarea';
import { VTextField } from 'vuetify/components/VTextField';
import { VToolbar } from 'vuetify/components/VToolbar';
import { VTooltip } from 'vuetify/components/VTooltip';
import { VWindow, VWindowItem } from 'vuetify/components/VWindow';
import type { LocaleInstance } from 'vuetify/lib/framework.d.ts';

import { aliases, mdi } from 'vuetify/iconsets/mdi-svg';
import 'vuetify/styles';

import * as echarts from 'echarts/core';
import { CanvasRenderer } from 'echarts/renderers';
import {
    LineChart,
    BarChart,
    PieChart,
    ScatterChart,
    BoxplotChart,
    CandlestickChart,
    RadarChart,
    TreemapChart,
    SunburstChart,
    HeatmapChart,
    SankeyChart
} from 'echarts/charts';
import {
    GridComponent,
    CalendarComponent,
    TooltipComponent,
    LegendComponent,
    VisualMapComponent
} from 'echarts/components';
import VChart from 'vue-echarts';

import 'line-awesome/dist/line-awesome/css/line-awesome.css';

import { VueDatePicker } from '@vuepic/vue-datepicker';
import '@vuepic/vue-datepicker/dist/main.css';

import draggable from 'vuedraggable';

import router from '@/router/desktop.ts';

import { DecimalSeparator, DigitGroupingSymbol } from '@/core/numeral.ts';
import { getI18nOptions, getRtlLocales } from '@/locales/helpers.ts';

import PinCodeInput from '@/components/common/PinCodeInput.vue';
import MapView from '@/components/common/MapView.vue';
import DateTimePicker from '@/components/common/DateTimePicker.vue';
import MonthPicker from '@/components/common/MonthPicker.vue';
import TransactionCalendar from '@/components/common/TransactionCalendar.vue';

import MainPageLayout from '@/components/desktop/MainPageLayout.vue';
import OneColumnDialogLayout from '@/components/desktop/OneColumnDialogLayout.vue';
import TwoColumnDialogLayout from '@/components/desktop/TwoColumnDialogLayout.vue';
import AuthIllustration from '@/components/desktop/AuthIllustration.vue';
import ItemIcon from '@/components/desktop/ItemIcon.vue';
import ToggleButton from '@/components/desktop/ToggleButton.vue';
import BtnVerticalGroup from '@/components/desktop/BtnVerticalGroup.vue';
import NumberInput from '@/components/desktop/NumberInput.vue';
import AmountInput from '@/components/desktop/AmountInput.vue';
import AmountInputDialog from '@/components/desktop/AmountInputDialog.vue';
import AmountFilterInput from '@/components/desktop/AmountFilterInput.vue';
import LanguageSelect from '@/components/desktop/LanguageSelect.vue';
import LanguageSelectButton from '@/components/desktop/LanguageSelectButton.vue';
import CurrencySelect from '@/components/desktop/CurrencySelect.vue';
import DateTimeSelect from '@/components/desktop/DateTimeSelect.vue';
import DateSelect from '@/components/desktop/DateSelect.vue';
import FiscalYearStartSelect from '@/components/desktop/FiscalYearStartSelect.vue';
import ColorSelect from '@/components/desktop/ColorSelect.vue';
import IconSelect from '@/components/desktop/IconSelect.vue';
import TwoColumnSelect from '@/components/desktop/TwoColumnSelect.vue';
import TransactionTagAutoComplete from '@/components/desktop/TransactionTagAutoComplete.vue';
import ScheduleFrequencySelect from '@/components/desktop/ScheduleFrequencySelect.vue';
import StepsBar from '@/components/desktop/StepsBar.vue';
import ConfirmDialog from '@/components/desktop/ConfirmDialog.vue';
import CodeEditor from '@/components/desktop/CodeEditor.vue';
import DataExportDialog from '@/components/desktop/DataExportDialog.vue';
import JsonImportDialog from '@/components/desktop/JsonImportDialog.vue';
import JsonExportDialog from '@/components/desktop/JsonExportDialog.vue';
import SnackBar from '@/components/desktop/SnackBar.vue';
import PieChartComponent from '@/components/desktop/PieChart.vue';
import RadarChartComponent from '@/components/desktop/RadarChart.vue';
import AxisChart from '@/components/desktop/AxisChart.vue';
import TrendsChart from '@/components/desktop/TrendsChart.vue';
import HierarchyChart from '@/components/desktop/HierarchyChart.vue';
import HeatMapChart from '@/components/desktop/HeatMapChart.vue';
import CalendarHeatMapChart from '@/components/desktop/CalendarHeatMapChart.vue';
import DateRangeCalendarHeatMapChart from '@/components/desktop/DateRangeCalendarHeatMapChart.vue';
import CustomChart from '@/components/desktop/CustomChart.vue';
import RenameDialog from '@/components/desktop/RenameDialog.vue';
import DateRangeSelectionDialog from '@/components/desktop/DateRangeSelectionDialog.vue';
import MonthSelectionDialog from '@/components/desktop/MonthSelectionDialog.vue';
import MonthRangeSelectionDialog from '@/components/desktop/MonthRangeSelectionDialog.vue';
import MonthlyIncomeAndExpenseChart from '@/components/desktop/MonthlyIncomeAndExpenseChart.vue';
import AccountBalanceTrendsChart from '@/components/desktop/AccountBalanceTrendsChart.vue';
import AccountAndCategorySankeyChart from '@/components/desktop/AccountAndCategorySankeyChart.vue';
import SwitchToMobileDialog from '@/components/desktop/SwitchToMobileDialog.vue';

import TextFieldAutoWidth from '@/directives/desktop/textfieldAutoWidth.ts';

import '@/styles/arabic-font.scss';
import '@/styles/desktop/index.scss';
import '@/styles/desktop/amount-color.scss';

import App from './DesktopApp.vue';

const app = createApp(App);
const pinia = createPinia();
const i18n = createI18n(getI18nOptions()) as I18n<Record<string, unknown>, Record<string, unknown>, Record<string, unknown>, string, false>;
const vuetify = createVuetify({
    components: {
        VAlert,
        VApp,
        VAvatar,
        VAutocomplete,
        VBadge,
        VBtn,
        VBtnGroup,
        VBtnToggle,
        VCard,
        VCardActions,
        VCardItem,
        VCardSubtitle,
        VCardText,
        VCardTitle,
        VCheckbox,
        VCheckboxBtn,
        VChip,
        VColorPicker,
        VDataTable,
        VDialog,
        VDivider,
        VExpansionPanel,
        VExpansionPanelText,
        VExpansionPanelTitle,
        VExpansionPanels,
        VForm,
        VContainer,
        VCol,
        VRow,
        VSpacer,
        VIcon,
        VImg,
        VInput,
        VLabel,
        VLayout,
        VList,
        VListGroup,
        VListImg,
        VListItem,
        VListItemAction,
        VListItemMedia,
        VListItemSubtitle,
        VListItemTitle,
        VListSubheader,
        VMain,
        VMenu,
        VNavigationDrawer,
        VOverlay,
        VPagination,
        VProgressCircular,
        VProgressLinear,
        VSelect,
        VSkeletonLoader,
        VSlideGroup,
        VSlideGroupItem,
        VSnackbar,
        VSnackbarQueue,
        VSwitch,
        VTabs,
        VTab,
        VTable,
        VTextarea,
        VTextField,
        VToolbar,
        VTooltip,
        VWindow,
        VWindowItem
    },
    icons: {
        defaultSet: 'mdi',
        aliases,
        sets: {
            mdi
        }
    },
    defaults: {
        VAlert: {
            density: 'comfortable',
            VBtn: {
                color: undefined
            }
        },
        VAutocomplete: {
            variant: 'outlined',
            density: 'comfortable',
            color: 'primary',
            hideDetails: 'auto'
        },
        VAvatar: {
            variant: 'flat',
            VIcon: {
                size: 24,
            },
        },
        VBadge: {
            color: 'primary'
        },
        VBtn: {
            variant: 'flat',
            color: 'primary'
        },
        VCheckbox: {
            color: 'primary',
            density: 'compact',
            hideDetails: 'auto'
        },
        VChip: {
            elevation: 0
        },
        VList: {
            color: 'primary',
            density: 'compact'
        },
        VPagination: {
            density: 'comfortable',
            activeColor: 'primary'
        },
        VRadio: {
            density: 'compact',
            color: 'primary',
            hideDetails: 'auto'
        },
        VSelect: {
            variant: 'outlined',
            density: 'comfortable',
            color: 'primary',
            hideDetails: 'auto'
        },
        VSlider: {
            color: 'primary',
            hideDetails: 'auto'
        },
        VSwitch: {
            inset: true,
            density: 'compact',
            color: 'primary',
            hideDetails: 'auto'
        },
        VProgressCircular: {
            size: 40
        },
        VSnackbar: {
            timeout: 3000,
            zIndex: 9000
        },
        VSnackbarQueue: {
            timeout: 3000,
            zIndex: 9000
        },
        VTable: {
            hover: true,
            density: 'comfortable'
        },
        VTabs: {
            color: 'primary',
            VSlideGroup: {
                showArrows: true
            }
        },
        VTextarea: {
            variant: 'outlined',
            density: 'comfortable',
            color: 'primary',
            hideDetails: 'auto'
        },
        VTextField: {
            variant: 'outlined',
            density: 'comfortable',
            color: 'primary',
            hideDetails: 'auto'
        },
        VToolbar: {
            color: 'primary'
        },
        VTooltip: {
            location: 'top',
            zIndex: 9000
        },
        VWindow: {
            touch: false
        },
        VWindowItem: {
            transition: false,
            reverseTransition: false
        }
    },
    theme: {
        defaultTheme: 'light',
        themes: {
            light: {
                dark: false,
                colors: {
                    'primary': '#c67e48',
                    'primary-darken-1': '#b67443',
                    'on-primary': '#ffffff',
                    'secondary': '#8c8c8c',
                    'secondary-darken-1': '#595754',
                    'on-secondary': '#ffffff',
                    'success': '#4cd964',
                    'success-darken-1': '#40b654',
                    'on-success': '#ffffff',
                    'info': '#2196f3',
                    'info-darken-1': '#1e85d7',
                    'on-info': '#ffffff',
                    'warning': '#ff9500',
                    'warning-darken-1': '#de8201',
                    'on-warning': '#ffffff',
                    'error': '#ff3b30',
                    'error-darken-1': '#e1342b',
                    'on-error': '#ffffff',
                    'teal': '#009688',
                    'background': '#faf8f4',
                    'on-background': '#413935',
                    'surface': '#fff',
                    'on-surface': '#413935',
                    'notification-background': '#ffffff',
                    'on-notification-background': '#000',
                    'grey': '#8c8c8c',
                    'grey-50': '#fafafa',
                    'grey-100': '#f0f2f8',
                    'grey-200': '#eeeeee',
                    'grey-300': '#e0e0e0',
                    'grey-400': '#bdbdbd',
                    'grey-500': '#9e9e9e',
                    'grey-600': '#757575',
                    'grey-700': '#616161',
                    'grey-800': '#424242',
                    'grey-900': '#212121',
                    'skin-bordered-background': '#fff',
                    'skin-bordered-surface': '#fff',
                    'expansion-panel-text-custom-bg': '#fafafa'
                },
                variables: {
                    'code-color': '#ff8000',
                    'overlay-scrim-background': '#413935',
                    'tooltip-background': '#212121',
                    'tooltip-color': '#ffffff',
                    'overlay-scrim-opacity': 0.2,
                    'hover-opacity': 0.08,
                    'focus-opacity': 0.1,
                    'selected-opacity': 0.08,
                    'activated-opacity': 0.08,
                    'pressed-opacity': 0.14,
                    'dragged-opacity': 0.1,
                    'disabled-opacity': 0.4,
                    'border-color': '#413f3b',
                    'border-opacity': 0.12,
                    'table-header-background': '#fdfcf9',
                    'high-emphasis-opacity': 0.9,
                    'medium-emphasis-opacity': 0.7,

                    // shadows
                    'shadow-key-umbra-color': '#413935',
                    'shadow-xs-opacity': '0.16',
                    'shadow-sm-opacity': '0.18',
                    'shadow-md-opacity': '0.20',
                    'shadow-lg-opacity': '0.22',
                    'shadow-xl-opacity': '0.24',
                }
            },
            dark: {
                dark: true,
                colors: {
                    'primary': '#c67e48',
                    'primary-darken-1': '#b67443',
                    'on-primary': '#ffffff',
                    'secondary': '#9d9b99',
                    'secondary-darken-1': '#3e3d3c',
                    'on-secondary': '#fff',
                    'success': '#4cd964',
                    'success-darken-1': '#40b654',
                    'on-success': '#ffffff',
                    'info': '#2196f3',
                    'info-darken-1': '#1e85d7',
                    'on-info': '#ffffff',
                    'warning': '#ff9500',
                    'warning-darken-1': '#de8201',
                    'on-warning': '#ffffff',
                    'error': '#ff3b30',
                    'error-darken-1': '#e1342b',
                    'on-error': '#ffffff',
                    'teal': '#009688',
                    'background': '#060504',
                    'on-background': '#fcf0e3',
                    'surface': '#1a1a1a',
                    'on-surface': '#fcf0e3',
                    'notification-background': '#2e2e2e',
                    'on-notification-background': '#fff',
                    'grey': '#4d4c4b',
                    'grey-50': '#212121',
                    'grey-100': '#424242',
                    'grey-200': '#616161',
                    'grey-300': '#757575',
                    'grey-400': '#909090',
                    'grey-500': '#a2a2a2',
                    'grey-600': '#b4b4b4',
                    'grey-700': '#c6c6c6',
                    'grey-800': '#d8d8d8',
                    'grey-900': '#eaeaea',
                    'skin-bordered-background': '#4b3b2d',
                    'skin-bordered-surface': '#4b3b2d',
                    'expansion-panel-text-custom-bg': '#503f33'
                },
                variables: {
                    'code-color': '#ff8000',
                    'overlay-scrim-background': '#615955',
                    'tooltip-background': '#333333',
                    'tooltip-color': '#eeeeee',
                    'overlay-scrim-opacity': 0.2,
                    'hover-opacity': 0.12,
                    'focus-opacity': 0.1,
                    'selected-opacity': 0.08,
                    'activated-opacity': 0.08,
                    'pressed-opacity': 0.14,
                    'disabled-opacity': 0.4,
                    'dragged-opacity': 0.1,
                    'border-color': '#edece9',
                    'border-opacity': 0.12,
                    'table-header-background': '#23201d',
                    'high-emphasis-opacity': 0.9,
                    'medium-emphasis-opacity': 0.7,

                    // Shadows
                    'shadow-key-umbra-color': '#383736',
                    'shadow-xs-opacity': '0.20',
                    'shadow-sm-opacity': '0.22',
                    'shadow-md-opacity': '0.24',
                    'shadow-lg-opacity': '0.26',
                    'shadow-xl-opacity': '0.28',
                }
            }
        }
    },
    locale: {
        rtl: getRtlLocales(),
        adapter: ((i18nGlobal: Composer) => {
            const instance: LocaleInstance = {
                name: 'ezBookkeeping i18n',
                decimalSeparator: ref<string>(DecimalSeparator.Default.symbol), // should never use vuetify to format numbers
                numericGroupSeparator: ref<string>(DigitGroupingSymbol.Default.symbol), // should never use vuetify to format numbers
                messages: i18nGlobal.messages,
                current: i18nGlobal.locale,
                fallback: i18nGlobal.locale, // no need to let vuetify know what fallback locale is
                t: (key: string, ...params: unknown[]): string => {
                    if (!key) {
                        return '';
                    }

                    if (!key.startsWith('$vuetify.')) {
                        return key;
                    }

                    key = key.substring(9); // remove '$vuetify.' prefix
                    const mappedTextKey = vuetifyI18nTextKeyMap[key];

                    if (!mappedTextKey) {
                        return key;
                    }

                    if (params && params.length > 0) {
                        // @ts-expect-error the arguments passed in are compatible with vue-i18n method arguments
                        return i18nGlobal.t(mappedTextKey, ...params);
                    } else {
                        return i18nGlobal.t(mappedTextKey);
                    }
                },
                n: (value: number): string => {
                    return i18nGlobal.n(value);
                },
                provide: (): LocaleInstance => {
                    return instance;
                }
            };

            return instance;
        })(i18n.global) as LocaleInstance,
    }
});

// key is in the original i18n text of vuetify (in vuetify/lib/locale/en.js), value is the text in the ezBookkeeping i18n files
const vuetifyI18nTextKeyMap: Record<string, string> = {
    'open': 'Open',
    'close': 'Close',
    'loading': 'Loading...',
    'noDataText': 'No data',
    'input.clear': 'Clear',
    'pagination.ariaLabel.root': 'Pagination Navigation',
    'pagination.ariaLabel.next': 'Next Page',
    'pagination.ariaLabel.previous': 'Previous Page',
    'colorPicker.ariaLabel.eyedropper': 'Select color with eyedropper',
    'colorPicker.ariaLabel.hueSlider': 'Hue',
    'colorPicker.ariaLabel.hexInput': 'HEX value'
}

echarts.use([
    CanvasRenderer,
    LineChart,
    BarChart,
    PieChart,
    ScatterChart,
    BoxplotChart,
    CandlestickChart,
    RadarChart,
    TreemapChart,
    SunburstChart,
    HeatmapChart,
    SankeyChart,
    GridComponent,
    CalendarComponent,
    TooltipComponent,
    LegendComponent,
    VisualMapComponent
]);

app.use(pinia);
app.use(i18n);
app.use(vuetify);
app.use(router);

app.component('VChart', VChart);
app.component('VueDatePicker', VueDatePicker);
app.component('DraggableList', draggable);

app.component('PinCodeInput', PinCodeInput);
app.component('MapView', MapView);
app.component('DateTimePicker', DateTimePicker);
app.component('MonthPicker', MonthPicker);
app.component('TransactionCalendar', TransactionCalendar);

app.component('MainPageLayout', MainPageLayout);
app.component('OneColumnDialogLayout', OneColumnDialogLayout);
app.component('TwoColumnDialogLayout', TwoColumnDialogLayout);
app.component('AuthIllustration', AuthIllustration);
app.component('ItemIcon', ItemIcon);
app.component('ToggleButton', ToggleButton);
app.component('BtnVerticalGroup', BtnVerticalGroup);
app.component('NumberInput', NumberInput);
app.component('AmountInput', AmountInput);
app.component('AmountInputDialog', AmountInputDialog);
app.component('AmountFilterInput', AmountFilterInput);
app.component('LanguageSelect', LanguageSelect);
app.component('LanguageSelectButton', LanguageSelectButton);
app.component('CurrencySelect', CurrencySelect);
app.component('DateTimeSelect', DateTimeSelect);
app.component('DateSelect', DateSelect);
app.component('FiscalYearStartSelect', FiscalYearStartSelect);
app.component('ColorSelect', ColorSelect);
app.component('IconSelect', IconSelect);
app.component('TwoColumnSelect', TwoColumnSelect);
app.component('TransactionTagAutoComplete', TransactionTagAutoComplete);
app.component('ScheduleFrequencySelect', ScheduleFrequencySelect);
app.component('StepsBar', StepsBar);
app.component('ConfirmDialog', ConfirmDialog);
app.component('CodeEditor', CodeEditor);
app.component('DataExportDialog', DataExportDialog);
app.component('JsonImportDialog', JsonImportDialog);
app.component('JsonExportDialog', JsonExportDialog);
app.component('SnackBar', SnackBar);
app.component('PieChart', PieChartComponent);
app.component('RadarChart', RadarChartComponent);
app.component('AxisChart', AxisChart);
app.component('TrendsChart', TrendsChart);
app.component('HierarchyChart', HierarchyChart);
app.component('HeatMapChart', HeatMapChart);
app.component('CalendarHeatMapChart', CalendarHeatMapChart);
app.component('DateRangeCalendarHeatMapChart', DateRangeCalendarHeatMapChart);
app.component('CustomChart', CustomChart);
app.component('RenameDialog', RenameDialog);
app.component('DateRangeSelectionDialog', DateRangeSelectionDialog);
app.component('MonthSelectionDialog', MonthSelectionDialog);
app.component('MonthRangeSelectionDialog', MonthRangeSelectionDialog);
app.component('MonthlyIncomeAndExpenseChart', MonthlyIncomeAndExpenseChart);
app.component('AccountBalanceTrendsChart', AccountBalanceTrendsChart);
app.component('AccountAndCategorySankeyChart', AccountAndCategorySankeyChart);
app.component('SwitchToMobileDialog', SwitchToMobileDialog);

app.directive('TextFieldAutoWidth', TextFieldAutoWidth);

app.mount('#app');
