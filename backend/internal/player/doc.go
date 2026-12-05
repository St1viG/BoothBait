// Package player keeps the registered players (roadmap task BE3): their unique
// usernames, tokens and emails.
//
// Registry is the store. It also names players for the rest of the game, and
// gives what is saved across a restart. A wipe of the game is Registry.Wipe,
// after which the WebSocket hub has to revoke the players.
//
// Service is the server's api.Players. It registers a player from the booth's
// code, puts them in their first fight and answers with their profile, through
// the small interfaces in service.go that other parts of the game implement.
package player
