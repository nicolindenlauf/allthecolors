/** Texts in the terminology the bar chooses (the standard's, ACES's, OCIO's or Resolve's). */
import type { SlotMeta } from "@nico.lindenlauf/corollary";
import { useRead } from "@nico.lindenlauf/tare/react";
import { useMemo } from "react";
import type { Words } from "../library/advice.ts";
import { capital, say, textIn } from "../science/encodings/index.ts";
import { TERMINOLOGY } from "../sheet/settings.ts";

/** Names and sentences in it; a sentence naming fields and options ("{transferFunction:pq}") with
 * their names there. */
export const useWords = (): Words => {
  const terminology = useRead(TERMINOLOGY);
  return useMemo(
    () => ({
      of: (texts) => textIn(texts, terminology),
      say: (text, values) => {
        try {
          return say(text, terminology, values);
        } catch {
          // Braces of its own (a file's note): as it is.
          return text;
        }
      },
    }),
    [terminology],
  );
};
/** A slot's, or a group's, title in it. */
export const useTitle = ({ title, terms }: Pick<SlotMeta, "title" | "terms">): string => {
  const words = useWords();
  return terms === undefined ? title : capital(words.of(terms));
};
