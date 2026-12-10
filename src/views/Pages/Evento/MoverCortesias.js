import React, { useEffect, useMemo, useState } from "react";
import { Alert, Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, TextField, Typography } from "@mui/material";
import { moverCortesias } from "utils/BoletosFisicosQuery";
import { logWithCallback } from "utilsstile.js/style";
import { armarPedido, cortesiasDe, etiquetaSilla, idDeSilla, libresDe } from "./moverCortesiasUtil";

/* Mover cortesias de silla (solo admin): una silla ocupada SIN compra (cortesia con nombre, con boleto fisico o digital)
   pasa a otra silla LIBRE de la misma localidad con su nombre, su codigo / QR y su boleto de puerta. Se puede mover una o
   varias a la vez (van a las sillas siguientes del mismo grupo). Primero se revisa, despues se confirma. */

const TIPO = { fisico: "Boleto físico", digital: "Boleto digital", bloqueo: "Bloqueada" };

function MoverCortesias({ abierto, onClose, items, localidades, inicial, onMovido, codigoEvento }) {
  const [idLocalidad, setIdLocalidad] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const [sinNombre, setSinNombre] = useState(false);
  const [elegidas, setElegidas] = useState([]);
  const [destino, setDestino] = useState("");
  const [revision, setRevision] = useState(null); // { success, message, movimientos }
  const [ocupado, setOcupado] = useState("");
  const [listo, setListo] = useState("");

  // Localidades del evento donde puede haber cortesias (con asientos reales)
  const opciones = useMemo(() => (localidades || []).filter((l) => l && l.localidad), [localidades]);

  useEffect(() => {
    if (!abierto) return;
    const idInicial = inicial && inicial.idLocalidad ? String(inicial.idLocalidad) : (opciones[0] ? String(opciones[0].localidad) : "");
    setIdLocalidad(idInicial);
    setElegidas(inicial && inicial.idSilla ? [Number(inicial.idSilla)] : []);
    setBusqueda(""); setSinNombre(false); setDestino(""); setRevision(null); setOcupado(""); setListo("");
  }, [abierto, inicial, opciones]);

  const cortesias = useMemo(() => cortesiasDe(items, idLocalidad, { conNombre: !sinNombre, busqueda }), [items, idLocalidad, sinNombre, busqueda]);
  const libres = useMemo(() => libresDe(items, idLocalidad), [items, idLocalidad]);
  const porId = useMemo(() => new Map((items || []).map((it) => [idDeSilla(it), it])), [items]);

  const cambiar = (fn) => { setRevision(null); setListo(""); fn(); };
  const alternar = (id) => cambiar(() => setElegidas((e) => (e.includes(id) ? e.filter((x) => x !== id) : [...e, id])));
  const marcarVisibles = () => cambiar(() => setElegidas((e) => [...new Set([...e, ...cortesias.map(idDeSilla)])]));

  const pedir = async (aplicar) => {
    setOcupado(aplicar ? "aplicando" : "revisando");
    setListo("");
    try {
      const r = await moverCortesias(armarPedido({ idLocalidad, origenes: elegidas, destinoInicial: destino, aplicar, codigoEvento }));
      setRevision(r);
      if (r && r.aplicado) {
        setListo(r.message || "Listo, las sillas se movieron.");
        setElegidas([]); setDestino("");
        if (onMovido) onMovido();
      }
    } catch (error) {
      logWithCallback({ modulo: "MoverCortesias.pedir", error }, "error");
      setRevision({ success: false, message: "No se pudo conectar. Intenta de nuevo.", movimientos: [] });
    } finally {
      setOcupado("");
    }
  };

  const puedeRevisar = !ocupado && elegidas.length > 0 && !!destino;
  const revisionOk = !!(revision && revision.success && !revision.aplicado);

  return (
    <Dialog open={!!abierto} onClose={ocupado ? undefined : onClose} fullWidth maxWidth="md">
      <DialogTitle>Mover cortesías de silla</DialogTitle>
      <DialogContent dividers>
        <Typography variant="body2" className="mb-2">
          Elige las sillas ocupadas sin compra y la silla libre donde empiezan. Se mueve el nombre, el boleto (físico o digital) y el boleto de la puerta. Solo dentro de la misma localidad.
        </Typography>
        <div className="row g-2 mb-2">
          <div className="col-md-4">
            <TextField select SelectProps={{ native: true }} size="small" fullWidth label="Localidad" value={idLocalidad}
              onChange={(e) => cambiar(() => { setIdLocalidad(e.target.value); setElegidas([]); setDestino(""); })}>
              {opciones.map((l) => <option key={l.localidad} value={l.localidad}>{l.nombreMesa}</option>)}
            </TextField>
          </div>
          <div className="col-md-5">
            <TextField size="small" fullWidth label="Buscar por nombre, silla o código" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
          </div>
          <div className="col-md-3">
            <FormControlLabel control={<Checkbox size="small" checked={sinNombre} onChange={(e) => setSinNombre(e.target.checked)} />} label="Incluir bloqueadas sin nombre" />
          </div>
        </div>

        <div className="d-flex align-items-center justify-content-between mb-1">
          <strong>Sillas a mover ({elegidas.length})</strong>
          <span>
            <Button size="small" onClick={marcarVisibles} disabled={!cortesias.length}>Marcar las que se ven</Button>
            <Button size="small" onClick={() => cambiar(() => setElegidas([]))} disabled={!elegidas.length}>Ninguna</Button>
          </span>
        </div>
        <div style={{ maxHeight: 220, overflow: "auto", border: "1px solid #ddd", borderRadius: 6 }}>
          {cortesias.length === 0 ? (
            <div className="p-3 text-muted">No hay cortesías ocupadas sin compra en esta localidad{busqueda ? " con esa búsqueda" : ""}.</div>
          ) : (
            <table className="table table-sm table-hover mb-0">
              <tbody>
                {cortesias.map((it) => {
                  const id = idDeSilla(it);
                  return (
                    <tr key={id} onClick={() => alternar(id)} style={{ cursor: "pointer" }}>
                      <td style={{ width: 40 }}><Checkbox size="small" checked={elegidas.includes(id)} onChange={() => alternar(id)} onClick={(e) => e.stopPropagation()} /></td>
                      <td>{etiquetaSilla(it)}</td>
                      <td>{it.cedula || <span className="text-muted">(sin nombre)</span>}</td>
                      <td className="text-muted">{it.id_registra_compra || ""}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        <div className="row g-2 mt-2">
          <div className="col-md-6">
            <TextField select SelectProps={{ native: true }} size="small" fullWidth label="Empezar en la silla libre" value={destino}
              onChange={(e) => cambiar(() => setDestino(e.target.value))}
              helperText={elegidas.length > 1 ? `Se usan las ${elegidas.length} sillas siguientes del mismo grupo, en orden.` : "La cortesía pasa a esta silla."}>
              <option value="">Elige la silla destino…</option>
              {libres.map((it) => <option key={idDeSilla(it)} value={idDeSilla(it)}>{etiquetaSilla(it)}</option>)}
            </TextField>
          </div>
        </div>

        {revision && !revision.aplicado && (
          <Alert severity={revision.success ? "success" : "error"} className="mt-3">
            {revision.success ? "Revisión correcta. Esto es lo que se va a mover:" : revision.message}
          </Alert>
        )}
        {listo && <Alert severity="success" className="mt-3">{listo}</Alert>}
        {revision && revision.movimientos && revision.movimientos.length > 0 && !revision.aplicado && (
          <div style={{ maxHeight: 200, overflow: "auto" }} className="mt-2">
            <table className="table table-sm mb-0">
              <thead><tr><th>De</th><th>A</th><th>Nombre</th><th>Boleto</th><th /></tr></thead>
              <tbody>
                {revision.movimientos.map((m) => (
                  <tr key={m.id_origen} className={m.ok ? "" : "table-danger"}>
                    <td>{m.de || etiquetaSilla(porId.get(m.id_origen) || {})}</td>
                    <td>{m.a}</td>
                    <td>{m.nombre}</td>
                    <td>{m.ok ? (TIPO[m.tipo] || m.tipo) : m.message}</td>
                    <td>{m.ok ? "✓" : "✗"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={!!ocupado}>Cerrar</Button>
        <Button variant="outlined" onClick={() => pedir(false)} disabled={!puedeRevisar}>{ocupado === "revisando" ? "Revisando..." : "Revisar"}</Button>
        <Button variant="contained" color="primary" onClick={() => pedir(true)} disabled={!revisionOk || !!ocupado}>{ocupado === "aplicando" ? "Moviendo..." : "Mover"}</Button>
      </DialogActions>
    </Dialog>
  );
}

export default MoverCortesias;
