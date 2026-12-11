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
};

/**
 * How the cloned voice says each name, where the automatic respelling (scripts/respell.py) isn't best. Picked on
 * Dec 10 2026 by a phoneme recognizer comparing each name, said 3 times in the Storyteller voice, with its Hindi
 * sounds: a name kept in its English spelling here was already heard right; a hyphen means the voice said it best in
 * parts. Don't write the short a as "u" or "uh" unless tested here: the voice mostly says them as the "oo" in "soup" (Shubree, Lukshmun);
 * "a", "uck" (Luck-) and a doubled consonant after u (Shubb-) were heard right.
 */
export const SAY: Record<string, string> = {
  amrit: 'amrit', angad: 'Angad', angada: 'Angad', arjun: 'Ur-joon', arjuna: 'Ur-joon', asura: 'Asura',
  avatar: 'avatar', ayodhya: 'Uh-yoh-dyaa', bali: 'Bali', bhagirath: 'Bhageerath', bhagiratha: 'Bhageerath',
  brahma: 'Brahma', chalisa: 'Chalisa', devas: 'Dayvas', draupadi: 'Drawpdee', ganga: 'Gahngaa', guru: 'gooroo',
  hanuman: 'Huh-noo-maan', indra: 'Indra', jambavan: 'Jaamba-vaan', ji: 'ji', ke: 'ke', krishna: 'Krishna',
  kurukshetra: 'Kurukshetra', lakshman: 'Luckshman', lanka: 'Lahnka', laxman: 'Luckshman', maa: 'Maa', nala: 'Nal', onam: 'Onum',
  puranas: 'Puranas', rakshasas: 'Raakshasas', ram: 'Raam', rama: 'Raam', ramayan: 'Ramayan', ramayana: 'Ramayan',
  ravan: 'Raavan', ravana: 'Raavan', sangi: 'sangi', shabari: 'Shubbree', shiv: 'Sheev', shiva: 'Sheev',
  shri: 'Shree', shriram: 'Shree Raam', sita: 'Seetaa', sri: 'Shree', sugriv: 'Soo-greev', sugriva: 'Sugriva',
  sumati: 'Sumati', vamana: 'Vaaman', vanara: 'vaa-nuhr', vanaras: 'Vaanars', vayu: 'Vaayoo',
  vibhishan: 'Vibbeeshun', vishnu: 'Vishnoo',
};
