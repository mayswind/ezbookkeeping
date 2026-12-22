package models

const MaxTransactionNotesSize = 4 * 1024 * 1024 // 4MiB

// TransactionNotes represents the optional long text stored for a transaction
type TransactionNotes struct {
	Uid             int64  `xorm:"INDEX(IDX_transaction_notes_uid_deleted_transaction_id) NOT NULL"`
	Deleted         bool   `xorm:"INDEX(IDX_transaction_notes_uid_deleted_transaction_id) NOT NULL"`
	TransactionId   int64  `xorm:"PK INDEX(IDX_transaction_notes_uid_deleted_transaction_id)"`
	Content         []byte `xorm:"MEDIUMBLOB"`
	CreatedUnixTime int64
	UpdatedUnixTime int64
	DeletedUnixTime int64
}
