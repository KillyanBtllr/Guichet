import type { Metadata } from "next";
import { Retrouver } from "@/components/Retrouver";

export const metadata: Metadata = {
  title: "Ma réservation",
  description: "Retrouvez votre billet avec votre code de réservation.",
};

export default function PageReservations() {
  return <Retrouver />;
}
