/**
 * Titles used for the units and lessons that the Tatoeba importer builds,
 * written in the learner's own language (the course's "source" language).
 *
 * Shared by scripts/import-tatoeba.mjs and scripts/relabel-tatoeba-units.mjs.
 * To add a language, add an entry with the same keys. Languages without an
 * entry use English.
 */
export const TATOEBA_LABELS = {
  en: {
    unit: "Everyday sentences",
    unitDescription: "Short, real sentences with translations by Tatoeba contributors.",
    lesson: "Phrases",
    throughEnglish: "Translated through English",
  },
  es: {
    unit: "Frases cotidianas",
    unitDescription: "Frases cortas y reales, con traducciones de colaboradores de Tatoeba.",
    lesson: "Expresiones",
    throughEnglish: "Traducido a través del inglés",
  },
  fr: {
    unit: "Phrases du quotidien",
    unitDescription: "Des phrases courtes et authentiques, traduites par les contributeurs de Tatoeba.",
    lesson: "Expressions",
    throughEnglish: "Traduit en passant par l'anglais",
  },
  de: {
    unit: "Sätze für jeden Tag",
    unitDescription: "Kurze, echte Sätze mit Übersetzungen von Tatoeba-Mitwirkenden.",
    lesson: "Redewendungen",
    throughEnglish: "Über das Englische übersetzt",
  },
  pt: {
    unit: "Frases do dia a dia",
    unitDescription: "Frases curtas e reais, com traduções de colaboradores do Tatoeba.",
    lesson: "Expressões",
    throughEnglish: "Traduzido por meio do inglês",
  },
  hi: {
    unit: "रोज़मर्रा के वाक्य",
    unitDescription: "छोटे, असली वाक्य, जिनका अनुवाद Tatoeba के योगदानकर्ताओं ने किया है।",
    lesson: "वाक्यांश",
    throughEnglish: "अंग्रेज़ी के ज़रिए अनुवादित",
  },
  it: {
    unit: "Frasi di tutti i giorni",
    unitDescription: "Frasi brevi e reali, con traduzioni dei collaboratori di Tatoeba.",
    lesson: "Espressioni",
    throughEnglish: "Tradotto passando per l'inglese",
  },
};

/** Labels for a native (source) language code such as "hi" or "pt-BR". Falls back to English. */
export function labelsFor(native) {
  const base = String(native).toLowerCase().split("-")[0];
  return TATOEBA_LABELS[native] ?? TATOEBA_LABELS[base] ?? TATOEBA_LABELS.en;
}

/**
 * Note shown on a vocabulary item whose translation was reached through a
 * bridge language. Only English bridges are translated; other bridges get
 * an English note naming the bridge language.
 */
export function pivotNote(native, bridgeCode, bridgeName) {
  if (bridgeCode === "en") return labelsFor(native).throughEnglish;
  return `Translated through ${bridgeName}`;
}
