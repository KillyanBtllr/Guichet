import Link from "next/link";
import s from "./message.module.css";

export default function Introuvable() {
  return (
    <div className={s.message}>
      <h1>Cette page n&apos;est pas au programme</h1>
      <p>L&apos;adresse est peut-être erronée, ou le spectacle a été retiré.</p>
      <Link href="/#programme" className="bouton">Voir le programme</Link>
    </div>
  );
}
