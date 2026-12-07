package model

// This file writes frontend/src/types/api.gen.ts from the wire types, and fails
// when that file no longer matches them.

import (
	"encoding"
	"encoding/json"
	"encoding/json/jsontext"
	jsonv2 "encoding/json/v2"
	"flag"
	"fmt"
	"go/ast"
	"go/parser"
	"go/token"
	"maps"
	"os"
	"path/filepath"
	"reflect"
	"regexp"
	"slices"
	"strconv"
	"strings"
	"testing"
	"time"
)

var update = flag.Bool("update", false, "rewrite frontend/src/types/api.gen.ts from the Go types")

var tsFile = filepath.Join("..", "..", "..", "frontend", "src", "types", "api.gen.ts")

const tsHeader = `// Code generated from backend/internal/model. DO NOT EDIT.
// To change a type, change it there and run: go test ./internal/model -update
// docs/API.md describes how the types are used.
`

// wireRoots lists the types the API sends or receives. Whatever they refer to is
// generated with them.
func wireRoots() []any {
	roots := []any{
		Envelope{}, Hello{}, APIError{},
		RegisterRequest{}, RegisterResponse{}, ScanRequest{}, ScanResult{},
		PlayerSnapshot{}, EmailRequest{}, GoogleRequest{}, Profile{}, AnswerRequest{}, AnswerResult{}, FightResult{},
		DisplaySnapshot{}, PairRequest{}, PairResponse{}, TabletSnapshot{},
		LoginRequest{}, LoginResponse{}, Config{}, Game{}, WipeRequest{},
		AdminPOIList{}, POIRequest{}, AdminPOI{}, PairingCodeResponse{},
		PoolList{}, PoolSummary{}, QuestionPool{}, Stats{}, PrizeList{},
	}
	for _, payload := range serverPayloads {
		roots = append(roots, payload)
	}
	return roots
}

// modelSource is what reflection cannot tell about this package.
type modelSource struct {
	// enums maps a string type to its constants, in order of declaration.
	enums map[string][]string
	// docs maps "Type" and "Type.Field" to their doc comments.
	docs map[string]string
	// structs maps each exported struct type to the file declaring it.
	structs map[string]string
	// constants maps each exported constant to the file declaring it.
	constants map[string]string
}

func readModelSource(t *testing.T) modelSource {
	t.Helper()
	files, err := filepath.Glob("*.go")
	if err != nil {
		t.Fatal(err)
	}
	source := modelSource{
		enums:     map[string][]string{},
		docs:      map[string]string{},
		structs:   map[string]string{},
		constants: map[string]string{},
	}
	for _, file := range files {
		if strings.HasSuffix(file, "_test.go") {
			continue
		}
		parsed, err := parser.ParseFile(token.NewFileSet(), file, nil, parser.ParseComments)
		if err != nil {
			t.Fatal(err)
		}
		for _, decl := range parsed.Decls {
			general, ok := decl.(*ast.GenDecl)
			if !ok {
				continue
			}
			switch general.Tok {
			case token.TYPE:
				source.addTypes(file, general)
			case token.CONST:
				if err := source.addConstants(file, general); err != nil {
					t.Fatal(err)
				}
			}
		}
	}
	return source
}

func (s modelSource) addTypes(file string, decl *ast.GenDecl) {
	for _, spec := range decl.Specs {
		typeSpec := spec.(*ast.TypeSpec)
		name := typeSpec.Name.Name
		doc := typeSpec.Doc
		if doc == nil && len(decl.Specs) == 1 {
			doc = decl.Doc
		}
		s.docs[name] = doc.Text()
		structType, ok := typeSpec.Type.(*ast.StructType)
		if !ok || !typeSpec.Name.IsExported() {
			continue
		}
		s.structs[name] = file
		for _, field := range structType.Fields.List {
			for _, fieldName := range field.Names {
				s.docs[name+"."+fieldName.Name] = field.Doc.Text()
			}
		}
	}
}

// addConstants records a const block. In a block that declares enum values every
// line must name its type, since a line without one would be left out of the
// TypeScript union without any error.
func (s modelSource) addConstants(file string, decl *ast.GenDecl) error {
	typed, untyped := false, ""
	for _, spec := range decl.Specs {
		value := spec.(*ast.ValueSpec)
		for _, name := range value.Names {
			if name.IsExported() {
				s.constants[name.Name] = file
			}
		}
		typeName, ok := value.Type.(*ast.Ident)
		if !ok {
			untyped = value.Names[0].Name
			continue
		}
		typed = true
		for _, expression := range value.Values {
			literal, ok := expression.(*ast.BasicLit)
			if !ok || literal.Kind != token.STRING {
				return fmt.Errorf("%s: %s must be a string literal", file, value.Names[0].Name)
			}
			text, err := strconv.Unquote(literal.Value)
			if err != nil {
				return err
			}
			s.enums[typeName.Name] = append(s.enums[typeName.Name], text)
		}
	}
	if typed && untyped != "" {
		return fmt.Errorf("%s: %s shares a block with enum values but names no type", file, untyped)
	}
	return nil
}

type tsGenerator struct {
	source modelSource
	// decls maps a type name to its TypeScript declaration.
	decls map[string]string
}

var (
	modelPath     = reflect.TypeFor[Config]().PkgPath()
	fieldNameRule = regexp.MustCompile(`^[a-z][a-zA-Z0-9]*$`)

	customEncodings = []reflect.Type{
		reflect.TypeFor[json.Marshaler](),
		reflect.TypeFor[jsonv2.MarshalerTo](),
		reflect.TypeFor[encoding.TextMarshaler](),
	}
)

// reference returns the TypeScript spelling of a Go type, declaring the types it
// needs.
func (g *tsGenerator) reference(t reflect.Type) (string, error) {
	if t == reflect.TypeFor[time.Time]() || t == reflect.TypeFor[time.Duration]() {
		return "", fmt.Errorf("%v is not a wire type: use UnixMs or Millis", t)
	}
	if t.PkgPath() != "" {
		if t.PkgPath() != modelPath {
			return "", fmt.Errorf("%v is from another package", t)
		}
		return t.Name(), g.declare(t)
	}
	switch t.Kind() {
	case reflect.Bool:
		return "boolean", nil
	case reflect.String:
		return "string", nil
	case reflect.Int, reflect.Int32, reflect.Int64, reflect.Float64:
		return "number", nil
	case reflect.Pointer:
		element, err := g.reference(t.Elem())
		return element + " | null", err
	case reflect.Slice:
		if t.Elem().Kind() == reflect.Uint8 {
			return "", fmt.Errorf("%v is encoded as a string: use a string", t)
		}
		element, err := g.reference(t.Elem())
		if strings.Contains(element, " ") {
			element = "(" + element + ")"
		}
		return element + "[]", err
	case reflect.Map:
		if t.Key().Kind() != reflect.String {
			return "", fmt.Errorf("%v needs a string key", t)
		}
		key, err := g.reference(t.Key())
		if err != nil {
			return "", err
		}
		value, err := g.reference(t.Elem())
		return "Partial<Record<" + key + ", " + value + ">>", err
	default:
		return "", fmt.Errorf("%v cannot be generated", t)
	}
}

func (g *tsGenerator) declare(t reflect.Type) error {
	name := t.Name()
	if _, ok := g.decls[name]; ok {
		return nil
	}
	// Marks the type as being declared, so that a cycle ends.
	g.decls[name] = ""

	for _, custom := range customEncodings {
		if t.Implements(custom) || reflect.PointerTo(t).Implements(custom) {
			return fmt.Errorf("%s has its own encoding, which cannot be generated", name)
		}
	}

	doc := tsComment(g.source.docs[name], "")
	switch t.Kind() {
	case reflect.String:
		union := "string"
		if values := g.source.enums[name]; len(values) > 0 {
			quoted := make([]string, len(values))
			for i, value := range values {
				quoted[i] = "'" + value + "'"
			}
			union = strings.Join(quoted, " | ")
		}
		g.decls[name] = doc + "export type " + name + " = " + union + "\n"
	case reflect.Int, reflect.Int64:
		g.decls[name] = doc + "export type " + name + " = number\n"
	case reflect.Struct:
		body, err := g.structBody(t)
		if err != nil {
			return fmt.Errorf("%s.%w", name, err)
		}
		g.decls[name] = doc + body
	default:
		return fmt.Errorf("%s cannot be generated: interfaces belong only in Envelope.Data", name)
	}
	return nil
}

func (g *tsGenerator) structBody(t reflect.Type) (string, error) {
	name := t.Name()
	envelope := t == reflect.TypeFor[Envelope]()
	if t.NumField() == 0 {
		return "export type " + name + " = Record<string, never>\n", nil
	}

	var body strings.Builder
	if envelope {
		body.WriteString("export interface Envelope<Type extends MessageType, Data> {\n")
	} else {
		body.WriteString("export interface " + name + " {\n")
	}
	for field := range t.Fields() {
		if field.Anonymous || !field.IsExported() {
			return "", fmt.Errorf("%s: embedded and unexported fields cannot be generated", field.Name)
		}
		wireName, options, _ := strings.Cut(field.Tag.Get("json"), ",")
		if !fieldNameRule.MatchString(wireName) {
			return "", fmt.Errorf("%s: needs a camelCase json name", field.Name)
		}
		if options != "" {
			return "", fmt.Errorf("%s: json options such as %q are not allowed, since every field is always sent", field.Name, options)
		}

		var spelling string
		var err error
		switch {
		case envelope && wireName == "type":
			spelling = "Type"
			_, err = g.reference(field.Type)
		case envelope && field.Type.Kind() == reflect.Interface:
			spelling = "Data"
		default:
			spelling, err = g.reference(field.Type)
		}
		if err != nil {
			return "", fmt.Errorf("%s: %w", field.Name, err)
		}
		body.WriteString(tsComment(g.source.docs[name+"."+field.Name], "  "))
		body.WriteString("  " + wireName + ": " + spelling + "\n")
	}
	body.WriteString("}\n")
	return body.String(), nil
}

func tsComment(doc, indent string) string {
	doc = strings.TrimSpace(strings.ReplaceAll(doc, "*/", "* /"))
	if doc == "" {
		return ""
	}
	lines := strings.Split(doc, "\n")
	if len(lines) == 1 {
		return indent + "/** " + lines[0] + " */\n"
	}
	comment := indent + "/**\n"
	for _, line := range lines {
		comment += strings.TrimRight(indent+" * "+line, " ") + "\n"
	}
	return comment + indent + " */\n"
}

func generateTypeScript(source modelSource) (string, *tsGenerator, error) {
	g := &tsGenerator{source: source, decls: map[string]string{}}
	for _, root := range wireRoots() {
		if _, err := g.reference(reflect.TypeOf(root)); err != nil {
			return "", g, err
		}
	}

	out := tsHeader
	for _, name := range slices.Sorted(maps.Keys(g.decls)) {
		out += "\n" + g.decls[name]
	}
	out += "\n/** The data of each message the server sends. */\nexport interface ServerPayloads {\n"
	for _, payload := range serverPayloads {
		name, err := g.reference(reflect.TypeOf(payload))
		if err != nil {
			return "", g, err
		}
		out += "  '" + string(payload.MessageType()) + "': " + name + "\n"
	}
	out += `}

/** Any message the server sends. Narrow it by its type. */
export type ServerMessage = {
  [Type in keyof ServerPayloads]: Envelope<Type, ServerPayloads[Type]>
}[keyof ServerPayloads]
`
	return out, g, nil
}

func TestTypeScriptTypesAreCurrent(t *testing.T) {
	want, _, err := generateTypeScript(readModelSource(t))
	if err != nil {
		t.Fatal(err)
	}
	if *update {
		if err := os.MkdirAll(filepath.Dir(tsFile), 0o755); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(tsFile, []byte(want), 0o644); err != nil {
			t.Fatal(err)
		}
	}
	got, err := os.ReadFile(tsFile)
	if err != nil {
		t.Fatal(err)
	}
	if strings.ReplaceAll(string(got), "\r\n", "\n") != want {
		t.Errorf("%s does not match the Go types; run: go test ./internal/model -update", tsFile)
	}
}

// A wire type nothing refers to would be missing from the frontend.
func TestEveryWireStructIsGenerated(t *testing.T) {
	source := readModelSource(t)
	_, generator, err := generateTypeScript(source)
	if err != nil {
		t.Fatal(err)
	}
	for name, file := range source.structs {
		_, generated := generator.decls[name]
		if serverOnly := file == "state.go"; serverOnly && generated {
			t.Errorf("%s holds server data but is reachable from the wire types", name)
		} else if !serverOnly && !generated {
			t.Errorf("%s (%s) is not generated; add it to wireRoots", name, file)
		}
	}
}

type (
	tsWithTime struct {
		At time.Time `json:"at"`
	}
	tsWithDuration struct {
		D time.Duration `json:"d"`
	}
	tsWithoutName   struct{ Name string }
	tsWithOmitempty struct {
		Name string `json:"name,omitempty"`
	}
	tsWithOmitzero struct {
		Name string `json:"name,omitzero"`
	}
	tsWithSkipped struct {
		Name string `json:"-"`
	}
	tsWithSnakeCase struct {
		Name string `json:"user_name"`
	}
	tsWithHidden    struct{ name string }
	tsWithEmbedded  struct{ Boss }
	tsWithInterface struct {
		Data Payload `json:"data"`
	}
	tsWithAny struct {
		Data any `json:"data"`
	}
	tsWithBytes struct {
		Data []byte `json:"data"`
	}
	tsWithIntKeys struct {
		M map[int]string `json:"m"`
	}
	tsWithForeign struct {
		V jsontext.Value `json:"v"`
	}
	tsWithAnonymous struct {
		V struct{} `json:"v"`
	}
	tsMarshaled     string
	tsWithMarshaled struct {
		V tsMarshaled `json:"v"`
	}

	tsShapes struct {
		Optional *string        `json:"optional"`
		List     []*string      `json:"list"`
		ByBoss   map[BossID]int `json:"byBoss"`
		Nested   [][]Boss       `json:"nested"`
	}
)

func (tsMarshaled) MarshalText() ([]byte, error) { return nil, nil }

func TestTypeScriptGeneratorRejects(t *testing.T) {
	_ = tsWithHidden{}.name
	for _, value := range []any{
		tsWithTime{}, tsWithDuration{}, tsWithoutName{}, tsWithOmitempty{}, tsWithOmitzero{},
		tsWithSkipped{}, tsWithSnakeCase{}, tsWithHidden{}, tsWithEmbedded{}, tsWithInterface{},
		tsWithAny{}, tsWithBytes{}, tsWithIntKeys{}, tsWithForeign{}, tsWithAnonymous{}, tsWithMarshaled{},
	} {
		g := &tsGenerator{source: readModelSource(t), decls: map[string]string{}}
		if _, err := g.reference(reflect.TypeOf(value)); err == nil {
			t.Errorf("%T was generated as %q, want an error", value, g.decls[reflect.TypeOf(value).Name()])
		}
	}
}

func TestTypeScriptGeneratorShapes(t *testing.T) {
	g := &tsGenerator{source: readModelSource(t), decls: map[string]string{}}
	if _, err := g.reference(reflect.TypeFor[tsShapes]()); err != nil {
		t.Fatal(err)
	}
	for _, want := range []string{
		"  optional: string | null\n",
		"  list: (string | null)[]\n",
		"  byBoss: Partial<Record<BossID, number>>\n",
		"  nested: Boss[][]\n",
	} {
		if !strings.Contains(g.decls["tsShapes"], want) {
			t.Errorf("tsShapes = %q, want it to contain %q", g.decls["tsShapes"], want)
		}
	}
	if _, ok := g.decls["Boss"]; !ok {
		t.Error("Boss was referred to but not declared")
	}
}

func TestEnumBlocksMustNameTheirType(t *testing.T) {
	file, err := parser.ParseFile(token.NewFileSet(), "x.go", "package x\nconst (\n\tA Kind = \"a\"\n\tB = \"b\"\n)\n", 0)
	if err != nil {
		t.Fatal(err)
	}
	source := modelSource{enums: map[string][]string{}, constants: map[string]string{}}
	if err := source.addConstants("x.go", file.Decls[0].(*ast.GenDecl)); err == nil {
		t.Error("addConstants() accepted an enum value without a type")
	}
}
