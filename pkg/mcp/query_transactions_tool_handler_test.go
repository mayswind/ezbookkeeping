package mcp

import (
	"testing"

	"github.com/gin-gonic/gin"
	"github.com/stretchr/testify/assert"

	"github.com/mayswind/ezbookkeeping/pkg/core"
	"github.com/mayswind/ezbookkeeping/pkg/models"
)

func TestMCPQueryTransactionsResponseWithTransferInTransaction(t *testing.T) {
	context := core.WrapWebContext(&gin.Context{}, nil)
	request := &MCPQueryTransactionsRequest{
		AccountName:    "Savings",
		Count:          100,
		Page:           1,
		ResponseFields: "id,currency,category_name,account_name",
	}
	accountsMap := map[int64]*models.Account{
		1: {AccountId: 1, Name: "Cash", Currency: "USD"},
		2: {AccountId: 2, Name: "Savings", Currency: "EUR"},
	}
	categoriesMap := map[int64]*models.TransactionCategory{
		10: {CategoryId: 10, Name: "Bank Transfer"},
	}
	transactions := []*models.Transaction{
		{
			TransactionId:        102,
			Type:                 models.TRANSACTION_DB_TYPE_TRANSFER_IN,
			CategoryId:           10,
			AccountId:            2,
			Amount:               900,
			RelatedId:            101,
			RelatedAccountId:     1,
			RelatedAccountAmount: 1000,
		},
		{
			TransactionId:        103,
			Type:                 models.TRANSACTION_DB_TYPE_TRANSFER_OUT,
			CategoryId:           10,
			AccountId:            2,
			Amount:               500,
			RelatedId:            104,
			RelatedAccountId:     1,
			RelatedAccountAmount: 550,
		},
	}

	structuredResponse, _, err := MCPQueryTransactionsToolHandler.createNewMCPQueryTransactionsResponse(context, request, transactions, 2, accountsMap, categoriesMap)

	assert.Nil(t, err)
	response, ok := structuredResponse.(MCPQueryTransactionsResponse)
	assert.True(t, ok)
	assert.Equal(t, []*MCPTransactionInfo{
		{
			Id:                     "101",
			Type:                   transactionTypeTransfer,
			Amount:                 "10.00",
			Currency:               "USD",
			SecondaryCategoryName:  "Bank Transfer",
			AccountName:            "Cash",
			DestinationAmount:      "9.00",
			DestinationCurrency:    "EUR",
			DestinationAccountName: "Savings",
		},
		{
			Id:                     "103",
			Type:                   transactionTypeTransfer,
			Amount:                 "5.00",
			Currency:               "EUR",
			SecondaryCategoryName:  "Bank Transfer",
			AccountName:            "Savings",
			DestinationAmount:      "5.50",
			DestinationCurrency:    "USD",
			DestinationAccountName: "Cash",
		},
	}, response.Transactions)
}
