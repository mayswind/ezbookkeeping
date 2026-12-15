package mcp

import (
	"encoding/json/v2"
	"testing"

	"github.com/stretchr/testify/assert"

	"github.com/mayswind/ezbookkeeping/pkg/models"
)

func TestMCPAddTransactionToolHandlerCreateNewMCPAddTransactionResponse_TransactionId(t *testing.T) {
	transaction := &models.Transaction{
		TransactionId: 3859746356797112320,
		Type:          models.TRANSACTION_DB_TYPE_EXPENSE,
		AccountId:     1,
	}
	accountsMap := map[int64]*models.Account{
		1: {AccountId: 1, Category: models.ACCOUNT_CATEGORY_CASH, Balance: 98766},
	}

	_, textContents, err := MCPAddTransactionToolHandler.createNewMCPAddTransactionResponse(nil, transaction, accountsMap, false)
	assert.Nil(t, err)
	assert.Equal(t, 1, len(textContents))

	var response map[string]any
	assert.Nil(t, json.Unmarshal([]byte(textContents[0].Text), &response))
	assert.Equal(t, map[string]any{"id": "3859746356797112320", "success": true, "account_balance": "987.66"}, response)

	// a dry run does not save the transaction, so there is no id to return
	_, textContents, err = MCPAddTransactionToolHandler.createNewMCPAddTransactionResponse(nil, transaction, accountsMap, true)
	assert.Nil(t, err)
	assert.Equal(t, 1, len(textContents))

	response = nil
	assert.Nil(t, json.Unmarshal([]byte(textContents[0].Text), &response))
	assert.Equal(t, map[string]any{"success": true, "dry_run": true, "account_balance": "987.66"}, response)
}
