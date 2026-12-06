package quiz

import "BoothBait/internal/model"

// AnswerFirstBosses are the bosses whose questions show the right answer as the
// first choice, "A", instead of shuffling the choices. It is a demo aid: whoever
// presents the game can win against such a boss without thinking about the
// answers. To play fairly, remove the boss from this map; nothing else depends
// on it. The other bosses shuffle as before.
var AnswerFirstBosses = map[model.BossID]bool{
	"pycharm": true,
}
