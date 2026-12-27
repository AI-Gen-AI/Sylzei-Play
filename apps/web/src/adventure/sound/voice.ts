export type Stop = () => void;

/** One voice at a time (AC-136). Text never waits for it: a missing recording is just silence (AC-088). */
export function createVoice<Clip>(load: (url: string) => Promise<Clip>, play: (clip: Clip) => Stop) {
  let turn = 0, silent = false, current: Stop | null = null;
  function stop() { turn++; current?.(); current = null; }
  return {
    stop,
    mute(on: boolean) { silent = on; if (on) stop(); },
    say(url: string | undefined) {
      stop();
      if (silent || !url) return;
      const mine = turn;
      load(url).then(clip => { if (mine === turn) current = play(clip); }).catch(() => { /* Read instead. */ });
    },
  };
}
