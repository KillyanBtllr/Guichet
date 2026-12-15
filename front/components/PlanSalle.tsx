"use client";

import { type KeyboardEvent, useRef, useState } from "react";
import { prix } from "@/lib/format";
import { cle, lettre, nomPlace, type Position, zones } from "@/lib/salle";
import type { SeanceComplete } from "@/lib/types";
import s from "./PlanSalle.module.css";

type Props = {
  seance: SeanceComplete;
  prises: Set<string>;
  choisies: Set<string>;
  complet: boolean;
  basculer: (place: Position) => void;
};

/** Le plan vu du dessus. Une seule place est dans l'ordre de tabulation, les flèches mènent aux autres. */
export function PlanSalle({ seance, prises, choisies, complet, basculer }: Props) {
  const { placesParRang } = seance.lieu;
  const [repere, setRepere] = useState<Position>({ rang: 1, numero: Math.ceil(placesParRang / 2) });
  const plan = useRef<HTMLDivElement>(null);
  const moitie = Math.ceil(placesParRang / 2);

  function deplacer(e: KeyboardEvent) {
    const { rang, numero } = repere;
    const cible = {
      ArrowUp: { rang: rang - 1, numero },
      ArrowDown: { rang: rang + 1, numero },
      ArrowLeft: { rang, numero: numero - 1 },
      ArrowRight: { rang, numero: numero + 1 },
      Home: { rang, numero: 1 },
      End: { rang, numero: placesParRang },
    }[e.key];
    if (!cible) return;
    e.preventDefault();
    plan.current?.querySelector<HTMLButtonElement>(`[data-place="${cle(cible)}"]`)?.focus();
  }

  return (
    <div
      ref={plan}
      className={s.plan}
      role="group"
      aria-label="Plan de la salle. Déplacez-vous avec les flèches, choisissez avec Entrée."
      onKeyDown={deplacer}
      style={{ "--moitie": moitie, "--reste": placesParRang - moitie } as React.CSSProperties}
    >
      <p className={s.scene} aria-hidden="true">Scène</p>
      {zones(seance).map((zone) => (
        <div key={zone.debut} className={s.zone}>
          <p className={s.tarifs}>
            {zone.tarifs.length === 0 && "Pas en vente"}
            {zone.tarifs.map((t) => <span key={t.id}>{t.libelle} <strong>{prix(t.prixCentimes)}</strong></span>)}
          </p>
          {Array.from({ length: zone.fin - zone.debut + 1 }, (_, i) => zone.debut + i).map((rang) => (
            <div key={rang} className={s.rang}>
              <span className={s.lettre} aria-hidden="true">{lettre(rang)}</span>
              {Array.from({ length: placesParRang }, (_, i) => {
                const place = { rang, numero: i + 1 };
                const c = cle(place);
                const choisie = choisies.has(c);
                const prise = prises.has(c) || zone.tarifs.length === 0;
                return (
                  <button
                    key={c}
                    type="button"
                    data-place={c}
                    className={s.place}
                    style={{ gridColumn: i + (i < moitie ? 2 : 3) }}
                    tabIndex={c === cle(repere) ? 0 : -1}
                    aria-pressed={choisie}
                    aria-disabled={prise || (complet && !choisie)}
                    data-prise={prise || undefined}
                    aria-label={`${nomPlace(place)}${prise ? ", prise" : `, ${prix(zone.tarifs[0].prixCentimes)}`}`}
                    onFocus={() => setRepere(place)}
                    onClick={() => !prise && basculer(place)}
                  />
                );
              })}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
