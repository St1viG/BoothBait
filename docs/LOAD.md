# Load test

Tool: `cd backend && go run ./cmd/loadtest -start` (builds and starts its own server on a free port with a new database, and stops it). Against a running server with a new game: `go run ./cmd/loadtest -url http://host:8080 -password ...`. Flags: `-h`. Code: `backend/cmd/loadtest/`.

This is a first, short run, not the final load test (see the end).

## What ran

One machine (Windows 10), the server and the tool on loopback, no real network, no race detector (no CGO here). 150 players registered at once at the booth, each with a WebSocket; 10 POIs with a tablet each; 1 display, plus 2 displays and 3 phones that never read; 6 waves of 5 rounds of 5 players at 5 different POIs started at the same moment; all phones also polling their profile and the leaderboard and scanning spots that refuse them. Join window 2 s, question time 6 s, players answer after 0.4 to 1.8 s and are right 70% of the time. Run time 1 min 18 s.

## Results

| What | Result |
|---|---|
| Players registered | 150 of 150, in 0.3 s (request time 105 ms median, 145 ms at most, when 50 register at once) |
| Rounds | 65 seen, 37 of them with 5 fighters; 11 running at once at most; every wave of 25 fighters was over in 8 to 12 s |
| Scan, answer, profile, leaderboard requests | median under 1 ms; 99th percentile 0.9 to 2.2 ms; at most 3.5 ms |
| WebSocket delay, server send to receive | median 0.5 to 1.3 ms; 99th percentile under 8 ms, also with 3 displays and 163 sockets |
| Errors | no 5xx, no transport errors, no dropped sockets of the phones that read, no 429. The only failures were 153 answers of beaten players to a round that was over (`409 not_in_round`), which is expected |
| Server memory (working set) | 19 MiB at the start, 41 MiB at most; 206 handles at the start, 440 at most |
| Database | 0.2 MiB, write-ahead log 4 MiB at most |
| Slow consumers | after 300 snapshots in a row, both displays that never read were closed by the server and the displays that read were not slowed down (delay under 5 ms, except 45 ms for a display during 300 settings saves in 0.3 s). Phones that never read got little and stayed open, which is fine |

## Rate limit

Phones are not limited: only admin login and tablet pairing use the limiter, and only failed attempts count. 150 phones behind one address were never refused. A real fault was found: 20 correct pairings at once from one address had 10 refused, because an attempt was counted before it was tried. Fixed in `backend/internal/api/ratelimit.go`, with tests. What is left by design: 10 wrong pairing codes or passwords in a minute from the venue's address block pairing and login for everyone behind it for a minute.

## Not yet done

- A longer and bigger run (the state is saved whole, so a save grows with the number of fights; 24 players and 76 fights took 2 ms), and a count of goroutines of the real process (the server shows none; a test in `backend/cmd/server/load_test.go` checks that goroutines come back after the connections end).
- A run over a real network and with real phones.
- What to do before the event.
