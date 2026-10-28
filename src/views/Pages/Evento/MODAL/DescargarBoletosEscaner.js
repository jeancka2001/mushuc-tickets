import React, { useCallback, useEffect, useState } from "react";
import { Alert, Button, Checkbox, FormControlLabel, MenuItem, TextField, Typography } from "@mui/material";
import FileSaver from "file-saver";
import { useDispatch } from "react-redux";
import { setToastes } from "StoreRedux/Slice/ToastSlice";
import { AxioBoleteria } from "utils/index";
import { logWithCallback } from "utilsstile.js/style";
import { cabecerasSesion } from "utils/BoletosFisicosQuery";
import { FORMATOS_ESCANER, construirArchivo, nombreSeguro } from "./boletosFisicosDescarga";

/* Descargar los codigos para los escaneres (solo admin): los boletos fisicos tal como se subieron (cada archivo con su
   nombre, o todos juntos) y los QR de los boletos digitales. Mismo formato en todo: Codigo de barras | Seccion | Fila/asiento,
   en Excel o CSV. El archivo lo arma la pagina con las filas que manda el servidor. */

const fecha = (v) => (v ? String(v).slice(0, 10) : "");

function DescargarBoletosEscaner({ codigoEvento, version = 0 }) {
  const dispatch = useDispatch();
  const aviso = useCallback((message, color, estado) => dispatch(setToastes({ show: true, message, color, estado })), [dispatch]);
  const [origenes, setOrigenes] = useState(null); // { archivos, localidades }
  const [formato, setFormato] = useState("xlsx");
  const [archivos, setArchivos] = useState([]); // valores elegidos
  const [localidades, setLocalidades] = useState([]);
  const [soloVendidos, setSoloVendidos] = useState(true);
  const [hojaPorLocalidad, setHojaPorLocalidad] = useState(false);
  const [ocupado, setOcupado] = useState("");

  useEffect(() => {
    if (!codigoEvento) return;
    let vivo = true;
    AxioBoleteria.get("api/v1/boletos_fisicos/descargas", { headers: cabecerasSesion(), params: { codigoEvento } })
      .then(({ data }) => {
        if (!vivo || !data?.success) return;
        setOrigenes(data);
        setArchivos(data.archivos.map((a) => a.valor));
        setLocalidades(data.localidades.map((l) => l.localidad));
      })
      .catch(() => { if (vivo) setOrigenes(null); });
    return () => { vivo = false; };
  }, [codigoEvento, version]);

  if (!origenes || (!origenes.archivos.length && !origenes.localidades.length)) return null;

  const alternar = (lista, setLista, valor) => setLista(lista.includes(valor) ? lista.filter((v) => v !== valor) : [...lista, valor]);
  const base = nombreSeguro(codigoEvento);

  const descargarFisicos = async () => {
    setOcupado("fisicos");
    try {
      const { data } = await AxioBoleteria.post("api/v1/boletos_fisicos/exportar", { codigoEvento, archivos }, { headers: cabecerasSesion() });
      if (!data?.success) { aviso(data?.message || "No se pudo preparar la descarga", "bg-danger", "Error"); return; }
      if (!data.data.length) { aviso("No hay boletos en los archivos elegidos", "bg-warning", "Aviso"); return; }
      // Siempre un solo archivo con los codigos de todos los archivos elegidos
      const { blob, extension } = construirArchivo(data.data, formato);
      FileSaver.saveAs(blob, `boletos_fisicos_${base}.${extension}`);
      if (data.completo === false) aviso(`Se descargaron los primeros ${data.total}: hay más de los que caben en un archivo`, "bg-warning", "Aviso");
    } catch (error) {
      logWithCallback(error);
      aviso("No se pudo descargar", "bg-danger", "Error");
    } finally {
      setOcupado("");
    }
  };

  const descargarDigitales = async () => {
    setOcupado("digitales");
    try {
      const { data } = await AxioBoleteria.post("api/v1/boletos_fisicos/exportar_digitales", { codigoEvento, localidades, solo_vendidos: soloVendidos }, { headers: cabecerasSesion() });
      if (!data?.success) { aviso(data?.message || "No se pudo preparar la descarga", "bg-danger", "Error"); return; }
      if (!data.data.length) { aviso(soloVendidos ? "Todavía no hay boletos digitales vendidos en esas localidades" : "No hay boletos digitales", "bg-warning", "Aviso"); return; }
      const { blob, extension } = construirArchivo(data.data, formato, { hojaPorSeccion: hojaPorLocalidad && formato === "xlsx" });
      FileSaver.saveAs(blob, `boletos_digitales_${base}.${extension}`);
      if (data.completo === false) aviso(`Se descargaron los primeros ${data.total}: hay más de los que caben en un archivo`, "bg-warning", "Aviso");
    } catch (error) {
      logWithCallback(error);
      aviso("No se pudo descargar", "bg-danger", "Error");
    } finally {
      setOcupado("");
    }
  };

  const totalFisicos = origenes.archivos.filter((a) => archivos.includes(a.valor)).reduce((s, a) => s + a.total, 0);
  const totalDigitales = origenes.localidades.filter((l) => localidades.includes(l.localidad)).reduce((s, l) => s + (soloVendidos ? l.vendidos : l.total), 0);

  return (
    <div className="mt-4" data-testid="descargar-escaner">
      <Typography variant="subtitle1" className="mb-1">Descargar códigos para los escáneres</Typography>
      <div className="d-flex align-items-center gap-2 mb-2 flex-wrap">
        <TextField select size="small" label="Formato" value={formato} onChange={(e) => setFormato(e.target.value)} sx={{ minWidth: 170 }}>
          {Object.entries(FORMATOS_ESCANER).map(([k, v]) => <MenuItem key={k} value={k}>{v.texto}</MenuItem>)}
        </TextField>
        <Typography variant="body2" color="text.secondary">Columnas: Código de barras · Sección · Fila/asiento</Typography>
      </div>

      {origenes.archivos.length > 0 && (
        <div className="mb-3 p-2 border rounded">
          <Typography variant="subtitle2">Boletos físicos (archivos subidos)</Typography>
          <div className="mb-1">
            <Button size="small" onClick={() => setArchivos(origenes.archivos.map((a) => a.valor))}>Marcar todos</Button>
            <Button size="small" onClick={() => setArchivos([])}>Ninguno</Button>
          </div>
          {origenes.archivos.map((a) => (
            <div key={a.valor || "sin-archivo"}>
              <FormControlLabel
                control={<Checkbox size="small" checked={archivos.includes(a.valor)} onChange={() => alternar(archivos, setArchivos, a.valor)} />}
                label={<span>{a.archivo} <small className="text-muted">· {a.total} boletos{a.vendidos ? ` (${a.vendidos} vendidos)` : ""}{a.subido ? ` · subido ${fecha(a.subido)}` : ""}</small></span>} />
            </div>
          ))}
          {archivos.length > 1 && <Typography variant="caption" color="text.secondary" display="block" className="mb-1">Se junta todo en un solo archivo.</Typography>}
          <Button variant="contained" size="small" disabled={!archivos.length || !!ocupado} onClick={descargarFisicos}>
            {ocupado === "fisicos" ? "Preparando..." : `Descargar boletos físicos (${totalFisicos})`}
          </Button>
        </div>
      )}

      {origenes.localidades.length > 0 && (
        <div className="p-2 border rounded">
          <Typography variant="subtitle2">Boletos digitales (QR de cada asiento)</Typography>
          <div className="mb-1">
            <Button size="small" onClick={() => setLocalidades(origenes.localidades.map((l) => l.localidad))}>Marcar todas</Button>
            <Button size="small" onClick={() => setLocalidades([])}>Ninguna</Button>
          </div>
          {origenes.localidades.map((l) => (
            <div key={l.localidad}>
              <FormControlLabel
                control={<Checkbox size="small" checked={localidades.includes(l.localidad)} onChange={() => alternar(localidades, setLocalidades, l.localidad)} />}
                label={<span>{l.localidad} <small className="text-muted">· {l.vendidos} vendidos de {l.total}</small></span>} />
            </div>
          ))}
          <FormControlLabel
            control={<Checkbox size="small" checked={soloVendidos} onChange={(e) => setSoloVendidos(e.target.checked)} />}
            label="Solo los vendidos (desmarca para incluir todos los asientos)" />
          <FormControlLabel
            control={<Checkbox size="small" checked={hojaPorLocalidad && formato === "xlsx"} disabled={formato !== "xlsx"} onChange={(e) => setHojaPorLocalidad(e.target.checked)} />}
            label="Una hoja por cada localidad (solo Excel)" />
          {!soloVendidos && <Alert severity="info" className="mb-1">Incluye también los asientos sin vender.</Alert>}
          <div>
            <Button variant="contained" size="small" disabled={!localidades.length || !!ocupado} onClick={descargarDigitales}>
              {ocupado === "digitales" ? "Preparando..." : `Descargar boletos digitales (${totalDigitales})`}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

export default DescargarBoletosEscaner;
