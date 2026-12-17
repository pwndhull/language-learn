# Lingua Aperta

**Learn any language, free and open.** Lingua Aperta ("open language" in
Italian) is an open source language learning platform. It starts with Italian
for English speakers and is built so anyone can add a new language by writing
content files, without touching code.

## Status

Early days. What works today:

- A web app (phone and desktop) that lists courses, units and lessons
- A course format where each language is a folder of JSON files
- A sample Italian A1 unit (greetings)
- Automatic checks that catch mistakes in course files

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

## License

- Code: [MIT](LICENSE)
- Course content in `courses/`: [CC BY-SA 4.0](courses/LICENSE.md)
