// Central de domicilios. Solo existe para los super administradores: a cualquier otra persona
// (con o sin sesión) se le responde 404, como si la página no existiera.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { evaluarAccesoCentral } from "../../src/lib/central/seguridadCentral";
import CentralApp from "../../src/features/central/components/CentralApp";

export const metadata: Metadata = {
  title: "Central · DomisRous",
  robots: { index: false, follow: false, nocache: true },
};

export default async function CentralPage() {
  const acceso = await evaluarAccesoCentral();
  if (acceso.estado === "denegado") notFound();

  const inicial =
    acceso.estado === "abierta"
      ? { abierta: true, expira: acceso.central.expira * 1000, maximo: acceso.central.maximo * 1000 }
      : { abierta: false, expira: 0, maximo: 0 };

  return (
    <CentralApp
      inicial={inicial}
      usuarioId={acceso.sesion.id}
      nombre={acceso.sesion.nombre ?? acceso.sesion.correo}
      correo={acceso.sesion.correo}
    />
  );
}
