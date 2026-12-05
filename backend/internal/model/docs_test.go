package model

import (
	"encoding/json/jsontext"
	"encoding/json/v2"
	"fmt"
	"os"
	"path/filepath"
	"reflect"
	"strings"
	"testing"
)

func readAPIDoc(t *testing.T) string {
	t.Helper()
	data, err := os.ReadFile(filepath.Join("..", "..", "..", "docs", "API.md"))
	if err != nil {
		t.Fatal(err)
	}
	return strings.ReplaceAll(string(data), "\r\n", "\n")
}

// docs/API.md has to name everything a client can meet.
func TestAPIDocCoversContract(t *testing.T) {
	doc := readAPIDoc(t)
	source := readModelSource(t)

	for _, route := range Routes {
		if !strings.Contains(doc, "`"+route+"`") {
			t.Errorf("API.md does not mention the route `%s`", route)
		}
	}
	for _, code := range source.enums["ErrorCode"] {
		row := fmt.Sprintf("| `%s` | %d |", code, ErrorCode(code).Status())
		if !strings.Contains(doc, row) {
			t.Errorf("API.md has no error table row starting %q", row)
		}
	}
	for _, payload := range serverPayloads {
		row := fmt.Sprintf("| `%s` | `%s` |", payload.MessageType(), reflect.TypeOf(payload).Name())
		if !strings.Contains(doc, row) {
			t.Errorf("API.md has no message table row starting %q", row)
		}
	}
	for _, outcome := range source.enums["ScanOutcome"] {
		if !strings.Contains(doc, "| `"+outcome+"` |") {
			t.Errorf("API.md has no row for the scan outcome `%s`", outcome)
		}
	}
}

// The settings table must show the real defaults, and every setting.
func TestAPIDocShowsDefaults(t *testing.T) {
	doc := readAPIDoc(t)
	data, err := json.Marshal(DefaultConfig())
	if err != nil {
		t.Fatal(err)
	}
	var groups map[string]jsontext.Value
	if err := json.Unmarshal(data, &groups); err != nil {
		t.Fatal(err)
	}

	settings := map[string]jsontext.Value{}
	for group, value := range groups {
		if value.Kind() != '{' {
			settings[group] = value
			continue
		}
		var fields map[string]jsontext.Value
		if err := json.Unmarshal(value, &fields); err != nil {
			t.Fatal(err)
		}
		for field, fieldValue := range fields {
			settings[group+"."+field] = fieldValue
		}
	}

	for name, value := range settings {
		row := fmt.Sprintf("| `%s` | `%s` |\n", name, value)
		if !strings.Contains(doc, row) {
			t.Errorf("API.md has no settings row %q", strings.TrimSpace(row))
		}
	}
}
