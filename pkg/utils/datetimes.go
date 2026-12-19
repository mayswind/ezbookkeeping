package utils

import (
	"fmt"
	"math"
	"strings"
	"time"

	"github.com/mayswind/ezbookkeeping/pkg/errs"
)

const (
	longDateFormat                        = "2006-01-02"
	longDateTimeFormat                    = "2006-01-02 15:04:05"
	longDateTimeWithTimezoneFormat        = "2006-01-02 15:04:05Z07:00"
	longDateTimeWithTimezoneFormat2       = "2006-01-02 15:04:05 Z0700"
	longDateTimeWithTimezoneRFC3339Format = "2006-01-02T15:04:05Z07:00"
	longDateTimeWithoutSecondFormat       = "2006-01-02 15:04"
	shortDateTimeFormat                   = "2006-1-2 15:4:5"
	yearMonthDateTimeFormat               = "2006-01"
	westernmostTimezoneUtcOffset          = -720 // Etc/GMT+12 (UTC-12:00)
	easternmostTimezoneUtcOffset          = 840  // Pacific/Kiritimati (UTC+14:00)
)

// ParseNumericYearMonth returns numeric year and month from textual content
func ParseNumericYearMonth(yearMonth string) (int32, int32, error) {
	yearMonthParts := strings.Split(yearMonth, "-")

	if len(yearMonthParts) != 2 {
		return 0, 0, errs.ErrParameterInvalid
	}

	year, err := StringToInt32(yearMonthParts[0])

	if err != nil {
		return 0, 0, err
	}

	month, err := StringToInt32(yearMonthParts[1])

	if err != nil {
		return 0, 0, err
	}

	return year, month, nil
}

// FormatUnixTimeToLongDate returns a textual representation of the unix time formatted by long date time format
func FormatUnixTimeToLongDate(unixTime int64, timezone *time.Location) string {
	t := parseFromUnixTime(unixTime)

	if timezone != nil {
		t = t.In(timezone)
	}

	return t.Format(longDateFormat)
}

// FormatUnixTimeToLongDateTime returns a textual representation of the unix time formatted by long date time format
func FormatUnixTimeToLongDateTime(unixTime int64, timezone *time.Location) string {
	t := parseFromUnixTime(unixTime)

	if timezone != nil {
		t = t.In(timezone)
	}

	return t.Format(longDateTimeFormat)
}

// FormatUnixTimeToLongDateTimeWithTimezone returns a textual representation of the unix time formatted by long date time with timezone format
func FormatUnixTimeToLongDateTimeWithTimezone(unixTime int64, timezone *time.Location) string {
	t := parseFromUnixTime(unixTime)

	if timezone != nil {
		t = t.In(timezone)
	}

	return t.Format(longDateTimeWithTimezoneFormat)
}

// FormatUnixTimeToLongDateTimeWithTimezoneRFC3339Format returns a textual representation of the unix time formatted by long date time with timezone RFC 3339 format
func FormatUnixTimeToLongDateTimeWithTimezoneRFC3339Format(unixTime int64, timezone *time.Location) string {
	t := parseFromUnixTime(unixTime)

	if timezone != nil {
		t = t.In(timezone)
	}

	return t.Format(longDateTimeWithTimezoneRFC3339Format)
}

func FormatYearMonthDayToLongDateTime(year string, month string, day string) (string, error) {
	if len(year) == 2 {
		yearLast2Digits, err := StringToInt(year)

		if err != nil {
			return "", err
		}

		currentYear := time.Now().Year()
		currentYearLast2Digits := currentYear % 100

		if yearLast2Digits <= currentYearLast2Digits {
			year = IntToString(currentYear/100) + year
		} else {
			year = IntToString(currentYear/100-1) + year
		}
	}

	if len(month) < 2 {
		month = "0" + month
	}

	if len(day) < 2 {
		day = "0" + day
	}

	return fmt.Sprintf("%s-%s-%s 00:00:00", year, month, day), nil
}

// FormatUnixTimeToLongDateTimeInServerTimezone returns a textual representation of the unix time formatted by long date time format
func FormatUnixTimeToLongDateTimeInServerTimezone(unixTime int64) string {
	return parseFromUnixTime(unixTime).Format(longDateTimeFormat)
}

// FormatUnixTimeToLongDateTimeWithoutSecond returns a textual representation of the unix time formatted by long date time format (no second)
func FormatUnixTimeToLongDateTimeWithoutSecond(unixTime int64, timezone *time.Location) string {
	t := parseFromUnixTime(unixTime)

	if timezone != nil {
		t = t.In(timezone)
	}

	return t.Format(longDateTimeWithoutSecondFormat)
}

// FormatUnixTimeToYearMonth returns year and month of specified unix time
func FormatUnixTimeToYearMonth(unixTime int64, timezone *time.Location) string {
	t := parseFromUnixTime(unixTime)

	if timezone != nil {
		t = t.In(timezone)
	}

	return t.Format(yearMonthDateTimeFormat)
}

// FormatUnixTimeToNumericYearMonth returns numeric year and month of specified unix time
func FormatUnixTimeToNumericYearMonth(unixTime int64, timezone *time.Location) int32 {
	t := parseFromUnixTime(unixTime)

	if timezone != nil {
		t = t.In(timezone)
	}

	return int32(t.Year())*100 + int32(t.Month())
}

// FormatUnixTimeToNumericYearMonthDay returns numeric year, month and day of specified unix time
func FormatUnixTimeToNumericYearMonthDay(unixTime int64, timezone *time.Location) int32 {
	t := parseFromUnixTime(unixTime)

	if timezone != nil {
		t = t.In(timezone)
	}

	return int32(t.Year())*10000 + int32(t.Month())*100 + int32(t.Day())
}

// FormatUnixTimeToNumericLocalDateTime returns numeric year, month, day, hour, minute and second of specified unix time
func FormatUnixTimeToNumericLocalDateTime(unixTime int64, timezone *time.Location) int64 {
	t := parseFromUnixTime(unixTime)

	if timezone != nil {
		t = t.In(timezone)
	}

	localDateTime := int64(t.Year())
	localDateTime = localDateTime*100 + int64(t.Month())
	localDateTime = localDateTime*100 + int64(t.Day())
	localDateTime = localDateTime*100 + int64(t.Hour())
	localDateTime = localDateTime*100 + int64(t.Minute())
	localDateTime = localDateTime*100 + int64(t.Second())

	return localDateTime
}

// FormatNumericYearMonthDayToLongDate returns a textual representation of the numeric year, month and day formatted by long date format
func FormatNumericYearMonthDayToLongDate(yearMonthDay int32) string {
	year := yearMonthDay / 10000
	month := (yearMonthDay % 10000) / 100
	day := yearMonthDay % 100

	return fmt.Sprintf("%d-%02d-%02d", year, month, day)
}

// GetMinUnixTimeWithSameLocalDateTime returns the minimum UnixTime for date with the same local date
func GetMinUnixTimeWithSameLocalDateTime(unixTime int64, currentUtcOffset int16) int64 {
	return unixTime + int64(currentUtcOffset)*60 - easternmostTimezoneUtcOffset*60
}

// GetMaxUnixTimeWithSameLocalDateTime returns the maximum UnixTime for date with the same local date
func GetMaxUnixTimeWithSameLocalDateTime(unixTime int64, currentUtcOffset int16) int64 {
	return unixTime + int64(currentUtcOffset)*60 - westernmostTimezoneUtcOffset*60
}

// GetDateFirstTimeInTimezone returns the first valid instant at or after a local date's beginning.
func GetDateFirstTimeInTimezone(date time.Time, timezone *time.Location) time.Time {
	dateOnly := time.Date(date.Year(), date.Month(), date.Day(), 0, 0, 0, 0, time.UTC)
	currentTime := dateOnly.Add(-24 * time.Hour).In(timezone)

	for {
		_, offset := currentTime.Zone()
		firstTime := dateOnly.Add(-time.Duration(offset) * time.Second)

		if firstTime.Before(currentTime) {
			firstTime = currentTime
		}

		_, zoneEndTime := currentTime.ZoneBounds()

		if zoneEndTime.IsZero() || !zoneEndTime.After(currentTime) || firstTime.Before(zoneEndTime) {
			return firstTime.In(timezone)
		}

		currentTime = zoneEndTime.In(timezone)
	}
}

// ParseFromLongDateFirstTimeInTimezone parses a local date using timezone rules
func ParseFromLongDateFirstTimeInTimezone(t string, timezone *time.Location) (time.Time, error) {
	date, err := time.Parse(longDateFormat, t)

	if err != nil {
		return date, err
	}

	firstTime := GetDateFirstTimeInTimezone(date, timezone)

	if firstTime.Year() != date.Year() || firstTime.Month() != date.Month() || firstTime.Day() != date.Day() {
		return time.Time{}, errs.ErrParameterInvalid
	}

	return firstTime, nil
}

// ParseFromLongDateLastTimeInTimezone returns the last second of a local date
func ParseFromLongDateLastTimeInTimezone(t string, timezone *time.Location) (time.Time, error) {
	firstTime, err := ParseFromLongDateFirstTimeInTimezone(t, timezone)

	if err != nil {
		return firstTime, err
	}

	nextDate := time.Date(firstTime.Year(), firstTime.Month(), firstTime.Day()+1, 0, 0, 0, 0, time.UTC)
	return GetDateFirstTimeInTimezone(nextDate, timezone).Add(-1 * time.Nanosecond), nil
}

// ParseFromLongDateFirstTime parses a formatted string in long date format
func ParseFromLongDateFirstTime(t string, utcOffset int16) (time.Time, error) {
	timezone := time.FixedZone("Timezone", int(utcOffset)*60)
	return time.ParseInLocation(longDateFormat, t, timezone)
}

// ParseFromLongDateLastTime parses a formatted string in long date format
func ParseFromLongDateLastTime(t string, utcOffset int16) (time.Time, error) {
	timezone := time.FixedZone("Timezone", int(utcOffset)*60)
	lastTime, err := time.ParseInLocation(longDateFormat, t, timezone)

	if err != nil {
		return lastTime, err
	}

	return lastTime.Add(24 * time.Hour).Add(-1 * time.Nanosecond), nil
}

// ParseFromLongDateTimeToMinUnixTime parses a formatted string in long date time format to minimal unix time (the westernmost timezone)
func ParseFromLongDateTimeToMinUnixTime(t string) (time.Time, error) {
	timezone := time.FixedZone("Timezone", easternmostTimezoneUtcOffset*60)
	return time.ParseInLocation(longDateTimeFormat, t, timezone)
}

// ParseFromLongDateTimeToMaxUnixTime parses a formatted string in long date time format to maximal unix time (the easternmost timezone)
func ParseFromLongDateTimeToMaxUnixTime(t string) (time.Time, error) {
	timezone := time.FixedZone("Timezone", westernmostTimezoneUtcOffset*60)
	return time.ParseInLocation(longDateTimeFormat, t, timezone)
}

// ParseFromLongDateTimeInFixedUtcOffset parses a formatted string in long date time format
func ParseFromLongDateTimeInFixedUtcOffset(t string, utcOffset int16) (time.Time, error) {
	timezone := time.FixedZone("Timezone", int(utcOffset)*60)
	return time.ParseInLocation(longDateTimeFormat, t, timezone)
}

// ParseFromLongDateTimeInTimeZone parses a formatted string in long date time format
func ParseFromLongDateTimeInTimeZone(t string, timezone *time.Location) (time.Time, error) {
	return time.ParseInLocation(longDateTimeFormat, t, timezone)
}

// ParseFromLongDateTimeWithTimezone parses a formatted string in long date time format
func ParseFromLongDateTimeWithTimezone(t string) (time.Time, error) {
	return time.Parse(longDateTimeWithTimezoneFormat, t)
}

// ParseFromLongDateTimeWithTimezone2 parses a formatted string in long date time format
func ParseFromLongDateTimeWithTimezone2(t string) (time.Time, error) {
	return time.Parse(longDateTimeWithTimezoneFormat2, t)
}

// ParseFromLongDateTimeWithTimezoneRFC3339Format parses a formatted string in long date time RFC 3378 format
func ParseFromLongDateTimeWithTimezoneRFC3339Format(t string) (time.Time, error) {
	return time.Parse(longDateTimeWithTimezoneRFC3339Format, t)
}

// ParseFromLongDateTimeWithoutSecondInFixedUtcOffset parses a formatted string in long date time format (no second) with fixed UTC offset
func ParseFromLongDateTimeWithoutSecondInFixedUtcOffset(t string, utcOffset int16) (time.Time, error) {
	timezone := time.FixedZone("Timezone", int(utcOffset)*60)
	return time.ParseInLocation(longDateTimeWithoutSecondFormat, t, timezone)
}

// ParseFromShortDateTimeInFixedUtcOffset parses a formatted string in short date time format with fixed UTC offset
func ParseFromShortDateTimeInFixedUtcOffset(t string, utcOffset int16) (time.Time, error) {
	timezone := time.FixedZone("Timezone", int(utcOffset)*60)
	return time.ParseInLocation(shortDateTimeFormat, t, timezone)
}

func ParseFromElapsedSeconds(elapsedSeconds int) (string, error) {
	if elapsedSeconds < 0 || elapsedSeconds >= 86400 {
		return "", errs.ErrFormatInvalid
	}

	second := elapsedSeconds % 60
	elapsedSeconds = elapsedSeconds - second
	elapsedSeconds = elapsedSeconds / 60

	minute := elapsedSeconds % 60
	elapsedSeconds = elapsedSeconds - minute
	elapsedSeconds = elapsedSeconds / 60

	hour := elapsedSeconds

	return fmt.Sprintf("%02d:%02d:%02d", hour, minute, second), nil
}

// IsUnixTimeEqualsYearAndMonth returns whether year and month of the unix time are equals to the specified year and month
func IsUnixTimeEqualsYearAndMonth(unixTime int64, timezone *time.Location, year int32, month int32) bool {
	date := parseFromUnixTime(unixTime).In(timezone)
	return date.Year() == int(year) && int(date.Month()) == int(month)
}

// GetMaxDayOfMonth returns the maximum day of the month for the specified year and month
func GetMaxDayOfMonth(year int, month time.Month) int {
	t := time.Date(year, month+1, 0, 0, 0, 0, 0, time.UTC)
	return t.Day()
}

// GetDaysBetweenDates returns the signed calendar day difference, using each time's local date
func GetDaysBetweenDates(startDate, endDate time.Time) int {
	startDateOnly := time.Date(startDate.Year(), startDate.Month(), startDate.Day(), 0, 0, 0, 0, time.UTC)
	endDateOnly := time.Date(endDate.Year(), endDate.Month(), endDate.Day(), 0, 0, 0, 0, time.UTC)
	return int((endDateOnly.Unix() - startDateOnly.Unix()) / (24 * 60 * 60))
}

// GetTimezoneOffsetMinutes returns offset minutes according specified timezone
func GetTimezoneOffsetMinutes(unixTime int64, timezone *time.Location) int16 {
	_, tzOffset := parseFromUnixTime(unixTime).In(timezone).Zone()
	tzMinuteOffset := int16(tzOffset / 60)

	return tzMinuteOffset
}

// GetMinimumTimezoneOffsetMinutes returns the minimum offset in the UTC year containing the Unix time
func GetMinimumTimezoneOffsetMinutes(unixTime int64, location *time.Location) int16 {
	year := time.Unix(unixTime, 0).UTC().Year()
	currentTime := time.Date(year, 1, 1, 0, 0, 0, 0, location)
	yearEndTime := time.Date(year+1, 1, 1, 0, 0, 0, 0, location)
	minimumOffset := GetTimezoneOffsetMinutes(currentTime.Unix(), location)

	for currentTime.Before(yearEndTime) {
		offset := GetTimezoneOffsetMinutes(currentTime.Unix(), location)

		if offset < minimumOffset {
			minimumOffset = offset
		}

		_, zoneEndTime := currentTime.ZoneBounds()

		if zoneEndTime.IsZero() || !zoneEndTime.Before(yearEndTime) {
			break
		}

		if !zoneEndTime.After(currentTime) {
			// POSIX timezone rules can return a non-advancing bound at the end of a leap year.
			currentTime = currentTime.Add(24 * time.Hour)
		} else {
			currentTime = zoneEndTime
		}
	}

	return minimumOffset
}

// GetScheduledTransactionScheduledAt returns the scheduled time using the minimum offset in the creation year
func GetScheduledTransactionScheduledAt(createdUnixTime int64, location *time.Location) int16 {
	referenceOffset := GetMinimumTimezoneOffsetMinutes(createdUnixTime, location)
	minutesElapsedOfDayInUtc := (24*60 - int(referenceOffset)) % (24 * 60)
	return int16(minutesElapsedOfDayInUtc)
}

// GetScheduledTransactionFinalTime returns the final time of scheduled transaction in given location
func GetScheduledTransactionFinalTime(todayFirstUnixTimeInUTC int64, scheduledAt int16, createdUnixTime int64, location *time.Location) *time.Time {
	referenceOffset := GetMinimumTimezoneOffsetMinutes(createdUnixTime, location)
	referenceTimezone := time.FixedZone("Template Timezone", int(referenceOffset)*60)

	expectedUnixTime := todayFirstUnixTimeInUTC + int64(scheduledAt)*60
	expectedTime := time.Unix(expectedUnixTime, 0).In(referenceTimezone)

	if expectedTime.Hour() == 0 && expectedTime.Minute() == 0 && expectedTime.Second() == 0 {
		firstTime := GetDateFirstTimeInTimezone(expectedTime, location)

		if firstTime.Year() != expectedTime.Year() || firstTime.Month() != expectedTime.Month() || firstTime.Day() != expectedTime.Day() {
			return nil
		}

		return &firstTime
	}

	finalTime := time.Date(expectedTime.Year(), expectedTime.Month(), expectedTime.Day(), expectedTime.Hour(), expectedTime.Minute(), expectedTime.Second(), 0, location)
	return &finalTime
}

// GetServerTimezoneOffsetMinutes returns offset minutes of current server timezone
func GetServerTimezoneOffsetMinutes() int16 {
	_, tzOffset := time.Now().Zone()
	tzMinuteOffset := int16(tzOffset / 60)

	return tzMinuteOffset
}

// FormatTimezoneOffset returns "+/-HH:MM" format of timezone
func FormatTimezoneOffset(unixTime int64, timezone *time.Location) string {
	tzMinutesOffset := GetTimezoneOffsetMinutes(unixTime, timezone)

	sign := "+"

	if tzMinutesOffset < 0 {
		sign = "-"
		tzMinutesOffset = -tzMinutesOffset
	}

	hourAbsOffset := tzMinutesOffset / 60
	minuteAbsOffset := tzMinutesOffset % 60

	return fmt.Sprintf("%s%02d:%02d", sign, hourAbsOffset, minuteAbsOffset)
}

// FormatTimezoneOffsetFromHoursOffset returns "+/-HH:MM" format of timezone from hours offset
func FormatTimezoneOffsetFromHoursOffset(hoursOffset string) (string, error) {
	hoursOffsetValue, err := StringToFloat64(hoursOffset)

	if err != nil || math.IsNaN(hoursOffsetValue) || math.IsInf(hoursOffsetValue, 0) {
		return "", errs.ErrFormatInvalid
	}

	roundedMinutes := math.Round(hoursOffsetValue * 60)

	if roundedMinutes < -23*60-59 || roundedMinutes > 23*60+59 {
		return "", errs.ErrFormatInvalid
	}

	tzMinutesOffset := int16(roundedMinutes)

	sign := "+"

	if tzMinutesOffset < 0 {
		sign = "-"
		tzMinutesOffset = -tzMinutesOffset
	}

	hourAbsOffset := tzMinutesOffset / 60
	minuteAbsOffset := tzMinutesOffset % 60

	return fmt.Sprintf("%s%02d:%02d", sign, hourAbsOffset, minuteAbsOffset), nil
}

// ParseFromTimezoneOffset parses a formatted string in timezone offset format
func ParseFromTimezoneOffset(tzOffset string) (*time.Location, error) {
	if len(tzOffset) != 6 { // +/-HH:MM
		return nil, errs.ErrFormatInvalid
	}

	sign := tzOffset[0]

	if sign != '-' && sign != '+' {
		return nil, errs.ErrFormatInvalid
	}

	offsets := strings.Split(tzOffset[1:], ":")

	if len(offsets) != 2 || len(offsets[0]) != 2 || len(offsets[1]) != 2 ||
		!IsStringOnlyContainsDigits(offsets[0]) || !IsStringOnlyContainsDigits(offsets[1]) {
		return nil, errs.ErrFormatInvalid
	}

	hourAbsOffset, err := StringToInt(offsets[0])

	if err != nil || hourAbsOffset > 23 {
		return nil, errs.ErrFormatInvalid
	}

	minuteAbsOffset, err := StringToInt(offsets[1])

	if err != nil || minuteAbsOffset > 59 {
		return nil, errs.ErrFormatInvalid
	}

	totalMinuteOffset := hourAbsOffset*60 + minuteAbsOffset

	if sign == '-' {
		totalMinuteOffset = -totalMinuteOffset
	}

	totalOffset := totalMinuteOffset * 60
	return time.FixedZone("Timezone", totalOffset), nil
}

// GetMinTransactionTimeFromUnixTime returns the minimum transaction time from unix time
func GetMinTransactionTimeFromUnixTime(unixTime int64) int64 {
	return unixTime * 1000
}

// GetMaxTransactionTimeFromUnixTime returns the maximum transaction time from unix time
func GetMaxTransactionTimeFromUnixTime(unixTime int64) int64 {
	return unixTime*1000 + 999
}

// GetUnixTimeFromTransactionTime returns unix time from the transaction time
func GetUnixTimeFromTransactionTime(transactionTime int64) int64 {
	return transactionTime / 1000
}

// GetTransactionTimeRangeByYearMonth returns the transaction time range by specified year and month
func GetTransactionTimeRangeByYearMonth(year int32, month int32) (int64, int64, error) {
	startMinUnixTime, err := ParseFromLongDateTimeToMinUnixTime(fmt.Sprintf("%d-%02d-01 00:00:00", year, month))
	startMaxUnixTime, err := ParseFromLongDateTimeToMaxUnixTime(fmt.Sprintf("%d-%02d-01 00:00:00", year, month))

	if err != nil {
		return 0, 0, err
	}

	endMaxUnixTime := startMaxUnixTime.AddDate(0, 1, 0)

	minTransactionTime := GetMinTransactionTimeFromUnixTime(startMinUnixTime.Unix())
	maxTransactionTime := GetMinTransactionTimeFromUnixTime(endMaxUnixTime.Unix()) - 1

	return minTransactionTime, maxTransactionTime, nil
}

// GetStartOfDay returns the start time of the day for the specified time
func GetStartOfDay(t time.Time) time.Time {
	year, month, day := t.Date()
	return time.Date(year, month, day, 0, 0, 0, 0, t.Location())
}

// parseFromUnixTime parses a unix time and returns a golang time struct
func parseFromUnixTime(unixTime int64) time.Time {
	return time.Unix(unixTime, 0)
}
