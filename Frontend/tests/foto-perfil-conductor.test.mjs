import assert from "node:assert/strict";
import { test } from "node:test";
import { registerHooks } from "node:module";

registerHooks({
  resolve(especificador, contexto, siguiente) {
    try {
      return siguiente(especificador, contexto);
    } catch (error) {
      if (error?.code !== "ERR_MODULE_NOT_FOUND" || !especificador.startsWith(".")) throw error;
      for (const ext of [".ts", ".js"]) {
        try {
          return siguiente(especificador + ext, contexto);
        } catch {
          // prueba la siguiente extensión
        }
      }
      throw error;
    }
  },
});

const { MAX_BYTES_FOTO_PERFIL, necesitaFotoPerfil, subirFotoPerfil } = await import(
  "../src/features/ofrecer-viajes/utils/fotoPerfilConductor.js"
);
const { ARCHIVOS_VEHICULO } = await import("../src/features/ofrecer-viajes/constants/vehiculos.ts");
const { construirFormDataVehiculo } = await import("../src/features/ofrecer-viajes/validations/vehiculos.ts");

const imagen = (size = 1024, name = "yo.jpg") => new File([new Uint8Array(size)], name, { type: "image/jpeg" });
const respuesta = (status, cuerpo) => new Response(JSON.stringify(cuerpo), { status });

test("foto de perfil: se pide solo si el usuario aún no tiene una", () => {
  assert.equal(necesitaFotoPerfil({ fotoUrl: null }), true);
  assert.equal(necesitaFotoPerfil({ fotoUrl: "  " }), true);
  assert.equal(necesitaFotoPerfil(null), true);
  assert.equal(necesitaFotoPerfil({ fotoUrl: "https://x.supabase.co/perfiles/1/a.jpg" }), false);
});

test("foto de perfil: se reduce y se guarda como foto del usuario", async () => {
  const llamadas = [];
  const reducida = imagen(500, "yo-reducida.jpg");
  const url = await subirFotoPerfil(imagen(), {
    comprimir: async () => reducida,
    fetchImpl: async (ruta, opciones) => {
      llamadas.push({ ruta, opciones });
      return respuesta(200, { fotoUrl: "https://x.supabase.co/perfiles/1/a.jpg" });
    },
  });

  assert.equal(url, "https://x.supabase.co/perfiles/1/a.jpg");
  assert.equal(llamadas.length, 1);
  assert.equal(llamadas[0].ruta, "/api/usuario/foto-perfil");
  assert.equal(llamadas[0].opciones.method, "PUT");
  assert.equal(llamadas[0].opciones.body.get("foto").size, reducida.size);
});

test("foto de perfil: si aún pesa más de 2 MB se reintenta con más compresión", async () => {
  const opcionesUsadas = [];
  const comprimir = async (archivo, opciones) => {
    opcionesUsadas.push(opciones);
    return imagen(opciones ? 1000 : MAX_BYTES_FOTO_PERFIL + 1);
  };
  await subirFotoPerfil(imagen(), {
    comprimir,
    fetchImpl: async () => respuesta(200, { fotoUrl: "https://x/a.jpg" }),
  });
  assert.deepEqual(opcionesUsadas, [undefined, { maxLado: 1024, calidad: 0.6 }]);

  await assert.rejects(
    subirFotoPerfil(imagen(), {
      comprimir: async () => imagen(MAX_BYTES_FOTO_PERFIL + 1),
      fetchImpl: async () => assert.fail("no debe enviarse"),
    }),
    /no puede pesar más de 2 MB/,
  );
});

test("foto de perfil: sin archivo o con error del servidor no se registra el vehículo", async () => {
  await assert.rejects(subirFotoPerfil(null), /obligatoria para conductores/);
  await assert.rejects(
    subirFotoPerfil(imagen(), {
      comprimir: async (a) => a,
      fetchImpl: async () => respuesta(400, { error: "Usa una imagen JPG, PNG o WEBP." }),
    }),
    /Usa una imagen JPG, PNG o WEBP\./,
  );
});

test("vehículo: ya no pide ni reenvía una foto de perfil propia", () => {
  assert.ok(!ARCHIVOS_VEHICULO.some((a) => a.campo === "foto_perfil"));

  const entrada = new FormData();
  for (const [campo, valor] of Object.entries({
    tipo: "Bicicleta electrica", marca: "Xiaomi", modelo: "S1", capacidad: "1",
  })) entrada.set(campo, valor);
  entrada.set("foto_frontal", imagen());
  entrada.set("foto_lateral", imagen());
  entrada.set("foto_perfil", imagen());

  const resultado = construirFormDataVehiculo(entrada, "7");
  assert.equal(resultado.valido, true);
  assert.equal(resultado.datos.has("FotoPerfil"), false);
  assert.equal(resultado.datos.has("FotoFrontal"), true);
});
