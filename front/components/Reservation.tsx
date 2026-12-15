"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { reserver } from "@/lib/actions";
import { dateEnParts, prix } from "@/lib/format";
import { cle, nomPlace, PLACES_MAX, type Position, tarifsDuRang } from "@/lib/salle";
import type { SeanceComplete } from "@/lib/types";
import { PlanSalle } from "./PlanSalle";
import { SansWebGL } from "./theatre/SansWebGL";
import s from "./Reservation.module.css";

const VueSalle = dynamic(() => import("./theatre/VueSalle"), { ssr: false });

type Choix = Position & { tarifId: string };
type Props = { seance: SeanceComplete; placesPrises: Position[]; paiementEnLigne: boolean };

export function Reservation({ seance, placesPrises, paiementEnLigne }: Props) {
  const router = useRouter();
  const fixe = useReducedMotion() ?? false;
  const { lieu, tarifs, evenement } = seance;

  const [demandees, setDemandees] = useState<Choix[]>([]);
  const [nom, setNom] = useState("");
  const [email, setEmail] = useState("");
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, demarrer] = useTransition();

  const prises = useMemo(() => new Set(placesPrises.map(cle)), [placesPrises]);
  // Une place prise par quelqu'un d'autre entre-temps quitte la sélection.
  const choix = useMemo(() => demandees.filter((c) => !prises.has(cle(c))), [demandees, prises]);
  const choisies = useMemo(() => new Set(choix.map(cle)), [choix]);
  const complet = choix.length === PLACES_MAX;
  const tarif = (c: Choix) => tarifs.find((t) => t.id === c.tarifId)!;
  const total = choix.reduce((somme, c) => somme + tarif(c).prixCentimes, 0);
  const billet = useMemo(
    () => ({
      ...dateEnParts(seance.debut),
      slug: evenement.slug,
      genre: evenement.genre,
      titre: evenement.titre,
      artiste: evenement.artiste,
      lieu: `${lieu.nom}, ${lieu.ville}`,
      prix: null,
    }),
    [seance.debut, evenement, lieu],
  );

  // Next.js garde la page en mémoire quand on la quitte. Au retour, la sélection repart de zéro
  // et les places sont relues : elles ont pu être vendues, y compris à soi-même.
  const dejaVue = useRef(false);
  useEffect(() => {
    if (dejaVue.current) router.refresh();
    dejaVue.current = true;
    return () => {
      setDemandees([]);
      setErreur(null);
    };
  }, [router]);

  function basculer({ rang, numero }: Position) {
    setErreur(null);
    if (choisies.has(cle({ rang, numero }))) {
      setDemandees(choix.filter((c) => cle(c) !== cle({ rang, numero })));
    } else if (!complet) {
      setDemandees([...choix, { rang, numero, tarifId: tarifsDuRang(tarifs, rang)[0].id }]);
    }
  }

  function envoyer(e: FormEvent) {
    e.preventDefault();
    setErreur(null);
    demarrer(async () => {
      const resultat = await reserver({ seanceId: seance.id, nom, email, places: choix });
      if ("code" in resultat) router.push(`/reservations/${resultat.code}`);
      else setErreur(resultat.erreur);
    });
  }

  const derniere = choix.at(-1) ?? null;
  const pluriel = choix.length > 1 ? "s" : "";

  return (
    <div className={s.reservation}>
      <div className={s.vue}>
        <SansWebGL>
          <VueSalle
            billet={billet}
            rangs={lieu.rangs}
            placesParRang={lieu.placesParRang}
            prises={prises}
            choisies={choisies}
            place={derniere}
            fixe={fixe}
          />
        </SansWebGL>
        <p className={s.legendeVue}>{derniere ? `La scène vue de la place ${nomPlace(derniere)}` : lieu.nom}</p>
      </div>

      <div className={s.panneau}>
        <PlanSalle seance={seance} prises={prises} choisies={choisies} complet={complet} basculer={basculer} />
        <ul className={s.legende}>
          <li>Libre</li>
          <li data-etat="prise">Prise</li>
          <li data-etat="choisie">Votre choix</li>
        </ul>

        <p role="status" className={s.consigne}>
          {choix.length === 0 && "Choisissez vos places sur le plan : la salle vous montre ce que vous verrez."}
          {complet && `Vous avez choisi ${PLACES_MAX} places, le maximum par réservation.`}
        </p>
        {erreur && <p role="alert" className={s.erreur}>{erreur}</p>}

        {choix.length > 0 && (
          <motion.form
            className={s.formulaire}
            onSubmit={envoyer}
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <ul className={s.places}>
              <AnimatePresence initial={false}>
                {choix.map((c) => {
                  const possibles = tarifsDuRang(tarifs, c.rang);
                  return (
                    <motion.li
                      key={cle(c)}
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                    >
                      <div className={s.place}>
                        <strong>{nomPlace(c)}</strong>
                        {possibles.length > 1 ? (
                          <select
                            aria-label={`Tarif de la place ${nomPlace(c)}`}
                            value={c.tarifId}
                            onChange={(e) =>
                              setDemandees(choix.map((d) => (d === c ? { ...c, tarifId: e.target.value } : d)))
                            }
                          >
                            {possibles.map((t) => <option key={t.id} value={t.id}>{t.libelle}</option>)}
                          </select>
                        ) : (
                          <span>{possibles[0].libelle}</span>
                        )}
                        <span className={s.prix}>{prix(tarif(c).prixCentimes)}</span>
                        <button type="button" onClick={() => basculer(c)} aria-label={`Retirer la place ${nomPlace(c)}`}>
                          Retirer
                        </button>
                      </div>
                    </motion.li>
                  );
                })}
              </AnimatePresence>
            </ul>

            <div className={s.champs}>
              <label>
                Nom
                <input value={nom} onChange={(e) => setNom(e.target.value)} required maxLength={120} autoComplete="name" />
              </label>
              <label>
                Email
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  maxLength={200}
                  autoComplete="email"
                  aria-describedby="usage-email"
                />
              </label>
              <p id="usage-email">Votre billet est envoyé à cette adresse. Elle sert aussi à confirmer une annulation.</p>
            </div>

            <div className={s.valider}>
              <p>
                <strong>{prix(total)}</strong>
                {paiementEnLigne && total > 0 ? "à payer par carte à l'étape suivante" : "à régler sur place"}
              </p>
              <button type="submit" className="bouton" disabled={enCours}>
                {enCours ? "Réservation en cours" : `Réserver ${choix.length} place${pluriel}`}
              </button>
            </div>
          </motion.form>
        )}
      </div>
    </div>
  );
}
