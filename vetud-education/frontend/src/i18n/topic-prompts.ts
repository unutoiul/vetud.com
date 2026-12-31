import type messages from "./messages/en.json"

/**
 * The community's starter questions. Kept apart from ./actions, which the header loads on every page: they name
 * medicines, and the book page that ads lead to must not carry those names.
 */
const TOPIC_PROMPTS: Record<string, keyof typeof messages.Actions> = {
  "How do I tell a good study from a weak one?": "topicPrompt1",
  "What does an FDA advisory meeting actually decide?": "topicPrompt2",
  "How do I read a certificate of analysis?": "topicPrompt3",
  "What did the newest retatrutide trial measure?": "topicPrompt4",
  "Why do trial results differ from what people report?": "topicPrompt5",
  "What is known about keeping weight off afterwards?": "topicPrompt6",
  "What do the BPC-157 animal studies actually show?": "topicPrompt7",
  "Which recovery peptides have any human data?": "topicPrompt8",
  "How do growth-hormone secretagogues differ?": "topicPrompt9",
  "What is the evidence for Selank outside Russia?": "topicPrompt10",
  "How are sleep studies measured?": "topicPrompt11",
  "Semax: what has been tested in people?": "topicPrompt12",
  "What do the GHK-Cu skin studies show?": "topicPrompt13",
  "Why do doctors warn about tanning peptides?": "topicPrompt14",
  "Copper peptides for hair: what is known?": "topicPrompt15",
  "What has NAD+ research found in people?": "topicPrompt16",
  "How strong is the evidence for MOTS-c?": "topicPrompt17",
  "What does SS-31's approval cover?": "topicPrompt18",
  "How does PT-141 differ from other treatments?": "topicPrompt19",
  "What is kisspeptin being studied for?": "topicPrompt20",
  "Which fertility hormones are approved medicines?": "topicPrompt21",
}

export function translatePrompt(t: (key: keyof typeof messages.Actions) => string, prompt: string): string {
  const key = TOPIC_PROMPTS[prompt]
  return key ? t(key) : prompt
}
