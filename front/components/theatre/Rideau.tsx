"use client";

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import { Color, DoubleSide, Float32BufferAttribute, PlaneGeometry, type Group } from "three";
import { ROUGE } from "@/lib/affiche";
import { vers } from "./outils";

const HAUTEUR = 16;

/** Un pan plissé, du bord extérieur (x = 0) vers le centre, plus sombre au creux des plis. */
function usePan(largeur: number, plis: number) {
  return useMemo(() => {
    const pan = new PlaneGeometry(largeur, HAUTEUR, Math.round(plis * 12), 10);
    const p = pan.attributes.position;
    const rouge = new Color(ROUGE);
    const couleurs: number[] = [];
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) / largeur + 0.5;
      const bas = 0.5 - p.getY(i) / HAUTEUR;
      const pli = Math.sin(u * plis * Math.PI * 2) + 0.35 * Math.sin(u * plis * Math.PI * 4.6 + 1);
      p.setZ(i, pli * (0.2 + 0.14 * bas));
      p.setX(i, u * largeur);
      // Au-delà de 1 : le velours doit rester rouge vif sous un éclairage de salle tamisé.
      const eclat = 0.4 + 1.9 * Math.min(1, Math.max(0, (pli + 1.1) / 2.2)) ** 1.4;
      couleurs.push(rouge.r * eclat, rouge.g * eclat, rouge.b * eclat);
    }
    pan.setAttribute("color", new Float32BufferAttribute(couleurs, 3));
    pan.computeVertexNormals();
    return pan;
  }, [largeur, plis]);
}

type Props = {
  ouvert: boolean;
  largeur: number;
  /** Part du pan encore visible quand le rideau est ouvert : le tissu se tasse sur les côtés. */
  tasse: number;
  fixe: boolean;
  ferme: () => void;
};

export function Rideau({ ouvert, largeur, tasse, fixe, ferme }: Props) {
  const gauche = useRef<Group>(null);
  const droite = useRef<Group>(null);
  const moitie = largeur / 2;
  const pan = usePan(moitie * 1.06, Math.max(6, Math.round(moitie * 1.5)));

  useFrame(({ clock }, delta) => {
    const etendue = ouvert ? tasse : 1;
    // La fermeture est plus vive que l'ouverture, comme au théâtre.
    const vitesse = ouvert ? 2.1 : 6;
    for (const [pan, cote] of [[gauche.current, 1], [droite.current, -1]] as const) {
      if (!pan) continue;
      pan.scale.x = cote * vers(Math.abs(pan.scale.x), etendue, vitesse, delta, fixe);
      if (!fixe) pan.rotation.z = Math.sin(clock.elapsedTime * 0.5 + cote) * 0.0035;
    }
    if (!ouvert && gauche.current && gauche.current.scale.x > 0.97) ferme();
  });

  const velours = <meshStandardMaterial vertexColors roughness={0.9} side={DoubleSide} />;
  return (
    <group position={[0, HAUTEUR / 2 - 0.02, 2]}>
      <group ref={gauche} position={[-moitie, 0, 0]}><mesh geometry={pan}>{velours}</mesh></group>
      <group ref={droite} position={[moitie, 0, 0.3]} scale={[-1, 1, 1]}><mesh geometry={pan}>{velours}</mesh></group>
    </group>
  );
}
