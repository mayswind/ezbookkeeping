<template>
    <v-dialog width="1000" :persistent="loading || submitting || recognizing || isTransactionModified" v-model="showState" @after-enter="onDialogAfterEnter">
        <two-column-dialog-layout :disabled="loading || submitting || recognizing" :loading="loading"
                                  :title="tt(title)" :cancel-button-title="tt(cancelButtonTitle)"
                                  @cancel="cancel">
            <template #after-title>
                <v-btn density="compact" color="default" variant="text" class="ms-2" :icon="true"
                       :aria-label="tt('Edit')" :disabled="loading || submitting || recognizing"
                       v-if="mode === TransactionEditPageMode.View && originalTransactionEditable"
                       @click="edit">
                    <v-icon :icon="mdiPencilOutline" size="22"/>
                    <v-tooltip activator="parent">{{ tt('Edit') }}</v-tooltip>
                </v-btn>
                <v-btn density="compact" color="default" variant="text" class="ms-2" :icon="true"
                       :aria-label="tt('AI Clipboard Text Recognition')" :disabled="loading || submitting || recognizing"
                       v-if="mode !== TransactionEditPageMode.View && type === TransactionEditPageType.Transaction && activeTab === 'basicInfo' && isTransactionFromAITextRecognitionEnabled()"
                       @click="recognizeFromClipboard">
                    <v-icon :icon="mdiMagicStaff" size="20" v-if="!recognizing"/>
                    <v-tooltip activator="parent">{{ tt('AI Clipboard Text Recognition') }}</v-tooltip>
                    <v-progress-circular indeterminate size="22" v-if="recognizing"></v-progress-circular>
                </v-btn>
                <small class="ms-2 text-truncate" v-if="recognizing">{{ tt('AI can make mistakes. Check important info.') }}</small>
            </template>

            <template #toolbar>
                <v-btn density="compact" color="default" variant="text" class="ms-2" :icon="true"
                       :aria-label="tt('More')" :disabled="loading || submitting || recognizing"
                       v-if="mode !== TransactionEditPageMode.View && (activeTab === 'basicInfo' || (activeTab === 'map' && isSupportGetGeoLocationByClick()))">
                    <v-icon :icon="mdiDotsVertical" size="22" />
                    <v-menu activator="parent">
                        <v-list v-if="activeTab === 'basicInfo'">
                            <v-list-item :prepend-icon="mdiSwapHorizontal"
                                         :title="tt('Swap Account')"
                                         v-if="transaction.type === TransactionType.Transfer"
                                         @click="swapTransactionData(true, false)"></v-list-item>
                            <v-list-item :prepend-icon="mdiSwapHorizontal"
                                         :title="tt('Swap Amount')"
                                         v-if="transaction.type === TransactionType.Transfer"
                                         @click="swapTransactionData(false, true)"></v-list-item>
                            <v-list-item :prepend-icon="mdiSwapHorizontal"
                                         :title="tt('Swap Account and Amount')"
                                         v-if="transaction.type === TransactionType.Transfer"
                                         @click="swapTransactionData(true, true)"></v-list-item>
                            <v-divider v-if="transaction.type === TransactionType.Transfer" />
                            <v-list-item :prepend-icon="mdiEyeOutline"
                                         :title="tt('Show Amount')"
                                         v-if="transaction.hideAmount" @click="transaction.hideAmount = false"></v-list-item>
                            <v-list-item :prepend-icon="mdiEyeOffOutline"
                                         :title="tt('Hide Amount')"
                                         v-if="!transaction.hideAmount" @click="transaction.hideAmount = true"></v-list-item>
                        </v-list>
                        <v-list v-if="activeTab === 'map'">
                            <v-list-item key="setGeoLocationByClickMap" value="setGeoLocationByClickMap"
                                         :prepend-icon="mdiMapMarkerOutline"
                                         :disabled="!transaction.geoLocation" v-if="isSupportGetGeoLocationByClick()">
                                <v-list-item-title class="cursor-pointer" @click="setGeoLocationByClickMap = !setGeoLocationByClickMap; geoMenuState = false">
                                    <div class="d-flex align-center">
                                        <span>{{ tt('Click on Map to Set Geographic Location') }}</span>
                                        <v-spacer/>
                                        <v-icon :icon="mdiCheck" v-if="setGeoLocationByClickMap" />
                                    </div>
                                </v-list-item-title>
                            </v-list-item>
                        </v-list>
                    </v-menu>
                </v-btn>
            </template>

            <template #content-left-column>
                <div class="px-4">
                    <v-tabs class="v-tabs-pill" direction="vertical" :class="{ 'readonly': type === TransactionEditPageType.Transaction && mode !== TransactionEditPageMode.Add && mode !== TransactionEditPageMode.Edit }"
                            :disabled="loading || submitting || recognizing" v-model="transaction.type">
                        <v-tab :value="TransactionType.Expense" :disabled="type === TransactionEditPageType.Transaction && mode !== TransactionEditPageMode.Add && mode !== TransactionEditPageMode.Edit && transaction.type !== TransactionType.Expense" v-if="transaction.type !== TransactionType.ModifyBalance">
                            <span>{{ tt('Expense') }}</span>
                        </v-tab>
                        <v-tab :value="TransactionType.Income" :disabled="type === TransactionEditPageType.Transaction && mode !== TransactionEditPageMode.Add && mode !== TransactionEditPageMode.Edit && transaction.type !== TransactionType.Income" v-if="transaction.type !== TransactionType.ModifyBalance">
                            <span>{{ tt('Income') }}</span>
                        </v-tab>
                        <v-tab :value="TransactionType.Transfer" :disabled="type === TransactionEditPageType.Transaction && mode !== TransactionEditPageMode.Add && mode !== TransactionEditPageMode.Edit && transaction.type !== TransactionType.Transfer" v-if="transaction.type !== TransactionType.ModifyBalance">
                            <span>{{ tt('Transfer') }}</span>
                        </v-tab>
                        <v-tab :value="TransactionType.ModifyBalance" v-if="type === TransactionEditPageType.Transaction && transaction.type === TransactionType.ModifyBalance">
                            <span>{{ tt('Modify Balance') }}</span>
                        </v-tab>
                    </v-tabs>
                </div>
                <v-divider class="my-2"/>
                <div class="px-4">
                    <v-tabs direction="vertical" :disabled="loading || submitting || recognizing" v-model="activeTab">
                        <v-tab value="basicInfo">
                            <span>{{ tt('Basic Information') }}</span>
                        </v-tab>
                        <v-tab value="map" :disabled="!transaction.geoLocation" v-if="type === TransactionEditPageType.Transaction && !!getMapProvider()">
                            <span>{{ tt('Location on Map') }}</span>
                        </v-tab>
                        <v-tab value="pictures" :disabled="mode !== TransactionEditPageMode.Add && mode !== TransactionEditPageMode.Edit && (!transaction.pictures || !transaction.pictures.length)" v-if="type === TransactionEditPageType.Transaction && isTransactionPicturesEnabled()">
                            <span>{{ tt('Pictures') }}</span>
                        </v-tab>
                    </v-tabs>
                </div>
            </template>

            <template #content-right-column>
                <v-window class="d-flex flex-grow-1 disable-tab-transition w-100-window-container"
                          v-model="activeTab">
                    <v-window-item value="basicInfo">
                        <v-form class="my-4">
                            <v-row>
                                <v-col cols="12" v-if="type === TransactionEditPageType.Template && transaction instanceof TransactionTemplate">
                                    <v-text-field
                                        type="text"
                                        autocomplete="off"
                                        persistent-placeholder
                                        :disabled="loading || submitting || recognizing"
                                        :label="tt('Template Name')"
                                        :placeholder="tt('Template Name')"
                                        v-model="transaction.name"
                                    />
                                </v-col>
                                <v-col cols="12" :md="transaction.type === TransactionType.Transfer ? 6 : 12" ref="sourceAmountColumn" @keyup.enter="onAmountEnter('source', $event)">
                                    <amount-input class="transaction-edit-amount font-weight-bold"
                                                  :color="sourceAmountColor"
                                                  :currency="sourceAccountCurrency"
                                                  :show-currency="true"
                                                  :readonly="mode === TransactionEditPageMode.View"
                                                  :disabled="loading || submitting || recognizing"
                                                  :persistent-placeholder="true"
                                                  :hide="transaction.hideAmount"
                                                  :label="sourceAmountTitle"
                                                  :placeholder="tt(sourceAmountName)"
                                                  :enable-formula="mode !== TransactionEditPageMode.View"
                                                  v-model="transaction.sourceAmount"/>
                                </v-col>
                                <v-col cols="12" :md="6" v-if="transaction.type === TransactionType.Transfer" ref="destinationAmountColumn" @keyup.enter="onAmountEnter('destination', $event)">
                                    <amount-input class="transaction-edit-amount font-weight-bold" color="primary"
                                                  :currency="destinationAccountCurrency"
                                                  :show-currency="true"
                                                  :readonly="mode === TransactionEditPageMode.View"
                                                  :disabled="loading || submitting || recognizing"
                                                  :persistent-placeholder="true"
                                                  :hide="transaction.hideAmount"
                                                  :label="transferInAmountTitle"
                                                  :placeholder="tt('Transfer In Amount')"
                                                  :enable-formula="mode !== TransactionEditPageMode.View"
                                                  v-model="transaction.destinationAmount"/>
                                </v-col>
                                <v-col cols="12" md="12">
                                    <v-text-field
                                        ref="transactionNameField"
                                        type="text"
                                        autocomplete="off"
                                        persistent-placeholder
                                        :maxlength="TRANSACTION_MAX_NAME_LENGTH"
                                        :readonly="mode === TransactionEditPageMode.View"
                                        :disabled="loading || submitting || recognizing"
                                        :label="tt('Transaction Name')"
                                        :placeholder="tt('Your transaction name (optional)')"
                                        v-model="transaction.transactionName"
                                        @keydown.enter.prevent="onTransactionNameEnter"
                                    />
                                </v-col>
                                <v-col cols="12" md="12" v-if="transaction.type === TransactionType.Expense">
                                    <v-tooltip :disabled="hasVisibleExpenseCategories" :text="hasVisibleExpenseCategories ? '' : tt('No secondary expense categories are available')">
                                        <template v-slot:activator="{ props }">
                                            <div v-bind="props" class="d-block">
                                                <two-column-select ref="categorySelect" primary-key-field="id" primary-value-field="id" primary-title-field="name"
                                                                   primary-icon-field="icon" primary-icon-type-field="iconType" primary-icon-type="category" primary-color-field="color"
                                                                   primary-hidden-field="hidden" primary-sub-items-field="subCategories"
                                                                   secondary-key-field="id" secondary-value-field="id" secondary-title-field="name"
                                                                   secondary-icon-field="icon" secondary-icon-type-field="iconType" secondary-icon-type="category" secondary-color-field="color"
                                                                   secondary-hidden-field="hidden"
                                                                   :readonly="mode === TransactionEditPageMode.View"
                                                                   :disabled="loading || submitting || recognizing || !hasVisibleExpenseCategories"
                                                                   :enable-filter="true" :filter-placeholder="tt('Find category')" :filter-no-items-text="tt('No available category')"
                                                                   :show-selection-primary-text="true"
                                                                   :custom-selection-primary-text="getTransactionPrimaryCategoryName(transaction.expenseCategoryId, allCategories[CategoryType.Expense])"
                                                                   :custom-selection-secondary-text="getTransactionSecondaryCategoryName(transaction.expenseCategoryId, allCategories[CategoryType.Expense])"
                                                                   :label="tt('Category')" :placeholder="tt('Category')"
                                                                   :items="allCategories[CategoryType.Expense] || []"
                                                                   v-model="transaction.expenseCategoryId">
                                                </two-column-select>
                                            </div>
                                        </template>
                                    </v-tooltip>
                                </v-col>
                                <v-col cols="12" md="12" v-if="transaction.type === TransactionType.Income">
                                    <v-tooltip :disabled="hasVisibleIncomeCategories" :text="hasVisibleIncomeCategories ? '' : tt('No secondary income categories are available')">
                                        <template v-slot:activator="{ props }">
                                            <div v-bind="props" class="d-block">
                                                <two-column-select ref="categorySelect" primary-key-field="id" primary-value-field="id" primary-title-field="name"
                                                                   primary-icon-field="icon" primary-icon-type-field="iconType" primary-icon-type="category" primary-color-field="color"
                                                                   primary-hidden-field="hidden" primary-sub-items-field="subCategories"
                                                                   secondary-key-field="id" secondary-value-field="id" secondary-title-field="name"
                                                                   secondary-icon-field="icon" secondary-icon-type-field="iconType" secondary-icon-type="category" secondary-color-field="color"
                                                                   secondary-hidden-field="hidden"
                                                                   :readonly="mode === TransactionEditPageMode.View"
                                                                   :disabled="loading || submitting || recognizing || !hasVisibleIncomeCategories"
                                                                   :enable-filter="true" :filter-placeholder="tt('Find category')" :filter-no-items-text="tt('No available category')"
                                                                   :show-selection-primary-text="true"
                                                                   :custom-selection-primary-text="getTransactionPrimaryCategoryName(transaction.incomeCategoryId, allCategories[CategoryType.Income])"
                                                                   :custom-selection-secondary-text="getTransactionSecondaryCategoryName(transaction.incomeCategoryId, allCategories[CategoryType.Income])"
                                                                   :label="tt('Category')" :placeholder="tt('Category')"
                                                                   :items="allCategories[CategoryType.Income] || []"
                                                                   v-model="transaction.incomeCategoryId">
                                                </two-column-select>
                                            </div>
                                        </template>
                                    </v-tooltip>
                                </v-col>
                                <v-col cols="12" md="12" v-if="transaction.type === TransactionType.Transfer">
                                    <v-tooltip :disabled="hasVisibleTransferCategories" :text="hasVisibleTransferCategories ? '' : tt('No secondary transfer categories are available')">
                                        <template v-slot:activator="{ props }">
                                            <div v-bind="props" class="d-block">
                                                <two-column-select ref="categorySelect" primary-key-field="id" primary-value-field="id" primary-title-field="name"
                                                                   primary-icon-field="icon" primary-icon-type-field="iconType" primary-icon-type="category" primary-color-field="color"
                                                                   primary-hidden-field="hidden" primary-sub-items-field="subCategories"
                                                                   secondary-key-field="id" secondary-value-field="id" secondary-title-field="name"
                                                                   secondary-icon-field="icon" secondary-icon-type-field="iconType" secondary-icon-type="category" secondary-color-field="color"
                                                                   secondary-hidden-field="hidden"
                                                                   :readonly="mode === TransactionEditPageMode.View"
                                                                   :disabled="loading || submitting || recognizing || !hasVisibleTransferCategories"
                                                                   :enable-filter="true" :filter-placeholder="tt('Find category')" :filter-no-items-text="tt('No available category')"
                                                                   :show-selection-primary-text="true"
                                                                   :custom-selection-primary-text="getTransactionPrimaryCategoryName(transaction.transferCategoryId, allCategories[CategoryType.Transfer])"
                                                                   :custom-selection-secondary-text="getTransactionSecondaryCategoryName(transaction.transferCategoryId, allCategories[CategoryType.Transfer])"
                                                                   :label="tt('Category')" :placeholder="tt('Category')"
                                                                   :items="allCategories[CategoryType.Transfer] || []"
                                                                   v-model="transaction.transferCategoryId">
                                                </two-column-select>
                                            </div>
                                        </template>
                                    </v-tooltip>
                                </v-col>
                                <v-col cols="12" :md="transaction.type === TransactionType.Transfer ? 6 : 12">
                                    <v-tooltip :disabled="!!allVisibleAccounts.length" :text="allVisibleAccounts.length ? '' : tt('No available account')">
                                        <template v-slot:activator="{ props }">
                                            <div v-bind="props" class="d-block">
                                                <grouped-account-select
                                                    :readonly="mode === TransactionEditPageMode.View"
                                                    :disabled="loading || submitting || recognizing || !allVisibleAccounts.length || (mode === TransactionEditPageMode.Edit && transaction.type === TransactionType.ModifyBalance)"
                                                    :no-data-text="tt('No available account')"
                                                    :label="tt(sourceAccountTitle)"
                                                    :placeholder="tt(sourceAccountTitle)"
                                                    :items="allVisibleCategorizedAccounts"
                                                    v-model="transaction.sourceAccountId">
                                                </grouped-account-select>
                                            </div>
                                        </template>
                                    </v-tooltip>
                                </v-col>
                                <v-col cols="12" md="6" v-if="transaction.type === TransactionType.Transfer">
                                    <v-tooltip :disabled="!!allVisibleAccounts.length" :text="allVisibleAccounts.length ? '' : tt('No available account')">
                                        <template v-slot:activator="{ props }">
                                            <div v-bind="props" class="d-block">
                                                <grouped-account-select
                                                    :readonly="mode === TransactionEditPageMode.View"
                                                    :disabled="loading || submitting || recognizing || !allVisibleAccounts.length"
                                                    :no-data-text="tt('No available account')"
                                                    :label="tt('Destination Account')"
                                                    :placeholder="tt('Destination Account')"
                                                    :items="allVisibleCategorizedAccounts"
                                                    v-model="transaction.destinationAccountId">
                                                </grouped-account-select>
                                            </div>
                                        </template>
                                    </v-tooltip>
                                </v-col>
                                <v-col cols="12" md="6" v-if="type === TransactionEditPageType.Transaction">
                                    <date-time-select
                                        :readonly="mode === TransactionEditPageMode.View"
                                        :disabled="loading || submitting || recognizing || (mode === TransactionEditPageMode.Edit && transaction.type === TransactionType.ModifyBalance)"
                                        :label="tt('Transaction Time')"
                                        :timezone-utc-offset="transaction.utcOffset"
                                        :model-value="transaction.time"
                                        @update:model-value="updateTransactionTime"
                                        @error="onShowDateTimeError" />
                                </v-col>
                                <v-col cols="12" md="6" v-if="type === TransactionEditPageType.Template && transaction instanceof TransactionTemplate && transaction.templateType === TemplateType.Schedule.type">
                                    <schedule-frequency-select
                                        :readonly="mode === TransactionEditPageMode.View"
                                        :disabled="loading || submitting || recognizing"
                                        :label="tt('Scheduled Transaction Frequency')"
                                        v-model:type="transaction.scheduledFrequencyType"
                                        v-model="transaction.scheduledFrequency" />
                                </v-col>
                                <v-col cols="12" md="6" v-if="type === TransactionEditPageType.Template && transaction instanceof TransactionTemplate && transaction.templateType === TemplateType.Schedule.type">
                                    <date-select
                                        :readonly="mode === TransactionEditPageMode.View"
                                        :disabled="loading || submitting || recognizing"
                                        :clearable="true"
                                        :label="tt('Start Date')"
                                        :no-data-text="tt('No limit')"
                                        v-model="transaction.scheduledStartDate" />
                                </v-col>
                                <v-col cols="12" md="6" v-if="type === TransactionEditPageType.Template && transaction instanceof TransactionTemplate && transaction.templateType === TemplateType.Schedule.type">
                                    <date-select
                                        :readonly="mode === TransactionEditPageMode.View"
                                        :disabled="loading || submitting || recognizing"
                                        :clearable="true"
                                        :label="tt('End Date')"
                                        :no-data-text="tt('No limit')"
                                        v-model="transaction.scheduledEndDate" />
                                </v-col>
                                <v-col cols="12" md="12" v-if="type === TransactionEditPageType.Transaction">
                                    <v-select
                                        persistent-placeholder
                                        :readonly="mode === TransactionEditPageMode.View"
                                        :disabled="loading || submitting || recognizing"
                                        :label="tt('Geographic Location')"
                                        v-model="transaction"
                                        v-model:menu="geoMenuState"
                                    >
                                        <template #selection>
                                            <span class="cursor-pointer" v-if="transaction.geoLocation">{{ `(${formatCoordinate(transaction.geoLocation)})` }}</span>
                                            <span class="cursor-pointer" v-else-if="!transaction.geoLocation">{{ geoLocationStatusInfo }}</span>
                                        </template>

                                        <template #no-data>
                                            <v-list class="py-0" @keydown.up.stop @keydown.down.stop>
                                                <v-list-item class="text-body-medium" v-if="mode !== TransactionEditPageMode.View" @click="updateGeoLocation(true)">{{ tt('Update Geographic Location') }}</v-list-item>
                                                <v-list-item class="text-body-medium" v-if="mode !== TransactionEditPageMode.View" @click="clearGeoLocation">{{ tt('Clear Geographic Location') }}</v-list-item>
                                            </v-list>
                                        </template>
                                    </v-select>
                                </v-col>
                                <v-col cols="12" md="12">
                                    <transaction-tag-auto-complete
                                        :readonly="mode === TransactionEditPageMode.View"
                                        :disabled="loading || submitting || recognizing"
                                        :show-label="true"
                                        :allow-add-new-tag="true"
                                        v-model="transaction.tagIds"
                                        @tag:saving="onSavingTag"
                                    />
                                </v-col>
                                <v-col cols="12" md="12" class="pt-0">
                                    <v-btn variant="text" color="default" class="ms-n3"
                                           :append-icon="showMoreOptions ? mdiChevronUp : mdiChevronDown"
                                           @click="showMoreOptions = !showMoreOptions">
                                        {{ tt('More Options') }}
                                    </v-btn>
                                </v-col>
                                <template v-if="showMoreOptions">
                                    <v-col cols="12" md="12" v-if="type === TransactionEditPageType.Transaction || (type === TransactionEditPageType.Template && transaction instanceof TransactionTemplate && transaction.templateType === TemplateType.Schedule.type)">
                                        <v-autocomplete
                                            class="transaction-edit-timezone"
                                            item-title="displayNameWithUtcOffset"
                                            item-value="name"
                                            auto-select-first
                                            persistent-placeholder
                                            :readonly="mode === TransactionEditPageMode.View"
                                            :disabled="loading || submitting || recognizing || (mode === TransactionEditPageMode.Edit && transaction.type === TransactionType.ModifyBalance)"
                                            :label="tt('Transaction Timezone')"
                                            :placeholder="!transaction.timeZone && transaction.timeZone !== '' ? `(${transactionDisplayTimezone}) ${type === TransactionEditPageType.Transaction ? transactionTimezoneTimeDifference : ''}` : tt('Timezone')"
                                            :items="allTimezones"
                                            :no-data-text="tt('No results')"
                                            :model-value="transaction.timeZone"
                                            @update:model-value="updateTransactionTimezone"
                                        />
                                    </v-col>
                                    <v-col cols="12" md="12">
                                        <v-textarea
                                            type="text"
                                            autocomplete="off"
                                            persistent-placeholder
                                            rows="3"
                                            :readonly="mode === TransactionEditPageMode.View"
                                            :disabled="loading || submitting || recognizing"
                                            :label="transactionDescriptionTitle"
                                            :placeholder="tt('Your transaction description (optional)')"
                                            v-model="transaction.comment"
                                        />
                                    </v-col>
                                </template>
                            </v-row>
                        </v-form>
                    </v-window-item>
                    <v-window-item value="map">
                        <map-view ref="map" map-class="transaction-edit-map-view mb-3 mb-sm-0"
                                  :enable-zoom-control="true" :geo-location="transaction.geoLocation"
                                  @click="updateSpecifiedGeoLocation">
                            <template #error-title="{ mapSupported, mapDependencyLoaded }">
                                <span class="text-body-large" v-if="!mapSupported"><b>{{ tt('Unsupported Map Provider') }}</b></span>
                                <span class="text-body-large" v-else-if="!mapDependencyLoaded"><b>{{ tt('Cannot Initialize Map') }}</b></span>
                            </template>
                            <template #error-content>
                                <span class="text-body-large">
                                    {{ tt('Please refresh the page and try again. If the error persists, ensure that the server\'s map settings are correctly configured.') }}
                                </span>
                            </template>
                        </map-view>
                    </v-window-item>
                    <v-window-item value="pictures">
                        <v-row class="transaction-pictures align-content-start ma-0 pt-3" :class="{ 'readonly': submitting || uploadingPicture || removingPictureId }">
                            <v-col :key="picIdx" cols="6" md="3" v-for="(pictureInfo, picIdx) in transaction.pictures">
                                <v-avatar rounded="lg" variant="tonal" size="160"
                                          class="cursor-pointer transaction-picture"
                                          color="rgba(0,0,0,0)" @click="viewOrRemovePicture(pictureInfo)">
                                    <v-img :src="getTransactionPictureUrl(pictureInfo)">
                                        <template #placeholder>
                                            <div class="d-flex align-center justify-center bg-light-primary">
                                                <v-progress-circular color="grey-500" indeterminate size="48"></v-progress-circular>
                                            </div>
                                        </template>
                                        <template #error>
                                            <div class="d-flex align-center justify-center bg-light-primary">
                                                <span class="text-body-large">{{ tt('Failed to load image, please check whether the config "domain" and "root_url" are set correctly.') }}</span>
                                            </div>
                                        </template>
                                    </v-img>
                                    <div class="picture-control-icon" :class="{ 'show-control-icon': pictureInfo.pictureId === removingPictureId }">
                                        <v-icon size="64" :icon="mdiTrashCanOutline" :aria-label="tt('Remove Picture')" v-if="(mode === TransactionEditPageMode.Add || mode === TransactionEditPageMode.Edit) && pictureInfo.pictureId !== removingPictureId"/>
                                        <v-progress-circular color="grey-500" indeterminate size="48" v-if="(mode === TransactionEditPageMode.Add || mode === TransactionEditPageMode.Edit) && pictureInfo.pictureId === removingPictureId"></v-progress-circular>
                                        <v-icon size="64" :icon="mdiFullscreen" :aria-label="tt('View')" v-if="mode !== TransactionEditPageMode.Add && mode !== TransactionEditPageMode.Edit"/>
                                    </div>
                                </v-avatar>
                            </v-col>
                            <v-col cols="6" md="3" v-if="canAddTransactionPicture">
                                <v-avatar rounded="lg" variant="tonal" size="160"
                                          class="transaction-picture transaction-picture-add"
                                          :class="{ 'enabled': !submitting, 'cursor-pointer': !submitting }"
                                          color="rgba(0,0,0,0)" @click="showOpenPictureDialog">
                                    <v-tooltip activator="parent" v-if="!submitting">{{ tt('Add Picture') }}</v-tooltip>
                                    <v-icon class="transaction-picture-add-icon" size="56" :aria-label="tt('Add Picture')" :icon="mdiImagePlusOutline" v-if="!uploadingPicture"/>
                                    <v-progress-circular color="grey-500" indeterminate size="48" v-if="uploadingPicture"></v-progress-circular>
                                </v-avatar>
                            </v-col>
                        </v-row>
                    </v-window-item>
                </v-window>
            </template>

            <template #footer>
                <v-btn color="error" variant="tonal" :disabled="loading || submitting || recognizing"
                       v-if="mode === TransactionEditPageMode.View && originalTransactionEditable" @click="remove">
                    {{ tt('Delete') }}
                    <v-progress-circular indeterminate size="22" class="ms-2" v-if="submitting"></v-progress-circular>
                </v-btn>
                <v-spacer/>
                <v-tooltip :disabled="!inputIsEmpty" :text="inputEmptyProblemMessage ? tt(inputEmptyProblemMessage) : ''">
                    <template v-slot:activator="{ props }">
                        <div v-bind="props" class="d-inline-block">
                            <v-btn-group density="comfortable" v-if="mode === TransactionEditPageMode.Add || mode === TransactionEditPageMode.Edit">
                                <v-btn color="primary" :disabled="inputIsEmpty || loading || submitting || recognizing" @click="save(AfterSaveAction.GoBack)">
                                    {{ tt(saveButtonTitle) }}
                                    <v-progress-circular indeterminate size="22" class="ms-2" v-if="submitting"></v-progress-circular>
                                </v-btn>
                                <v-btn color="primary" density="compact"
                                       :aria-label="tt('More')" :disabled="inputIsEmpty || loading || submitting || recognizing" :icon="true"
                                       v-if="type === TransactionEditPageType.Transaction && mode === TransactionEditPageMode.Add">
                                    <v-icon :icon="mdiMenuDown" size="24" />
                                    <v-menu activator="parent">
                                        <v-list>
                                            <v-list-item :title="tt(TransactionQuickAddButtonActionType.SaveAndAddNewTransaction.name)"
                                                         @click="save(AfterSaveAction.StayWithNewTransaction)"></v-list-item>
                                            <v-list-item :title="tt(TransactionQuickAddButtonActionType.SaveAndKeepCurrentData.name)"
                                                         @click="save(AfterSaveAction.StayWithCurrentTransaction)"></v-list-item>
                                        </v-list>
                                    </v-menu>
                                </v-btn>
                            </v-btn-group>
                        </div>
                    </template>
                </v-tooltip>
                <v-btn-group variant="tonal" density="comfortable"
                             v-if="mode === TransactionEditPageMode.View && transaction.type !== TransactionType.ModifyBalance">
                    <v-btn :disabled="loading || submitting || recognizing"
                           @click="duplicate(false, false)">{{ tt('Duplicate') }}</v-btn>
                    <v-btn density="compact" :aria-label="tt('More')" :disabled="loading || submitting || recognizing" :icon="true">
                        <v-icon :icon="mdiMenuDown" size="24" />
                        <v-menu activator="parent">
                            <v-list>
                                <v-list-item :title="tt('Duplicate (With Time)')"
                                             @click="duplicate(true, false)"></v-list-item>
                                <v-list-item :title="tt('Duplicate (With Geographic Location)')"
                                             @click="duplicate(false, true)"
                                             v-if="transaction.geoLocation"></v-list-item>
                                <v-list-item :title="tt('Duplicate (With Time and Geographic Location)')"
                                             @click="duplicate(true, true)"
                                             v-if="transaction.geoLocation"></v-list-item>
                            </v-list>
                        </v-menu>
                    </v-btn>
                </v-btn-group>
            </template>
        </two-column-dialog-layout>
    </v-dialog>

    <v-dialog width="600" v-model="showPasteTextDialog">
        <one-column-dialog-layout content-class="pa-0" :disabled="recognizing"
                                  :title="tt('AI Clipboard Text Recognition')" :cancel-button-title="tt('Cancel')"
                                  @cancel="showPasteTextDialog = false; pastedText = '';">
            <template #toolbar>
                <v-btn class="me-2" density="comfortable" variant="outlined"
                       :disabled="!pastedText || !pastedText.trim() || recognizing"
                       @click="showPasteTextDialog = false; recognizeText(pastedText);">{{ tt('Recognize') }}</v-btn>
            </template>

            <template #content>
                <v-textarea no-resize persistent-placeholder
                            class="w-100 h-100 ps-4 always-cursor-text"
                            rows="10" autocomplete="off" density="compact" variant="plain" :rounded="false"
                            :disabled="recognizing"
                            :placeholder="tt('Click here to paste a transaction description')"
                            v-model="pastedText"></v-textarea>
            </template>
        </one-column-dialog-layout>
    </v-dialog>

    <confirm-dialog ref="confirmDialog"/>
    <input ref="pictureInput" type="file" style="display: none" :accept="SUPPORTED_IMAGE_EXTENSIONS" @change="onUploadPicture($event)" />
</template>

<script setup lang="ts">
import MapView from '@/components/common/MapView.vue';
import ConfirmDialog from '@/components/desktop/ConfirmDialog.vue';
import GroupedAccountSelect from '@/components/desktop/GroupedAccountSelect.vue';

import { ref, computed, useTemplateRef, watch, nextTick } from 'vue';

import { useI18n } from '@/locales/helpers.ts';
import {
    TransactionEditPageMode,
    TransactionEditPageType,
    GeoLocationStatus,
    AfterSaveAction,
    useTransactionEditPageBase
} from '@/views/base/transactions/TransactionEditPageBase.ts';

import { useSettingsStore } from '@/stores/setting.ts';
import { useUserStore } from '@/stores/user.ts';
import { useAccountsStore } from '@/stores/account.ts';
import { useTransactionCategoriesStore } from '@/stores/transactionCategory.ts';
import { useTransactionTagsStore } from '@/stores/transactionTag.ts';
import { useTransactionsStore } from '@/stores/transaction.ts';
import { useTransactionTemplatesStore } from '@/stores/transactionTemplate.ts';
import { useDesktopPageStore } from '@/stores/desktopPage.ts';

import type { Coordinate } from '@/core/coordinate.ts';
import { CategoryType } from '@/core/category.ts';
import { TransactionType, TransactionEditScopeType, TransactionQuickAddButtonActionType } from '@/core/transaction.ts';
import { TemplateType, ScheduledTemplateFrequencyType } from '@/core/template.ts';
import { KnownFileType } from '@/core/file.ts';

import { KnownErrorCode } from '@/consts/api.ts';
import { SUPPORTED_IMAGE_EXTENSIONS } from '@/consts/file.ts';
import { TRANSACTION_MAX_NAME_LENGTH } from '@/consts/transaction.ts';

import { TransactionTemplate } from '@/models/transaction_template.ts';
import type { TransactionPictureInfoBasicResponse } from '@/models/transaction_picture_info.ts';
import { Transaction } from '@/models/transaction.ts';

import { isDefined, isEquals } from '@/lib/common.ts';
import {
    getTimezoneOffsetMinutes,
    getCurrentUnixTime
} from '@/lib/datetime.ts';
import { generateRandomUUID } from '@/lib/misc.ts';
import { getLastUsedAccountIds, setLastUsedAccountIds } from '@/lib/last_used_accounts.ts';
import {
    getTransactionPrimaryCategoryName,
    getTransactionSecondaryCategoryName
} from '@/lib/category.ts';
import { type SetTransactionOptions } from '@/lib/transaction.ts';
import {
    isTransactionFromAITextRecognitionEnabled,
    isTransactionPicturesEnabled,
    getMapProvider
} from '@/lib/server_settings.ts';
import {
    isSupportGetGeoLocationByClick
} from '@/lib/map/index.ts';
import { compressJpgImageByQuality } from '@/lib/ui/common.ts';
import logger from '@/lib/logger.ts';

import {
    mdiMagicStaff,
    mdiDotsVertical,
    mdiPencilOutline,
    mdiEyeOffOutline,
    mdiEyeOutline,
    mdiSwapHorizontal,
    mdiMapMarkerOutline,
    mdiCheck,
    mdiMenuDown,
    mdiChevronDown,
    mdiChevronUp,
    mdiImagePlusOutline,
    mdiTrashCanOutline,
    mdiFullscreen
} from '@mdi/js';

export interface TransactionEditOptions extends SetTransactionOptions {
    id?: string;
    templateType?: number;
    template?: TransactionTemplate;
    currentTransaction?: Transaction;
    currentTemplate?: TransactionTemplate;
    autoUploadPicture?: File;
    autoRecognizeClipboardText?: string;
    noTransactionDraft?: boolean;
}

interface TransactionEditResponse {
    message: string;
}

type MapViewType = InstanceType<typeof MapView>;
type ConfirmDialogType = InstanceType<typeof ConfirmDialog>;

const props = defineProps<{
    type: TransactionEditPageType;
    persistent?: boolean;
    show?: boolean;
}>();

const { tt, formatCoordinate } = useI18n();

const {
    mode,
    isSupportGeoLocation,
    editId,
    addByTemplateId,
    duplicateFromId,
    clientSessionId,
    loading,
    recognizing,
    submitting,
    submitted,
    uploadingPicture,
    geoLocationStatus,
    setGeoLocationByClickMap,
    transaction,
    defaultCurrency,
    imageUploadQualityType,
    allTimezones,
    currentTimezoneOffsetMinutes,
    allVisibleAccounts,
    allVisibleCategorizedAccounts,
    allCategories,
    firstVisibleAccountId,
    hasVisibleExpenseCategories,
    hasVisibleIncomeCategories,
    hasVisibleTransferCategories,
    canAddTransactionPicture,
    title,
    saveButtonTitle,
    cancelButtonTitle,
    sourceAmountName,
    sourceAmountTitle,
    sourceAccountTitle,
    transferInAmountTitle,
    sourceAccountCurrency,
    destinationAccountCurrency,
    transactionDisplayTimezone,
    transactionTimezoneTimeDifference,
    geoLocationStatusInfo,
    transactionDescriptionTitle,
    inputEmptyProblemMessage,
    inputIsEmpty,
    createNewTransactionModel,
    setTransactionModel,
    updateTransactionModelFromRecognizedResponse,
    updateTransactionModelByAfterSaveAction,
    updateTransactionTime,
    updateTransactionTimezone,
    swapTransactionData,
    getTransactionPictureUrl
} = useTransactionEditPageBase(props.type);

const settingsStore = useSettingsStore();
const userStore = useUserStore();
const accountsStore = useAccountsStore();
const transactionCategoriesStore = useTransactionCategoriesStore();
const transactionTagsStore = useTransactionTagsStore();
const transactionsStore = useTransactionsStore();
const transactionTemplatesStore = useTransactionTemplatesStore();
const desktopPageStore = useDesktopPageStore();

const map = useTemplateRef<MapViewType>('map');
const confirmDialog = useTemplateRef<ConfirmDialogType>('confirmDialog');
const pictureInput = useTemplateRef<HTMLInputElement>('pictureInput');
const sourceAmountColumn = useTemplateRef<{ $el?: Element }>('sourceAmountColumn');
const destinationAmountColumn = useTemplateRef<{ $el?: Element }>('destinationAmountColumn');
const transactionNameField = useTemplateRef<{ $el?: Element }>('transactionNameField');
const categorySelect = useTemplateRef<{ open: () => void }>('categorySelect');

let resolveFunc: ((response?: TransactionEditResponse) => void) | null = null;
let rejectFunc: ((reason?: unknown) => void) | null = null;

const showState = ref<boolean>(false);
const showPasteTextDialog = ref<boolean>(false);
const activeTab = ref<string>('basicInfo');
const initTransaction = ref<Transaction | null>(null);
const initTemplate = ref<TransactionTemplate | null>(null);
const originalTransactionEditable = ref<boolean>(false);
const noTransactionDraft = ref<boolean>(false);
const geoMenuState = ref<boolean>(false);
const removingPictureId = ref<string>('');
const pastedText = ref<string>('');
const showMoreOptions = ref<boolean>(false);

// Entry flow when adding a new transaction: amount (and transfer in amount) -> name -> category
const dialogEntered = ref<boolean>(false);
const pendingAutoFocusAmount = ref<boolean>(false);

// The accounts that were pre-selected (last used accounts or defaults) for the current new transaction,
// so we can tell whether the user has picked something else since
const autoAppliedAccounts = ref<{ sourceAccountId: string; destinationAccountId: string } | null>(null);

const initOptions = ref<TransactionEditOptions | undefined>(undefined);

const sourceAmountColor = computed<string | undefined>(() => {
    if (transaction.value.type === TransactionType.Expense) {
        return 'expense';
    } else if (transaction.value.type === TransactionType.Income) {
        return 'income';
    } else if (transaction.value.type === TransactionType.Transfer) {
        return 'primary';
    }

    return undefined;
});

const isTransactionModified = computed<boolean>(() => {
    if (mode.value === TransactionEditPageMode.Add) {
        if (props.type === TransactionEditPageType.Transaction) {
            return transactionsStore.isTransactionDraftModified(transaction.value, initOptions.value?.amount, initOptions.value?.categoryId, initOptions.value?.accountId || autoAppliedAccounts.value?.sourceAccountId, initOptions.value?.tagIds, firstVisibleAccountId.value, autoAppliedAccounts.value?.destinationAccountId);
        } else if (props.type === TransactionEditPageType.Template && transaction.value instanceof TransactionTemplate) {
            const template = transaction.value as TransactionTemplate;
            return !!initTemplate.value && !isEquals(template.toTemplateCreateRequest(clientSessionId.value), initTemplate.value.toTemplateCreateRequest(clientSessionId.value));
        } else {
            return true;
        }
    } else if (mode.value === TransactionEditPageMode.Edit) {
        if (props.type === TransactionEditPageType.Transaction) {
            return !!initTransaction.value && !isEquals(transaction.value.toModifyRequest(), initTransaction.value.toModifyRequest());
        } else if (props.type === TransactionEditPageType.Template && transaction.value instanceof TransactionTemplate) {
            const template = transaction.value as TransactionTemplate;
            return !!initTemplate.value && !isEquals(template.toTemplateModifyRequest(), initTemplate.value.toTemplateModifyRequest());
        } else {
            return true;
        }
    } else {
        return false;
    }
});

const isNewTransactionEntry = computed<boolean>(() => props.type === TransactionEditPageType.Transaction && mode.value === TransactionEditPageMode.Add);

// "More Options" (timezone and description) stays folded unless it already holds something worth seeing
function updateMoreOptionsExpansion(): void {
    const hasDescription = !!transaction.value.comment;
    const hasCustomTimezone = props.type === TransactionEditPageType.Transaction && transaction.value.utcOffset !== currentTimezoneOffsetMinutes.value;

    showMoreOptions.value = hasDescription || hasCustomTimezone;
}

function isVisibleAccountId(accountId: string): boolean {
    return allVisibleAccounts.value.some(account => account.id === accountId);
}

function applyLastUsedAccounts(): void {
    const lastUsed = getLastUsedAccountIds(transaction.value.type);

    if (lastUsed.sourceAccountId && isVisibleAccountId(lastUsed.sourceAccountId)) {
        transaction.value.sourceAccountId = lastUsed.sourceAccountId;
    }

    if (lastUsed.destinationAccountId && isVisibleAccountId(lastUsed.destinationAccountId)) {
        transaction.value.destinationAccountId = lastUsed.destinationAccountId;
    }

    autoAppliedAccounts.value = {
        sourceAccountId: transaction.value.sourceAccountId,
        destinationAccountId: transaction.value.destinationAccountId
    };
}

function getInputElement(target: { $el?: Element } | null): HTMLInputElement | null {
    return target?.$el?.querySelector('input') ?? null;
}

function focusInput(target: { $el?: Element } | null): void {
    const input = getInputElement(target);

    if (input) {
        input.focus();
        input.select();
    }
}

function tryAutoFocusAmount(): void {
    if (!pendingAutoFocusAmount.value || !dialogEntered.value || loading.value || !isNewTransactionEntry.value) {
        return;
    }

    pendingAutoFocusAmount.value = false;
    nextTick(() => focusInput(sourceAmountColumn.value));
}

function onDialogAfterEnter(): void {
    dialogEntered.value = true;
    tryAutoFocusAmount();
}

function onAmountEnter(which: 'source' | 'destination', event: KeyboardEvent): void {
    // Enter inside the formula editor is handled by the amount input itself
    if (!isNewTransactionEntry.value || (event.target as HTMLElement | null)?.tagName !== 'INPUT') {
        return;
    }

    if (which === 'source' && transaction.value.type === TransactionType.Transfer) {
        focusInput(destinationAmountColumn.value);
    } else {
        focusInput(transactionNameField.value);
    }
}

function onTransactionNameEnter(): void {
    if (!isNewTransactionEntry.value) {
        return;
    }

    categorySelect.value?.open();
}

// While nothing has been picked by hand, follow the last used accounts of the transaction type being entered
watch(() => transaction.value.type, () => {
    if (!autoAppliedAccounts.value || loading.value || !isNewTransactionEntry.value) {
        return;
    }

    if (transaction.value.sourceAccountId !== autoAppliedAccounts.value.sourceAccountId || transaction.value.destinationAccountId !== autoAppliedAccounts.value.destinationAccountId) {
        return;
    }

    applyLastUsedAccounts();
});

function open(options: TransactionEditOptions): Promise<TransactionEditResponse | undefined> {
    addByTemplateId.value = null;
    duplicateFromId.value = null;
    showState.value = true;
    activeTab.value = 'basicInfo';
    loading.value = true;
    submitting.value = false;
    submitted.value = false;
    geoLocationStatus.value = null;
    setGeoLocationByClickMap.value = false;
    originalTransactionEditable.value = false;
    noTransactionDraft.value = options.noTransactionDraft || false;
    dialogEntered.value = false;
    pendingAutoFocusAmount.value = false;
    autoAppliedAccounts.value = null;
    showMoreOptions.value = false;
    let loadedFromTemplateOrDraft = false;

    initOptions.value = options;

    const newTransaction = createNewTransactionModel(options.type);
    setTransactionModel(newTransaction, options, true);
    initTransaction.value = Transaction.of(transaction.value);

    const promises: Promise<unknown>[] = [
        accountsStore.loadAllAccounts({ force: false }),
        transactionCategoriesStore.loadAllCategories({ force: false }),
        transactionTagsStore.loadAllTags({ force: false })
    ];

    if (props.type === TransactionEditPageType.Transaction) {
        if (options && options.id) {
            if (options.currentTransaction) {
                setTransactionModel(options.currentTransaction, options, true);
            }

            mode.value = TransactionEditPageMode.View;
            editId.value = options.id;

            promises.push(transactionsStore.getTransaction({ transactionId: editId.value }));
        } else {
            mode.value = TransactionEditPageMode.Add;
            editId.value = null;

            if (options.template) {
                setTransactionModel(options.template, options, false);
                initTransaction.value = Transaction.of(transaction.value);
                addByTemplateId.value = options.template.id;
                loadedFromTemplateOrDraft = true;
            } else if (!options.noTransactionDraft && (settingsStore.appSettings.autoSaveTransactionDraft === 'enabled' || settingsStore.appSettings.autoSaveTransactionDraft === 'confirmation') && transactionsStore.transactionDraft) {
                setTransactionModel(Transaction.ofDraft(transactionsStore.transactionDraft), options, false);
                loadedFromTemplateOrDraft = true;
            }

            if (settingsStore.appSettings.autoGetCurrentGeoLocation
                && !geoLocationStatus.value && !transaction.value.geoLocation) {
                updateGeoLocation(false);
            }
        }
    } else if (props.type === TransactionEditPageType.Template) {
        initTemplate.value = TransactionTemplate.createNewTransactionTemplate(transaction.value);
        initTemplate.value.name = '';

        if (options && options.templateType) {
            initTemplate.value.templateType = options.templateType;
        }

        if (initTemplate.value.templateType === TemplateType.Schedule.type) {
            initTemplate.value.scheduledFrequencyType = ScheduledTemplateFrequencyType.Disabled.type;
            initTemplate.value.scheduledFrequency = '';
        }

        transaction.value = TransactionTemplate.ofTemplate(initTemplate.value);

        if (options && options.id) {
            if (options.currentTemplate) {
                setTransactionModel(options.currentTemplate, options, false);
                (transaction.value as TransactionTemplate).fillFrom(options.currentTemplate);
            }

            mode.value = TransactionEditPageMode.Edit;
            editId.value = options.id;
            transaction.value.id = options.id;

            promises.push(transactionTemplatesStore.getTemplate({ templateId: editId.value }));
        } else {
            mode.value = TransactionEditPageMode.Add;
            editId.value = null;
            transaction.value.id = '';
        }
    }

    if (options.type &&
        options.type >= TransactionType.Income &&
        options.type <= TransactionType.Transfer) {
        transaction.value.type = options.type;
    }

    if (mode.value === TransactionEditPageMode.Add) {
        clientSessionId.value = generateRandomUUID();
    }

    Promise.all(promises).then(function (responses) {
        if (editId.value && !responses[3]) {
            if (rejectFunc) {
                if (props.type === TransactionEditPageType.Transaction) {
                    rejectFunc('Unable to retrieve transaction');
                } else if (props.type === TransactionEditPageType.Template) {
                    rejectFunc('Unable to retrieve template');
                }
            }

            return;
        }

        if (props.type === TransactionEditPageType.Transaction && options && options.id && responses[3] && responses[3] instanceof Transaction) {
            const transaction: Transaction = responses[3];
            setTransactionModel(transaction, options, true);
            initTransaction.value = Transaction.of(transaction);
            originalTransactionEditable.value = transaction.editable;
        } else if (props.type === TransactionEditPageType.Template && options && options.id && responses[3] && responses[3] instanceof TransactionTemplate) {
            const template: TransactionTemplate = responses[3];
            setTransactionModel(template, options, false);

            if (!(transaction.value instanceof TransactionTemplate)) {
                transaction.value = TransactionTemplate.createNewTransactionTemplate(transaction.value);
            }

            (transaction.value as TransactionTemplate).fillFrom(template);
            initTemplate.value = TransactionTemplate.ofTemplate(template);
        } else {
            setTransactionModel(null, options, true);

            if (props.type === TransactionEditPageType.Transaction) {
                initTransaction.value = Transaction.of(transaction.value);
            } else if (props.type === TransactionEditPageType.Template && transaction.value instanceof TransactionTemplate) {
                initTemplate.value = TransactionTemplate.ofTemplate(transaction.value);
            }
        }

        if (options.autoUploadPicture) {
            uploadPicture(options.autoUploadPicture);
        }

        if (isNewTransactionEntry.value && !loadedFromTemplateOrDraft && !options.accountId && !options.destinationAccountId) {
            applyLastUsedAccounts();
        }

        loading.value = false;
        updateMoreOptionsExpansion();

        if (isNewTransactionEntry.value && transaction.value.sourceAmount === 0 && !addByTemplateId.value && !options.autoUploadPicture && !isDefined(options.autoRecognizeClipboardText)) {
            pendingAutoFocusAmount.value = true;
            tryAutoFocusAmount();
        }

        if (isDefined(options.autoRecognizeClipboardText)) {
            pastedText.value = options.autoRecognizeClipboardText;

            if (pastedText.value && !settingsStore.appSettings.alwaysRequireConfirmationOfClipboardContentBeforeSubmission) {
                recognizeText(pastedText.value);
            } else {
                showPasteTextDialog.value = true;
            }
        }
    }).catch(error => {
        logger.error('failed to load essential data for editing transaction', error);

        loading.value = false;
        showState.value = false;

        if (!error.processed) {
            if (rejectFunc) {
                rejectFunc(error);
            }
        }
    });

    return new Promise((resolve, reject) => {
        resolveFunc = resolve;
        rejectFunc = reject;
    });
}

function save(afterAction: AfterSaveAction): void {
    const problemMessage = inputEmptyProblemMessage.value;

    if (problemMessage) {
        desktopPageStore.addToast(problemMessage);
        return;
    }

    if (props.type === TransactionEditPageType.Transaction && (mode.value === TransactionEditPageMode.Add || mode.value === TransactionEditPageMode.Edit)) {
        const doSubmit = function () {
            submitting.value = true;

            transactionsStore.saveTransaction({
                transaction: transaction.value as Transaction,
                defaultCurrency: defaultCurrency.value,
                isEdit: mode.value === TransactionEditPageMode.Edit,
                clientSessionId: clientSessionId.value
            }).then(() => {
                submitting.value = false;
                submitted.value = true;

                if (mode.value === TransactionEditPageMode.Add && !noTransactionDraft.value && !addByTemplateId.value && !duplicateFromId.value) {
                    transactionsStore.clearTransactionDraft();
                }

                if (mode.value === TransactionEditPageMode.Add) {
                    setLastUsedAccountIds(transaction.value.type, transaction.value.sourceAccountId, transaction.value.destinationAccountId);
                }

                if (mode.value === TransactionEditPageMode.Add && (afterAction === AfterSaveAction.StayWithNewTransaction || afterAction === AfterSaveAction.StayWithCurrentTransaction)) {
                    desktopPageStore.addToast('You have added a new transaction');
                    updateTransactionModelByAfterSaveAction(afterAction, initOptions.value);
                    clientSessionId.value = generateRandomUUID();
                    updateMoreOptionsExpansion();

                    if (afterAction === AfterSaveAction.StayWithNewTransaction) {
                        if (!initOptions.value?.accountId && !initOptions.value?.destinationAccountId) {
                            applyLastUsedAccounts();
                        }

                        pendingAutoFocusAmount.value = true;
                        tryAutoFocusAmount();
                    }
                } else {
                    if (resolveFunc) {
                        if (mode.value === TransactionEditPageMode.Add) {
                            resolveFunc({
                                message: 'You have added a new transaction'
                            });
                        } else if (mode.value === TransactionEditPageMode.Edit) {
                            resolveFunc({
                                message: 'You have saved this transaction'
                            });
                        }
                    }

                    showState.value = false;
                }
            }).catch(error => {
                submitting.value = false;

                if (error.error && (error.error.errorCode === KnownErrorCode.TransactionCannotCreateInThisTime || error.error.errorCode === KnownErrorCode.TransactionCannotModifyInThisTime)) {
                    confirmDialog.value?.open('You have set this time range to prevent editing transactions. Would you like to change the editable transaction range to All?').then(() => {
                        submitting.value = true;

                        userStore.updateUserTransactionEditScope({
                            transactionEditScope: TransactionEditScopeType.All.type
                        }).then(() => {
                            submitting.value = false;

                            desktopPageStore.addToast('Your editable transaction range has been set to All');
                        }).catch(error => {
                            submitting.value = false;

                            if (!error.processed) {
                                desktopPageStore.addErrorToast(error);
                            }
                        });
                    });
                } else if (!error.processed) {
                    desktopPageStore.addErrorToast(error);
                }
            });
        };

        if (transaction.value.sourceAmount === 0) {
            confirmDialog.value?.open('Are you sure you want to save this transaction with a zero amount?').then(() => {
                doSubmit();
            });
        } else {
            doSubmit();
        }
    } else if (props.type === TransactionEditPageType.Template && (mode.value === TransactionEditPageMode.Add || mode.value === TransactionEditPageMode.Edit)) {
        submitting.value = true;

        transactionTemplatesStore.saveTemplateContent({
            template: transaction.value as TransactionTemplate,
            isEdit: mode.value === TransactionEditPageMode.Edit,
            clientSessionId: clientSessionId.value
        }).then(() => {
            submitting.value = false;

            if (resolveFunc) {
                if (mode.value === TransactionEditPageMode.Add) {
                    resolveFunc({
                        message: 'You have added a new template'
                    });
                } else if (mode.value === TransactionEditPageMode.Edit) {
                    resolveFunc({
                        message: 'You have saved this template'
                    });
                }
            }

            showState.value = false;
        }).catch(error => {
            submitting.value = false;

            if (!error.processed) {
                desktopPageStore.addErrorToast(error);
            }
        });
    }
}

function recognizeText(text: string): void {
    if (recognizing.value || loading.value || submitting.value) {
        return;
    }

    if (!text || !text.trim()) {
        return;
    }

    recognizing.value = true;

    transactionsStore.recognizeTransactionText({ text }).then(response => {
        updateTransactionModelFromRecognizedResponse(response);
        recognizing.value = false;
    }).catch(error => {
        recognizing.value = false;

        if (!error.processed) {
            desktopPageStore.addErrorToast(error);
        }
    });
}

function recognizeFromClipboard(): void {
    if (recognizing.value || loading.value || submitting.value) {
        return;
    }

    pastedText.value = '';

    navigator.clipboard.readText().then(text => {
        pastedText.value = text && text.trim() ? text.trim() : '';

        if (pastedText.value && !settingsStore.appSettings.alwaysRequireConfirmationOfClipboardContentBeforeSubmission) {
            recognizeText(pastedText.value);
        } else {
            showPasteTextDialog.value = true;
        }
    }).catch(error => {
        logger.error('failed to read clipboard', error);
        showPasteTextDialog.value = true;
    });
}

function duplicate(withTime?: boolean, withGeoLocation?: boolean): void {
    if (props.type !== TransactionEditPageType.Transaction || mode.value !== TransactionEditPageMode.View) {
        return;
    }

    editId.value = null;
    duplicateFromId.value = transaction.value.id;
    clientSessionId.value = generateRandomUUID();
    submitted.value = false;
    activeTab.value = 'basicInfo';
    transaction.value.id = '';

    if (!withTime) {
        transaction.value.time = getCurrentUnixTime();
        transaction.value.timeZone = settingsStore.appSettings.timeZone;
        transaction.value.utcOffset = getTimezoneOffsetMinutes(transaction.value.time, transaction.value.timeZone);
    }

    if (!withGeoLocation) {
        transaction.value.removeGeoLocation();
    }

    transaction.value.clearPictures();
    mode.value = TransactionEditPageMode.Add;
    updateMoreOptionsExpansion();
}

function edit(): void {
    if (props.type !== TransactionEditPageType.Transaction || mode.value !== TransactionEditPageMode.View) {
        return;
    }

    mode.value = TransactionEditPageMode.Edit;
}

function remove(): void {
    if (props.type !== TransactionEditPageType.Transaction || mode.value !== TransactionEditPageMode.View) {
        return;
    }

    confirmDialog.value?.open('Are you sure you want to delete this transaction?').then(() => {
        submitting.value = true;

        transactionsStore.deleteTransaction({
            transaction: transaction.value as Transaction,
            defaultCurrency: defaultCurrency.value
        }).then(() => {
            if (resolveFunc) {
                resolveFunc();
            }

            submitting.value = false;
            showState.value = false;
        }).catch(error => {
            submitting.value = false;

            if (!error.processed) {
                desktopPageStore.addErrorToast(error);
            }
        });
    });
}

function cancel(): void {
    const doClose = function () {
        if (props.type === TransactionEditPageType.Transaction && mode.value === TransactionEditPageMode.Add && submitted.value && resolveFunc) {
            resolveFunc({
                message: 'You have added a new transaction'
            });
        } else if (rejectFunc) {
            rejectFunc();
        }

        showState.value = false;
    };

    if (props.type !== TransactionEditPageType.Transaction || mode.value !== TransactionEditPageMode.Add || noTransactionDraft.value || addByTemplateId.value || duplicateFromId.value) {
        doClose();
        return;
    }

    if (settingsStore.appSettings.autoSaveTransactionDraft === 'confirmation') {
        if (transactionsStore.isTransactionDraftModified(transaction.value, initOptions.value?.amount, initOptions.value?.categoryId, initOptions.value?.accountId || autoAppliedAccounts.value?.sourceAccountId, initOptions.value?.tagIds, firstVisibleAccountId.value, autoAppliedAccounts.value?.destinationAccountId)) {
            confirmDialog.value?.open('Do you want to save this transaction draft?').then(() => {
                transactionsStore.saveTransactionDraft(transaction.value, initOptions.value?.amount, initOptions.value?.categoryId, initOptions.value?.accountId || autoAppliedAccounts.value?.sourceAccountId, initOptions.value?.tagIds, firstVisibleAccountId.value, autoAppliedAccounts.value?.destinationAccountId);
                doClose();
            }).catch(() => {
                transactionsStore.clearTransactionDraft();
                doClose();
            });
        } else {
            transactionsStore.clearTransactionDraft();
            doClose();
        }
    } else if (settingsStore.appSettings.autoSaveTransactionDraft === 'enabled') {
        transactionsStore.saveTransactionDraft(transaction.value, initOptions.value?.amount, initOptions.value?.categoryId, initOptions.value?.accountId || autoAppliedAccounts.value?.sourceAccountId, initOptions.value?.tagIds, firstVisibleAccountId.value, autoAppliedAccounts.value?.destinationAccountId);
        doClose();
    } else {
        doClose();
    }
}

function updateGeoLocation(forceUpdate: boolean): void {
    geoMenuState.value = false;

    if (!isSupportGeoLocation) {
        logger.warn('this browser does not support geo location');

        if (forceUpdate) {
            desktopPageStore.addToast('Unable to retrieve current position');
        }
        return;
    }

    navigator.geolocation.getCurrentPosition(function (position) {
        if (!position || !position.coords) {
            logger.error('current position is null');
            geoLocationStatus.value = GeoLocationStatus.Error;

            if (forceUpdate) {
                desktopPageStore.addToast('Unable to retrieve current position');
            }

            return;
        }

        geoLocationStatus.value = GeoLocationStatus.Success;

        transaction.value.setLatitudeAndLongitude(position.coords.latitude, position.coords.longitude);
    }, function (err) {
        logger.error('cannot retrieve current position', err);
        geoLocationStatus.value = GeoLocationStatus.Error;

        if (forceUpdate) {
            desktopPageStore.addToast('Unable to retrieve current position');
        }
    });

    geoLocationStatus.value = GeoLocationStatus.Getting;
}

function updateSpecifiedGeoLocation(coordinate: Coordinate): void {
    if (isSupportGetGeoLocationByClick() && setGeoLocationByClickMap.value) {
        transaction.value.setLatitudeAndLongitude(coordinate.latitude, coordinate.longitude);
        map.value?.setMarkerPosition(transaction.value.geoLocation);
    }
}

function clearGeoLocation(): void {
    geoMenuState.value = false;
    geoLocationStatus.value = null;
    transaction.value.removeGeoLocation();
}

function showOpenPictureDialog(): void {
    if (!canAddTransactionPicture.value || submitting.value) {
        return;
    }

    pictureInput.value?.click();
}

function uploadPicture(file: File): void {
    if (!file) {
        return;
    }

    uploadingPicture.value = true;
    submitting.value = true;

    compressJpgImageByQuality(file, imageUploadQualityType.value).then(blob => {
        return transactionsStore.uploadTransactionPicture({
            pictureFile: KnownFileType.JPG.createFileFromBlob(blob, "image")
        });
    }).then(response => {
        transaction.value.addPicture(response);
        uploadingPicture.value = false;
        submitting.value = false;
    }).catch(error => {
        uploadingPicture.value = false;
        submitting.value = false;

        if (!error.processed) {
            desktopPageStore.addErrorToast(error);
        }
    });
}

function viewOrRemovePicture(pictureInfo: TransactionPictureInfoBasicResponse): void {
    if (mode.value !== TransactionEditPageMode.Add && mode.value !== TransactionEditPageMode.Edit) {
        window.open(getTransactionPictureUrl(pictureInfo), '_blank');
        return;
    }

    confirmDialog.value?.open('Are you sure you want to remove this transaction picture?').then(() => {
        removingPictureId.value = pictureInfo.pictureId;
        submitting.value = true;

        transactionsStore.removeUnusedTransactionPicture({ pictureInfo }).then(response => {
            if (response) {
                transaction.value.removePicture(pictureInfo);
            }

            removingPictureId.value = '';
            submitting.value = false;
        }).catch(error => {
            if (error.error && error.error.errorCode === KnownErrorCode.TransactionPictureNotFound) {
                transaction.value.removePicture(pictureInfo);
            } else if (!error.processed) {
                desktopPageStore.addErrorToast(error);
            }

            removingPictureId.value = '';
            submitting.value = false;
        });
    });
}

function onSavingTag(state: boolean): void {
    submitting.value = state;
}

function onUploadPicture(event: Event): void {
    if (!event || !event.target) {
        return;
    }

    const el = event.target as HTMLInputElement;

    if (!el.files || !el.files.length || !el.files[0]) {
        return;
    }

    const pictureFile = el.files[0] as File;

    el.value = '';
    uploadPicture(pictureFile);
}

function onShowDateTimeError(error: string): void {
    desktopPageStore.addErrorToast(error);
}

watch(activeTab, (newValue) => {
    if (newValue === 'map') {
        nextTick(() => {
            map.value?.initMapView();
        });
    }
});

defineExpose({
    open
});
</script>

<style>
.transaction-edit-amount .v-field__prepend-inner,
.transaction-edit-amount .v-field__append-inner,
.transaction-edit-amount .v-field__field > input {
    font-size: 1.25rem;
}

.transaction-edit-timezone.v-input input::placeholder {
    color: rgba(var(--v-theme-on-background), var(--v-high-emphasis-opacity)) !important;
    opacity: unset;
}

.transaction-edit-map-view {
    height: 289px;
}

@media (min-height: 620px) {
    .transaction-edit-map-view {
        height: 415px;
    }

    @media (min-width: 960px) {
        .transaction-pictures {
            min-height: 416px;
        }
    }
}

@media (min-height: 700px) {
    .transaction-edit-map-view {
        height: 513px;
    }

    @media (min-width: 960px) {
        .transaction-pictures {
            min-height: 514px;
        }
    }
}

.transaction-picture .picture-control-icon {
    display: none;
    position: absolute;
    width: 100% !important;
    height: 100% !important;
    background-color: rgba(0, 0, 0, 0.4);
}

.transaction-picture .picture-control-icon > i.v-icon {
    background-color: transparent;
    color: rgba(255, 255, 255, 0.8);
}

.transaction-picture:hover .picture-control-icon,
.transaction-picture .picture-control-icon.show-control-icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    vertical-align: middle;
}

.transaction-picture:hover .transaction-picture-placeholder {
    display: none;
}

.transaction-picture-add {
    border: 2px dashed rgba(var(--v-theme-grey-500));

    .transaction-picture-add-icon {
        color: rgba(var(--v-theme-grey-500));
    }
}

.transaction-picture-add.enabled:hover {
    border: 2px dashed rgba(var(--v-theme-grey-700));

    .transaction-picture-add-icon {
        color: rgba(var(--v-theme-grey-700));
    }
}
</style>
