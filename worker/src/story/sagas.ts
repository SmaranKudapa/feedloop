/**
 * Guru Tales sagas (owner, Dec 8 2026: "a ramayana series or mahabharata series, or a hanuman chalisa series
 * that explains every verse"; Dec 10: a Bhagavad Gita series). A saga is a locked format with a fixed outline: its episodes are made strictly
 * in order, one at a time, as a series (worker/src/series.ts: the next part is only made once the previous one is
 * published, and two parts never post back to back). The ideator gets the episode's brief and writes the script.
 */
import type { Story } from './script.js';
export interface SagaEpisode { title: string; brief: string; dev?: string; roman?: string; meaning?: string }
/** day: what the series does, read after "Day N of" (Smaran, Dec 9: "Day 1 of Explaining every verse of Hanuman Chalisa") */
export interface Saga { id: string; format: string; title: string; label: string; day: string; source: string; episodes: SagaEpisode[] }

// ---------------------------------------------------------------- Hanuman Chalisa (Goswami Tulsidas, 16th c.)
// Text in the usual Gita Press spelling. Each part: the verse (recited in Hindi), its meaning, and a story that shows it.
const C = (dev: string, roman: string, meaning: string, brief: string, title?: string): SagaEpisode => ({ title: title ?? roman.split(',')[0], dev, roman, meaning, brief });
const CHALISA: SagaEpisode[] = [
  C('श्रीगुरु चरन सरोज रज, निज मनु मुकुरु सुधारि। बरनउँ रघुबर बिमल जसु, जो दायकु फल चारि॥', 'Shri guru charan saroj raj, nij manu mukuru sudhari, baranau Raghubar bimal jasu, jo dayaku phal chari', 'With the dust of my guru\'s lotus feet I clean the mirror of my mind, then sing the pure glory of Ram, which gives the four fruits of life.', 'Open the series: who wrote the Chalisa (Tulsidas) and why it starts by bowing to the guru. Story: Tulsidas, who longed to see Ram, was guided by Hanuman (a well-known tradition about Tulsidas; say "the story goes").', 'Shri Guru Charan Saroj Raj'),
  C('बुद्धिहीन तनु जानिके, सुमिरौं पवन-कुमार। बल बुधि बिद्या देहु मोहिं, हरहु कलेस बिकार॥', 'Buddhiheen tanu janike, sumirau Pavan-kumar, bal budhi bidya dehu mohi, harahu kales bikar', 'Knowing I lack wisdom, I remember the son of the wind: give me strength, intellect and knowledge, and take away my troubles and faults.', 'Why a devotee asks Hanuman for strength, wisdom AND knowledge together. Story: Hanuman as the scholar who learned from Surya by flying beside the sun\'s chariot (a traditional story).', 'Buddhiheen Tanu Janike'),
  C('जय हनुमान ज्ञान गुन सागर। जय कपीस तिहुँ लोक उजागर॥', 'Jai Hanuman gyan gun sagar, jai Kapis tihu lok ujagar', 'Victory to Hanuman, ocean of wisdom and virtue; victory to the lord of the vanaras, who lights up the three worlds.', 'Hanuman as an ocean of knowledge: in Valmiki, Ram praises how perfectly Hanuman speaks when they first meet (Kishkindha Kanda).'),
  C('राम दूत अतुलित बल धामा। अंजनि-पुत्र पवनसुत नामा॥', 'Ram doot atulit bal dhama, Anjani-putra Pavansut nama', 'Ram\'s messenger, home of matchless strength, known as Anjani\'s son and the son of the wind.', 'His birth: Anjana and Kesari, and the blessing of Vayu, the wind god.'),
  C('महाबीर बिक्रम बजरंगी। कुमति निवार सुमति के संगी॥', 'Mahabir bikram Bajrangi, kumati nivar sumati ke sangi', 'Mighty hero, with a body like a thunderbolt; he removes bad thinking and stands with good sense.', 'Hanuman advises Ram to accept Vibhishan, judging him by his intentions, not his family (Yuddha Kanda).'),
  C('कंचन बरन बिराज सुबेसा। कानन कुंडल कुंचित केसा॥', 'Kanchan baran biraj subesa, kanan kundal kunchit kesa', 'Golden in colour, beautifully dressed, with earrings and curly hair.', 'How Hanuman looked when he took a gentle form to meet Ram and Lakshman for the first time, disguised as a brahmin (Kishkindha Kanda).'),
  C('हाथ बज्र औ ध्वजा बिराजै। काँधे मूँज जनेऊ साजै॥', 'Hath bajra au dhvaja birajai, kandhe moonj janeu sajai', 'In his hands shine the thunderbolt-mace and the flag; a sacred thread of moonj grass crosses his shoulder.', 'Why Hanuman holds a mace and a flag, and wears the sacred thread: warrior and scholar at once.'),
  C('संकर सुवन केसरीनंदन। तेज प्रताप महा जग बंदन॥', 'Sankar suvan Kesari-nandan, tej pratap maha jag bandan', 'Son of Kesari, born of Shiva\'s grace; his radiance and glory are honoured by the whole world.', 'The tradition that Hanuman is a form of Shiva (Rudra) who came to serve Ram. Say it is a belief held by many devotees.'),
  C('बिद्यावान गुनी अति चातुर। राम काज करिबे को आतुर॥', 'Bidyavan guni ati chatur, Ram kaj karibe ko atur', 'Learned, virtuous and very clever, always eager to do Ram\'s work.', 'Hanuman\'s cleverness on the leap: he tricks Surasa by growing huge, then shrinking tiny to pass through her mouth (Sundara Kanda).'),
  C('प्रभु चरित्र सुनिबे को रसिया। राम लखन सीता मन बसिया॥', 'Prabhu charitra sunibe ko rasiya, Ram Lakhan Sita man basiya', 'He delights in hearing the Lord\'s story; Ram, Lakshman and Sita live in his heart.', 'The tradition that wherever the Ramayana is told, Hanuman is present, listening (say "devotees believe").'),
  C('सूक्ष्म रूप धरि सियहिं दिखावा। बिकट रूप धरि लंक जरावा॥', 'Sukshma roop dhari Siyahi dikhava, bikat roop dhari Lank jarava', 'Taking a tiny form he appeared before Sita; taking a terrible form he burned Lanka.', 'Hanuman in Ashoka Vatika as a tiny vanara giving Sita Ram\'s ring, then burning Lanka with his blazing tail (Sundara Kanda).'),
  C('भीम रूप धरि असुर सँहारे। रामचंद्र के काज सँवारे॥', 'Bheem roop dhari asur sanhare, Ramchandra ke kaj sanvare', 'Taking a huge form he destroyed the demons and completed Ram\'s tasks.', 'Hanuman destroys Ravan\'s grove and defeats Akshay Kumar and the rakshasa warriors (Sundara Kanda).'),
  C('लाय सजीवन लखन जियाये। श्रीरघुबीर हरषि उर लाये॥', 'Laye Sajivan Lakhan jiyaye, Shri Raghubir harashi ur laye', 'He brought the Sanjeevani herb and revived Lakshman; Ram embraced him with joy.', 'Lakshman falls in battle; Hanuman flies to the Himalayas and, unable to find the herb, carries the whole mountain back (Yuddha Kanda).'),
  C('रघुपति कीन्ही बहुत बड़ाई। तुम मम प्रिय भरतहि सम भाई॥', 'Raghupati kinhi bahut badai, tum mam priya Bharatahi sam bhai', 'Ram praised him greatly: "You are as dear to me as my brother Bharat."', 'What Ram says to Hanuman after he brings news of Sita: in Valmiki, Ram embraces him, saying the embrace is all he can give (Yuddha Kanda, start).'),
  C('सहस बदन तुम्हरो जस गावैं। अस कहि श्रीपति कंठ लगावैं॥', 'Sahas badan tumharo jas gavai, as kahi Shripati kanth lagavai', '"May a thousand mouths sing your glory," says Ram, and holds you close.', 'Sheshnag with a thousand hoods singing Hanuman\'s praise: what Ram\'s embrace meant.'),
  C('सनकादिक ब्रह्मादि मुनीसा। नारद सारद सहित अहीसा॥', 'Sanakadik Brahmadi munisa, Narad Sarad sahit Ahisa', 'The Sanaka sages, Brahma and the great munis, Narad, Saraswati and the serpent king...', 'Narad, Saraswati and Brahma praising Hanuman: who these beings are (continues into the next verse).'),
  C('जम कुबेर दिगपाल जहाँ ते। कबि कोबिद कहि सके कहाँ ते॥', 'Jam Kuber digpal jahan te, kabi kobid kahi sake kahan te', '...Yama, Kubera and the guardians of the directions; how could poets and scholars ever describe your glory?', 'Even the gods cannot fully describe Hanuman: the blessings each god gave baby Hanuman after Vayu\'s anger (traditional story, Uttara Kanda).'),
  C('तुम उपकार सुग्रीवहिं कीन्हा। राम मिलाय राज पद दीन्हा॥', 'Tum upkar Sugrivahi kinha, Ram milaye raj pad dinha', 'You did Sugriv a great favour: you brought him to Ram and gave him back his kingdom.', 'Hanuman brings Ram and Sugriv together; their friendship before the sacred fire; Sugriv becomes king (Kishkindha Kanda).'),
  C('तुम्हरो मंत्र बिभीषन माना। लंकेस्वर भए सब जग जाना॥', 'Tumharo mantra Bibhishan mana, Lankeshvar bhaye sab jag jana', 'Vibhishan followed your advice and became the king of Lanka, as the whole world knows.', 'Hanuman meets Vibhishan in Lanka; later Vibhishan joins Ram and is crowned king of Lanka.'),
  C('जुग सहस्र जोजन पर भानू। लील्यो ताहि मधुर फल जानू॥', 'Jug sahasra jojan par bhanu, leelyo tahi madhur phal janu', 'The sun, thousands of yojanas away, you swallowed, thinking it a sweet fruit.', 'Baby Hanuman leaps for the sun, thinking it is a fruit; Indra\'s vajra strikes his jaw (hanu), and that is how he got his name.'),
  C('प्रभु मुद्रिका मेलि मुख माहीं। जलधि लाँघि गये अचरज नाहीं॥', 'Prabhu mudrika meli mukh mahi, jaladhi langhi gaye achraj nahi', 'With the Lord\'s ring in your mouth you leapt the ocean; no wonder at all.', 'The great leap to Lanka carrying Ram\'s ring (Sundara Kanda).'),
  C('दुर्गम काज जगत के जेते। सुगम अनुग्रह तुम्हरे तेते॥', 'Durgam kaj jagat ke jete, sugam anugrah tumhare tete', 'Every hard task in the world becomes easy with your grace.', 'Finding Sita when every other search party had failed: the impossible made possible.'),
  C('राम दुआरे तुम रखवारे। होत न आज्ञा बिनु पैसारे॥', 'Ram duare tum rakhvare, hot na agya binu paisare', 'You guard Ram\'s door; no one enters without your permission.', 'Hanuman as the gatekeeper of Ram\'s court in Ayodhya; the devotional belief that one reaches Ram through Hanuman.'),
  C('सब सुख लहै तुम्हारी सरना। तुम रच्छक काहू को डर ना॥', 'Sab sukh lahai tumhari sarna, tum rachchhak kahu ko dar na', 'Whoever takes refuge in you finds every joy; with you as protector, why fear anyone?', 'Sita, alone and afraid in Lanka, finds courage when Hanuman arrives with Ram\'s message.'),
  C('आपन तेज सम्हारो आपै। तीनों लोक हाँक तें काँपै॥', 'Aapan tej samharo aapai, teenon lok hank te kanpai', 'Only you can hold your own power; at your roar the three worlds tremble.', 'Hanuman\'s roar in Lanka before battle; why only he can contain his own strength.'),
  C('भूत पिसाच निकट नहिं आवै। महाबीर जब नाम सुनावै॥', 'Bhoot pisach nikat nahi aavai, Mahabir jab naam sunavai', 'Ghosts and evil spirits never come near when the name of the great hero is spoken.', 'Why people say Hanuman\'s name when afraid in the dark: the meaning of fearlessness, and the rakshasi Lankini who guarded Lanka and was struck down by Hanuman (Sundara Kanda).'),
  C('नासै रोग हरै सब पीरा। जपत निरंतर हनुमत बीरा॥', 'Nasai rog harai sab peera, japat nirantar Hanumat beera', 'Disease is destroyed and all pain removed by constantly chanting the brave Hanuman\'s name.', 'Hanuman as the bringer of the healing Sanjeevani; present it as faith and devotion, never as medical advice.'),
  C('संकट तें हनुमान छुड़ावै। मन क्रम बचन ध्यान जो लावै॥', 'Sankat te Hanuman chhudavai, man kram bachan dhyan jo lavai', 'Hanuman frees from trouble those who remember him in thought, deed and word.', 'Ram and Lakshman bound by Indrajit\'s serpent weapon; Hanuman and the vanaras stand by them until Garuda frees them (Yuddha Kanda).'),
  C('सब पर राम तपस्वी राजा। तिन के काज सकल तुम साजा॥', 'Sab par Ram tapasvi raja, tin ke kaj sakal tum saja', 'Ram, the ascetic king, is above all; you carried out every one of his tasks.', 'Ram living as an ascetic in the forest yet king of all; Hanuman as the one who did his work.'),
  C('और मनोरथ जो कोई लावै। सोइ अमित जीवन फल पावै॥', 'Aur manorath jo koi lavai, soi amit jivan phal pavai', 'Whoever comes to you with any wish receives its fruit without limit in life.', 'Shabari or Sugriv: devotees whose deepest wish came true through Ram and Hanuman.'),
  C('चारों जुग परताप तुम्हारा। है परसिद्ध जगत उजियारा॥', 'Charon jug partap tumhara, hai parsiddh jagat ujiyara', 'Your glory spans all four yugas; your light is famous across the world.', 'Hanuman as a chiranjeevi: he meets Bhima in the Mahabharata, centuries after the Ramayana (Vana Parva).'),
  C('साधु संत के तुम रखवारे। असुर निकंदन राम दुलारे॥', 'Sadhu sant ke tum rakhvare, asur nikandan Ram dulare', 'Protector of saints and sages, destroyer of demons, beloved of Ram.', 'Hanuman protects the righteous: Vibhishan, Sita, and the rishis.'),
  C('अष्ट सिद्धि नौ निधि के दाता। अस बर दीन जानकी माता॥', 'Asht siddhi nau nidhi ke data, as bar deen Janaki mata', 'Mother Sita blessed you to grant the eight powers and the nine treasures.', 'Sita blesses Hanuman in Ashoka Vatika; what the eight siddhis are (anima: becoming tiny, mahima: becoming huge...).'),
  C('राम रसायन तुम्हरे पासा। सदा रहो रघुपति के दासा॥', 'Ram rasayan tumhare pasa, sada raho Raghupati ke dasa', 'You hold the elixir of Ram\'s name; may you always remain his servant.', 'The famous tradition of Hanuman opening his chest to show Ram and Sita in his heart (from later tellings; say so).'),
  C('तुम्हरे भजन राम को पावै। जनम जनम के दुख बिसरावै॥', 'Tumhare bhajan Ram ko pavai, janam janam ke dukh bisravai', 'Through devotion to you one reaches Ram and forgets the sorrows of many lives.', 'Hanuman as the bridge between the devotee and Ram.'),
  C('अंत काल रघुबर पुर जाई। जहाँ जन्म हरि-भक्त कहाई॥', 'Ant kaal Raghubar pur jai, jahan janm Hari-bhakt kahai', 'At the end, one goes to Ram\'s abode, and wherever reborn is known as a devotee of Hari.', 'What the verse promises at the end of life, told gently through the story of Ram\'s return to his eternal abode (Uttara Kanda).'),
  C('और देवता चित्त न धरई। हनुमत सेइ सर्ब सुख करई॥', 'Aur devta chitt na dharai, Hanumat sei sarb sukh karai', 'Even without holding other gods in mind, serving Hanuman brings every happiness.', 'Single-minded devotion: Hanuman asking for nothing but to serve Ram.'),
  C('संकट कटै मिटै सब पीरा। जो सुमिरै हनुमत बलबीरा॥', 'Sankat katai mitai sab peera, jo sumirai Hanumat balbira', 'Troubles are cut and pain is wiped away for whoever remembers the mighty Hanuman.', 'Why he is called Sankat Mochan, the remover of troubles: the Sanjeevani night retold briefly.'),
  C('जै जै जै हनुमान गोसाईं। कृपा करहु गुरुदेव की नाईं॥', 'Jai jai jai Hanuman Gosain, kripa karahu gurudev ki nai', 'Victory, victory, victory to lord Hanuman; bless me as a guru blesses his disciple.', 'Hanuman as guru: he teaches Bhima humility by asking him to lift his old tail (Vana Parva of the Mahabharata).'),
  C('जो सत बार पाठ कर कोई। छूटहि बंदि महा सुख होई॥', 'Jo sat bar path kar koi, chhootahi bandi maha sukh hoi', 'Whoever recites this a hundred times is freed from bondage and finds great joy.', 'The tradition behind reciting the Chalisa many times, and the story of Tulsidas in prison, said to have composed the Chalisa there (a legend; say so).'),
  C('जो यह पढ़ै हनुमान चालीसा। होय सिद्धि साखी गौरीसा॥', 'Jo yah padhai Hanuman Chalisa, hoy siddhi sakhi Gaurisa', 'Whoever reads this Hanuman Chalisa attains success; Shiva, lord of Gauri, is the witness.', 'Why Tulsidas calls Shiva as the witness: Shiva as the first teller of Ram\'s story (Ramcharitmanas tradition).'),
  C('तुलसीदास सदा हरि चेरा। कीजै नाथ हृदय मँह डेरा॥', 'Tulsidas sada Hari chera, keejai nath hriday mah dera', 'Tulsidas is forever the servant of Hari; Lord, make your home in my heart.', 'Who Tulsidas was: the poet of the Ramcharitmanas and his love for Ram.'),
  C('पवनतनय संकट हरन, मंगल मूरति रूप। राम लखन सीता सहित, हृदय बसहु सुर भूप॥', 'Pavantanay sankat haran, mangal murati roop, Ram Lakhan Sita sahit, hriday basahu sur bhoop', 'Son of the wind, remover of troubles, form of all that is auspicious: live in my heart with Ram, Lakshman and Sita, O king of the gods.', 'The closing doha and the end of the series: the image of Ram, Lakshman, Sita and Hanuman together in the heart.', 'Pavantanay Sankat Haran'),
];

// ---------------------------------------------------------------- The Ramayana, in order (Valmiki)
const E = (title: string, brief: string): SagaEpisode => ({ title, brief });
const RAMAYANA: SagaEpisode[] = [
  E('How the Ramayana began', 'Bala Kanda: Valmiki sees a hunter kill one of a pair of krauncha birds; his grief becomes the first shloka, and Brahma asks him to tell the story of Ram.'),
  E('The birth of Ram', 'Bala Kanda: King Dashrath has no heir; the putrakameshti yagna; the divine pudding shared by his three queens; Ram, Bharat, Lakshman and Shatrughna are born.'),
  E('Vishwamitra asks for Ram', 'Bala Kanda: the sage Vishwamitra asks Dashrath for young Ram to protect his yagna; Ram and Lakshman defeat the demoness Tataka and receive divine weapons.'),
  E('The stone that became a woman', 'Bala Kanda: Ram frees Ahalya from her curse at Gautama\'s ashram.'),
  E('The bow no one could lift', 'Bala Kanda: in Mithila, Ram lifts and breaks Shiva\'s bow; he marries Sita.'),
  E('Parshuram\'s challenge', 'Bala Kanda: Parshuram, furious at the broken bow, challenges Ram with Vishnu\'s bow; Ram strings it and Parshuram recognises him.'),
  E('Kaikeyi\'s two boons', 'Ayodhya Kanda: on the eve of Ram\'s coronation Manthara poisons Kaikeyi\'s mind; Kaikeyi asks Dashrath for Bharat\'s crowning and Ram\'s fourteen-year exile.'),
  E('The exile begins', 'Ayodhya Kanda: Ram leaves with Sita and Lakshman; Ayodhya weeps; Dashrath dies of grief, remembering the curse of Shravan Kumar\'s parents.'),
  E('Bharat and the sandals', 'Ayodhya Kanda: Bharat refuses the throne, finds Ram at Chitrakoot, and returns with Ram\'s sandals to rule in his name.'),
  E('Into the forest', 'Aranya Kanda: life in the Dandaka forest and Panchavati; meeting the sages; Ram protects the rishis from the rakshasas.'),
  E('Shurpanakha', 'Aranya Kanda: Ravan\'s sister Shurpanakha approaches Ram and Lakshman; Lakshman cuts off her nose; Khara and Dushana are defeated.'),
  E('The golden deer', 'Aranya Kanda: Maricha takes the form of a golden deer; Ram chases it; the false cry for Lakshman.'),
  E('Sita is taken', 'Aranya Kanda: Ravan, disguised as a sage, carries Sita away; Jatayu fights him and falls.'),
  E('Jatayu and Shabari', 'Aranya Kanda: dying Jatayu tells Ram what happened; Ram performs his last rites; the devotee Shabari welcomes Ram (the tasted berries are from later tellings).'),
  E('Ram meets Hanuman', 'Kishkindha Kanda: Hanuman, disguised as a brahmin, meets Ram and Lakshman and brings them to Sugriv; Ram and Sugriv become friends before the fire.'),
  E('Vali and Sugriv', 'Kishkindha Kanda: the brothers\' quarrel; the duel; Ram\'s arrow ends Vali; Sugriv becomes king.'),
  E('The search for Sita', 'Kishkindha Kanda: search parties go in every direction; Sampati sees Lanka; Jambavan reminds Hanuman of his powers.'),
  E('The leap across the ocean', 'Sundara Kanda: Hanuman leaps to Lanka; mount Mainaka, Surasa and Simhika on the way.'),
  E('Sita in Ashoka Vatika', 'Sundara Kanda: Hanuman finds Sita under the ashoka tree and gives her Ram\'s ring; she gives him her hair jewel.'),
  E('Lanka burns', 'Sundara Kanda: Hanuman is captured by Indrajit, his tail is set on fire, and he burns Lanka.'),
  E('Vibhishan joins Ram', 'Yuddha Kanda: Vibhishan begs Ravan to return Sita, is thrown out, and takes refuge with Ram.'),
  E('The bridge to Lanka', 'Yuddha Kanda: the ocean god; Nala builds the bridge with the vanaras.'),
  E('Angad in Ravan\'s court', 'Yuddha Kanda: Angad carries Ram\'s last offer of peace to Ravan (the planted foot no one could move is from later tellings).'),
  E('Kumbhakarna wakes', 'Yuddha Kanda: Ravan wakes his giant brother; Kumbhakarna advises peace but fights out of loyalty and falls to Ram.'),
  E('The night of the Sanjeevani', 'Yuddha Kanda: Lakshman is struck down; Hanuman brings the mountain of herbs from the Himalayas.'),
  E('The end of Indrajit', 'Yuddha Kanda: Lakshman, guided by Vibhishan, stops Indrajit\'s yagna and defeats him.'),
  E('Ram and Ravan', 'Yuddha Kanda: the final battle; Agastya teaches Ram the Aditya Hridayam; Ravan falls.'),
  E('Sita\'s return', 'Yuddha Kanda: Sita returns to Ram; tell it with care and respect, as Valmiki does, focusing on Sita\'s strength and purity.'),
  E('Diwali: the return to Ayodhya', 'Yuddha Kanda: the Pushpak vimana; Bharat\'s joy; Ayodhya lights lamps; Ram is crowned.'),
  E('Luv and Kush', 'Uttara Kanda: Sita in Valmiki\'s ashram; her twin sons sing the Ramayana before Ram.'),
];

// ---------------------------------------------------------------- The Mahabharata, in order (Vyasa)
const MAHABHARATA: SagaEpisode[] = [
  E('The writer and the scribe', 'Adi Parva: Vyasa dictates the Mahabharata and Ganesh writes it without stopping, breaking his tusk for a pen (a popular tradition; say so).'),
  E('Bhishma\'s terrible vow', 'Adi Parva: Shantanu and Ganga; Devavrata vows lifelong celibacy so his father can marry Satyavati, and becomes Bhishma; the boon of choosing his death.'),
  E('Amba\'s revenge', 'Adi Parva and Udyoga Parva: Bhishma takes the three princesses; Amba, rejected by everyone, vows to cause his death.'),
  E('Three brothers, one throne', 'Adi Parva: the births of blind Dhritarashtra, Pandu and wise Vidura.'),
  E('Kunti\'s secret', 'Adi Parva: Kunti\'s mantra; Surya appears; Karna is born with armour and earrings and set afloat on the river.'),
  E('Poison and a river', 'Adi Parva: the Pandavas and Kauravas grow up; Duryodhan poisons Bhima and throws him in the river; the nagas save him.'),
  E('The eye of the bird', 'Adi Parva: Drona tests his students; only Arjuna sees nothing but the bird\'s eye.'),
  E('Ekalavya\'s thumb', 'Adi Parva: the tribal archer who learned before a clay Drona gives his thumb as guru-dakshina.'),
  E('Karna\'s challenge', 'Adi Parva: at the tournament Karna matches Arjuna, is mocked for his birth, and Duryodhan makes him king of Anga.'),
  E('The house of lac', 'Adi Parva: Duryodhan\'s plan to burn the Pandavas alive; Vidura\'s warning; the escape through the tunnel.'),
  E('Draupadi\'s swayamvar', 'Adi Parva: the fish-eye test; Arjuna, disguised as a brahmin, wins Draupadi.'),
  E('The palace of illusions', 'Sabha Parva: Indraprastha and Maya\'s palace; Duryodhan falls into the water (the famous insult is from later tellings).'),
  E('The game of dice', 'Sabha Parva: Shakuni\'s dice; Yudhishthira loses his wealth, his brothers, himself and Draupadi.'),
  E('Draupadi\'s question', 'Sabha Parva: Draupadi dragged into the court; her question to the elders; the endless saree.'),
  E('The Yaksha\'s questions', 'Vana Parva: the poisoned lake; Yudhishthira answers the Yaksha\'s riddles and saves his brothers.'),
  E('Arjuna and the hunter', 'Vana Parva: Arjuna fights Shiva disguised as a hunter (Kirata) and receives the Pashupatastra.'),
  E('The year in hiding', 'Virata Parva: the Pandavas in disguise at King Virata\'s court; Arjuna as Brihannala; Bhima and Kichaka.'),
  E('Krishna\'s peace mission', 'Udyoga Parva: Krishna asks for just five villages; Duryodhan refuses even a needle\'s point of land; Krishna shows his cosmic form in the court.'),
  E('Kunti meets Karna', 'Udyoga Parva: Kunti tells Karna he is her eldest son; his promise to spare all her sons but Arjuna.'),
  E('Krishna or his army', 'Udyoga Parva: Arjuna chooses unarmed Krishna, Duryodhan chooses Krishna\'s army.'),
  E('The Gita begins', 'Bhishma Parva: Arjuna lays down his bow on Kurukshetra; Krishna begins the Bhagavad Gita.'),
  E('The cosmic form', 'Bhishma Parva (Gita chapter 11): Krishna shows Arjuna the Vishwaroop.'),
  E('Bhishma\'s bed of arrows', 'Bhishma Parva: Shikhandi in front of Arjuna; Bhishma falls on a bed of arrows and waits for the sun\'s turn.'),
  E('Abhimanyu and the Chakravyuha', 'Drona Parva: sixteen-year-old Abhimanyu breaks into the wheel formation and is surrounded.'),
  E('Before the sun sets', 'Drona Parva: Arjuna vows to kill Jayadratha before sunset or die; Krishna and the sunset.'),
  E('Ghatotkacha', 'Drona Parva: Bhima\'s rakshasa son fights at night; Karna spends his one-time weapon on him.'),
  E('Ashwatthama is dead', 'Drona Parva: the elephant named Ashwatthama; Yudhishthira\'s half-truth; Drona lays down his weapons.'),
  E('Karna and Arjuna', 'Karna Parva: the final duel; Karna\'s chariot wheel sinks; his end.'),
  E('Bhima and Duryodhan', 'Shalya Parva: the mace duel at the lake; Bhima strikes the thigh.'),
  E('The night raid', 'Sauptika Parva: Ashwatthama attacks the sleeping camp; Krishna\'s curse on him.'),
  E('Gandhari\'s curse', 'Stri Parva: Gandhari sees the battlefield and curses Krishna; Krishna accepts it.'),
  E('The dog at heaven\'s gate', 'Mahaprasthanika Parva: the Pandavas\' last journey; only Yudhishthira and the dog reach heaven; the dog is Dharma.'),
];

// ---------------------------------------------------------------- Bhagavad Gita (Mahabharata, Bhishma Parva)
// One part per chapter, each built on that chapter's best-known verse (Sanskrit, recited as written). Verse text as in
// the standard editions (checked against vedabase.io and holy-bhagavad-gita.org, Dec 10 2026). No verse numbers on screen.
const G = (title: string, dev: string, roman: string, meaning: string, brief: string): SagaEpisode => ({ title, dev, roman, meaning, brief });
const GITA: SagaEpisode[] = [
  G('Arjuna\'s despair', 'धर्मक्षेत्रे कुरुक्षेत्रे समवेता युयुत्सवः। मामकाः पाण्डवाश्चैव किमकुर्वत सञ्जय॥', 'Dharmakshetre Kurukshetre samaveta yuyutsavah, mamakah Pandavashchaiva kimakurvata Sanjaya', 'On the field of dharma, at Kurukshetra, gathered and eager to fight: what did my sons and the sons of Pandu do, Sanjaya?', 'Chapter 1: blind Dhritarashtra asks Sanjaya what is happening; the two armies face each other; Arjuna asks Krishna to drive his chariot between them, sees his teachers and family, and drops his bow.'),
  G('Do your duty', 'कर्मण्येवाधिकारस्ते मा फलेषु कदाचन। मा कर्मफलहेतुर्भूर्मा ते सङ्गोऽस्त्वकर्मणि॥', 'Karmanye vadhikaraste ma phaleshu kadachana, ma karmaphalaheturbhur ma te sango\'stvakarmani', 'Your right is to the work alone, never to its fruits. Do not work for the reward, and do not cling to doing nothing.', 'Chapter 2: Krishna answers Arjuna\'s grief: the soul is never born and never dies; act without craving the result. Show it with a hero who did his part and let go of the outcome.'),
  G('Lead by example', 'यद्यदाचरति श्रेष्ठस्तत्तदेवेतरो जनः। स यत्प्रमाणं कुरुते लोकस्तदनुवर्तते॥', 'Yadyadacharati shreshthas tattadevetaro janah, sa yatpramanam kurute lokastadanuvartate', 'Whatever a great person does, others follow; whatever standard they set, the world goes by it.', 'Chapter 3, karma yoga: why even the wise must keep acting. Show a leader whose example others copied (Ram keeping his father\'s word).'),
  G('Whenever dharma fades', 'यदा यदा हि धर्मस्य ग्लानिर्भवति भारत। अभ्युत्थानमधर्मस्य तदात्मानं सृजाम्यहम्॥', 'Yada yada hi dharmasya glanirbhavati Bharata, abhyutthanamadharmasya tadatmanam srijamyaham', 'Whenever dharma declines and adharma rises, O Bharata, I bring myself into the world.', 'Chapter 4: Krishna reveals he has come before, age after age. Show the avatars appearing when the world needed them (Narasimha, Ram, Krishna).'),
  G('The wise see all as equal', 'विद्याविनयसम्पन्ने ब्राह्मणे गवि हस्तिनि। शुनि चैव श्वपाके च पण्डिताः समदर्शिनः॥', 'Vidyavinayasampanne brahmane gavi hastini, shuni chaiva shvapake cha panditah samadarshinah', 'The wise see with an equal eye a learned and humble brahmin, a cow, an elephant, a dog and an outcaste.', 'Chapter 5: true knowledge sees the same divine in every being. Show a story of someone seeing past caste or form (Ram with Shabari or Guha).'),
  G('Be your own friend', 'उद्धरेदात्मनात्मानं नात्मानमवसादयेत्। आत्मैव ह्यात्मनो बन्धुरात्मैव रिपुरात्मनः॥', 'Uddhared atmanatmanam natmanam avasadayet, atmaiva hyatmano bandhur atmaiva ripur atmanah', 'Lift yourself up by your own self; do not let yourself sink. You alone are your own friend, and you alone your own enemy.', 'Chapter 6, meditation: the restless mind can be trained. Show Arjuna admitting the mind is like the wind and Krishna\'s answer: practice and letting go.'),
  G('Pearls on a thread', 'मत्तः परतरं नान्यत्किञ्चिदस्ति धनञ्जय। मयि सर्वमिदं प्रोतं सूत्रे मणिगणा इव॥', 'Mattah parataram nanyat kinchid asti Dhananjaya, mayi sarvam idam protam sutre manigana iva', 'There is nothing higher than me, Arjuna. Everything is strung on me, like pearls on a thread.', 'Chapter 7: Krishna as the hidden thread running through all things: the taste in water, the light of the sun and moon, the strength of the strong.'),
  G('The last thought', 'अन्तकाले च मामेव स्मरन्मुक्त्वा कलेवरम्। यः प्रयाति स मद्भावं याति नास्त्यत्र संशयः॥', 'Antakale cha mameva smaran muktva kalevaram, yah prayati sa madbhavam yati nastyatra samshayah', 'Whoever leaves the body remembering me at the end comes to me; of this there is no doubt.', 'Chapter 8: what we remember at the end is what we practised all life. Show Bhishma on his bed of arrows, gazing at Krishna before he dies.'),
  G('A leaf, a flower, a fruit', 'पत्रं पुष्पं फलं तोयं यो मे भक्त्या प्रयच्छति। तदहं भक्त्युपहृतमश्नामि प्रयतात्मनः॥', 'Patram pushpam phalam toyam yo me bhaktya prayachchhati, tadaham bhaktyupahritam ashnami prayatatmanah', 'A leaf, a flower, a fruit or a little water offered with love: that loving offering I accept.', 'Chapter 9: God wants love, not riches. Show Sudama\'s handful of flattened rice that Krishna eats with joy.'),
  G('I am the self in all', 'अहमात्मा गुडाकेश सर्वभूताशयस्थितः। अहमादिश्च मध्यं च भूतानामन्त एव च॥', 'Ahamatma Gudakesha sarvabhutashayasthitah, ahamadishcha madhyam cha bhutanamanta eva cha', 'I am the self in the heart of every being, Arjuna; I am the beginning, the middle and the end of all beings.', 'Chapter 10: Krishna names his glories (among mountains the Himalaya, among rivers the Ganga, among warriors Ram). Show a quick tour of those glories.'),
  G('The cosmic form', 'कालोऽस्मि लोकक्षयकृत्प्रवृद्धो लोकान्समाहर्तुमिह प्रवृत्तः। ऋतेऽपि त्वां न भविष्यन्ति सर्वे येऽवस्थिताः प्रत्यनीकेषु योधाः॥', 'Kalo\'smi lokakshayakrit pravriddho lokan samahartum iha pravrittah, rite\'pi tvam na bhavishyanti sarve ye\'vasthitah pratyanikeshu yodhah', 'I am Time, the mighty destroyer of worlds, come to end these lives. Even without you, none of the warriors standing in these armies will survive.', 'Chapter 11, the epic scene: Arjuna asks to see Krishna\'s true form; the universal form with countless faces, suns and galaxies (cosmic event); Arjuna trembles and begs to see him as his friend again.'),
  G('Who is dear to God', 'अद्वेष्टा सर्वभूतानां मैत्रः करुण एव च। निर्ममो निरहङ्कारः समदुःखसुखः क्षमी॥', 'Adveshta sarvabhutanam maitrah karuna eva cha, nirmamo nirahankarah samaduhkhasukhah kshami', 'One who hates no being, who is friendly and compassionate, free of "mine" and of ego, the same in sorrow and joy, and forgiving.', 'Chapter 12, devotion: the qualities of the devotee God loves. Show a character who forgave (Vibhishan welcomed, or Ram forgiving Kaikeyi).'),
  G('The one who truly sees', 'समं सर्वेषु भूतेषु तिष्ठन्तं परमेश्वरम्। विनश्यत्स्वविनश्यन्तं यः पश्यति स पश्यति॥', 'Samam sarveshu bhuteshu tishthantam parameshvaram, vinashyatsvavinashyantam yah pashyati sa pashyati', 'Whoever sees the Supreme Lord dwelling equally in all beings, the undying within the dying, truly sees.', 'Chapter 13: the body is the field, the soul the knower of the field. Show the same light inside very different beings.'),
  G('The three gunas', 'सत्त्वं रजस्तम इति गुणाः प्रकृतिसम्भवाः। निबध्नन्ति महाबाहो देहे देहिनमव्ययम्॥', 'Sattvam rajas tama iti gunah prakritisambhavah, nibadhnanti mahabaho dehe dehinam avyayam', 'Goodness, passion and dullness, the three qualities born of nature, bind the undying soul to the body, O mighty-armed one.', 'Chapter 14: the three gunas explained simply (calm light, restless fire, heavy darkness). Show three brothers of Lanka as an example: Vibhishan, Ravan, Kumbhakarna.'),
  G('A part of me', 'ममैवांशो जीवलोके जीवभूतः सनातनः। मनःषष्ठानीन्द्रियाणि प्रकृतिस्थानि कर्षति॥', 'Mamaivamsho jivaloke jivabhutah sanatanah, manahshashthanindriyani prakritisthani karshati', 'An eternal part of me becomes the living soul in this world and draws to itself the five senses and the mind.', 'Chapter 15: the upside-down tree of the world with its roots above, and the soul as an eternal spark of God.'),
  G('Three gates to ruin', 'त्रिविधं नरकस्येदं द्वारं नाशनमात्मनः। कामः क्रोधस्तथा लोभस्तस्मादेतत्त्रयं त्यजेत्॥', 'Trividham narakasyedam dvaram nashanam atmanah, kamah krodhas tatha lobhas tasmad etat trayam tyajet', 'Desire, anger and greed: these are the three gates of hell that destroy the self, so give up all three.', 'Chapter 16: the divine and the demonic natures. Show how desire, anger and greed brought down Duryodhan (or Ravan).'),
  G('The right way to give', 'दातव्यमिति यद्दानं दीयतेऽनुपकारिणे। देशे काले च पात्रे च तद्दानं सात्त्विकं स्मृतम्॥', 'Datavyam iti yad danam diyate\'nupakarine, deshe kale cha patre cha tad danam sattvikam smritam', 'A gift given because giving is right, to someone who cannot repay, at the right place and time to a worthy person, is pure giving.', 'Chapter 17: three kinds of faith, food and giving. Show Karna giving away his armour though he knew the price.'),
  G('Surrender to me', 'सर्वधर्मान्परित्यज्य मामेकं शरणं व्रज। अहं त्वा सर्वपापेभ्यो मोक्षयिष्यामि मा शुचः॥', 'Sarvadharman parityajya mamekam sharanam vraja, aham tva sarvapapebhyo mokshayishyami ma shuchah', 'Set aside every duty and take refuge in me alone. I will free you from every sin; do not grieve.', 'Chapter 18, the last teaching: Arjuna\'s doubts are gone; he picks up his bow and says he will do as Krishna says. End the series on that moment.'),
];

export const SAGAS: Saga[] = [
  { id: 'chalisa', format: 'chalisa_verse', title: 'Hanuman Chalisa', label: 'Hanuman Chalisa', day: 'Explaining every verse of Hanuman Chalisa', source: 'Hanuman Chalisa · Goswami Tulsidas', episodes: CHALISA },
  { id: 'ramayana', format: 'ramayana_saga', title: 'The Ramayana', label: 'Ramayana', day: 'Explaining the story of the Ramayana', source: 'Valmiki Ramayana', episodes: RAMAYANA },
  { id: 'gita', format: 'gita_verse', title: 'Bhagavad Gita', label: 'Bhagavad Gita', day: 'Explaining the Bhagavad Gita', source: 'Bhagavad Gita · Bhishma Parva', episodes: GITA },
  { id: 'mahabharata', format: 'mahabharata_saga', title: 'The Mahabharata', label: 'Mahabharata', day: 'Explaining the story of the Mahabharata', source: 'Mahabharata of Vyasa', episodes: MAHABHARATA },
];
export const sagaOf = (formatId: string) => SAGAS.find((s) => s.format === formatId);

/** "Day 3 of Explaining the story of the Ramayana": every part of a series is titled and opened this way (Smaran, Dec 9). */
export const dayLine = (n: number, what: string) => `Day ${n} of ${what.trim()}`;

/** Series parts: the line is the on-screen label and the first thing the narrator says (before a recited verse). */
export function openWithDay(story: Story, line: string) {
  story.part = line.slice(0, 60);
  const b0 = story.beats[0];
  if (!b0) return;
  if (b0.lang === 'hi') {
    // the verse is recited first: the day line gets its own short beat before it, on the same picture, nobody acting
    story.beats.unshift({ ...b0, say: `${line}.`, lang: 'en', text: undefined, event: undefined, fx: [], props: b0.props.filter((p) => !p.move), cast: b0.cast.map((c) => ({ ...c, act: [], move: undefined, speaking: false })) });
  } else if (!b0.say.startsWith(line)) story.beats[0] = { ...b0, say: `${line}. ${b0.say}` };
}
