"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useState } from "react";
import { type Imprime, PAYSAGE, PORTRAIT } from "@/lib/imprimer";
import { useVisible, vers } from "./outils";
import { Plateau } from "./Plateau";
import { Rideau } from "./Rideau";
import { Ticket } from "./Ticket";
import s from "./theatre.module.css";

type Props = {
  billet: Imprime;
  ouvert: boolean;
  fixe: boolean;
  pret: () => void;
  /** Appelé tant que le rideau est fermé : le billet peut changer sans être vu. */
  ferme: () => void;
  ouvrir: () => void;
};

/** La scène vue de la salle. Le rideau de CSS, identique, attend dessous que la 3D soit prête. */
export default function SceneRideau({ pret, ...contenu }: Props) {
  const [cadre, visible] = useVisible<HTMLDivElement>();
  const [prete, setPrete] = useState(false);
  return (
    <div ref={cadre} className={s.toile} data-prete={prete} aria-hidden="true">
      <Canvas
        flat
        shadows="percentage"
        dpr={[1, 1.75]}
        camera={{ position: [0, 3.4, 17], fov: 34 }}
        frameloop={!visible ? "never" : contenu.fixe ? "demand" : "always"}
        onCreated={() => {
          setPrete(true);
          pret();
        }}
      >
        <color attach="background" args={["#000"]} />
        <ambientLight intensity={0.5} />
        <directionalLight position={[-4, 7, 14]} intensity={1.4} />
        <Contenu {...contenu} />
      </Canvas>
    </div>
  );
}

function Contenu({ billet, ouvert, fixe, ferme, ouvrir }: Omit<Props, "pret">) {
  const largeur = useThree((etat) => etat.viewport.getCurrentViewport(etat.camera, [0, 3, 2]).width);
  const etroit = largeur < 8;

  useFrame(({ camera, pointer }, delta) => {
    camera.position.x = vers(camera.position.x, pointer.x * 0.9, 2.5, delta, fixe);
    camera.lookAt(0, 0.9, 0);
  });

  return (
    <>
      <Plateau fixe={fixe} hauteur={2.9}>
        <group position={[0, etroit ? 3.45 : 2.95, -1]}>
          <Ticket
            key={billet.slug}
            billet={billet}
            format={etroit ? PORTRAIT : PAYSAGE}
            taille={etroit ? Math.min(3.8, largeur * 0.76) : Math.min(11.6, largeur * 0.78)}
            fixe={fixe}
            ouvrir={ouvrir}
          />
        </group>
      </Plateau>
      <Rideau ouvert={ouvert} largeur={largeur * 1.12} tasse={etroit ? 0.12 : 0.17} fixe={fixe} ferme={ferme} />
    </>
  );
}
