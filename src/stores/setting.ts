import { ref, computed } from 'vue';
import { defineStore } from 'pinia';

import {
    values
} from '@/core/base.ts';

import {
    type ApplicationSettingValue,
    type ApplicationSettingSubValue,
    type ApplicationSettings,
    type ApplicationCloudSetting,
    type LocaleDefaultSettings,
    UserApplicationCloudSettingType,
    ALL_ALLOWED_CLOUD_SYNC_APP_SETTING_KEY_TYPES
} from '@/core/setting.ts';

import type { ColorValue } from '@/core/color.ts';
import { AccountCategory } from '@/core/account.ts';

import { DEFAULT_CHART_COLORS } from '@/consts/color.ts';

import {
    isObject,
    isString,
    isBoolean,
    isHextualColor,
    getObjectOwnFieldCount,
    arrayItemToObjectField
} from '@/lib/common.ts';

import {
    getApplicationSettings,
    getLocaleDefaultSettings,
    updateApplicationSettingsValue,
    updateApplicationSettingsSubValue,
    clearSettings
} from '@/lib/settings.ts';

import logger from '@/lib/logger.ts';
import services from '@/lib/services.ts';

export const useSettingsStore = defineStore('settings', () => {
    const appSettings = ref<ApplicationSettings>(getApplicationSettings());
    const syncedAppSettings = ref<Record<string, boolean>>({});
    const localeDefaultSettings = ref<LocaleDefaultSettings>(getLocaleDefaultSettings());

    const enableApplicationCloudSync = computed<boolean>(() => getObjectOwnFieldCount(syncedAppSettings.value) > 0);

    const chartColorList = computed<ColorValue[]>(() => {
        const chartColors = appSettings.value.chartColors;

        if (!chartColors) {
            return [...DEFAULT_CHART_COLORS];
        }

        const colors = chartColors.split(',').map(c => c.trim().toLowerCase()).filter(c => isHextualColor(c));
        return colors.length > 0 ? colors : [...DEFAULT_CHART_COLORS];
    });

    const accountCategoryDisplayOrders = computed<Record<number, number>>(() => AccountCategory.allDisplayOrders(appSettings.value.accountCategoryOrders));

    function updateApplicationSettingsValueAndAppSettingsFromCloudSetting(key: string, value: string | number | boolean | Record<string, boolean>): void {
        const keyItems = key.split('.');
        const keyFirstPart = keyItems[0] as string;

        if (keyItems.length === 1) {
            updateApplicationSettingsValue(keyFirstPart, value);
            appSettings.value[keyFirstPart] = value;
        } else if (keyItems.length === 2) {
            const subKey = keyItems[1] as string;
            updateApplicationSettingsSubValue(keyFirstPart, subKey, value);
            (appSettings.value[keyFirstPart] as Record<string, ApplicationSettingSubValue>)[subKey] = value;
        } else {
            logger.warn(`cannot load application cloud setting "${key}", because it has invalid key format`);
        }
    }

    function createUserApplicationCloudSetting(key: string): ApplicationCloudSetting | null {
        const settingType = ALL_ALLOWED_CLOUD_SYNC_APP_SETTING_KEY_TYPES[key];

        if (!settingType) {
            logger.warn(`cannot get application cloud setting "${key}", because it is not supported to sync`);
            return null;
        }

        const keyItems = key.split('.');
        let value: ApplicationSettingValue | ApplicationSettingSubValue = appSettings.value[key] as (ApplicationSettingValue | ApplicationSettingSubValue);

        if (keyItems.length === 2) {
            const primaryKey = keyItems[0] as string;
            const subKey = keyItems[1] as string;
            value = (appSettings.value[primaryKey] as Record<string, ApplicationSettingSubValue>)[subKey] as ApplicationSettingSubValue;
        } else if (keyItems.length > 2) {
            logger.warn(`cannot get application cloud setting "${key}", because it has invalid key format`);
            return null;
        }

        let settingValue = '';

        if (settingType === UserApplicationCloudSettingType.String) {
            if (!value) {
                settingValue = '';
            } else {
                settingValue = value.toString();
            }
        } else {
            settingValue = JSON.stringify(value);
        }

        return {
            settingKey: key,
            settingValue: settingValue
        };
    }

    function updateUserApplicationCloudSettingValue(key: string, value: string | number | boolean | Record<string, boolean>): void {
        if (!syncedAppSettings.value || !syncedAppSettings.value[key]) {
            return;
        }

        const settingType = ALL_ALLOWED_CLOUD_SYNC_APP_SETTING_KEY_TYPES[key];

        if (!settingType) {
            return;
        }

        const settingValue = isString(value) ? value : JSON.stringify(value);

        services.updateUserApplicationCloudSettings({
            settings: [{
                settingKey: key,
                settingValue: settingValue
            }],
            fullUpdate: false
        }).then(response => {
            const data = response.data;

            if (!data || !data.success || !data.result) {
                logger.debug(`failed to update user application cloud setting "${key}" with value "${settingValue}"`);
                return;
            }

            logger.debug(`update user application cloud setting "${key}" with value "${settingValue}" successfully`);
        }).catch(error => {
            logger.debug(`failed to update user application cloud setting "${key}" with value "${settingValue}"`, error);
        });
    }

    // General Settings
    function setTheme(value: string): void {
        updateApplicationSettingsValue('theme', value);
        appSettings.value.theme = value;
    }

    function setFontSize(value: number): void {
        updateApplicationSettingsValue('fontSize', value);
        appSettings.value.fontSize = value;
    }

    function setTimeZone(value: string): void {
        updateApplicationSettingsValue('timeZone', value);
        appSettings.value.timeZone = value;
    }

    function setAutoUpdateExchangeRatesData(value: boolean): void {
        updateApplicationSettingsValue('autoUpdateExchangeRatesData', value);
        appSettings.value.autoUpdateExchangeRatesData = value;
        updateUserApplicationCloudSettingValue('autoUpdateExchangeRatesData', value);
    }

    function setShowAccountBalance(value: boolean): void {
        updateApplicationSettingsValue('showAccountBalance', value);
        appSettings.value.showAccountBalance = value;
        updateUserApplicationCloudSettingValue('showAccountBalance', value);
    }

    function setAccountCategoryOrders(value: string): void {
        updateApplicationSettingsValue('accountCategoryOrders', value);
        appSettings.value.accountCategoryOrders = value;
        updateUserApplicationCloudSettingValue('accountCategoryOrders', value);
    }

    function setChartColors(value: string): void {
        updateApplicationSettingsValue('chartColors', value);
        appSettings.value.chartColors = value;
        updateUserApplicationCloudSettingValue('chartColors', value);
    }

    function setEnableSwipeBack(value: boolean): void {
        updateApplicationSettingsValue('swipeBack', value);
        appSettings.value.swipeBack = value;
    }

    function setEnableAnimate(value: boolean): void {
        updateApplicationSettingsValue('animate', value);
        appSettings.value.animate = value;
    }

    // Application Lock
    function setEnableApplicationLock(value: boolean): void {
        updateApplicationSettingsValue('applicationLock', value);
        appSettings.value.applicationLock = value;
    }

    function setEnableApplicationLockWebAuthn(value: boolean): void {
        updateApplicationSettingsValue('applicationLockWebAuthn', value);
        appSettings.value.applicationLockWebAuthn = value;
    }

    // Navigation Bar
    function setShowAddTransactionButtonInDesktopNavbar(value: boolean): void {
        updateApplicationSettingsValue('showAddTransactionButtonInDesktopNavbar', value);
        appSettings.value.showAddTransactionButtonInDesktopNavbar = value;
        updateUserApplicationCloudSettingValue('showAddTransactionButtonInDesktopNavbar', value);
    }

    // Overview Page
    function setDesktopOverviewPageLayout(value: string): void {
        updateApplicationSettingsValue('desktopOverviewPageLayout', value);
        appSettings.value.desktopOverviewPageLayout = value;
        updateUserApplicationCloudSettingValue('desktopOverviewPageLayout', value);
    }

    function setMobileOverviewPageLayout(value: string): void {
        updateApplicationSettingsValue('mobileOverviewPageLayout', value);
        appSettings.value.mobileOverviewPageLayout = value;
        updateUserApplicationCloudSettingValue('mobileOverviewPageLayout', value);
    }

    function setShowAmountInHomePage(value: boolean): void {
        updateApplicationSettingsValue('showAmountInHomePage', value);
        appSettings.value.showAmountInHomePage = value;
        updateUserApplicationCloudSettingValue('showAmountInHomePage', value);
    }

    function setTimezoneUsedForStatisticsInHomePage(value: number): void {
        updateApplicationSettingsValue('timezoneUsedForStatisticsInHomePage', value);
        appSettings.value.timezoneUsedForStatisticsInHomePage = value;
        updateUserApplicationCloudSettingValue('timezoneUsedForStatisticsInHomePage', value);
    }

    function setOverviewAccountFilterInHomePage(value: Record<string, boolean>): void {
        updateApplicationSettingsValue('overviewAccountFilterInHomePage', value);
        appSettings.value.overviewAccountFilterInHomePage = value;
        updateUserApplicationCloudSettingValue('overviewAccountFilterInHomePage', value);
    }

    function setOverviewTransactionCategoryFilterInHomePage(value: Record<string, boolean>): void {
        updateApplicationSettingsValue('overviewTransactionCategoryFilterInHomePage', value);
        appSettings.value.overviewTransactionCategoryFilterInHomePage = value;
        updateUserApplicationCloudSettingValue('overviewTransactionCategoryFilterInHomePage', value);
    }

    function setOverviewTransactionTagFilterInHomePage(value: string): void {
        updateApplicationSettingsValue('overviewTransactionTagFilterInHomePage', value);
        appSettings.value.overviewTransactionTagFilterInHomePage = value;
        updateUserApplicationCloudSettingValue('overviewTransactionTagFilterInHomePage', value);
    }

    // Transaction List Page
    function setItemsCountInTransactionListPage(value: number): void {
        updateApplicationSettingsValue('itemsCountInTransactionListPage', value);
        appSettings.value.itemsCountInTransactionListPage = value;
        updateUserApplicationCloudSettingValue('itemsCountInTransactionListPage', value);
    }

    function setShowTotalAmountInTransactionListPage(value: boolean): void {
        updateApplicationSettingsValue('showTotalAmountInTransactionListPage', value);
        appSettings.value.showTotalAmountInTransactionListPage = value;
        updateUserApplicationCloudSettingValue('showTotalAmountInTransactionListPage', value);
    }

    function setTotalAmountTypeInTransactionListPage(value: number): void {
        updateApplicationSettingsValue('totalAmountTypeInTransactionListPage', value);
        appSettings.value.totalAmountTypeInTransactionListPage = value;
        updateUserApplicationCloudSettingValue('totalAmountTypeInTransactionListPage', value);
    }

    function setShowTagInTransactionListPage(value: boolean): void {
        updateApplicationSettingsValue('showTagInTransactionListPage', value);
        appSettings.value.showTagInTransactionListPage = value;
        updateUserApplicationCloudSettingValue('showTagInTransactionListPage', value);
    }

    function setShowPictureIndicatorInTransactionListPage(value: boolean): void {
        updateApplicationSettingsValue('showPictureIndicatorInTransactionListPage', value);
        appSettings.value.showPictureIndicatorInTransactionListPage = value;
        updateUserApplicationCloudSettingValue('showPictureIndicatorInTransactionListPage', value);
    }

    function setDefaultKeywordMatchModeInTransactionListPage(value: number): void {
        updateApplicationSettingsValue('defaultKeywordMatchModeInTransactionListPage', value);
        appSettings.value.defaultKeywordMatchModeInTransactionListPage = value;
        updateUserApplicationCloudSettingValue('defaultKeywordMatchModeInTransactionListPage', value);
    }

    // Transaction Edit Page
    function setQuickSaveButtonStyleInMobileTransactionListPage(value: number): void {
        updateApplicationSettingsValue('quickSaveButtonStyleInMobileTransactionListPage', value);
        appSettings.value.quickSaveButtonStyleInMobileTransactionListPage = value;
        updateUserApplicationCloudSettingValue('quickSaveButtonStyleInMobileTransactionListPage', value);
    }

    function setQuickAddButtonActionInMobileTransactionEditPage(value: number): void {
        updateApplicationSettingsValue('quickAddButtonActionInMobileTransactionEditPage', value);
        appSettings.value.quickAddButtonActionInMobileTransactionEditPage = value;
        updateUserApplicationCloudSettingValue('quickAddButtonActionInMobileTransactionEditPage', value);
    }

    function setLastUsedAccountId(value: string): void {
        updateApplicationSettingsValue('lastUsedAccountId', value);
        appSettings.value.lastUsedAccountId = value;
    }

    function setAutoSaveTransactionDraft(value: string): void {
        updateApplicationSettingsValue('autoSaveTransactionDraft', value);
        appSettings.value.autoSaveTransactionDraft = value;
        updateUserApplicationCloudSettingValue('autoSaveTransactionDraft', value);
    }

    function setAutoGetCurrentGeoLocation(value: boolean): void {
        updateApplicationSettingsValue('autoGetCurrentGeoLocation', value);
        appSettings.value.autoGetCurrentGeoLocation = value;
        updateUserApplicationCloudSettingValue('autoGetCurrentGeoLocation', value);
    }

    function setShowSelectedTagsOnTopInMobile(value: boolean): void {
        updateApplicationSettingsValue('showSelectedTagsOnTopInMobile', value);
        appSettings.value.showSelectedTagsOnTopInMobile = value;
        updateUserApplicationCloudSettingValue('showSelectedTagsOnTopInMobile', value);
    }

    function setAlwaysShowTransactionPicturesInMobileTransactionEditPage(value: boolean): void {
        updateApplicationSettingsValue('alwaysShowTransactionPicturesInMobileTransactionEditPage', value);
        appSettings.value.alwaysShowTransactionPicturesInMobileTransactionEditPage = value;
        updateUserApplicationCloudSettingValue('alwaysShowTransactionPicturesInMobileTransactionEditPage', value);
    }

    function setTransactionPictureQuality(value: number): void {
        updateApplicationSettingsValue('transactionPictureQuality', value);
        appSettings.value.transactionPictureQuality = value;
        updateUserApplicationCloudSettingValue('transactionPictureQuality', value);
    }

    // AI Clipboard Text Recognition
    function setAlwaysRequireConfirmationOfClipboardContentBeforeSubmission(value: boolean): void {
        updateApplicationSettingsValue('alwaysRequireConfirmationOfClipboardContentBeforeSubmission', value);
        appSettings.value.alwaysRequireConfirmationOfClipboardContentBeforeSubmission = value;
        updateUserApplicationCloudSettingValue('alwaysRequireConfirmationOfClipboardContentBeforeSubmission', value);
    }

    // AI Image Recognition
    function setAutoUploadTransactionPictureForAIRecognition(value: boolean): void {
        updateApplicationSettingsValue('autoUploadTransactionPictureForAIRecognition', value);
        appSettings.value.autoUploadTransactionPictureForAIRecognition = value;
        updateUserApplicationCloudSettingValue('autoUploadTransactionPictureForAIRecognition', value);
    }

    // Import Transaction Dialog
    function setRememberLastSelectedFileTypeInImportTransactionDialog(value: boolean): void {
        updateApplicationSettingsValue('rememberLastSelectedFileTypeInImportTransactionDialog', value);
        appSettings.value.rememberLastSelectedFileTypeInImportTransactionDialog = value;
        updateUserApplicationCloudSettingValue('rememberLastSelectedFileTypeInImportTransactionDialog', value);

        if (!value) {
            setLastSelectedFileTypeInImportTransactionDialog('');
        }
    }

    function setLastSelectedFileTypeInImportTransactionDialog(value: string): void {
        if (!appSettings.value.rememberLastSelectedFileTypeInImportTransactionDialog) {
            value = '';
        }

        updateApplicationSettingsValue('lastSelectedFileTypeInImportTransactionDialog', value);
        appSettings.value.lastSelectedFileTypeInImportTransactionDialog = value;
        updateUserApplicationCloudSettingValue('lastSelectedFileTypeInImportTransactionDialog', value);
    }

    // Insights Explorer Page
    function setInsightsExplorerDefaultDateRangeType(value: number): void {
        updateApplicationSettingsValue('insightsExplorerDefaultDateRangeType', value);
        appSettings.value.insightsExplorerDefaultDateRangeType = value;
        updateUserApplicationCloudSettingValue('insightsExplorerDefaultDateRangeType', value);
    }

    function setShowTagInInsightsExplorerPage(value: boolean): void {
        updateApplicationSettingsValue('showTagInInsightsExplorerPage', value);
        appSettings.value.showTagInInsightsExplorerPage = value;
        updateUserApplicationCloudSettingValue('showTagInInsightsExplorerPage', value);
    }

    // Account List Page
    function setTotalAmountExcludeAccountIds(value: Record<string, boolean>): void {
        updateApplicationSettingsValue('totalAmountExcludeAccountIds', value);
        appSettings.value.totalAmountExcludeAccountIds = value;
        updateUserApplicationCloudSettingValue('totalAmountExcludeAccountIds', value);
    }

    function setHideCategoriesWithoutAccounts(value: boolean): void {
        updateApplicationSettingsValue('hideCategoriesWithoutAccounts', value);
        appSettings.value.hideCategoriesWithoutAccounts = value;
        updateUserApplicationCloudSettingValue('hideCategoriesWithoutAccounts', value);
    }

    function setDefaultCreditCardAmountDisplayTypeInMobile(value: number): void {
        updateApplicationSettingsValue('defaultCreditCardAmountDisplayTypeInMobile', value);
        appSettings.value.defaultCreditCardAmountDisplayTypeInMobile = value;
        updateUserApplicationCloudSettingValue('defaultCreditCardAmountDisplayTypeInMobile', value);
    }

    function setReconciliationStatementButtonDefaultDateRangeTypeInDesktop(value: number): void {
        updateApplicationSettingsValue('reconciliationStatementButtonDefaultDateRangeTypeInDesktop', value);
        appSettings.value.reconciliationStatementButtonDefaultDateRangeTypeInDesktop = value;
        updateUserApplicationCloudSettingValue('reconciliationStatementButtonDefaultDateRangeTypeInDesktop', value);
    }

    function setReconciliationStatementPageDefaultDateRangeTypeInMobile(value: number): void {
        updateApplicationSettingsValue('reconciliationStatementPageDefaultDateRangeTypeInMobile', value);
        appSettings.value.reconciliationStatementPageDefaultDateRangeTypeInMobile = value;
        updateUserApplicationCloudSettingValue('reconciliationStatementPageDefaultDateRangeTypeInMobile', value);
    }

    // Exchange Rates Data Page
    function setCurrencySortByInExchangeRatesPage(value: number): void {
        updateApplicationSettingsValue('currencySortByInExchangeRatesPage', value);
        appSettings.value.currencySortByInExchangeRatesPage = value;
        updateUserApplicationCloudSettingValue('currencySortByInExchangeRatesPage', value);
    }

    // Browser Cache Management
    function setMapCacheExpiration(value: number): void {
        updateApplicationSettingsValue('mapCacheExpiration', value);
        appSettings.value.mapCacheExpiration = value;
        updateUserApplicationCloudSettingValue('mapCacheExpiration', value);
    }

    function setTransactionPictureCacheExpiration(value: number): void {
        updateApplicationSettingsValue('transactionPictureCacheExpiration', value);
        appSettings.value.transactionPictureCacheExpiration = value;
        updateUserApplicationCloudSettingValue('transactionPictureCacheExpiration', value);
    }

    function setExchangeRatesDataCacheExpiration(value: number): void {
        updateApplicationSettingsValue('exchangeRatesDataCacheExpiration', value);
        appSettings.value.exchangeRatesDataCacheExpiration = value;
        updateUserApplicationCloudSettingValue('exchangeRatesDataCacheExpiration', value);
    }

    // Statistics Settings
    function setStatisticsDefaultChartDataType(value: number): void {
        updateApplicationSettingsSubValue('statistics', 'defaultChartDataType', value);
        appSettings.value.statistics.defaultChartDataType = value;
        updateUserApplicationCloudSettingValue('statistics.defaultChartDataType', value);
    }

    function setStatisticsDefaultTimezoneType(value: number): void {
        updateApplicationSettingsSubValue('statistics', 'defaultTimezoneType', value);
        appSettings.value.statistics.defaultTimezoneType = value;
        updateUserApplicationCloudSettingValue('statistics.defaultTimezoneType', value);
    }

    function setStatisticsDefaultAccountFilter(value: Record<string, boolean>): void {
        updateApplicationSettingsSubValue('statistics', 'defaultAccountFilter', value);
        appSettings.value.statistics.defaultAccountFilter = value;
        updateUserApplicationCloudSettingValue('statistics.defaultAccountFilter', value);
    }

    function setStatisticsDefaultTransactionCategoryFilter(value: Record<string, boolean>): void {
        updateApplicationSettingsSubValue('statistics', 'defaultTransactionCategoryFilter', value);
        appSettings.value.statistics.defaultTransactionCategoryFilter = value;
        updateUserApplicationCloudSettingValue('statistics.defaultTransactionCategoryFilter', value);
    }

    function setStatisticsDefaultKeywordMatchMode(value: number): void {
        updateApplicationSettingsSubValue('statistics', 'defaultKeywordMatchMode', value);
        appSettings.value.statistics.defaultKeywordMatchMode = value;
        updateUserApplicationCloudSettingValue('statistics.defaultKeywordMatchMode', value);
    }

    function setStatisticsSortingType(value: number): void {
        updateApplicationSettingsSubValue('statistics', 'defaultSortingType', value);
        appSettings.value.statistics.defaultSortingType = value;
        updateUserApplicationCloudSettingValue('statistics.defaultSortingType', value);
    }

    function setStatisticsDefaultCategoricalChartType(value: number): void {
        updateApplicationSettingsSubValue('statistics', 'defaultCategoricalChartType', value);
        appSettings.value.statistics.defaultCategoricalChartType = value;
        updateUserApplicationCloudSettingValue('statistics.defaultCategoricalChartType', value);
    }

    function setStatisticsDefaultCategoricalChartDateRange(value: number): void {
        updateApplicationSettingsSubValue('statistics', 'defaultCategoricalChartDataRangeType', value);
        appSettings.value.statistics.defaultCategoricalChartDataRangeType = value;
        updateUserApplicationCloudSettingValue('statistics.defaultCategoricalChartDataRangeType', value);
    }

    function setStatisticsDefaultTrendChartType(value: number): void {
        updateApplicationSettingsSubValue('statistics', 'defaultTrendChartType', value);
        appSettings.value.statistics.defaultTrendChartType = value;
        updateUserApplicationCloudSettingValue('statistics.defaultTrendChartType', value);
    }

    function setStatisticsDefaultTrendChartDateRange(value: number): void {
        updateApplicationSettingsSubValue('statistics', 'defaultTrendChartDataRangeType', value);
        appSettings.value.statistics.defaultTrendChartDataRangeType = value;
        updateUserApplicationCloudSettingValue('statistics.defaultTrendChartDataRangeType', value);
    }

    function setStatisticsDefaultAssetTrendsChartType(value: number): void {
        updateApplicationSettingsSubValue('statistics', 'defaultAssetTrendsChartType', value);
        appSettings.value.statistics.defaultAssetTrendsChartType = value;
        updateUserApplicationCloudSettingValue('statistics.defaultAssetTrendsChartType', value);
    }

    function setStatisticsDefaultAssetTrendsChartDateRange(value: number): void {
        updateApplicationSettingsSubValue('statistics', 'defaultAssetTrendsChartDataRangeType', value);
        appSettings.value.statistics.defaultAssetTrendsChartDataRangeType = value;
        updateUserApplicationCloudSettingValue('statistics.defaultAssetTrendsChartDataRangeType', value);
    }

    function clearAppSettings(): void {
        clearSettings();
        appSettings.value = getApplicationSettings();
    }

    function createApplicationCloudSettings(applicationSettingKeys: string[]): ApplicationCloudSetting[] {
        if (!applicationSettingKeys || applicationSettingKeys.length < 1) {
            return [];
        }

        const settings: ApplicationCloudSetting[] = [];

        for (const settingKey of applicationSettingKeys) {
            const cloudSetting = createUserApplicationCloudSetting(settingKey);

            if (cloudSetting) {
                settings.push(cloudSetting);
            }
        }

        return settings;
    }

    function setApplicationSettingsFromCloudSettings(cloudSettings?: ApplicationCloudSetting[]): void {
        if (!cloudSettings || cloudSettings.length < 1) {
            syncedAppSettings.value = {};
            return;
        }

        syncedAppSettings.value = arrayItemToObjectField(cloudSettings.map(item => item.settingKey), true);

        for (const setting of cloudSettings) {
            if (!setting || !setting.settingKey) {
                continue;
            }

            const settingType = ALL_ALLOWED_CLOUD_SYNC_APP_SETTING_KEY_TYPES[setting.settingKey];

            if (!settingType) {
                logger.warn(`cannot load application cloud setting "${setting.settingKey}", because it is not supported to sync`);
                continue;
            }

            if (settingType === UserApplicationCloudSettingType.String) {
                updateApplicationSettingsValueAndAppSettingsFromCloudSetting(setting.settingKey, setting.settingValue);
            } else if (settingType === UserApplicationCloudSettingType.Number) {
                const value = parseFloat(setting.settingValue);

                if (isNaN(value)) {
                    logger.warn(`cannot load application cloud setting "${setting.settingKey}", because it has invalid number value`);
                    continue;
                }

                updateApplicationSettingsValueAndAppSettingsFromCloudSetting(setting.settingKey, value);
            } else if (settingType === UserApplicationCloudSettingType.Boolean) {
                if (setting.settingValue !== 'true' && setting.settingValue !== 'false') {
                    logger.warn(`cannot load application cloud setting "${setting.settingKey}", because it has invalid boolean value`);
                    continue;
                }

                updateApplicationSettingsValueAndAppSettingsFromCloudSetting(setting.settingKey, setting.settingValue === 'true');
            } else if (settingType === UserApplicationCloudSettingType.StringBooleanMap) {
                try {
                    const map = JSON.parse(setting.settingValue);
                    let isValid = isObject(map);

                    if (isValid) {
                        for (const value of values(map)) {
                            if (!isBoolean(value)) {
                                isValid = false;
                                break;
                            }
                        }
                    }

                    if (!isValid) {
                        logger.warn(`cannot load application cloud setting "${setting.settingKey}", because it has invalid map value`);
                        continue;
                    }

                    updateApplicationSettingsValueAndAppSettingsFromCloudSetting(setting.settingKey, map as Record<string, boolean>);
                } catch (error) {
                    logger.warn(`cannot load application cloud setting "${setting.settingKey}", because cannot parse JSON (${error})`);
                }
            } else {
                logger.warn(`cannot load application cloud setting "${setting.settingKey}", because it has unknown type "${settingType}"`);
            }
        }
    }

    function updateApplicationSyncSettingKeys(settingKeys?: string[]): void {
        if (!settingKeys || settingKeys.length < 1) {
            syncedAppSettings.value = {};
        } else {
            syncedAppSettings.value = arrayItemToObjectField(settingKeys, true);
        }
    }

    function getLocaleDefaultSettingsSnapshot(): LocaleDefaultSettings {
        const snapshot: LocaleDefaultSettings = {
            currency: localeDefaultSettings.value.currency,
            firstDayOfWeek: localeDefaultSettings.value.firstDayOfWeek,
            preferredExpenseAmountColor: localeDefaultSettings.value.preferredExpenseAmountColor,
            preferredIncomeAmountColor: localeDefaultSettings.value.preferredIncomeAmountColor
        };

        return snapshot;
    }

    function updateLocalizedDefaultSettings(newLocaleDefaultSettings: LocaleDefaultSettings | null) {
        if (!newLocaleDefaultSettings) {
            return;
        }

        localeDefaultSettings.value.currency = newLocaleDefaultSettings.currency;
        localeDefaultSettings.value.firstDayOfWeek = newLocaleDefaultSettings.firstDayOfWeek;
        localeDefaultSettings.value.preferredExpenseAmountColor = newLocaleDefaultSettings.preferredExpenseAmountColor;
        localeDefaultSettings.value.preferredIncomeAmountColor = newLocaleDefaultSettings.preferredIncomeAmountColor;
    }

    return {
        // states
        appSettings,
        syncedAppSettings,
        localeDefaultSettings,
        // computed states
        enableApplicationCloudSync,
        accountCategoryDisplayOrders,
        chartColorList,
        // functions
        // -- General Settings
        setTheme,
        setFontSize,
        setTimeZone,
        setAutoUpdateExchangeRatesData,
        setShowAccountBalance,
        setAccountCategoryOrders,
        setChartColors,
        setEnableSwipeBack,
        setEnableAnimate,
        // -- Application Lock
        setEnableApplicationLock,
        setEnableApplicationLockWebAuthn,
        // -- Navigation Bar
        setShowAddTransactionButtonInDesktopNavbar,
        // -- Overview Page
        setDesktopOverviewPageLayout,
        setMobileOverviewPageLayout,
        setShowAmountInHomePage,
        setTimezoneUsedForStatisticsInHomePage,
        setOverviewAccountFilterInHomePage,
        setOverviewTransactionCategoryFilterInHomePage,
        setOverviewTransactionTagFilterInHomePage,
        // -- Transaction List Page
        setItemsCountInTransactionListPage,
        setShowTotalAmountInTransactionListPage,
        setTotalAmountTypeInTransactionListPage,
        setShowTagInTransactionListPage,
        setShowPictureIndicatorInTransactionListPage,
        setDefaultKeywordMatchModeInTransactionListPage,
        // -- Transaction Edit Page
        setQuickSaveButtonStyleInMobileTransactionListPage,
        setQuickAddButtonActionInMobileTransactionEditPage,
        setLastUsedAccountId,
        setAutoSaveTransactionDraft,
        setAutoGetCurrentGeoLocation,
        setShowSelectedTagsOnTopInMobile,
        setAlwaysShowTransactionPicturesInMobileTransactionEditPage,
        setTransactionPictureQuality,
        // -- AI Clipboard Text Recognition
        setAlwaysRequireConfirmationOfClipboardContentBeforeSubmission,
        // -- AI Image Recognition
        setAutoUploadTransactionPictureForAIRecognition,
        // -- Import Transaction Dialog
        setRememberLastSelectedFileTypeInImportTransactionDialog,
        setLastSelectedFileTypeInImportTransactionDialog,
        // -- Insights Explorer Page
        setInsightsExplorerDefaultDateRangeType,
        setShowTagInInsightsExplorerPage,
        // -- Account List Page
        setTotalAmountExcludeAccountIds,
        setHideCategoriesWithoutAccounts,
        setDefaultCreditCardAmountDisplayTypeInMobile,
        setReconciliationStatementButtonDefaultDateRangeTypeInDesktop,
        setReconciliationStatementPageDefaultDateRangeTypeInMobile,
        // -- Exchange Rates Data Page
        setCurrencySortByInExchangeRatesPage,
        // -- Browser Cache Management
        setMapCacheExpiration,
        setTransactionPictureCacheExpiration,
        setExchangeRatesDataCacheExpiration,
        // -- Statistics Settings
        setStatisticsDefaultChartDataType,
        setStatisticsDefaultTimezoneType,
        setStatisticsDefaultAccountFilter,
        setStatisticsDefaultTransactionCategoryFilter,
        setStatisticsDefaultKeywordMatchMode,
        setStatisticsSortingType,
        setStatisticsDefaultCategoricalChartType,
        setStatisticsDefaultCategoricalChartDateRange,
        setStatisticsDefaultTrendChartType,
        setStatisticsDefaultTrendChartDateRange,
        setStatisticsDefaultAssetTrendsChartType,
        setStatisticsDefaultAssetTrendsChartDateRange,
        clearAppSettings,
        createApplicationCloudSettings,
        setApplicationSettingsFromCloudSettings,
        updateApplicationSyncSettingKeys,
        getLocaleDefaultSettingsSnapshot,
        updateLocalizedDefaultSettings
    };
});
