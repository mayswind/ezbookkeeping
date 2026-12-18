package api

import (
	"github.com/mayswind/ezbookkeeping/pkg/core"
	"github.com/mayswind/ezbookkeeping/pkg/errs"
	"github.com/mayswind/ezbookkeeping/pkg/log"
	"github.com/mayswind/ezbookkeeping/pkg/models"
	"github.com/mayswind/ezbookkeeping/pkg/services"
)

// GoalsApi represents goal api
type GoalsApi struct {
	goals *services.GoalService
}

// Initialize a goal api singleton instance
var (
	Goals = &GoalsApi{
		goals: services.Goals,
	}
)

// GoalListHandler returns goal list of current user
func (a *GoalsApi) GoalListHandler(c *core.WebContext) (any, *errs.Error) {
	uid := c.GetCurrentUid()
	goals, err := a.goals.GetAllGoalsByUid(c, uid)

	if err != nil {
		log.Errorf(c, "[goals.GoalListHandler] failed to get goals for user \"uid:%d\", because %s", uid, err.Error())
		return nil, errs.Or(err, errs.ErrOperationFailed)
	}

	goalResps := make([]*models.GoalInfoResponse, len(goals))

	for i := 0; i < len(goals); i++ {
		goalResps[i] = goals[i].ToGoalInfoResponse()
	}

	return goalResps, nil
}

// GoalCreateHandler saves a new goal by request parameters for current user
func (a *GoalsApi) GoalCreateHandler(c *core.WebContext) (any, *errs.Error) {
	var goalCreateReq models.GoalCreateRequest
	err := c.ShouldBindJSON(&goalCreateReq)

	if err != nil {
		log.Warnf(c, "[goals.GoalCreateHandler] parse request failed, because %s", err.Error())
		return nil, errs.NewIncompleteOrIncorrectSubmissionError(err)
	}

	startDate, ok := models.ParseGoalDate(goalCreateReq.StartDate)

	if !ok {
		return nil, errs.ErrGoalDateInvalid
	}

	targetDate, ok := models.ParseGoalDate(goalCreateReq.TargetDate)

	if !ok {
		return nil, errs.ErrGoalDateInvalid
	}

	uid := c.GetCurrentUid()
	goal := &models.Goal{
		Uid:          uid,
		Type:         goalCreateReq.Type,
		Name:         goalCreateReq.Name,
		AccountId:    goalCreateReq.AccountId,
		AssetMode:    goalCreateReq.AssetMode,
		TargetAmount: goalCreateReq.TargetAmount,
		StartAmount:  goalCreateReq.StartAmount,
		Currency:     goalCreateReq.Currency,
		StartDate:    startDate,
		TargetDate:   targetDate,
	}

	err = a.goals.CreateGoal(c, goal)

	if err != nil {
		log.Errorf(c, "[goals.GoalCreateHandler] failed to create goal for user \"uid:%d\", because %s", uid, err.Error())
		return nil, errs.Or(err, errs.ErrOperationFailed)
	}

	log.Infof(c, "[goals.GoalCreateHandler] user \"uid:%d\" has created a new goal \"id:%d\" successfully", uid, goal.GoalId)

	return goal.ToGoalInfoResponse(), nil
}

// GoalModifyHandler saves an existed goal by request parameters for current user
func (a *GoalsApi) GoalModifyHandler(c *core.WebContext) (any, *errs.Error) {
	var goalModifyReq models.GoalModifyRequest
	err := c.ShouldBindJSON(&goalModifyReq)

	if err != nil {
		log.Warnf(c, "[goals.GoalModifyHandler] parse request failed, because %s", err.Error())
		return nil, errs.NewIncompleteOrIncorrectSubmissionError(err)
	}

	startDate, ok := models.ParseGoalDate(goalModifyReq.StartDate)

	if !ok {
		return nil, errs.ErrGoalDateInvalid
	}

	targetDate, ok := models.ParseGoalDate(goalModifyReq.TargetDate)

	if !ok {
		return nil, errs.ErrGoalDateInvalid
	}

	uid := c.GetCurrentUid()
	goal := &models.Goal{
		GoalId:       goalModifyReq.Id,
		Uid:          uid,
		Name:         goalModifyReq.Name,
		AccountId:    goalModifyReq.AccountId,
		AssetMode:    goalModifyReq.AssetMode,
		TargetAmount: goalModifyReq.TargetAmount,
		StartAmount:  goalModifyReq.StartAmount,
		Currency:     goalModifyReq.Currency,
		StartDate:    startDate,
		TargetDate:   targetDate,
	}

	err = a.goals.ModifyGoal(c, goal)

	if err != nil {
		log.Errorf(c, "[goals.GoalModifyHandler] failed to update goal \"id:%d\" for user \"uid:%d\", because %s", goalModifyReq.Id, uid, err.Error())
		return nil, errs.Or(err, errs.ErrOperationFailed)
	}

	log.Infof(c, "[goals.GoalModifyHandler] user \"uid:%d\" has updated goal \"id:%d\" successfully", uid, goalModifyReq.Id)

	return goal.ToGoalInfoResponse(), nil
}

// GoalDeleteHandler deletes an existed goal by request parameters for current user
func (a *GoalsApi) GoalDeleteHandler(c *core.WebContext) (any, *errs.Error) {
	var goalDeleteReq models.GoalDeleteRequest
	err := c.ShouldBindJSON(&goalDeleteReq)

	if err != nil {
		log.Warnf(c, "[goals.GoalDeleteHandler] parse request failed, because %s", err.Error())
		return nil, errs.NewIncompleteOrIncorrectSubmissionError(err)
	}

	uid := c.GetCurrentUid()
	err = a.goals.DeleteGoal(c, uid, goalDeleteReq.Id)

	if err != nil {
		log.Errorf(c, "[goals.GoalDeleteHandler] failed to delete goal \"id:%d\" for user \"uid:%d\", because %s", goalDeleteReq.Id, uid, err.Error())
		return nil, errs.Or(err, errs.ErrOperationFailed)
	}

	log.Infof(c, "[goals.GoalDeleteHandler] user \"uid:%d\" has deleted goal \"id:%d\"", uid, goalDeleteReq.Id)
	return true, nil
}

// GoalPlanGetHandler returns the goal plan of current user
func (a *GoalsApi) GoalPlanGetHandler(c *core.WebContext) (any, *errs.Error) {
	uid := c.GetCurrentUid()
	plan, err := a.goals.GetGoalPlan(c, uid)

	if err != nil {
		log.Errorf(c, "[goals.GoalPlanGetHandler] failed to get goal plan for user \"uid:%d\", because %s", uid, err.Error())
		return nil, errs.Or(err, errs.ErrOperationFailed)
	}

	return plan.ToGoalPlanInfoResponse(), nil
}

// GoalPlanSaveHandler saves the goal plan of current user
func (a *GoalsApi) GoalPlanSaveHandler(c *core.WebContext) (any, *errs.Error) {
	var planSaveReq models.GoalPlanSaveRequest
	err := c.ShouldBindJSON(&planSaveReq)

	if err != nil {
		log.Warnf(c, "[goals.GoalPlanSaveHandler] parse request failed, because %s", err.Error())
		return nil, errs.NewIncompleteOrIncorrectSubmissionError(err)
	}

	uid := c.GetCurrentUid()
	plan, err := a.goals.SaveGoalPlan(c, uid, planSaveReq.Content)

	if err != nil {
		log.Errorf(c, "[goals.GoalPlanSaveHandler] failed to save goal plan for user \"uid:%d\", because %s", uid, err.Error())
		return nil, errs.Or(err, errs.ErrOperationFailed)
	}

	log.Infof(c, "[goals.GoalPlanSaveHandler] user \"uid:%d\" has saved goal plan successfully", uid)

	return plan.ToGoalPlanInfoResponse(), nil
}
