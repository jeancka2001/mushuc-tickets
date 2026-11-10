import React, { useCallback, useEffect, useRef, useState } from "react";
import { Alert, Button, Tab, Tabs, TextField, Typography } from "@mui/material";
import * as XLSX from "xlsx";
import { useDispatch } from "react-redux";
import { setToastes } from "StoreRedux/Slice/ToastSlice";
import { AxioBoleteria } from "utils/index";
import { logWithCallback } from "utilsstile.js/style";
import { cabecerasSesion } from "utils/BoletosFisicosQuery";
import { filasParaEnviar, leerArchivoBoletos } from "./boletosFisicosArchivo";
import DescargarBoletosEscaner from "./DescargarBoletosEscaner";
import CodigosRepetidosPanel from "./CodigosRepetidosPanel";

/* Inventario de boletos impresos de antemano para este evento. Se suben
   archivos Excel/CSV con columnas "Codigo de barras" / "Seccion" /
   "Fila/Asiento" -- mismo formato y mismo parseo tolerante a variantes
   de encabezado que ya usa QrViewer.js (solo visor, no guarda nada) --
   aqui ademas se guardan en la BD via /api/v1/boletos_fisicos/importar.

   Volver a subir el archivo actualizado: se compara por CODIGO con lo guardado
   (/boletos_fisicos/comparar) y, si hay boletos que cambiaron, sale la pestaña
   "Actualizar registros" con el antes y el despues. Tambien se acepta la "Lista de
   codigos de barras" del programa de impresion para actualizar como se imprimio y
   a quien se reservo cada entrada (ver boletosFisicosArchivo.js).

   Es independiente del mapa de asientos: no se resuelve "Seccion" contra
   las localidades del evento, se guarda tal cual y al vender se busca
   por codigo para MOSTRAR que seccion/fila-asiento trae, sin exigir que
   coincida con la localidad elegida en la venta. */

const ESTADOS_ORDEN = ["Disponible", "Vendido", "Anulado"];
const NOMBRE_CAMPO = { seccion: "Sección", fila_asiento: "Fila/Asiento", impreso_como: "Impreso como", reservado_a: "Reservado a" };
const POR_PAGINA = 50;

const vacio = (v) => (v === null || v === undefined || v === "" ? "(vacío)" : v);

function BoletosFisicosPanel({ codigoEvento }) {
  const dispatch = useDispatch();
  const fileInputRef = useRef(null);
  const aviso = useCallback((message, color, estado) => dispatch(setToastes({ show: true, message, color, estado })), [dispatch]);

  const [parseando, setParseando] = useState(false);
  const [archivo, setArchivo] = useState(null); // { nombre, formato, filas, columnas }
  const [comparacion, setComparacion] = useState(null);
  const [errorComparar, setErrorComparar] = useState("");
  const [pestana, setPestana] = useState("nuevos");
  const [guardando, setGuardando] = useState(false);

  const [inventario, setInventario] = useState([]);
  const [cargandoInventario, setCargandoInventario] = useState(false);

  const [detalle, setDetalle] = useState(null); // { data, total, pagina, columnasDescripcion }
  const [buscar, setBuscar] = useState("");
  const [buscado, setBuscado] = useState("");
  const [paginaDetalle, setPaginaDetalle] = useState(1);
  const [versionDescarga, setVersionDescarga] = useState(0);
  const [conflictos, setConflictos] = useState(null); // resultado de revisar codigos repetidos al subir

  const cargarInventario = useCallback(() => {
    if (!codigoEvento) return;
    setCargandoInventario(true);
    AxioBoleteria.get("api/v1/boletos_fisicos/lista", { params: { codigoEvento } })
      .then(({ data }) => setInventario(Array.isArray(data?.data) ? data.data : []))
      .catch((err) => logWithCallback(err))
      .finally(() => setCargandoInventario(false));
  }, [codigoEvento]);

  // Boletos uno por uno (solo admin; si el servidor no lo tiene o no es admin, no se muestra)
  const cargarDetalle = useCallback(() => {
    if (!codigoEvento) return;
    AxioBoleteria.get("api/v1/boletos_fisicos/detalle", { headers: cabecerasSesion(), params: { codigoEvento, buscar: buscado, pagina: paginaDetalle, limite: POR_PAGINA } })
      .then(({ data }) => setDetalle(data?.success ? data : null))
      .catch(() => setDetalle(null));
  }, [codigoEvento, buscado, paginaDetalle]);

  useEffect(() => { cargarInventario(); }, [cargarInventario]);
  useEffect(() => { cargarDetalle(); }, [cargarDetalle]);

  const handleFilePick = () => fileInputRef.current?.click();

  const limpiarArchivo = () => { setArchivo(null); setComparacion(null); setErrorComparar(""); };

  const comparar = async (leido) => {
    try {
      const { data } = await AxioBoleteria.post("api/v1/boletos_fisicos/comparar", {
        codigoEvento,
        solo_actualizar: leido.formato === "lista",
        filas: filasParaEnviar(leido.filas),
      }, { headers: cabecerasSesion() });
      if (!data?.success) {
        setErrorComparar(data?.message || "No se pudo comparar con los boletos guardados");
        return;
      }
      setComparacion({ ...data.data, columnasDescripcion: data.columnasDescripcion });
      setPestana(data.data.actualizar > 0 || leido.formato === "lista" ? "actualizar" : "nuevos");
    } catch (error) {
      logWithCallback(error);
      setErrorComparar(error?.response?.status === 403
        ? "Solo un administrador puede actualizar boletos ya cargados."
        : "No se pudo comparar con los boletos guardados.");
    }
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setParseando(true);
    limpiarArchivo();
    try {
      const data = await file.arrayBuffer();
      const wb = XLSX.read(data, { type: "array" });
      const leido = leerArchivoBoletos(wb);
      if (!leido.filas.length) {
        aviso('No se detectaron filas validas (revisa las columnas "Codigo de barras" y "Seccion")', "bg-warning", "Aviso");
        return;
      }
      const nuevo = { ...leido, nombre: file.name };
      setArchivo(nuevo);
      await comparar(nuevo);
    } catch (error) {
      logWithCallback(error);
      aviso("No se pudo leer el archivo", "bg-danger", "Error");
    } finally {
      setParseando(false);
      e.target.value = "";
    }
  };

  // modo: "nuevos" (como siempre), "todo" (nuevos + actualizar), "solo_actualizar" (lista de la impresora)
  const guardar = async (modo) => {
    if (!archivo || !codigoEvento) return;
    setGuardando(true);
    try {
      const { data } = await AxioBoleteria.post("api/v1/boletos_fisicos/importar", {
        codigoEvento,
        archivo_origen: archivo.nombre,
        filas: filasParaEnviar(archivo.filas),
        ...(modo === "todo" ? { actualizar: true } : {}),
        ...(modo === "solo_actualizar" ? { solo_actualizar: true } : {}),
      }, { headers: cabecerasSesion() });
      if (data?.success) {
        const r = data.data || {};
        const partes = [];
        if (modo !== "solo_actualizar") partes.push(`${r.insertados ?? 0} nuevos`);
        if (modo === "nuevos") partes.push(`${r.duplicados ?? 0} ya existian`);
        else partes.push(`${r.actualizados ?? 0} actualizados`);
        aviso(`Boletos: ${partes.join(", ")}`, "bg-success", "Guardado");
        if (r.conflictos && (r.conflictos.pendientes > 0 || r.conflictos.resueltos_libres > 0)) {
          setConflictos(r.conflictos);
          aviso(r.conflictos.pendientes > 0
            ? `Hay ${r.conflictos.pendientes} código(s) repetido(s) con asientos ya vendidos o reservados: revisa "Códigos repetidos"`
            : `${r.conflictos.resueltos_libres} asiento(s) libre(s) tenían el mismo QR que un boleto físico: se les cambió el QR digital`,
            r.conflictos.pendientes > 0 ? "bg-warning" : "bg-info", "Aviso");
        } else {
          setConflictos(null);
        }
        limpiarArchivo();
        cargarInventario();
        cargarDetalle();
        setVersionDescarga((v) => v + 1);
      } else {
        aviso(data?.message || "No se pudieron guardar los boletos", "bg-danger", "Error");
      }
    } catch (error) {
      logWithCallback(error);
      aviso("No se pudieron guardar los boletos", "bg-danger", "Error");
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

  const esLista = archivo?.formato === "lista";
  const c = comparacion;
  const faltaMigracion = c && c.columnasDescripcion === false && (archivo?.columnas?.reservado || archivo?.columnas?.impreso);
  const noEmparejados = c ? (c.no_encontrados || 0) + (c.ambiguos || 0) : 0;
  const totalPaginas = detalle ? Math.max(1, Math.ceil((detalle.total || 0) / POR_PAGINA)) : 1;

  return (
    <div className="py-3">
      <Typography variant="h6" className="mb-2">Boletos físicos</Typography>
      <Typography variant="body2" className="mb-3">
        Sube el Excel/CSV con las columnas "Código de barras", "Sección" y "Fila/Asiento" (opcional: "Reservado a" e
        "Impreso como"). Si vuelves a subir el archivo actualizado, los códigos nuevos se agregan y los que ya estaban
        se pueden actualizar. También puedes subir la "Lista de códigos de barras" del programa de impresión para
        actualizar cómo se imprimió y a quién se reservó cada entrada.
      </Typography>

      <div className="d-flex gap-2 align-items-center mb-3 flex-wrap">
        <Button variant="contained" color="primary" onClick={handleFilePick} disabled={parseando || guardando}>
          {parseando ? "Leyendo..." : "Cargar archivo"}
        </Button>
        <input ref={fileInputRef} type="file" accept=".xlsx,.xls,.csv" className="d-none" onChange={handleFileChange} data-testid="archivo-boletos" />
        {archivo && (
          <Typography variant="body2">
            {archivo.filas.length} boletos en "{archivo.nombre}" {esLista ? "(lista de códigos de la impresora)" : ""}
          </Typography>
        )}
      </div>

      {archivo && (
        <div className="mb-4">
          {errorComparar && (
            <Alert severity="warning" className="mb-2">
              {errorComparar} {esLista ? "" : "Puedes guardar solo los boletos nuevos como antes."}
            </Alert>
          )}
          {faltaMigracion && (
            <Alert severity="info" className="mb-2">
              Para guardar "Reservado a" e "Impreso como" falta la actualización de la base de datos
              <b> 2026-10-23-boletos-fisicos-descripcion</b>. Mientras tanto solo se actualizan sección y fila/asiento.
            </Alert>
          )}

          {c && (
            <>
              <Typography variant="body2" className="mb-1">
                {!esLista && <>Nuevos: <b>{c.nuevos}</b> · </>}
                Con cambios: <b>{c.actualizar}</b> · Sin cambios: <b>{c.sin_cambios}</b>
                {noEmparejados > 0 && <> · No encontrados: <b>{noEmparejados}</b></>}
              </Typography>
              <Tabs value={pestana} onChange={(_e, v) => setPestana(v)} variant="scrollable" className="mb-2">
                {!esLista && <Tab value="nuevos" label={`Nuevos (${c.nuevos})`} />}
                <Tab value="actualizar" label={`Actualizar registros (${c.actualizar})`} />
                {noEmparejados > 0 && <Tab value="otros" label={`No encontrados (${noEmparejados})`} />}
              </Tabs>

              {pestana === "nuevos" && !esLista && (
                <TablaCorta vacioTexto="No hay boletos nuevos en este archivo." total={c.nuevos}
                  encabezados={["Código de barras", "Sección", "Fila/Asiento", "Reservado a"]}
                  filas={(c.lista_nuevos || []).map((f) => [f.codigo_barras, f.seccion, f.fila_asiento, f.reservado_a])} />
              )}
              {pestana === "actualizar" && (
                <TablaCorta vacioTexto="Ningún boleto cambió: lo guardado ya está igual al archivo." total={c.actualizar}
                  encabezados={["Código de barras", "Sección", "Estado", "Cambios"]}
                  filas={(c.cambios || []).map((b) => [
                    b.codigo_barras, b.seccion, b.estado,
                    <>{b.cambios.map((x) => (
                      <div key={x.campo}>{NOMBRE_CAMPO[x.campo] || x.campo}: <s className="text-muted">{vacio(x.antes)}</s> → <b>{vacio(x.despues)}</b></div>
                    ))}</>,
                  ])} />
              )}
              {pestana === "otros" && (
                <div className="mb-2">
                  {c.no_encontrados > 0 && (
                    <Typography variant="body2" className="mb-1">
                      Estos códigos no están cargados en este evento{esLista ? " (la lista de la impresora no crea boletos: súbelos primero con el archivo de la página)" : ""}:
                      {" "}{(c.lista_no_encontrados || []).join(", ")}{c.no_encontrados > (c.lista_no_encontrados || []).length ? "..." : ""}
                    </Typography>
                  )}
                  {c.ambiguos > 0 && (
                    <Typography variant="body2">
                      Estos códigos existen en varias secciones y la sección del archivo no coincide con ninguna:
                      {" "}{(c.lista_ambiguos || []).join(", ")}
                    </Typography>
                  )}
                </div>
              )}
            </>
          )}

          {!c && !errorComparar && <Typography variant="body2">Comparando con los boletos guardados...</Typography>}

          <div className="d-flex gap-2 flex-wrap mt-2">
            {/* Sin comparacion (servidor anterior o no admin) se guarda como siempre */}
            {!esLista && (!c || c.nuevos > 0) && (
              <Button variant={c && c.actualizar > 0 ? "outlined" : "contained"} color="success" onClick={() => guardar("nuevos")}
                disabled={guardando || (!c && !errorComparar)}>
                {guardando ? "Guardando..." : c ? `Guardar ${c.nuevos} nuevos` : "Guardar boletos"}
              </Button>
            )}
            {c && c.actualizar > 0 && (
              <Button variant="contained" color="success" onClick={() => guardar(esLista ? "solo_actualizar" : "todo")} disabled={guardando}>
                {guardando ? "Guardando..." : esLista || !c.nuevos ? `Actualizar ${c.actualizar} registros` : `Guardar ${c.nuevos} nuevos y actualizar ${c.actualizar}`}
              </Button>
            )}
            <Button variant="outlined" color="secondary" onClick={limpiarArchivo} disabled={guardando}>
              Cancelar
            </Button>
          </div>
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

      <DescargarBoletosEscaner codigoEvento={codigoEvento} version={versionDescarga} />

      <CodigosRepetidosPanel codigoEvento={codigoEvento} resultadoInicial={conflictos} version={versionDescarga} />

      {detalle && (detalle.total > 0 || buscado) && (
        <div className="mt-3">
          <Typography variant="subtitle1" className="mb-2">Boletos uno por uno</Typography>
          <form className="d-flex gap-2 mb-2" onSubmit={(e) => { e.preventDefault(); setPaginaDetalle(1); setBuscado(buscar.trim()); }}>
            <TextField size="small" label="Buscar código, sección, asiento o a quién se reservó" value={buscar}
              onChange={(e) => setBuscar(e.target.value)} sx={{ minWidth: 280 }} />
            <Button type="submit" variant="outlined">Buscar</Button>
          </form>
          <TablaCorta vacioTexto="No hay boletos con esa búsqueda." total={detalle.data.length}
            encabezados={["Código de barras", "Sección", "Fila/Asiento", "Estado", ...(detalle.columnasDescripcion ? ["Impreso como", "Reservado a"] : [])]}
            filas={detalle.data.map((b) => [b.codigo_barras, b.seccion, b.fila_asiento, b.estado,
              ...(detalle.columnasDescripcion ? [b.impreso_como, b.reservado_a] : [])])} />
          <div className="d-flex gap-2 align-items-center">
            <Button size="small" disabled={paginaDetalle <= 1} onClick={() => setPaginaDetalle((p) => p - 1)}>Anterior</Button>
            <Typography variant="body2">Página {paginaDetalle} de {totalPaginas} ({detalle.total} boletos)</Typography>
            <Button size="small" disabled={paginaDetalle >= totalPaginas} onClick={() => setPaginaDetalle((p) => p + 1)}>Siguiente</Button>
          </div>
        </div>
      )}
    </div>
  );
}

// Tabla con scroll; el servidor manda como maximo 500 filas para mostrar
function TablaCorta({ encabezados, filas, total, vacioTexto }) {
  if (!filas.length) return <Typography variant="body2" className="mb-2">{vacioTexto}</Typography>;
  return (
    <div className="table-responsive mb-2" style={{ maxHeight: 320, overflowY: "auto" }}>
      <table className="table table-sm table-striped">
        <thead><tr>{encabezados.map((h) => <th key={h}>{h}</th>)}</tr></thead>
        <tbody>
          {filas.map((f, i) => <tr key={i}>{f.map((v, j) => <td key={j}>{v ?? ""}</td>)}</tr>)}
        </tbody>
      </table>
      {total > filas.length && <small>Mostrando {filas.length} de {total}.</small>}
    </div>
  );
}

export default BoletosFisicosPanel;
