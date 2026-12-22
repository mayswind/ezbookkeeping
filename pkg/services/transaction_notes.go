package services

import (
	"github.com/mayswind/ezbookkeeping/pkg/core"
	"github.com/mayswind/ezbookkeeping/pkg/datastore"
	"github.com/mayswind/ezbookkeeping/pkg/errs"
	"github.com/mayswind/ezbookkeeping/pkg/models"
)

// TransactionNotesService represents transaction notes service
type TransactionNotesService struct {
	ServiceUsingDB
}

// Initialize a transaction notes service singleton instance
var (
	TransactionNotes = &TransactionNotesService{
		ServiceUsingDB: ServiceUsingDB{
			container: datastore.Container,
		},
	}
)

// GetTransactionNotes returns the transaction notes according to transaction id
func (s *TransactionNotesService) GetTransactionNotes(c core.Context, uid int64, transactionId int64) (*models.TransactionNotes, error) {
	if uid <= 0 {
		return nil, errs.ErrUserIdInvalid
	}

	if transactionId <= 0 {
		return nil, errs.ErrTransactionIdInvalid
	}

	notes := &models.TransactionNotes{}
	has, err := s.UserDataDB(uid).NewSession(c).Where("uid=? AND deleted=? AND transaction_id=?", uid, false, transactionId).Get(notes)

	if err != nil {
		return nil, err
	} else if !has {
		return nil, nil
	}

	return notes, nil
}
