export type Item = { label: string; done: boolean };
export type Result = { text: string; items?: Item[] };

// Arithmetic only. Never execute an expression as JavaScript.
export function calculate(source: string): number {
  const clean = source
    .replace(/[×x]/gi, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/(\d),(?=\d{3}\b)/g, '$1')
    .trim();
  const tokens = clean.match(/\d+\.?\d*|\.\d+|[()+*/^%-]/g) || [];
  if (!tokens.length || tokens.length > 180 || tokens.join('') !== clean.replace(/\s/g, ''))
    throw Error();
  let i = 0;
  function part(min: number): number {
    const t = tokens[i++];
    let n: number;
    if (t === '(') {
      n = part(0);
      if (tokens[i++] !== ')') throw Error();
    } else if (t === '-' || t === '+') n = (t === '-' ? -1 : 1) * part(3);
    else n = Number(t);
    if (tokens[i] === '%') {
      i++;
      n /= 100;
    }
    while (i < tokens.length) {
      const op = tokens[i];
      const p = op === '^' ? 3 : op === '*' || op === '/' ? 2 : op === '+' || op === '-' ? 1 : -1;
      if (p < min) break;
      i++;
      const rhs = part(op === '^' ? p : p + 1);
      n =
        op === '+'
          ? n + rhs
          : op === '-'
            ? n - rhs
            : op === '*'
              ? n * rhs
              : op === '/'
                ? n / rhs
                : n ** rhs;
    }
    if (!Number.isFinite(n)) throw Error();
    return n;
  }
  const result = part(0);
  if (i !== tokens.length) throw Error();
  return Number(result.toPrecision(13));
}

const units: Record<string, [string, number]> = {
  km: ['distance', 1000],
  m: ['distance', 1],
  cm: ['distance', 0.01],
  mm: ['distance', 0.001],
  mi: ['distance', 1609.344],
  miles: ['distance', 1609.344],
  ft: ['distance', 0.3048],
  in: ['distance', 0.0254],
  kg: ['weight', 1000],
  g: ['weight', 1],
  lb: ['weight', 453.59237],
  lbs: ['weight', 453.59237],
  hours: ['time', 3600],
  minutes: ['time', 60],
  seconds: ['time', 1],
  l: ['volume', 1000],
  ml: ['volume', 1],
};
export function runAction(input: string, items: Item[]): Result | null {
  const q = input
    .trim()
    .replace(/^(?:please\s+|can you\s+|could you\s+)+/i, '')
    .replace(/\?$/, '')
    .trim();
  const add =
    q.match(
      /^(?:(?:create|make|add|start)(?: me)?(?: a)?(?: new)? (?:task list|checklist|to[ -]?do list|tasks?|to[ -]?dos?)(?: with)?\s*[:\-]\s*|add (?:a )?task (?:to )?)([\s\S]+)/i,
    ) || q.match(/^add (.+) to (?:my |the )?(?:list|tasks|checklist|to[ -]?do list)$/i);
  if (add) {
    const rows = add[1]
      .split(/[,;\n]+/)
      .map((x) => x.replace(/^\s*[-•]\s*/, '').trim())
      .filter(Boolean);
    if (!rows.length || rows.length + items.length > 100 || rows.some((x) => x.length > 200))
      return { text: 'Use up to 100 tasks, with at most 200 characters per task.' };
    return {
      items: [...items, ...rows.map((label) => ({ label, done: false }))],
      text: 'Added to your checklist\n' + rows.map((x) => '• ' + x).join('\n'),
    };
  }
  if (
    /^(?:show|list|view)(?: me)?(?: my| the)? (?:tasks|list|checklist|to[ -]?dos?|to[ -]?do list)$/i.test(
      q,
    )
  )
    return {
      text:
        items.map((x, i) => i + 1 + '. ' + (x.done ? '✓ ' : '○ ') + x.label).join('\n') ||
        'Your checklist is empty. Try “Add task: Review my résumé”.',
    };
  const finish = q.match(
    /^(?:mark|complete|finish|reopen|uncheck|check off) (?:task |item )?#?(\d+)(?: as)?(?: done| complete| completed)?$/i,
  );
  if (finish) {
    const n = Number(finish[1]) - 1,
      done = !/^(reopen|uncheck)/i.test(q);
    return items[n]
      ? {
          items: items.map((x, i) => (n === i ? { ...x, done } : x)),
          text: (done ? 'Completed' : 'Reopened') + ' · ' + items[n].label,
        }
      : { text: 'That number is outside your checklist. Try “Show my tasks”.' };
  }
  const u = q.match(/^(?:convert )?(-?\d+(?:\.\d+)?)\s*([a-z]+)\s+(?:to|in|into)\s+([a-z]+)$/i);
  if (u) {
    const a = units[u[2].toLowerCase()],
      b = units[u[3].toLowerCase()];
    if (a && b && a[0] === b[0])
      return {
        text:
          u[1] + ' ' + u[2] + ' = ' + Number(((Number(u[1]) * a[1]) / b[1]).toPrecision(9)) + ' ' + u[3],
      };
  }
  const exp = q
    .replace(/^(?:calculate|solve|evaluate|what is|what’s|what's)\s*:?\s*/i, '')
    .replace(/\s+plus\s+/gi, '+')
    .replace(/\s+minus\s+/gi, '-')
    .replace(/\s+(?:times|multiplied by)\s+/gi, '*')
    .replace(/\s+divided by\s+/gi, '/')
    .replace(/\s*percent of\s+/gi, '%*')
    .replace(/%\s*of\s*/gi, '%*')
    .replace(/\s*=$/, '');
  if (/^[\s0-9.,()×÷xX^+%*/−-]+$/.test(exp) && /\d/.test(exp) && /[×÷xX^+%*/−-]/.test(exp)) {
    try {
      return { text: exp + ' = ' + calculate(exp) };
    } catch {
      return { text: 'Check the arithmetic expression. Try (120 + 80) / 4.' };
    }
  }
  const count = q.match(/^(?:count (?:the )?words(?: in)?|word count)\s*:\s*([\s\S]+)/i);
  if (count)
    return {
      text:
        count[1].trim().split(/\s+/).length + ' words · ' + Array.from(count[1]).length + ' characters',
    };
  if (/^(?:what(?:'s| is) )?(?:the |today.s )?(?:time|date|date and time)(?: now| today)?$/i.test(q))
    return { text: new Date().toLocaleString() };
  return null;
}

// Only import list entries after an explicit click. Never execute generated text.
export function listEntries(text: string): string[] {
  return [
    ...new Set(
      text.split('\n').flatMap((line) => {
        const label = line.match(/^\s*(?:[-*•]|\d+[.)])\s+(?:\[[ xX]\]\s*)?(.+)$/)?.[1]?.trim();
        return label && label.length <= 200 ? [label] : [];
      }),
    ),
  ];
}

// Quote an explicit definition when the file supplies one unambiguous match.
export function fileAction(request: string, source: string): Result | null {
  if (
    /^(?:please )?(?:count (?:the )?words|word count|how many words)(?: (?:are )?in (?:this|the)(?: attached)? (?:file|text|document))?\??$/i.test(
      request,
    )
  )
    return {
      text: source.trim().split(/\s+/).length + ' words · ' + Array.from(source).length + ' characters',
    };
  const question = request.match(
    /^(?:what|who) (is|are|was|were) (?:the )?([^?\n]+)\?(?:\s*Answer in \w+ words\.?)?$/i,
  );
  if (!question) return null;
  const prefix = (question[2].trim() + ' ' + question[1] + ' ').toLowerCase();
  const matches = source
    .split(/(?<=[.!?])\s+|\n+/)
    .map((x) => x.trim().replace(/^(?:the |[-*] )/i, ''))
    .filter((x) => x.toLowerCase().startsWith(prefix));
  if (matches.length !== 1) return null;
  return { text: 'From your file\n“' + matches[0].slice(prefix.length) + '”' };
}
