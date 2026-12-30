import type { DialoguePayload, PortraitId } from './types';

export type SinglePortraitKey = Exclude<PortraitId, 'duo' | 'trio' | 'llew_trio' | 'sullivan_morwen'>;
export type SpeakerTone = NonNullable<DialoguePayload['speakerTone']>;

export interface DetectedSpeaker {
  speaker: string;
  portrait: SinglePortraitKey;
  tone: SpeakerTone;
}

export interface SpeakerDetectContext {
  heading?: string;
  fallbackPortrait?: PortraitId;
  fallbackTone?: SpeakerTone;
}

export interface DialogueBeat {
  text: string;
  speakerInfo: DetectedSpeaker | null;
}

export interface SplitDialogueOptions {
  shopLayout?: boolean;
  maxBeatChars?: number;
  maxSentencesPerBeat?: number;
}

interface SpeakerDef {
  nameRe: string;
  speaker: string;
  portrait: SinglePortraitKey;
  tone: SpeakerTone;
}

const SPEAKER_DEFS: SpeakerDef[] = [
  // Specific multi-word / disambiguated names first
  { nameRe: 'Scout\\s+Aldric|Southern\\s+Road\\s+Scout|Road\\s+Scout', speaker: 'Scout Aldric', portrait: 'south_scout', tone: 'path' },
  { nameRe: 'Bosun(?:-Instructor)?\\s+Callum', speaker: 'Bosun-Instructor Callum', portrait: 'trainer_callum', tone: 'brent' },
  { nameRe: 'Shepherd\\s+Callum', speaker: 'Shepherd Callum', portrait: 'shepherd', tone: 'path' },
  { nameRe: 'Courier\\s+Davin|Davin', speaker: 'Davin', portrait: 'courier_callum', tone: 'llew' },
  { nameRe: 'Lady\\s+Elenora(?:\\s+Llew)?|Lady\\s+Llew|Elenora', speaker: 'Lady Elenora Llew', portrait: 'lady_llew', tone: 'llew' },
  { nameRe: 'Lady\\s+Vivienne(?:\\s+(?:Vane|Locke))?|Vivienne(?:\\s+(?:Vane|Locke))?', speaker: 'Lady Vivienne Vane', portrait: 'vivienne_locke', tone: 'llew' },
  { nameRe: 'Nanny\\s+Beatrice|Beatrice', speaker: 'Nanny Beatrice', portrait: 'nanny_beatrice', tone: 'llew' },
  { nameRe: 'House\\s+Steward|The\\s+Steward|Steward|Butler', speaker: 'House Steward', portrait: 'mansion_butler', tone: 'neutral' },
  { nameRe: 'Duchess', speaker: 'Duchess', portrait: 'estate_lapdog', tone: 'llew' },
  { nameRe: 'Graham(?:\\s+Greaves)?|Lord\\s+Greaves', speaker: 'Graham Greaves', portrait: 'edmund_ashworth', tone: 'sullivan' },
  { nameRe: 'Aldric\\s+Branwen|Aldric', speaker: 'Aldric Branwen', portrait: 'branwen_father', tone: 'brent' },
  { nameRe: 'Hazel\\s+Branwen|Hazel', speaker: 'Hazel Branwen', portrait: 'branwen_mother', tone: 'brent' },
  { nameRe: 'Finch\\s+Branwen|Finch', speaker: 'Finch Branwen', portrait: 'finch_branwen', tone: 'brent' },
  { nameRe: 'Harbor\\s+Master\\s+Owen|Owen', speaker: 'Harbor Master Owen', portrait: 'harbor_master', tone: 'brent' },
  { nameRe: 'Marshal\\s+Dunstan|Dunstan', speaker: 'Marshal Dunstan', portrait: 'marshal_dunstan', tone: 'brent' },
  { nameRe: '(?:Hunter\\s+)?Torin(?:\\s+Vale)?', speaker: 'Torin Vale', portrait: 'hunter_torin', tone: 'brent' },
  { nameRe: '(?:Hunter\\s+)?Maeve(?:\\s+Holt)?|Tamsin', speaker: 'Maeve Holt', portrait: 'hunter_tamsin', tone: 'path' },
  { nameRe: '(?:Quartermaster\\s+)?Garret(?:\\s+Calder)?', speaker: 'Quartermaster Garret Calder', portrait: 'hunter_garret', tone: 'brent' },
  { nameRe: 'Captain\\s+(?:Brinehook\\s+)?Garrick|Brinehook\\s+Garrick|Garrick', speaker: 'Captain Brinehook Garrick', portrait: 'pirate_garrick', tone: 'brent' },
  { nameRe: 'Barnacle\\s+Ned|Ned', speaker: 'Barnacle Ned', portrait: 'pirate_ned', tone: 'brent' },
  { nameRe: 'Riptide\\s+Mags|Mags', speaker: 'Riptide Mags', portrait: 'pirate_mags', tone: 'brent' },
  { nameRe: 'Quartermaster\\s+Brinebeard|Brinebeard', speaker: 'Quartermaster Brinebeard', portrait: 'harbor_pirate_captain', tone: 'brent' },
  { nameRe: 'Red-Mae(?:\\s+the\\s+Deck-Mate)?', speaker: 'Red-Mae', portrait: 'harbor_pirate_mate', tone: 'brent' },
  { nameRe: 'Dockhand\\s+Emrys|Emrys', speaker: 'Dockhand Emrys', portrait: 'harbor_sailor', tone: 'path' },
  { nameRe: 'Mair(?:\\s+the\\s+Fishwife)?', speaker: 'Mair the Fishwife', portrait: 'harbor_woman', tone: 'path' },
  { nameRe: 'Carys(?:\\s+the\\s+Net-Mender)?', speaker: 'Carys the Net-Mender', portrait: 'harbor_carys', tone: 'path' },
  { nameRe: 'Old\\s+Sailor', speaker: 'Old Sailor', portrait: 'harbor_old_sailor', tone: 'path' },
  { nameRe: 'Ser\\s+Hadrian(?:\\s+of\\s+the\\s+First\\s+Vigil)?', speaker: 'Ser Hadrian', portrait: 'ser_hadrian', tone: 'llew' },
  { nameRe: 'Sister\\s+Linnet(?:\\s+of\\s+the\\s+First\\s+Vigil)?', speaker: 'Sister Linnet', portrait: 'sister_linnet', tone: 'sullivan' },
  { nameRe: '(?:Graham\\s+Greaves|Younger\\s+Gray)(?:\\s+of\\s+the\\s+First\\s+Vigil)?', speaker: 'Graham Greaves', portrait: 'younger_gray', tone: 'sullivan' },
  { nameRe: '(?:Niklas\\s+Fenn|Younger\\s+Nick)(?:\\s+of\\s+the\\s+First\\s+Vigil)?', speaker: 'Niklas Fenn', portrait: 'younger_nick', tone: 'brent' },
  // Core party & rivals
  { nameRe: 'Brent(?:\\s+Branwen)?', speaker: 'Brent Branwen', portrait: 'brent', tone: 'brent' },
  { nameRe: 'Path(?:\\s+Dunning)?', speaker: 'Path Dunning', portrait: 'path', tone: 'path' },
  { nameRe: 'Sullivan(?:\\s+Stellmere)?', speaker: 'Sullivan', portrait: 'sullivan', tone: 'sullivan' },
  { nameRe: 'Morwen', speaker: 'Morwen', portrait: 'morwen', tone: 'morwen' },
  { nameRe: 'Pemberton(?:\\s+Llew)?', speaker: 'Pemberton Llew', portrait: 'pemberton', tone: 'llew' },
  { nameRe: 'Orion(?:\\s+Llew)?', speaker: 'Orion Llew', portrait: 'orion', tone: 'llew' },
  { nameRe: 'Hawke(?:\\s+Llew)?', speaker: 'Hawke Llew', portrait: 'hawke', tone: 'llew' },
  { nameRe: 'Gray', speaker: 'Gray', portrait: 'gray', tone: 'sullivan' },
  // Briarhollow & overworld NPCs
  { nameRe: 'Warden\\s+Mael|Mael', speaker: 'Warden Mael', portrait: 'warden', tone: 'neutral' },
  { nameRe: 'Nick(?:\\s+the\\s+Merchant)?', speaker: 'Nick', portrait: 'nick', tone: 'neutral' },
  { nameRe: 'Innkeeper\\s+Bram|Bram', speaker: 'Innkeeper Bram', portrait: 'bram', tone: 'neutral' },
  { nameRe: 'Archivist\\s+Maren|Maren', speaker: 'Archivist Maren', portrait: 'maren', tone: 'path' },
  { nameRe: 'Herbalist\\s+Fern|Fern', speaker: 'Herbalist Fern', portrait: 'fern', tone: 'path' },
  { nameRe: '(?:Instructor|Trainer)\\s+Gareth|Gareth', speaker: 'Instructor Gareth', portrait: 'gareth', tone: 'neutral' },
  { nameRe: 'Elder\\s+Halvard|Halvard', speaker: 'Elder Halvard', portrait: 'halvard', tone: 'neutral' },
  { nameRe: '(?:Gate\\s+)?Warden\\s+Fenwick|Fenwick', speaker: 'Gate Warden Fenwick', portrait: 'fenwick', tone: 'neutral' },
  { nameRe: 'Minstrel\\s+Justin|Justin', speaker: 'Minstrel Justin', portrait: 'justin', tone: 'path' },
  { nameRe: 'Madame\\s+Vespera|Vespera', speaker: 'Madame Vespera', portrait: 'vespera', tone: 'morwen' },
  { nameRe: 'Sable(?:\\s+the\\s+Curio-Peddler)?', speaker: 'Sable', portrait: 'sable', tone: 'morwen' },
  { nameRe: 'Stablehand\\s+Rowan|Rowan', speaker: 'Stablehand Rowan', portrait: 'rowan', tone: 'path' },
  { nameRe: 'Milo', speaker: 'Milo', portrait: 'milo', tone: 'path' },
  { nameRe: 'Clara', speaker: 'Clara', portrait: 'clara', tone: 'path' },
  { nameRe: 'Martha', speaker: 'Martha', portrait: 'martha', tone: 'path' },
  { nameRe: 'Julian', speaker: 'Julian', portrait: 'ghost_julian', tone: 'sullivan' },
  { nameRe: 'Evelyn', speaker: 'Evelyn', portrait: 'ghost_evelyn', tone: 'sullivan' },
  { nameRe: 'Toby', speaker: 'Toby', portrait: 'ghost_toby', tone: 'sullivan' },
  { nameRe: 'Callum', speaker: 'Shepherd Callum', portrait: 'shepherd', tone: 'path' },
  { nameRe: 'Finnegan', speaker: 'Finnegan', portrait: 'traveler', tone: 'neutral' },
  { nameRe: 'Bramble', speaker: 'Bramble', portrait: 'bramble_dog', tone: 'path' },
  { nameRe: 'Barley', speaker: 'Barley', portrait: 'barley_horse', tone: 'path' },
  { nameRe: 'Thistle', speaker: 'Thistle', portrait: 'pack_mule', tone: 'path' },
  { nameRe: 'Mouser', speaker: 'Mouser', portrait: 'mouser_cat', tone: 'neutral' },
  { nameRe: 'Quill', speaker: 'Quill', portrait: 'library_bird', tone: 'path' },
];

const INLINE_SPEAKER_NAME_UNION = SPEAKER_DEFS.map((d) => d.nameRe).join('|');
const INLINE_SWITCH_RE = new RegExp(
  `(["”])\\s+(?=(?:${INLINE_SPEAKER_NAME_UNION})\\b[^"”\\n]{0,85}:\\s*["“])`,
  'g'
);

function resolveAmbiguousSpeaker(def: SpeakerDef, ctx?: SpeakerDetectContext): DetectedSpeaker {
  let portrait = def.portrait;
  let speaker = def.speaker;
  let tone = def.tone;

  const headingLow = (ctx?.heading ?? '').toLowerCase();
  const fp = ctx?.fallbackPortrait;

  if (portrait === 'pemberton' && fp === 'pemberton_crimson') {
    portrait = 'pemberton_crimson';
  } else if (portrait === 'morwen' && fp === 'morwen_half_ghost') {
    portrait = 'morwen_half_ghost';
  } else if (portrait === 'morwen' && fp === 'morwen_living') {
    portrait = 'morwen_living';
  } else if ((portrait === 'edmund_ashworth' || portrait === 'gray') && fp === 'younger_gray') {
    portrait = 'younger_gray';
    speaker = 'Graham Greaves';
  } else if (portrait === 'gray' && fp === 'edmund_ashworth') {
    portrait = 'edmund_ashworth';
    speaker = 'Graham Greaves';
  } else if (portrait === 'clara') {
    if (
      fp === 'ghost_clara' ||
      headingLow.includes('ghost') ||
      headingLow.includes('manor') ||
      headingLow.includes('specter') ||
      headingLow.includes('stellmere') ||
      headingLow.includes('hollow')
    ) {
      portrait = 'ghost_clara';
      tone = 'sullivan';
    }
  } else if (portrait === 'shepherd' && def.nameRe === 'Callum') {
    if (
      fp === 'trainer_callum' ||
      headingLow.includes('bosun') ||
      headingLow.includes('saltport') ||
      headingLow.includes('harbor') ||
      headingLow.includes('dock')
    ) {
      portrait = 'trainer_callum';
      speaker = 'Bosun-Instructor Callum';
      tone = 'brent';
    }
  } else if (portrait === 'branwen_father' && fp === 'south_scout') {
    portrait = 'south_scout';
    speaker = 'Scout Aldric';
    tone = 'path';
  }

  return { speaker, portrait, tone };
}

const OBJECT_PRECEDER_RE =
  /(?:\b(?:at|to|toward|towards|beside|between|with|on|for|about|of|off|from|against|over|near|behind|before|after|like|than|until|into|onto|past|through|upon|nudges|nudging|tells|telling|asks|asking|reminds|reminding|hands|handing|passes|passing|gives|giving|shows|showing|faces|facing|watches|watching|eyes|eyeing|studies|studying|hears|hearing|meets|meeting|calls|calling|joins|joining|leaves|leaving|follows|following|helps|helping|pulls|pulling|pushes|pushing|grabs|grabbing|catches|catching|teases|teasing|assures|assuring|warns|warning|thanks|thanking|greets|greeting|pats|patting|claps|clapping|taps|tapping|elbows|elbowing|shoulders|fixes|fixed|glancing|looking|staring|smiling|grinning|nodding|turning|pointing|gesturing|waving|bowing|saluting|leaning)\s+|['’]s\s+)$/i;

export function detectSpeakerBeat(text: string, ctx?: SpeakerDetectContext): DetectedSpeaker | null {
  const trimmed = text.trim();
  if (!trimmed) return null;

  // 1. Check for a quote attribution before the first opening quote (`... <Speaker> <verb>: "..."`)
  const quoteIdx = trimmed.search(/["“]/);
  if (quoteIdx > 0) {
    const beforeQuote = trimmed.slice(0, quoteIdx);
    const colonMatch = beforeQuote.match(/(?:^|[.!?]\s+)([^.!?\n]{1,180}):\s*$/);
    if (colonMatch) {
      const clause = colonMatch[1];
      let bestPos = -1;
      let bestDef: SpeakerDef | null = null;
      for (const def of SPEAKER_DEFS) {
        const re = new RegExp(`\\b(?:${def.nameRe})\\b`, 'gi');
        let m: RegExpExecArray | null;
        while ((m = re.exec(clause)) !== null) {
          const after = clause.slice(m.index + m[0].length);
          // Skip possessives like "Hawke's ears" or "Brent's desk"
          if (/^['’]s\b/.test(after)) continue;
          const before = clause.slice(0, m.index);
          if (OBJECT_PRECEDER_RE.test(before)) continue;
          if (m.index > bestPos) {
            bestPos = m.index;
            bestDef = def;
          }
        }
      }
      if (bestDef) {
        return resolveAmbiguousSpeaker(bestDef, ctx);
      }
    }
  }

  // 2. Fallback: explicit start-of-paragraph speaker cue (`Brent: ...` or `"..." — Brent`)
  const lead = trimmed.slice(0, 150);
  for (const def of SPEAKER_DEFS) {
    const startRe = new RegExp(
      `^(?:(?:Even|Then|Meanwhile,)\\s+)?(?:${def.nameRe})\\b(?![’']s\\s+(?:room|bedroom|bed|desk|garden|wagon|home|manor|house|mansion|shop|cart|counter|study|bench|field\\s+test))[^"”]{0,95}[:\\n]|^["“][^"”]+["”]\\s*(?:—|--)?\\s*(?:${def.nameRe})\\b`,
      'i'
    );
    if (startRe.test(lead)) {
      return resolveAmbiguousSpeaker(def, ctx);
    }
  }

  return null;
}

export function detectNarrationSubject(text: string, ctx?: SpeakerDetectContext): DetectedSpeaker | null {
  const trimmed = text.trim();
  if (!trimmed || trimmed.includes('"') || trimmed.includes('“')) return null;

  const sentences = trimmed.split(/(?<=[.!?])\s+/);
  for (let sIdx = sentences.length - 1; sIdx >= 0; sIdx -= 1) {
    const sent = sentences[sIdx];
    let bestPos = Infinity;
    let best: SpeakerDef | null = null;
    for (const def of SPEAKER_DEFS) {
      const re = new RegExp(`\\b(?:${def.nameRe})(?:['’]s)?\\b`, 'gi');
      let m: RegExpExecArray | null;
      while ((m = re.exec(sent)) !== null) {
        const before = sent.slice(0, m.index);
        if (OBJECT_PRECEDER_RE.test(before)) continue;
        if (m.index < bestPos) {
          bestPos = m.index;
          best = def;
        }
      }
    }
    if (best) {
      return resolveAmbiguousSpeaker(best, ctx);
    }
  }
  return null;
}

export function detectSpeakerFromHeading(
  heading?: string,
  fallbackPortrait?: PortraitId
): DetectedSpeaker | null {
  if (!heading) return null;
  const primary = heading.split('•')[0].trim();
  if (!primary) return null;
  const h = primary.toLowerCase();

  // Skip multi-character headings like "Brent & Path" or "The Llew Brothers"
  if (h.includes('&') || h.includes(' and ') || h.includes('brothers') || h.includes(' vs.') || h.includes(' vs ')) {
    return null;
  }
  // Skip possessive object/location headings like "Brent's Adventure Desk" or "Pemberton's Canopy Bed"
  if (/['’]s\b/.test(h)) {
    return null;
  }

  for (const def of SPEAKER_DEFS) {
    const re = new RegExp(`\\b(?:${def.nameRe})\\b`, 'i');
    if (re.test(primary)) {
      return resolveAmbiguousSpeaker(def, { heading, fallbackPortrait });
    }
  }
  return null;
}

function isProtectedAbbrev(textBeforePeriod: string): boolean {
  return /\b(?:Mr|Mrs|Ms|Dr|St|Ser|No|vs|Capt|Lt|Sgt|Prof|Sr|Jr)$/i.test(textBeforePeriod);
}

function splitIntoSentences(text: string): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];

  const sentences: string[] = [];
  let start = 0;
  let inBold = false;

  for (let i = 0; i < trimmed.length; i += 1) {
    if (trimmed[i] === '*' && trimmed[i + 1] === '*') {
      inBold = !inBold;
      i += 1;
      continue;
    }
    if (inBold) continue;

    const ch = trimmed[i];
    if (ch !== '.' && ch !== '!' && ch !== '?') continue;

    // Skip ellipsis internal dots
    if (ch === '.' && (trimmed[i + 1] === '.' || trimmed[i - 1] === '.')) {
      // Allow split only at the END of an ellipsis if followed by whitespace + uppercase/quote
      if (trimmed[i + 1] === '.') continue;
    }

    // Protect abbreviations like "Mr." or "Ser."
    if (ch === '.' && isProtectedAbbrev(trimmed.slice(start, i))) {
      continue;
    }

    // Consume optional closing quote(s) or parenthesis immediately after punctuation
    let end = i + 1;
    while (end < trimmed.length && (trimmed[end] === '"' || trimmed[end] === '”' || trimmed[end] === ')' || trimmed[end] === "'")) {
      end += 1;
    }

    // Must be followed by whitespace (or end of string)
    if (end < trimmed.length && !/\s/.test(trimmed[end])) {
      continue;
    }

    // Peek next non-space char: never split when the continuation starts with a lowercase letter
    // (e.g. `"YIP! YAP!" at Brent's coat` or `...and then`)
    let nextNonSpace = end;
    while (nextNonSpace < trimmed.length && /\s/.test(trimmed[nextNonSpace])) {
      nextNonSpace += 1;
    }
    if (nextNonSpace < trimmed.length && /[a-z]/.test(trimmed[nextNonSpace])) {
      continue;
    }
    // Also avoid splitting inside a short quoted interjection followed by another word inside the same quote (e.g. `"YIP! YAP!"`)
    const quotesBefore = (trimmed.slice(start, end).match(/"/g) ?? []).length;
    if (quotesBefore % 2 === 1 && trimmed[end - 1] !== '"' && trimmed[end - 1] !== '”') {
      const nextClose = trimmed.indexOf('"', nextNonSpace);
      if (nextClose !== -1 && nextClose - nextNonSpace <= 24) {
        continue;
      }
    }

    const piece = trimmed.slice(start, end).trim();
    if (piece) sentences.push(piece);
    start = nextNonSpace;
    i = Math.max(i, nextNonSpace - 1);
  }

  if (start < trimmed.length) {
    const tail = trimmed.slice(start).trim();
    if (tail) sentences.push(tail);
  }

  return sentences.length > 0 ? sentences : [trimmed];
}

function balanceQuotesAcrossChunks(chunks: string[]): string[] {
  if (chunks.length <= 1) return chunks;
  const result = [...chunks];
  let quoteOpen = false;

  for (let i = 0; i < result.length; i += 1) {
    let chunk = result[i];
    if (quoteOpen && !chunk.startsWith('"') && !chunk.startsWith('“')) {
      chunk = `"${chunk}`;
    }
    // Count straight double quotes
    const count = (chunk.match(/"/g) ?? []).length;
    if (count % 2 === 1) {
      if (i < result.length - 1) {
        chunk = `${chunk}"`;
        quoteOpen = true;
      } else {
        quoteOpen = false;
      }
    } else {
      quoteOpen = false;
    }
    result[i] = chunk;
  }

  return result;
}

function splitLongUnit(text: string, maxChars: number, maxSentences: number): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];
  // Keep reward/status banner blocks intact
  if (/^✦/.test(trimmed)) return [trimmed];

  const sentences = splitIntoSentences(trimmed);
  if (sentences.length <= 1) return [trimmed];
  if (trimmed.length <= maxChars && sentences.length <= maxSentences) {
    return [trimmed];
  }

  const chunks: string[] = [];
  let current: string[] = [];
  let currentLen = 0;

  for (const sent of sentences) {
    const projected = current.length === 0 ? sent.length : currentLen + 1 + sent.length;
    if (
      current.length > 0 &&
      (current.length >= maxSentences || projected > maxChars)
    ) {
      chunks.push(current.join(' '));
      current = [sent];
      currentLen = sent.length;
    } else {
      current.push(sent);
      currentLen = projected;
    }
  }
  if (current.length > 0) {
    chunks.push(current.join(' '));
  }

  // Avoid tiny orphan trailing chunk if it fits comfortably with the previous chunk
  if (chunks.length >= 2) {
    const last = chunks[chunks.length - 1];
    const prev = chunks[chunks.length - 2];
    if (last.length < 42 && prev.length + 1 + last.length <= maxChars + 45) {
      chunks[chunks.length - 2] = `${prev} ${last}`;
      chunks.pop();
    }
  }

  return balanceQuotesAcrossChunks(chunks);
}

function splitInlineSpeakerExchanges(line: string): string[] {
  const trimmed = line.trim();
  if (!trimmed) return [];
  // Split `" NextSpeaker ...: "` into separate units
  const parts: string[] = [];
  let lastIdx = 0;
  INLINE_SWITCH_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = INLINE_SWITCH_RE.exec(trimmed)) !== null) {
    const splitAt = m.index + m[1].length;
    const before = trimmed.slice(lastIdx, splitAt).trim();
    if (before) parts.push(before);
    lastIdx = m.index + m[0].length;
  }
  const rest = trimmed.slice(lastIdx).trim();
  if (rest) parts.push(rest);
  return parts.length > 0 ? parts : [trimmed];
}

export function splitDialogueIntoBeats(
  text: string,
  ctx?: SpeakerDetectContext,
  options?: SplitDialogueOptions
): DialogueBeat[] {
  const maxBeatChars = options?.maxBeatChars ?? 215;
  const maxSentencesPerBeat = options?.maxSentencesPerBeat ?? 2;

  // Never split structured menus, shops, stat blocks, or bulleted quest journals
  if (
    options?.shopLayout ||
    text.includes('HP:') ||
    text.includes('Purse:') ||
    /^\s*•\s/m.test(text)
  ) {
    return [{ text, speakerInfo: detectSpeakerBeat(text, ctx) }];
  }

  const rawParas = text
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0);

  if (rawParas.length === 0) {
    return [{ text, speakerInfo: null }];
  }

  // Step 1: Break into atomic speaker / narration / reward units
  const units: string[] = [];
  for (const para of rawParas) {
    const lines = para
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.length > 0);

    if (lines.length > 1) {
      let buf = lines[0];
      let bufIsReward = /^✦/.test(lines[0]);
      let prevSpk = detectSpeakerBeat(lines[0], ctx)?.portrait ?? null;

      for (let i = 1; i < lines.length; i += 1) {
        const line = lines[i];
        const lineIsReward = /^✦/.test(line);
        const curSpk = detectSpeakerBeat(line, ctx)?.portrait ?? null;

        if (bufIsReward && lineIsReward) {
          buf += `\n${line}`;
        } else if (lineIsReward !== bufIsReward || (curSpk && curSpk !== prevSpk)) {
          units.push(...splitInlineSpeakerExchanges(buf));
          buf = line;
          bufIsReward = lineIsReward;
          prevSpk = curSpk;
        } else {
          buf += `\n${line}`;
          if (curSpk) prevSpk = curSpk;
        }
      }
      units.push(...splitInlineSpeakerExchanges(buf));
    } else {
      units.push(...splitInlineSpeakerExchanges(para));
    }
  }

  // Step 2: Tag each unit with its detected speaker
  const tagged: DialogueBeat[] = units.map((u) => ({
    text: u,
    speakerInfo: detectSpeakerBeat(u, ctx),
  }));

  const headingSpeaker = detectSpeakerFromHeading(ctx?.heading, ctx?.fallbackPortrait);

  // Infer speaker for narration immediately followed by an unattributed quote
  for (let i = 0; i < tagged.length - 1; i += 1) {
    const cur = tagged[i];
    const next = tagged[i + 1];
    if (!cur.speakerInfo && !next.speakerInfo && /^["“]/.test(next.text.trim())) {
      const inferred = detectNarrationSubject(cur.text, ctx) ?? headingSpeaker;
      if (inferred) {
        cur.speakerInfo = inferred;
        next.speakerInfo = inferred;
      }
    }
  }

  // Propagate speaker to unattributed continuation quotes
  for (let i = 1; i < tagged.length; i += 1) {
    if (!tagged[i].speakerInfo && /^["“]/.test(tagged[i].text.trim())) {
      if (tagged[i - 1].speakerInfo) {
        tagged[i].speakerInfo = tagged[i - 1].speakerInfo;
      } else if (headingSpeaker) {
        tagged[i].speakerInfo = headingSpeaker;
      }
    }
  }

  // Step 3: Split long individual units into concise 1-2 sentence beats
  const expanded: DialogueBeat[] = [];
  for (const item of tagged) {
    const subChunks = splitLongUnit(item.text, maxBeatChars, maxSentencesPerBeat);
    for (const chunk of subChunks) {
      expanded.push({
        text: chunk,
        speakerInfo: item.speakerInfo,
      });
    }
  }

  // Step 4: Gently re-pack very short adjacent compatible beats (e.g. short 1-sentence setup + short quote, or short reward footer)
  const pages: DialogueBeat[] = [];
  for (const item of expanded) {
    if (pages.length === 0) {
      pages.push({ ...item });
      continue;
    }

    const last = pages[pages.length - 1];
    const combinedLen = last.text.length + 2 + item.text.length;
    const isRewardItem = /^✦/.test(item.text);

    if (isRewardItem) {
      if (combinedLen <= maxBeatChars + 40) {
        last.text = `${last.text}\n\n${item.text}`;
      } else {
        pages.push({
          text: item.text,
          speakerInfo: item.speakerInfo ?? last.speakerInfo,
        });
      }
      continue;
    }

    // Attach brief opening narration to the first speaker ONLY if combined stays concise
    if (!last.speakerInfo && item.speakerInfo && combinedLen <= maxBeatChars) {
      last.text = `${last.text}\n\n${item.text}`;
      last.speakerInfo = item.speakerInfo;
      continue;
    }

    // Merge two very short consecutive beats from the EXACT same speaker if combined stays concise
    if (
      last.speakerInfo &&
      item.speakerInfo &&
      last.speakerInfo.portrait === item.speakerInfo.portrait &&
      combinedLen <= 175
    ) {
      last.text = `${last.text}\n\n${item.text}`;
      continue;
    }

    pages.push({ ...item });
  }

  return pages;
}
