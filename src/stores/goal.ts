import { ref, computed } from 'vue';
import { defineStore } from 'pinia';

import { type GoalInfoResponse, Goal } from '@/models/goal.ts';

import services from '@/lib/services.ts';
import logger from '@/lib/logger.ts';

function compareGoals(a: Goal, b: Goal): number {
    if (a.displayOrder !== b.displayOrder) {
        return a.displayOrder - b.displayOrder;
    }

    return a.id.localeCompare(b.id, undefined, { numeric: true });
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function toRejection(error: any, defaultMessage: string): unknown {
    if (error && error.response && error.response.data && error.response.data.errorMessage) {
        return { error: error.response.data };
    } else if (!error || !error.processed) {
        return { message: defaultMessage };
    }

    return error;
}

export const useGoalsStore = defineStore('goals', () => {
    const allGoals = ref<Goal[]>([]);
    const goalListStateInvalid = ref<boolean>(true);
    const goalPlan = ref<string>('');
    const goalPlanLoaded = ref<boolean>(false);

    const allGoalsMap = computed<Record<string, Goal>>(() => {
        const ret: Record<string, Goal> = {};

        for (const goal of allGoals.value) {
            ret[goal.id] = goal;
        }

        return ret;
    });

    function setGoals(responses: GoalInfoResponse[]): Goal[] {
        const goals = Goal.ofMulti(responses);
        goals.sort(compareGoals);
        allGoals.value = goals;
        goalListStateInvalid.value = false;
        return goals;
    }

    function updateGoalListInvalidState(invalidState: boolean): void {
        goalListStateInvalid.value = invalidState;
    }

    function resetGoals(): void {
        allGoals.value = [];
        goalListStateInvalid.value = true;
        goalPlan.value = '';
        goalPlanLoaded.value = false;
    }

    function loadGoalPlan({ force }: { force?: boolean }): Promise<string> {
        if (!force && goalPlanLoaded.value) {
            return Promise.resolve(goalPlan.value);
        }

        return new Promise((resolve, reject) => {
            services.getGoalPlan().then(response => {
                const data = response.data;

                if (!data || !data.success || !data.result) {
                    reject({ message: 'Unable to retrieve goal plan' });
                    return;
                }

                goalPlan.value = data.result.content || '';
                goalPlanLoaded.value = true;
                resolve(goalPlan.value);
            }).catch(error => {
                logger.error('failed to load goal plan', error);
                reject(toRejection(error, 'Unable to retrieve goal plan'));
            });
        });
    }

    function saveGoalPlan({ content }: { content: string }): Promise<string> {
        return new Promise((resolve, reject) => {
            services.saveGoalPlan({ content: content }).then(response => {
                const data = response.data;

                if (!data || !data.success || !data.result) {
                    reject({ message: 'Unable to save goal plan' });
                    return;
                }

                goalPlan.value = data.result.content || '';
                goalPlanLoaded.value = true;
                resolve(goalPlan.value);
            }).catch(error => {
                logger.error('failed to save goal plan', error);
                reject(toRejection(error, 'Unable to save goal plan'));
            });
        });
    }

    function getGoal(goalId: string): Goal | null {
        return allGoalsMap.value[goalId] ?? null;
    }

    function loadAllGoals({ force }: { force?: boolean }): Promise<Goal[]> {
        if (!force && !goalListStateInvalid.value) {
            return Promise.resolve(allGoals.value);
        }

        return new Promise((resolve, reject) => {
            services.getAllGoals().then(response => {
                const data = response.data;

                if (!data || !data.success || !data.result) {
                    reject({ message: 'Unable to retrieve goal list' });
                    return;
                }

                resolve(setGoals(data.result));
            }).catch(error => {
                logger.error('failed to load goal list', error);
                reject(toRejection(error, 'Unable to retrieve goal list'));
            });
        });
    }

    // Adds the goal when it has no id yet, otherwise modifies it
    function saveGoal({ goal }: { goal: Goal }): Promise<Goal> {
        const isNew = !goal.id;

        return new Promise((resolve, reject) => {
            const promise = isNew ? services.addGoal(goal.toCreateRequest()) : services.modifyGoal(goal.toModifyRequest());

            promise.then(response => {
                const data = response.data;

                if (!data || !data.success || !data.result) {
                    reject({ message: isNew ? 'Unable to add goal' : 'Unable to save goal' });
                    return;
                }

                const savedGoal = Goal.of(data.result);
                const goals = allGoals.value.filter(item => item.id !== savedGoal.id);
                goals.push(savedGoal);
                goals.sort(compareGoals);
                allGoals.value = goals;

                resolve(savedGoal);
            }).catch(error => {
                logger.error(isNew ? 'failed to add goal' : 'failed to save goal', error);
                reject(toRejection(error, isNew ? 'Unable to add goal' : 'Unable to save goal'));
            });
        });
    }

    function addGoal({ goal }: { goal: Goal }): Promise<Goal> {
        return saveGoal({ goal: goal.id ? Object.assign(goal.clone(), { id: '' }) : goal });
    }

    function modifyGoal({ goal }: { goal: Goal }): Promise<Goal> {
        return saveGoal({ goal });
    }

    function deleteGoal({ goal }: { goal: Goal }): Promise<boolean> {
        return new Promise((resolve, reject) => {
            services.deleteGoal({ id: goal.id }).then(response => {
                const data = response.data;

                if (!data || !data.success || !data.result) {
                    reject({ message: 'Unable to delete this goal' });
                    return;
                }

                allGoals.value = allGoals.value.filter(item => item.id !== goal.id);
                resolve(data.result);
            }).catch(error => {
                logger.error('failed to delete goal', error);
                reject(toRejection(error, 'Unable to delete this goal'));
            });
        });
    }

    return {
        // states
        allGoals,
        goalListStateInvalid,
        goalPlan,
        goalPlanLoaded,
        // computed states
        allGoalsMap,
        // functions
        updateGoalListInvalidState,
        resetGoals,
        getGoal,
        loadAllGoals,
        saveGoal,
        addGoal,
        modifyGoal,
        deleteGoal,
        loadGoalPlan,
        saveGoalPlan
    };
});
