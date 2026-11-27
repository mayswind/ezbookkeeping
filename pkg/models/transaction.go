package models

import (
	"fmt"
	"math/big"
	"strings"
	"time"

	"github.com/mayswind/ezbookkeeping/pkg/core"
	"github.com/mayswind/ezbookkeeping/pkg/errs"
	"github.com/mayswind/ezbookkeeping/pkg/utils"
)

const MinimumTransactionAmount = -999999999999999
const MaximumTransactionAmount = 999999999999999
const MaximumTagsCountOfTransaction = 10
const MaximumPicturesCountOfTransaction = 10
const MaximumTransactionNameLength = 128

// TransactionType represents transaction type
type TransactionType byte

// Transaction types
const (
	TRANSACTION_TYPE_MODIFY_BALANCE TransactionType = 1
	TRANSACTION_TYPE_INCOME         TransactionType = 2
	TRANSACTION_TYPE_EXPENSE        TransactionType = 3
	TRANSACTION_TYPE_TRANSFER       TransactionType = 4
)

// ToTransactionDbType returns the transaction db type for this enum
func (t TransactionType) ToTransactionDbType() (TransactionDbType, error) {
	if t == TRANSACTION_TYPE_MODIFY_BALANCE {
		return TRANSACTION_DB_TYPE_MODIFY_BALANCE, nil
	} else if t == TRANSACTION_TYPE_EXPENSE {
		return TRANSACTION_DB_TYPE_EXPENSE, nil
	} else if t == TRANSACTION_TYPE_INCOME {
		return TRANSACTION_DB_TYPE_INCOME, nil
	} else if t == TRANSACTION_TYPE_TRANSFER {
		return TRANSACTION_DB_TYPE_TRANSFER_OUT, nil
	} else {
		return 0, errs.ErrTransactionTypeInvalid
	}
}

// TransactionRelatedAccountType represents related account type in transaction
type TransactionRelatedAccountType byte

// Transaction relation types
const (
	TRANSACTION_RELATED_ACCOUNT_TYPE_TRANSFER_FROM TransactionRelatedAccountType = 1
	TRANSACTION_RELATED_ACCOUNT_TYPE_TRANSFER_TO   TransactionRelatedAccountType = 2
)

// TransactionDbType represents transaction type in database
type TransactionDbType byte

// Transaction db types
const (
	TRANSACTION_DB_TYPE_MODIFY_BALANCE TransactionDbType = 1
	TRANSACTION_DB_TYPE_INCOME         TransactionDbType = 2
	TRANSACTION_DB_TYPE_EXPENSE        TransactionDbType = 3
	TRANSACTION_DB_TYPE_TRANSFER_OUT   TransactionDbType = 4
	TRANSACTION_DB_TYPE_TRANSFER_IN    TransactionDbType = 5
)

// String returns a textual representation of the transaction types for db enum
func (t TransactionDbType) String() string {
	switch t {
	case TRANSACTION_DB_TYPE_MODIFY_BALANCE:
		return "Modify Balance"
	case TRANSACTION_DB_TYPE_INCOME:
		return "Income"
	case TRANSACTION_DB_TYPE_EXPENSE:
		return "Expense"
	case TRANSACTION_DB_TYPE_TRANSFER_OUT:
		return "Transfer Out"
	case TRANSACTION_DB_TYPE_TRANSFER_IN:
		return "Transfer In"
	default:
		return fmt.Sprintf("Invalid(%d)", int(t))
	}
}

// ToTransactionType returns the transaction type for this db enum
func (t TransactionDbType) ToTransactionType() (TransactionType, error) {
	if t == TRANSACTION_DB_TYPE_MODIFY_BALANCE {
		return TRANSACTION_TYPE_MODIFY_BALANCE, nil
	} else if t == TRANSACTION_DB_TYPE_EXPENSE {
		return TRANSACTION_TYPE_EXPENSE, nil
	} else if t == TRANSACTION_DB_TYPE_INCOME {
		return TRANSACTION_TYPE_INCOME, nil
	} else if t == TRANSACTION_DB_TYPE_TRANSFER_OUT {
		return TRANSACTION_TYPE_TRANSFER, nil
	} else if t == TRANSACTION_DB_TYPE_TRANSFER_IN {
		return TRANSACTION_TYPE_TRANSFER, nil
	} else {
		return 0, errs.ErrTransactionTypeInvalid
	}
}

// ToTransactionRelatedAccountType returns the related account type for this db enum
func (t TransactionDbType) ToTransactionRelatedAccountType() (TransactionRelatedAccountType, error) {
	if t == TRANSACTION_DB_TYPE_TRANSFER_OUT {
		return TRANSACTION_RELATED_ACCOUNT_TYPE_TRANSFER_TO, nil
	} else if t == TRANSACTION_DB_TYPE_TRANSFER_IN {
		return TRANSACTION_RELATED_ACCOUNT_TYPE_TRANSFER_FROM, nil
	} else {
		return 0, errs.ErrTransactionTypeInvalid
	}
}

// TransactionTagFilterValue represents transaction tag filter value for no tag
const TransactionNoTagFilterValue = "none"

// TransactionTagFilterType represents transaction tag filter type
type TransactionTagFilterType byte

// Transaction tag filter types
const (
	TRANSACTION_TAG_FILTER_HAS_ANY     TransactionTagFilterType = 0
	TRANSACTION_TAG_FILTER_HAS_ALL     TransactionTagFilterType = 1
	TRANSACTION_TAG_FILTER_NOT_HAS_ANY TransactionTagFilterType = 2
	TRANSACTION_TAG_FILTER_NOT_HAS_ALL TransactionTagFilterType = 3
)

// Transaction represents transaction data stored in database
type Transaction struct {
	TransactionId        int64             `xorm:"PK"`
	Uid                  int64             `xorm:"UNIQUE(UQE_transaction_uid_time) INDEX(IDX_transaction_uid_deleted_time) INDEX(IDX_transaction_uid_deleted_type_time) INDEX(IDX_transaction_uid_deleted_type_account_id_time) INDEX(IDX_transaction_uid_deleted_category_id_time) INDEX(IDX_transaction_uid_deleted_account_id_time) INDEX(IDX_transaction_uid_deleted_time_longitude_latitude) NOT NULL"`
	Deleted              bool              `xorm:"INDEX(IDX_transaction_uid_deleted_time) INDEX(IDX_transaction_uid_deleted_type_time) INDEX(IDX_transaction_uid_deleted_type_account_id_time) INDEX(IDX_transaction_uid_deleted_category_id_time) INDEX(IDX_transaction_uid_deleted_account_id_time) INDEX(IDX_transaction_uid_deleted_time_longitude_latitude) NOT NULL"`
	Type                 TransactionDbType `xorm:"INDEX(IDX_transaction_uid_deleted_type_time) INDEX(IDX_transaction_uid_deleted_type_account_id_time) NOT NULL"`
	CategoryId           int64             `xorm:"INDEX(IDX_transaction_uid_deleted_category_id_time) NOT NULL"`
	AccountId            int64             `xorm:"INDEX(IDX_transaction_uid_deleted_account_id_time) INDEX(IDX_transaction_uid_deleted_type_account_id_time) NOT NULL"`
	TransactionTime      int64             `xorm:"UNIQUE(UQE_transaction_uid_time) INDEX(IDX_transaction_uid_deleted_time) INDEX(IDX_transaction_uid_deleted_type_time) INDEX(IDX_transaction_uid_deleted_type_account_id_time) INDEX(IDX_transaction_uid_deleted_category_id_time) INDEX(IDX_transaction_uid_deleted_account_id_time) NOT NULL"`
	TimezoneUtcOffset    int16             `xorm:"NOT NULL"`
	Amount               int64             `xorm:"NOT NULL"`
	RelatedId            int64             `xorm:"NOT NULL"`
	RelatedAccountId     int64             `xorm:"NOT NULL"`
	RelatedAccountAmount int64             `xorm:"NOT NULL"`
	HideAmount           bool              `xorm:"NOT NULL"`
	Name                 string            `xorm:"VARCHAR(128) NOT NULL DEFAULT ''"`
	Comment              string            `xorm:"VARCHAR(255) NOT NULL"`
	GeoLongitude         float64           `xorm:"INDEX(IDX_transaction_uid_deleted_time_longitude_latitude)"`
	GeoLatitude          float64           `xorm:"INDEX(IDX_transaction_uid_deleted_time_longitude_latitude)"`
	CreatedIp            string            `xorm:"VARCHAR(39)"`
	ScheduledCreated     bool
	CreatedUnixTime      int64
	UpdatedUnixTime      int64
	DeletedUnixTime      int64
}

// TransactionWithAccountBalance represents a transaction item with account balance
type TransactionWithAccountBalance struct {
	*Transaction
	AccountOpeningBalance *big.Int
	AccountClosingBalance *big.Int
}

// TransactionGeoLocationRequest represents all parameters of transaction geographic location info update request
type TransactionGeoLocationRequest struct {
	Latitude  float64 `json:"latitude" binding:"required"`
	Longitude float64 `json:"longitude" binding:"required"`
}

// TransactionCreateRequest represents all parameters of transaction creation request
type TransactionCreateRequest struct {
	Type                 TransactionType                `json:"type" binding:"required"`
	CategoryId           int64                          `json:"categoryId,string"`
	Time                 int64                          `json:"time" binding:"required,min=1"`
	UtcOffset            int16                          `json:"utcOffset" binding:"min=-720,max=840"`
	SourceAccountId      int64                          `json:"sourceAccountId,string" binding:"required,min=1"`
	DestinationAccountId int64                          `json:"destinationAccountId,string" binding:"min=0"`
	SourceAmount         int64                          `json:"sourceAmount" binding:"validTransactionAmount"`
	DestinationAmount    int64                          `json:"destinationAmount" binding:"validTransactionAmount"`
	HideAmount           bool                           `json:"hideAmount"`
	TagIds               []string                       `json:"tagIds"`
	PictureIds           []string                       `json:"pictureIds"`
	Name                 string                         `json:"name" binding:"max=128"`
	Comment              string                         `json:"comment" binding:"max=255"`
	GeoLocation          *TransactionGeoLocationRequest `json:"geoLocation" binding:"omitempty"`
	ClientSessionId      string                         `json:"clientSessionId"`
}

// TransactionModifyRequest represents all parameters of transaction modification request
type TransactionModifyRequest struct {
	Id                   int64                          `json:"id,string" binding:"required,min=1"`
	Type                 TransactionType                `json:"type" binding:"required"`
	CategoryId           int64                          `json:"categoryId,string"`
	Time                 int64                          `json:"time" binding:"required,min=1"`
	UtcOffset            int16                          `json:"utcOffset" binding:"min=-720,max=840"`
	SourceAccountId      int64                          `json:"sourceAccountId,string" binding:"required,min=1"`
	DestinationAccountId int64                          `json:"destinationAccountId,string" binding:"min=0"`
	SourceAmount         int64                          `json:"sourceAmount" binding:"validTransactionAmount"`
	DestinationAmount    int64                          `json:"destinationAmount" binding:"validTransactionAmount"`
	HideAmount           bool                           `json:"hideAmount"`
	TagIds               []string                       `json:"tagIds"`
	PictureIds           []string                       `json:"pictureIds"`
	Name                 string                         `json:"name" binding:"max=128"`
	Comment              string                         `json:"comment" binding:"max=255"`
	GeoLocation          *TransactionGeoLocationRequest `json:"geoLocation" binding:"omitempty"`
}

// TransactionCreateBatchRequest represents all parameters of transaction creation batch request
type TransactionCreateBatchRequest struct {
	Transactions    []*TransactionCreateRequest `json:"transactions"`
}

// TransactionImportRequest represents all parameters of transaction import request
type TransactionImportRequest struct {
	Transactions    []*TransactionCreateRequest `json:"transactions"`
	ClientSessionId string                      `json:"clientSessionId"`
}

// TransactionImportResponse represents the result and committed progress of transaction import
type TransactionImportResponse struct {
	Finished      bool `json:"finished"`
	ImportedCount int  `json:"importedCount"`
	TotalCount    int  `json:"totalCount"`
}

// TransactionImportProcessRequest represents all parameters of transaction import process request
type TransactionImportProcessRequest struct {
	ClientSessionId string `form:"client_session_id"`
}

type TransactionTagFilter struct {
	TagIds []int64
	Type   TransactionTagFilterType
}

// TransactionCountRequest represents transaction count request
type TransactionCountRequest struct {
	Type             TransactionType `form:"type" binding:"min=0,max=4"`
	CategoryIds      string          `form:"category_ids"`
	AccountIds       string          `form:"account_ids"`
	TagFilter        string          `form:"tag_filter" binding:"validTagFilter"`
	AmountFilter     string          `form:"amount_filter" binding:"validAmountFilter"`
	Keyword          string          `form:"keyword"`
	MatchMode        core.MatchMode  `form:"match_mode" binding:"min=0,max=1"`
	MustHavePictures bool            `form:"must_have_pictures"`
	MaxTime          int64           `form:"max_time" binding:"min=0"` // Transaction time sequence id
	MinTime          int64           `form:"min_time" binding:"min=0"` // Transaction time sequence id
}

// TransactionListByMaxTimeRequest represents all parameters of transaction listing by max time request
type TransactionListByMaxTimeRequest struct {
	Type             TransactionType `form:"type" binding:"min=0,max=4"`
	CategoryIds      string          `form:"category_ids"`
	AccountIds       string          `form:"account_ids"`
	TagFilter        string          `form:"tag_filter" binding:"validTagFilter"`
	AmountFilter     string          `form:"amount_filter" binding:"validAmountFilter"`
	Keyword          string          `form:"keyword"`
	MatchMode        core.MatchMode  `form:"match_mode" binding:"min=0,max=1"`
	MustHavePictures bool            `form:"must_have_pictures"`
	MaxTime          int64           `form:"max_time" binding:"min=0"` // Transaction time sequence id
	MinTime          int64           `form:"min_time" binding:"min=0"` // Transaction time sequence id
	Page             int32           `form:"page" binding:"min=0"`
	Count            int32           `form:"count" binding:"required,min=1,max=50"`
	WithCount        bool            `form:"with_count"`
	WithPictures     bool            `form:"with_pictures"`
	TrimAccount      bool            `form:"trim_account"`
	TrimCategory     bool            `form:"trim_category"`
	TrimTag          bool            `form:"trim_tag"`
}

// TransactionListInMonthByPageRequest represents all parameters of transaction listing by month request
type TransactionListInMonthByPageRequest struct {
	Year             int32           `form:"year" binding:"required,min=1"`
	Month            int32           `form:"month" binding:"required,min=1"`
	Type             TransactionType `form:"type" binding:"min=0,max=4"`
	CategoryIds      string          `form:"category_ids"`
	AccountIds       string          `form:"account_ids"`
	TagFilter        string          `form:"tag_filter" binding:"validTagFilter"`
	AmountFilter     string          `form:"amount_filter" binding:"validAmountFilter"`
	Keyword          string          `form:"keyword"`
	MatchMode        core.MatchMode  `form:"match_mode" binding:"min=0,max=1"`
	MustHavePictures bool            `form:"must_have_pictures"`
	WithPictures     bool            `form:"with_pictures"`
	TrimAccount      bool            `form:"trim_account"`
	TrimCategory     bool            `form:"trim_category"`
	TrimTag          bool            `form:"trim_tag"`
}

// TransactionAllListRequest represents all parameters of all transaction listing request
type TransactionAllListRequest struct {
	Type             TransactionType `form:"type" binding:"min=0,max=4"`
	CategoryIds      string          `form:"category_ids"`
	AccountIds       string          `form:"account_ids"`
	TagFilter        string          `form:"tag_filter" binding:"validTagFilter"`
	AmountFilter     string          `form:"amount_filter" binding:"validAmountFilter"`
	Keyword          string          `form:"keyword"`
	MatchMode        core.MatchMode  `form:"match_mode" binding:"min=0,max=1"`
	MustHavePictures bool            `form:"must_have_pictures"`
	StartTime        int64           `form:"start_time" binding:"min=0"`
	EndTime          int64           `form:"end_time" binding:"min=0"`
	WithPictures     bool            `form:"with_pictures"`
	TrimAccount      bool            `form:"trim_account"`
	TrimCategory     bool            `form:"trim_category"`
	TrimTag          bool            `form:"trim_tag"`
}

// TransactionReconciliationStatementRequest represents all parameters of transaction reconciliation statement request
type TransactionReconciliationStatementRequest struct {
	AccountId int64 `form:"account_id,string" binding:"required,min=1"`
	StartTime int64 `form:"start_time"`
	EndTime   int64 `form:"end_time"`
}

// TransactionStatisticRequest represents all parameters of transaction statistic request
type TransactionStatisticRequest struct {
	StartTime              int64          `form:"start_time" binding:"min=0"`
	EndTime                int64          `form:"end_time" binding:"min=0"`
	TagFilter              string         `form:"tag_filter" binding:"validTagFilter"`
	Keyword                string         `form:"keyword"`
	MatchMode              core.MatchMode `form:"match_mode" binding:"min=0,max=1"`
	UseTransactionTimezone bool           `form:"use_transaction_timezone"`
}

// TransactionStatisticTrendsRequest represents all parameters of transaction statistic trends request
type TransactionStatisticTrendsRequest struct {
	YearMonthRangeRequest
	TagFilter              string         `form:"tag_filter" binding:"validTagFilter"`
	Keyword                string         `form:"keyword"`
	MatchMode              core.MatchMode `form:"match_mode" binding:"min=0,max=1"`
	UseTransactionTimezone bool           `form:"use_transaction_timezone"`
}

// TransactionStatisticAssetTrendsRequest represents all parameters of transaction statistic asset trends request
type TransactionStatisticAssetTrendsRequest struct {
	StartTime int64 `form:"start_time"`
	EndTime   int64 `form:"end_time"`
}

// TransactionAmountsRequest represents all parameters of transaction amounts request
type TransactionAmountsRequest struct {
	Query                  string `form:"query"`
	ExcludeAccountIds      string `form:"exclude_account_ids"`
	ExcludeCategoryIds     string `form:"exclude_category_ids"`
	TagFilter              string `form:"tag_filter"`
	UseTransactionTimezone bool   `form:"use_transaction_timezone"`
}

// TransactionDailyAmountsRequest represents all parameters of transaction daily amounts request
type TransactionDailyAmountsRequest struct {
	StartTime              int64  `form:"start_time" binding:"required,min=1"`
	EndTime                int64  `form:"end_time" binding:"required,min=1"`
	ExcludeAccountIds      string `form:"exclude_account_ids"`
	ExcludeCategoryIds     string `form:"exclude_category_ids"`
	TagFilter              string `form:"tag_filter"`
	UseTransactionTimezone bool   `form:"use_transaction_timezone"`
}

// TransactionAmountsRequestItem represents an item of transaction amounts request
type TransactionAmountsRequestItem struct {
	Name      string
	StartTime int64
	EndTime   int64
}

// TransactionGetRequest represents all parameters of transaction getting request
type TransactionGetRequest struct {
	Id           int64 `form:"id,string" binding:"required,min=1"`
	WithPictures bool  `form:"with_pictures"`
	TrimAccount  bool  `form:"trim_account"`
	TrimCategory bool  `form:"trim_category"`
	TrimTag      bool  `form:"trim_tag"`
}

// TransactionBatchUpdateCategoryRequest represents all parameters of transaction batch update category request
type TransactionBatchUpdateCategoryRequest struct {
	TransactionIds []string `json:"transactionIds" binding:"required"`
	CategoryId     int64    `json:"categoryId,string" binding:"required"`
}

// TransactionBatchUpdateAccountRequest represents all parameters of transaction batch update account request
type TransactionBatchUpdateAccountRequest struct {
	TransactionIds       []string `json:"transactionIds" binding:"required"`
	AccountId            int64    `json:"accountId,string" binding:"required"`
	IsDestinationAccount bool     `json:"isDestinationAccount"`
}

// TransactionBatchAddTagsRequest represents all parameters of transaction batch add tags request
type TransactionBatchAddTagsRequest struct {
	TransactionIds []string `json:"transactionIds" binding:"required"`
	TagIds         []string `json:"tagIds" binding:"required"`
}

// TransactionBatchRemoveTagsRequest represents all parameters of transaction batch remove tags request
type TransactionBatchRemoveTagsRequest struct {
	TransactionIds []string `json:"transactionIds" binding:"required"`
	TagIds         []string `json:"tagIds" binding:"required"`
}

// TransactionBatchClearTagsRequest represents all parameters of transaction batch clear tags request
type TransactionBatchClearTagsRequest struct {
	TransactionIds []string `json:"transactionIds" binding:"required"`
}

// TransactionMoveBetweenAccountsRequest represents all parameters of moving all transactions between accounts request
type TransactionMoveBetweenAccountsRequest struct {
	FromAccountId int64 `json:"fromAccountId,string" binding:"required,min=1"`
	ToAccountId   int64 `json:"toAccountId,string" binding:"required,min=1"`
}

// TransactionDeleteRequest represents all parameters of transaction deleting request
type TransactionDeleteRequest struct {
	Id int64 `json:"id,string" binding:"required,min=1"`
}

// TransactionBatchDeleteRequest represents all parameters of transaction batch deleting request
type TransactionBatchDeleteRequest struct {
	Ids      []string `json:"ids,string" binding:"required"`
	Password string   `json:"password" binding:"omitempty,min=6,max=128"`
}

// YearMonthRangeRequest represents all parameters of a request with year and month range
type YearMonthRangeRequest struct {
	StartYearMonth string `form:"start_year_month"`
	EndYearMonth   string `form:"end_year_month"`
}

// TransactionGeoLocationResponse represents a view-object of transaction geographic location info
type TransactionGeoLocationResponse struct {
	Latitude  float64 `json:"latitude"`
	Longitude float64 `json:"longitude"`
}

// TransactionInfoResponse represents a view-object of transaction
type TransactionInfoResponse struct {
	Id                   int64                                    `json:"id,string"`
	TimeSequenceId       int64                                    `json:"timeSequenceId,string"`
	Type                 TransactionType                          `json:"type"`
	CategoryId           int64                                    `json:"categoryId,string"`
	Category             *TransactionCategoryInfoResponse         `json:"category,omitempty"`
	Time                 int64                                    `json:"time"`
	UtcOffset            int16                                    `json:"utcOffset"`
	SourceAccountId      int64                                    `json:"sourceAccountId,string"`
	SourceAccount        *AccountInfoResponse                     `json:"sourceAccount,omitempty"`
	DestinationAccountId int64                                    `json:"destinationAccountId,string,omitempty"`
	DestinationAccount   *AccountInfoResponse                     `json:"destinationAccount,omitempty"`
	SourceAmount         int64                                    `json:"sourceAmount"`
	DestinationAmount    *int64                                   `json:"destinationAmount,omitempty"`
	HideAmount           bool                                     `json:"hideAmount"`
	TagIds               []string                                 `json:"tagIds"`
	Tags                 []*TransactionTagInfoResponse            `json:"tags,omitempty"`
	Pictures             TransactionPictureInfoBasicResponseSlice `json:"pictures,omitempty"`
	Name                 string                                   `json:"name"`
	Comment              string                                   `json:"comment"`
	GeoLocation          *TransactionGeoLocationResponse          `json:"geoLocation,omitempty"`
	Editable             bool                                     `json:"editable"`
}

// TransactionCountResponse represents transaction count response
type TransactionCountResponse struct {
	TotalCount int64 `json:"totalCount"`
}

// TransactionInfoPageWrapperResponse represents a response of transaction which contains items and next id
type TransactionInfoPageWrapperResponse struct {
	Items              TransactionInfoResponseSlice `json:"items"`
	NextTimeSequenceId *int64                       `json:"nextTimeSequenceId,string"`
	TotalCount         *int64                       `json:"totalCount,omitempty"`
}

// TransactionInfoPageWrapperResponse2 represents a response of transaction which contains items and count
type TransactionInfoPageWrapperResponse2 struct {
	Items      TransactionInfoResponseSlice `json:"items"`
	TotalCount int64                        `json:"totalCount"`
}

// TransactionReconciliationStatementResponseItem represents a transaction reconciliation statement response
type TransactionReconciliationStatementResponseItem struct {
	*TransactionInfoResponse
	AccountOpeningBalance string `json:"accountOpeningBalance"`
	AccountClosingBalance string `json:"accountClosingBalance"`
}

// TransactionReconciliationStatementResponse represents the response of all transaction reconciliation statement response
type TransactionReconciliationStatementResponse struct {
	Transactions   []*TransactionReconciliationStatementResponseItem `json:"transactions"`
	TotalInflows   string                                            `json:"totalInflows"`
	TotalOutflows  string                                            `json:"totalOutflows"`
	OpeningBalance string                                            `json:"openingBalance"`
	ClosingBalance string                                            `json:"closingBalance"`
}

// TransactionUnreconciledCountRequest represents the request for unreconciled transaction counts
type TransactionUnreconciledCountRequest struct {
	AccountIds string `form:"account_ids"`
}

// TransactionUnreconciledCountItem represents the unreconciled transaction count of an account
type TransactionUnreconciledCountItem struct {
	AccountId int64 `json:"accountId,string"`
	Count     int64 `json:"count"`
}

// TransactionUnreconciledCountResponse represents the response of unreconciled transaction counts
type TransactionUnreconciledCountResponse struct {
	Items []*TransactionUnreconciledCountItem `json:"items"`
}

// TransactionStatisticResponse represents transaction statistic response
type TransactionStatisticResponse struct {
	StartTime int64                               `json:"startTime"`
	EndTime   int64                               `json:"endTime"`
	Items     []*TransactionStatisticResponseItem `json:"items"`
}

// TransactionStatisticResponseItem represents total amount item for a response
type TransactionStatisticResponseItem struct {
	CategoryId         int64                         `json:"categoryId,string"`
	AccountId          int64                         `json:"accountId,string"`
	RelatedAccountId   int64                         `json:"relatedAccountId,string,omitempty"`
	RelatedAccountType TransactionRelatedAccountType `json:"relatedAccountType,omitempty"`
	TotalAmount        string                        `json:"amount"`
}

// TransactionStatisticTrendsResponseItem represents the data within each statistic interval
type TransactionStatisticTrendsResponseItem struct {
	Year  int32                               `json:"year"`
	Month int32                               `json:"month"`
	Items []*TransactionStatisticResponseItem `json:"items"`
}

// TransactionStatisticAssetTrendsResponseItem represents the data within each statistic interval
type TransactionStatisticAssetTrendsResponseItem struct {
	Year  int32                                              `json:"year"`
	Month int32                                              `json:"month"`
	Day   int32                                              `json:"day"`
	Items []*TransactionStatisticAssetTrendsResponseDataItem `json:"items"`
}

// TransactionStatisticAssetTrendsResponseDataItem represents an asset trends data item
type TransactionStatisticAssetTrendsResponseDataItem struct {
	AccountId             int64  `json:"accountId,string"`
	AccountOpeningBalance string `json:"accountOpeningBalance"`
	AccountClosingBalance string `json:"accountClosingBalance"`
}

// TransactionAmountsResponseItem represents an item of transaction amounts
type TransactionAmountsResponseItem struct {
	StartTime int64                                       `json:"startTime"`
	EndTime   int64                                       `json:"endTime"`
	Amounts   []*TransactionAmountsResponseItemAmountInfo `json:"amounts"`
}

// TransactionDailyAmountsResponseItem represents an item of transaction daily amounts
type TransactionDailyAmountsResponseItem struct {
	Date    string                                      `json:"date"`
	Amounts []*TransactionAmountsResponseItemAmountInfo `json:"amounts"`
}

// TransactionMonthAmountsResponseItem represents an item of transaction month amounts
type TransactionMonthAmountsResponseItem struct {
	Year    int32                                       `json:"year"`
	Month   int32                                       `json:"month"`
	Amounts []*TransactionAmountsResponseItemAmountInfo `json:"amounts"`
}

// TransactionAmountsResponseItemAmountInfo represents amount info for a response item
type TransactionAmountsResponseItemAmountInfo struct {
	Currency      string `json:"currency"`
	IncomeAmount  string `json:"incomeAmount"`
	ExpenseAmount string `json:"expenseAmount"`
}

// TransactionTotalAmount represents an aggregated transaction amount
type TransactionTotalAmount struct {
	Type             TransactionDbType
	CategoryId       int64
	AccountId        int64
	RelatedAccountId int64
	Amount           *big.Int
}

// TransactionAmountsAndCurrency represents income and expense amounts with currency
type TransactionAmountsAndCurrency struct {
	Currency      string
	IncomeAmount  *big.Int
	ExpenseAmount *big.Int
}

// ParseTransactionTagFilter parses transaction tag filter from string
func ParseTransactionTagFilter(tagFilterStr string) ([]*TransactionTagFilter, error) {
	if tagFilterStr == "" || tagFilterStr == TransactionNoTagFilterValue {
		return []*TransactionTagFilter{}, nil
	}

	filters := strings.Split(tagFilterStr, ";")
	transactionTagFilters := make([]*TransactionTagFilter, 0, len(filters))

	for _, filter := range filters {
		tagFilterItem := strings.Split(filter, ":")

		if len(tagFilterItem) != 2 {
			return nil, errs.ErrFormatInvalid
		}

		tagFilterType, err := utils.StringToInt(tagFilterItem[0])

		if err != nil || (tagFilterType < int(TRANSACTION_TAG_FILTER_HAS_ANY) || tagFilterType > int(TRANSACTION_TAG_FILTER_NOT_HAS_ALL)) {
			return nil, errs.ErrFormatInvalid
		}

		textualTagIds := strings.Split(tagFilterItem[1], ",")
		tagIds := make([]int64, 0, len(textualTagIds))

		for _, tagIdStr := range textualTagIds {
			tagId, err := utils.StringToInt64(tagIdStr)

			if err != nil {
				return nil, errs.ErrTransactionTagIdInvalid
			}

			tagIds = append(tagIds, tagId)
		}

		transactionTagFilter := &TransactionTagFilter{
			TagIds: tagIds,
			Type:   TransactionTagFilterType(tagFilterType),
		}

		transactionTagFilters = append(transactionTagFilters, transactionTagFilter)
	}

	return transactionTagFilters, nil
}

// IsEditable returns whether this transaction can be edited
func (t *Transaction) IsEditable(currentUser *User, clientTimezone *time.Location, account *Account, relatedAccount *Account) bool {
	if account == nil || account.Hidden {
		return false
	}

	if t.Type == TRANSACTION_DB_TYPE_TRANSFER_OUT {
		if relatedAccount == nil || relatedAccount.Hidden {
			return false
		}
	}

	if currentUser == nil || !currentUser.CanEditTransactionByTransactionTime(t.TransactionTime, clientTimezone, account, relatedAccount) {
		return false
	}

	return true
}

// ToTransactionInfoResponse returns a view-object according to database model
func (t *Transaction) ToTransactionInfoResponse(tagIds []int64, editable bool) *TransactionInfoResponse {
	transactionType, err := t.Type.ToTransactionType()

	if err != nil {
		return nil
	}

	sourceAccountId := t.AccountId
	sourceAmount := t.Amount

	destinationAccountId := int64(0)
	var destinationAmount *int64

	if t.Type == TRANSACTION_DB_TYPE_TRANSFER_OUT {
		destinationAccountId = t.RelatedAccountId
		destinationAmount = &t.RelatedAccountAmount
	} else if t.Type == TRANSACTION_DB_TYPE_TRANSFER_IN {
		sourceAccountId = t.RelatedAccountId
		sourceAmount = t.RelatedAccountAmount

		destinationAccountId = t.AccountId
		destinationAmount = &t.Amount
	}

	geoLocation := &TransactionGeoLocationResponse{}

	if t.GeoLongitude != 0 || t.GeoLatitude != 0 {
		geoLocation.Longitude = t.GeoLongitude
		geoLocation.Latitude = t.GeoLatitude
	} else {
		geoLocation = nil
	}

	return &TransactionInfoResponse{
		Id:                   t.TransactionId,
		TimeSequenceId:       t.TransactionTime,
		Type:                 transactionType,
		CategoryId:           t.CategoryId,
		Time:                 utils.GetUnixTimeFromTransactionTime(t.TransactionTime),
		UtcOffset:            t.TimezoneUtcOffset,
		SourceAccountId:      sourceAccountId,
		DestinationAccountId: destinationAccountId,
		SourceAmount:         sourceAmount,
		DestinationAmount:    destinationAmount,
		HideAmount:           t.HideAmount,
		TagIds:               utils.Int64ArrayToStringArray(tagIds),
		Name:                 t.Name,
		Comment:              t.Comment,
		GeoLocation:          geoLocation,
		Editable:             editable,
	}
}

// GetTransactionAmountsRequestItems returns request items by query parameters
func (t *TransactionAmountsRequest) GetTransactionAmountsRequestItems() ([]*TransactionAmountsRequestItem, error) {
	items := strings.Split(t.Query, "|")
	requestItems := make([]*TransactionAmountsRequestItem, 0, len(items))

	for i := 0; i < len(items); i++ {
		itemValues := strings.Split(items[i], "_")

		if len(itemValues) != 3 {
			return nil, errs.ErrQueryItemsInvalid
		}

		startTime, err := utils.StringToInt64(itemValues[1])

		if err != nil {
			return nil, err
		}

		endTime, err := utils.StringToInt64(itemValues[2])

		if err != nil {
			return nil, err
		}

		requestItem := &TransactionAmountsRequestItem{
			Name:      itemValues[0],
			StartTime: startTime,
			EndTime:   endTime,
		}

		requestItems = append(requestItems, requestItem)
	}

	return requestItems, nil
}

// GetNumericYearMonthRange returns numeric start year, start month, end year and end month
func (t *YearMonthRangeRequest) GetNumericYearMonthRange() (int32, int32, int32, int32, error) {
	var startYear, startMonth, endYear, endMonth int32
	var err error

	if t.StartYearMonth != "" {
		startYear, startMonth, err = utils.ParseNumericYearMonth(t.StartYearMonth)

		if err != nil {
			return 0, 0, 0, 0, err
		}
	}

	if t.EndYearMonth != "" {
		endYear, endMonth, err = utils.ParseNumericYearMonth(t.EndYearMonth)

		if err != nil {
			return 0, 0, 0, 0, err
		}
	}

	return startYear, startMonth, endYear, endMonth, nil
}

// TransactionInfoResponseSlice represents the slice data structure of TransactionInfoResponse
type TransactionInfoResponseSlice []*TransactionInfoResponse

// Len returns the count of items
func (s TransactionInfoResponseSlice) Len() int {
	return len(s)
}

// Swap swaps two items
func (s TransactionInfoResponseSlice) Swap(i, j int) {
	s[i], s[j] = s[j], s[i]
}

// Less reports whether the first item is less than the second one
func (s TransactionInfoResponseSlice) Less(i, j int) bool {
	if s[i].Time != s[j].Time {
		return s[i].Time > s[j].Time
	}

	return s[i].Id > s[j].Id
}

// TransactionStatisticTrendsResponseItemSlice represents the slice data structure of TransactionStatisticTrendsResponseItem
type TransactionStatisticTrendsResponseItemSlice []*TransactionStatisticTrendsResponseItem

// Len returns the count of items
func (s TransactionStatisticTrendsResponseItemSlice) Len() int {
	return len(s)
}

// Swap swaps two items
func (s TransactionStatisticTrendsResponseItemSlice) Swap(i, j int) {
	s[i], s[j] = s[j], s[i]
}

// Less reports whether the first item is less than the second one
func (s TransactionStatisticTrendsResponseItemSlice) Less(i, j int) bool {
	if s[i].Year != s[j].Year {
		return s[i].Year < s[j].Year
	}

	return s[i].Month < s[j].Month
}

// TransactionStatisticAssetTrendsResponseItemSlice represents the slice data structure of TransactionStatisticAssetTrendsResponseItem
type TransactionStatisticAssetTrendsResponseItemSlice []*TransactionStatisticAssetTrendsResponseItem

// Len returns the count of items
func (s TransactionStatisticAssetTrendsResponseItemSlice) Len() int {
	return len(s)
}

// Swap swaps two items
func (s TransactionStatisticAssetTrendsResponseItemSlice) Swap(i, j int) {
	s[i], s[j] = s[j], s[i]
}

// Less reports whether the first item is less than the second one
func (s TransactionStatisticAssetTrendsResponseItemSlice) Less(i, j int) bool {
	if s[i].Year != s[j].Year {
		return s[i].Year < s[j].Year
	}

	if s[i].Month != s[j].Month {
		return s[i].Month < s[j].Month
	}

	return s[i].Day < s[j].Day
}

// TransactionAmountsResponseItemAmountInfoSlice represents the slice data structure of TransactionAmountsResponseItemAmountInfo
type TransactionAmountsResponseItemAmountInfoSlice []*TransactionAmountsResponseItemAmountInfo

// Len returns the count of items
func (s TransactionAmountsResponseItemAmountInfoSlice) Len() int {
	return len(s)
}

// Swap swaps two items
func (s TransactionAmountsResponseItemAmountInfoSlice) Swap(i, j int) {
	s[i], s[j] = s[j], s[i]
}

// Less reports whether the first item is less than the second one
func (s TransactionAmountsResponseItemAmountInfoSlice) Less(i, j int) bool {
	return strings.Compare(s[i].Currency, s[j].Currency) < 0
}
