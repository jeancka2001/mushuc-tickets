import React, { useCallback, useEffect, useRef, useState } from "react";
import { Button, Typography } from "@mui/material";
import * as XLSX from "xlsx";
import { useDispatch } from "react-redux";
import { setToastes } from "StoreRedux/Slice/ToastSlice";
import { AxioBoleteria } from "utils/index";
import { logWithCallback } from "utilsstile.js/style";

/* Inventario de boletos impresos de antemano para este evento. Se suben
   archivos Excel/CSV con columnas "Codigo de barras" / "Seccion" /
   "Fila/Asiento" -- mismo formato y mismo parseo tolerante a variantes
   de encabezado que ya usa QrViewer.js (solo visor, no guarda nada) --
   aqui ademas se guardan en la BD via /api/v1/boletos_fisicos/importar.

   Es independiente del mapa de asientos: no se resuelve "Seccion" contra
   las localidades del evento, se guarda tal cual y al vender se busca
   por codigo para MOSTRAR que seccion/fila-asiento trae, sin exigir que
   coincida con la localidad elegida en la venta. */

const canon = (s) => String(s || "")
  .toLowerCase()
  .trim()
  .normalize('NFD')
  .replace(/\p{Diacritic}/gu, '') // remove accents (equivalente al rango combining marks que usa QrViewer.js)
  .replace(/\s+/g, ' ')
  .replace(/[\s/]+/g, ' ');

const keyMatch = (obj, keys) => {
  const map = Object.keys(obj).reduce((acc, k) => {
    acc[canon(k)] = obj[k];
    return acc;
  }, {});
  for (const k of keys) {
    const ck = canon(k);
    if (map.hasOwnProperty(ck)) return map[ck];
  }
  return undefined;
};

const CODE_KEYS = ["codigo de barras", "codigodebarras", "codigo_barras", "codigo barras", "codigo", "barcode", "codigo qr", "codigoqr", "qr"];
const SECCION_KEYS = ["seccion", "section", "seccion/sala"];
const ASIENTO_KEYS = ["fila/asiento", "fila", "asiento", "fila_asiento", "row", "seat"];

const ESTADOS_ORDEN = ["Disponible", "Vendido", "Anulado"];

function BoletosFisicosPanel({ codigoEvento }) {
  const dispatch = useDispatch();
  const fileInputRef = useRef(null);

  const [parseando, setParseando] = useState(false);
  const [filasDetectadas, setFilasDetectadas] = useState([]);
  const [nombreArchivo, setNombreArchivo] = useState("");
  const [guardando, setGuardando] = useState(false);

  const [inventario, setInventario] = useState([]);
  const [cargandoInventario, setCargandoInventario] = useState(false);

  const cargarInventario = useCallback(() => {
    if (!codigoEvento) return;
    setCargandoInventario(true);
    AxioBoleteria.get("api/v1/boletos_fisicos/lista", { params: { codigoEvento } })
      .then(({ data }) => setInventario(Array.isArray(data?.data) ? data.data : []))
      .catch((err) => logWithCallback(err))
      .finally(() => setCargandoInventario(false));
  }, [codigoEvento]);

  useEffect(() => { cargarInventario(); }, [cargarInventario]);

  const handleFilePick = () => fileInputRef.current?.click();

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setParseando(true);
    setFilasDetectadas([]);
    try {
      const data = await file.arrayBuffer();
      const wb = XLSX.read(data, { type: "array" });
      const ws = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json(ws, { defval: "" });
      const parsed = rows
        .map((r) => ({
          codigo_barras: String(keyMatch(r, CODE_KEYS) || "").trim(),
          seccion: String(keyMatch(r, SECCION_KEYS) || "").trim(),
          fila_asiento: String(keyMatch(r, ASIENTO_KEYS) || "").trim(),
        }))
        .filter((r) => r.codigo_barras && r.seccion);
      setFilasDetectadas(parsed);
      setNombreArchivo(file.name);
      if (parsed.length === 0) {
        dispatch(setToastes({ show: true, message: 'No se detectaron filas validas (revisa las columnas "Codigo de barras" y "Seccion")', color: 'bg-warning', estado: 'Aviso' }));
      }
    } catch (error) {
      logWithCallback(error);
      dispatch(setToastes({ show: true, message: 'No se pudo leer el archivo', color: 'bg-danger', estado: 'Error' }));
    } finally {
      setParseando(false);
      e.target.value = "";
    }
  };

  const limpiarArchivo = () => { setFilasDetectadas([]); setNombreArchivo(""); };

  const guardarBoletos = async () => {
    if (!filasDetectadas.length || !codigoEvento) return;
    setGuardando(true);
    try {
      const { data } = await AxioBoleteria.post("api/v1/boletos_fisicos/importar", {
        codigoEvento,
        archivo_origen: nombreArchivo,
        filas: filasDetectadas,
      });
      if (data?.success) {
        const r = data.data || {};
        dispatch(setToastes({
          show: true,
          message: `Boletos importados: ${r.insertados ?? 0} nuevos, ${r.duplicados ?? 0} ya existian`,
          color: 'bg-success',
          estado: 'Guardado',
        }));
        limpiarArchivo();
        cargarInventario();
      } else {
        dispatch(setToastes({ show: true, message: data?.message || 'No se pudieron guardar los boletos', color: 'bg-danger', estado: 'Error' }));
      }
    } catch (error) {
      logWithCallback(error);
      dispatch(setToastes({ show: true, message: 'No se pudieron guardar los boletos', color: 'bg-danger', estado: 'Error' }));
    } finally {
      setGuardando(false);
    }
  };

  // Agrupa el inventario (viene por seccion+estado) en filas por seccion
  // con una columna por estado, para una tabla mas legible.
  const porSeccion = inventario.reduce((acc, fila) => {
    const key = fila.seccion || "(sin seccion)";
    acc[key] = acc[key] || {};
    acc[key][fila.estado] = fila.total;
    return acc;
  }, {});

  return (
    <div className="py-3">
      <Typography variant="h6" className="mb-2">Boletos físicos</Typography>
      <Typography variant="body2" className="mb-3">
        Sube el Excel/CSV con las columnas "Código de barras", "Sección" y "Fila/Asiento". Se pueden subir varios
        archivos a lo largo del tiempo (secciones nuevas o más numeración de una sección ya cargada) — los códigos
        repetidos dentro de la misma sección no se vuelven a guardar.
      </Typography>

      <div className="d-flex gap-2 align-items-center mb-3">
        <Button variant="contained" color="primary" onClick={handleFilePick} disabled={parseando}>
          {parseando ? "Leyendo..." : "Cargar archivo"}
        </Button>
        <input ref={fileInputRef} type="file" accept=".xlsx,.xls,.csv" className="d-none" onChange={handleFileChange} />
        {filasDetectadas.length > 0 && (
          <>
            <Typography variant="body2">{filasDetectadas.length} filas detectadas en "{nombreArchivo}"</Typography>
            <Button variant="contained" color="success" onClick={guardarBoletos} disabled={guardando}>
              {guardando ? "Guardando..." : "Guardar boletos"}
            </Button>
            <Button variant="outlined" color="secondary" onClick={limpiarArchivo} disabled={guardando}>
              Cancelar
            </Button>
          </>
        )}
      </div>

      {filasDetectadas.length > 0 && (
        <div className="table-responsive mb-4" style={{ maxHeight: 260, overflowY: "auto" }}>
          <table className="table table-sm table-striped">
            <thead>
              <tr><th>Código de barras</th><th>Sección</th><th>Fila/Asiento</th></tr>
            </thead>
            <tbody>
              {filasDetectadas.slice(0, 200).map((f, i) => (
                <tr key={i}><td>{f.codigo_barras}</td><td>{f.seccion}</td><td>{f.fila_asiento}</td></tr>
              ))}
            </tbody>
          </table>
          {filasDetectadas.length > 200 && (
            <small>Mostrando las primeras 200 de {filasDetectadas.length} filas.</small>
          )}
        </div>
      )}

      <Typography variant="subtitle1" className="mb-2">Inventario actual</Typography>
      {cargandoInventario && <Typography variant="body2">Cargando...</Typography>}
      {!cargandoInventario && Object.keys(porSeccion).length === 0 && (
        <Typography variant="body2">Todavía no se ha subido ningún boleto físico para este evento.</Typography>
      )}
      {!cargandoInventario && Object.keys(porSeccion).length > 0 && (
        <div className="table-responsive">
          <table className="table table-sm table-bordered">
            <thead>
              <tr>
                <th>Sección</th>
                {ESTADOS_ORDEN.map((e) => <th key={e}>{e}</th>)}
              </tr>
            </thead>
            <tbody>
              {Object.entries(porSeccion).map(([seccion, porEstado]) => (
                <tr key={seccion}>
                  <td>{seccion}</td>
                  {ESTADOS_ORDEN.map((e) => <td key={e}>{porEstado[e] ?? 0}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default BoletosFisicosPanel;
