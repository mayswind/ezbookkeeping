package models

import (
	"fmt"
	"time"
)

// GoalType represents the type of a goal
type GoalType byte

// Goal types
const (
	GOAL_TYPE_ACCOUNT_BALANCE GoalType = 0
	GOAL_TYPE_TOTAL_ASSETS    GoalType = 1
	GOAL_TYPE_MONTHLY_SAVING  GoalType = 2
)

// GoalAssetMode represents how a total assets goal counts the value of accounts
type GoalAssetMode byte

// Goal asset modes
const (
	GOAL_ASSET_MODE_TOTAL_ASSETS GoalAssetMode = 0
	GOAL_ASSET_MODE_NET_WORTH    GoalAssetMode = 1
)

// MaxGoalCountPerUser is the largest number of goals a user can have
const MaxGoalCountPerUser = 100

// GoalMinTargetAmount is the smallest allowed goal target amount (in cents)
const GoalMinTargetAmount int64 = 1

// GoalMaxAmount is the largest allowed goal target amount and absolute start amount (in cents)
const GoalMaxAmount int64 = 99999999999

// Goal represents a saving goal stored in database
type Goal struct {
	GoalId          int64         `xorm:"PK"`
	Uid             int64         `xorm:"INDEX(IDX_goal_uid_deleted_order) NOT NULL"`
	Deleted         bool          `xorm:"INDEX(IDX_goal_uid_deleted_order) NOT NULL"`
	Type            GoalType      `xorm:"TINYINT NOT NULL"`
	Name            string        `xorm:"VARCHAR(64) NOT NULL"`
	AccountId       int64         `xorm:"NOT NULL"`
	AssetMode       GoalAssetMode `xorm:"TINYINT NOT NULL"`
	TargetAmount    int64         `xorm:"NOT NULL"`
	StartAmount     int64         `xorm:"NOT NULL"`
	Currency        string        `xorm:"VARCHAR(3) NOT NULL"`
	StartDate       int32         `xorm:"NOT NULL"`
	TargetDate      int32         `xorm:"NOT NULL"`
	DisplayOrder    int32         `xorm:"INDEX(IDX_goal_uid_deleted_order) NOT NULL"`
	CreatedUnixTime int64
	UpdatedUnixTime int64
	DeletedUnixTime int64
}

// GoalCreateRequest represents all parameters of goal creation request
type GoalCreateRequest struct {
	Type         GoalType      `json:"type" binding:"min=0,max=2"`
	Name         string        `json:"name" binding:"required,notBlank,max=64"`
	AccountId    int64         `json:"accountId,string" binding:"min=0"`
	AssetMode    GoalAssetMode `json:"assetMode" binding:"min=0,max=1"`
	TargetAmount int64         `json:"targetAmount"`
	StartAmount  int64         `json:"startAmount"`
	Currency     string        `json:"currency" binding:"required,len=3,validCurrency"`
	StartDate    string        `json:"startDate" binding:"required"`
	TargetDate   string        `json:"targetDate"`
}

// GoalModifyRequest represents all parameters of goal modification request (type cannot be changed, start amount is only used when the account or asset mode changes)
type GoalModifyRequest struct {
	Id           int64         `json:"id,string" binding:"required,min=1"`
	Name         string        `json:"name" binding:"required,notBlank,max=64"`
	AccountId    int64         `json:"accountId,string" binding:"min=0"`
	AssetMode    GoalAssetMode `json:"assetMode" binding:"min=0,max=1"`
	TargetAmount int64         `json:"targetAmount"`
	StartAmount  int64         `json:"startAmount"`
	Currency     string        `json:"currency" binding:"required,len=3,validCurrency"`
	StartDate    string        `json:"startDate" binding:"required"`
	TargetDate   string        `json:"targetDate"`
}

// GoalDeleteRequest represents all parameters of goal deleting request
type GoalDeleteRequest struct {
	Id int64 `json:"id,string" binding:"required,min=1"`
}

// GoalInfoResponse represents a view-object of goal
type GoalInfoResponse struct {
	Id           int64         `json:"id,string"`
	Type         GoalType      `json:"type"`
	Name         string        `json:"name"`
	AccountId    int64         `json:"accountId,string"`
	AssetMode    GoalAssetMode `json:"assetMode"`
	TargetAmount int64         `json:"targetAmount"`
	StartAmount  int64         `json:"startAmount"`
	Currency     string        `json:"currency"`
	StartDate    string        `json:"startDate"`
	TargetDate   string        `json:"targetDate"`
	DisplayOrder int32         `json:"displayOrder"`
}

// ToGoalInfoResponse returns a view-object according to database model
func (g *Goal) ToGoalInfoResponse() *GoalInfoResponse {
	return &GoalInfoResponse{
		Id:           g.GoalId,
		Type:         g.Type,
		Name:         g.Name,
		AccountId:    g.AccountId,
		AssetMode:    g.AssetMode,
		TargetAmount: g.TargetAmount,
		StartAmount:  g.StartAmount,
		Currency:     g.Currency,
		StartDate:    FormatNumericGoalDate(g.StartDate),
		TargetDate:   FormatNumericGoalDate(g.TargetDate),
		DisplayOrder: g.DisplayOrder,
	}
}

// IsValidGoalType returns whether the goal type is supported
func IsValidGoalType(goalType GoalType) bool {
	return goalType == GOAL_TYPE_ACCOUNT_BALANCE || goalType == GOAL_TYPE_TOTAL_ASSETS || goalType == GOAL_TYPE_MONTHLY_SAVING
}

// IsValidGoalAssetMode returns whether the goal asset mode is supported
func IsValidGoalAssetMode(assetMode GoalAssetMode) bool {
	return assetMode == GOAL_ASSET_MODE_TOTAL_ASSETS || assetMode == GOAL_ASSET_MODE_NET_WORTH
}

// ParseGoalDate returns the numeric date (e.g. 20261218) of a textual date (e.g. 2026-12-18), or 0 for an empty text
func ParseGoalDate(textualDate string) (int32, bool) {
	if textualDate == "" {
		return 0, true
	}

	date, err := time.Parse("2006-01-02", textualDate)

	if err != nil || date.Year() < 1900 || date.Year() > 9999 {
		return 0, false
	}

	return int32(date.Year()*10000 + int(date.Month())*100 + date.Day()), true
}

// FormatNumericGoalDate returns the textual date (e.g. 2026-12-18) of a numeric date (e.g. 20261218), or an empty text for 0
func FormatNumericGoalDate(date int32) string {
	if date <= 0 {
		return ""
	}

	return fmt.Sprintf("%04d-%02d-%02d", date/10000, (date%10000)/100, date%100)
}
