#!/usr/bin/env python3
"""
Sanskrit / Hindi names respelled for an ENGLISH voice (the cloned Storyteller voice is Chatterbox Turbo, which only
reads English text). An English reader says "Hanuman" as HAN-uh-man and "Ram" like the animal. Given the name in
Devanagari (worker/src/story/names.ts), this writes it the way an English reader would say it right:

  लंका -> Lahnkaa     राम -> Raam     वामन -> Vaaman     लक्ष्मण -> Luckshman     भगीरथ -> Bhageerat

Rules (Hindi pronunciation of Sanskrit names, as Guru Tales narrates):
- short a (inherent अ): the voice reads "u" and "uh" as the "oo" in "soup" (tested Dec 10 2026), so it is written "a"
  in an open or last syllable (Bha-gee-rath, Raa-van), "uck" before k (Luck-shman) and "ah" in any other closed
  syllable (Lahn-kaa);
  long आ is "aa" (father); इ "i", ई "ee"; उ/ऊ "oo"; ए "ay"; ऐ "ai"; ओ "oh"; औ "aw"; ऋ "ri".
- schwa deletion (Hindi): no final short a (राम = Raam, not Raa-muh), unless the word ends in a cluster
  (इंद्र = In-dra, कृष्ण = Krish-na); a medial short a between two vowel-carrying syllables, VC_CV, drops too.
- English "th"/"dh" would be read as in "the"/"this": थ/ठ are written "t", ध/ढ "d" (the h of aspiration has no
  English spelling that a voice reads right). फ is "f" (as most Hindi speakers say it). व after a consonant is "w".
- the syllables are written as one word (Hanoomaan): with hyphens the voice broke names into separate words.

SAY (names.ts) can override a word whose automatic respelling still comes out wrong.
"""
import re
import unicodedata

VIRAMA, ANUSVARA, CANDRA, VISARGA, NUKTA = '्', 'ं', 'ँ', 'ः', '़'
CONS = {
    'क': 'k', 'ख': 'kh', 'ग': 'g', 'घ': 'gh', 'ङ': 'n', 'च': 'ch', 'छ': 'ch', 'ज': 'j', 'झ': 'jh', 'ञ': 'n',
    'ट': 't', 'ठ': 't', 'ड': 'd', 'ढ': 'd', 'ण': 'n', 'त': 't', 'थ': 't', 'द': 'd', 'ध': 'd', 'न': 'n',
    'प': 'p', 'फ': 'f', 'ब': 'b', 'भ': 'bh', 'म': 'm', 'य': 'y', 'र': 'r', 'ल': 'l', 'ळ': 'l', 'व': 'v',
    'श': 'sh', 'ष': 'sh', 'स': 's', 'ह': 'h',
}
NUKTA_CONS = {'ड': 'r', 'ढ': 'r', 'ज': 'z', 'फ': 'f', 'क': 'k', 'ख': 'kh', 'ग': 'g'}
# independent vowel / matra -> (spelling in an open syllable, spelling in a closed syllable)
VOWELS = {
    'अ': ('uh', 'u'), 'आ': ('aa', 'aa'), 'इ': ('i', 'i'), 'ई': ('ee', 'ee'), 'उ': ('oo', 'oo'), 'ऊ': ('oo', 'oo'),
    'ऋ': ('ri', 'ri'), 'ए': ('ay', 'ay'), 'ऐ': ('ai', 'ai'), 'ओ': ('oh', 'oh'), 'औ': ('aw', 'aw'),
}
MATRA = {'ा': 'आ', 'ि': 'इ', 'ी': 'ई', 'ु': 'उ', 'ू': 'ऊ', 'ृ': 'ऋ', 'े': 'ए',
         'ै': 'ऐ', 'ो': 'ओ', 'ौ': 'औ'}


def _akshara(word):
    """Split into units: (consonant cluster [list of letters], vowel key or None for schwa / '' for none, nasal, visarga)."""
    w = unicodedata.normalize('NFC', word)
    units, i = [], 0
    while i < len(w):
        ch = w[i]
        if ch in VOWELS:  # independent vowel
            units.append({'c': [], 'v': ch, 'n': False, 'h': False})
            i += 1
        elif ch in CONS:
            cl = []
            while i < len(w) and w[i] in CONS:
                c = CONS[w[i]]
                if i + 1 < len(w) and w[i + 1] == NUKTA:
                    c = NUKTA_CONS.get(w[i], c)
                    i += 1
                cl.append(c)
                i += 1
                if i < len(w) and w[i] == VIRAMA and i + 1 < len(w) and w[i + 1] in CONS:
                    i += 1  # conjunct: keep collecting
                    continue
                break
            v = None
            if i < len(w) and w[i] == VIRAMA:
                v = ''
                i += 1
            elif i < len(w) and w[i] in MATRA:
                v = MATRA[w[i]]
                i += 1
            units.append({'c': cl, 'v': v, 'n': False, 'h': False})
        elif ch in (ANUSVARA, CANDRA) and units:
            units[-1]['n'] = True
            i += 1
        elif ch == VISARGA and units:
            units[-1]['h'] = True
            i += 1
        else:
            i += 1  # punctuation etc.
    return units


def _cluster(cl, initial):
    s = ''.join(cl)
    s = s.replace('ksh', 'ksh')
    if len(cl) >= 2 and cl[-1] == 'v':  # स्व, द्व, त्व: w
        s = ''.join(cl[:-1]) + 'w'
    if cl[:2] == ['j', 'n']:  # ज्ञ: gy
        s = 'gy' + ''.join(cl[2:])
    return s


def respell(dev):
    """Devanagari name -> hyphenated English respelling."""
    u = _akshara(dev)
    if not u:
        return ''
    n = len(u)
    # schwa deletion (Hindi, right to left): a None vowel is a short a. Drop the final one (unless the word ends in a
    # cluster), then any medial one in V C _ C V (single consonant before it, a spoken vowel on both sides).
    spoken = [x['v'] != '' for x in u]
    last = n - 1
    if n > 1 and u[last]['v'] is None and len(u[last]['c']) < 2 and not u[last]['n'] and not u[last]['h']:
        spoken[last] = False
    for k in range(n - 2, 0, -1):
        x = u[k]
        if x['v'] is None and spoken[k] and len(x['c']) == 1 and not x['n'] and not x['h'] and spoken[k - 1] \
                and not u[k - 1]['h'] and spoken[k + 1] and len(u[k + 1]['c']) == 1 and u[k + 1]['v'] != 'ऋ':
            spoken[k] = False
    # build syllables: each spoken vowel starts a syllable with its onset; unspoken/dead consonants go to the coda
    sylls = []  # [onset, vowel_key, coda, nasal, visarga]
    pending = []
    for k, x in enumerate(u):
        cl = list(x['c'])
        if not spoken[k]:
            # dead consonant(s): coda of the previous syllable
            if sylls:
                sylls[-1][2] += ''.join(cl)
            else:
                pending += cl
            continue
        onset = pending + cl
        pending = []
        # a cluster after a vowel splits: first consonant closes the previous syllable (Luk-shmun -> Luksh-mun below)
        if sylls and len(onset) >= 2 and onset[:2] != ['j', 'n']:
            head, onset = onset[:1], onset[1:]
            if onset[0] in ('r', 'y') and head[0] in ('k', 'g', 't', 'd', 'p', 'b', 'bh', 'sh', 's', 'gh'):
                onset = head + onset  # tr, pr, dr, kr, shr, dy... stay together as an onset
            else:
                sylls[-1][2] += ''.join(head)
                if onset[0] == 'v':  # व after a consonant is a w (Vish-waa-mi-truh, Ush-wut-taa-maa)
                    onset = ['w'] + onset[1:]
                if onset[0] == 'sh' and head[0] == 'k' and len(onset) > 1:  # क्ष्म: Luksh-mun (but Koo-rook-shay-truh)
                    sylls[-1][2] += 'sh'
                    onset = onset[1:]
        elif sylls and onset and x['v'] == 'ऋ':  # अमृत: Um-rit
            sylls[-1][2] += ''.join(onset)
            onset = []
        v = x['v'] if x['v'] else 'अ'
        sylls.append([_cluster(onset, not sylls) if onset else '', v, '', x['n'], x['h']])
    out = []
    for i, (on, v, coda, nas, vis) in enumerate(sylls):
        closed = bool(coda) or nas or vis
        last = i == len(sylls) - 1
        if v == 'अ':
            # The short a. Never "u"/"uh": the cloned voice reads those as the "oo" in "soup" (Shubree, Lukshmun).
            # Open or last: "a", which the voice says as the a in "about" (Bha-gee-rath, Raa-van, In-dra).
            # Closed and not last: "a" there is the a in "cat" (Lak-, Lan-), so "uck" before k (Luck-shman) and
            # "ah" before anything else (Gahn-gaa, Lahn-kaa).
            if last or not closed:
                vs = 'a'
            elif coda[:1] == 'k' and not nas:
                vs, coda = 'u', 'ck' + coda[1:]
            elif coda[:1] == 'h' and not nas:
                vs = 'a'  # Brah-maa
            else:
                vs = 'ah'
        else:
            vs = VOWELS[v][1 if closed else 0]
        if v == 'इ' and not closed:
            if last:
                vs = 'ee'  # a final open short i is lengthened (Bali = Ba-lee, not "lie")
            else:
                # an open short i before a single consonant reads as "eye" (Vai-bhee-); doubling it keeps the i short
                # (Vib-bee-shan). Aspirated stops lose the h when doubled.
                nx = sylls[i + 1][0]
                if nx in ('bh', 'dh', 'gh', 'kh', 'jh'):
                    sylls[i + 1][0] = nx = nx[0]
                if len(nx) == 1 and nx not in 'yrwhv':
                    coda = nx + coda
        nasal = ''
        if nas:
            nasal = 'n'
        s = on + vs + nasal + coda + ('h' if vis else '')
        out.append(s)
    word = '-'.join(out)
    return word[:1].upper() + word[1:]


def say_name(dev, override=None, joined=True):
    """A hand-written override is used as written; otherwise the automatic respelling, joined into one word by default
    (hyphens made the cloned voice break a name into separate words)."""
    if override:
        return override.replace('-', '') if joined else override
    s = respell(dev)
    return s.replace('-', '') if joined else s


PUNCT = set(',;:.!?…—"\'’()')


def speakable(text, names, say=None, joined=True):
    """An English beat with every known Sanskrit name respelled for an English voice (captions keep the original).
    names: English spelling (lower case) -> Devanagari; say: English spelling -> a hand-written respelling."""
    names = {k.lower(): v for k, v in (names or {}).items()}
    say = {k.lower(): v for k, v in (say or {}).items()}
    out = []
    for w in text.split():
        m = re.match(r"^([^\w]*)([\w’']+?)((?:['’]s)?)([^\w]*)$", w)
        if not m:
            out.append(w)
            continue
        lead, core, poss, trail = m.groups()
        key = core.lower()
        if key in say or key in names:
            s = say_name(names.get(key, ''), say.get(key), joined)
            # a name written with a final a says it (Shiva, Nala, Vamana: the Hindi spelling drops it)
            if key.endswith('a') and key not in say and not re.search(r'[aeiouhy]$', s):
                s += 'a'
            if core[:1].islower():
                s = s[:1].lower() + s[1:]
            out.append(lead + s + poss + trail)
        else:
            out.append(w)
    return ' '.join(out)


if __name__ == '__main__':
    import sys
    for w in sys.argv[1:]:
        print(w, '->', respell(w))


def devanagari_names(text, names):
    """An English beat with every known Sanskrit name written in Devanagari, for a voice that reads Indian scripts
    (Indic-Mio): it then says each name with its own sounds (dental and retroflex t/d, bh/dh/gh, the short a)."""
    names = {k.lower(): v for k, v in (names or {}).items()}
    out = []
    for w in text.split():
        m = re.match(r"^([^\w]*)([\w’']+?)((?:['’]s)?)([^\w]*)$", w)
        d = names.get(m.group(2).lower()) if m else None
        out.append(f'{m.group(1)}{d}{m.group(3)}{m.group(4)}' if d else w)
    return ' '.join(out)

