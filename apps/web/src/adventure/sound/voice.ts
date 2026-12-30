export type Stop = () => void;

/** One voice at a time (AC-136). Text never waits for it: a missing recording is just silence (AC-088). */
export function createVoice<Clip>(load: (url: string) => Promise<Clip>, play: (clip: Clip, ended: () => void) => Stop) {
  let turn = 0, silent = false, current: Stop | null = null;
  function stop() { turn++; current?.(); current = null; }
  function next(urls: readonly (string | undefined)[], mine: number) {
    const [url, ...rest] = urls;
    if (!urls.length || mine !== turn) return;
    if (!url) return next(rest, mine);
    const follow = () => next(rest, mine);
    load(url).then(clip => { if (mine === turn) current = play(clip, follow); }).catch(follow /* Read instead. */);
  }
  /** Las frases de un momento, una detrás de otra. Lo que llegue después corta la cola. */
  function sayAll(urls: readonly (string | undefined)[]) {
    stop();
    if (!silent) next(urls, turn);
  }
  return {
    stop,
    mute(on: boolean) { silent = on; if (on) stop(); },
    sayAll,
    say(url: string | undefined) { sayAll([url]); },
  };
}
