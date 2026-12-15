"use client";

import { useEffect } from "react";
import s from "./message.module.css";

export default function Erreur({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <div className={s.message}>
      <h1>Le guichet ne répond pas</h1>
      <p>Cette page est momentanément indisponible. Réessayez dans quelques secondes.</p>
      <button type="button" className="bouton" onClick={() => retry()}>Réessayer</button>
    </div>
  );
}
