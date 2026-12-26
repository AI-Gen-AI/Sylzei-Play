import type { ZodIssue } from "zod";
// Mantener aislado este corte del índice público del paquete, compartido con otros carriles.
import { ZonePackSchema, type ZonePack } from "../../../../packages/content-schemas/src/zone.schema";

type ZoneLoader = () => Promise<unknown>;
export class ZoneLoadError extends Error {
  constructor(readonly zoneId: string, message: string, readonly issues: readonly ZodIssue[] = [], cause?: unknown) {
    super(`Zona ${zoneId}: ${message}`, { cause });
    this.name = "ZoneLoadError";
  }
}

/** Cada entrada apunta a un módulo distinto. Enumerar el catálogo nunca abre sus datos. */
export function createZoneRegistry(entries: Readonly<Record<string, ZoneLoader>>) {
  const loaders = new Map(Object.entries(entries));
  const ids = Object.freeze([...loaders.keys()]);
  const pending = new Map<string, Promise<ZonePack>>();

  async function read(id: string, loader: ZoneLoader): Promise<ZonePack> {
    let raw: unknown;
    try {
      raw = await loader();
    } catch (cause) {
      throw new ZoneLoadError(id, "no se pudieron leer los datos.", [], cause);
    }
    const checked = ZonePackSchema.safeParse(raw);
    if (!checked.success) {
      const { issues } = checked.error;
      throw new ZoneLoadError(id, issues.map(({ path, message }) => `${path.join(".") || "archivo"}: ${message}`).join("; "), issues);
    }
    if (checked.data.id !== id) {
      const message = "El identificador no coincide con el registro.";
      throw new ZoneLoadError(id, `id: ${message}`, [{ code: "custom", path: ["id"], message }]);
    }
    return checked.data;
  }

  return {
    ids,
    load(id: string): Promise<ZonePack> {
      const loader = loaders.get(id);
      if (!loader) return Promise.reject(new ZoneLoadError(id, "no está en el registro."));
      const cached = pending.get(id);
      if (cached) return cached;
      const request = read(id, loader).catch((error: unknown) => {
        pending.delete(id);
        throw error;
      });
      pending.set(id, request);
      return request;
    },
  };
}

export const zones = createZoneRegistry({
  torre: () => import("./torre.pack").then(({ default: data }) => data),
});
