import { useEffect, useState } from "react";
import {
    Accordion, AccordionDetails, AccordionSummary, Alert, Box, Button, Chip, CircularProgress, Dialog, DialogContent, DialogTitle, IconButton, Link,
    Table, TableBody, TableCell, TableHead, TableRow, Typography,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import FactCheckIcon from "@mui/icons-material/FactCheck";
import EmailOutlinedIcon from "@mui/icons-material/EmailOutlined";
import { AnalizarComprobanteCasa593, ComprobantesRepetidosCasa593 } from "utils/Casa593AdminQuery";
import { dinero } from "./comunes";
import CorreoCliente from "./CorreoCliente";

const GRAVEDAD = {
    alta: { severidad: "error", texto: "Grave" },
    media: { severidad: "warning", texto: "Revisar" },
    baja: { severidad: "info", texto: "Leve" },
    ninguna: { severidad: "success", texto: "Sin problema" },
};

// Estado de cada uso del comprobante: pagado (verde), anulado (gris) o sin pagar (naranja)
const chipUso = (u) => (
    <Chip size="small" variant="outlined" color={u.pagado ? "success" : u.anulado ? "default" : "warning"}
        label={`${u.pagado ? "Pagado" : u.anulado ? "Anulado" : "Sin pagar"} · ${u.estado}`} />
);
const nombreUso = (u) => u.nombre || u.telefono || u.correo || "Sin nombre";

// Tabla con todos los usos de un comprobante. onAbrirOrden: abre el detalle de una orden de votos (si se pasa)
export function TablaUsos({ usos, onAbrirOrden }) {
    return (
        <Table size="small">
            <TableHead><TableRow>
                <TableCell>Compra</TableCell><TableCell>Cliente</TableCell><TableCell>Estado</TableCell>
                <TableCell align="right">Monto</TableCell><TableCell>Fecha</TableCell>
            </TableRow></TableHead>
            <TableBody>
                {usos.map((u) => (
                    <TableRow key={`${u.tipo}-${u.id}`} hover sx={u.anulado ? { opacity: 0.65 } : undefined}>
                        <TableCell>
                            {u.tipo === "votos" && onAbrirOrden
                                ? <Link component="button" type="button" variant="body2" onClick={() => onAbrirOrden(u.id)}>Votos · {u.id}</Link>
                                : <>{u.tipo === "votos" ? "Votos" : "Tickets"} · {u.id}</>}
                            <Typography variant="caption" color="text.secondary" display="block">{u.detalle}</Typography>
                        </TableCell>
                        <TableCell>
                            {nombreUso(u)}{u.mismoCliente ? <Chip size="small" label="mismo cliente" sx={{ ml: 0.75, height: 18 }} /> : null}
                            <Typography variant="caption" color="text.secondary" display="block">{[u.telefono, u.correo].filter(Boolean).join(" · ") || u.cedula}</Typography>
                        </TableCell>
                        <TableCell>{chipUso(u)}</TableCell>
                        <TableCell align="right">{dinero(u.monto)}</TableCell>
                        <TableCell>{u.fecha || "—"}</TableCell>
                    </TableRow>
                ))}
            </TableBody>
        </Table>
    );
}

// Aviso del detalle de una orden: TODAS las otras compras con el mismo N° de comprobante + boton para analizarlas y pedirle otro al cliente
export function AvisoComprobante({ ordenId, numero, duplicados, contacto, paquete, monto, onEnviado, onAbrirOrden }) {
    const [analisis, setAnalisis] = useState(null);
    const [analizando, setAnalizando] = useState(false);
    const [correoAbierto, setCorreoAbierto] = useState(false);
    useEffect(() => { setAnalisis(null); }, [ordenId]);
    const analizar = async () => {
        setAnalizando(true);
        try {
            const r = await AnalizarComprobanteCasa593(ordenId);
            setAnalisis(r?.success ? r : { error: r?.message || "No se pudo analizar el comprobante" });
        } catch (_e) {
            setAnalisis({ error: "No se pudo analizar el comprobante" });
        } finally {
            setAnalizando(false);
        }
    };
    const hayCorreo = /\S+@\S+/.test(String(contacto?.correo || ""));
    const g = analisis && !analisis.error ? GRAVEDAD[analisis.gravedad] || GRAVEDAD.ninguna : null;
    return (
        <Alert severity="warning" sx={{ mb: 3, borderRadius: 2 }}>
            <Typography variant="subtitle2" gutterBottom>
                El N° de comprobante <b>{numero}</b> aparece en {duplicados.length} {duplicados.length === 1 ? "otra compra" : "otras compras"}
            </Typography>
            <Box sx={{ bgcolor: "background.paper", borderRadius: 1, p: 0.5, mb: 1.5 }}>
                <TablaUsos usos={duplicados} onAbrirOrden={onAbrirOrden} />
            </Box>
            <Box display="flex" gap={1} flexWrap="wrap">
                <Button size="small" variant="contained" color="warning" startIcon={analizando ? <CircularProgress size={14} color="inherit" /> : <FactCheckIcon />}
                    disabled={analizando} onClick={analizar}>{analizando ? "Analizando..." : "Analizar comprobante"}</Button>
                {hayCorreo ? (
                    <Button size="small" variant="outlined" color="warning" startIcon={<EmailOutlinedIcon />} onClick={() => setCorreoAbierto(true)}>
                        Pedir su comprobante por correo
                    </Button>
                ) : null}
            </Box>
            {analisis?.error ? <Alert severity="error" sx={{ mt: 1.5 }}>{analisis.error}</Alert> : null}
            {g ? (
                <Alert severity={g.severidad} sx={{ mt: 1.5 }} icon={false}>
                    <Typography variant="subtitle2">{g.texto}: {analisis.conclusion}</Typography>
                    {analisis.recomendacion ? <Typography variant="body2" mt={0.5}>{analisis.recomendacion}</Typography> : null}
                    <Typography variant="caption" display="block" mt={0.5}>
                        {analisis.resumen.pagadas} pagada(s) · {analisis.resumen.noPagadas} sin pagar · {analisis.resumen.anuladas} anulada(s) ·
                        {" "}{analisis.resumen.otrosClientes} de otros clientes · {analisis.resumen.mismoCliente} del mismo cliente
                    </Typography>
                </Alert>
            ) : null}
            <CorreoCliente abierto={correoAbierto} onClose={() => setCorreoAbierto(false)} ordenId={ordenId} correo={contacto?.correo} nombre={contacto?.nombre}
                repetido={{ numero }} paquete={paquete} monto={monto} onEnviado={onEnviado} />
        </Alert>
    );
}

// Todos los comprobantes que se repiten en mas de una orden / compra, del mas grave al menos
export function RepetidosDialog({ abierto, onClose, onAbrirOrden }) {
    const [datos, setDatos] = useState(null);
    const [error, setError] = useState("");
    useEffect(() => {
        if (!abierto) return;
        let vivo = true;
        setDatos(null); setError("");
        ComprobantesRepetidosCasa593()
            .then((r) => { if (!vivo) return; if (r?.success) setDatos(r); else setError(r?.message || "No se pudieron analizar los comprobantes"); })
            .catch(() => { if (vivo) setError("No se pudieron analizar los comprobantes"); });
        return () => { vivo = false; };
    }, [abierto]);
    return (
        <Dialog open={!!abierto} onClose={onClose} maxWidth="md" fullWidth PaperProps={{ sx: { borderRadius: 3 } }}>
            <DialogTitle sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span>Comprobantes repetidos</span>
                <IconButton onClick={onClose} aria-label="Cerrar"><CloseIcon /></IconButton>
            </DialogTitle>
            <DialogContent dividers>
                {error ? <Alert severity="error">{error}</Alert> : !datos ? <Box display="flex" gap={1} alignItems="center"><CircularProgress size={18} /><Typography>Analizando todas las compras...</Typography></Box> : (
                    <>
                        <Typography variant="body2" color="text.secondary" mb={2}>
                            Números de comprobante que aparecen en más de una orden de votos o compra de tickets (pagadas o no). <b>Grave</b> = lo usaron
                            clientes distintos y alguno ya está pagado; <b>Revisar</b> = clientes distintos sin pagar; <b>Leve</b> = el mismo cliente reintentando.
                        </Typography>
                        {!datos.total ? <Alert severity="success">No hay comprobantes repetidos.</Alert> : (
                            <>
                                <Box display="flex" gap={1} mb={2} flexWrap="wrap">
                                    <Chip color="error" label={`${datos.altas} graves`} /><Chip color="warning" label={`${datos.medias} para revisar`} /><Chip label={`${datos.bajas} leves`} />
                                </Box>
                                {datos.grupos.map((gr) => {
                                    const g = GRAVEDAD[gr.gravedad];
                                    return (
                                        <Accordion key={gr.numero} disableGutters elevation={0} defaultExpanded={gr.gravedad === "alta"}
                                            sx={{ border: "1px solid", borderColor: "divider", borderRadius: 2, mb: 1, "&:before": { display: "none" } }}>
                                            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                                                <Box display="flex" gap={1.5} alignItems="center" flexWrap="wrap">
                                                    <Chip size="small" color={g.severidad} label={g.texto} />
                                                    <Typography sx={{ fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>{gr.numero}</Typography>
                                                    <Typography variant="caption" color="text.secondary">
                                                        {gr.usos.length} usos · {gr.clientes} cliente(s) · {gr.pagadas} pagada(s) · {gr.noPagadas} sin pagar · {gr.anuladas} anulada(s)
                                                    </Typography>
                                                </Box>
                                            </AccordionSummary>
                                            <AccordionDetails><TablaUsos usos={gr.usos} onAbrirOrden={onAbrirOrden} /></AccordionDetails>
                                        </Accordion>
                                    );
                                })}
                                {datos.total > datos.grupos.length ? <Typography variant="caption" color="text.secondary">Se muestran los {datos.grupos.length} más graves de {datos.total}.</Typography> : null}
                            </>
                        )}
                    </>
                )}
            </DialogContent>
        </Dialog>
    );
}
