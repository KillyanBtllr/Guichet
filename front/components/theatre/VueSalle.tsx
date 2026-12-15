"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef } from "react";
import { BoxGeometry, Color, ExtrudeGeometry, type InstancedMesh, Matrix4, Shape, Vector3 } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { BLANC, ROUGE } from "@/lib/affiche";
import { type Imprime, PAYSAGE } from "@/lib/imprimer";
import { cle, type Position } from "@/lib/salle";
import { useVisible, vers } from "./outils";
import { Plateau } from "./Plateau";
import { Ticket } from "./Ticket";
import s from "./theatre.module.css";

type Props = {
  billet: Imprime;
  rangs: number;
  placesParRang: number;
  prises: Set<string>;
  choisies: Set<string>;
  /** La place d'où l'on regarde, ou rien pour une vue d'ensemble. */
  place: Position | null;
  fixe: boolean;
};

const PRISE = "#262626";
const pente = (rang: number) => 0.15 + (rang - 1) * 0.34;

function emplacement({ rang, numero }: Position, placesParRang: number) {
  const x = (numero - (placesParRang + 1) / 2) * 0.74;
  // L'allée centrale écarte les deux moitiés de la salle.
  return new Vector3(x + (numero <= placesParRang / 2 ? -0.4 : 0.4), pente(rang), 4.5 + (rang - 1) * 1.2);
}

/** Un fauteuil de théâtre, vu de dos quand on regarde la scène. */
function fauteuil() {
  const dossier = new Shape();
  dossier.moveTo(-0.3, 0);
  dossier.lineTo(-0.3, 0.62);
  dossier.quadraticCurveTo(-0.3, 0.9, 0, 0.9);
  dossier.quadraticCurveTo(0.3, 0.9, 0.3, 0.62);
  dossier.lineTo(0.3, 0);
  const dos = new ExtrudeGeometry(dossier, { depth: 0.1, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 });
  const assise = new BoxGeometry(0.56, 0.12, 0.5).toNonIndexed().translate(0, 0.36, -0.26);
  return mergeGeometries([dos, assise]).translate(0, 0, 0.3);
}

export default function VueSalle({ billet, place, fixe, rangs, placesParRang, prises, choisies }: Props) {
  const [cadre, visible] = useVisible<HTMLDivElement>();
  return (
    <div ref={cadre} className={s.toile} data-prete="true" aria-hidden="true">
      <Canvas
        flat
        shadows="percentage"
        dpr={[1, 1.75]}
        camera={{ position: [0, pente(rangs) + 6, 4.5 + rangs * 1.2 + 5], fov: 50, near: 0.1 }}
        frameloop={!visible ? "never" : fixe ? "demand" : "always"}
      >
        <color attach="background" args={["#000"]} />
        <ambientLight intensity={0.75} />
        <directionalLight position={[-4, 12, 16]} intensity={1.5} />
        <Plateau fixe={fixe} hauteur={3}>
          <group position={[0, 3.1, -3.5]}>
            <Ticket billet={billet} format={PAYSAGE} taille={9} fixe={fixe} />
          </group>
        </Plateau>
        <Fauteuils rangs={rangs} placesParRang={placesParRang} prises={prises} choisies={choisies} />
        <Regard place={place} rangs={rangs} placesParRang={placesParRang} fixe={fixe} />
      </Canvas>
    </div>
  );
}

function Fauteuils({ rangs, placesParRang, prises, choisies }: Pick<Props, "rangs" | "placesParRang" | "prises" | "choisies">) {
  const sieges = useRef<InstancedMesh>(null);
  const tetes = useRef<InstancedMesh>(null);
  const forme = useMemo(fauteuil, []);
  const total = rangs * placesParRang;

  useLayoutEffect(() => {
    if (!sieges.current || !tetes.current) return;
    const matrice = new Matrix4();
    const couleur = new Color();
    let i = 0;
    let spectateurs = 0;
    for (let rang = 1; rang <= rangs; rang++) {
      for (let numero = 1; numero <= placesParRang; numero++, i++) {
        const position = emplacement({ rang, numero }, placesParRang);
        const c = cle({ rang, numero });
        sieges.current.setMatrixAt(i, matrice.setPosition(position));
        sieges.current.setColorAt(i, couleur.set(choisies.has(c) ? BLANC : prises.has(c) ? PRISE : ROUGE));
        // Une place prise, c'est quelqu'un devant soi.
        if (prises.has(c)) tetes.current.setMatrixAt(spectateurs++, matrice.setPosition(position.setY(position.y + 1.06)));
      }
    }
    tetes.current.count = spectateurs;
    sieges.current.instanceMatrix.needsUpdate = true;
    tetes.current.instanceMatrix.needsUpdate = true;
    if (sieges.current.instanceColor) sieges.current.instanceColor.needsUpdate = true;
  }, [rangs, placesParRang, prises, choisies]);

  return (
    <>
      <instancedMesh ref={sieges} args={[forme, undefined, total]} frustumCulled={false}>
        <meshStandardMaterial roughness={0.8} />
      </instancedMesh>
      <instancedMesh ref={tetes} args={[undefined, undefined, total]} frustumCulled={false}>
        <sphereGeometry args={[0.17, 18, 14]} />
        <meshStandardMaterial color="#3a3a3a" roughness={1} />
      </instancedMesh>
      {Array.from({ length: rangs }, (_, r) => (
        <mesh key={r} position={[0, pente(r + 1) / 2 - 0.02, 4.5 + r * 1.2 + (r === rangs - 1 ? 2 : 0)]}>
          <boxGeometry args={[placesParRang * 0.74 + 6, pente(r + 1), r === rangs - 1 ? 5.2 : 1.2]} />
          <meshStandardMaterial color="#141414" roughness={0.9} />
        </mesh>
      ))}
    </>
  );
}

/** La caméra vole jusqu'à la place choisie, à hauteur d'yeux. */
function Regard({ place, rangs, placesParRang, fixe }: Pick<Props, "place" | "rangs" | "placesParRang" | "fixe">) {
  const vise = useRef(new Vector3(0, 1, 0));
  useFrame(({ camera, pointer }, delta) => {
    const assis = place && emplacement(place, placesParRang);
    const but = assis
      ? new Vector3(assis.x, assis.y + 1.16, assis.z + 0.1)
      : new Vector3(0, pente(rangs) + 6, 4.5 + rangs * 1.2 + 5);
    const regard = assis ? new Vector3(pointer.x * 2.5, 2.7 + pointer.y, -2.5) : new Vector3(pointer.x * 1.5, 0.6, 3);
    for (const axe of ["x", "y", "z"] as const) {
      camera.position[axe] = vers(camera.position[axe], but[axe], 2.6, delta, fixe);
      vise.current[axe] = vers(vise.current[axe], regard[axe], 2.6, delta, fixe);
    }
    camera.lookAt(vise.current);
  });
  return null;
}
