"use client";

// Pantalla de bienvenida breve con la marca mientras carga la aplicación.
import { useEffect, useState } from "react";
import Marca from "./Marca";
import MotoIcon from "./MotoIcon";
import styles from "./LoadingScreen.module.css";

/** Tiempo que se mantiene visible después de cargar la página. */
const DISPLAY_AFTER_LOAD_MS = 700;
/** Duración del desvanecimiento final. */
const SALIDA_MS = 300;

export default function LoadingScreen() {
  const [fase, setFase] = useState<"visible" | "saliendo" | "oculta">("visible");

  useEffect(() => {
    let temporizador: ReturnType<typeof setTimeout> | undefined;

    const ocultar = () => {
      temporizador = setTimeout(() => {
        setFase("saliendo");
        temporizador = setTimeout(() => setFase("oculta"), SALIDA_MS);
      }, DISPLAY_AFTER_LOAD_MS);
    };

    if (document.readyState === "complete") {
      ocultar();
    } else {
      window.addEventListener("load", ocultar, { once: true });
    }

    return () => {
      window.removeEventListener("load", ocultar);
      if (temporizador) clearTimeout(temporizador);
    };
  }, []);

  if (fase === "oculta") return null;

  return (
    <div className={`${styles.screen} ${fase === "saliendo" ? styles.saliendo : ""}`} role="status" aria-label="Cargando DomisRous">
      <div className={styles.contenido}>
        <Marca tamano={72} conTexto={false} className={styles.logo} />
        <p className={styles.nombre}>
          Domis<span>Rous</span>
        </p>
        <p className={styles.lema}>Domicilios de barrio a barrio</p>
        <div className={styles.pista} aria-hidden="true">
          <span className={styles.moto}>
            <MotoIcon size={34} />
          </span>
        </div>
      </div>
    </div>
  );
}
