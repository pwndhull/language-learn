# Lingua Aperta

**Learn any language, free and open.** Lingua Aperta ("open language" in
Italian) is an open source language learning platform. It starts with Italian
for English speakers and is built so anyone can add a new language by writing
content files, without touching code.

## Status

Early days. What works today:

- A web app (phone and desktop) where you pick the language you speak and the one you want to learn
- A course format where each language is a folder of JSON files
- A sample Italian A1 unit (greetings)
- Automatic checks that catch mistakes in course files
- Listen to pronunciation: tap 🔊 next to any word or sentence, or play a whole lesson, at normal or slow speed. It uses the voices already on your phone or computer, so it needs no server or account

Coming next: interactive practice with spaced repetition review, the full
Italian A1 course, a public site, and a contributor guide.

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

### Adding a language

1. Copy `courses/it-en` to a new folder, such as `courses/es-en`.
2. Edit `course.json` (set `id` to the folder name) and the unit files.
3. Run `npm run validate`. It names the file and field of any problem.
4. Open a pull request.

## Where the material comes from

Courses use openly licensed material only, and every item keeps its credit.

| Source | What it gives us | License |
| --- | --- | --- |
| [Tatoeba](https://tatoeba.org) | Real sentences with human translations in 400+ languages, so any "I speak X, I want to learn Y" pair can have a course | CC BY 2.0 FR |
| [FSI courses](https://www.fsi-language-courses.org/fsi-italian-language-courses/) (US Foreign Service Institute) | Structured courses with audio, including Italian; planned for grammar units | Public domain |
| [Wiktionary](https://www.wiktionary.org) via [Kaikki](https://kaikki.org) | Word definitions, gender, conjugations; planned for vocabulary notes | CC BY-SA 4.0 |
| Hand-written lessons in this repo | Greetings and grammar explanations | CC BY-SA 4.0 |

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
names on every item.

## License

- Code: [MIT](LICENSE)
- Course content in `courses/`: [CC BY-SA 4.0](courses/LICENSE.md)
