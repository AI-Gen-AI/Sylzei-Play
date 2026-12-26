export type Journey = {
  scene: string;
  hero: "max" | "nova";
  width: number;
  height: number;
  first: string;
  second: string;
  arrival: string;
};

type Options = {capture: boolean; stepTimeout: number};
const sleep = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));

export async function playWalk(frame: HTMLIFrameElement, journey: Journey, {capture, stepTimeout}: Options): Promise<void> {
  const route = `${journey.scene}/${journey.hero}/${journey.width}x${journey.height}`;
  const slug = `${journey.scene}-${journey.hero}-${journey.width}x${journey.height}`;
  const doc = () => frame.contentDocument;
  const scene = () => doc()?.querySelector<HTMLElement>(`[data-scene-id="${journey.scene}"]`);
  const viewport = () => {
    const stage = scene();
    return stage?.closest(".torre-walk-viewport") ?? stage;
  };
  const target = (spot: string) => viewport()?.querySelector<HTMLButtonElement>(`button[data-target][data-spot-id="${spot}"]:not(:disabled)`);
  const arrival = () => doc()?.querySelector<HTMLElement>(".torre-walk-arrival[role=status]");

  async function waitFor<T>(read: () => T | null | undefined | false, moment: string, reason: string, budget = stepTimeout) {
    const deadline = performance.now() + budget;
    do {
      const outcome = read();
      if (outcome) return outcome;
      await sleep(25);
    } while (performance.now() < deadline);
    throw Error(`${route} · ${moment}: ${reason}`);
  }

  async function screenshot(moment: string) {
    if (!capture) return;
    const page = doc()!;
    await Promise.all([
      page.fonts.ready,
      ...Array.from(scene()?.querySelectorAll("img") ?? [], img => img.decode()),
    ]);
    const root = page.documentElement;
    root.setAttribute("data-test-capture", `${slug}-${moment}`);
    await waitFor(() => !root.hasAttribute("data-test-capture"), moment, "Chrome no confirmó la captura");
  }

  async function press(button: HTMLButtonElement, moment: string) {
    button.setAttribute("data-test-user-gesture", "touch-stable:adventure-player");
    // A disconnected node remains a valid acknowledgement target in the local harness.
    await waitFor(() => !button.hasAttribute("data-test-user-gesture"), moment, "Chrome no confirmó el toque");
  }

  // Opening the page includes a cold local compile; a slow start is not a dead end in the game.
  const first = await waitFor(() => target(journey.first), "entrada", `no apareció el destino ${journey.first}`, 30_000);
  if (journey.scene !== "prueba") {
    await waitFor(() => scene()?.querySelector<HTMLImageElement>(`.torre-actor-image[src*="${journey.hero}-explorer"]`),
      "entrada", `no apareció ${journey.hero}`);
  }
  await screenshot("01-entrada");
  await press(first, journey.first);
  const second = await waitFor(() => target(journey.second), journey.first, `sin avance; se esperaba el destino ${journey.second}`);
  await screenshot("02-" + journey.second);
  await press(second, journey.second);
  await waitFor(() => arrival()?.textContent === journey.arrival && !viewport()?.querySelector("button[data-target]"),
    journey.second, `sin avance; se esperaba llegada «${journey.arrival}»`);
  await screenshot("03-llegada");
}
