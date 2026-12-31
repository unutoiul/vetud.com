import "server-only"
import { getLanguageMessages } from "./config"
import type { ContentDictionary, ContentTemplates } from "./content"
import clientKeys from "./content/client-keys.json"
import type { Language } from "./languages"

type ContentFile = { translations: ContentDictionary; templates: ContentTemplates }

const ENGLISH: ContentFile = { translations: {}, templates: {} }

/** Page text is translated in files kept in this project (npm run translate), so it never depends on a backend call. */
const content = async (language: Language): Promise<ContentFile> =>
  language === "en" ? ENGLISH : ((await import(`./content/${language}.json`)).default as ContentFile)

export async function getLanguageI18n(language: Language) {
  const base = await getLanguageMessages(language)
  const { translations, templates } = await content(language)
  return { ...base, messages: { ...base.messages, Content: translations, ContentTemplates: templates } }
}

const CLIENT_KEYS = new Set<string>(clientKeys)
const clientOnly = <T>(record: Record<string, T>) =>
  Object.fromEntries(Object.entries(record).filter(([key]) => CLIENT_KEYS.has(key)))

/**
 * The home page's texts its client component (PeptideExplorer) reads; the rest is rendered on the server.
 * These texts go to every page, so the medicine names stay out of the book page, which ads lead to.
 */
const CLIENT_HERO_KEYS = [
  "featuredGuides",
  "series",
  "placeboChange",
  "readNamedGuide",
  "openGuide",
  "allGuides",
  "featured",
] as const

/** The community's starter questions name medicines and are only rendered on the server. */
const isStarterQuestion = (key: string) => key.startsWith("topicPrompt")

/** What the browser receives: the menus and the text client components show, not whole guides. */
export async function getClientI18n(language: Language) {
  const full = await getLanguageI18n(language)
  const hero = full.messages.LearnHero
  return {
    ...full,
    messages: {
      ...full.messages,
      LearnHero: Object.fromEntries(CLIENT_HERO_KEYS.map((key) => [key, hero[key]])),
      Actions: Object.fromEntries(
        Object.entries(full.messages.Actions).filter(([key]) => !isStarterQuestion(key)),
      ),
      Content: clientOnly(full.messages.Content),
      ContentTemplates: clientOnly(full.messages.ContentTemplates),
    },
  }
}
