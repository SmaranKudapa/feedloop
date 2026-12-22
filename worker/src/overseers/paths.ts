/** What the overseers' code fixes may touch. Their own code, the workflow and its scripts, keys, accounts and the database are out of reach. */
export const MAY = /^(worker\/src\/|vault\/)/;
export const NEVER = /^worker\/src\/(overseers\/|platforms\/|db\.ts|config\.ts|formats\/(sandbox-child|generated)\.ts)/;
/** Files that can change what a video looks like. */
export const DRAWS = /^worker\/src\/((render|formats|data|math|story)\/|(brand|families)\.ts)/;
export const MAX_FILES = 25, MAX_LINES = 900;
export const offLimits = (files: string[]) => files.filter((f) => !MAY.test(f) || NEVER.test(f));

/** How the jobs of worker.yml tell the worker what they did: a label and a comment that starts with MARK, on the pull request. */
export const REFUSED = 'overseer-refused', UNDONE = 'overseer-undone', NOT_UNDONE = 'overseer-undo-failed', MARK = '<!-- merge-overseer -->';
export const BOT = 'github-actions[bot]';
