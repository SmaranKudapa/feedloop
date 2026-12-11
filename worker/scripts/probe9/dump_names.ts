// TEMPORARY (branch voice-names-tune only): NAMES and SAY as JSON for the Python probe.
import { NAMES, SAY } from '../../src/story/names.js';
console.log(JSON.stringify({ names: NAMES, say: SAY }));
