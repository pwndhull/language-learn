# Contributing to Lingua Aperta

Thank you for helping! Lingua Aperta is a free, open source app for learning
languages. You can help without writing any code: most of the app is course
content in plain JSON files, and every fix to a sentence makes a course better
for everyone who uses it.

This guide covers:

- [Run the app on your computer](#run-the-app-on-your-computer)
- [How courses work](#how-courses-work)
- [Add a new language pair](#add-a-new-language-pair)
- [Import sentences from Tatoeba](#import-sentences-from-tatoeba)
- [Translate the app's interface](#translate-the-apps-interface)
- [Write good exercises](#write-good-exercises)
- [Licensing: what we can and can't use](#licensing-what-we-can-and-cant-use)
- [Report a mistake in a course](#report-a-mistake-in-a-course)
- [Code of conduct](#code-of-conduct)

## Run the app on your computer

You need [Node.js](https://nodejs.org) 22 or newer and Git.

```sh
git clone https://github.com/pwndhull/language-learn.git
cd language-learn
npm install
npm run dev        # open the address it prints, e.g. http://localhost:5173
```

Other useful commands:

```sh
npm test           # all tests, including checks on every course file
npm run validate   # only the course content checks (fast)
npm run build      # the production site, in dist/
```

The live site is at <https://pwndhull.github.io/language-learn/>. Every change
merged into `main` is published there automatically.

## How courses work

Every course is a folder in [`courses/`](courses/), named
`<language you learn>-<language you speak>`. For example, `it-hi` is Italian
for Hindi speakers.

```
courses/
  it-hi/
    course.json          # name, level, description, list of units, credits
    units/
      tatoeba-01.json    # a unit: lessons with vocabulary and exercises
```

- `course.json` describes the course. Its `id` must equal the folder name,
  `target` is the language being learned and `source` is the learner's language.
  `units` lists the unit files in learning order.
- Each unit file holds lessons. A lesson has `vocabulary` (words or sentences
  with their translation) and `exercises`.
- Exercise types are `multiple-choice`, `translate` (into either language) and
  `listen`.

Every field is explained in [`src/course/types.ts`](src/course/types.ts).
Languages are named in [`src/course/languages.json`](src/course/languages.json);
add a line there if your language is missing.

The app finds every course folder by itself, so a new course needs no code
changes.

## Add a new language pair

1. **Copy a course folder.** For example, copy `courses/it-en` to
   `courses/es-en` for Spanish for English speakers.
2. **Edit `course.json`.** Set `id` to the folder name (`es-en`), `target` and
   `source` to the language codes, and write the `name`, `nativeName` and
   `description`. Write the description in the learner's language.
3. **Edit the units.** Replace the vocabulary and exercises, and list your unit
   files in `units` in `course.json`. Each unit's `id` must match its file name.
4. **Check your work.** Run `npm run validate`. If something is wrong, it tells
   you the file and the field to fix. Then run `npm run dev` and try a lesson.
5. **Open a pull request.** Say where the material comes from (your own
   writing, Tatoeba, …) so reviewers can check the license.

Not comfortable with Git? Open a ["New language" issue](https://github.com/pwndhull/language-learn/issues/new/choose)
instead and someone can help you get started.

## Import sentences from Tatoeba

[Tatoeba](https://tatoeba.org) is a big collection of sentences translated by
volunteers. The importer turns it into ready-to-use units with short, real
sentences, keeping the credit for every sentence.

### On your computer

The download script takes Tatoeba's three-letter codes (the `tatoeba` field in
`src/course/languages.json`). The importer takes the app's two-letter codes.

```sh
# Italian with English and Spanish translations
scripts/download-tatoeba.sh data ita eng spa
npm run import:tatoeba -- --data data --learn it --native en
npm run import:tatoeba -- --data data --learn it --native es
npm run validate
```

Options: `--count 160` sets how many sentences to import (8 per lesson).

**Few translations? Go through English.** Some pairs, such as Italian–Hindi,
have only a handful of direct translations. With `--via`, the importer also
links sentences through a bridge language: an Italian sentence translated into
English, whose English sentence is translated into Hindi.

```sh
scripts/download-tatoeba.sh data ita hin --via eng
npm run import:tatoeba -- --data data --learn it --native hi --via en
```

Direct translations always come first. Bridged ones fill the rest, credit the
English sentence as well ("via English translation #…"), and carry a note such
as "Translated through English" so learners know. Meaning can drift a little
through a bridge, so please read the bridged sentences before opening a pull
request.

The importer only replaces `tatoeba-*` units. Hand-written units in the same
course are kept. Unit and lesson titles are written in the learner's language
(see [`scripts/tatoeba-labels.mjs`](scripts/tatoeba-labels.mjs); add your
language there if it is missing).

### On GitHub, without installing anything

Maintainers can run the **Import Tatoeba** workflow: open the **Actions** tab,
choose **Import Tatoeba**, then **Run workflow**. Fill in:

- **learn**: the language to learn, e.g. `it`
- **native**: the learner's language, e.g. `hi`
- **via** (optional): a bridge language, e.g. `en`
- **count**: how many sentences, e.g. `160`

It downloads the files, runs the importer and the tests, and pushes the result
to a new branch named `tatoeba/<learn>-<native>-<run id>`. The run's summary
has a link to open a pull request from it.

## Translate the app's interface

The buttons and menus of the app are translated in `src/i18n/`, one file per
language: `src/i18n/hi.ts`, `src/i18n/es.ts`, and so on.

1. Copy `src/i18n/en.ts` to a new file named after your language code.
2. Translate every value. Keep the keys (the names on the left) exactly as they
   are, and leave any placeholders (names in curly braces) untouched.
3. Run `npm test`. The tests fail if your file is missing a key, so you can't
   forget one.

Write the way a friendly app in your language would talk to its users: short
and natural, not word-for-word from English.

## Write good exercises

- **Use natural sentences.** Prefer what a native speaker would really say over
  textbook phrasing. Short sentences (2 to 6 words) work best for beginners.
- **List every correct answer.** A `translate` exercise accepts anything in its
  `answers` list, so add the common ways of saying it ("I'm hungry", "I am
  hungry"). A learner who gives a right answer and is told it's wrong loses
  trust quickly.
- **Don't worry about small things.** Answer checking already ignores capital
  letters, punctuation, curly apostrophes and extra spaces. Missing accents and
  small typos count as correct, and the app shows the right spelling.
- **Make wrong choices believable.** In `multiple-choice`, the wrong options
  should be real sentences from the same lesson, not obvious nonsense.
- **Teach before testing.** Every word in an exercise should appear in the
  lesson's `vocabulary` or an earlier lesson.
- **Add notes where they help.** Use `notes` for gender, formality or a usage
  tip, and the lesson's `intro` for a short grammar or culture note.

## Licensing: what we can and can't use

- **Code** (everything outside `courses/`) is under the [MIT license](LICENSE).
- **Course content** (everything in `courses/`) is under
  [CC BY-SA 4.0](courses/LICENSE.md). By contributing content, you agree to
  share it under that license.
- **Only use compatible material.** Your own writing, public domain material,
  and material under CC BY or CC BY-SA are fine. Tatoeba (CC BY 2.0 FR) is our
  main source.
- **Keep the credit on every item.** Items from outside sources must keep their
  `attribution` (e.g. `Tatoeba #4567 by alice`) and `sourceUrl`, and the course
  must list the source in `credits` in `course.json`. The importer does this for
  you; please don't remove it when editing.
- **Never use non-commercial (NC) or no-derivatives (ND) material**, such as
  CC BY-NC or CC BY-ND, or sentences copied from textbooks, apps or websites
  without a clear open license. They can't be combined with CC BY-SA.

If you are unsure whether a source is OK, ask in an issue before you start.

## Report a mistake in a course

Found a wrong translation, a typo or an unnatural sentence? Please
[open a "Content mistake" issue](https://github.com/pwndhull/language-learn/issues/new/choose). Tell us the course,
the lesson, what it says and what it should say. If the item comes from
Tatoeba, you can also fix the sentence on Tatoeba itself (the link is in the
item's `sourceUrl`), which helps every project that uses it.

## Code of conduct

Be kind and patient. People here speak many languages and are at every level
of experience, so assume good intent, explain instead of correcting harshly,
and welcome newcomers. Harassment, insults and discrimination are not
tolerated; maintainers may remove comments or contributors that break this.
If something makes you uncomfortable, contact a maintainer privately.
