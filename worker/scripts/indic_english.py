#!/usr/bin/env python3
"""
English narration -> Devanagari, spelled the way an Indian narrator says it, for IndicF5 (the old channel's narrator
voice). IndicF5 reads Indian scripts only: given English letters it garbles the line, but given the same line written in
Devanagari ("श्री राम वन्स एट बेरीज़…") it speaks clear Indian English AND says every Sanskrit name with its own sounds.

  to_devanagari("Shri Ram once ate berries.", NAMES) -> "श्री राम वन्स एट बेरीज़।"

- Sanskrit names come from names.ts NAMES (English spelling -> Devanagari), exactly as written there.
- English words come from the CMU pronouncing dictionary (pip cmudict, offline), sound by sound, with British/Indian
  vowels (the "o" in God and shocked is ऑ, t and d are ट and ड as Indian English says them).
- Numbers are said in words first ("114" -> one hundred fourteen); a word in neither list (a rarer Sanskrit name) is
  written letter by letter the Sanskrit way (Pashupatastra -> पशुपतास्त्र); add it to NAMES to get it exact.
Captions and word timings keep the original English words; only what is spoken changes.
"""
import re
import sys

_CMU = None


def cmu():
    global _CMU
    if _CMU is None:
        import cmudict
        _CMU = cmudict.dict()
    return _CMU


# Indian English for the commonest words (where the dictionary's American vowel would sound off)
OVERRIDES = {
    'the': 'द', 'a': 'अ', 'an': 'एन', 'of': 'ऑफ़', 'and': 'एंड', 'was': 'वॉज़', 'what': 'वॉट', 'want': 'वॉन्ट',
    'wanted': 'वॉन्टेड', 'watch': 'वॉच', 'watched': 'वॉच्ड', 'is': 'इज़', 'his': 'हिज़', 'to': 'टू', 'i': 'आइ',
    'one': 'वन', 'once': 'वन्स', 'because': 'बिकॉज़', 'god': 'गॉड', 'gods': 'गॉड्स', 'lord': 'लॉर्ड', 'ji': 'जी',
    'hindu': 'हिंदू', 'hindus': 'हिंदूज़', 'hinduism': 'हिंदुइज़्म', 'om': 'ॐ', 'lakh': 'लाख', 'lakhs': 'लाख',
    'crore': 'करोड़', 'crores': 'करोड़', 'namaste': 'नमस्ते', 'mantra': 'मंत्र', 'mantras': 'मंत्र', 'yoga': 'योग',
    'guru': 'गुरु', 'gurus': 'गुरु', 'ashram': 'आश्रम', 'sage': 'सेज', 'sages': 'सेजेज़', 'demon': 'डीमन',
    'demons': 'डीमन्स', 'temple': 'टेम्पल', 'temples': 'टेम्पल्स', 'from': 'फ़्रॉम', 'not': 'नॉट', 'got': 'गॉट',
    'year': 'इयर', 'years': 'इयर्स', 'cm': 'सेंटीमीटर', 'km': 'किलोमीटर', 'kg': 'किलोग्राम', 'mm': 'मिलीमीटर',
    'kmph': 'किलोमीटर पर आवर', 'ft': 'फ़ीट', 'vs': 'वर्सेज़', 'mr': 'मिस्टर', 'dr': 'डॉक्टर', 'st': 'सेंट',
}
LETTERS = {'a': 'ए', 'b': 'बी', 'c': 'सी', 'd': 'डी', 'e': 'ई', 'f': 'एफ़', 'g': 'जी', 'h': 'एच', 'i': 'आइ', 'j': 'जे',
           'k': 'के', 'l': 'एल', 'm': 'एम', 'n': 'एन', 'o': 'ओ', 'p': 'पी', 'q': 'क्यू', 'r': 'आर', 's': 'एस', 't': 'टी',
           'u': 'यू', 'v': 'वी', 'w': 'डबल्यू', 'x': 'एक्स', 'y': 'वाय', 'z': 'ज़ेड'}

CONS = {'B': 'ब', 'CH': 'च', 'D': 'ड', 'DH': 'द', 'F': 'फ़', 'G': 'ग', 'HH': 'ह', 'JH': 'ज', 'K': 'क', 'L': 'ल',
        'M': 'म', 'N': 'न', 'NG': 'ंग', 'P': 'प', 'R': 'र', 'S': 'स', 'SH': 'श', 'T': 'ट', 'TH': 'थ', 'V': 'व',
        'W': 'व', 'Y': 'य', 'Z': 'ज़', 'ZH': 'ज़'}
VOWEL = {'AA': 'आ', 'AE': 'ऐ', 'AH': 'अ', 'AO': 'ऑ', 'AW': 'आउ', 'AY': 'आइ', 'EH': 'ए', 'EY': 'ए', 'IH': 'इ',
         'IY': 'ई', 'OW': 'ओ', 'OY': 'ऑय', 'UH': 'उ', 'UW': 'ऊ'}
MATRA = {'AA': 'ा', 'AE': 'ै', 'AH': '', 'AO': 'ॉ', 'AW': 'ाउ', 'AY': 'ाइ', 'EH': 'े', 'EY': 'े', 'IH': 'ि',
         'IY': 'ी', 'OW': 'ो', 'OY': 'ॉय', 'UH': 'ु', 'UW': 'ू'}
HALANT = '्'


def from_phones(phones, spelling):
    """CMU phones (ARPAbet) -> Devanagari."""
    ps = []
    raw = [re.sub(r'\d', '', p) for p in phones]
    if spelling.endswith('ed') and len(raw) > 2:
        if raw[-1] == 'T' and raw[-2] not in VOWEL:
            raw[-1] = 'D'                       # picked, walked -> पिक्ड, वॉक्ड (as Indian English says them)
        elif raw[-1] == 'D' and raw[-2] in ('IH', 'AH'):
            raw[-2] = 'EH'                      # waited, tasted -> वेटेड, टेस्टेड
    for j, p in enumerate(raw):
        nx, nx2 = (raw[j + 1] if j + 1 < len(raw) else None), (raw[j + 2] if j + 2 < len(raw) else None)
        if p in ('IH', 'IY') and nx == 'R' and nx2 not in VOWEL and nx2 != 'ER':
            ps += ['IH', 'Y', 'AH']; continue   # here, near -> हियर, नियर
        if p in ('UH', 'UW') and nx == 'R' and nx2 not in VOWEL and nx2 != 'ER':
            ps += ['UH', 'AH']; continue        # poor, sure -> पुअर, शुअर
        if p == 'AE' and (nx in ('TH', 'F') or (nx == 'S' and nx2 in (None, 'T', 'K', 'P'))):
            ps.append('AA'); continue           # path, past, ask -> पाथ, पास्ट, आस्क
        if p == 'ER':
            ps += ['AH', 'R']   # "her" -> हर, "third" -> थर्ड
        elif p == 'AA' and 'o' in spelling and 'a' not in spelling:
            ps.append('AO')     # the British/Indian "o": God, shocked, not -> ऑ
        else:
            ps.append(p)
    out = []
    for i, p in enumerate(ps):
        nxt = ps[i + 1] if i + 1 < len(ps) else None
        prev = ps[i - 1] if i else None
        if p in VOWEL:
            out.append(MATRA[p] if prev in CONS else VOWEL[p])
            continue
        if p == 'NG':
            out.append('ं' if nxt in ('K', 'G') else 'ंग')
            if nxt in CONS and nxt not in ('K', 'G'):
                out.append(HALANT)
            continue
        if p == 'N' and prev in VOWEL and nxt in CONS and nxt not in ('Y', 'W', 'R', 'L', 'M', 'N', 'HH'):
            out.append('ं')     # princes -> प्रिंसिज़
            continue
        out.append(CONS[p])
        if nxt in CONS:
            out.append(HALANT)
    return ''.join(out)


# a word in neither list: Sanskrit-style letters -> Devanagari (dental t/d, aspirates, long vowels)
R_CONS = [('chh', 'छ'), ('ksh', 'क्ष'), ('shh', 'ष'), ('gy', 'ज्ञ'), ('kh', 'ख'), ('gh', 'घ'), ('ch', 'च'),
          ('jh', 'झ'), ('th', 'थ'), ('dh', 'ध'), ('ph', 'फ'), ('bh', 'भ'), ('sh', 'श'), ('k', 'क'), ('g', 'ग'),
          ('c', 'क'), ('j', 'ज'), ('t', 'त'), ('d', 'द'), ('n', 'न'), ('p', 'प'), ('b', 'ब'), ('m', 'म'),
          ('y', 'य'), ('r', 'र'), ('l', 'ल'), ('v', 'व'), ('w', 'व'), ('s', 'स'), ('h', 'ह'), ('f', 'फ़'),
          ('z', 'ज़'), ('q', 'क'), ('x', 'क्स')]
R_VOW = [('aa', 'आ', 'ा'), ('ai', 'ऐ', 'ै'), ('au', 'औ', 'ौ'), ('ee', 'ई', 'ी'), ('ii', 'ई', 'ी'),
         ('oo', 'ऊ', 'ू'), ('uu', 'ऊ', 'ू'), ('a', 'अ', ''), ('i', 'इ', 'ि'), ('u', 'उ', 'ु'), ('e', 'ए', 'े'),
         ('o', 'ओ', 'ो')]


def from_letters(word):
    w, i, toks = word.lower(), 0, []
    while i < len(w):
        for s, d in R_CONS:
            if w.startswith(s, i):
                toks.append(('c', d)); i += len(s); break
        else:
            for s, ind, mat in R_VOW:
                if w.startswith(s, i):
                    toks.append(('v', ind, mat)); i += len(s); break
            else:
                i += 1
    out = []
    for j, t in enumerate(toks):
        nxt = toks[j + 1] if j + 1 < len(toks) else None
        if t[0] == 'v':
            out.append(t[2] if j and toks[j - 1][0] == 'c' else t[1])
        elif t[1] == 'न' and nxt and nxt[0] == 'c' and j and toks[j - 1][0] == 'v':
            out.append('ं')                     # Matang -> मतंग
        else:
            out.append(t[1])
            if nxt and nxt[0] == 'c':
                out.append(HALANT)
    return ''.join(out)


def say_number(tok):
    from num2words import num2words
    m = re.match(r'^(\d[\d,]*)(\.\d+)?(st|nd|rd|th)?$', tok)
    if not m:
        return tok
    n = int(m.group(1).replace(',', ''))
    if m.group(3):
        return num2words(n, to='ordinal')
    words = num2words(n)
    if m.group(2):
        words += ' point ' + ' '.join(num2words(int(c)) for c in m.group(2)[1:])
    return words.replace('-', ' ').replace(',', '')


def word(core, names):
    key = core.lower().replace('’', "'")
    if key in names:
        return names[key]
    if key in OVERRIDES:
        return OVERRIDES[key]
    poss = key.endswith("'s")
    base = key[:-2] if poss else key
    if poss and base in names:
        d = names[base]
        return d + ('ज़' if d[-1] in 'ािीुूेैोौंॉ' else HALANT + 'स')
    d = cmu()
    if core.isupper() and 1 < len(core) <= 5 and core.isalpha() and key not in d:
        return ' '.join(LETTERS[c] for c in key)   # AI, USA -> एआइ, यू एस ए
    if key in d:
        return from_phones(d[key][0], key)
    if poss and base in d:
        return from_phones(d[base][0] + ['Z'], base)
    if key.isalpha() and key[:-1] in d and key.endswith('s'):
        return from_phones(d[key[:-1]][0] + ['Z'], key[:-1])
    return from_letters(re.sub(r"[^a-z]", '', key))


PUNCT = {'.': '।', '!': '!', '?': '?', ',': ',', ';': ',', ':': ':', '—': ',', '–': ',', '…': '।'}


def to_devanagari(text, names=None):
    """One beat of English narration -> Devanagari for IndicF5. Devanagari already in the line is kept."""
    names = {k.lower(): v for k, v in (names or {}).items()}
    text = re.sub(r'(\d)\s*-\s*(?=[a-zA-Z])', r'\1 ', text).replace('-', ' ').replace('—', ', ').replace('–', ', ')
    out = []
    for w in text.split():
        m = re.match(r"^([^\w’']*)([\w’'.,]*?[\w’']|)([^\w’']*)$", w)
        lead, core, trail = m.groups() if m else ('', w, '')
        trail = ''.join(PUNCT.get(c, '') for c in trail)
        if not core:
            out.append(trail)
            continue
        if re.search(r'[ऀ-ॿ]', core):
            out.append(core + trail)
        elif re.match(r'^\d', core):
            out.append(' '.join(word(x, names) for x in say_number(core).split()) + trail)
        else:
            out.append(word(core, names) + trail)
    return re.sub(r'\s+', ' ', ' '.join(out)).strip()


if __name__ == '__main__':
    for line in sys.argv[1:] or sys.stdin.read().splitlines():
        print(to_devanagari(line))
