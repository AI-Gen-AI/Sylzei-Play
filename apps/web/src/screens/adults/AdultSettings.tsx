import { useId, useState } from "react";
import { readDevicePreference, writeDevicePreference, type DevicePreference } from "../../storage/device-preferences.js";

const SWITCHES = [
  { preference: "audioMuted", label: "Silenciar el sonido" },
  { preference: "reducedMotion", label: "Menos movimiento" },
] as const;

/**
 * Device settings of the adult area. WBS 3.4.1.02: they belong to this device,
 * not to a partida, and nothing about the adult is stored.
 */
export function AdultSettings() {
  const id = useId();
  const [values, setValues] = useState<Record<DevicePreference, boolean>>(() => ({
    audioMuted: readDevicePreference("audioMuted"),
    reducedMotion: readDevicePreference("reducedMotion"),
  }));

  return <>
    <section className="adult-settings" aria-labelledby={`${id}-settings`}>
      <h3 id={`${id}-settings`}>Sonido y movimiento</h3>
      {SWITCHES.map(({ preference, label }) => (
        <div className="adult-settings__row" key={preference}>
          <input
            id={`${id}-${preference}`}
            type="checkbox"
            checked={values[preference]}
            onChange={event => {
              const next = event.currentTarget.checked;
              writeDevicePreference(preference, next);
              setValues(current => ({ ...current, [preference]: next }));
            }}
          />
          <label htmlFor={`${id}-${preference}`}>{label}</label>
        </div>
      ))}
      <p className="adult-settings__note">Se guardan en este aparato, no en la partida.</p>
    </section>
    <section className="adult-settings" aria-labelledby={`${id}-credits`}>
      <h3 id={`${id}-credits`}>Créditos de voces</h3>
      <p>Voces pendientes de acreditar.</p>
    </section>
  </>;
}
