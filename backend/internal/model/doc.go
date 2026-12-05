// Package model holds the types shared by the server and the frontend. It is the
// contract of roadmap task C0; docs/API.md describes how the types are used.
//
// Wire types follow these rules, and every package that encodes or decodes them
// must use encoding/json/v2:
//
//   - Field names are camelCase.
//   - Every field is always sent: no omitempty or omitzero. A value that can be
//     absent is a pointer and is sent as null.
//   - An empty list is sent as [] and an empty map as {}, which encoding/json/v2
//     does for nil ones.
//   - An instant is a UnixMs in a field ending in At. A length of time is a
//     Millis in a field ending in Ms.
//   - An enum is a string type with constants.
//
// The TypeScript types in frontend/src/types/api.gen.ts are generated from the
// wire types. After changing one, run
//
//	go test ./internal/model -update
//
// The records in state.go stay on the server and are not part of the wire.
package model
