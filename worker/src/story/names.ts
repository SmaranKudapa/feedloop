/**
 * How Guru Tales says Sanskrit names: English spelling -> Devanagari. Captions keep the English spelling.
 * - Built-in voices (Kokoro, scripts/tts.py) speak these words with Hindi phonemes.
 * - Cloned voices (Chatterbox, scripts/tts_clone.py) only read English, so each name is respelled from its
 *   Devanagari the way an English reader says it right (scripts/respell.py): Hanuman -> Huh-noo-maan, Ram -> Raam.
 * Add names here when a new one is mispronounced; if the automatic respelling is still wrong, add it to SAY.
 */
export const NAMES: Record<string, string> = {
  ram: 'राम', rama: 'राम', shri: 'श्री', sri: 'श्री', shriram: 'श्रीराम', sita: 'सीता', janaki: 'जानकी', hanuman: 'हनुमान', hanumanji: 'हनुमानजी', ji: 'जी',
  ravan: 'रावण', ravana: 'रावण', lakshman: 'लक्ष्मण', lakshmana: 'लक्ष्मण', laxman: 'लक्ष्मण', lanka: 'लंका', ayodhya: 'अयोध्या', kishkindha: 'किष्किंधा',
  kumbhakarna: 'कुम्भकर्ण', indrajit: 'इंद्रजीत', indrajeet: 'इंद्रजीत', meghnad: 'मेघनाद', vibhishan: 'विभीषण', vibhishana: 'विभीषण', sugriv: 'सुग्रीव', sugriva: 'सुग्रीव',
  vali: 'वाली', angad: 'अंगद', jatayu: 'जटायु', shabari: 'शबरी', matang: 'मतंग', matanga: 'मतंग', dashrath: 'दशरथ', dasharatha: 'दशरथ', kaikeyi: 'कैकेयी', bharat: 'भरत', mandodari: 'मंदोदरी',
  shurpanakha: 'शूर्पणखा', valmiki: 'वाल्मीकि', vishwamitra: 'विश्वामित्र', tulsidas: 'तुलसीदास', chalisa: 'चालीसा', bajrangbali: 'बजरंगबली', sanjeevani: 'संजीवनी',
  ramayana: 'रामायण', ramayan: 'रामायण', mahabharata: 'महाभारत', mahabharat: 'महाभारत', kurukshetra: 'कुरुक्षेत्र', hastinapur: 'हस्तिनापुर', indraprastha: 'इंद्रप्रस्थ',
  krishna: 'कृष्ण', arjun: 'अर्जुन', arjuna: 'अर्जुन', karna: 'कर्ण', bhishma: 'भीष्म', drona: 'द्रोण', dronacharya: 'द्रोणाचार्य', duryodhan: 'दुर्योधन', duryodhana: 'दुर्योधन',
  bhim: 'भीम', bhima: 'भीम', yudhishthir: 'युधिष्ठिर', yudhishthira: 'युधिष्ठिर', nakul: 'नकुल', sahadev: 'सहदेव', draupadi: 'द्रौपदी', kunti: 'कुंती', abhimanyu: 'अभिमन्यु',
  ashwatthama: 'अश्वत्थामा', shakuni: 'शकुनि', gandhari: 'गांधारी', dhritarashtra: 'धृतराष्ट्र', ekalavya: 'एकलव्य', eklavya: 'एकलव्य', barbarik: 'बर्बरीक',
  pandava: 'पांडव', pandavas: 'पांडवों', kaurava: 'कौरव', kauravas: 'कौरवों', chakravyuha: 'चक्रव्यूह', gandiva: 'गांडीव', gita: 'गीता',
  shiva: 'शिव', shiv: 'शिव', mahadev: 'महादेव', kamadev: 'कामदेव', kamdev: 'कामदेव', kamadeva: 'कामदेव', bholenath: 'भोलेनाथ', vishnu: 'विष्णु', narayan: 'नारायण', brahma: 'ब्रह्मा', ganesh: 'गणेश', ganesha: 'गणेश', ganpati: 'गणपति',
  kartikeya: 'कार्तिकेय', parvati: 'पार्वती', lakshmi: 'लक्ष्मी', saraswati: 'सरस्वती', durga: 'दुर्गा', kali: 'काली', indra: 'इंद्र', surya: 'सूर्य', shani: 'शनि',
  yama: 'यम', yamraj: 'यमराज', narad: 'नारद', narada: 'नारद', parshuram: 'परशुराम', parashurama: 'परशुराम', narasimha: 'नरसिंह', prahlad: 'प्रह्लाद',
  hiranyakashipu: 'हिरण्यकशिपु', markandeya: 'मार्कंडेय', kalki: 'कल्कि', vamana: 'वामन', garuda: 'गरुड़', kailash: 'कैलाश', vaikunth: 'वैकुंठ',
  vrindavan: 'वृंदावन', mathura: 'मथुरा', dwarka: 'द्वारका', gokul: 'गोकुल', govardhan: 'गोवर्धन', ganga: 'गंगा', yamuna: 'यमुना',
  dharma: 'धर्म', adharma: 'अधर्म', karma: 'कर्म', avatar: 'अवतार', rishi: 'ऋषि', muni: 'मुनि', yuga: 'युग', kaliyuga: 'कलियुग', satyuga: 'सतयुग',
  brahmastra: 'ब्रह्मास्त्र', pashupatastra: 'पाशुपतास्त्र', sudarshan: 'सुदर्शन', chakra: 'चक्र', trishul: 'त्रिशूल', vajra: 'वज्र', gada: 'गदा',
  purana: 'पुराण', puranas: 'पुराणों', bhagavatam: 'भागवतम्', kanda: 'कांड', parva: 'पर्व', sarga: 'सर्ग', shloka: 'श्लोक', chaupai: 'चौपाई', doha: 'दोहा',
  om: 'ओम्', jai: 'जय', bhagwan: 'भगवान', prabhu: 'प्रभु', mata: 'माता', maa: 'माँ', raghunandan: 'रघुनंदन', raghav: 'राघव', keshav: 'केशव', madhav: 'माधव',
  bali: 'बलि', mahabali: 'महाबली', jambavan: 'जाम्बवान', jambavanta: 'जाम्बवंत', vayu: 'वायु', amrit: 'अमृत', bhagirath: 'भगीरथ', bhagiratha: 'भगीरथ',
  nala: 'नल', nila: 'नील', onam: 'ओणम', sumati: 'सुमति', kumati: 'कुमति', sangi: 'संगी', ke: 'के', guru: 'गुरु', angada: 'अंगद', sagar: 'सगर', kapila: 'कपिल',
  vanara: 'वानर', vanaras: 'वानरों', rakshasa: 'राक्षस', rakshasas: 'राक्षसों', asura: 'असुर', asuras: 'असुरों', deva: 'देव', devas: 'देवों', mantra: 'मंत्र', yagna: 'यज्ञ',
  kaliya: 'कालिया', nanda: 'नंद', yashoda: 'यशोदा', devaki: 'देवकी', vasudev: 'वासुदेव', vasudeva: 'वासुदेव', kansa: 'कंस', kamsa: 'कंस', putana: 'पूतना', balaram: 'बलराम', balarama: 'बलराम',
  radha: 'राधा', sudama: 'सुदामा', vraj: 'व्रज', braj: 'ब्रज', gopal: 'गोपाल', govinda: 'गोविंद', vyasa: 'व्यास', vyas: 'व्यास', sanjaya: 'संजय', sushena: 'सुषेण', ahiravan: 'अहिरावण', vasuki: 'वासुकि', anjana: 'अंजना',
  kesari: 'केसरी', agastya: 'अगस्त्य', sampati: 'संपाति', maricha: 'मारीच', marich: 'मारीच', tara: 'तारा', ahalya: 'अहल्या', janak: 'जनक', janaka: 'जनक', mithila: 'मिथिला', sumitra: 'सुमित्रा', kaushalya: 'कौशल्या',
  shatrughna: 'शत्रुघ्न', luv: 'लव', kush: 'कुश', panchajanya: 'पाञ्चजन्य', partha: 'पार्थ', kuru: 'कुरु', drupada: 'द्रुपद', drupad: 'द्रुपद', dushasana: 'दुःशासन', vidura: 'विदुर', vidur: 'विदुर', shakuntala: 'शकुंतला',
  savitri: 'सावित्री', satyavan: 'सत्यवान', nachiketa: 'नचिकेता', dhruva: 'ध्रुव', mohini: 'मोहिनी', nandi: 'नंदी', sati: 'सती', daksha: 'दक्ष', neelkanth: 'नीलकंठ', kartavirya: 'कार्तवीर्य', varuna: 'वरुण', agni: 'अग्नि', kubera: 'कुबेर',
  chitrakoot: 'चित्रकूट', narmada: 'नर्मदा', saryu: 'सरयू', tamasa: 'तमसा', himavan: 'हिमवान', jayanti: 'जयंती', ekadashi: 'एकादशी', mokshada: 'मोक्षदा', bhogi: 'भोगी', veda: 'वेद', vedas: 'वेद', sankat: 'संकट', mochan: 'मोचन', holika: 'होलिका',
  dev: 'देव', moksha: 'मोक्ष', bhagavad: 'भगवद्', sanjay: 'संजय', bheem: 'भीम',
};

/**
 * Voices that read Hindi script inside an English line (VoxCPM2: gentle, storyteller_vox) get the name in Devanagari, so it
 * comes out with its own sounds, and every other word as normal English. Two things Hindi spelling gets wrong here:
 * a name written with a final a says it (owner, Dec 2026: "that sound is made"), so Shiva is शिवा and not शिव; and an English
 * plural is not a Hindi one (Pandavas is पांडवाज़, not पांडवों). Words that are English by now stay English.
 */
const PLAIN = new Set(['avatar', 'guru', 'karma', 'mantra', 'ke']);
export function hindiNames(extra: Record<string, string> = {}): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, d] of Object.entries({ ...extra, ...NAMES })) {
    if (PLAIN.has(k)) continue;
    const one = k.endsWith('as') ? NAMES[k.slice(0, -1)] : undefined;
    out[k] = one ? `${one}ाज़` : k.endsWith('a') && /[क-ह़]$/.test(d) ? `${d}ा` : d;
  }
  return out;
}

/**
 * How the Storyteller voice (Chatterbox Turbo, English only) says each name. Re-picked Dec 11 2026 for ~60 names
 * (worker/scripts/probe9 on branch voice-names-tune): 5-12 spellings per name, each said 6 times in the voice, scored
 * by a phoneme recognizer against the name's Hindi sounds AND by how much the takes varied; the closest and steadiest
 * spelling won. What it taught:
 * - "g" before e/i reads as "j" (Bhageerath -> "Baajeeraath"): write "gh" (Bhagheerath).
 * - Hyphens make the voice pause and stretch a name (Huh-noo-maan): no hyphens (Hanoomaan).
 * - A name written with a final a says it (Shiva -> Sheeva, Nala, Vaamanah); "Shiv" stays Sheev.
 * - "Dev" as in Mahadev: Dehv / Mahahdev, not "dayv".
 * - An English voice has no dh/bh/gh breath or dental vs retroflex t/d: Dharma stays closest as Dahrma.
 * Don't write the short a as "u" or "uh" unless tested: the voice mostly says them as the "oo" in "soup".
 */
export const SAY: Record<string, string> = {
  amrit: 'Amrit', angad: 'Angad', angada: 'Angad', arjun: 'Arjun', arjuna: 'Arjuna', asura: 'Asura',
  avatar: 'avatar', ayodhya: 'Ayohdyaa', bali: 'Bali', bhagavad: 'Bhagavad', bhagirath: 'Bhagheerath',
  bhagiratha: 'Bhagheeratha', bheem: 'Bheem', bhim: 'Bheem', brahma: 'Brahmaa', chalisa: 'Chalisa', dev: 'Dehv',
  deva: 'Devah', devas: 'Dehvas', dharma: 'Dahrma', dhritarashtra: 'Dritraashtra', draupadi: 'Drawpdee',
  durga: 'Doorgaa', ganesh: 'Ganesh', ganga: 'Ganga', gita: 'Gitaa', guru: 'Guru', hanuman: 'Hanoomaan',
  hiranyakashipu: 'Hiranyakashipu', indra: 'Indra', jambavan: 'Jambavan', jambavant: 'Jambavant', ji: 'Ji',
  kamadev: 'Kaamdev', kamdev: 'Kaamdev', karma: 'Karma', ke: 'ke', krishna: 'Krishna', kurukshetra: 'Koorookshaytra',
  lakshman: 'Luckshman', lanka: 'Lahnkaa', laxman: 'Luckshman', maa: 'Maa', mahabharata: 'Mahaabhaarata',
  mahadev: 'Mahahdev', matang: 'Matang', moksha: 'Moksha', nala: 'Nala', narada: 'Naarada', onam: 'Onam',
  pandava: 'Paandavah', parvati: 'Parvati', prahlad: 'Prahlad', puranas: 'Puranas', rakshasas: 'Raakshasas',
  ram: 'Raam', rama: 'Rama', ramayan: 'Raamaayan', ramayana: 'Raamaayana', ravan: 'Raavan', ravana: 'Raavana',
  rishi: 'Rishee', sangi: 'sangi', sanjay: 'Sanjay', shabari: 'Shubbree', shiv: 'Sheev', shiva: 'Sheeva',
  shri: 'Shree', shriram: 'Shree Raam', sita: 'Seetaa', sri: 'Shree', sugriv: 'Soogreev', sugriva: 'Sugriva',
  sumati: 'Sumati', vali: 'Vaalee', valmiki: 'Valmiki', vamana: 'Vaamanah', vanara: 'Vaanarah', vanaras: 'Vaanaras',
  vayu: 'Vahyoo', vibhishan: 'Vibbishan', vishnu: 'Vishnoo', yudhishthir: 'Yoodishtir',
};

/** Spellings for the full Chatterbox model (voice storyteller_full) where it says a name better than with SAY.
 * Picked Dec 11 2026 the same way as SAY (phoneme scores + take-to-take spread, branch voice-names-tune). */
export const SAY_FULL: Record<string, string> = {
};
