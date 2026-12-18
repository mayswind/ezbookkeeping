package services

import (
	"path/filepath"
	"strings"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"github.com/mayswind/ezbookkeeping/pkg/core"
	"github.com/mayswind/ezbookkeeping/pkg/datastore"
	"github.com/mayswind/ezbookkeeping/pkg/errs"
	"github.com/mayswind/ezbookkeeping/pkg/models"
	"github.com/mayswind/ezbookkeeping/pkg/settings"
	"github.com/mayswind/ezbookkeeping/pkg/uuid"
	"github.com/mayswind/ezbookkeeping/pkg/validators"
)

func initializeGoalServiceTest(t *testing.T) core.Context {
	t.Helper()

	config := &settings.Config{
		DatabaseConfig: &settings.DatabaseConfig{
			DatabaseType:          settings.Sqlite3DbType,
			DatabasePath:          filepath.Join(t.TempDir(), "goal-test.db"),
			MaxIdleConnection:     4,
			MaxOpenConnection:     4,
			ConnectionMaxLifeTime: 60,
		},
		UuidGeneratorType: settings.InternalUuidGeneratorType,
		UuidServerId:      1,
	}

	require.NoError(t, datastore.InitializeDataStore(config))
	require.NoError(t, uuid.InitializeUuidGenerator(config))
	t.Cleanup(func() {
		require.NoError(t, datastore.Container.UserStore.Choose(0).Close())
	})
	require.NoError(t, datastore.Container.UserDataStore.SyncStructs(new(models.Goal), new(models.GoalPlan), new(models.Account)))

	return core.NewNullContext()
}

func insertGoalTestAccount(t *testing.T, c core.Context, account *models.Account) {
	t.Helper()

	_, err := Goals.UserDataDB(account.Uid).NewSession(c).Insert(account)
	require.NoError(t, err)
}

func newSavingGoal(uid int64) *models.Goal {
	return &models.Goal{
		Uid:          uid,
		Type:         models.GOAL_TYPE_MONTHLY_SAVING,
		Name:         "Save every month",
		TargetAmount: 100000,
		Currency:     "USD",
		StartDate:    20261201,
	}
}

func TestValidateGoalFields(t *testing.T) {
	valid := func() *models.Goal {
		return &models.Goal{
			Uid:          1,
			Type:         models.GOAL_TYPE_TOTAL_ASSETS,
			Name:         "Net worth",
			AccountId:    123,
			AssetMode:    models.GOAL_ASSET_MODE_NET_WORTH,
			TargetAmount: 10000000,
			StartAmount:  -500000,
			Currency:     "USD",
			StartDate:    20261218,
			TargetDate:   20281231,
		}
	}

	goal := valid()
	require.NoError(t, validateGoalFields(goal))
	assert.Equal(t, int64(0), goal.AccountId)
	assert.Equal(t, models.GOAL_ASSET_MODE_NET_WORTH, goal.AssetMode)

	cases := []struct {
		name   string
		modify func(g *models.Goal)
		err    error
	}{
		{"invalid type", func(g *models.Goal) { g.Type = 3 }, errs.ErrGoalTypeInvalid},
		{"invalid asset mode", func(g *models.Goal) { g.AssetMode = 2 }, errs.ErrGoalAssetModeInvalid},
		{"zero target amount", func(g *models.Goal) { g.TargetAmount = 0 }, errs.ErrGoalTargetAmountInvalid},
		{"negative target amount", func(g *models.Goal) { g.TargetAmount = -1 }, errs.ErrGoalTargetAmountInvalid},
		{"too large target amount", func(g *models.Goal) { g.TargetAmount = models.GoalMaxAmount + 1 }, errs.ErrGoalTargetAmountInvalid},
		{"too large start amount", func(g *models.Goal) { g.StartAmount = -models.GoalMaxAmount - 1 }, errs.ErrGoalStartAmountInvalid},
		{"parent currency placeholder", func(g *models.Goal) { g.Currency = validators.ParentAccountCurrencyPlaceholder }, errs.ErrGoalCurrencyInvalid},
		{"missing start date", func(g *models.Goal) { g.StartDate = 0 }, errs.ErrGoalDateInvalid},
		{"impossible start date", func(g *models.Goal) { g.StartDate = 20260231 }, errs.ErrGoalDateInvalid},
		{"target date before start date", func(g *models.Goal) { g.TargetDate = 20261217 }, errs.ErrGoalDateInvalid},
		{"target date equals start date", func(g *models.Goal) { g.TargetDate = 20261218 }, errs.ErrGoalDateInvalid},
		{"impossible target date", func(g *models.Goal) { g.TargetDate = 20271301 }, errs.ErrGoalDateInvalid},
		{"account balance goal without account", func(g *models.Goal) { g.Type = models.GOAL_TYPE_ACCOUNT_BALANCE; g.AccountId = 0 }, errs.ErrGoalAccountInvalid},
	}

	for _, testCase := range cases {
		goal := valid()
		testCase.modify(goal)
		assert.Equal(t, testCase.err, validateGoalFields(goal), testCase.name)
	}

	goal = valid()
	goal.Type = models.GOAL_TYPE_MONTHLY_SAVING
	require.NoError(t, validateGoalFields(goal))
	assert.Equal(t, int32(0), goal.TargetDate)
	assert.Equal(t, int64(0), goal.AccountId)
	assert.Equal(t, models.GOAL_ASSET_MODE_TOTAL_ASSETS, goal.AssetMode)
}

func TestParseAndFormatGoalDate(t *testing.T) {
	date, ok := models.ParseGoalDate("2026-12-18")
	assert.True(t, ok)
	assert.Equal(t, int32(20261218), date)
	assert.Equal(t, "2026-12-18", models.FormatNumericGoalDate(date))

	date, ok = models.ParseGoalDate("")
	assert.True(t, ok)
	assert.Equal(t, int32(0), date)
	assert.Equal(t, "", models.FormatNumericGoalDate(0))

	for _, text := range []string{"2026-02-30", "2026/12/18", "20261218", "2026-12", "0001-01-01"} {
		_, ok = models.ParseGoalDate(text)
		assert.False(t, ok, text)
	}
}

func TestCreateGoalForAccountBalance(t *testing.T) {
	c := initializeGoalServiceTest(t)

	insertGoalTestAccount(t, c, &models.Account{AccountId: 1001, Uid: 1, Name: "Savings", Currency: "EUR"})
	insertGoalTestAccount(t, c, &models.Account{AccountId: 1002, Uid: 1, Name: "Deleted", Currency: "EUR", Deleted: true})
	insertGoalTestAccount(t, c, &models.Account{AccountId: 1003, Uid: 2, Name: "Other user", Currency: "EUR"})
	insertGoalTestAccount(t, c, &models.Account{AccountId: 1004, Uid: 1, Name: "Parent", Currency: validators.ParentAccountCurrencyPlaceholder, Type: models.ACCOUNT_TYPE_MULTI_SUB_ACCOUNTS})

	newGoal := func(accountId int64, currency string) *models.Goal {
		return &models.Goal{
			Uid:          1,
			Type:         models.GOAL_TYPE_ACCOUNT_BALANCE,
			Name:         "Emergency fund",
			AccountId:    accountId,
			AssetMode:    models.GOAL_ASSET_MODE_NET_WORTH,
			TargetAmount: 1500000,
			StartAmount:  300000,
			Currency:     currency,
			StartDate:    20261218,
			TargetDate:   20270630,
		}
	}

	goal := newGoal(1001, "USD")
	require.NoError(t, Goals.CreateGoal(c, goal))
	assert.True(t, goal.GoalId > 0)
	assert.Equal(t, "EUR", goal.Currency)
	assert.Equal(t, models.GOAL_ASSET_MODE_TOTAL_ASSETS, goal.AssetMode)
	assert.Equal(t, int32(1), goal.DisplayOrder)

	assert.Equal(t, errs.ErrGoalAccountInvalid, Goals.CreateGoal(c, newGoal(1002, "EUR")))
	assert.Equal(t, errs.ErrGoalAccountInvalid, Goals.CreateGoal(c, newGoal(1003, "EUR")))
	assert.Equal(t, errs.ErrGoalAccountInvalid, Goals.CreateGoal(c, newGoal(9999, "EUR")))
	assert.Equal(t, errs.ErrGoalCurrencyInvalid, Goals.CreateGoal(c, newGoal(1004, validators.ParentAccountCurrencyPlaceholder)))

	parentGoal := newGoal(1004, "USD")
	require.NoError(t, Goals.CreateGoal(c, parentGoal))
	assert.Equal(t, "USD", parentGoal.Currency)
	assert.Equal(t, int32(2), parentGoal.DisplayOrder)

	goals, err := Goals.GetAllGoalsByUid(c, 1)
	require.NoError(t, err)
	require.Len(t, goals, 2)
	assert.Equal(t, goal.GoalId, goals[0].GoalId)
	assert.Equal(t, parentGoal.GoalId, goals[1].GoalId)

	resp := goals[0].ToGoalInfoResponse()
	assert.Equal(t, "2026-12-18", resp.StartDate)
	assert.Equal(t, "2027-06-30", resp.TargetDate)
	assert.Equal(t, int64(300000), resp.StartAmount)
}

func TestModifyGoalKeepsTypeAndStartAmount(t *testing.T) {
	c := initializeGoalServiceTest(t)

	goal := newSavingGoal(1)
	goal.StartAmount = 2500
	require.NoError(t, Goals.CreateGoal(c, goal))

	modified := &models.Goal{
		GoalId:       goal.GoalId,
		Uid:          1,
		Type:         models.GOAL_TYPE_TOTAL_ASSETS,
		Name:         "Save more",
		AssetMode:    models.GOAL_ASSET_MODE_NET_WORTH,
		TargetAmount: 150000,
		StartAmount:  999999,
		Currency:     "EUR",
		StartDate:    20270101,
		TargetDate:   20280101,
	}
	require.NoError(t, Goals.ModifyGoal(c, modified))

	saved, err := Goals.GetGoalByGoalId(c, 1, goal.GoalId)
	require.NoError(t, err)
	assert.Equal(t, models.GOAL_TYPE_MONTHLY_SAVING, saved.Type)
	assert.Equal(t, "Save more", saved.Name)
	assert.Equal(t, int64(150000), saved.TargetAmount)
	assert.Equal(t, int64(2500), saved.StartAmount)
	assert.Equal(t, "EUR", saved.Currency)
	assert.Equal(t, int32(20270101), saved.StartDate)
	assert.Equal(t, int32(0), saved.TargetDate)
	assert.Equal(t, models.GOAL_ASSET_MODE_TOTAL_ASSETS, saved.AssetMode)

	invalid := *modified
	invalid.TargetAmount = 0
	assert.Equal(t, errs.ErrGoalTargetAmountInvalid, Goals.ModifyGoal(c, &invalid))

	otherUser := *modified
	otherUser.Uid = 2
	assert.Equal(t, errs.ErrGoalNotFound, Goals.ModifyGoal(c, &otherUser))

	_, err = Goals.GetGoalByGoalId(c, 2, goal.GoalId)
	assert.Equal(t, errs.ErrGoalNotFound, err)
}

func TestModifyGoalUpdatesStartAmountWhenAssetModeChanges(t *testing.T) {
	c := initializeGoalServiceTest(t)

	goal := newSavingGoal(1)
	goal.Type = models.GOAL_TYPE_TOTAL_ASSETS
	goal.StartAmount = 2500
	require.NoError(t, Goals.CreateGoal(c, goal))

	sameMode := *goal
	sameMode.StartAmount = 999999
	require.NoError(t, Goals.ModifyGoal(c, &sameMode))

	saved, err := Goals.GetGoalByGoalId(c, 1, goal.GoalId)
	require.NoError(t, err)
	assert.Equal(t, int64(2500), saved.StartAmount)

	netWorth := *goal
	netWorth.AssetMode = models.GOAL_ASSET_MODE_NET_WORTH
	netWorth.StartAmount = 1200
	require.NoError(t, Goals.ModifyGoal(c, &netWorth))

	saved, err = Goals.GetGoalByGoalId(c, 1, goal.GoalId)
	require.NoError(t, err)
	assert.Equal(t, models.GOAL_ASSET_MODE_NET_WORTH, saved.AssetMode)
	assert.Equal(t, int64(1200), saved.StartAmount)
}

func TestDeleteGoals(t *testing.T) {
	c := initializeGoalServiceTest(t)

	first := newSavingGoal(1)
	second := newSavingGoal(1)
	otherUser := newSavingGoal(2)
	require.NoError(t, Goals.CreateGoal(c, first))
	require.NoError(t, Goals.CreateGoal(c, second))
	require.NoError(t, Goals.CreateGoal(c, otherUser))

	assert.Equal(t, errs.ErrGoalNotFound, Goals.DeleteGoal(c, 2, first.GoalId))
	require.NoError(t, Goals.DeleteGoal(c, 1, first.GoalId))
	assert.Equal(t, errs.ErrGoalNotFound, Goals.DeleteGoal(c, 1, first.GoalId))

	_, err := Goals.GetGoalByGoalId(c, 1, first.GoalId)
	assert.Equal(t, errs.ErrGoalNotFound, err)

	goals, err := Goals.GetAllGoalsByUid(c, 1)
	require.NoError(t, err)
	require.Len(t, goals, 1)
	assert.Equal(t, second.GoalId, goals[0].GoalId)

	require.NoError(t, Goals.DeleteAllGoals(c, 1))
	goals, err = Goals.GetAllGoalsByUid(c, 1)
	require.NoError(t, err)
	assert.Empty(t, goals)

	goals, err = Goals.GetAllGoalsByUid(c, 2)
	require.NoError(t, err)
	assert.Len(t, goals, 1)
}

func TestCreateGoalRejectsTooManyGoals(t *testing.T) {
	c := initializeGoalServiceTest(t)

	for i := 0; i < models.MaxGoalCountPerUser; i++ {
		goal := newSavingGoal(1)
		goal.GoalId = int64(i + 1)
		goal.DisplayOrder = int32(i + 1)
		_, err := Goals.UserDataDB(1).NewSession(c).Insert(goal)
		require.NoError(t, err)
	}

	assert.Equal(t, errs.ErrTooManyGoals, Goals.CreateGoal(c, newSavingGoal(1)))

	require.NoError(t, Goals.DeleteGoal(c, 1, 1))
	goal := newSavingGoal(1)
	require.NoError(t, Goals.CreateGoal(c, goal))
	assert.Equal(t, int32(models.MaxGoalCountPerUser+1), goal.DisplayOrder)
}

func TestSaveAndGetGoalPlan(t *testing.T) {
	c := initializeGoalServiceTest(t)

	plan, err := Goals.GetGoalPlan(c, 1)
	require.NoError(t, err)
	assert.Equal(t, "", plan.Content)

	_, err = Goals.SaveGoalPlan(c, 1, "# Plan\n- save 1k a month")
	require.NoError(t, err)
	_, err = Goals.SaveGoalPlan(c, 1, "# Plan v2")
	require.NoError(t, err)
	_, err = Goals.SaveGoalPlan(c, 2, "other user")
	require.NoError(t, err)

	plan, err = Goals.GetGoalPlan(c, 1)
	require.NoError(t, err)
	assert.Equal(t, "# Plan v2", plan.Content)
	assert.Greater(t, plan.CreatedUnixTime, int64(0))

	_, err = Goals.SaveGoalPlan(c, 1, strings.Repeat("é", models.GoalPlanMaxLength+1))
	assert.Equal(t, errs.ErrGoalPlanTooLong, err)
	_, err = Goals.SaveGoalPlan(c, 1, strings.Repeat("é", models.GoalPlanMaxLength))
	require.NoError(t, err)

	require.NoError(t, Goals.DeleteGoalPlan(c, 1))
	plan, err = Goals.GetGoalPlan(c, 1)
	require.NoError(t, err)
	assert.Equal(t, "", plan.Content)

	plan, err = Goals.GetGoalPlan(c, 2)
	require.NoError(t, err)
	assert.Equal(t, "other user", plan.Content)
}
