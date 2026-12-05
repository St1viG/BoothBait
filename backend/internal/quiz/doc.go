// Package quiz asks the questions of a fight and checks the answers (roadmap
// task BE4).
//
// A Library holds the question pool of every boss. A round takes a Sequence from
// it, and each fighter of the round walks that sequence with their own Cursor:
//
//	sequence, err := library.NewSequence(boss, quiz.NewSeed(), config)
//	cursor := sequence.Start(roundStart) // one per fighter
//
// The cursor keeps no timer. The caller passes in the time, and calls Expire to
// count the questions whose time has run out, including before it passes on an
// answer:
//
//	for result, missed := cursor.Expire(now); missed; result, missed = cursor.Expire(now) {
//		// apply result; stop as soon as the fighter is out
//	}
//	result, err := cursor.Answer(seq, choice, now)
//
// What a result does to health, stacks and the round is not decided here.
package quiz
