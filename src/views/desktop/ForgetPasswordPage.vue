<template>
    <div class="layout-wrapper">
        <router-link to="/">
            <div class="auth-logo d-flex align-start gap-x-3">
                <img alt="logo" class="login-page-logo" :src="APPLICATION_LOGO_PATH" />
                <span class="auth-app-title">{{ tt('global.app.title') }}</span>
            </div>
        </router-link>
        <v-row no-gutters class="auth-wrapper">
            <v-col cols="12" md="8" class="auth-image-background d-none d-md-flex align-center justify-center position-relative">
                <auth-illustration variant="recovery" />
            </v-col>
            <v-col cols="12" md="4" class="auth-card d-flex flex-column">
                <div class="d-flex align-center justify-center h-100">
                    <v-card variant="flat" class="w-100 mt-0 px-4 pt-12" max-width="500">
                        <v-card-text class="py-0">
                            <div class="text-headline-small mb-2">{{ tt('Forget Password?') }}</div>
                            <div class="auth-message text-body-large mb-0">{{ tt('Please enter your email address used for registration and we\'ll send you an email with a reset password link') }}</div>
                        </v-card-text>

                        <v-card-text class="pb-0 mb-6">
                            <v-form>
                                <v-row>
                                    <v-col cols="12">
                                        <v-text-field
                                            type="email"
                                            autocomplete="email"
                                            :autofocus="true"
                                            :disabled="requesting"
                                            :label="tt('E-mail')"
                                            :placeholder="tt('Your email address')"
                                            v-model="email"
                                            @keyup.enter="requestResetPassword"
                                        />
                                    </v-col>

                                    <v-col cols="12">
                                        <v-btn block type="submit" :disabled="!email || requesting" @click="requestResetPassword">
                                            {{ tt('Send Reset Link') }}
                                            <v-progress-circular indeterminate size="22" class="ms-2" v-if="requesting"></v-progress-circular>
                                        </v-btn>
                                    </v-col>

                                    <v-col cols="12">
                                        <router-link class="d-flex align-center justify-center mt-2" to="/login"
                                                     :class="{ 'disabled': requesting }">
                                            <v-icon class="icon-with-direction" :icon="mdiChevronLeft"/>
                                            <span class="text-body-medium">{{ tt('Back to login page') }}</span>
                                        </router-link>
                                    </v-col>
                                </v-row>
                            </v-form>
                        </v-card-text>
                    </v-card>
                </div>
                <v-spacer/>
                <div class="d-flex align-center justify-center">
                    <v-card variant="flat" class="w-100 px-4 pb-3" max-width="500">
                        <v-card-text class="pt-0">
                            <div class="text-center">
                                <language-select-button :disabled="requesting" @error="desktopPageStore.addErrorToast" />
                            </div>

                            <v-divider class="mt-2 mb-3" />

                            <div class="auth-powered-by text-center">
                                <span>Powered by </span>
                                <a href="https://github.com/mayswind/ezbookkeeping" target="_blank">ezBookkeeping</a>&nbsp;<span>{{ version }}</span>
                            </div>
                        </v-card-text>
                    </v-card>
                </div>
            </v-col>
        </v-row>
    </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';

import { useI18n } from '@/locales/helpers.ts';

import { useRootStore } from '@/stores/index.ts';
import { useDesktopPageStore } from '@/stores/desktopPage.ts';

import { APPLICATION_LOGO_PATH } from '@/consts/asset.ts';

import { getClientDisplayVersion } from '@/lib/version.ts';

import {
    mdiChevronLeft
} from '@mdi/js';

const { tt } = useI18n();

const rootStore = useRootStore();
const desktopPageStore = useDesktopPageStore();

const version = `${getClientDisplayVersion()}`;

const email = ref<string>('');
const requesting = ref<boolean>(false);

function requestResetPassword(): void {
    if (!email.value) {
        desktopPageStore.addToast('Email address cannot be blank');
        return;
    }

    requesting.value = true;

    rootStore.requestResetPassword({
        email: email.value
    }).then(() => {
        requesting.value = false;
        desktopPageStore.addToast('If the account is eligible for password reset, a password reset email will be sent');
    }).catch(error => {
        requesting.value = false;

        if (!error.processed) {
            desktopPageStore.addErrorToast(error);
        }
    });
}
</script>
