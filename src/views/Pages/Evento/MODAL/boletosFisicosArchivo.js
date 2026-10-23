import * as XLSX from "xlsx";

/* Lee el archivo de boletos fisicos de un evento. Acepta dos formatos:

   1. "pagina": tabla con encabezados "Codigo de barras" / "Seccion" / "Fila/Asiento" (mismo parseo
      tolerante que QrViewer.js). Si ademas trae columnas "Reservado a" o "Impreso como", tambien se leen.
      Un campo cuya columna no esta en el archivo NO se manda (asi al actualizar no se borra).

   2. "lista": la "Lista de codigos de barras" que exporta el programa de impresion: titulo, leyenda
      ("(r *) = Reserva impresa", "(es1) = impreso como CORTESIA", ...), una linea por seccion
      ("GENERAL [GENERAL]") y debajo: codigo | asiento | (estado) | a quien se reservo.
      Solo sirve para actualizar como se imprimio y a quien se reservo (no crea boletos). */

export const canon = (s) => String(s || "")
  .toLowerCase()
  .trim()
  .normalize("NFD")
  .replace(/\p{Diacritic}/gu, "")
  .replace(/\s+/g, " ")
  .replace(/[\s/]+/g, " ");

const keyMatch = (obj, keys) => {
  const map = Object.keys(obj).reduce((acc, k) => {
    acc[canon(k)] = obj[k];
    return acc;
  }, {});
  for (const k of keys) {
    const ck = canon(k);
    if (Object.prototype.hasOwnProperty.call(map, ck)) return map[ck];
  }
  return undefined;
};

const CODE_KEYS = ["codigo de barras", "codigodebarras", "codigo_barras", "codigo barras", "codigo", "barcode", "codigo qr", "codigoqr", "qr"];
const SECCION_KEYS = ["seccion", "section", "seccion/sala"];
const ASIENTO_KEYS = ["fila/asiento", "fila", "asiento", "fila_asiento", "row", "seat"];
const RESERVADO_KEYS = ["reservado a", "reservado", "reserva", "reservada a", "a nombre de", "nombre", "titular", "cliente"];
const IMPRESO_KEYS = ["impreso como", "impresion", "impreso", "estado impresion", "estado de impresion"];

// Codigos largos llegan como numero desde Excel: sin notacion cientifica ni separadores
export const texto = (v) => {
  if (typeof v === "number") return Number.isInteger(v) ? v.toLocaleString("fullwide", { useGrouping: false }) : String(v);
  return String(v ?? "").trim();
};

const tieneColumna = (encabezados, keys) => encabezados.some((h) => keys.map(canon).includes(canon(h)));

const leerFormatoPagina = (ws) => {
  const rows = XLSX.utils.sheet_to_json(ws, { defval: "" });
  if (!rows.length) return null;
  const encabezados = Object.keys(rows[0]);
  if (!tieneColumna(encabezados, CODE_KEYS) || !tieneColumna(encabezados, SECCION_KEYS)) return null;
  const columnas = { reservado: tieneColumna(encabezados, RESERVADO_KEYS), impreso: tieneColumna(encabezados, IMPRESO_KEYS) };
  const filas = rows
    .map((r) => {
      const fila = {
        codigo_barras: texto(keyMatch(r, CODE_KEYS)),
        seccion: texto(keyMatch(r, SECCION_KEYS)),
        fila_asiento: texto(keyMatch(r, ASIENTO_KEYS)),
      };
      if (columnas.reservado) fila.reservado_a = texto(keyMatch(r, RESERVADO_KEYS));
      if (columnas.impreso) fila.impreso_como = texto(keyMatch(r, IMPRESO_KEYS));
      return fila;
    })
    .filter((r) => r.codigo_barras && r.seccion);
  return { formato: "pagina", filas, columnas };
};

// "(r es1)" con la leyenda del archivo -> "Reserva impresa como CORTESIA"
export const traducirEstado = (codigo, leyenda) => {
  const c = String(codigo || "").trim().toLowerCase().replace(/\s+/g, " ");
  if (!c) return "";
  if (leyenda[c]) return leyenda[c];
  const [prefijo, ...resto] = c.split(" ");
  if (resto.length) {
    const base = leyenda[`${prefijo} *`];
    const detalle = leyenda[resto.join(" ")];
    if (base && detalle) return `${base} ${detalle.replace(/^impreso\s+/i, "")}`;
    if (base) return `${base} (${resto.join(" ")})`;
  }
  return `(${codigo})`;
};

const leerListaCodigos = (ws) => {
  const aoa = XLSX.utils.sheet_to_json(ws, { header: 1, defval: "", raw: true });
  const leyenda = {};
  let seccion = "";
  let vioLeyenda = false;
  let evento = "";
  const filas = [];
  for (const crudas of aoa) {
    const celdas = crudas.map(texto);
    const primera = celdas[0] || "";
    const soloPrimera = !celdas.slice(1).some(Boolean);
    const ley = primera.match(/^\((.+?)\)\s*=\s*(.+)$/);
    if (ley && soloPrimera) {
      leyenda[ley[1].trim().toLowerCase().replace(/\s+/g, " ")] = ley[2].trim();
      vioLeyenda = true;
      continue;
    }
    const iEstado = celdas.findIndex((x, i) => i > 0 && /^\(.*\)$/.test(x));
    if (primera && iEstado > 0 && /^[A-Za-z0-9-]{3,64}$/.test(primera)) {
      filas.push({
        codigo_barras: primera,
        seccion_referencia: seccion,
        asiento_archivo: celdas.slice(1, iEstado).filter(Boolean).join(" "),
        impreso_como: traducirEstado(celdas[iEstado].slice(1, -1), leyenda),
        reservado_a: celdas.slice(iEstado + 1).filter(Boolean).join(" "),
      });
      continue;
    }
    if (!primera || !soloPrimera) continue;
    if (/^evento\s*:/i.test(primera)) { evento = primera.replace(/^evento\s*:\s*/i, ""); continue; }
    if (/^leyenda$/i.test(primera)) { vioLeyenda = true; continue; }
    // Linea de seccion: despues de la leyenda o con corchetes ("GENERAL [GENERAL]")
    if (vioLeyenda || /\[.*\]/.test(primera)) seccion = primera;
  }
  return { formato: "lista", filas, columnas: { reservado: true, impreso: true }, evento };
};

export const leerArchivoBoletos = (wb) => {
  const ws = wb.Sheets[wb.SheetNames[0]];
  if (!ws) return { formato: null, filas: [], columnas: {} };
  const pagina = leerFormatoPagina(ws);
  if (pagina && pagina.filas.length) return pagina;
  const lista = leerListaCodigos(ws);
  if (lista.filas.length) return lista;
  return { formato: null, filas: [], columnas: {} };
};

// Lo que se manda al servidor (sin los datos que solo se muestran en pantalla)
export const filasParaEnviar = (filas) => filas.map(({ asiento_archivo, ...f }) => f);
