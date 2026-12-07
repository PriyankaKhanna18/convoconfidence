// Pure text clean-up for model replies. Shared by the server and the tests.

/**
 * Removes things a model can leak into its visible text: reasoning blocks,
 * special/control tokens such as <EOS_TOKEN>, <|end|> or </s>, markdown, stage
 * directions and wrapping quotes.
 */
export function stripModelArtifacts(raw: string): string {
  return (
    raw
      // Reasoning blocks some models emit inline.
      .replace(/<(think|thinking|reasoning)>[\s\S]*?<\/\1>/gi, '')
      .replace(/<(think|thinking|reasoning)>[\s\S]*$/gi, '')
      // Special tokens: <EOS_TOKEN>, <|END_OF_TURN_TOKEN|>, <|eot_id|>, </s>, <s>, [EOS], <eos>.
      .replace(/<\|[^|>]{1,40}\|>/g, '')
      .replace(/<\/?(?:s|eos|bos|pad|unk)>/gi, '')
      .replace(/<\/?[A-Z_]{2,40}(?:_TOKEN)?>/g, '')
      .replace(/<\/?[a-z_]*(?:token|turn|eos|eot)[a-z_]*>/gi, '')
      .replace(/\[(?:EOS|BOS|PAD|SEP|CLS|INST|\/INST)\]/gi, '')
  );
}

/** Makes a model line safe to show and speak: one plain line, no markup. */
export function cleanLine(raw: string): string {
  return stripModelArtifacts(raw)
    .replace(/```[\s\S]*?```/g, '')
    .replace(/\*\*?([^*]+)\*\*?/g, '$1')
    .replace(/\((?:[^)]*\b(?:smiles|laughs|pauses|nods|sighs)\b[^)]*)\)/gi, '')
    .replace(/^\s*(?:coach|barista|assistant|partner)\s*:\s*/i, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^["“]([^"“”]*)["”]$/, '$1')
    .trim();
}

/** Reads the first complete JSON object in a reply, ignoring text around it. */
export function firstJson(raw: string): any {
  const text = stripModelArtifacts(raw);
  const start = text.indexOf('{');
  if (start < 0) return null;
  let depth = 0;
  let inString = false;
  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      if (ch === '\\') i++;
      else if (ch === '"') inString = false;
    } else if (ch === '"') inString = true;
    else if (ch === '{') depth++;
    else if (ch === '}' && --depth === 0) {
      try {
        return JSON.parse(text.slice(start, i + 1));
      } catch {
        return null;
      }
    }
  }
  return null;
}
