# Lingua Aperta

**Learn any language, free and open.** Lingua Aperta ("open language" in
Italian) is an open source language learning platform. It starts with Italian
for English speakers and is built so anyone can add a new language by writing
content files, without touching code.

Try it: **https://pwndhull.github.io/language-learn/**

## What you get

- **Courses:** Italian A1 for speakers of English, Spanish, French, German,
  Portuguese and Hindi. Twelve hand-written units (greetings, numbers, essere
  and avere, articles, café, family, time, -are verbs, questions, colours,
  travel, irregular verbs) plus real sentences from Tatoeba.
- **Practice:** multiple choice, translation both ways, typing or word tiles,
  listening, and match-the-pairs. Answers forgive missing accents and small typos.
  Wrong answers come back once before the end.
- **Spaced review:** every word you learn gets a review schedule, so it comes
  back just before you'd forget it.
- **Progress:** XP, a daily goal, day streaks, stars per lesson, a weekly chart
  and a word list with how well you know each word.
- **Pronunciation:** tap 🔊 on any word or sentence, at normal or slow speed,
  using the voices already on your device.
- **Works offline and installs like an app** (PWA). No account, no ads, no
  tracking: progress stays in your browser, with backup and restore in Settings.
- **The app speaks your language:** the interface is in English, Spanish,
  French, German, Portuguese and Hindi.
- Mobile-first, keyboard friendly, light and dark themes.

Want to help? Read the [contributor guide](CONTRIBUTING.md).

## Run it locally

You need [Node.js](https://nodejs.org) 22 or newer.

```sh
npm install
npm run dev        # open the printed URL
npm test           # run tests, including course content checks
npm run build      # production build in dist/
```

## How courses work

Every course is a folder in [`courses/`](courses/), named
`<language learned>-<language taught in>`, for example `it-en` is Italian for
English speakers.

```
courses/
  it-en/
    course.json            # name, level, description, list of units
    units/
      01-greetings.json    # lessons: vocabulary and exercises
```

The app finds every folder automatically. The full format, with every field
explained, is in [`src/course/types.ts`](src/course/types.ts).

Exercise types: `multiple-choice`, `translate` (either direction) and `listen`.
The app also builds practice questions from each lesson's vocabulary.

### Adding a language

See [CONTRIBUTING.md](CONTRIBUTING.md) for the full guide. In short:

1. Copy `courses/it-en` to a new folder, such as `courses/es-en`.
2. Edit `course.json` (set `id` to the folder name) and the unit files.
3. Run `npm run validate`. It names the file and field of any problem.
4. Open a pull request.

## Where the material comes from

Courses use openly licensed material only, and every item keeps its credit.

| Source | What it gives us | License |
| --- | --- | --- |
| [Tatoeba](https://tatoeba.org) | Real sentences with human translations in 400+ languages, so any "I speak X, I want to learn Y" pair can have a course | CC BY 2.0 FR |
| Hand-written lessons in this repo | The 12 beginner units, grammar notes and exercises | CC BY-SA 4.0 |

Other open sources that suit future units: the public domain
[FSI courses](https://www.fsi-language-courses.org/fsi-italian-language-courses/)
(structured lessons with audio) and [Wiktionary](https://www.wiktionary.org)
data via [Kaikki](https://kaikki.org) (CC BY-SA 4.0) for vocabulary notes.
They are not imported yet; see the contributor guide if you'd like to help.

Material under a non-commercial license (for example CC BY-NC) is not used,
because it can't be combined with this project's CC BY-SA content.

### Importing Tatoeba sentences

```sh
scripts/download-tatoeba.sh data ita eng spa      # Italian, with English and Spanish translations
npm run import:tatoeba -- --data data --learn it --native en
npm run import:tatoeba -- --data data --learn it --native es
npm run validate
```

This writes `courses/it-en/units/tatoeba-*.json` (and so on), keeps any
hand-written units, and records the Tatoeba sentence ids and contributor
names on every item. For a language pair with few direct translations, add
`--via en` to link through English (marked as indirect on each item).
You can also run the **Import Tatoeba** workflow from the Actions tab on
GitHub, which opens a branch with the new units.

## License

- Code: [MIT](LICENSE)
- Course content in `courses/`: [CC BY-SA 4.0](courses/LICENSE.md)
