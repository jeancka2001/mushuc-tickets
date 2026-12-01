import { useState } from "react";
import { Alert, Box, Button, Chip, Paper, Typography } from "@mui/material";
import { COLOR, dinero, etiqueta, formatearFecha, resumenDocs } from "../Devoluciones/estados";
import VisorArchivo from "../Devoluciones/VisorArchivo";
import { BlobArchivoCliente, BlobComprobante } from "utils/DevolucionQuery";
import { tamanoLegible } from "utils/archivoBase64";

/* Pestaña "Devoluciones" de la ficha del cliente: si pidio devolucion, en que estado va y su detalle. Solo lectura:
   los cambios de estado, documentos y comentarios se hacen en la pagina Devoluciones ("Gestionar"). */

const Dato = ({ titulo, children }) => (
    <Box minWidth={0}>
        <Typography variant="caption" color="text.secondary" display="block" sx={{ lineHeight: 1.3 }}>{titulo}</Typography>
        <Typography variant="body2" component="div" fontWeight={500} sx={{ overflowWrap: "anywhere" }}>{children || "—"}</Typography>
    </Box>
)

const Solicitud = ({ s, onGestionar }) => {
    const [visor, setVisor] = useState(null) // { lista, indice }
    const resuelta = s.estado === "Devuelta"
    const docs = resumenDocs(s)
    const archivos = (s.archivos || []).map((x) => ({ clave: `c${x.id}`, nombre: x.nombre, tipo: x.tipo, detalle: `${tamanoLegible(x.tamano)} · ${formatearFecha(x.fecha)}`, cargar: () => BlobArchivoCliente(s.codigoEvento, x.id) }))
    const comprobantes = (s.comprobantes || []).map((c) => ({ clave: `r${c.id}`, nombre: c.nombre, tipo: c.tipo, detalle: `${tamanoLegible(c.tamano)} · ${formatearFecha(c.fecha)}`, cargar: () => BlobComprobante(s.codigoEvento, c.id) }))
    return (
        <Paper variant="outlined" sx={{ p: 2, mb: 2, textAlign: "left" }}>
            <Box display="flex" alignItems="center" gap={1} flexWrap="wrap" mb={1.5}>
                <Box minWidth={0}>
                    <Typography variant="subtitle1" fontWeight={700} sx={{ lineHeight: 1.3, overflowWrap: "anywhere" }}>{s.evento}</Typography>
                    <Typography variant="caption" color="text.secondary">{s.codigo} · solicitada el {formatearFecha(s.fecha)}</Typography>
                </Box>
                <Chip size="small" color={COLOR[s.estado]} label={etiqueta(s.estado)} />
                {resuelta ? <Chip size="small" variant="outlined" color={s.compra_anulada ? "success" : "warning"} label={s.compra_anulada ? "Devolución completada · QR cambiado" : "Falta completar la devolución"} /> : null}
                <Box flexGrow={1} />
                <Button size="small" variant="outlined" onClick={() => onGestionar(s)}>Gestionar</Button>
            </Box>

            <Box sx={{ display: "grid", gap: 1.75, gridTemplateColumns: { xs: "1fr 1fr", md: "repeat(4, minmax(0, 1fr))" } }}>
                <Dato titulo="Entradas">{s.cantidad}</Dato>
                <Dato titulo="Valor de las entradas">{dinero(s.valor)}</Dato>
                <Dato titulo="Total pagado (con comisiones)">{dinero(s.total_pagado)}</Dato>
                <Dato titulo={resuelta ? "Valor devuelto" : "Código(s) de compra"}>{resuelta ? dinero(s.res_monto ?? s.valor) : (s.compra_ids || []).join(", ")}</Dato>
                <Dato titulo="Banco">{s.banco}{s.tipo_cuenta ? ` · ${s.tipo_cuenta}` : ""}</Dato>
                <Dato titulo="Número de cuenta">{s.numero_cuenta}</Dato>
                <Dato titulo="Titular">{s.titular}{s.cedula_titular ? ` (${s.cedula_titular})` : ""}</Dato>
                <Dato titulo={resuelta ? "Resuelto el" : "Última actualización"}>{formatearFecha(resuelta ? s.res_en : s.actualizado)}</Dato>
            </Box>

            {s.titular_distinto ? <Alert severity="warning" sx={{ mt: 1.5 }}>La cuenta es de otra persona (la cédula del titular no es la del comprador).</Alert> : null}

            {(s.ventas || []).map((v) => (
                <Box key={v.id} mt={1.5} pt={1.5} sx={{ borderTop: "1px dashed", borderColor: "divider" }}>
                    <Typography variant="body2" fontWeight={700}>Compra {v.id} · {dinero(v.total_pago)} · {v.estado_pago || "—"}</Typography>
                    <Typography variant="body2" color="text.secondary">
                        {[v.forma_pago, v.fecha, (v.detalle || []).map((x) => `${x.localidad} × ${x.cantidad}${x.sillas ? ` (${x.sillas})` : ""}`).join("; ")].filter(Boolean).join(" · ")}
                    </Typography>
                </Box>
            ))}

            <Box mt={1.5} pt={1.5} sx={{ borderTop: "1px dashed", borderColor: "divider", display: "grid", gap: 1.25 }}>
                {s.observacion ? <Dato titulo="Comentario del cliente">{s.observacion}</Dato> : null}
                {s.nota ? <Dato titulo="Nota del equipo (transferencia o motivo)">{s.nota}</Dato> : null}
                {(s.comentarios || []).length ? (
                    <Dato titulo="Comentarios del equipo">
                        {s.comentarios.map((c, i) => <div key={i}>{c.autor} · {formatearFecha(c.fecha)}: {c.texto}</div>)}
                    </Dato>
                ) : null}
                <Box display="flex" alignItems="center" gap={1} flexWrap="wrap">
                    <Chip size="small" color={docs.color} label={docs.texto} />
                    {archivos.length
                        ? <Button size="small" onClick={() => setVisor({ lista: archivos, indice: 0 })}>Ver archivos del cliente ({archivos.length})</Button>
                        : <Typography variant="caption" color="text.secondary">El cliente no ha entregado archivos.</Typography>}
                    {comprobantes.length ? <Button size="small" onClick={() => setVisor({ lista: comprobantes, indice: 0 })}>Ver comprobante de la devolución</Button> : null}
                </Box>
            </Box>

            {visor ? <VisorArchivo archivos={visor.lista} indice={visor.indice} onIndice={(indice) => setVisor(indice < 0 ? null : { ...visor, indice })} onCerrar={() => setVisor(null)} /> : null}
        </Paper>
    )
}

export default function DevolucionesCliente({ solicitudes, cargando, error, onReintentar, onGestionar, vacio = "Este cliente no tiene solicitudes de devolución." }) {
    if (cargando) return <Typography variant="body2" color="text.secondary" py={2}>Consultando devoluciones…</Typography>
    if (error) return <Alert severity="warning" sx={{ my: 2 }} action={<Button size="small" onClick={onReintentar}>Reintentar</Button>}>{error}</Alert>
    if (!solicitudes.length) return <Alert severity="info" sx={{ my: 2 }}>{vacio}</Alert>
    return (
        <Box py={2}>
            {solicitudes.map((s) => <Solicitud key={s.id} s={s} onGestionar={onGestionar} />)}
        </Box>
    )
}
