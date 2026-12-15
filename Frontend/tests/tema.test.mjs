// Pruebas del modo oscuro: preferencia, script de <head>, almacén y contraste.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";
import {
  CLAVE_TEMA,
  COLOR_BARRA,
  SCRIPT_TEMA_INICIAL,
  aplicarTema,
  crearAlmacenTema,
  leerPreferencia,
  normalizarPreferencia,
  resolverTema,
} from "../src/lib/tema.js";

/** Documento mínimo: <html> con atributos y estilo, y un meta theme-color. */
function documentoFalso() {
  const atributos = new Map();
  const meta = { content: COLOR_BARRA.claro, setAttribute(_n, v) { this.content = v; } };
  return {
    documentElement: {
      style: {},
      setAttribute: (n, v) => atributos.set(n, v),
      getAttribute: (n) => atributos.get(n) ?? null,
    },
    querySelector: (sel) => (sel.includes("theme-color") ? meta : null),
    meta,
  };
}

function almacenFalso(inicial = {}) {
  const datos = new Map(Object.entries(inicial));
  return {
    getItem: (k) => (datos.has(k) ? datos.get(k) : null),
    setItem: (k, v) => datos.set(k, String(v)),
  };
}

/** Ventana con localStorage, matchMedia controlable y eventos. */
function ventanaFalsa({ guardado, sistemaOscuro = false } = {}) {
  const ventana = new EventTarget();
  const consulta = new EventTarget();
  consulta.matches = sistemaOscuro;
  ventana.matchMedia = () => consulta;
  ventana.localStorage = almacenFalso(guardado ? { [CLAVE_TEMA]: guardado } : {});
  ventana.consulta = consulta;
  return ventana;
}

function correrScript({ guardado, sistemaOscuro = false, sinAlmacen = false } = {}) {
  const document = documentoFalso();
  const contexto = {
    document,
    window: { matchMedia: () => ({ matches: sistemaOscuro }) },
    localStorage: sinAlmacen
      ? { getItem() { throw new Error("bloqueado"); } }
      : almacenFalso(guardado ? { [CLAVE_TEMA]: guardado } : {}),
  };
  vm.runInNewContext(SCRIPT_TEMA_INICIAL, contexto);
  return document;
}

test("normaliza y resuelve la preferencia", () => {
  assert.equal(normalizarPreferencia("oscuro"), "oscuro");
  assert.equal(normalizarPreferencia("rosado"), "claro");
  assert.equal(normalizarPreferencia(null), "claro");
  assert.equal(resolverTema("sistema", true), "oscuro");
  assert.equal(resolverTema("sistema", false), "claro");
  assert.equal(resolverTema("oscuro", false), "oscuro");
  assert.equal(resolverTema("claro", true), "claro");
  assert.equal(leerPreferencia(almacenFalso({ [CLAVE_TEMA]: "sistema" })), "sistema");
  assert.equal(leerPreferencia({ getItem() { throw new Error("x"); } }), "claro");
});

test("aplicarTema marca <html> para los estilos propios, Bootstrap y la barra del sistema", () => {
  const doc = documentoFalso();
  aplicarTema("oscuro", doc);
  assert.equal(doc.documentElement.getAttribute("data-tema"), "oscuro");
  assert.equal(doc.documentElement.getAttribute("data-bs-theme"), "dark");
  assert.equal(doc.documentElement.style.colorScheme, "dark");
  assert.equal(doc.meta.content, COLOR_BARRA.oscuro);

  aplicarTema("claro", doc);
  assert.equal(doc.documentElement.getAttribute("data-tema"), "claro");
  assert.equal(doc.documentElement.getAttribute("data-bs-theme"), "light");
  assert.equal(doc.meta.content, COLOR_BARRA.claro);
});

test("el script de <head> aplica lo mismo que aplicarTema antes de pintar", () => {
  const casos = [
    [{ guardado: "oscuro" }, "oscuro"],
    [{ guardado: "claro", sistemaOscuro: true }, "claro"],
    [{ guardado: "sistema", sistemaOscuro: true }, "oscuro"],
    [{ guardado: "sistema", sistemaOscuro: false }, "claro"],
    [{}, "claro"],
    [{ guardado: "<script>" }, "claro"],
  ];
  for (const [opciones, esperado] of casos) {
    const doc = correrScript(opciones);
    assert.equal(doc.documentElement.getAttribute("data-tema"), esperado, JSON.stringify(opciones));
    assert.equal(
      doc.documentElement.getAttribute("data-bs-theme"),
      esperado === "oscuro" ? "dark" : "light",
    );
    assert.equal(doc.documentElement.style.colorScheme, esperado === "oscuro" ? "dark" : "light");
    assert.equal(doc.meta.content, COLOR_BARRA[esperado]);
  }
  // Sin localStorage (navegación privada estricta) no rompe la página.
  assert.doesNotThrow(() => correrScript({ sinAlmacen: true }));
});

test("el almacén guarda, avisa y sigue al dispositivo con 'sistema'", () => {
  const ventana = ventanaFalsa({ sistemaOscuro: false });
  const almacen = crearAlmacenTema(ventana);
  let avisos = 0;
  const quitar = almacen.suscribir(() => avisos++);

  assert.deepEqual(almacen.obtener(), { preferencia: "claro", tema: "claro" });
  // La misma instantánea mientras nada cambia (requisito de useSyncExternalStore).
  assert.equal(almacen.obtener(), almacen.obtener());

  almacen.guardar("oscuro");
  assert.equal(ventana.localStorage.getItem(CLAVE_TEMA), "oscuro");
  assert.deepEqual(almacen.obtener(), { preferencia: "oscuro", tema: "oscuro" });
  assert.equal(avisos, 1);

  almacen.guardar("sistema");
  assert.equal(almacen.obtener().tema, "claro");
  ventana.consulta.matches = true;
  ventana.consulta.dispatchEvent(new Event("change"));
  assert.deepEqual(almacen.obtener(), { preferencia: "sistema", tema: "oscuro" });

  // Cambio hecho en otra pestaña.
  ventana.localStorage.setItem(CLAVE_TEMA, "claro");
  const evento = new Event("storage");
  evento.key = CLAVE_TEMA;
  ventana.dispatchEvent(evento);
  assert.deepEqual(almacen.obtener(), { preferencia: "claro", tema: "claro" });

  const antes = avisos;
  quitar();
  ventana.consulta.dispatchEvent(new Event("change"));
  assert.equal(avisos, antes, "sin oyentes no se avisa");
});

test("una preferencia inválida se guarda como la de por defecto", () => {
  const ventana = ventanaFalsa();
  const almacen = crearAlmacenTema(ventana);
  almacen.guardar("neón");
  assert.equal(ventana.localStorage.getItem(CLAVE_TEMA), "claro");
});

// ───────── Contraste (WCAG 2.1) ─────────
function luminancia(hex) {
  const limpio = hex.replace("#", "");
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(limpio.slice(i, i + 2), 16) / 255);
  const canal = (c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * canal(r) + 0.7152 * canal(g) + 0.0722 * canal(b);
}
function contraste(a, b) {
  const [l1, l2] = [luminancia(a), luminancia(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}

const cssOscuro = readFileSync(new URL("../app/tema-oscuro.css", import.meta.url), "utf8");
function variable(nombre) {
  const valor = cssOscuro.match(new RegExp(`${nombre}:\\s*(#[0-9a-fA-F]{6})`))?.[1];
  assert.ok(valor, `falta ${nombre} en tema-oscuro.css`);
  return valor;
}

test("la paleta oscura cumple el contraste AA (4.5:1) para texto, y el principal llega a AAA", () => {
  const fondos = ["--surface", "--surface-muted", "--surface-raised", "--surface-hover", "--background"];
  for (const fondo of fondos) {
    assert.ok(contraste(variable("--foreground"), variable(fondo)) >= 7, `texto sobre ${fondo}`);
    for (const texto of ["--muted", "--texto-acento", "--texto-acento-2", "--texto-peligro", "--texto-exito"]) {
      const valor = contraste(variable(texto), variable(fondo));
      assert.ok(valor >= 4.5, `${texto} sobre ${fondo}: ${valor.toFixed(2)}`);
    }
  }
  // Marcador de posición en los campos.
  const placeholder = cssOscuro.match(/::placeholder\s*\{\s*color:\s*(#[0-9a-fA-F]{6})/)?.[1];
  assert.ok(placeholder, "falta el color del placeholder oscuro");
  assert.ok(contraste(placeholder, variable("--surface-raised")) >= 4.5, "placeholder");
});

/** Todas las hojas de estilo propias (src/ y app/). */
function hojasDeEstilo() {
  const recorrer = (carpeta) =>
    readdirSync(new URL(`../${carpeta}`, import.meta.url), { withFileTypes: true }).flatMap((e) =>
      e.isDirectory() ? recorrer(`${carpeta}/${e.name}`) : e.name.endsWith(".css") ? [`${carpeta}/${e.name}`] : [],
    );
  return [...recorrer("app"), ...recorrer("src")];
}

test("los colores de marca con texto blanco encima cumplen AA (4.5:1)", () => {
  const globales = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
  for (const token of ["--brand", "--brand-dark", "--accent", "--danger"]) {
    const valor = globales.match(new RegExp(`${token}:\\s*(#[0-9a-fA-F]{6})`))?.[1];
    assert.ok(valor, `falta ${token} en globals.css`);
    assert.ok(contraste("#ffffff", valor) >= 4.5, `blanco sobre ${token} (${valor})`);
  }
  // Cada regla que pone texto blanco sobre un fondo de color fijo (sólido o degradado).
  for (const hoja of hojasDeEstilo()) {
    const css = readFileSync(new URL(`../${hoja}`, import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    for (const [, selector, cuerpo] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      if (!/(^|;|\s)color:\s*#fff(fff)?\b/i.test(cuerpo)) continue;
      const fondo = cuerpo.match(/background(?:-color)?:\s*([^;]+)/i)?.[1] ?? "";
      for (const hex of fondo.match(/#[0-9a-fA-F]{6}\b/g) ?? []) {
        assert.ok(contraste("#ffffff", hex) >= 4.5, `${hoja} ${selector.trim()}: blanco sobre ${hex}`);
      }
    }
  }
});

test("el modo oscuro está conectado: layout, estilos y Configuración", () => {
  const layout = readFileSync(new URL("../app/layout.tsx", import.meta.url), "utf8");
  assert.match(layout, /import "\.\/tema-oscuro\.css"/);
  assert.match(layout, /SCRIPT_TEMA_INICIAL/);
  assert.match(layout, /suppressHydrationWarning/);
  assert.match(layout, /<TemaDocumento \/>/);

  const secciones = readFileSync(
    new URL("../src/features/configuracion/constants/configuracion.js", import.meta.url),
    "utf8",
  );
  assert.match(secciones, /id: "apariencia"/);
  const general = readFileSync(
    new URL("../src/features/configuracion/components/ConfiguracionGeneral.jsx", import.meta.url),
    "utf8",
  );
  assert.match(general, /apariencia: Apariencia/);
});

test("cada hoja de estilos con colores propios tiene su bloque de modo oscuro", () => {
  const hojas = hojasDeEstilo().filter((h) => h !== "app/tema-oscuro.css");
  assert.ok(hojas.includes("src/features/pedidos/styles/pedidos.css"));
  for (const hoja of hojas) {
    if (hoja === "app/globals.css") continue; // sus reglas oscuras viven en app/tema-oscuro.css
    const css = readFileSync(new URL(`../${hoja}`, import.meta.url), "utf8");
    assert.match(css, /html\[data-tema="oscuro"\]/, hoja);
  }
});
