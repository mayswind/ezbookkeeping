package services

import (
	"time"

	"xorm.io/xorm"

	"github.com/mayswind/ezbookkeeping/pkg/core"
	"github.com/mayswind/ezbookkeeping/pkg/datastore"
	"github.com/mayswind/ezbookkeeping/pkg/errs"
	"github.com/mayswind/ezbookkeeping/pkg/models"
	"github.com/mayswind/ezbookkeeping/pkg/uuid"
	"github.com/mayswind/ezbookkeeping/pkg/validators"
)

// GoalService represents goal service
type GoalService struct {
	ServiceUsingDB
	ServiceUsingUuid
}

// Initialize a goal service singleton instance
var (
	Goals = &GoalService{
		ServiceUsingDB: ServiceUsingDB{
			container: datastore.Container,
		},
		ServiceUsingUuid: ServiceUsingUuid{
			container: uuid.Container,
		},
	}
)

// GetAllGoalsByUid returns all goals of a user, ordered by display order
func (s *GoalService) GetAllGoalsByUid(c core.Context, uid int64) ([]*models.Goal, error) {
	if uid <= 0 {
		return nil, errs.ErrUserIdInvalid
	}

	var goals []*models.Goal
	err := s.UserDataDB(uid).NewSession(c).Where("uid=? AND deleted=?", uid, false).OrderBy("display_order asc, goal_id asc").Find(&goals)

	return goals, err
}

// GetGoalByGoalId returns a goal according to goal id
func (s *GoalService) GetGoalByGoalId(c core.Context, uid int64, goalId int64) (*models.Goal, error) {
	if uid <= 0 {
		return nil, errs.ErrUserIdInvalid
	}

	if goalId <= 0 {
		return nil, errs.ErrGoalIdInvalid
	}

	goal := &models.Goal{}
	has, err := s.UserDataDB(uid).NewSession(c).ID(goalId).Where("uid=? AND deleted=?", uid, false).Get(goal)

	if err != nil {
		return nil, err
	} else if !has {
		return nil, errs.ErrGoalNotFound
	}

	return goal, nil
}

// CreateGoal saves a new goal to database
func (s *GoalService) CreateGoal(c core.Context, goal *models.Goal) error {
	if goal.Uid <= 0 {
		return errs.ErrUserIdInvalid
	}

	err := validateGoalFields(goal)

	if err != nil {
		return err
	}

	goal.GoalId = s.GenerateUuid(uuid.UUID_TYPE_GOAL)

	if goal.GoalId < 1 {
		return errs.ErrSystemIsBusy
	}

	now := time.Now().Unix()
	goal.Deleted = false
	goal.CreatedUnixTime = now
	goal.UpdatedUnixTime = now

	return s.UserDataDB(goal.Uid).DoTransaction(c, func(sess *xorm.Session) error {
		count, err := sess.Where("uid=? AND deleted=?", goal.Uid, false).Count(&models.Goal{})

		if err != nil {
			return err
		} else if count >= models.MaxGoalCountPerUser {
			return errs.ErrTooManyGoals
		}

		err = s.validateGoalAccount(sess, goal)

		if err != nil {
			return err
		}

		lastGoal := &models.Goal{}
		has, err := sess.Cols("uid", "deleted", "display_order").Where("uid=? AND deleted=?", goal.Uid, false).OrderBy("display_order desc").Limit(1).Get(lastGoal)

		if err != nil {
			return err
		}

		if has {
			goal.DisplayOrder = lastGoal.DisplayOrder + 1
		} else {
			goal.DisplayOrder = 1
		}

		_, err = sess.Insert(goal)
		return err
	})
}

// ModifyGoal saves an existed goal to database, the type cannot be changed and the start amount only changes with the tracked account or asset mode
func (s *GoalService) ModifyGoal(c core.Context, goal *models.Goal) error {
	if goal.Uid <= 0 {
		return errs.ErrUserIdInvalid
	}

	if goal.GoalId <= 0 {
		return errs.ErrGoalIdInvalid
	}

	return s.UserDataDB(goal.Uid).DoTransaction(c, func(sess *xorm.Session) error {
		oldGoal := &models.Goal{}
		has, err := sess.ID(goal.GoalId).Where("uid=? AND deleted=?", goal.Uid, false).Get(oldGoal)

		if err != nil {
			return err
		} else if !has {
			return errs.ErrGoalNotFound
		}

		goal.Type = oldGoal.Type
		goal.DisplayOrder = oldGoal.DisplayOrder
		goal.CreatedUnixTime = oldGoal.CreatedUnixTime
		goal.UpdatedUnixTime = time.Now().Unix()

		err = validateGoalFields(goal)

		if err != nil {
			return err
		}

		// the start amount is the starting point of the pace line, it only follows the request when the goal now tracks something else
		if goal.AccountId == oldGoal.AccountId && goal.AssetMode == oldGoal.AssetMode {
			goal.StartAmount = oldGoal.StartAmount
		}

		err = s.validateGoalAccount(sess, goal)

		if err != nil {
			return err
		}

		updatedRows, err := sess.ID(goal.GoalId).Cols("name", "account_id", "asset_mode", "start_amount", "target_amount", "currency", "start_date", "target_date", "updated_unix_time").Where("uid=? AND deleted=?", goal.Uid, false).Update(goal)

		if err != nil {
			return err
		} else if updatedRows < 1 {
			return errs.ErrGoalNotFound
		}

		return nil
	})
}

// DeleteGoal deletes an existed goal from database
func (s *GoalService) DeleteGoal(c core.Context, uid int64, goalId int64) error {
	if uid <= 0 {
		return errs.ErrUserIdInvalid
	}

	if goalId <= 0 {
		return errs.ErrGoalIdInvalid
	}

	updateModel := &models.Goal{
		Deleted:         true,
		DeletedUnixTime: time.Now().Unix(),
	}

	return s.UserDataDB(uid).DoTransaction(c, func(sess *xorm.Session) error {
		deletedRows, err := sess.ID(goalId).Cols("deleted", "deleted_unix_time").Where("uid=? AND deleted=?", uid, false).Update(updateModel)

		if err != nil {
			return err
		} else if deletedRows < 1 {
			return errs.ErrGoalNotFound
		}

		return nil
	})
}

// DeleteAllGoals deletes all existed goals of a user from database
func (s *GoalService) DeleteAllGoals(c core.Context, uid int64) error {
	if uid <= 0 {
		return errs.ErrUserIdInvalid
	}

	updateModel := &models.Goal{
		Deleted:         true,
		DeletedUnixTime: time.Now().Unix(),
	}

	return s.UserDataDB(uid).DoTransaction(c, func(sess *xorm.Session) error {
		_, err := sess.Cols("deleted", "deleted_unix_time").Where("uid=? AND deleted=?", uid, false).Update(updateModel)
		return err
	})
}

// GetGoalPlan returns the goal plan of a user, an empty plan when the user has not written one
func (s *GoalService) GetGoalPlan(c core.Context, uid int64) (*models.GoalPlan, error) {
	if uid <= 0 {
		return nil, errs.ErrUserIdInvalid
	}

	plan := &models.GoalPlan{}
	has, err := s.UserDataDB(uid).NewSession(c).Where("uid=?", uid).Get(plan)

	if err != nil {
		return nil, err
	} else if !has {
		return &models.GoalPlan{Uid: uid}, nil
	}

	return plan, nil
}

// SaveGoalPlan creates or replaces the goal plan of a user
func (s *GoalService) SaveGoalPlan(c core.Context, uid int64, content string) (*models.GoalPlan, error) {
	if uid <= 0 {
		return nil, errs.ErrUserIdInvalid
	}

	if !models.IsValidGoalPlanContent(content) {
		return nil, errs.ErrGoalPlanTooLong
	}

	now := time.Now().Unix()
	plan := &models.GoalPlan{
		Uid:             uid,
		Content:         content,
		UpdatedUnixTime: now,
	}

	err := s.UserDataDB(uid).DoTransaction(c, func(sess *xorm.Session) error {
		existed := &models.GoalPlan{}
		has, err := sess.Where("uid=?", uid).Get(existed)

		if err != nil {
			return err
		}

		if has {
			plan.CreatedUnixTime = existed.CreatedUnixTime
			_, err = sess.Cols("content", "updated_unix_time").Where("uid=?", uid).Update(plan)
			return err
		}

		plan.CreatedUnixTime = now
		_, err = sess.Insert(plan)
		return err
	})

	if err != nil {
		return nil, err
	}

	return plan, nil
}

// DeleteGoalPlan deletes the goal plan of a user
func (s *GoalService) DeleteGoalPlan(c core.Context, uid int64) error {
	if uid <= 0 {
		return errs.ErrUserIdInvalid
	}

	return s.UserDataDB(uid).DoTransaction(c, func(sess *xorm.Session) error {
		_, err := sess.Where("uid=?", uid).Delete(&models.GoalPlan{})
		return err
	})
}

// validateGoalAccount checks the account of an account balance goal belongs to the user and is not deleted,
// and uses the account currency as the goal currency (parent accounts have no currency of their own)
func (s *GoalService) validateGoalAccount(sess *xorm.Session, goal *models.Goal) error {
	if goal.Type != models.GOAL_TYPE_ACCOUNT_BALANCE {
		return nil
	}

	account := &models.Account{}
	has, err := sess.ID(goal.AccountId).Where("uid=? AND deleted=?", goal.Uid, false).Get(account)

	if err != nil {
		return err
	} else if !has {
		return errs.ErrGoalAccountInvalid
	}

	if account.Currency != validators.ParentAccountCurrencyPlaceholder {
		goal.Currency = account.Currency
	} else if goal.Currency == validators.ParentAccountCurrencyPlaceholder {
		return errs.ErrGoalCurrencyInvalid
	}

	return nil
}

// validateGoalFields checks and normalizes the fields of a goal which do not need the database
func validateGoalFields(goal *models.Goal) error {
	if !models.IsValidGoalType(goal.Type) {
		return errs.ErrGoalTypeInvalid
	}

	if !models.IsValidGoalAssetMode(goal.AssetMode) {
		return errs.ErrGoalAssetModeInvalid
	}

	if goal.TargetAmount < models.GoalMinTargetAmount || goal.TargetAmount > models.GoalMaxAmount {
		return errs.ErrGoalTargetAmountInvalid
	}

	if goal.StartAmount < -models.GoalMaxAmount || goal.StartAmount > models.GoalMaxAmount {
		return errs.ErrGoalStartAmountInvalid
	}

	if goal.Currency == validators.ParentAccountCurrencyPlaceholder && goal.Type != models.GOAL_TYPE_ACCOUNT_BALANCE {
		return errs.ErrGoalCurrencyInvalid
	}

	if !isValidNumericGoalDate(goal.StartDate) {
		return errs.ErrGoalDateInvalid
	}

	switch goal.Type {
	case models.GOAL_TYPE_ACCOUNT_BALANCE:
		if goal.AccountId <= 0 {
			return errs.ErrGoalAccountInvalid
		}

		goal.AssetMode = models.GOAL_ASSET_MODE_TOTAL_ASSETS
	case models.GOAL_TYPE_TOTAL_ASSETS:
		goal.AccountId = 0
	case models.GOAL_TYPE_MONTHLY_SAVING:
		goal.AccountId = 0
		goal.AssetMode = models.GOAL_ASSET_MODE_TOTAL_ASSETS
		goal.TargetDate = 0
	}

	if goal.TargetDate != 0 && (!isValidNumericGoalDate(goal.TargetDate) || goal.TargetDate <= goal.StartDate) {
		return errs.ErrGoalDateInvalid
	}

	return nil
}

func isValidNumericGoalDate(date int32) bool {
	if date <= 0 {
		return false
	}

	parsedDate, ok := models.ParseGoalDate(models.FormatNumericGoalDate(date))

	return ok && parsedDate == date
}
