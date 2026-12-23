/**
 * Parse JSON that may still be streaming in, by closing any open string, object or array.
 * Returns undefined when the text can't be completed into valid JSON.
 */
export function parsePartialJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    // fall through and try to complete it
  }
  const stack: string[] = [];
  let inString = false;
  let escaped = false;
  for (const ch of text) {
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === "{") stack.push("}");
    else if (ch === "[") stack.push("]");
    else if ((ch === "}" || ch === "]") && stack[stack.length - 1] === ch) stack.pop();
  }
  let completed = text + (inString ? '"' : "");
  completed = completed.replace(/,\s*$/, "").replace(/:\s*$/, ': null');
  completed += stack.reverse().join("");
  try {
    return JSON.parse(completed);
  } catch {
    return undefined;
  }
}
