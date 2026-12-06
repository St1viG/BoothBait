# Question files

Each boss has one question pool in this folder, in a file named after its id: `<bossId>.json`. Files whose name starts with `_` are examples that the server skips; [`_sample.json`](_sample.json) shows the format.

## Boss ids

| Boss | `bossId` |
|---|---|
| CLion | `clion` |
| RustRover | `rustrover` |
| PyCharm | `pycharm` |
| IntelliJ IDEA | `intellij-idea` |
| WebStorm | `webstorm` |

The list is a starting set. A new boss only needs a file with a new id.

## Format

```json
{
  "bossId": "clion",
  "bossName": "CLion",
  "questions": [
    {
      "id": "clion-001",
      "difficulty": 1,
      "topic": "language",
      "prompt": "What does this print?",
      "code": "std::cout << sizeof(char);",
      "answer": "1",
      "wrong": ["0", "4", "8"]
    }
  ]
}
```

| Field | Required | Rules |
|---|---|---|
| `bossId` | yes | Lower case letters, digits and single hyphens; the same as the file name |
| `bossName` | yes | Shown to players |
| `questions` | yes | At least one question of each difficulty |
| `questions[].id` | yes | Unique in the file, starting with `<bossId>-` |
| `questions[].difficulty` | yes | `1` (easy), `2` or `3` (hard) |
| `questions[].topic` | no | `language` or `ide` (IDE features such as refactorings, inspections and shortcuts) |
| `questions[].prompt` | yes | The question |
| `questions[].code` | no | A snippet shown below the prompt, with `\n` between lines. Leave it out when there is none |
| `questions[].answer` | yes | The correct choice |
| `questions[].wrong` | yes | 1 to 3 wrong choices, different from each other and from `answer` |

Unknown fields, repeated fields and anything after the closing brace are errors.

## Writing questions

- The server shuffles the choices, so never refer to their order ("all of the above", "the first one").
- A player has a few seconds (8 by default) and reads on a phone, so a question must be understood and answered at a glance. Aim for a prompt of at most 80 characters, choices of at most 25, and code of at most 4 lines of 30 characters (easy: one or two lines). A question that needs tracing a long snippet, or reading four long choices, is too slow even when it is correct.
- Exactly one choice must be right.
- A fight starts with difficulty 1 and moves up as it goes. The target is 200 per boss: 120 easy (`1`), 60 medium (`2`) and 20 hard (`3`), about 80% on the language and 20% on IDE features. Easy ones should be answerable in about 3 seconds.

## Checking a file

```
cd backend && go test ./internal/model -run ShippedQuestionPools
```

This reads every `.json` file here and reports each broken rule.
