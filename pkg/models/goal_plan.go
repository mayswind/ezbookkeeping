package models

import "unicode/utf8"

// GoalPlanMaxLength is the largest number of characters of a goal plan
const GoalPlanMaxLength = 10000

// GoalPlan represents the free-text plan (in markdown) a user writes about their goals, one per user
type GoalPlan struct {
	Uid             int64  `xorm:"PK"`
	Content         string `xorm:"TEXT NOT NULL"`
	CreatedUnixTime int64
	UpdatedUnixTime int64
}

// GoalPlanSaveRequest represents all parameters of goal plan saving request
type GoalPlanSaveRequest struct {
	Content string `json:"content"`
}

// GoalPlanInfoResponse represents a view-object of goal plan
type GoalPlanInfoResponse struct {
	Content         string `json:"content"`
	UpdatedUnixTime int64  `json:"updatedUnixTime"`
}

// ToGoalPlanInfoResponse returns a view-object according to database model
func (p *GoalPlan) ToGoalPlanInfoResponse() *GoalPlanInfoResponse {
	return &GoalPlanInfoResponse{
		Content:         p.Content,
		UpdatedUnixTime: p.UpdatedUnixTime,
	}
}

// IsValidGoalPlanContent returns whether the goal plan content is within the length limit
func IsValidGoalPlanContent(content string) bool {
	return utf8.ValidString(content) && utf8.RuneCountInString(content) <= GoalPlanMaxLength
}
