/**
 * The kinds of middle jokes of a news skit, explained the way a comedy writer would: what the viewer believes, what breaks it,
 * how it is timed, and how it usually goes wrong. The writer reads all of them (families.ts), the reviewer reads the ones a
 * video uses. Every kind in GAGS (plan.ts) has one; samples of them are in news/samples/.
 */
export interface Humor { what: string; beats: string; timing: string; funny: string; fails: string; fits: string }
export const HUMOR: Record<string, Humor> = {
  quiet_exit: {
    what: 'Something embarrassing or alarming gets worse, and instead of saying anything everybody politely moves away.',
    beats: '1 the harmless start, one plain line. 2 it gets a bit worse, and the nearest person moves a little. 3 worse again, more people move, the narrator uses a polite word for it ("They gave him some space"). 4 a wide shot: he is all alone, everybody is pressed against the far wall, and he has not noticed or misunderstands it.',
    timing: 'Eerie or tense music, one small move at a time, never all at once. Slow is fine here, so it is the one joke in the episode that may use a silence.',
    funny: 'Nobody says the obvious thing, and the only one who does not know is the one who causes it.',
    fails: 'People scream, run or point (then it is just panic), or he knows what is wrong.', fits: 'smells, noises, something growing or leaking, somebody doing something disgusting with total calm' },
  cut_off: {
    what: 'The narrator promises that it is fine and is stopped in the middle of the word by the proof that it is not.',
    beats: '1 a claim somebody makes with full confidence. 2 the promise, ending on the short word that is about to be wrong (safe, fine, strong). 3 at once, in the middle of that word, the thing goes wrong with full force. 4 calm again: one tiny true detail about what is left.',
    timing: 'cut: true, no gap at all between the chopped word and the bang. Music stops dead with it. The aftermath is short.',
    funny: 'Reality answers faster than the sentence can end.', fails: 'The danger was never shown, so the bang comes from nowhere; the last word is long or unclear; it blows up a second too late.', fits: 'anything about to break, fall, open, explode or escape after somebody vouched for it' },
  sus_then_normal: {
    what: 'Every single thing we are told is true and sounds like a crime. Then we see what it really is.',
    beats: '1 a dark room, a time of night, a heavy verb ("dragged"). 2 one more detail that makes us sure (wrapped in a blanket, he checks that nobody is watching). 3 the light goes on: what it was, in three words. Then why he is allowed to, in three words.',
    timing: 'Tense music and a heartbeat for 1 and 2. In 3 the light, the music and the voice all turn harmless on the same moment. A real gap between the two short sentences.',
    funny: 'We are the ones with the dirty mind; the man never did anything odd.', fails: 'The narrator lies or hides something unfairly; the harmless answer needs explaining; it becomes sexual or cruel.', fits: 'any normal job or errand that looks wrong at night, in secret, or without its context' },
  narrator_corrected: {
    what: 'The narrator says something flattering, and the person it is about will not let it stand.',
    beats: '1 praise ("He was not scared at all"). 2 the person looks into the camera and shakes their head. 3 the narrator gives in by a little ("a little scared"), still no. 4 the narrator says the embarrassing truth, and only that gets a proud thumbs up.',
    timing: 'Quick back and forth. A close shot for the head shake, the music pauses once, and the corrections come fast.',
    funny: 'The narrator is caught, and the person is proud of the version that makes them look worst.', fails: 'Only one head shake and then nothing comes of it; the correction is not worse than the praise.', fits: 'heroes, experts, officials, anybody the news calls brave, calm or skilled' },
  smash_cut: {
    what: 'The calm description and the insane truth, cut straight against each other.',
    beats: '1 what happened, said plainly. 2 a cosy close shot while the narrator describes it as orderly, chopped at the last word. 3 one second of total chaos: things flying, alarm, everybody screaming. 4 straight back to the same cosy shot as if nothing happened, on to the next polite detail, while one last thing quietly falls over.',
    timing: 'The chaos is one to two seconds, never more. Sound and light change completely on the cut, both ways.',
    funny: 'The narrator sticks to the official version, and we saw it.', fails: 'The chaos is too long, not extreme enough, or the narrator comments on it.', fits: 'events, meetings, openings, races, anything with an official statement' },
  the_witness: {
    what: 'Somebody is questioned with deadly seriousness and answers in the most ridiculous way that still makes sense for them.',
    beats: '1 the serious setting (dim room, "for six hours"). 2 one short question. 3 a close shot of the one who is asked: no answer, one look to the side. 4 the answer, two to five words, where the last word changes everything and the picture takes that word literally.',
    timing: 'Tense music, then none under the look. The look is the one long pause of the episode: one to two seconds, never more. The answer lands on its last word.',
    funny: 'Everybody treats it like a murder case, and the one being asked is cleverer, or far more stubborn, than they should be.', fails: 'The answer is random and could come from anyone; the questioner already looks amused; the look drags on.', fits: 'animals, kids, thieves caught with the thing in their hands, officials who have to explain themselves' },
  dead_silence: {
    what: 'Everybody waits for one big thing. It does not happen, until the moment nobody is there any more.',
    beats: '1 who came and what for, with a big promise in it. 2 nothing: the one who should do it only looks back. 3 time passes (a black card). 4 they give up and leave. 5 the second the door shuts it happens, far bigger than anyone hoped.',
    timing: 'One silence with crickets, one to two seconds: the one long pause of the episode. The door click, then the payoff right after it.',
    funny: 'It could do it all along, and we are the only ones who will ever know.', fails: 'The payoff is small, or somebody is still there to see it.', fits: 'records, experiments, demonstrations, talented animals, machines that "always work"' },
  background_guy: {
    what: 'The narrator and everybody in front talk about one thing while the thing they are looking for, or something much bigger, is in plain sight behind them.',
    beats: '1 a serious search or a proud claim in the foreground. 2 behind them, small but clear, the answer appears and does something calm. 3 zoom in on it, so nobody can miss it; the narrator may admit it in two dry words ("Almost everywhere."). 4 it does something bolder, leaves, or gets away with it, again big in the picture. Nobody ever turns round, or one does, too late.',
    timing: 'It plays while the narrator talks, without a pause. Start wide enough to see both, then punch in on the background for a second. Put the background person in the light and in a gap between the people in front, and let them move while the others stand still.',
    funny: 'We see it and the experts do not, and the more serious they are the better.', fails: 'It is too small, dark or covered to notice on a phone; we only see it if we already know where to look; it has nothing to do with the story.', fits: 'searches, guards, inspectors, rescue crews, security, anybody whose job is to notice' },
  called_it: {
    what: 'One person sensibly says that this will not happen to them. It does, and it stays that way.',
    beats: '1 while something goes wrong for somebody else, they say one plain line ("The farmer said he was not going down there"). 2 one look at us, and the story moves on. Forget it for a while. 3 at the worst moment it happens to exactly them. 4 the last line of the video finds them living with it ("The farmer lives in the cave now").',
    timing: 'The first line is thrown away, never underlined. At least two or three shots lie between it and the payoff.',
    funny: 'The only reasonable person gets the worst of it, and has simply accepted it.', fails: 'It pays off straight away, or the person was never seen before.', fits: 'holes, water, animals, machines, promises, anybody who refuses to help' },
  time_card: {
    what: 'A black card skips the part everybody expected to see, and the next picture tells us how it went.',
    beats: '1 a confident plan or the start of something hard. 2 the card, two to four words ("four hours later"). 3 the result, big and alone in the picture, standing still, worse or stranger than we could have guessed. Nobody explains the way there.',
    timing: 'The card stays about one second, with one click and no music. The picture after it has to be understood at once.',
    funny: 'What we imagine happened in between is better than anything we could show.', fails: 'The picture after the card is what we expected, or the card carries the joke in words.', fits: 'negotiations, repairs, waiting, "this will only take a minute"' },
  build_up: {
    what: 'The same thing again and again, each time bigger, until a tiny one beats them all.',
    beats: '1 small. 2 bigger. 3 absurdly big, all with the same wording and the same picture. 4 the pattern breaks: something tiny that he can not do, or that scares him more than all of it.',
    timing: 'Short lines in the same rhythm, a little faster each time. A small gap only before the fourth.',
    funny: 'We are waiting for something even bigger, and he is beaten by a jar.', fails: 'Only two steps; the steps are not clearly bigger; the last one is just another big one.', fits: 'records, thefts, collections, somebody getting away with more and more' },
  cartoon: {
    what: 'Something physical goes wrong, and the body obeys the laws of an old chase cartoon instead of real ones.',
    beats: '1 we clearly see the danger before they do (the hole, the heavy thing above, the lit fuse): zoom in on it. 2 they walk into it with total confidence. 3 the wait: they hang in the air, look down, look at us. 4 it happens at full force. 5 they are flat, black or dizzy with a completely straight face, and the narrator reports it like a small delay.',
    timing: 'The wait before it lasts about a second, the hit is instant, the straight face after it another half second. The narrator keeps talking calmly over the aftermath.',
    funny: 'They only fall once they have noticed, and it bothers them far less than it should.',
    fails: 'Nothing in the story caused it; it is used for mere surprise; the danger was not shown first; it is the third one in the episode.', fits: 'falls, holes, heavy things, explosions, doors, ladders, balloons, chases, anger that has been held in' },
  own_idea: {
    what: 'A kind of your own that comes out of this story and none of the others covers.',
    beats: '1 make us sure of something with a picture. 2 break it with a picture or two to five words. 3 move on. Example: he tests with a photo whether he is invisible; the camera points at a lamp, and we zoom in on it; "He took a photo of a lamp. He was not in it. So it worked."',
    timing: 'The turn comes as late as possible, on the last word or the last thing we see.', funny: 'Somebody takes completely wrong proof completely seriously.',
    fails: 'You can not say in one sentence what we expected and what we got; it is only a funny face, a dance or an odd object.', fits: 'the strangest true detail of the story, when it deserves more than a line' },
};
export const humorText = (kinds = Object.keys(HUMOR)) => kinds.filter((k) => HUMOR[k]).map((k) => { const h = HUMOR[k]; return `${k}: ${h.what}\n  How it is built: ${h.beats}\n  Timing: ${h.timing}\n  Why it is funny: ${h.funny}\n  How it goes wrong: ${h.fails}\n  Good for: ${h.fits}`; }).join('\n');
