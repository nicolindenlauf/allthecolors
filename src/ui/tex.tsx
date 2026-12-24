/** A formula written out by KaTeX (katex.org); a formula it can't read shows as its source. */
import katex from "katex";
import "katex/dist/katex.min.css";
import { useMemo } from "react";

export const Tex = ({ tex, block = false }: { tex: string; block?: boolean }) => {
  const html = useMemo(() => katex.renderToString(tex, { displayMode: block, throwOnError: false, strict: "ignore" }), [tex, block]);
  return <span className={block ? "block overflow-x-auto" : undefined} dangerouslySetInnerHTML={{ __html: html }} />;
};
