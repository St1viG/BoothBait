// Package venue keeps the state that the admin edits and the rest of the game
// reads (roadmap task BE11a): the settings and the points of interest.
//
// Settings holds the current model.Config. It is how game.Rounds, qr.Codes and
// the admin API read and change the settings.
//
// Venue holds the POIs with the boss of each. It is how game.Rounds, qr.Codes,
// qr.Tablets and player.Service read the POIs, and how the admin API creates,
// replaces and deletes them. It adds nothing a round owns (flag holder, round
// status, capture points): game.Rounds completes the POI it gets.
//
// Both are safe for concurrent use. Reads never wait for a callback, so the
// rounds can read while they hold their own lock. Writes are one at a time and
// call their hooks and listeners in order, without holding the lock that reads
// use; a hook or listener must not call a write method of the value it hangs on.
package venue
