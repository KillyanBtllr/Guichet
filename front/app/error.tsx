"use client";

import { useEffect } from "react";
import s from "./message.module.css";

export default function Erreur({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <div className={s.message}>
      <h2>Le programme ne répond pas</h2>
      <p>Le catalogue est momentanément injoignable. Réessayez dans quelques secondes.</p>
      <button type="button" onClick={() => retry()}>Réessayer</button>
    </div>
  );
}
