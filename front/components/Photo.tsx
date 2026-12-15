import Image from "next/image";
import { photo } from "@/lib/photos";
import type { Genre } from "@/lib/types";

/** La photo remplit son parent. Le titre est toujours écrit à côté : elle n'a pas besoin d'être décrite. */
export function Photo({ slug, genre, prioritaire }: { slug: string; genre: Genre; prioritaire?: boolean }) {
  return (
    <Image
      src={photo(slug, genre)}
      alt=""
      fill
      unoptimized
      preload={prioritaire}
      style={{ objectFit: "cover" }}
    />
  );
}
