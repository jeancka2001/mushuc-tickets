import * as XLSX from "xlsx";

/* Archivo para los escaneres: Codigo de barras | Seccion | Fila/asiento (el mismo formato que se sube). Excel o CSV.
   El CSV lleva BOM UTF-8 para que Excel muestre bien los acentos; los codigos siempre salen como texto. */

export const ENCABEZADOS_ESCANER = ["Código de barras", "Sección", "Fila/asiento"];
export const FORMATOS_ESCANER = { xlsx: { texto: "Excel (.xlsx)", mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }, csv: { texto: "CSV (.csv)", mime: "text/csv;charset=utf-8" } };

const celdas = (filas) => [ENCABEZADOS_ESCANER, ...filas.map((f) => [String(f.codigo_barras ?? ""), String(f.seccion ?? ""), String(f.fila_asiento ?? "")])];

const celdaCsv = (v) => (/[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

// Nombre de hoja valido en Excel (31 caracteres, sin []:*?/\) y unico dentro del libro
const nombreHoja = (texto, usados) => {
  const base = String(texto || "Boletos").replace(/[[\]:*?/\\]+/g, " ").trim().slice(0, 27) || "Boletos";
  let nombre = base;
  for (let i = 2; usados.has(nombre.toLowerCase()); i += 1) nombre = `${base} (${i})`;
  usados.add(nombre.toLowerCase());
  return nombre;
};

// { blob, extension } con las filas { codigo_barras, seccion, fila_asiento }.
// hojaPorSeccion (solo Excel): una hoja por cada seccion en el mismo libro; el CSV no tiene hojas y sale todo junto.
export const construirArchivo = (filas, formato = "xlsx", { hojaPorSeccion = false } = {}) => {
  if (formato === "csv") {
    const texto = celdas(filas).map((fila) => fila.map(celdaCsv).join(",")).join("\r\n");
    return { blob: new Blob(["﻿", texto], { type: FORMATOS_ESCANER.csv.mime }), extension: "csv" };
  }
  const libro = XLSX.utils.book_new();
  const grupos = hojaPorSeccion && filas.length
    ? Object.entries(filas.reduce((m, f) => { (m[f.seccion || "Boletos"] = m[f.seccion || "Boletos"] || []).push(f); return m; }, {}))
    : [["Boletos", filas]];
  const usados = new Set();
  grupos.forEach(([nombre, parte]) => {
    const hoja = XLSX.utils.aoa_to_sheet(celdas(parte));
    hoja["!cols"] = [{ wch: 20 }, { wch: 28 }, { wch: 18 }];
    XLSX.utils.book_append_sheet(libro, hoja, nombreHoja(nombre, usados));
  });
  const bytes = XLSX.write(libro, { type: "array", bookType: "xlsx" });
  return { blob: new Blob([bytes], { type: FORMATOS_ESCANER.xlsx.mime }), extension: "xlsx" };
};

// Nombre de archivo sin caracteres que el sistema no acepta; sin la extension que traia (.xlsx, .csv...)
export const nombreSeguro = (texto, defecto = "boletos") => {
  const limpio = String(texto || "").replace(/\.(xlsx?|csv)$/i, "").replace(/[\\/:*?"<>|\r\n]+/g, "_").trim().slice(0, 80);
  return limpio || defecto;
};
