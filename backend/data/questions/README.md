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
- A player has a few seconds (8 by default) and reads on a phone. Aim for a prompt of at most 120 characters, choices of at most 40, and code of at most 6 lines of 35 characters.
- Exactly one choice must be right.
- A fight starts with difficulty 1 and moves up as it goes, so write plenty at every level. About 30 per level is a good target.

## Checking a file

```
cd backend && go test ./internal/model -run ShippedQuestionPools
```

This reads every `.json` file here and reports each broken rule.
