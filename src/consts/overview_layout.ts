import type { PartialRecord } from '@/core/base.ts';
import { DateRange } from '@/core/datetime.ts';
import { TransactionType, TransactionAmountType } from '@/core/transaction.ts';
import { TrendChartType } from '@/core/statistics.ts';
import { TransactionCalendarHeatmapOutlierColorMode } from '@/core/chart.ts';
import {
    type OverviewWidgetSettingValue,
    type OverviewWidgetSwitchSettingItem,
    type OverviewWidgetColorSettingItem,
    type OverviewWidgetTextboxSettingItem,
    type DesktopOverviewLayout,
    type DesktopOverviewWidgetDefinition,
    type MobileOverviewLayout,
    type MobileOverviewWidgetDefinition,
    OverviewWidgetType,
    OverviewWidgetDataRequirement,
    AddTransactionButtonDefaultAction
} from '@/core/overview_layout.ts';

import {
    DEFAULT_MOBILE_OVERVIEW_WIDGET_DARK_BACKGROUND_COLOR,
    DEFAULT_MOBILE_OVERVIEW_WIDGET_LIGHT_BACKGROUND_COLOR,
    DEFAULT_MOBILE_ADD_TRANSACTION_BUTTON_BACKGROUND_COLOR
} from '@/consts/color.ts';

export const DESKTOP_OVERVIEW_LAYOUT_COLUMNS: number = 12;
export const DESKTOP_OVERVIEW_LAYOUT_MAX_WIDGETS: number = 100;
export const DESKTOP_OVERVIEW_LAYOUT_MAX_ROWS: number = 1000;
export const MOBILE_OVERVIEW_LAYOUT_MAX_WIDGETS: number = 100;
export const RECENT_TRANSACTIONS_WIDGET_DEFAULT_ITEM_COUNT: number = 3;

const WIDGET_TITLE_SETTING: OverviewWidgetTextboxSettingItem = {
    settingType: 'textbox',
    settingName: 'title',
    displayName: 'Widget Title',
    placeholder: 'Widget Title'
};

const WIDGET_SHOW_TITLE_SETTING: OverviewWidgetSwitchSettingItem = {
    settingType: 'switch',
    settingName: 'showTitle',
    displayName: 'Show Title'
};

const WIDGET_BACKGROUND_COLOR_SETTINGS: OverviewWidgetColorSettingItem[] = [
    {
        settingType: 'color',
        settingName: 'lightBackgroundColor',
        displayName: 'Light Mode Background Color'
    },
    {
        settingType: 'color',
        settingName: 'darkBackgroundColor',
        displayName: 'Dark Mode Background Color'
    }
];

export const DESKTOP_OVERVIEW_WIDGET_DEFINITIONS: PartialRecord<OverviewWidgetType, DesktopOverviewWidgetDefinition> = {
    [OverviewWidgetType.AssetSummary]: {
        type: OverviewWidgetType.AssetSummary,
        name: 'Asset Summary',
        supportsSettings: [
            WIDGET_TITLE_SETTING
        ],
        defaultSettings: {},
        defaultWidth: 8,
        defaultHeight: 3,
        minWidth: 3,
        minHeight: 3,
        dataRequirements: [
            OverviewWidgetDataRequirement.Accounts
        ]
    },
    [OverviewWidgetType.AccountBalanceList]: {
        type: OverviewWidgetType.AccountBalanceList,
        name: 'Account Balance List',
        supportsSettings: [
            WIDGET_TITLE_SETTING,
            {
                settingType: 'accountSelect',
                settingName: 'accountIds',
                displayName: 'Account',
                disableHiddenAccounts: true
            },
            {
                settingType: 'itemCountSelect',
                settingName: 'itemCount',
                displayName: 'Item Count',
                itemCountValues: [3, 4, 5, 6, 7, 8, 9, 10]
            },
            {
                settingType: 'customSelect',
                settingName: 'sortBy',
                displayName: 'Sort By',
                selectValues: [
                    {
                        name: 'Display Order',
                        value: 'displayOrder'
                    },
                    {
                        name: 'Balance',
                        value: 'balance'
                    }
                ]
            },
            {
                settingType: 'switch',
                settingName: 'alwaysShowAmount',
                displayName: 'Always Show Amount'
            },
            {
                settingType: 'switch',
                settingName: 'showAvailableCreditForCreditCard',
                displayName: 'Show Available Credit for Credit Cards'
            }
        ],
        defaultSettings: {
            accountIds: [],
            itemCount: 4,
            sortBy: 'displayOrder',
            alwaysShowAmount: false,
            showAvailableCreditForCreditCard: false
        },
        defaultWidth: 3,
        defaultHeight: 3,
        minWidth: 2,
        minHeight: 3,
        dataRequirements: [
            OverviewWidgetDataRequirement.Accounts
        ]
    },
    [OverviewWidgetType.AccountUnreconciledTransactions]: {
        type: OverviewWidgetType.AccountUnreconciledTransactions,
        name: 'Account Unreconciled Transactions',
        supportsSettings: [
            WIDGET_TITLE_SETTING,
            {
                settingType: 'accountSelect',
                settingName: 'accountIds',
                displayName: 'Account',
                disableHiddenAccounts: true
            },
            {
                settingType: 'itemCountSelect',
                settingName: 'itemCount',
                displayName: 'Item Count',
                itemCountValues: [3, 4, 5, 6, 7, 8, 9, 10]
            },
            {
                settingType: 'customSelect',
                settingName: 'sortBy',
                displayName: 'Sort By',
                selectValues: [
                    {
                        name: 'Display Order',
                        value: 'displayOrder'
                    },
                    {
                        name: 'Transaction Count',
                        value: 'transactionCount'
                    }
                ]
            }
        ],
        defaultSettings: {
            accountIds: [],
            itemCount: 4,
            sortBy: 'displayOrder'
        },
        defaultWidth: 3,
        defaultHeight: 3,
        minWidth: 2,
        minHeight: 3,
        dataRequirements: [
            OverviewWidgetDataRequirement.Accounts,
            OverviewWidgetDataRequirement.AccountUnreconciledTransactionCounts
        ]
    },
    [OverviewWidgetType.CurrentMonthOverview]: {
        type: OverviewWidgetType.CurrentMonthOverview,
        name: 'This Month\'s Income and Expense Overview',
        supportsSettings: [],
        defaultSettings: {},
        defaultWidth: 4,
        defaultHeight: 3,
        minWidth: 3,
        minHeight: 3,
        dataRequirements: [
            OverviewWidgetDataRequirement.TransactionOverview
        ]
    },
    [OverviewWidgetType.CurrentMonthExpenseProgress]: {
        type: OverviewWidgetType.CurrentMonthExpenseProgress,
        name: 'This Month\'s Expense Progress',
        supportsSettings: [
            WIDGET_TITLE_SETTING
        ],
        defaultSettings: {},
        defaultWidth: 3,
        defaultHeight: 3,
        minWidth: 2,
        minHeight: 3,
        dataRequirements: [
            OverviewWidgetDataRequirement.TransactionOverviewLast2Months
        ]
    },
    [OverviewWidgetType.PeriodIncomeExpense]: {
        type: OverviewWidgetType.PeriodIncomeExpense,
        name: 'Period Income and Expense',
        supportsSettings: [
            WIDGET_TITLE_SETTING,
            {
                settingType: 'customSelect',
                settingName: 'dateRange',
                displayName: 'Date Range',
                selectValues: [
                    DateRange.Today,
                    DateRange.ThisWeek,
                    DateRange.ThisMonth,
                    DateRange.ThisYear
                ].map(dateRange => ({
                    name: dateRange.name,
                    value: dateRange.type
                }))
            }
        ],
        defaultSettings: {
            dateRange: DateRange.Today.type
        },
        defaultWidth: 3,
        defaultHeight: 3,
        minWidth: 2,
        minHeight: 3,
        dataRequirements: [
            OverviewWidgetDataRequirement.TransactionOverview
        ]
    },
    [OverviewWidgetType.PeriodNetIncomeAndSavingsRate]: {
        type: OverviewWidgetType.PeriodNetIncomeAndSavingsRate,
        name: 'Period Net Income and Savings Rate',
        supportsSettings: [
            WIDGET_TITLE_SETTING,
            {
                settingType: 'customSelect',
                settingName: 'dateRange',
                displayName: 'Date Range',
                selectValues: [
                    DateRange.Today,
                    DateRange.ThisWeek,
                    DateRange.ThisMonth,
                    DateRange.ThisYear
                ].map(dateRange => ({
                    name: dateRange.name,
                    value: dateRange.type
                }))
            }
        ],
        defaultSettings: {
            dateRange: DateRange.ThisMonth.type
        },
        defaultWidth: 3,
        defaultHeight: 3,
        minWidth: 2,
        minHeight: 3,
        dataRequirements: [
            OverviewWidgetDataRequirement.TransactionOverview
        ]
    },
    [OverviewWidgetType.IncomeExpenseTrend]: {
        type: OverviewWidgetType.IncomeExpenseTrend,
        name: 'Income and Expense Trends',
        supportsSettings: [
            WIDGET_TITLE_SETTING,
            {
                settingType: 'customSelect',
                settingName: 'transactionTypes',
                displayName: 'Transaction Type',
                selectValues: [
                    {
                        name: 'Income',
                        value: TransactionType.Income
                    },
                    {
                        name: 'Expense',
                        value: TransactionType.Expense
                    }
                ],
                multiple: true,
                minSelections: 1
            },
            {
                settingType: 'customSelect',
                settingName: 'chartType',
                displayName: 'Chart Type',
                selectValues: [
                    {
                        name: TrendChartType.Column.name,
                        value: TrendChartType.Column.type
                    },
                    {
                        name: TrendChartType.Area.name,
                        value: TrendChartType.Area.type
                    }
                ]
            },
            {
                settingType: 'monthSelect',
                settingName: 'months',
                displayName: 'Date Range',
                monthValues: [6, 12]
            },
            {
                settingType: 'switch',
                settingName: 'smoothCurve',
                displayName: 'Smooth Curve',
                condition: (settings?: Record<string, OverviewWidgetSettingValue>) => {
                    return settings?.['chartType'] === TrendChartType.Area.type;
                }
            },
            {
                settingType: 'switch',
                settingName: 'showXAxisLabels',
                displayName: 'Show Horizontal Axis Labels'
            },
            {
                settingType: 'switch',
                settingName: 'showLegend',
                displayName: 'Show Legend'
            }
        ],
        defaultSettings: {
            chartType: TrendChartType.Column.type,
            transactionTypes: [
                TransactionType.Income,
                TransactionType.Expense
            ],
            months: 12,
            smoothCurve: false,
            showXAxisLabels: true,
            showLegend: true
        },
        defaultWidth: 6,
        defaultHeight: 6,
        minWidth: 3,
        minHeight: 3,
        dataRequirements: [
            OverviewWidgetDataRequirement.TransactionOverviewLast12Months
        ]
    },
    [OverviewWidgetType.NetAssetsTrend]: {
        type: OverviewWidgetType.NetAssetsTrend,
        name: 'Net Assets Trends',
        supportsSettings: [
            WIDGET_TITLE_SETTING,
            {
                settingType: 'monthSelect',
                settingName: 'months',
                displayName: 'Date Range',
                monthValues: [6, 12]
            },
            {
                settingType: 'switch',
                settingName: 'smoothCurve',
                displayName: 'Smooth Curve'
            },
            {
                settingType: 'switch',
                settingName: 'showXAxisLabels',
                displayName: 'Show Horizontal Axis Labels'
            },
            {
                settingType: 'switch',
                settingName: 'showLegend',
                displayName: 'Show Legend'
            }
        ],
        defaultSettings: {
            months: 12,
            smoothCurve: false,
            showXAxisLabels: true,
            showLegend: true
        },
        defaultWidth: 6,
        defaultHeight: 6,
        minWidth: 3,
        minHeight: 3,
        dataRequirements: [
            OverviewWidgetDataRequirement.Accounts,
            OverviewWidgetDataRequirement.AssetTrends
        ]
    },
    [OverviewWidgetType.ExpenseCategoryRanking]: {
        type: OverviewWidgetType.ExpenseCategoryRanking,
        name: 'Expense Category Ranking',
        supportsSettings: [
            WIDGET_TITLE_SETTING,
            {
                settingType: 'customSelect',
                settingName: 'dateRange',
                displayName: 'Date Range',
                selectValues: [
                    DateRange.ThisMonth,
                    DateRange.ThisYear
                ].map(dateRange => ({
                    name: dateRange.name,
                    value: dateRange.type
                }))
            },
            {
                settingType: 'customSelect',
                settingName: 'categoryLevel',
                displayName: 'Category Level',
                selectValues: [
                    {
                        name: 'Primary Category',
                        value: 'primary'
                    },
                    {
                        name: 'Secondary Category',
                        value: 'secondary'
                    }
                ]
            },
            {
                settingType: 'itemCountSelect',
                settingName: 'itemCount',
                displayName: 'Item Count',
                itemCountValues: [3, 4, 5, 6, 7, 8, 9, 10]
            }
        ],
        defaultSettings: {
            dateRange: DateRange.ThisMonth.type,
            categoryLevel: 'primary',
            itemCount: 3
        },
        defaultWidth: 3,
        defaultHeight: 3,
        minWidth: 2,
        minHeight: 3,
        dataRequirements: [
            OverviewWidgetDataRequirement.Accounts,
            OverviewWidgetDataRequirement.TransactionCategories,
            OverviewWidgetDataRequirement.TransactionCategoryStatistics
        ]
    },
    [OverviewWidgetType.RecentTransactions]: {
        type: OverviewWidgetType.RecentTransactions,
        name: 'Recent Transactions',
        supportsSettings: [
            WIDGET_TITLE_SETTING,
            {
                settingType: 'itemCountSelect',
                settingName: 'itemCount',
                displayName: 'Item Count',
                itemCountValues: [3, 4, 5, 6, 7, 8, 9, 10]
            },
            {

                settingType: 'accountSelect',
                settingName: 'accountIds',
                displayName: 'Account'
            },
            {
                settingType: 'categorySelect',
                settingName: 'categoryIds',
                displayName: 'Category'
            },
            {
                settingType: 'tagSelect',
                settingName: 'tagFilter',
                displayName: 'Tags'
            },
            {
                settingType: 'amountFilter',
                settingName: 'amountFilter',
                displayName: 'Amount'
            },
            {
                settingType: 'textbox',
                settingName: 'keyword',
                displayName: 'Description',
                placeholder: 'Filter Description'
            }
        ],
        defaultSettings: {
            itemCount: RECENT_TRANSACTIONS_WIDGET_DEFAULT_ITEM_COUNT,
            accountIds: [],
            categoryIds: [],
            tagFilter: '',
            amountFilter: '',
            keyword: ''
        },
        defaultWidth: 3,
        defaultHeight: 3,
        minWidth: 2,
        minHeight: 3,
        dataRequirements: [
            OverviewWidgetDataRequirement.RecentTransactions
        ]
    },
    [OverviewWidgetType.TransactionCalendar]: {
        type: OverviewWidgetType.TransactionCalendar,
        name: 'Transaction Calendar',
        supportsSettings: [
            WIDGET_TITLE_SETTING,
            {
                settingType: 'customSelect',
                settingName: 'totalAmountType',
                displayName: 'Total Amount Calculation Method',
                selectValues: [
                    { name: 'Inflows and Outflows', value: TransactionAmountType.InflowsAndOutflows },
                    { name: 'Income and Expense', value: TransactionAmountType.IncomeAndExpense }
                ]
            },
            {
                settingType: 'customSelect',
                settingName: 'transactionTypes',
                displayName: 'Transaction Type',
                condition: (settings?: Record<string, OverviewWidgetSettingValue>) => {
                    return settings?.['totalAmountType'] === TransactionAmountType.InflowsAndOutflows;
                },
                selectValues: [
                    {
                        name: 'Inflow',
                        value: TransactionType.Income
                    },
                    {
                        name: 'Outflow',
                        value: TransactionType.Expense
                    }
                ],
                multiple: true,
                minSelections: 1
            },
            {
                settingType: 'customSelect',
                settingName: 'transactionTypes',
                displayName: 'Transaction Type',
                condition: (settings?: Record<string, OverviewWidgetSettingValue>) => {
                    return settings?.['totalAmountType'] === TransactionAmountType.IncomeAndExpense;
                },
                selectValues: [
                    {
                        name: 'Income',
                        value: TransactionType.Income
                    },
                    {
                        name: 'Expense',
                        value: TransactionType.Expense
                    }
                ],
                multiple: true,
                minSelections: 1
            },
            {
                settingType: 'switch',
                settingName: 'showAlternateDate',
                displayName: 'Show Alternate Date'
            },
            {
                settingType: 'switch',
                settingName: 'showAmount',
                displayName: 'Show Amount'
            }
        ],
        defaultSettings: {
            totalAmountType: TransactionAmountType.InflowsAndOutflows,
            transactionTypes: [
                TransactionType.Income,
                TransactionType.Expense
            ],
            showAlternateDate: true,
            showAmount: true
        },
        defaultWidth: 6,
        defaultHeight: 6,
        minWidth: 3,
        minHeight: 6,
        dataRequirements: [
            OverviewWidgetDataRequirement.CurrentMonthTransactions
        ]
    },
    [OverviewWidgetType.TransactionCalendarHeatmap]: {
        type: OverviewWidgetType.TransactionCalendarHeatmap,
        name: 'Transaction Calendar Heatmap',
        supportsSettings: [
            WIDGET_TITLE_SETTING,
            {
                settingType: 'customSelect',
                settingName: 'transactionType',
                displayName: 'Transaction Type',
                selectValues: [
                    {
                        name: 'Income',
                        value: TransactionType.Income
                    },
                    {
                        name: 'Expense',
                        value: TransactionType.Expense
                    }
                ]
            },
            {
                settingType: 'monthSelect',
                settingName: 'months',
                displayName: 'Date Range',
                monthValues: [6, 12]
            },
            {
                settingType: 'customSelect',
                settingName: 'outlierColorMode',
                displayName: 'Color Outliers Separately',
                selectValues: [
                    {
                        name: 'Disabled',
                        value: TransactionCalendarHeatmapOutlierColorMode.Disabled
                    },
                    {
                        name: 'Days with Highest Amounts',
                        value: TransactionCalendarHeatmapOutlierColorMode.TopCount
                    },
                    {
                        name: 'Amount Threshold',
                        value: TransactionCalendarHeatmapOutlierColorMode.AboveAmount
                    }
                ]
            },
            {
                settingType: 'itemCountSelect',
                settingName: 'outlierTopCount',
                displayName: 'Outlier Day Count',
                itemCountValues: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
                condition: (settings?: Record<string, OverviewWidgetSettingValue>) => {
                    return settings?.['outlierColorMode'] === TransactionCalendarHeatmapOutlierColorMode.TopCount;
                }
            },
            {
                settingType: 'amount',
                settingName: 'outlierAmountThreshold',
                displayName: 'Outlier Amount Threshold',
                condition: (settings?: Record<string, OverviewWidgetSettingValue>) => {
                    return settings?.['outlierColorMode'] === TransactionCalendarHeatmapOutlierColorMode.AboveAmount;
                }
            }
        ],
        defaultSettings: {
            transactionType: TransactionType.Expense,
            months: 12,
            outlierColorMode: TransactionCalendarHeatmapOutlierColorMode.Disabled,
            outlierTopCount: 1,
            outlierAmountThreshold: 0
        },
        defaultWidth: 6,
        defaultHeight: 3,
        minWidth: 3,
        minHeight: 3,
        dataRequirements: [
            OverviewWidgetDataRequirement.DailyTransactionAmounts
        ]
    },
    [OverviewWidgetType.ScheduledTransactionCalendar]: {
        type: OverviewWidgetType.ScheduledTransactionCalendar,
        name: 'Scheduled Transaction Calendar',
        supportsSettings: [
            WIDGET_TITLE_SETTING,
            {
                settingType: 'itemCountSelect',
                settingName: 'maxVisibleItems',
                displayName: 'Maximum Items per Day',
                itemCountValues: [1, 2, 3, 4, 5]
            },
            {
                settingType: 'switch',
                settingName: 'showAlternateDate',
                displayName: 'Show Alternate Date'
            }
        ],
        defaultSettings: {
            showAlternateDate: true,
            maxVisibleItems: 1
        },
        defaultWidth: 6,
        defaultHeight: 6,
        minWidth: 3,
        minHeight: 6,
        dataRequirements: [
            OverviewWidgetDataRequirement.CurrentMonthScheduledTransactions
        ]
    }
};

export const DEFAULT_DESKTOP_OVERVIEW_LAYOUT: DesktopOverviewLayout = {
    widgets: [
        {
            id: 'default-current-month-overview',
            type: OverviewWidgetType.CurrentMonthOverview,
            x: 0,
            y: 0,
            w: 4,
            h: 3,
            settings: {}
        },
        {
            id: 'default-asset-summary',
            type: OverviewWidgetType.AssetSummary,
            x: 4,
            y: 0,
            w: 8,
            h: 3,
            settings: {}
        },
        {
            id: 'default-transaction-calendar-heatmap',
            type: OverviewWidgetType.TransactionCalendarHeatmap,
            x: 0,
            y: 3,
            w: 8,
            h: 3,
            settings: {
                transactionType: TransactionType.Expense,
                months: 12
            }
        },
        {
            id: 'default-transaction-calendar',
            type: OverviewWidgetType.TransactionCalendar,
            x: 8,
            y: 3,
            w: 4,
            h: 6,
            settings: {
                totalAmountType: TransactionAmountType.InflowsAndOutflows,
                transactionTypes: [
                    TransactionType.Income,
                    TransactionType.Expense
                ],
                showAlternateDate: false,
                showAmount: true
            }
        },
        {
            id: 'default-expense-category-ranking',
            type: OverviewWidgetType.ExpenseCategoryRanking,
            x: 0,
            y: 6,
            w: 4,
            h: 3,
            settings: {
                dateRange: DateRange.ThisMonth.type,
                categoryLevel: 'primary',
                itemCount: 3
            }
        },
        {
            id: 'default-expense-trend',
            type: OverviewWidgetType.IncomeExpenseTrend,
            x: 4,
            y: 6,
            w: 4,
            h: 3,
            settings: {
                chartType: TrendChartType.Area.type,
                transactionTypes: [
                    TransactionType.Expense
                ],
                months: 12,
                smoothCurve: true,
                showXAxisLabels: false,
                showLegend: false
            }
        },
        {
            id: 'default-today-income-expense',
            type: OverviewWidgetType.PeriodIncomeExpense,
            x: 0,
            y: 9,
            w: 3,
            h: 3,
            settings: {
                dateRange: DateRange.Today.type
            }
        },
        {
            id: 'default-week-income-expense',
            type: OverviewWidgetType.PeriodIncomeExpense,
            x: 3,
            y: 9,
            w: 3,
            h: 3,
            settings: {
                dateRange: DateRange.ThisWeek.type
            }
        },
        {
            id: 'default-month-income-expense',
            type: OverviewWidgetType.PeriodIncomeExpense,
            x: 6,
            y: 9,
            w: 3,
            h: 3,
            settings: {
                dateRange: DateRange.ThisMonth.type
            }
        },
        {
            id: 'default-year-income-expense',
            type: OverviewWidgetType.PeriodIncomeExpense,
            x: 9,
            y: 9,
            w: 3,
            h: 3,
            settings: {
                dateRange: DateRange.ThisYear.type
            }
        }
    ]
};

export const MOBILE_OVERVIEW_WIDGET_DEFINITIONS: PartialRecord<OverviewWidgetType, MobileOverviewWidgetDefinition> = {
    [OverviewWidgetType.AssetSummary]: {
        type: OverviewWidgetType.AssetSummary,
        name: 'Asset Summary',
        supportsSettings: [
            {
                settingType: 'customSelect',
                settingName: 'height',
                displayName: 'Widget Height',
                selectValues: [
                    { name: 'Small', value: 1 },
                    { name: 'Medium', value: 2 },
                    { name: 'Large', value: 3 }
                ]
            },
            ...WIDGET_BACKGROUND_COLOR_SETTINGS
        ],
        defaultSettings: {
            height: 3,
            lightBackgroundColor: DEFAULT_MOBILE_OVERVIEW_WIDGET_LIGHT_BACKGROUND_COLOR,
            darkBackgroundColor: DEFAULT_MOBILE_OVERVIEW_WIDGET_DARK_BACKGROUND_COLOR
        },
        dataRequirements: [
            OverviewWidgetDataRequirement.Accounts
        ]
    },
    [OverviewWidgetType.AccountBalanceList]: {
        type: OverviewWidgetType.AccountBalanceList,
        name: 'Account Balance List',
        supportsSettings: [
            WIDGET_TITLE_SETTING,
            WIDGET_SHOW_TITLE_SETTING,
            {
                settingType: 'accountSelect',
                settingName: 'accountIds',
                displayName: 'Account',
                disableHiddenAccounts: true
            },
            {
                settingType: 'itemCountSelect',
                settingName: 'itemCount',
                displayName: 'Item Count',
                itemCountValues: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
            },
            {
                settingType: 'customSelect',
                settingName: 'sortBy',
                displayName: 'Sort By',
                selectValues: [
                    {
                        name: 'Display Order',
                        value: 'displayOrder'
                    },
                    {
                        name: 'Balance',
                        value: 'balance'
                    }
                ]
            },
            {
                settingType: 'switch',
                settingName: 'alwaysShowAmount',
                displayName: 'Always Show Amount'
            },
            {
                settingType: 'switch',
                settingName: 'showAvailableCreditForCreditCard',
                displayName: 'Show Available Credit for Credit Cards'
            }
        ],
        defaultSettings: {
            showTitle: false,
            accountIds: [],
            itemCount: 4,
            sortBy: 'displayOrder',
            alwaysShowAmount: false,
            showAvailableCreditForCreditCard: false
        },
        dataRequirements: [
            OverviewWidgetDataRequirement.Accounts
        ]
    },
    [OverviewWidgetType.AccountUnreconciledTransactions]: {
        type: OverviewWidgetType.AccountUnreconciledTransactions,
        name: 'Account Unreconciled Transactions',
        supportsSettings: [
            WIDGET_TITLE_SETTING,
            WIDGET_SHOW_TITLE_SETTING,
            {
                settingType: 'accountSelect',
                settingName: 'accountIds',
                displayName: 'Account',
                disableHiddenAccounts: true
            },
            {
                settingType: 'itemCountSelect',
                settingName: 'itemCount',
                displayName: 'Item Count',
                itemCountValues: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
            },
            {
                settingType: 'customSelect',
                settingName: 'sortBy',
                displayName: 'Sort By',
                selectValues: [
                    {
                        name: 'Display Order',
                        value: 'displayOrder'
                    },
                    {
                        name: 'Transaction Count',
                        value: 'transactionCount'
                    }
                ]
            },
            {
                settingType: 'switch',
                settingName: 'hideWhenEmpty',
                displayName: 'Hide when there are no accounts with unreconciled transactions'
            }
        ],
        defaultSettings: {
            showTitle: false,
            accountIds: [],
            itemCount: 4,
            sortBy: 'displayOrder',
            hideWhenEmpty: false
        },
        dataRequirements: [
            OverviewWidgetDataRequirement.Accounts,
            OverviewWidgetDataRequirement.AccountUnreconciledTransactionCounts
        ]
    },
    [OverviewWidgetType.CurrentMonthOverview]: {
        type: OverviewWidgetType.CurrentMonthOverview,
        name: 'This Month\'s Income and Expense Overview',
        supportsSettings: [
            {
                settingType: 'customSelect',
                settingName: 'height',
                displayName: 'Widget Height',
                selectValues: [
                    { name: 'Small', value: 1 },
                    { name: 'Medium', value: 2 },
                    { name: 'Large', value: 3 }
                ]
            },
            ...WIDGET_BACKGROUND_COLOR_SETTINGS
        ],
        defaultSettings: {
            height: 3,
            lightBackgroundColor: DEFAULT_MOBILE_OVERVIEW_WIDGET_LIGHT_BACKGROUND_COLOR,
            darkBackgroundColor: DEFAULT_MOBILE_OVERVIEW_WIDGET_DARK_BACKGROUND_COLOR
        },
        dataRequirements: [
            OverviewWidgetDataRequirement.TransactionOverview
        ]
    },
    [OverviewWidgetType.CurrentMonthExpenseProgress]: {
        type: OverviewWidgetType.CurrentMonthExpenseProgress,
        name: 'This Month\'s Expense Progress',
        supportsSettings: [
            WIDGET_TITLE_SETTING,
            WIDGET_SHOW_TITLE_SETTING
        ],
        defaultSettings: {
            showTitle: false
        },
        dataRequirements: [
            OverviewWidgetDataRequirement.TransactionOverviewLast2Months
        ]
    },
    [OverviewWidgetType.PeriodIncomeExpense]: {
        type: OverviewWidgetType.PeriodIncomeExpense,
        name: 'Period Income and Expense',
        supportsSettings: [
            {
                settingType: 'customSelect',
                settingName: 'dateRanges',
                displayName: 'Date Range',
                selectValues: [
                    DateRange.Today,
                    DateRange.ThisWeek,
                    DateRange.ThisMonth,
                    DateRange.ThisYear
                ].map(dateRange => ({
                    name: dateRange.name,
                    value: dateRange.type
                })),
                multiple: true
            }
        ],
        defaultSettings: {
            dateRanges: [
                DateRange.Today.type,
                DateRange.ThisWeek.type,
                DateRange.ThisMonth.type,
                DateRange.ThisYear.type
            ]
        },
        dataRequirements: [
            OverviewWidgetDataRequirement.TransactionOverview
        ]
    },
    [OverviewWidgetType.PeriodNetIncomeAndSavingsRate]: {
        type: OverviewWidgetType.PeriodNetIncomeAndSavingsRate,
        name: 'Period Net Income and Savings Rate',
        supportsSettings: [
            WIDGET_TITLE_SETTING,
            WIDGET_SHOW_TITLE_SETTING,
            {
                settingType: 'customSelect',
                settingName: 'dateRange',
                displayName: 'Date Range',
                selectValues: [
                    DateRange.Today,
                    DateRange.ThisWeek,
                    DateRange.ThisMonth,
                    DateRange.ThisYear
                ].map(dateRange => ({ name: dateRange.name, value: dateRange.type }))
            }
        ],
        defaultSettings: {
            showTitle: false,
            dateRange: DateRange.ThisMonth.type
        },
        dataRequirements: [
            OverviewWidgetDataRequirement.TransactionOverview
        ]
    },
    [OverviewWidgetType.ExpenseCategoryRanking]: {
        type: OverviewWidgetType.ExpenseCategoryRanking,
        name: 'Expense Category Ranking',
        supportsSettings: [
            WIDGET_TITLE_SETTING,
            WIDGET_SHOW_TITLE_SETTING,
            {
                settingType: 'customSelect',
                settingName: 'dateRange',
                displayName: 'Date Range',
                selectValues: [
                    DateRange.ThisMonth,
                    DateRange.ThisYear
                ].map(dateRange => ({
                    name: dateRange.name,
                    value: dateRange.type
                }))
            },
            {
                settingType: 'customSelect',
                settingName: 'categoryLevel',
                displayName: 'Category Level',
                selectValues: [
                    {
                        name: 'Primary Category',
                        value: 'primary'
                    },
                    {
                        name: 'Secondary Category',
                        value: 'secondary'
                    }
                ]
            },
            {
                settingType: 'itemCountSelect',
                settingName: 'itemCount',
                displayName: 'Item Count',
                itemCountValues: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
            }
        ],
        defaultSettings: {
            showTitle: false,
            dateRange: DateRange.ThisMonth.type,
            categoryLevel: 'primary',
            itemCount: 4
        },
        dataRequirements: [
            OverviewWidgetDataRequirement.Accounts,
            OverviewWidgetDataRequirement.TransactionCategories,
            OverviewWidgetDataRequirement.TransactionCategoryStatistics
        ]
    },
    [OverviewWidgetType.RecentTransactions]: {
        type: OverviewWidgetType.RecentTransactions,
        name: 'Recent Transactions',
        supportsSettings: [
            WIDGET_TITLE_SETTING,
            WIDGET_SHOW_TITLE_SETTING,
            {
                settingType: 'itemCountSelect',
                settingName: 'itemCount',
                displayName: 'Item Count',
                itemCountValues: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
            },
            {
                settingType: 'accountSelect',
                settingName: 'accountIds',
                displayName: 'Account'
            },
            {
                settingType: 'categorySelect',
                settingName: 'categoryIds',
                displayName: 'Category'
            },
            {
                settingType: 'tagSelect',
                settingName: 'tagFilter',
                displayName: 'Tags'
            },
            {
                settingType: 'amountFilter',
                settingName: 'amountFilter',
                displayName: 'Amount'
            },
            {
                settingType: 'textbox',
                settingName: 'keyword',
                displayName: 'Description',
                placeholder: 'Filter Description'
            }
        ],
        defaultSettings: {
            showTitle: false,
            itemCount: RECENT_TRANSACTIONS_WIDGET_DEFAULT_ITEM_COUNT,
            accountIds: [],
            categoryIds: [],
            tagFilter: '',
            amountFilter: '',
            keyword: ''
        },
        dataRequirements: [
            OverviewWidgetDataRequirement.RecentTransactions
        ]
    },
    [OverviewWidgetType.TransactionCalendar]: {
        type: OverviewWidgetType.TransactionCalendar,
        name: 'Transaction Calendar',
        supportsSettings: [
            {
                settingType: 'customSelect',
                settingName: 'totalAmountType',
                displayName: 'Total Amount Calculation Method',
                selectValues: [
                    { name: 'Inflows and Outflows', value: TransactionAmountType.InflowsAndOutflows },
                    { name: 'Income and Expense', value: TransactionAmountType.IncomeAndExpense }
                ]
            },
            {
                settingType: 'customSelect',
                settingName: 'transactionTypes',
                displayName: 'Transaction Type',
                condition: (settings?: Record<string, OverviewWidgetSettingValue>) => {
                    return settings?.['totalAmountType'] === TransactionAmountType.InflowsAndOutflows;
                },
                selectValues: [
                    {
                        name: 'Inflow',
                        value: TransactionType.Income
                    },
                    {
                        name: 'Outflow',
                        value: TransactionType.Expense
                    }
                ],
                multiple: true,
                minSelections: 1
            },
            {
                settingType: 'customSelect',
                settingName: 'transactionTypes',
                displayName: 'Transaction Type',
                condition: (settings?: Record<string, OverviewWidgetSettingValue>) => {
                    return settings?.['totalAmountType'] === TransactionAmountType.IncomeAndExpense;
                },
                selectValues: [
                    {
                        name: 'Income',
                        value: TransactionType.Income
                    },
                    {
                        name: 'Expense',
                        value: TransactionType.Expense
                    }
                ],
                multiple: true,
                minSelections: 1
            },
            {
                settingType: 'switch',
                settingName: 'showAlternateDate',
                displayName: 'Show Alternate Date'
            },
            {
                settingType: 'switch',
                settingName: 'showAmount',
                displayName: 'Show Amount'
            }
        ],
        defaultSettings: {
            totalAmountType: TransactionAmountType.InflowsAndOutflows,
            transactionTypes: [
                TransactionType.Income,
                TransactionType.Expense
            ],
            showAlternateDate: true,
            showAmount: true
        },
        dataRequirements: [
            OverviewWidgetDataRequirement.CurrentMonthTransactions
        ]
    },
    [OverviewWidgetType.ScheduledTransactionCalendar]: {
        type: OverviewWidgetType.ScheduledTransactionCalendar,
        name: 'Scheduled Transaction Calendar',
        supportsSettings: [
            {
                settingType: 'itemCountSelect',
                settingName: 'maxVisibleItems',
                displayName: 'Maximum Items per Day',
                itemCountValues: [1, 2, 3, 4, 5]
            },
            {
                settingType: 'switch',
                settingName: 'showAlternateDate',
                displayName: 'Show Alternate Date'
            }
        ],
        defaultSettings: {
            showAlternateDate: true,
            maxVisibleItems: 1
        },
        dataRequirements: [
            OverviewWidgetDataRequirement.CurrentMonthScheduledTransactions
        ]
    },
    [OverviewWidgetType.AddTransactionButton]: {
        type: OverviewWidgetType.AddTransactionButton,
        name: 'Add Transaction Button',
        supportsSettings: [
            WIDGET_TITLE_SETTING,
            {
                settingType: 'customSelect',
                settingName: 'defaultAction',
                displayName: 'Default Action',
                selectValues: [
                    {
                        name: 'Add Transaction',
                        value: AddTransactionButtonDefaultAction.AddTransaction
                    },
                    {
                        name: 'Add Transaction from Template',
                        value: AddTransactionButtonDefaultAction.AddTransactionFromTemplate
                    },
                    {
                        name: 'AI Clipboard Text Recognition',
                        value: AddTransactionButtonDefaultAction.AIClipboardTextRecognition,
                        disabled: (settings, context) => !context.aiTextRecognitionEnabled
                    },
                    {
                        name: 'AI Image Recognition',
                        value: AddTransactionButtonDefaultAction.AIImageRecognition,
                        disabled: (settings, context) => !context.aiImageRecognitionEnabled
                    }
                ]
            },
            {
                settingType: 'templateSelect',
                settingName: 'templateId',
                displayName: 'Transaction Templates',
                condition: (settings?: Record<string, OverviewWidgetSettingValue>) => {
                    return settings?.['defaultAction'] === AddTransactionButtonDefaultAction.AddTransactionFromTemplate;
                }
            },
            {
                settingType: 'switch',
                settingName: 'showDropdownMenu',
                displayName: 'Show Dropdown Menu'
            },
            ...WIDGET_BACKGROUND_COLOR_SETTINGS
        ],
        defaultSettings: {
            defaultAction: AddTransactionButtonDefaultAction.AddTransaction,
            templateId: '',
            showDropdownMenu: true,
            lightBackgroundColor: DEFAULT_MOBILE_ADD_TRANSACTION_BUTTON_BACKGROUND_COLOR,
            darkBackgroundColor: DEFAULT_MOBILE_ADD_TRANSACTION_BUTTON_BACKGROUND_COLOR
        },
        dataRequirements: []
    }
};

export const DEFAULT_MOBILE_OVERVIEW_LAYOUT: MobileOverviewLayout = {
    widgets: [
        {
            id: 'default-current-month-overview',
            type: OverviewWidgetType.CurrentMonthOverview,
            settings: {
                height: 3
            }
        },
        {
            id: 'default-period-income-expense',
            type: OverviewWidgetType.PeriodIncomeExpense,
            settings: {
                dateRanges: [
                    DateRange.Today.type,
                    DateRange.ThisWeek.type,
                    DateRange.ThisMonth.type,
                    DateRange.ThisYear.type
                ]
            }
        }
    ]
};
