"use client";

import { useFrame } from "@react-three/fiber";
import { type ReactNode, useLayoutEffect, useMemo, useRef } from "react";
import { AdditiveBlending, ConeGeometry, type Mesh, type Object3D, type SpotLight } from "three";
import { vers } from "./outils";

/** Le plateau : un sol noir, ce qu'on y pose, et la poursuite qui suit la souris. */
export function Plateau({ fixe, hauteur, children }: { fixe: boolean; hauteur: number; children: ReactNode }) {
  return (
    <>
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[80, 60]} />
        <meshStandardMaterial color="#202020" roughness={0.7} />
      </mesh>
      {children}
      <Poursuite fixe={fixe} hauteur={hauteur} />
    </>
  );
}

const SOURCE: [number, number, number] = [3.5, 12.5, 12];
const PORTEE = 22;

/** Le faisceau dans la poussière : il s'efface vers ses bords et vers le sol. */
const FAISCEAU = {
  uniforms: { portee: { value: PORTEE } },
  vertexShader: `
    varying vec3 vNormale;
    varying vec3 vVue;
    varying float vLoin;
    uniform float portee;
    void main() {
      vec4 vue = modelViewMatrix * vec4(position, 1.0);
      vNormale = normalize(normalMatrix * normal);
      vVue = normalize(-vue.xyz);
      vLoin = position.z / portee;
      gl_Position = projectionMatrix * vue;
    }`,
  fragmentShader: `
    varying vec3 vNormale;
    varying vec3 vVue;
    varying float vLoin;
    void main() {
      float bord = pow(abs(dot(normalize(vNormale), normalize(vVue))), 3.0);
      gl_FragColor = vec4(vec3(bord * (1.0 - smoothstep(0.1, 0.95, vLoin)) * 0.2), 1.0);
    }`,
};

/** La poursuite : le projecteur mobile qui suit l'artiste, ici la souris. */
function Poursuite({ fixe, hauteur }: { fixe: boolean; hauteur: number }) {
  const lampe = useRef<SpotLight>(null);
  const cible = useRef<Object3D>(null);
  const rayon = useRef<Mesh>(null);
  const cone = useMemo(
    () => new ConeGeometry(4.6, PORTEE, 64, 1, true).translate(0, -PORTEE / 2, 0).rotateX(-Math.PI / 2),
    [],
  );

  useLayoutEffect(() => {
    if (lampe.current && cible.current) lampe.current.target = cible.current;
  }, []);

  useFrame(({ pointer, clock }, delta) => {
    const c = cible.current;
    if (!c) return;
    const derive = fixe ? 0 : Math.sin(clock.elapsedTime * 0.35) * 1.2;
    c.position.x = vers(c.position.x, pointer.x * 4 + derive, 3, delta, fixe);
    c.position.y = vers(c.position.y, hauteur + pointer.y * 1.4, 3, delta, fixe);
    rayon.current?.lookAt(c.position);
  });

  return (
    <>
      <object3D ref={cible} position={[0, hauteur, -2]} />
      <spotLight
        ref={lampe}
        position={SOURCE}
        angle={0.36}
        penumbra={0.5}
        intensity={1.9}
        decay={0}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0006}
      />
      <mesh ref={rayon} position={SOURCE} geometry={cone} raycast={() => null}>
        <shaderMaterial args={[FAISCEAU]} transparent depthWrite={false} blending={AdditiveBlending} />
      </mesh>
    </>
  );
}
