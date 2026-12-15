"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import { CanvasTexture, ExtrudeGeometry, type Group, Shape, SRGBColorSpace, type Texture } from "three";
import { BLANC, ROUGE } from "@/lib/affiche";
import { type Format, type Imprime, imprimer } from "@/lib/imprimer";
import { vers } from "./outils";

const CINTRES = 13;
const EPAISSEUR = 0.07;

/** Un billet cranté à la pliure. Groupes de faces : 0 le dos, 1 l'imprimé, 2 la tranche. */
function decouper({ largeur, hauteur, pliure, portrait }: Format, taille: number) {
  const pas = taille / largeur;
  const [l, h] = [taille / 2, (hauteur * pas) / 2];
  const cran = 0.24;
  const p = new Shape();
  p.moveTo(-l, -h);
  if (portrait) {
    const y = h - pliure * pas;
    p.lineTo(l, -h);
    p.lineTo(l, y - cran);
    p.absarc(l, y, cran, -Math.PI / 2, Math.PI / 2, true);
    p.lineTo(l, h);
    p.lineTo(-l, h);
    p.lineTo(-l, y + cran);
    p.absarc(-l, y, cran, Math.PI / 2, -Math.PI / 2, true);
  } else {
    const x = pliure * pas - l;
    p.lineTo(x - cran, -h);
    p.absarc(x, -h, cran, Math.PI, 0, true);
    p.lineTo(l, -h);
    p.lineTo(l, h);
    p.lineTo(x + cran, h);
    p.absarc(x, h, cran, 0, Math.PI, true);
    p.lineTo(-l, h);
  }
  p.closePath();
  const billet = new ExtrudeGeometry(p, { depth: EPAISSEUR, bevelEnabled: false, curveSegments: 16 });

  const { position, uv } = billet.attributes;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, position.getX(i) / taille + 0.5, position.getY(i) / (2 * h) + 0.5);
  const faces = billet.groups[0].count;
  billet.clearGroups();
  billet.addGroup(0, faces / 2, 0);
  billet.addGroup(faces / 2, faces / 2, 1);
  billet.addGroup(faces, position.count - faces, 2);
  return billet;
}

type Props = {
  billet: Imprime;
  format: Format;
  /** Largeur du billet, en mètres de scène. */
  taille: number;
  fixe: boolean;
  ouvrir?: () => void;
};

/** Le billet descend des cintres en tournant sur ses fils, puis suit la souris. */
export function Ticket({ billet, format, taille, fixe, ouvrir }: Props) {
  const groupe = useRef<Group>(null);
  const [encre, setEncre] = useState<Texture | null>(null);
  const papier = useMemo(() => decouper(format, taille), [format, taille]);
  const moitie = (format.hauteur / format.largeur) * taille / 2;

  useEffect(() => {
    let texture: Texture | undefined;
    let abandon = false;
    imprimer(billet, format).then((toile) => {
      if (abandon) return;
      texture = new CanvasTexture(toile);
      texture.colorSpace = SRGBColorSpace;
      texture.anisotropy = 8;
      setEncre(texture);
    });
    return () => {
      abandon = true;
      texture?.dispose();
    };
  }, [billet, format]);

  useFrame(({ clock, pointer }, delta) => {
    const g = groupe.current;
    // Rien ne descend avant d'être imprimé.
    if (!g || !encre) return;
    const t = fixe ? 0 : clock.elapsedTime;
    g.position.y = vers(g.position.y, 0, 2.6, delta, fixe);
    g.rotation.y = vers(g.rotation.y, fixe ? 0 : pointer.x * 0.42 + Math.sin(t * 0.6) * 0.07, 2.2, delta, fixe);
    g.rotation.x = vers(g.rotation.x, fixe ? 0 : -pointer.y * 0.16, 3, delta, fixe);
    g.rotation.z = fixe ? 0 : Math.sin(t * 0.8) * 0.008;
  });

  return (
    <group ref={groupe} position-y={fixe ? 0 : CINTRES} rotation-y={fixe ? 0 : -Math.PI * 2}>
      <mesh
        geometry={papier}
        castShadow
        onClick={ouvrir}
        onPointerOver={ouvrir && (() => { document.body.style.cursor = "pointer"; })}
        onPointerOut={ouvrir && (() => { document.body.style.cursor = ""; })}
      >
        <meshStandardMaterial attach="material-0" color={ROUGE} roughness={0.8} />
        {/* Sans reflet, l'encre reste noire sous le projecteur. */}
        <meshLambertMaterial key={encre?.uuid} attach="material-1" color={BLANC} map={encre} />
        <meshStandardMaterial attach="material-2" color={ROUGE} roughness={0.8} />
      </mesh>
      {[-0.36, 0.36].map((x) => (
        <mesh key={x} position={[x * taille, moitie + 7, EPAISSEUR / 2]}>
          <cylinderGeometry args={[0.012, 0.012, 14, 5]} />
          <meshBasicMaterial color="#6a6a6a" />
        </mesh>
      ))}
    </group>
  );
}
