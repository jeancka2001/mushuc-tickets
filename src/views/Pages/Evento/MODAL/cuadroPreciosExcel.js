import JSZip from "jszip";
import FileSaver from "file-saver";
import { AYUDA_MARCA } from "ayuda/marcaAyuda";
import { TIPOS_PRECIO_CUADRO, VISTAS_CUADRO, bloquesCuadro, conceptosCuadro, coloresMarca } from "./cuadroPrecios";
import { nombreSeguro } from "./boletosFisicosDescarga";

/* Excel del cuadro de precios (Evento > Cuadro de precios > Descargar Excel), con colores, en tres hojas:
     1. la vista elegida (por localidad o por metodo de pago): una tabla por bloque, con su barra de titulo
     2. la otra vista
     3. "Datos": una fila por localidad y metodo, con filtros, para ordenar, filtrar o sumar
   Lleva lo que se ve en pantalla (metodos y tipo de precio elegidos, aunque no esten guardados). Los valores van como
   numeros con formato de dinero y de %. La libreria xlsx del proyecto no escribe colores: el archivo se arma aqui
   (SpreadsheetML) y se comprime con jszip. */

export const MIME_XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const NOTA_PCT = "Los % del IVA, Servicio Em. y comisión adicional son sobre el subtotal; la comisión del método es sobre subtotal + IVA. No incluye descuentos ni cortesías.";

const nombreEvento = (evento, codigo) => evento?.nombreConcierto || evento?.nombre || codigo || "evento";
const textoTipoPrecio = (clave) => (TIPOS_PRECIO_CUADRO.find((t) => t.clave === clave) || TIPOS_PRECIO_CUADRO[0]).texto;
const textoVista = (clave) => (VISTAS_CUADRO.find((v) => v.clave === clave) || VISTAS_CUADRO[0]).texto;
const fecha = (d) => d.toLocaleString("es-EC", { dateStyle: "short", timeStyle: "short" });

/* ---------- contenido (sin formato de archivo, para poder probarlo) ----------
   Una hoja: { nombre, anchos[], filas: [{ alto?, celdas: [{ v, e }] }], unir: ["A1:K1"], filtro?, fijarFila1? }
   e = estilo: { fondo, color, negrita, cursiva, tam, formato: "dinero"|"pct", alinear, borde, ajustar } */

const GRIS = "#667085";
const BORDE = true;

// Columnas de valores: cada concepto con su valor y, si tiene, su %
const columnasValores = (conceptos) => conceptos.flatMap((c) => (c.pct ? [{ c, pct: false }, { c, pct: true }] : [{ c, pct: false }]));

const estiloEncabezado = (col, marca) => (col.c.total
  ? { fondo: marca.acento, color: marca.tinta, negrita: true, alinear: "center", borde: BORDE, ajustar: true }
  : { fondo: col.c.color, color: col.c.tinta, negrita: true, alinear: "center", borde: BORDE, ajustar: true, tam: col.pct ? 9 : undefined });

const celdaValor = (col, fila, marca) => {
  if (col.c.total) return { v: fila.total, e: { fondo: marca.totalSuave, color: marca.tinta, negrita: true, formato: "dinero", alinear: "right", borde: BORDE } };
  if (col.pct) return { v: (Number(fila[col.c.pct]) || 0) / 100, e: { fondo: col.c.suave, color: GRIS, cursiva: true, tam: 9, formato: "pct", alinear: "right", borde: BORDE } };
  return { v: Number(fila[col.c.clave]) || 0, e: { fondo: col.c.suave, formato: "dinero", alinear: "right", borde: BORDE } };
};

const letra = (n) => { // 0 -> A, 25 -> Z, 26 -> AA
  let s = "";
  for (let i = n + 1; i > 0; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + ((i - 1) % 26)) + s;
  return s;
};

function hojaDeBloques({ vista, cuadro, conceptos, marca, cabecera }) {
  const cols = columnasValores(conceptos);
  const bloques = bloquesCuadro(cuadro, vista);
  const notaFila = (f) => [f.nota, f.sin_servicio ? "sin Servicio Em." : ""].filter(Boolean).join(" · ");
  const conNota = bloques.some((b) => b.filas.some((f) => notaFila(f)));
  const ancho = 1 + cols.length + (conNota ? 1 : 0);
  const ultima = letra(ancho - 1);
  const filas = [];
  const unir = [];
  const fila = (celdas, alto) => { filas.push({ celdas, alto }); return filas.length; };
  const titulo = (texto, e, alto) => { const n = fila([{ v: texto, e }, ...Array.from({ length: ancho - 1 }, () => ({ v: null, e }))], alto); unir.push(`A${n}:${ultima}${n}`); };

  titulo(cabecera.titulo, { fondo: marca.tinta, color: "#ffffff", negrita: true, tam: 14 }, 26);
  titulo(cabecera.detalle, { color: GRIS, cursiva: true }, 18);
  fila([]);
  bloques.forEach((b) => {
    titulo([b.titulo, ...b.notas].join("   ·   "), { fondo: marca.tinta, color: "#ffffff", negrita: true, tam: 12 }, 22);
    fila([
      { v: b.columna, e: { fondo: "#eef0f4", color: "#1d2939", negrita: true, borde: BORDE } },
      ...cols.map((col) => ({ v: col.pct ? "%" : col.c.titulo, e: estiloEncabezado(col, marca) })),
      ...(conNota ? [{ v: "Nota", e: { fondo: "#eef0f4", color: "#1d2939", negrita: true, borde: BORDE } }] : []),
    ], 30);
    b.filas.forEach((f) => fila([
      { v: f.etiqueta, e: { negrita: true, color: "#1d2939", borde: BORDE } },
      ...cols.map((col) => celdaValor(col, f, marca)),
      ...(conNota ? [{ v: notaFila(f), e: { color: GRIS, cursiva: true, tam: 9, borde: BORDE } }] : []),
    ], 18));
    fila([]);
  });
  titulo(NOTA_PCT, { color: GRIS, cursiva: true, tam: 9, ajustar: true }, 28);
  return {
    nombre: textoVista(vista),
    anchos: [24, ...cols.map((col) => (col.pct ? 8 : 13)), ...(conNota ? [30] : [])],
    filas,
    unir,
  };
}

function hojaDatos({ cuadro, conceptos, marca }) {
  const cols = columnasValores(conceptos);
  const conNota = cuadro.localidades.some((l) => l.usa_normal || l.filas.some((f) => f.sin_servicio));
  const cab = { fondo: marca.tinta, color: "#ffffff", negrita: true, alinear: "center", borde: BORDE, ajustar: true };
  const filas = [{
    alto: 30,
    celdas: [
      { v: "Localidad", e: cab },
      { v: "Método de pago", e: cab },
      ...cols.map((col) => ({ v: col.pct ? `${col.c.titulo} %` : col.c.titulo, e: cab })),
      ...(conNota ? [{ v: "Nota", e: cab }] : []),
    ],
  }];
  cuadro.localidades.forEach((l) => l.filas.forEach((f) => filas.push({
    celdas: [
      { v: l.nombre, e: { borde: BORDE } },
      { v: f.nombre, e: { borde: BORDE } },
      ...cols.map((col) => celdaValor(col, f, marca)),
      ...(conNota ? [{
        v: [l.usa_normal ? "Localidad sin ese precio: se usa el precio normal" : "", f.sin_servicio ? "El Servicio Em. no se cobra con este método" : ""].filter(Boolean).join(". "),
        e: { color: GRIS, cursiva: true, tam: 9, borde: BORDE },
      }] : []),
    ],
  })));
  const ancho = 2 + cols.length + (conNota ? 1 : 0);
  return {
    nombre: "Datos",
    anchos: [22, 20, ...cols.map((col) => (col.pct ? 11 : 13)), ...(conNota ? [44] : [])],
    filas,
    unir: [],
    filtro: filas.length > 1 ? `A1:${letra(ancho - 1)}${filas.length}` : null,
    fijarFila1: true,
  };
}

// Las tres hojas del libro; la vista elegida va primero
export function hojasCuadroPrecios({ cuadro, evento, codigoEvento, tipoPrecio, vista = "localidad", ahora = new Date(), marca = AYUDA_MARCA }) {
  const colores = coloresMarca(marca);
  const conceptos = conceptosCuadro(cuadro);
  const cabecera = {
    titulo: `Cuadro de precios: ${nombreEvento(evento, codigoEvento)}`,
    detalle: `Precio de la localidad: ${textoTipoPrecio(tipoPrecio)}. Valores de un boleto con la configuración actual. ${marca?.nombre ? marca.nombre + " · " : ""}Generado: ${fecha(ahora)}`,
  };
  const orden = vista === "metodo" ? ["metodo", "localidad"] : ["localidad", "metodo"];
  return [
    ...orden.map((v) => hojaDeBloques({ vista: v, cuadro, conceptos, marca: colores, cabecera })),
    hojaDatos({ cuadro, conceptos, marca: colores }),
  ];
}

/* ---------- archivo .xlsx (SpreadsheetML) ---------- */

const xml = (t) => String(t)
  // eslint-disable-next-line no-control-regex
  .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const argb = (hex) => "FF" + String(hex).replace("#", "").toUpperCase();
const CABECERA_XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const NS = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const NS_R = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const FORMATO_DINERO = 164; // propio: "$"#,##0.00
const FORMATO_PCT = 10; // de Excel: 0.00%

// Registro de estilos: cada combinacion distinta es un xf de styles.xml
function crearEstilos() {
  const fuentes = ['<font><sz val="10"/><color rgb="FF1D2939"/><name val="Calibri"/><family val="2"/></font>'];
  const rellenos = ['<fill><patternFill patternType="none"/></fill>', '<fill><patternFill patternType="gray125"/></fill>'];
  const xfs = ['<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'];
  const indices = new Map();
  const buscar = (lista, item) => { const i = lista.indexOf(item); return i >= 0 ? i : lista.push(item) - 1; };
  const indice = (e) => {
    if (!e) return 0;
    const clave = JSON.stringify(e);
    if (indices.has(clave)) return indices.get(clave);
    const fuente = buscar(fuentes, `<font>${e.negrita ? "<b/>" : ""}${e.cursiva ? "<i/>" : ""}<sz val="${e.tam || 10}"/><color rgb="${argb(e.color || "#1d2939")}"/><name val="Calibri"/><family val="2"/></font>`);
    const relleno = e.fondo ? buscar(rellenos, `<fill><patternFill patternType="solid"><fgColor rgb="${argb(e.fondo)}"/><bgColor indexed="64"/></patternFill></fill>`) : 0;
    const formato = e.formato === "dinero" ? FORMATO_DINERO : e.formato === "pct" ? FORMATO_PCT : 0;
    const alinear = `<alignment vertical="center"${e.alinear ? ` horizontal="${e.alinear}"` : ""}${e.ajustar ? ' wrapText="1"' : ""}/>`;
    const i = xfs.push(`<xf numFmtId="${formato}" fontId="${fuente}" fillId="${relleno}" borderId="${e.borde ? 1 : 0}" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1">${alinear}</xf>`) - 1;
    indices.set(clave, i);
    return i;
  };
  const lado = (n) => `<${n} style="thin"><color rgb="FFD0D5DD"/></${n}>`;
  const archivo = () => CABECERA_XML + `<styleSheet xmlns="${NS}">`
    + `<numFmts count="1"><numFmt numFmtId="${FORMATO_DINERO}" formatCode="&quot;$&quot;#,##0.00"/></numFmts>`
    + `<fonts count="${fuentes.length}">${fuentes.join("")}</fonts>`
    + `<fills count="${rellenos.length}">${rellenos.join("")}</fills>`
    + `<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border>${lado("left")}${lado("right")}${lado("top")}${lado("bottom")}<diagonal/></border></borders>`
    + '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
    + `<cellXfs count="${xfs.length}">${xfs.join("")}</cellXfs>`
    + '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>'
    + "</styleSheet>";
  return { indice, archivo };
}

function hojaXml(hoja, estilos, seleccionada) {
  const filas = hoja.filas.map((f, r) => {
    const celdas = (f.celdas || []).map((c, i) => {
      if (!c) return "";
      const ref = `${letra(i)}${r + 1}`;
      const s = estilos.indice(c.e);
      if (c.v == null || c.v === "") return `<c r="${ref}" s="${s}"/>`;
      if (typeof c.v === "number") return `<c r="${ref}" s="${s}"><v>${Number.isFinite(c.v) ? c.v : 0}</v></c>`;
      return `<c r="${ref}" s="${s}" t="inlineStr"><is><t xml:space="preserve">${xml(c.v)}</t></is></c>`;
    }).join("");
    return `<row r="${r + 1}"${f.alto ? ` ht="${f.alto}" customHeight="1"` : ""}>${celdas}</row>`;
  }).join("");
  const vista = hoja.fijarFila1
    ? `<sheetView showGridLines="0"${seleccionada ? ' tabSelected="1"' : ""} workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView>`
    : `<sheetView showGridLines="0"${seleccionada ? ' tabSelected="1"' : ""} workbookViewId="0"/>`;
  const cols = hoja.anchos.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join("");
  return CABECERA_XML + `<worksheet xmlns="${NS}" xmlns:r="${NS_R}">`
    + '<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>'
    + `<sheetViews>${vista}</sheetViews>`
    + '<sheetFormatPr defaultRowHeight="15"/>'
    + `<cols>${cols}</cols>`
    + `<sheetData>${filas}</sheetData>`
    + (hoja.filtro ? `<autoFilter ref="${hoja.filtro}"/>` : "")
    + (hoja.unir.length ? `<mergeCells count="${hoja.unir.length}">${hoja.unir.map((u) => `<mergeCell ref="${u}"/>`).join("")}</mergeCells>` : "")
    + '<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/>'
    + '<pageSetup orientation="landscape" fitToWidth="1" fitToHeight="0"/>'
    + "</worksheet>";
}

// Bytes del .xlsx (Uint8Array) con las hojas dadas
export async function archivoXlsx(hojas) {
  const estilos = crearEstilos();
  const zip = new JSZip();
  hojas.forEach((h, i) => zip.file(`xl/worksheets/sheet${i + 1}.xml`, hojaXml(h, estilos, i === 0)));
  zip.file("[Content_Types].xml", CABECERA_XML
    + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
    + '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
    + '<Default Extension="xml" ContentType="application/xml"/>'
    + '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
    + '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'
    + hojas.map((_h, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")
    + "</Types>");
  zip.file("_rels/.rels", CABECERA_XML
    + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
    + '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>'
    + "</Relationships>");
  const filtros = hojas.map((h, i) => (h.filtro
    ? `<definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">'${xml(h.nombre)}'!${h.filtro.split(":").map((p) => p.replace(/([A-Z]+)(\d+)/, "$$$1$$$2")).join(":")}</definedName>`
    : "")).join("");
  zip.file("xl/workbook.xml", CABECERA_XML
    + `<workbook xmlns="${NS}" xmlns:r="${NS_R}"><bookViews><workbookView activeTab="0"/></bookViews><sheets>`
    + hojas.map((h, i) => `<sheet name="${xml(h.nombre.slice(0, 31))}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")
    + "</sheets>"
    + (filtros ? `<definedNames>${filtros}</definedNames>` : "")
    + "</workbook>");
  zip.file("xl/_rels/workbook.xml.rels", CABECERA_XML
    + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
    + hojas.map((_h, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")
    + `<Relationship Id="rId${hojas.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>`
    + "</Relationships>");
  zip.file("xl/styles.xml", estilos.archivo()); // al final: ya se registraron todos los estilos de las hojas
  return zip.generateAsync({ type: "uint8array", compression: "DEFLATE" });
}

export const nombreExcelCuadro = (evento, codigoEvento) => `cuadro-precios-${nombreSeguro(nombreEvento(evento, codigoEvento), "evento")}.xlsx`;

export async function descargarCuadroExcel(datos) {
  const bytes = await archivoXlsx(hojasCuadroPrecios(datos));
  FileSaver.saveAs(new Blob([bytes], { type: MIME_XLSX }), nombreExcelCuadro(datos.evento, datos.codigoEvento));
}
