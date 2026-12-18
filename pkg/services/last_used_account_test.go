//go:build cgo

package services

import (
	"testing"

	"github.com/stretchr/testify/require"
	"xorm.io/xorm"

	"github.com/mayswind/ezbookkeeping/pkg/core"
	"github.com/mayswind/ezbookkeeping/pkg/datastore"
	"github.com/mayswind/ezbookkeeping/pkg/models"
)

type lastUsedAccountTestDatabase struct {
	datastore.Database
	engine *xorm.Engine
}

func (db *lastUsedAccountTestDatabase) NewSession(c core.Context) datastore.DatabaseSession {
	return &datastore.XOrmSession{Session: db.engine.Context(datastore.NewXOrmContextAdapter(c))}
}

func TestGetLastUsedAccountId(t *testing.T) {
	engine, err := xorm.NewEngine("sqlite3", ":memory:")
	require.NoError(t, err)
	defer engine.Close()
	engine.SetMaxOpenConns(1)
	require.NoError(t, engine.Sync(new(models.Transaction)))

	store, err := datastore.NewDataStore(&lastUsedAccountTestDatabase{engine: engine})
	require.NoError(t, err)
	service := TransactionService{ServiceUsingDB: NewServiceUsingDB(&datastore.DataStoreContainer{UserDataStore: store})}
	c := core.NewNullContext()
	accountId, err := service.GetLastUsedAccountId(c, 1)
	require.NoError(t, err)
	require.Zero(t, accountId)

	_, err = engine.Insert(&[]models.Transaction{
		{Uid: 1, TransactionId: 1, Type: models.TRANSACTION_DB_TYPE_EXPENSE, AccountId: 11, CreatedUnixTime: 1, TransactionTime: 100},
		{Uid: 1, TransactionId: 2, Type: models.TRANSACTION_DB_TYPE_INCOME, AccountId: 12, CreatedUnixTime: 2, TransactionTime: 90},
		{Uid: 1, TransactionId: 3, Type: models.TRANSACTION_DB_TYPE_TRANSFER_OUT, AccountId: 13, CreatedUnixTime: 2, TransactionTime: 80},
		{Uid: 1, TransactionId: 4, Type: models.TRANSACTION_DB_TYPE_TRANSFER_IN, AccountId: 14, CreatedUnixTime: 2, TransactionTime: 81},
		{Uid: 1, TransactionId: 5, Type: models.TRANSACTION_DB_TYPE_EXPENSE, AccountId: 15, CreatedUnixTime: 3, TransactionTime: 101, ScheduledCreated: true},
		{Uid: 1, TransactionId: 6, Type: models.TRANSACTION_DB_TYPE_INCOME, AccountId: 16, CreatedUnixTime: 4, TransactionTime: 102, Deleted: true},
		{Uid: 1, TransactionId: 7, Type: models.TRANSACTION_DB_TYPE_MODIFY_BALANCE, AccountId: 17, CreatedUnixTime: 5, TransactionTime: 103},
		{Uid: 2, TransactionId: 8, Type: models.TRANSACTION_DB_TYPE_EXPENSE, AccountId: 18, CreatedUnixTime: 6, TransactionTime: 104},
	})
	require.NoError(t, err)
	accountId, err = service.GetLastUsedAccountId(c, 1)
	require.NoError(t, err)
	require.Equal(t, int64(13), accountId)
}
