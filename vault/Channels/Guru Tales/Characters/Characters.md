---
type: note
tags: [characters]
---
# Characters

Every Guru Tales character is a saved design (JSON in `worker/src/story/characters.ts`, saved per channel in the table `story_characters`, shown on the dashboard's Strategy tab). The story engine rigs any design as a jointed puppet (`worker/src/render/story/rig.ts`; see [[Animated stories engine]]), so a new character needs no code and can act straight away.

- **Seed cast (68):** the Ramayana (Ram, Lakshman, Sita, Hanuman ji, Bal Hanuman, Ravan, Kumbhakarna, Indrajit, Vibhishan, Sugriv, Vali, Angad, Jambavan, Jatayu, Dashrath, Kaikeyi, Bharat, Shabari, Vishwamitra, Valmiki, Mandodari, Shurpanakha), the Mahabharata (Krishna, Arjun, Karna, Bhishma, Drona, Duryodhan, Bhim, Yudhishthir, Draupadi, Kunti, Abhimanyu, Ashwatthama, Shakuni, Dhritarashtra, Gandhari, Ekalavya, Barbarik), the gods (Mahadev, Vishnu, Brahma, Ganesh, Kartikeya, Parvati, Lakshmi, Saraswati, Durga, Kali, Indra, Surya, Vayu, Shani, Yamraj) and the Puranas (Narad, Parshuram, Narasimha, Prahlad, Hiranyakashipu, Markandeya, Kalki, Vamana, King Bali, Garuda), plus generic sage, soldier, villager and rakshasa.
- **A design:** head (human, vanara, bear, elephant, lion, bird, boar), build (slim, regular, broad, female, child, old), height, skin and fur colours, face (eyes, brows, moustache, beard, tilak, fangs, third eye), hair, crown (tall, mukut, wide, spiky, tiara, helmet, peacock, jata with moon, band, turban), clothes, jewellery, extras (four arms, many heads, tail, halo, wings, snake, quiver) and the items in their hands (bow, gada, trishul, chakra, conch, lotus, flute, axe, sword, spear, vajra, damaru...).
- **Acting:** a held pose per beat plus timed acts that land on words (the lists are in [[Animated stories engine]]). **Expressions:** neutral, calm, smile, angry, fierce, sad, surprised, closed.
- **New characters:** the ideator designs them in `custom.newCharacters` (max 3 per video) following traditional iconography; they are saved and reused.
- See the whole cast: `npm run story:sheet out/cast.png` in `worker/`.
