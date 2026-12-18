package errs

import "net/http"

// Error codes related to goals
var (
	ErrGoalIdInvalid           = NewNormalError(NormalSubcategoryGoal, 0, http.StatusBadRequest, "goal id is invalid")
	ErrGoalNotFound            = NewNormalError(NormalSubcategoryGoal, 1, http.StatusBadRequest, "goal not found")
	ErrGoalTypeInvalid         = NewNormalError(NormalSubcategoryGoal, 2, http.StatusBadRequest, "goal type is invalid")
	ErrTooManyGoals            = NewNormalError(NormalSubcategoryGoal, 3, http.StatusBadRequest, "there are too many goals")
	ErrGoalAccountInvalid      = NewNormalError(NormalSubcategoryGoal, 4, http.StatusBadRequest, "goal account is not found or invalid")
	ErrGoalTargetAmountInvalid = NewNormalError(NormalSubcategoryGoal, 5, http.StatusBadRequest, "goal target amount is invalid")
	ErrGoalDateInvalid         = NewNormalError(NormalSubcategoryGoal, 6, http.StatusBadRequest, "goal date is invalid")
	ErrGoalAssetModeInvalid    = NewNormalError(NormalSubcategoryGoal, 7, http.StatusBadRequest, "goal asset mode is invalid")
	ErrGoalStartAmountInvalid  = NewNormalError(NormalSubcategoryGoal, 8, http.StatusBadRequest, "goal start amount is invalid")
	ErrGoalCurrencyInvalid     = NewNormalError(NormalSubcategoryGoal, 9, http.StatusBadRequest, "goal currency is invalid")
	ErrGoalPlanTooLong         = NewNormalError(NormalSubcategoryGoal, 10, http.StatusBadRequest, "goal plan is too long")
)
