import Link from "next/link";
import s from "./message.module.css";

export default function Introuvable() {
  return (
    <div className={s.message}>
      <h2>Ce spectacle n&apos;est pas au programme</h2>
      <p>L&apos;adresse est peut-être erronée, ou le spectacle a été retiré.</p>
      <Link href="/#programme">Voir le programme</Link>
    </div>
  );
}
