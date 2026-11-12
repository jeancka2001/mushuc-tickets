import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
    Alert, Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, Divider, MenuItem, Table, TableBody, TableCell, TableRow, TextField, Typography,
} from "@mui/material";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import RefreshIcon from "@mui/icons-material/Refresh";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import { AYUDA_ESTADO, COLOR, ESTADOS, dinero, etiqueta, formatearFecha, resumenDocs } from "./estados";
import { BlobArchivoCliente, guardarBlob } from "utils/DevolucionQuery";
import { buscarcliente } from "utils/Querypanelsigui";
import { tamanoLegible } from "utils/archivoBase64";
import VisorArchivo from "./VisorArchivo";
import { IconoArchivo } from "./DocumentosFirma";

/* Ver una solicitud en grande: datos del cliente, la cuenta, la venta (tipo de pago, totales, comisiones...), cambiar el estado,
   comentarios del equipo y anular la compra una vez devuelto el dinero. */

function Fila({ titulo, children }) {
    return (
        <TableRow>
            <TableCell sx={{ width: "42%", color: "text.secondary", border: 0, py: 0.5, pl: 0 }}>{titulo}</TableCell>
            <TableCell sx={{ border: 0, py: 0.5, fontWeight: 500, overflowWrap: "anywhere" }}>{children}</TableCell>
        </TableRow>
    )
}
const Seccion = ({ titulo, children }) => (
    <Box mb={2.5}>
        <Typography variant="overline" color="text.secondary" sx={{ letterSpacing: "0.1em" }}>{titulo}</Typography>
        <Divider sx={{ mb: 0.5 }} />
        {children}
    </Box>
)

export default function VerSolicitud({ solicitud, onCerrar, onGuardarEstado, onComentar, onAnularCompra, onActualizar, actualizando, onCopiado, onDocumentos, codigoEvento, anterior, siguiente }) {
    const [estado, setEstado] = useState("Pendiente")
    const [nota, setNota] = useState("")
    const [comentario, setComentario] = useState("")
    const [guardando, setGuardando] = useState(false)
    const [comentando, setComentando] = useState(false)
    const [visor, setVisor] = useState(-1)
    const [yendo, setYendo] = useState(false)
    const [errorIr, setErrorIr] = useState("")
    const navigate = useNavigate()
    const id = solicitud?.id
    // Al abrir otra solicitud (o al guardarse una) se vuelve a cargar su estado y su nota
    useEffect(() => { if (solicitud) { setEstado(solicitud.estado); setNota(solicitud.nota || ""); setComentario(""); setVisor(-1) } }, [id, solicitud?.estado, solicitud?.nota]) // eslint-disable-line
    if (!solicitud) return null
    const s = solicitud
    const sinGuardar = estado !== s.estado || (nota || "") !== (s.nota || "")
    // "Ir a compra": igual que el buscador del panel, se busca al cliente por su cedula y se abre su pagina (ahi estan sus compras)
    const irACompra = async () => {
        setYendo(true); setErrorIr("")
        try {
            const r = await buscarcliente({ cedula: String(s.cedula || "").trim(), email: "" })
            if (r?.data?.nombreCompleto != null && r.data.id) {
                sessionStorage.setItem("Suscritorid", JSON.stringify(r.data))
                navigate("/admin/suscritor/" + r.data.id)
                return
            }
            setErrorIr("No se encontró un cliente registrado con la cédula " + s.cedula + ".")
        } catch (_e) { setErrorIr("No se pudo abrir al cliente. Inténtalo de nuevo.") }
        setYendo(false)
    }
    const pendientesAnular = (s.ventas || []).length ? (s.ventas || []).some((v) => v.estado_pago !== "Anulado") : !s.compra_anulada
    const puedeAnular = s.estado === "Devuelta" && !s.compra_anulada && pendientesAnular && !sinGuardar
    const copiar = (texto, que) => navigator.clipboard?.writeText(String(texto)).then(() => onCopiado && onCopiado(`${que} copiado.`))

    return (
        <Dialog open onClose={onCerrar} fullWidth maxWidth="md" scroll="paper">
            <DialogTitle sx={{ display: "flex", alignItems: "center", gap: 1.5, flexWrap: "wrap" }}>
                <span>{s.codigo} · {s.nombre}</span>
                <Chip size="small" color={COLOR[s.estado]} label={s.estado === "Devuelta" ? "Resuelto ✓" : etiqueta(s.estado)} />
                {s.estado === "Devuelta" ? <Chip size="small" variant="outlined" color={s.compra_anulada ? "success" : "warning"} label={s.compra_anulada ? "Compra anulada · QR cambiado" : "Compra sin anular"} /> : null}
                <Button size="small" variant="outlined" startIcon={<RefreshIcon fontSize="small" />} disabled={actualizando || !onActualizar} onClick={() => onActualizar && onActualizar()}>{actualizando ? "Actualizando…" : "Actualizar"}</Button>
                <Box flexGrow={1} />
                <Button size="small" disabled={!anterior} onClick={() => anterior && anterior()}>‹ Anterior</Button>
                <Button size="small" disabled={!siguiente} onClick={() => siguiente && siguiente()}>Siguiente ›</Button>
            </DialogTitle>
            <DialogContent dividers>
                {errorIr ? <Alert severity="warning" sx={{ mb: 2 }} onClose={() => setErrorIr("")}>{errorIr}</Alert> : null}
                <Box display="grid" gap={3} sx={{ gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" } }}>
                    <Box>
                        <Seccion titulo="Cliente">
                            <Table size="small"><TableBody>
                                <Fila titulo="Nombre">{s.nombre}</Fila>
                                <Fila titulo="Cédula / RUC">{s.cedula}</Fila>
                                <Fila titulo="Correo">{s.email}</Fila>
                                <Fila titulo="Celular">{s.telefono}</Fila>
                                <Fila titulo="Solicitud enviada">{formatearFecha(s.fecha)}</Fila>
                                {s.observacion ? <Fila titulo="Comentario del cliente">{s.observacion}</Fila> : null}
                            </TableBody></Table>
                        </Seccion>

                        <Seccion titulo="Cuenta para devolver el dinero">
                            <Table size="small"><TableBody>
                                <Fila titulo="Banco">{s.banco}</Fila>
                                <Fila titulo="Tipo de cuenta">{s.tipo_cuenta}</Fila>
                                <Fila titulo="Número de cuenta">
                                    <Box display="flex" alignItems="center" gap={1}><b style={{ fontSize: "1.1rem", letterSpacing: "0.04em" }}>{s.numero_cuenta}</b>
                                        <Button size="small" startIcon={<ContentCopyIcon fontSize="small" />} onClick={() => copiar(s.numero_cuenta, "Número de cuenta")}>Copiar</Button></Box>
                                </Fila>
                                <Fila titulo="Titular">{s.titular}</Fila>
                                <Fila titulo="Cédula del titular">{s.cedula_titular}</Fila>
                            </TableBody></Table>
                            {s.titular_distinto ? <Alert severity="warning" icon={<WarningAmberIcon />} sx={{ mt: 1 }}>La cuenta es de otra persona (la cédula del titular no es la del comprador). Confirma con el cliente antes de transferir.</Alert> : null}
                        </Seccion>
                    </Box>

                    <Box>
                        <Seccion titulo="Devolución">
                            <Table size="small"><TableBody>
                                <Fila titulo="Entradas de este evento">{s.cantidad}</Fila>
                                <Fila titulo="Valor de las entradas"><b>{dinero(s.valor)}</b></Fila>
                                <Fila titulo="Total pagado (con comisiones)">{dinero(s.total_pagado)}</Fila>
                                <Fila titulo="Comisiones cobradas">{dinero(s.comisiones)}</Fila>
                                {s.compra_ids && s.compra_ids.length ? <Fila titulo="Código(s) de compra"><b>{s.compra_ids.join(", ")}</b></Fila> : null}
                            </TableBody></Table></Seccion>
                        {(s.ventas || []).length ? (s.ventas || []).map((v) => (
                            <Seccion key={v.id} titulo={`Venta · compra ${v.id}`}>
                                <Table size="small"><TableBody>
                                    <Fila titulo="Fecha de la compra">{v.fecha}</Fila>
                                    <Fila titulo="Tipo de pago">{v.forma_pago || "—"}</Fila>
                                    <Fila titulo="Estado del pago">{v.estado_pago || "—"}</Fila>
                                    {v.numero_transaccion ? <Fila titulo="N° de transacción">{v.numero_transaccion}</Fila> : null}
                                    {v.canal ? <Fila titulo="Canal de venta">{v.canal}</Fila> : null}
                                    <Fila titulo="Entradas (de este evento)">{v.entradas}</Fila>
                                    {(v.detalle || []).map((d, i) => <Fila key={i} titulo={i === 0 ? "Localidad y sillas" : ""}>{d.localidad} × {d.cantidad}{d.sillas ? ` (${d.sillas})` : ""}</Fila>)}
                                    <Fila titulo="Valor de las entradas">{dinero(v.valor_entradas)}</Fila>
                                    <Fila titulo="Subtotal">{dinero(v.subtotal)}</Fila>
                                    <Fila titulo="IVA">{dinero(v.iva)}</Fila>
                                    <Fila titulo="Comisión bancaria">{dinero(v.comision_bancaria)}</Fila>
                                    <Fila titulo="Comisión del boleto">{dinero(v.comision_boleto)}</Fila>
                                    <Fila titulo="Total pagado"><b>{dinero(v.total_pago)}</b></Fila>
                                </TableBody></Table>
                                {v.incluye_otros_eventos ? <Alert severity="info" sx={{ mt: 1 }}>Esta compra también tiene entradas de otro evento: el total pagado incluye esas entradas. Devuelve solo lo de este evento.</Alert> : null}
                            </Seccion>
                        )) : <Alert severity="info">No se encontraron los datos de la venta.</Alert>}
                    </Box>
                </Box>

                <Divider sx={{ my: 1 }} />
                <Seccion titulo="Estado de la devolución">
                    <Box display="flex" gap={1.5} flexWrap="wrap" alignItems="flex-start">
                        <TextField select size="small" label="Estado" value={estado} onChange={(e) => setEstado(e.target.value)} sx={{ minWidth: 200 }}>
                            {ESTADOS.map((e) => <MenuItem key={e} value={e}>{etiqueta(e)}</MenuItem>)}
                        </TextField>
                        <TextField size="small" label="Nota (ej. número de transferencia o motivo)" value={nota} onChange={(e) => setNota(e.target.value)} inputProps={{ maxLength: 500 }} sx={{ flex: 1, minWidth: 240 }} />
                        <Button variant="contained" disabled={!sinGuardar || guardando} onClick={async () => { setGuardando(true); await onGuardarEstado(s, estado, nota); setGuardando(false) }}>{guardando ? "Guardando…" : "Guardar estado"}</Button>
                    </Box>
                    <Alert severity={estado === "Devuelta" ? "success" : "info"} sx={{ mt: 1.5 }}>{AYUDA_ESTADO[estado]}</Alert>
                    {s.estado === "Devuelta" && !s.compra_anulada ? (
                        <Alert severity="warning" sx={{ mt: 1.5 }}>
                            Ya se devolvió el dinero: usa «Anular compra» (abajo) para liberar los asientos y <b>cambiar el QR</b> de cada entrada, así el boleto del cliente no pasa en los escáneres.
                        </Alert>
                    ) : null}
                    {s.compra_anulada && s.anulacion_detalle ? <Typography variant="caption" color="text.secondary" display="block" mt={1}>{s.anulacion_detalle}</Typography> : null}
                </Seccion>

                <Seccion titulo="Documentos para firmar y archivos del cliente">
                    {(() => {
                        const d = resumenDocs(s)
                        const archivos = s.archivos || []
                        const rondas = [...new Set(archivos.map((x) => x.ronda || 1))].sort((x, y) => x - y)
                        const descargarUno = async (x) => { try { guardarBlob(await BlobArchivoCliente(codigoEvento, x.id), x.nombre) } catch (_e) { /* el visor muestra el error al abrir */ } }
                        return (
                            <>
                                <Box display="flex" gap={1} alignItems="center" flexWrap="wrap" mb={1.5}>
                                    <Chip size="small" color={d.color} label={d.texto} />
                                    {s.docs_enviado_en ? <Typography variant="caption" color="text.secondary">Enlace enviado el {formatearFecha(s.docs_enviado_en)}</Typography> : null}
                                    <Chip size="small" color={archivos.length ? "success" : "default"} variant={archivos.length ? "filled" : "outlined"} label={archivos.length ? `Entregó ${archivos.length} archivo(s)` : "Aún no entrega archivos"} />
                                    {s.docs_estado === "Enviado" && s.docs_subida_abierta ? <Chip size="small" variant="outlined" color="info" label="Esperando que los suba" /> : null}
                                </Box>
                                {s.docs_detalle ? <Alert severity="warning" sx={{ mb: 1.5 }}>{s.docs_detalle}</Alert> : null}
                                {(s.docs_nombres || []).length ? <Typography variant="body2" color="text.secondary" mb={1.5}>Documentos enviados para firmar: {s.docs_nombres.join(", ")}</Typography> : null}

                                {rondas.map((r) => {
                                    const delaRonda = archivos.filter((x) => (x.ronda || 1) === r)
                                    return (
                                        <Box key={r} mb={1.5}>
                                            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>Envío {r}{delaRonda[0] ? ` · ${formatearFecha(delaRonda[0].fecha)}` : ""}</Typography>
                                            {delaRonda.map((x) => (
                                                <Box key={x.id} display="flex" alignItems="center" gap={1} py={0.75} sx={{ borderBottom: "1px solid", borderColor: "divider" }}>
                                                    <IconoArchivo tipo={x.tipo} nombre={x.nombre} fontSize="small" color="action" />
                                                    <Box flexGrow={1} minWidth={0}>
                                                        <Typography variant="body2" sx={{ overflowWrap: "anywhere" }}>{x.nombre}</Typography>
                                                        <Typography variant="caption" color="text.secondary">{tamanoLegible(x.tamano)}</Typography>
                                                    </Box>
                                                    <Button size="small" variant="contained" disableElevation onClick={() => setVisor(archivos.findIndex((y) => y.id === x.id))}>Ver</Button>
                                                    <Button size="small" onClick={() => descargarUno(x)}>Descargar</Button>
                                                </Box>
                                            ))}
                                        </Box>
                                    )
                                })}
                                {!archivos.length ? <Typography variant="body2" color="text.secondary" mb={1.5}>Cuando el cliente entregue sus archivos los verás aquí, y la solicitud pasará sola a «Documentos recibidos».</Typography> : null}

                                <Box display="flex" gap={1} flexWrap="wrap">
                                    <Button size="small" variant={s.docs_estado ? "outlined" : "contained"} onClick={() => onDocumentos && onDocumentos(s, false)}>{s.docs_estado ? "Reenviar el enlace" : "Enviar documentos para firmar"}</Button>
                                    {archivos.length ? <Button size="small" variant="outlined" onClick={() => onDocumentos && onDocumentos(s, true)}>Pedir nuevos archivos (nuevo enlace)</Button> : null}
                                    {s.docs_link ? <Button size="small" startIcon={<ContentCopyIcon fontSize="small" />} onClick={() => copiar(s.docs_link, "Enlace del cliente")}>Copiar enlace</Button> : null}
                                </Box>
                                {archivos.length ? <Typography variant="caption" color="text.secondary" display="block" mt={1}>Los archivos entregados no se pueden borrar. Si el cliente se equivocó, «Pedir nuevos archivos» le envía otro enlace y conserva los anteriores.</Typography> : null}
                                {visor >= 0 ? (
                                    <VisorArchivo indice={visor} onIndice={setVisor} onCerrar={() => setVisor(-1)}
                                        archivos={archivos.map((x) => ({ clave: `c${x.id}`, nombre: x.nombre, tipo: x.tipo, detalle: `${tamanoLegible(x.tamano)} · ${formatearFecha(x.fecha)}`, cargar: () => BlobArchivoCliente(codigoEvento, x.id) }))} />
                                ) : null}
                            </>
                        )
                    })()}
                </Seccion>

                <Seccion titulo={`Comentarios del equipo (${(s.comentarios || []).length})`}>
                    {(s.comentarios || []).map((c, i) => (
                        <Box key={i} py={0.75}>
                            <Typography variant="caption" color="text.secondary">{c.autor} · {formatearFecha(c.fecha)}</Typography>
                            <Typography variant="body2">{c.texto}</Typography>
                        </Box>
                    ))}
                    <Box display="flex" gap={1.5} mt={1} alignItems="flex-start">
                        <TextField fullWidth size="small" multiline minRows={2} label="Nuevo comentario" value={comentario} onChange={(e) => setComentario(e.target.value)} inputProps={{ maxLength: 1000 }} />
                        <Button variant="outlined" disabled={!comentario.trim() || comentando} onClick={async () => { setComentando(true); const ok = await onComentar(s, comentario); if (ok !== false) setComentario(""); setComentando(false) }}>Comentar</Button>
                    </Box>
                    <Typography variant="caption" color="text.secondary">Quedan en el historial con tu nombre y la hora; no se editan ni se borran. El cliente no los ve.</Typography>
                </Seccion>
            </DialogContent>
            <DialogActions sx={{ px: 3, py: 1.5, gap: 1, flexWrap: "wrap" }}>
                <Button variant="contained" color="success" disableElevation disabled={s.estado === "Devuelta" || guardando}
                    onClick={async () => { if (!window.confirm(`¿Marcar la solicitud ${s.codigo} como Resuelto?`)) return; setGuardando(true); await onGuardarEstado(s, "Devuelta", nota); setGuardando(false) }}>
                    {s.estado === "Devuelta" ? "Ya está resuelto" : "Cambiar a Resuelto"}
                </Button>
                <Button variant="outlined" disabled={yendo} onClick={irACompra}>{yendo ? "Abriendo…" : "Ir a compra"}</Button>
                <Button variant="outlined" color="error" disabled={!puedeAnular} onClick={() => onAnularCompra(s)}
                    title={s.compra_anulada ? "La compra ya está anulada" : s.estado !== "Devuelta" ? "Primero cambia la solicitud a Resuelto" : sinGuardar ? "Guarda los cambios primero" : ""}>
                    {s.compra_anulada ? "Compra anulada" : "Anular compra"}
                </Button>
                <Box flexGrow={1} />
                <Button onClick={onCerrar}>Cerrar</Button>
            </DialogActions>
        </Dialog>
    )
}
