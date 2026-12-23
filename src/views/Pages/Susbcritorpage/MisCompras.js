import { useCallback, useEffect, useState } from "react"
import moment from "moment"
import { Alert, Box, Button, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, Divider, IconButton, Typography } from "@mui/material"
import CloseIcon from "@mui/icons-material/Close"
import ConfirmationNumberOutlinedIcon from "@mui/icons-material/ConfirmationNumberOutlined"
import ChatOutlinedIcon from "@mui/icons-material/ChatOutlined"
import OpenInNewIcon from "@mui/icons-material/OpenInNew"
import { getCliente } from "utils/DatosUsuarioLocalStorag"
import { DetalleMiCompra, ListarMisCompras, dinero, mensajeCompras } from "utils/ComprasClienteQuery"

/* "Mis compras" (panel del cliente): cada compra con su estado explicado, método de pago, desglose, entradas y el comprobante de la transferencia.
   Los datos vienen de /cliente/compras (solo lo del propio cliente). Se puede abrir una compra directamente con sessionStorage "tk_compra"
   (lo usa el asistente del chat). */

const TONO = { ok: "success", aviso: "warning", info: "info", error: "error" }
const fecha = (v) => (v ? moment(v).format("DD/MM/YYYY HH:mm") : "—")

const Fila = ({ etiqueta, valor, fuerte }) => (
    <Box sx={{ display: "flex", justifyContent: "space-between", gap: 2, py: 0.5 }}>
        <Typography variant="body2" color="text.secondary">{etiqueta}</Typography>
        <Typography variant="body2" sx={{ fontWeight: fuerte ? 800 : 500, textAlign: "right" }}>{valor}</Typography>
    </Box>
)

function DetalleCompra({ id, cliente, onCerrar }) {
    const [compra, setCompra] = useState(null)
    const [error, setError] = useState("")
    const [ampliada, setAmpliada] = useState(false)

    useEffect(() => {
        if (!id) return undefined
        let vigente = true
        setCompra(null); setError("")
        DetalleMiCompra(cliente, id)
            .then((r) => { if (vigente) { if (r?.success) setCompra(r.compra); else setError(r?.message || "No se pudo cargar la compra") } })
            .catch((e) => { if (vigente) setError(mensajeCompras(e, "No se pudo cargar la compra")) })
        return () => { vigente = false }
    }, [id]) // eslint-disable-line

    const preguntar = () => {
        onCerrar()
        try { window.dispatchEvent(new CustomEvent("tk-chat-compra", { detail: { id } })) } catch (_e) { /* sin chat */ }
    }

    return (
        <Dialog open={!!id} onClose={onCerrar} fullWidth maxWidth="sm" scroll="paper">
            <DialogTitle sx={{ display: "flex", alignItems: "center", fontWeight: 800 }}>
                Compra #{id}
                <IconButton onClick={onCerrar} aria-label="Cerrar" sx={{ ml: "auto" }}><CloseIcon /></IconButton>
            </DialogTitle>
            <DialogContent dividers>
                {!compra && !error && <Box sx={{ py: 5, textAlign: "center" }}><CircularProgress size={28} /></Box>}
                {error && <Alert severity="error">{error}</Alert>}
                {compra && (
                    <>
                        <Alert severity={TONO[compra.estado.tono] || "info"} sx={{ mb: 2 }}>
                            <strong>{compra.estado.titulo}.</strong> {compra.estado.texto}
                        </Alert>

                        <Typography variant="subtitle2" sx={{ fontWeight: 800, mb: 0.5 }}>Tu orden</Typography>
                        <Fila etiqueta="Evento" valor={compra.evento || "—"} />
                        <Fila etiqueta="Fecha de la compra" valor={fecha(compra.fecha)} />
                        <Fila etiqueta="Método de pago" valor={compra.metodo.nombre} />
                        {compra.metodo.detalle && <Typography variant="caption" color="text.secondary" component="div" sx={{ mb: 0.5 }}>{compra.metodo.detalle}</Typography>}
                        {compra.items.map((i, k) => (
                            <Fila key={k} etiqueta={`${i.localidad || "Entrada"} × ${i.cantidad}`} valor={i.precio ? dinero(i.precio * i.cantidad) : ""} />
                        ))}

                        <Divider sx={{ my: 1.5 }} />
                        <Typography variant="subtitle2" sx={{ fontWeight: 800, mb: 0.5 }}>Detalle del pago</Typography>
                        {compra.subtotal > 0 && <Fila etiqueta="Subtotal" valor={dinero(compra.subtotal)} />}
                        {compra.comision_servicio > 0 && <Fila etiqueta="Servicio por boleto" valor={dinero(compra.comision_servicio)} />}
                        {compra.iva > 0 && <Fila etiqueta="IVA" valor={dinero(compra.iva)} />}
                        {compra.comision_bancaria > 0 && <Fila etiqueta="Comisión del método de pago" valor={dinero(compra.comision_bancaria)} />}
                        {compra.comision_extra > 0 && <Fila etiqueta={compra.comision_extra_nombre || "Comisión adicional"} valor={dinero(compra.comision_extra)} />}
                        {compra.descuento && <Fila etiqueta={`Descuento (${compra.descuento.nombre}${compra.descuento.porcentaje ? ` −${compra.descuento.porcentaje}%` : ""})`} valor={`−${dinero(compra.descuento.monto)}`} />}
                        <Fila etiqueta="Total" valor={compra.cortesia ? "Cortesía $0.00" : dinero(compra.total)} fuerte />

                        {compra.por_comprobante && (
                            <>
                                <Divider sx={{ my: 1.5 }} />
                                <Typography variant="subtitle2" sx={{ fontWeight: 800, mb: 0.5 }}>Comprobante de pago</Typography>
                                {compra.numero_transaccion && <Fila etiqueta="Número de comprobante" valor={compra.numero_transaccion} />}
                                {compra.comprobante ? (
                                    <Box component="img" src={compra.comprobante} alt="Comprobante de pago" onClick={() => setAmpliada(true)}
                                        sx={{ mt: 1, width: "100%", maxHeight: 320, objectFit: "contain", borderRadius: 2, border: "1px solid", borderColor: "divider", bgcolor: "#f4f6fb", cursor: "zoom-in" }} />
                                ) : <Typography variant="body2" color="text.secondary">Todavía no subiste el comprobante de esta compra.</Typography>}
                            </>
                        )}

                        <Divider sx={{ my: 1.5 }} />
                        <Typography variant="subtitle2" sx={{ fontWeight: 800, mb: 0.5 }}>Entradas de esta orden ({compra.entradas_lista.length || compra.entradas})</Typography>
                        {compra.entradas_lista.length === 0 && (
                            <Typography variant="body2" color="text.secondary">
                                {compra.estado.clave === "Pagado" ? "Tus entradas se están generando; aparecerán aquí en unos minutos." : "Las entradas se generan cuando el pago queda confirmado."}
                            </Typography>
                        )}
                        {compra.entradas_lista.map((t, k) => (
                            <Box key={t.id} sx={{ display: "flex", alignItems: "center", gap: 1.25, p: 1, my: 0.75, borderRadius: 2, bgcolor: "#f4f6fb" }}>
                                <ConfirmationNumberOutlinedIcon sx={{ color: "#3C3C3C" }} />
                                <Box sx={{ minWidth: 0, flex: 1 }}>
                                    <Typography variant="body2" sx={{ fontWeight: 700 }} noWrap>{t.localidad || "Entrada"}{t.asiento ? ` · ${t.asiento}` : ""}</Typography>
                                    <Typography variant="caption" color="text.secondary">Entrada {k + 1}{t.valor ? ` · ${dinero(t.valor)}` : ""}</Typography>
                                </Box>
                                <Chip size="small" label={t.canjeada ? "Ya usada" : "Disponible"} color={t.canjeada ? "default" : "success"} variant={t.canjeada ? "outlined" : "filled"} />
                                {t.pdf && <Button size="small" variant="outlined" href={t.pdf} target="_blank" rel="noreferrer" endIcon={<OpenInNewIcon fontSize="small" />}>Ver</Button>}
                            </Box>
                        ))}
                    </>
                )}
            </DialogContent>
            <DialogActions sx={{ justifyContent: "space-between", px: 2 }}>
                <Button startIcon={<ChatOutlinedIcon />} onClick={preguntar} disabled={!compra}>Preguntar a soporte</Button>
                {compra?.link_pago && <Button variant="contained" color="warning" href={compra.link_pago} target="_blank" rel="noreferrer">Completar pago</Button>}
            </DialogActions>

            <Dialog open={ampliada} onClose={() => setAmpliada(false)} maxWidth="lg">
                <Box component="img" src={compra?.comprobante} alt="Comprobante ampliado" onClick={() => setAmpliada(false)} sx={{ maxWidth: "100%", maxHeight: "90vh", objectFit: "contain", cursor: "zoom-out" }} />
            </Dialog>
        </Dialog>
    )
}

export default function MisCompras() {
    const cliente = getCliente()
    const [lista, setLista] = useState(null)
    const [error, setError] = useState("")
    const [abierta, setAbierta] = useState(null)

    const cargar = useCallback(async () => {
        try {
            const r = await ListarMisCompras(cliente)
            if (r?.success) { setLista(r.compras || []); setError("") } else setError(r?.message || "No se pudieron cargar tus compras")
        } catch (e) { setError(mensajeCompras(e, "No se pudieron cargar tus compras")) }
    }, []) // eslint-disable-line
    useEffect(() => { cargar() }, [cargar])

    // El asistente del chat abre una compra concreta
    useEffect(() => {
        try {
            const id = Number(sessionStorage.getItem("tk_compra")) || null
            if (id) { sessionStorage.removeItem("tk_compra"); setAbierta(id) }
        } catch (_e) { /* sin almacenamiento */ }
        const alAbrir = (e) => { const id = Number(e?.detail?.compra) || null; if (id) { setAbierta(id); try { sessionStorage.removeItem("tk_compra") } catch (_e) { /* nada */ } } }
        window.addEventListener("tk-abrir-tickets", alAbrir)
        return () => window.removeEventListener("tk-abrir-tickets", alAbrir)
    }, [])

    if (error) return <Alert severity="error" sx={{ m: 1 }}>{error}</Alert>
    if (!lista) return <Box sx={{ py: 6, textAlign: "center" }}><CircularProgress /></Box>
    if (!lista.length) return <Alert severity="info" sx={{ m: 1 }}>Todavía no tienes compras. Cuando compres entradas, aquí verás su estado, el método de pago y tus entradas.</Alert>

    return (
        <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: { xs: "1fr", md: "repeat(2, 1fr)", xl: "repeat(3, 1fr)" }, py: 1 }}>
            {lista.map((c) => (
                <Box key={c.id} onClick={() => setAbierta(c.id)} role="button" tabIndex={0} onKeyDown={(e) => { if (e.key === "Enter") setAbierta(c.id) }}
                    sx={{ p: 2, borderRadius: 3, bgcolor: "background.paper", border: "1px solid", borderColor: "divider", boxShadow: "0 2px 10px rgba(0, 0, 0,.06)", cursor: "pointer", transition: "box-shadow .15s, transform .15s", "&:hover": { boxShadow: "0 8px 22px rgba(0, 0, 0,.14)", transform: "translateY(-1px)" } }}>
                    <Box sx={{ display: "flex", justifyContent: "space-between", gap: 1, alignItems: "flex-start" }}>
                        <Typography sx={{ fontWeight: 800, lineHeight: 1.25 }}>{c.evento || "Compra"}</Typography>
                        <Chip size="small" label={c.estado.titulo} color={TONO[c.estado.tono] || "default"} sx={{ flex: "0 0 auto" }} />
                    </Box>
                    <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                        {c.items.map((i) => `${i.localidad} × ${i.cantidad}`).join(" · ") || `${c.entradas} entrada(s)`}
                    </Typography>
                    <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", mt: 1.25 }}>
                        <Typography variant="caption" color="text.secondary">#{c.id} · {fecha(c.fecha)} · {c.metodo.nombre}</Typography>
                        <Typography sx={{ fontWeight: 800, color: "#3C3C3C" }}>{c.cortesia ? "Cortesía" : dinero(c.total)}</Typography>
                    </Box>
                </Box>
            ))}
            <DetalleCompra id={abierta} cliente={cliente} onCerrar={() => setAbierta(null)} />
        </Box>
    )
}
