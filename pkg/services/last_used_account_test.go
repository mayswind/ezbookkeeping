//go:build cgo

package services

import (
	"path/filepath"
	"testing"

	"github.com/stretchr/testify/require"

	"github.com/mayswind/ezbookkeeping/pkg/core"
	"github.com/mayswind/ezbookkeeping/pkg/datastore"
	"github.com/mayswind/ezbookkeeping/pkg/errs"
	"github.com/mayswind/ezbookkeeping/pkg/models"
	"github.com/mayswind/ezbookkeeping/pkg/settings"
	"github.com/mayswind/ezbookkeeping/pkg/utils"
	"github.com/mayswind/ezbookkeeping/pkg/uuid"
)

func TestLastUsedAccountPersistence(t *testing.T) {
	originalStores, originalUuid := *datastore.Container, *uuid.Container
	t.Cleanup(func() {
		*datastore.Container, *uuid.Container = originalStores, originalUuid
	})

	config := &settings.Config{
		DatabaseConfig: &settings.DatabaseConfig{
			DatabaseType: settings.Sqlite3DbType,
			DatabasePath: filepath.Join(t.TempDir(), "accounts.db"),
		},
		UuidGeneratorType: settings.InternalUuidGeneratorType,
	}
	require.NoError(t, datastore.InitializeDataStore(config))
	require.NoError(t, uuid.InitializeUuidGenerator(config))
	db := datastore.Container.UserDataStore
	require.NoError(t, db.SyncStructs(new(models.User), new(models.Account), new(models.Transaction),
		new(models.TransactionCategory), new(models.TransactionTagIndex), new(models.TransactionPictureInfo)))

	c := core.NewNullContext()
	const uid, cash, card int64 = 1, 11, 12
	_, err := db.Query(c, uid).Insert(&models.User{Uid: uid, DefaultAccountId: models.DefaultAccountLastUsed})
	require.NoError(t, err)
	_, err = db.Query(c, uid).Insert(&[]models.Account{
		{Uid: uid, AccountId: cash, Type: models.ACCOUNT_TYPE_SINGLE_ACCOUNT, Currency: "ARS"},
		{Uid: uid, AccountId: card, Type: models.ACCOUNT_TYPE_SINGLE_ACCOUNT, Currency: "ARS"},
	})
	require.NoError(t, err)
	_, err = db.Query(c, uid).Insert(&[]models.TransactionCategory{
		{Uid: uid, CategoryId: 1, Type: models.CATEGORY_TYPE_EXPENSE},
		{Uid: uid, CategoryId: 2, ParentCategoryId: 1, Type: models.CATEGORY_TYPE_EXPENSE},
		{Uid: uid, CategoryId: 3, Type: models.CATEGORY_TYPE_TRANSFER},
		{Uid: uid, CategoryId: 4, ParentCategoryId: 3, Type: models.CATEGORY_TYPE_TRANSFER},
	})
	require.NoError(t, err)

	expense := func(accountId, timestamp int64) *models.Transaction {
		return &models.Transaction{
			Uid: uid, AccountId: accountId, Amount: 100, Type: models.TRANSACTION_DB_TYPE_EXPENSE,
			CategoryId: 2, TransactionTime: utils.GetMinTransactionTimeFromUnixTime(timestamp),
		}
	}
	checkProfile := func(want int64) {
		t.Helper()
		user, err := Users.GetUserById(c, uid)
		require.NoError(t, err)
		info := user.ToUserBasicInfo("", "")
		require.Equal(t, models.DefaultAccountLastUsed, info.DefaultAccountId)
		require.Equal(t, want, info.LastUsedAccountId)
	}

	checkProfile(0)
	balance := &models.Transaction{
		Uid: uid, AccountId: cash, Amount: 500, Type: models.TRANSACTION_DB_TYPE_MODIFY_BALANCE,
		TransactionTime: utils.GetMinTransactionTimeFromUnixTime(10),
	}
	require.NoError(t, Transactions.CreateTransaction(c, balance, nil, nil, true))
	checkProfile(0)
	require.NoError(t, Transactions.CreateTransaction(c, expense(cash, 100), nil, nil, true))
	checkProfile(cash)
	last := expense(card, 90)
	require.NoError(t, Transactions.CreateTransaction(c, last, nil, nil, true))
	checkProfile(card)

	last.AccountId = cash
	require.NoError(t, Transactions.ModifyTransaction(c, last, false, 0, nil, nil, nil, nil))
	checkProfile(card)
	require.NoError(t, Transactions.DeleteTransaction(c, uid, last.TransactionId))
	checkProfile(card)

	scheduled := expense(cash, 105)
	scheduled.ScheduledCreated = true
	require.NoError(t, Transactions.CreateTransaction(c, scheduled, nil, nil, false))
	checkProfile(card)

	// File imports use individual creates and CLI imports use batches.
	require.NoError(t, Transactions.CreateTransaction(c, expense(cash, 110), nil, nil, false))
	require.NoError(t, Transactions.BatchCreateTransactions(c, uid, []*models.Transaction{expense(cash, 120)}, nil, false, nil))
	checkProfile(card)

	batch := []*models.Transaction{expense(card, 150), expense(cash, 130)}
	require.NoError(t, Transactions.BatchCreateTransactions(c, uid, batch, nil, true, nil))
	checkProfile(cash)
	failedBatch := []*models.Transaction{expense(card, 160), expense(999, 170)}
	require.ErrorIs(t, Transactions.BatchCreateTransactions(c, uid, failedBatch, nil, true, nil), errs.ErrSourceAccountNotFound)
	_, err = Transactions.GetTransactionByTransactionId(c, uid, failedBatch[0].TransactionId)
	require.ErrorIs(t, err, errs.ErrTransactionNotFound)
	checkProfile(cash)

	transfer := &models.Transaction{
		Uid: uid, AccountId: card, RelatedAccountId: cash, Amount: 100, RelatedAccountAmount: 100,
		Type: models.TRANSACTION_DB_TYPE_TRANSFER_OUT, CategoryId: 4, TransactionTime: utils.GetMinTransactionTimeFromUnixTime(180),
	}
	require.NoError(t, Transactions.CreateTransaction(c, transfer, nil, nil, true))
	checkProfile(card)

	// A failure while remembering the account must roll back the entry too.
	_, err = db.Query(c, uid).Exec("CREATE TRIGGER reject_account BEFORE UPDATE OF last_used_account_id ON user BEGIN SELECT RAISE(ABORT, 'write failed'); END")
	require.NoError(t, err)
	failed := expense(cash, 190)
	require.ErrorContains(t, Transactions.CreateTransaction(c, failed, nil, nil, true), "write failed")
	_, err = Transactions.GetTransactionByTransactionId(c, uid, failed.TransactionId)
	require.ErrorIs(t, err, errs.ErrTransactionNotFound)
	checkProfile(card)
}
