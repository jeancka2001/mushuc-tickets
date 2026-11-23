import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
    Accordion, AccordionDetails, AccordionSummary, Alert, Badge, Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Paper, Tab, Tabs, TextField, Typography,
} from "@mui/material";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import RefreshIcon from "@mui/icons-material/Refresh";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import { AYUDA_ESTADO, COLOR, ESTADOS, dinero, etiqueta, formatearFecha, resumenDocs } from "./estados";
import { BlobArchivoCliente, BlobComprobante, guardarBlob } from "utils/DevolucionQuery";
import { buscarcliente } from "utils/Querypanelsigui";
import { tamanoLegible } from "utils/archivoBase64";
import VisorArchivo from "./VisorArchivo";
import { IconoArchivo } from "./DocumentosFirma";
import Resolver from "./Resolver";

/* Ver una solicitud en grande, en dos pestañas:
   - "Datos y venta": quien es el cliente, su cuenta y lo que pago (cada compra se abre por separado).
   - "Gestión": estado y cierre de la devolucion (aviso por correo y comprobante), documentos y archivos del cliente, comentarios del equipo.
   Los botones de abajo (Resuelto, Ir a compra, Devolución completada) y el titulo con el estado se ven siempre. */

const Dato = ({ titulo, children }) => (
    <Box minWidth={0}>
        <Typography variant="caption" color="text.secondary" display="block" sx={{ lineHeight: 1.3 }}>{titulo}</Typography>
        <Typography variant="body2" component="div" fontWeight={500} sx={{ overflowWrap: "anywhere" }}>{children || "—"}</Typography>
    </Box>
)
const Datos = ({ children, columnas = 2 }) => (
    <Box sx={{ display: "grid", gap: 1.75, gridTemplateColumns: { xs: "1fr 1fr", sm: `repeat(${columnas}, minmax(0, 1fr))` } }}>{children}</Box>
)
const Tarjeta = ({ titulo, accion, children, sx }) => (
    <Paper variant="outlined" sx={{ p: 2, mb: 2, ...sx }}>
        <Box display="flex" alignItems="center" gap={1} mb={1.5} minHeight={24}>
            <Typography variant="overline" color="text.secondary" sx={{ letterSpacing: "0.1em", lineHeight: 1.4 }}>{titulo}</Typography>
            <Box flexGrow={1} />
            {accion}
        </Box>
        {children}
    </Paper>
)
const Cifra = ({ titulo, valor, destacado }) => (
    <Paper variant="outlined" sx={{ p: 1.5, bgcolor: destacado ? "action.hover" : "background.paper" }}>
        <Typography variant="caption" color="text.secondary" display="block">{titulo}</Typography>
        <Typography variant={destacado ? "h6" : "subtitle1"} fontWeight={700} sx={{ lineHeight: 1.3 }}>{valor}</Typography>
    </Paper>
)

const AVISO = {
    Enviado: { texto: "Correo enviado", color: "success" },
    Pendiente: { texto: "Enviando correo…", color: "info" },
    Rechazado: { texto: "Correo rechazado", color: "error" },
    Error: { texto: "Error al enviar el correo", color: "warning" },
}

export default function VerSolicitud({ solicitud, onCerrar, onGuardarEstado, onResolver, onComentar, onAnularCompra, onActualizar, actualizando, onCopiado, onDocumentos, codigoEvento, anterior, siguiente }) {
    const [pestana, setPestana] = useState(0)
    const [estado, setEstado] = useState("Pendiente")
    const [nota, setNota] = useState("")
    const [comentario, setComentario] = useState("")
    const [guardando, setGuardando] = useState(false)
    const [comentando, setComentando] = useState(false)
    const [visor, setVisor] = useState(-1)
    const [visorComp, setVisorComp] = useState(-1)
    const [yendo, setYendo] = useState(false)
    const [errorIr, setErrorIr] = useState("")
    const [resolviendo, setResolviendo] = useState(false)
    const navigate = useNavigate()
    const id = solicitud?.id
    // Al abrir otra solicitud (o al guardarse una) se vuelve a cargar su estado y su nota
    useEffect(() => { if (solicitud) { setEstado(solicitud.estado); setNota(solicitud.nota || ""); setComentario(""); setVisor(-1); setVisorComp(-1) } }, [id, solicitud?.estado, solicitud?.nota]) // eslint-disable-line
    useEffect(() => { setResolviendo(false) }, [id])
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
    const pendientesAnular = (s.ventas || []).length ? (s.ventas || []).some((v) => !(v.liberada ?? v.estado_pago === "Anulado")) : !s.compra_anulada
    const puedeAnular = s.estado === "Devuelta" && !s.compra_anulada && pendientesAnular && !sinGuardar
    const copiar = (texto, que) => navigator.clipboard?.writeText(String(texto)).then(() => onCopiado && onCopiado(`${que} copiado.`))
    const resuelta = s.estado === "Devuelta"
    const ventas = s.ventas || []
    const archivos = s.archivos || []
    const comprobantes = s.comprobantes || []
    const d = resumenDocs(s)
    const rondas = [...new Set(archivos.map((x) => x.ronda || 1))].sort((x, y) => x - y)
    const descargarUno = async (x) => { try { guardarBlob(await BlobArchivoCliente(codigoEvento, x.id), x.nombre) } catch (_e) { /* el visor muestra el error al abrir */ } }
    const aviso = s.res_correo_estado ? AVISO[s.res_correo_estado] || { texto: s.res_correo_estado, color: "default" } : null
    // Punto en la pestaña Gestión cuando hay algo que revisar: el cliente ya entrego archivos y aun no se resuelve
    const avisarGestion = !resuelta && archivos.length > 0

    // Al elegir "Resuelto" en la lista o con el boton de abajo se abre el cuadro de cierre (valor, comprobante, aviso al cliente)
    const guardarEstado = async () => {
        if (estado === "Devuelta" && !resuelta) { setResolviendo(true); return }
        setGuardando(true); await onGuardarEstado(s, estado, nota); setGuardando(false)
    }

    return (
        <Dialog open onClose={onCerrar} fullWidth maxWidth="md" scroll="paper">
            <DialogTitle sx={{ pb: 0 }}>
                <Box display="flex" alignItems="center" gap={1.25} flexWrap="wrap">
                    <Box minWidth={0}>
                        <Typography variant="h6" component="span" sx={{ overflowWrap: "anywhere" }}>{s.nombre}</Typography>
                        <Typography variant="caption" color="text.secondary" display="block" sx={{ lineHeight: 1.2 }}>{s.codigo} · solicitud del {formatearFecha(s.fecha)}</Typography>
                    </Box>
                    <Chip size="small" color={COLOR[s.estado]} label={resuelta ? "Resuelto ✓" : etiqueta(s.estado)} />
                    {resuelta ? <Chip size="small" variant="outlined" color={s.compra_anulada ? "success" : "warning"} label={s.compra_anulada ? "Devolución completada · QR cambiado" : "Falta completar la devolución"} /> : null}
                    <Button size="small" variant="outlined" startIcon={<RefreshIcon fontSize="small" />} disabled={actualizando || !onActualizar} onClick={() => onActualizar && onActualizar()}>{actualizando ? "Actualizando…" : "Actualizar"}</Button>
                    <Box flexGrow={1} />
                    <Button size="small" disabled={!anterior} onClick={() => anterior && anterior()}>‹ Anterior</Button>
                    <Button size="small" disabled={!siguiente} onClick={() => siguiente && siguiente()}>Siguiente ›</Button>
                </Box>
                <Tabs value={pestana} onChange={(_e, v) => setPestana(v)} sx={{ mt: 1, minHeight: 40, "& .MuiTab-root": { minHeight: 40 } }}>
                    <Tab label="Datos y venta" />
                    <Tab label={<Badge color="secondary" variant="dot" invisible={!avisarGestion} sx={{ "& .MuiBadge-badge": { right: -8, top: 2 } }}>Gestión</Badge>} />
                </Tabs>
            </DialogTitle>

            <DialogContent dividers sx={{ minHeight: { md: 430 }, bgcolor: "action.hover" }}>
                {errorIr ? <Alert severity="warning" sx={{ mb: 2 }} onClose={() => setErrorIr("")}>{errorIr}</Alert> : null}

                {pestana === 0 ? (
                    <>
                        <Box display="grid" gap={1.5} mb={2} sx={{ gridTemplateColumns: { xs: "1fr 1fr", sm: "repeat(4, 1fr)" } }}>
                            <Cifra titulo="Valor de las entradas" valor={dinero(s.valor)} destacado />
                            <Cifra titulo="Total pagado (con comisiones)" valor={dinero(s.total_pagado)} />
                            <Cifra titulo="Comisiones cobradas" valor={dinero(s.comisiones)} />
                            <Cifra titulo="Entradas de este evento" valor={s.cantidad} />
                        </Box>

                        <Box display="grid" gap={2} sx={{ gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" }, alignItems: "start" }}>
                            <Box>
                                <Tarjeta titulo="Cliente">
                                    <Datos>
                                        <Dato titulo="Nombre">{s.nombre}</Dato>
                                        <Dato titulo="Cédula / RUC">{s.cedula}</Dato>
                                        <Dato titulo="Correo">{s.email}</Dato>
                                        <Dato titulo="Celular">{s.telefono}</Dato>
                                        {s.compra_ids && s.compra_ids.length ? <Dato titulo="Código(s) de compra"><b>{s.compra_ids.join(", ")}</b></Dato> : null}
                                    </Datos>
                                    {s.observacion ? <Box mt={1.75}><Dato titulo="Comentario del cliente">{s.observacion}</Dato></Box> : null}
                                </Tarjeta>

                                <Tarjeta titulo="Cuenta para devolver el dinero" sx={{ mb: 0 }}>
                                    <Datos>
                                        <Dato titulo="Banco">{s.banco}</Dato>
                                        <Dato titulo="Tipo de cuenta">{s.tipo_cuenta}</Dato>
                                        <Dato titulo="Titular">{s.titular}</Dato>
                                        <Dato titulo="Cédula del titular">{s.cedula_titular}</Dato>
                                    </Datos>
                                    <Box display="flex" alignItems="center" gap={1} mt={1.75} flexWrap="wrap">
                                        <Box>
                                            <Typography variant="caption" color="text.secondary" display="block" sx={{ lineHeight: 1.3 }}>Número de cuenta</Typography>
                                            <b style={{ fontSize: "1.15rem", letterSpacing: "0.04em" }}>{s.numero_cuenta}</b>
                                        </Box>
                                        <Button size="small" startIcon={<ContentCopyIcon fontSize="small" />} onClick={() => copiar(s.numero_cuenta, "Número de cuenta")}>Copiar</Button>
                                    </Box>
                                    {s.titular_distinto ? <Alert severity="warning" icon={<WarningAmberIcon />} sx={{ mt: 1.5 }}>La cuenta es de otra persona (la cédula del titular no es la del comprador). Confirma con el cliente antes de transferir.</Alert> : null}
                                </Tarjeta>
                            </Box>

                            <Box>
                                {ventas.length ? ventas.map((v, i) => (
                                    <Accordion key={v.id} defaultExpanded={ventas.length === 1 || i === 0} disableGutters variant="outlined" sx={{ mb: 1.5, "&:before": { display: "none" }, borderRadius: 1 }}>
                                        <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                                            <Box display="flex" alignItems="center" gap={1} flexWrap="wrap" pr={1}>
                                                <Typography variant="body2" fontWeight={700}>Compra {v.id}</Typography>
                                                <Typography variant="body2">{dinero(v.total_pago)}</Typography>
                                                <Chip size="small" variant="outlined" color={v.estado_pago === "Pagado" ? "success" : v.estado_pago === "Anulado" ? "error" : v.estado_pago === "Devuelto" ? "warning" : "default"} label={v.estado_pago || "—"} />
                                            </Box>
                                        </AccordionSummary>
                                        <AccordionDetails sx={{ pt: 0 }}>
                                            <Datos>
                                                <Dato titulo="Fecha de la compra">{v.fecha}</Dato>
                                                <Dato titulo="Tipo de pago">{v.forma_pago}</Dato>
                                                {v.numero_transaccion ? <Dato titulo="N° de transacción">{v.numero_transaccion}</Dato> : null}
                                                {v.canal ? <Dato titulo="Canal de venta">{v.canal}</Dato> : null}
                                                <Dato titulo="Entradas (de este evento)">{v.entradas}</Dato>
                                                <Dato titulo="Localidad y sillas">{(v.detalle || []).map((x, k) => <div key={k}>{x.localidad} × {x.cantidad}{x.sillas ? ` (${x.sillas})` : ""}</div>)}</Dato>
                                            </Datos>
                                            <Box mt={1.75} pt={1.5} sx={{ borderTop: "1px dashed", borderColor: "divider" }}>
                                                <Datos columnas={3}>
                                                    <Dato titulo="Entradas">{dinero(v.valor_entradas)}</Dato>
                                                    <Dato titulo="Subtotal">{dinero(v.subtotal)}</Dato>
                                                    <Dato titulo="IVA">{dinero(v.iva)}</Dato>
                                                    <Dato titulo="Comisión bancaria">{dinero(v.comision_bancaria)}</Dato>
                                                    <Dato titulo="Comisión del boleto">{dinero(v.comision_boleto)}</Dato>
                                                    <Dato titulo="Total pagado"><b>{dinero(v.total_pago)}</b></Dato>
                                                </Datos>
                                            </Box>
                                            {v.incluye_otros_eventos ? <Alert severity="info" sx={{ mt: 1.5 }}>Esta compra también tiene entradas de otro evento: el total pagado incluye esas entradas. Devuelve solo lo de este evento.</Alert> : null}
                                        </AccordionDetails>
                                    </Accordion>
                                )) : <Alert severity="info">No se encontraron los datos de la venta.</Alert>}
                            </Box>
                        </Box>
                    </>
                ) : (
                    <Box display="grid" gap={2} sx={{ gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" }, alignItems: "start" }}>
                        <Box>
                            <Tarjeta titulo="Estado de la devolución">
                                <Box display="flex" gap={1.5} flexWrap="wrap" alignItems="flex-start">
                                    <TextField select size="small" label="Estado" value={estado} onChange={(e) => setEstado(e.target.value)} sx={{ minWidth: 190 }}>
                                        {ESTADOS.map((e) => <MenuItem key={e} value={e}>{etiqueta(e)}</MenuItem>)}
                                    </TextField>
                                    <TextField size="small" label="Nota (N° de transferencia o motivo)" value={nota} onChange={(e) => setNota(e.target.value)} inputProps={{ maxLength: 500 }} sx={{ flex: 1, minWidth: 180 }} />
                                </Box>
                                <Box mt={1.5} display="flex" justifyContent="flex-end">
                                    <Button variant="contained" disabled={!sinGuardar || guardando} onClick={guardarEstado}>{guardando ? "Guardando…" : estado === "Devuelta" && !resuelta ? "Continuar…" : "Guardar estado"}</Button>
                                </Box>
                                <Alert severity={estado === "Devuelta" ? "success" : "info"} sx={{ mt: 1.5 }}>{AYUDA_ESTADO[estado]}</Alert>
                                {resuelta && !s.compra_anulada ? (
                                    <Alert severity="warning" sx={{ mt: 1.5 }}>
                                        Ya se devolvió el dinero: la compra quedó en estado <b>Devuelto</b> (no suma en las ventas y se registra en la Factura Final). Pulsa «Devolución completada» (abajo) para cerrar la compra: libera los asientos y <b>cambia el QR</b> de cada entrada, así el boleto del cliente no pasa en los escáneres.
                                    </Alert>
                                ) : null}
                                {s.compra_anulada && s.anulacion_detalle ? <Typography variant="caption" color="text.secondary" display="block" mt={1}>{s.anulacion_detalle}</Typography> : null}
                            </Tarjeta>

                            {resuelta ? (
                                <Tarjeta titulo="Cierre y aviso al cliente" accion={<Button size="small" variant="outlined" onClick={() => setResolviendo(true)}>Aviso / comprobante</Button>}>
                                    <Datos>
                                        <Dato titulo="Valor devuelto"><b>{dinero(s.res_monto ?? s.valor)}</b></Dato>
                                        <Dato titulo="Resuelto el">{s.res_en ? formatearFecha(s.res_en) : "—"}</Dato>
                                    </Datos>
                                    <Box display="flex" gap={1} alignItems="center" flexWrap="wrap" mt={1.5}>
                                        {aviso ? <Chip size="small" color={aviso.color} label={aviso.texto} /> : <Chip size="small" variant="outlined" label="Sin aviso por correo" />}
                                        {s.res_correo_en ? <Typography variant="caption" color="text.secondary">{formatearFecha(s.res_correo_en)}</Typography> : null}
                                    </Box>
                                    {s.res_correo_detalle && s.res_correo_estado !== "Enviado" ? <Alert severity="warning" sx={{ mt: 1.25 }}>{s.res_correo_detalle}</Alert> : null}
                                    {comprobantes.length ? (
                                        <Box mt={1.5}>
                                            <Typography variant="caption" color="text.secondary" display="block" mb={0.5}>Comprobante(s) de la devolución</Typography>
                                            {comprobantes.map((c, i) => (
                                                <Box key={c.id} display="flex" alignItems="center" gap={1} py={0.5}>
                                                    <IconoArchivo tipo={c.tipo} nombre={c.nombre} fontSize="small" color="action" />
                                                    <Typography variant="body2" sx={{ flexGrow: 1, overflowWrap: "anywhere" }}>{c.nombre}</Typography>
                                                    <Button size="small" variant="contained" disableElevation onClick={() => setVisorComp(i)}>Ver</Button>
                                                </Box>
                                            ))}
                                            {s.res_link ? <Button size="small" startIcon={<ContentCopyIcon fontSize="small" />} onClick={() => copiar(s.res_link, "Enlace del comprobante")}>Copiar enlace del cliente</Button> : null}
                                        </Box>
                                    ) : <Typography variant="caption" color="text.secondary" display="block" mt={1.25}>Sin imagen de comprobante. Puedes agregarla con «Aviso / comprobante».</Typography>}
                                    {s.res_mensaje ? <Typography variant="caption" color="text.secondary" display="block" mt={1}>Mensaje enviado: {s.res_mensaje}</Typography> : null}
                                    {visorComp >= 0 ? (
                                        <VisorArchivo indice={visorComp} onIndice={setVisorComp} onCerrar={() => setVisorComp(-1)}
                                            archivos={comprobantes.map((c) => ({ clave: `r${c.id}`, nombre: c.nombre, tipo: c.tipo, detalle: `${tamanoLegible(c.tamano)} · ${formatearFecha(c.fecha)}`, cargar: () => BlobComprobante(codigoEvento, c.id) }))} />
                                    ) : null}
                                </Tarjeta>
                            ) : null}

                            <Tarjeta titulo={`Comentarios del equipo (${(s.comentarios || []).length})`} sx={{ mb: { xs: 2, md: 0 } }}>
                                {(s.comentarios || []).map((c, i) => (
                                    <Box key={i} py={0.75} sx={{ borderBottom: "1px solid", borderColor: "divider" }}>
                                        <Typography variant="caption" color="text.secondary">{c.autor} · {formatearFecha(c.fecha)}</Typography>
                                        <Typography variant="body2">{c.texto}</Typography>
                                    </Box>
                                ))}
                                <Box display="flex" gap={1.5} mt={1.25} alignItems="flex-start">
                                    <TextField fullWidth size="small" multiline minRows={2} label="Nuevo comentario" value={comentario} onChange={(e) => setComentario(e.target.value)} inputProps={{ maxLength: 1000 }} />
                                    <Button variant="outlined" disabled={!comentario.trim() || comentando} onClick={async () => { setComentando(true); const ok = await onComentar(s, comentario); if (ok !== false) setComentario(""); setComentando(false) }}>Comentar</Button>
                                </Box>
                                <Typography variant="caption" color="text.secondary" display="block" mt={0.5}>Quedan en el historial con tu nombre y la hora; no se editan ni se borran. El cliente no los ve.</Typography>
                            </Tarjeta>
                        </Box>

                        <Tarjeta titulo="Documentos para firmar y archivos del cliente" sx={{ mb: 0 }}>
                            <Box display="flex" gap={1} alignItems="center" flexWrap="wrap" mb={1.5}>
                                <Chip size="small" color={d.color} label={d.texto} />
                                <Chip size="small" color={archivos.length ? "success" : "default"} variant={archivos.length ? "filled" : "outlined"} label={archivos.length ? `Entregó ${archivos.length} archivo(s)` : "Aún no entrega archivos"} />
                                {s.docs_estado === "Enviado" && s.docs_subida_abierta ? <Chip size="small" variant="outlined" color="info" label="Esperando que los suba" /> : null}
                            </Box>
                            {s.docs_enviado_en ? <Typography variant="caption" color="text.secondary" display="block" mb={1}>Enlace enviado el {formatearFecha(s.docs_enviado_en)}</Typography> : null}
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
                        </Tarjeta>
                    </Box>
                )}
            </DialogContent>

            <DialogActions sx={{ px: 3, py: 1.5, gap: 1, flexWrap: "wrap" }}>
                <Button variant="contained" color="success" disableElevation disabled={resuelta || guardando} onClick={() => setResolviendo(true)}>
                    {resuelta ? "Ya está resuelto" : "Cambiar a Resuelto"}
                </Button>
                <Button variant="outlined" disabled={yendo} onClick={irACompra}>{yendo ? "Abriendo…" : "Ir a compra"}</Button>
                <Button variant="outlined" color="error" disabled={!puedeAnular} onClick={() => onAnularCompra(s)}
                    title={s.compra_anulada ? "La devolución ya está completada" : !resuelta ? "Primero cambia la solicitud a Resuelto" : sinGuardar ? "Guarda los cambios primero" : ""}>
                    {s.compra_anulada ? "Devolución completada ✓" : "Devolución completada"}
                </Button>
                <Box flexGrow={1} />
                <Button onClick={onCerrar}>Cerrar</Button>
            </DialogActions>

            {resolviendo ? <Resolver solicitud={{ ...s, nota }} onCerrar={() => setResolviendo(false)} onConfirmar={async (datos) => { const r = await onResolver(s, datos); if (r === true) setResolviendo(false); return r }} /> : null}
        </Dialog>
    )
}
