package services

import (
	"path/filepath"
	"testing"

	"github.com/stretchr/testify/assert"

	"github.com/mayswind/ezbookkeeping/pkg/core"
	"github.com/mayswind/ezbookkeeping/pkg/datastore"
	"github.com/mayswind/ezbookkeeping/pkg/models"
	"github.com/mayswind/ezbookkeeping/pkg/settings"
	"github.com/mayswind/ezbookkeeping/pkg/uuid"
)

// These tests run the real TransactionService against a real (temporary) SQLite database,
// to check that the transaction name is stored, updated, cleared and kept in sync across transfer pairs.

const nameTestUid = int64(1001)

func setupNameTestDatabase(t *testing.T) core.Context {
	config := &settings.Config{
		DatabaseConfig: &settings.DatabaseConfig{
			DatabaseType: settings.Sqlite3DbType,
			DatabasePath: filepath.Join(t.TempDir(), "name_test.db"),
		},
		UuidGeneratorType: settings.InternalUuidGeneratorType,
		UuidServerId:      1,
	}

	assert.Nil(t, datastore.InitializeDataStore(config))
	assert.Nil(t, uuid.InitializeUuidGenerator(config))
	assert.Nil(t, datastore.Container.UserDataStore.SyncStructs(
		new(models.Account),
		new(models.Transaction),
		new(models.TransactionCategory),
		new(models.TransactionTagIndex),
		new(models.TransactionPictureInfo),
	))

	return core.NewNullContext()
}

func createNameTestAccount(t *testing.T, c core.Context, id int64, name string) {
	account := &models.Account{
		AccountId: id,
		Uid:       nameTestUid,
		Category:  models.ACCOUNT_CATEGORY_CASH,
		Type:      models.ACCOUNT_TYPE_SINGLE_ACCOUNT,
		Name:      name,
		Currency:  "USD",
		Color:     "000000",
	}

	_, err := datastore.Container.UserDataStore.Query(c, nameTestUid).Insert(account)
	assert.Nil(t, err)
}

func createNameTestCategory(t *testing.T, c core.Context, id int64, parentId int64, categoryType models.TransactionCategoryType, name string) {
	category := &models.TransactionCategory{
		CategoryId:       id,
		Uid:              nameTestUid,
		Type:             categoryType,
		ParentCategoryId: parentId,
		Name:             name,
		Color:            "000000",
	}

	_, err := datastore.Container.UserDataStore.Query(c, nameTestUid).Insert(category)
	assert.Nil(t, err)
}

func getNameTestTransaction(t *testing.T, c core.Context, id int64) *models.Transaction {
	transaction := &models.Transaction{}
	has, err := datastore.Container.UserDataStore.Query(c, nameTestUid).Where("transaction_id=?", id).Get(transaction)
	assert.Nil(t, err)
	assert.True(t, has)
	return transaction
}

func TestTransactionService_NameIsStoredAndNameOnlyEditPersists(t *testing.T) {
	c := setupNameTestDatabase(t)
	createNameTestAccount(t, c, 11, "Cash")
	createNameTestCategory(t, c, 31, models.LevelOneTransactionCategoryParentId, models.CATEGORY_TYPE_EXPENSE, "Food")
	createNameTestCategory(t, c, 21, 31, models.CATEGORY_TYPE_EXPENSE, "Coffee")

	created := &models.Transaction{
		Uid:             nameTestUid,
		Type:            models.TRANSACTION_DB_TYPE_EXPENSE,
		CategoryId:      21,
		AccountId:       11,
		TransactionTime: 1700000000000,
		Amount:          500,
		Name:            "Starbucks",
		Comment:         "morning latte",
	}
	assert.Nil(t, Transactions.CreateTransaction(c, created, nil, nil))

	stored := getNameTestTransaction(t, c, created.TransactionId)
	assert.Equal(t, "Starbucks", stored.Name)
	assert.Equal(t, "morning latte", stored.Comment)

	// edit only the name: nothing else changes
	edit := *stored
	edit.Name = "Blue Bottle"
	assert.Nil(t, Transactions.ModifyTransaction(c, &edit, false, 0, nil, nil, nil, nil))

	after := getNameTestTransaction(t, c, created.TransactionId)
	assert.Equal(t, "Blue Bottle", after.Name)
	assert.Equal(t, "morning latte", after.Comment)
	assert.Equal(t, int64(500), after.Amount)

	// clear the name
	clear := *after
	clear.Name = ""
	assert.Nil(t, Transactions.ModifyTransaction(c, &clear, false, 0, nil, nil, nil, nil))

	cleared := getNameTestTransaction(t, c, created.TransactionId)
	assert.Equal(t, "", cleared.Name)
	assert.Equal(t, "morning latte", cleared.Comment)
}

func TestTransactionService_NameOnlyEditKeepsTransferPairInSync(t *testing.T) {
	c := setupNameTestDatabase(t)
	createNameTestAccount(t, c, 11, "Cash")
	createNameTestAccount(t, c, 12, "Savings")
	createNameTestCategory(t, c, 32, models.LevelOneTransactionCategoryParentId, models.CATEGORY_TYPE_TRANSFER, "Transfers")
	createNameTestCategory(t, c, 22, 32, models.CATEGORY_TYPE_TRANSFER, "Savings transfer")

	out := &models.Transaction{
		Uid:                  nameTestUid,
		Type:                 models.TRANSACTION_DB_TYPE_TRANSFER_OUT,
		CategoryId:           22,
		AccountId:            11,
		TransactionTime:      1700000000000,
		Amount:               700,
		RelatedAccountId:     12,
		RelatedAccountAmount: 700,
		Name:                 "Move to savings",
	}
	assert.Nil(t, Transactions.CreateTransaction(c, out, nil, nil))

	other := getNameTestTransaction(t, c, out.RelatedId)
	assert.Equal(t, "Move to savings", other.Name, "the mirror row copies the name on create")

	edit := *getNameTestTransaction(t, c, out.TransactionId)
	edit.Name = "Rainy day fund"
	assert.Nil(t, Transactions.ModifyTransaction(c, &edit, false, 0, nil, nil, nil, nil))

	assert.Equal(t, "Rainy day fund", getNameTestTransaction(t, c, out.TransactionId).Name)
	assert.Equal(t, "Rainy day fund", getNameTestTransaction(t, c, out.RelatedId).Name, "the paired transfer-in row follows the edit")
}
