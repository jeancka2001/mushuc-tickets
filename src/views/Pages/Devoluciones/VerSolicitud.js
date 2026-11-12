import { useEffect, useState } from "react";
import {
    Alert, Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, Divider, MenuItem, Table, TableBody, TableCell, TableRow, TextField, Typography,
} from "@mui/material";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import { AYUDA_ESTADO, COLOR, ESTADOS, dinero, formatearFecha, resumenDocs } from "./estados";
import { AbrirArchivoCliente } from "utils/DevolucionQuery";
import { tamanoLegible } from "utils/archivoBase64";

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

export default function VerSolicitud({ solicitud, onCerrar, onGuardarEstado, onComentar, onAnularCompra, onCopiado, onDocumentos, codigoEvento, anterior, siguiente }) {
    const [estado, setEstado] = useState("Pendiente")
    const [nota, setNota] = useState("")
    const [comentario, setComentario] = useState("")
    const [guardando, setGuardando] = useState(false)
    const [comentando, setComentando] = useState(false)
    const id = solicitud?.id
    // Al abrir otra solicitud (o al guardarse una) se vuelve a cargar su estado y su nota
    useEffect(() => { if (solicitud) { setEstado(solicitud.estado); setNota(solicitud.nota || ""); setComentario("") } }, [id, solicitud?.estado, solicitud?.nota]) // eslint-disable-line
    if (!solicitud) return null
    const s = solicitud
    const sinGuardar = estado !== s.estado || (nota || "") !== (s.nota || "")
    const copiar = (texto, que) => navigator.clipboard?.writeText(String(texto)).then(() => onCopiado && onCopiado(`${que} copiado.`))

    return (
        <Dialog open onClose={onCerrar} fullWidth maxWidth="md" scroll="paper">
            <DialogTitle sx={{ display: "flex", alignItems: "center", gap: 1.5, flexWrap: "wrap" }}>
                <span>{s.codigo} · {s.nombre}</span>
                <Chip size="small" color={COLOR[s.estado]} label={s.estado === "Devuelta" ? "Devuelta ✓" : s.estado} />
                {s.estado === "Devuelta" ? <Chip size="small" variant="outlined" color={s.compra_anulada ? "success" : "warning"} label={s.compra_anulada ? "Compra anulada · QR cambiado" : "Compra sin anular"} /> : null}
                <Box flexGrow={1} />
                <Button size="small" disabled={!anterior} onClick={() => anterior && anterior()}>‹ Anterior</Button>
                <Button size="small" disabled={!siguiente} onClick={() => siguiente && siguiente()}>Siguiente ›</Button>
            </DialogTitle>
            <DialogContent dividers>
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
                            {ESTADOS.map((e) => <MenuItem key={e} value={e}>{e}</MenuItem>)}
                        </TextField>
                        <TextField size="small" label="Nota (ej. número de transferencia o motivo)" value={nota} onChange={(e) => setNota(e.target.value)} inputProps={{ maxLength: 500 }} sx={{ flex: 1, minWidth: 240 }} />
                        <Button variant="contained" disabled={!sinGuardar || guardando} onClick={async () => { setGuardando(true); await onGuardarEstado(s, estado, nota); setGuardando(false) }}>{guardando ? "Guardando…" : "Guardar estado"}</Button>
                    </Box>
                    <Alert severity={estado === "Devuelta" ? "success" : "info"} sx={{ mt: 1.5 }}>{AYUDA_ESTADO[estado]}</Alert>
                    {s.estado === "Devuelta" && !s.compra_anulada ? (
                        <Alert severity="warning" sx={{ mt: 1.5 }} action={<Button color="error" variant="contained" size="small" disabled={sinGuardar} onClick={() => onAnularCompra(s)}>Anular compra</Button>}>
                            Ya se devolvió el dinero: anula la compra para liberar los asientos y <b>cambiar el QR</b> de cada entrada, así el boleto del cliente no pasa en los escáneres.
                        </Alert>
                    ) : null}
                    {s.compra_anulada && s.anulacion_detalle ? <Typography variant="caption" color="text.secondary" display="block" mt={1}>{s.anulacion_detalle}</Typography> : null}
                </Seccion>

                <Seccion titulo="Documentos para firmar">
                    {(() => { const d = resumenDocs(s); return (
                        <>
                            <Box display="flex" gap={1} alignItems="center" flexWrap="wrap" mb={1}>
                                <Chip size="small" color={d.color} label={d.texto} />
                                {s.docs_enviado_en ? <Typography variant="caption" color="text.secondary">{formatearFecha(s.docs_enviado_en)}</Typography> : null}
                                <Chip size="small" color={d.recibidos ? "success" : "default"} variant={d.recibidos ? "filled" : "outlined"} label={d.recibidos ? `Subió ${d.recibidos} de 3 archivos` : "El cliente aún no sube archivos"} />
                                <Box flexGrow={1} />
                                <Button size="small" variant="outlined" onClick={() => onDocumentos && onDocumentos(s)}>{s.docs_estado ? "Reenviar / enviar otros documentos" : "Enviar documentos para firmar"}</Button>
                            </Box>
                            {s.docs_detalle ? <Alert severity="warning" sx={{ mb: 1 }}>{s.docs_detalle}</Alert> : null}
                            {(s.docs_nombres || []).length ? <Typography variant="body2" color="text.secondary" mb={1}>Enviados: {s.docs_nombres.join(", ")}</Typography> : null}
                        </>) })()}
                    {(s.archivos || []).map((a) => (
                        <Box key={a.id} display="flex" alignItems="center" gap={1} py={0.5} flexWrap="wrap">
                            <span>📎 {a.nombre}</span>
                            <Typography variant="caption" color="text.secondary">{tamanoLegible(a.tamano)} · {formatearFecha(a.fecha)}</Typography>
                            <Box flexGrow={1} />
                            <Button size="small" onClick={() => AbrirArchivoCliente(codigoEvento, a.id, a.nombre, false)}>Ver</Button>
                            <Button size="small" onClick={() => AbrirArchivoCliente(codigoEvento, a.id, a.nombre, true)}>Descargar</Button>
                        </Box>
                    ))}
                    {s.docs_link ? <Button size="small" sx={{ mt: 0.5 }} startIcon={<ContentCopyIcon fontSize="small" />} onClick={() => copiar(s.docs_link, "Enlace del cliente")}>Copiar el enlace privado del cliente (para mandarlo por WhatsApp)</Button> : null}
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
            <DialogActions><Button onClick={onCerrar}>Cerrar</Button></DialogActions>
        </Dialog>
    )
}
