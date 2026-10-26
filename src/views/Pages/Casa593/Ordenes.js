import { useEffect, useState } from "react";
import MaterialReactTable from "material-react-table";
import { MRT_Localization_ES } from "material-react-table/locales/es";
import {
    Alert, Box, Button, Chip, Dialog, DialogContent, DialogTitle, FormControl, IconButton, InputLabel, Link, MenuItem,
    Select, Tab, Table, TableBody, TableCell, TableHead, TableRow, Tabs, TextField, Tooltip, Typography,
} from "@mui/material";
import VisibilityIcon from "@mui/icons-material/Visibility";
import CloseIcon from "@mui/icons-material/Close";
import FileDownloadIcon from "@mui/icons-material/FileDownload";
import ReplayIcon from "@mui/icons-material/Replay";
import FactCheckIcon from "@mui/icons-material/FactCheck";
import WhatsAppIcon from "@mui/icons-material/WhatsApp";
import {
    AnalizarPagoCasa593, AnularOrdenCasa593, AprobarTransferenciaConAviso, GuardarComprobanteCasa593, LeerComprobantesOcrCasa593, OrdenCasa593, OrdenesCasa593,
    ReacreditarOrdenCasa593, RechazarTransferenciaCasa593, RevisarPagosDeunaCasa593, TodasLasPaginas,
} from "utils/Casa593AdminQuery";
import { chipEstado, dinero, ESTADOS_ORDEN, exportarExcel, formatearFecha, linkAvisoAprobada, textoMetodo } from "./comunes";

// Estados en los que tiene sentido volver a comprobar el pago. ANULADA incluida: un pago hecho por el link despues de que
// la orden se anulo igual se acredita (el servidor siempre le pregunta a la pasarela antes de acreditar)
const REACREDITABLES = ["PAGADO", "ERROR_ACREDITAR", "MONTO_NO_COINCIDE", "PENDIENTE", "ANULADA"];
// Estados en los que un admin puede anular la orden
const ANULABLES = ["PENDIENTE", "EN_REVISION", "MONTO_NO_COINCIDE"];

// Transferencia acreditada sin un admin que la revisara: la aprobo sola la validacion del comprobante (OCR)
export const aprobadaPorOcr = (o) => o.metodo_pago === "TRANSFERENCIA" && String(o.referencia_pago || "").startsWith("TRF-")
    && !o.revisado_por && ["PAGADO", "ACREDITADO", "ERROR_ACREDITAR"].includes(o.estado);

// Desglose de lo que se le pidio cobrar al cliente (cargos_detalle que guarda el backend desde la migracion 2026-10-21)
const centavosADinero = (c) => dinero((Number(c) || 0) / 100);
export const textoDesglose = (d) => {
    if (!d) return "";
    const partes = [];
    if (d.planCentavos) partes.push(`cargo del plan ${centavosADinero(d.planCentavos)}`);
    if (d.porcentajeCentavos) partes.push(`% del método ${centavosADinero(d.porcentajeCentavos)}`);
    if (d.fijoCentavos) partes.push(`fijo ${centavosADinero(d.fijoCentavos)}`);
    if (!("planCentavos" in d) && d.cargosMetodoCentavos) partes.push(`cargos del método ${centavosADinero(d.cargosMetodoCentavos)}`);
    if (d.pasarelaCentavos) partes.push(`comisión pasarela ${d.pasarelaPorcentaje ? d.pasarelaPorcentaje + "% " : ""}${centavosADinero(d.pasarelaCentavos)}`);
    if (d.recargoBancoCentavos) partes.push(`recargo del banco ${centavosADinero(d.recargoBancoCentavos)}`);
    return partes.join(" + ");
};
// Lo cobrado es menos de lo que se pidio: se marca en rojo para revisarlo
const cobradoMenor = (o) => o.cobrado !== null && o.cobrado !== undefined && o.total_a_cobrar !== null && o.total_a_cobrar !== undefined
    && Math.round(Number(o.cobrado) * 100) < Math.round(Number(o.total_a_cobrar) * 100);

// Pestanas: metodo de pago (y "por revisar" = transferencias con comprobante esperando a un admin)
export const PESTANAS_METODO = [
    { valor: "", texto: "Todas" },
    { valor: "PAGOPLUX", texto: "Tarjeta (link)" },
    { valor: "DEUNA", texto: "Banco Pichincha" },
    { valor: "RECAUDACION", texto: "Banco Guayaquil" },
    { valor: "TRANSFERENCIA", texto: "Transferencia" },
    { valor: "REVISAR", texto: "Por revisar", conteo: "EN_REVISION" },
    { valor: "SIN_METODO", texto: "Sin pagar aún" },
];

function CeldaPago({ o }) {
    if (!o.metodo_pago && !o.link_pago) return "—";
    return (
        <Box>
            <div>{textoMetodo(o.metodo_pago, true)}{aprobadaPorOcr(o) ? <Chip size="small" label="auto" color="secondary" sx={{ ml: 0.5, height: 18 }} /> : null}</div>
            {o.estado === "EN_REVISION" && o.ocr_motivo ? (
                <Tooltip title={`Lectura del comprobante: ${o.ocr_motivo}`}>
                    <Typography variant="caption" color="warning.main" sx={{ display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {o.ocr_motivo}
                    </Typography>
                </Tooltip>
            ) : null}
        </Box>
    );
}

const COLUMNAS = [
    { accessorKey: "fecha_creacion", header: "Creada", size: 130, Cell: ({ row }) => row.original.creada_ec || formatearFecha(row.original.fecha_creacion) },
    { accessorKey: "estado", header: "Estado", size: 150, Cell: ({ cell }) => chipEstado(cell.getValue()) },
    {
        accessorKey: "nombre", header: "Cliente", size: 190,
        Cell: ({ row }) => (<><div>{row.original.nombre || "—"}{row.original.origen === "WEB" ? <Chip size="small" label="Web" color="secondary" variant="outlined" sx={{ ml: 0.5, height: 18 }} /> : row.original.origen === "PRUEBA" ? <Chip size="small" label="Prueba" color="warning" variant="outlined" sx={{ ml: 0.5, height: 18 }} /> : null}</div>
            <Typography variant="caption" color="text.secondary">{["WEB", "PRUEBA"].includes(row.original.origen) ? (row.original.correo || row.original.telefono) : row.original.telefono}</Typography></>),
    },
    { accessorKey: "metodo_pago", header: "Pago", size: 150, Cell: ({ row }) => <CeldaPago o={row.original} /> },
    {
        accessorKey: "numero_comprobante", header: "N° comprobante", size: 140,
        Cell: ({ row }) => {
            const o = row.original;
            if (!o.numero_comprobante) return o.metodo_pago === "TRANSFERENCIA" && o.comprobante_url ? <Typography variant="caption" color="text.secondary">sin número</Typography> : "—";
            if (!o.comprobante_repetido) return o.numero_comprobante;
            return (
                <Tooltip title={`Comprobante repetido: ya está en ${o.comprobante_repetido}`}>
                    <Chip size="small" color="error" label={`${o.numero_comprobante} · repetido`} sx={{ maxWidth: "100%" }} />
                </Tooltip>
            );
        },
    },
    { accessorKey: "paquete_nombre", header: "Paquete", size: 120 },
    { accessorKey: "votos", header: "Votos", size: 70 },
    { accessorKey: "monto", header: "Precio", size: 80, Cell: ({ cell }) => dinero(cell.getValue()) },
    { accessorKey: "cargos", header: "Cargos", size: 80, Cell: ({ cell }) => dinero(cell.getValue()) },
    { accessorKey: "total_a_cobrar", header: "Total a cobrar", size: 100, Cell: ({ cell }) => <b>{dinero(cell.getValue())}</b> },
    {
        accessorKey: "cobrado", header: "Cobrado", size: 80,
        Cell: ({ row }) => <Typography component="span" variant="body2" color={cobradoMenor(row.original) ? "error" : "inherit"}>{dinero(row.original.cobrado)}</Typography>,
    },
    { accessorKey: "pagado_ec", header: "Pagada", size: 130, Cell: ({ cell }) => cell.getValue() || "—" },
    { accessorKey: "orden_id", header: "Orden", size: 140 },
];

// Lo que leyo el OCR del bot en la foto del comprobante y por que se aprobo solo o quedo para revision
const CAMPOS_OCR = [
    ["monto", "Monto"], ["receptor", "Receptor"], ["cuenta", "Cuenta destino"], ["bancoReceptor", "Banco receptor"],
    ["bancoEmisor", "Banco emisor"], ["tipo", "Tipo"], ["fecha", "Fecha"], ["numero", "N° comprobante"],
    ["resultado", "Resultado del OCR"], ["sospecha", "Sospecha"], ["motivo", "Motivo del OCR"],
];
export function LecturaComprobante({ lectura, montoOrden }) {
    if (!lectura || !lectura.ocr) return null;
    const v = lectura.validacion || {};
    return (
        <Box mb={2}>
            <Typography variant="subtitle2" mb={0.5}>Lectura del comprobante (OCR del bot)</Typography>
            <Alert severity={v.automatica ? "success" : v.valido ? "info" : "warning"} sx={{ mb: 1 }}>
                {v.automatica ? "Aprobada automáticamente: " : v.valido ? "Pasó la validación (la aprobación automática está apagada): " : "Quedó para revisión manual: "}
                <b>{v.motivo || "—"}</b>
                {v.confiable === false ? " · La lectura no llegó con el token del bot." : ""}
            </Alert>
            <Table size="small">
                <TableBody>
                    {CAMPOS_OCR.map(([k, t]) => (
                        <TableRow key={k}>
                            <TableCell sx={{ width: 190, color: "text.secondary" }}>{t}</TableCell>
                            <TableCell>{lectura.ocr[k] || "—"}{k === "monto" ? <Typography component="span" variant="caption" color="text.secondary"> (orden: {dinero(montoOrden)})</Typography> : null}</TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
        </Box>
    );
}

function RevisarTransferencia({ orden, duplicado, onAprobar, onRechazar, onGuardarNumero, onAnular }) {
    // Se sugiere el numero que leyo el OCR; el admin lo confirma con el banco
    const [referencia, setReferencia] = useState(orden.respuesta_pago?.ocr?.numero || "");
    const ref = referencia.trim();
    return (
        <Alert severity="info" sx={{ mb: 2 }} icon={false}>
            <Typography variant="subtitle2" mb={1}>Transferencia por revisar</Typography>
            {duplicado ? (
                <Alert severity="error" sx={{ mb: 1 }}>
                    El N° de comprobante que leyó el OCR (<b>{orden.respuesta_pago?.ocr?.numero}</b>) ya se usó en <b>{duplicado.texto}</b>.
                    Revisa en el banco que sea otra transferencia antes de aprobar.
                </Alert>
            ) : null}
            <Typography variant="body2" mb={1}>
                Busca en el banco una transferencia de <b>{dinero(orden.monto)}</b> (sin cargo por servicio). Si llegó, escribe el número de
                comprobante y aprueba: los votos se acreditan al cliente. Si no llegó o la foto no sirve, recházala: la compra vuelve a
                pendiente y el cliente puede pagar de nuevo.
                {orden.expira_ec ? <><br /><b>Revísala antes de que venza la compra ({orden.expira_ec})</b>: vencida, La Casa 593 puede no aceptar el pago.</> : null}
            </Typography>
            <Box display="flex" gap={1} flexWrap="wrap" alignItems="center">
                <TextField size="small" label="N° de comprobante del banco" value={referencia} inputProps={{ maxLength: 60 }}
                    onChange={(e) => setReferencia(e.target.value)} />
                <Button variant="outlined" disabled={ref.length < 3} onClick={() => onGuardarNumero(orden.orden_id, ref)}>Guardar número</Button>
                <Button variant="contained" color="success" disabled={ref.length < 3} onClick={() => onAprobar(orden.orden_id, ref, orden)}>Aprobar y acreditar</Button>
                <Button variant="outlined" color="error" onClick={() => onRechazar(orden.orden_id)}>Rechazar</Button>
                <Button variant="outlined" color="error" onClick={() => onAnular(orden.orden_id)}>Anular orden</Button>
            </Box>
        </Alert>
    );
}

// Resultado de "Analizar pago": lo que se le envio a la pasarela, lo que respondio y lo que el sistema concluye (solo consulta)
function AnalisisPago({ analisis, estadoOrden, onReacreditar, ordenId }) {
    const hayPago = analisis.resultados.some((r) => r.cubreElPrecio);
    const json = (v) => (v === null || v === undefined ? "—" : JSON.stringify(v, null, 2));
    return (
        <Box mb={2}>
            <Alert severity={hayPago ? "success" : analisis.resultados.length && analisis.resultados.every((r) => r.error) ? "error" : "info"} sx={{ mb: 1 }}
                action={hayPago && estadoOrden !== "ACREDITADO" ? <Button color="warning" size="small" onClick={() => onReacreditar(ordenId)}>Reacreditar</Button> : null}>
                {analisis.conclusion}
            </Alert>
            {analisis.resultados.map((r) => (
                <Box key={r.token} sx={{ border: "1px solid #ddd", borderRadius: 1, p: 1.5, mb: 1 }}>
                    <Typography variant="subtitle2">{textoMetodo(r.metodo, true)} · transacción {r.token}</Typography>
                    <Table size="small" sx={{ mb: 1 }}><TableBody>
                        <TableRow><TableCell sx={{ width: 190, color: "text.secondary" }}>Estado según la pasarela</TableCell>
                            <TableCell>{r.error ? `Sin respuesta${r.error.http ? ` (HTTP ${r.error.http})` : ""}` : r.estado || "—"}{r.pagado ? " ✅" : ""}</TableCell></TableRow>
                        <TableRow><TableCell sx={{ color: "text.secondary" }}>Monto pagado</TableCell>
                            <TableCell>{r.montoCentavos === null || r.montoCentavos === undefined ? "—" : dinero(r.montoCentavos / 100)}
                                {r.pagado ? (r.cubreElPrecio ? " · cubre el precio de la orden" : " · MENOR al precio de la orden") : ""}</TableCell></TableRow>
                        {r.referencia ? <TableRow><TableCell sx={{ color: "text.secondary" }}>Referencia / fecha</TableCell><TableCell>{r.referencia}{r.fechaPago ? ` · ${r.fechaPago}` : ""}</TableCell></TableRow> : null}
                        {r.avisoDeuna !== undefined ? <TableRow><TableCell sx={{ color: "text.secondary" }}>Aviso (webhook) de Deuna</TableCell>
                            <TableCell>{r.avisoDeuna ? `${r.avisoDeuna.status} · ${r.avisoDeuna.amount} · ${r.avisoDeuna.customerFullName || ""}` : "No llegó ningún aviso a nuestro servidor"}</TableCell></TableRow> : null}
                    </TableBody></Table>
                    <Typography variant="caption" color="text.secondary">Lo que se envió</Typography>
                    <Box component="pre" sx={{ bgcolor: "#1e1e1e", color: "#d4d4d4", p: 1, borderRadius: 1, overflowX: "auto", fontSize: "0.8em", maxHeight: 120, m: 0, mb: 1 }}>{json(r.enviado)}</Box>
                    <Typography variant="caption" color="text.secondary">{r.error ? "Error que devolvió" : "Lo que respondió"}</Typography>
                    <Box component="pre" sx={{ bgcolor: "#1e1e1e", color: "#d4d4d4", p: 1, borderRadius: 1, overflowX: "auto", fontSize: "0.8em", maxHeight: 200, m: 0 }}>{json(r.error || r.respuesta)}</Box>
                </Box>
            ))}
        </Box>
    );
}

function DetalleOrden({ ordenId, onClose, onReacreditar, onAprobar, onRechazar, onGuardarNumero, onAnular, version = 0 }) {
    const [datos, setDatos] = useState(null);
    const [ampliada, setAmpliada] = useState(false);
    const [analisis, setAnalisis] = useState(null);
    const [analizando, setAnalizando] = useState(false);
    const analizar = async () => {
        setAnalizando(true);
        try {
            const r = await AnalizarPagoCasa593(ordenId);
            setAnalisis(r?.success ? r : { error: r?.message || "No se pudo analizar el pago" });
        } catch (_e) {
            setAnalisis({ error: "No se pudo analizar el pago" });
        } finally {
            setAnalizando(false);
        }
    };
    useEffect(() => {
        setAnalisis(null);
        setDatos(null);
        if (ordenId) OrdenCasa593(ordenId).then(setDatos).catch(() => setDatos({ success: false }));
    }, [ordenId, version]);
    const o = datos?.orden;
    const fila = (titulo, valor) => (<TableRow><TableCell sx={{ width: 190, color: "text.secondary" }}>{titulo}</TableCell><TableCell>{valor ?? "—"}</TableCell></TableRow>);
    return (
        <Dialog open={!!ordenId} onClose={onClose} maxWidth="md" fullWidth>
            <DialogTitle sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span>Orden {ordenId}{o?.cliente_nombre || datos?.cliente?.nombre ? ` · ${o?.cliente_nombre || datos.cliente.nombre}` : ""}</span>
                <IconButton onClick={onClose}><CloseIcon /></IconButton>
            </DialogTitle>
            <DialogContent dividers>
                {!datos ? <Typography color="text.secondary">Cargando...</Typography> : !o ? <Alert severity="error">No se pudo cargar la orden</Alert> : (
                    <>
                        <Table size="small" sx={{ mb: 2 }}><TableBody>
                            {fila("Estado", chipEstado(o.estado))}
                            {fila("Método de pago", o.metodo_pago || o.link_pago ? textoMetodo(o.metodo_pago) : "—")}
                            {fila("Cliente", <><b>{o.cliente_nombre || datos.cliente?.nombre || "—"}</b>{o.telefono ? ` · ${o.telefono}` : ""}{["WEB", "PRUEBA"].includes(o.origen) ? " · desde la página de La Casa 593" : ""}</>)}
                            {fila("Correo / cédula", `${o.cliente_correo || datos.cliente?.correo || "—"} · ${o.cliente_cedula || datos.cliente?.cedula || "—"}`)}
                            {fila("Paquete", `${o.paquete_nombre || "—"} (${o.votos} votos)`)}
                            {fila("Precio (La Casa 593)", dinero(o.monto))}
                            {fila("Cargos", o.cargos === null || o.cargos === undefined ? "—" : (
                                <>{dinero(o.cargos)}{o.desglose_cobro ? <Typography component="span" variant="caption" color="text.secondary"> ({textoDesglose(o.desglose_cobro)})</Typography> : null}</>
                            ))}
                            {fila("Total a cobrar", o.total_a_cobrar === null || o.total_a_cobrar === undefined
                                ? <Typography component="span" variant="body2" color="text.secondary">— (sin registrar: el cliente aún no eligió cómo pagar, o es una orden anterior)</Typography>
                                : <b>{dinero(o.total_a_cobrar)}</b>)}
                            {fila("Cobrado", o.cobrado === null || o.cobrado === undefined ? "—" : (
                                <Typography component="span" variant="body2" color={cobradoMenor(o) ? "error" : "inherit"}>
                                    {dinero(o.cobrado)}{cobradoMenor(o) ? " (menos de lo que se pidió)" : ""}
                                </Typography>
                            ))}
                            {fila("Creada / vence", `${o.creada_ec || formatearFecha(o.fecha_creacion)} · ${o.expira_ec || "—"}`)}
                            {fila("Pagada", o.pagado_ec)}
                            {fila("Referencia de pago", o.referencia_pago)}
                            {o.comprobante_url ? fila("Comprobante", (
                                <Box>
                                    <Link href={o.comprobante_url} target="_blank" rel="noreferrer">Abrir comprobante</Link>
                                    {/* Foto que el cliente envio por WhatsApp; si el link no es una imagen se oculta */}
                                    <Box component="img" src={o.comprobante_url} alt="Comprobante" onError={(e) => { e.currentTarget.style.display = "none"; }}
                                        onClick={() => setAmpliada(true)} title="Clic para ampliar"
                                        sx={{ display: "block", mt: 1, maxWidth: "100%", maxHeight: 380, borderRadius: 1, border: "1px solid #ddd", cursor: "zoom-in" }} />
                                </Box>
                            )) : null}
                            {o.motivo_rechazo ? fila("Último rechazo", o.motivo_rechazo) : null}
                            {o.revisado_por ? fila("Revisado por (id)", `${o.revisado_por} · ${o.revisado_ec || formatearFecha(o.revisado_en)}`)
                                : aprobadaPorOcr(o) ? fila("Revisado por", "Automático (validación del comprobante)") : null}
                            {fila("Votos acreditados / saldo", o.votos_acreditados != null ? `${o.votos_acreditados} · saldo ${o.saldo_votos ?? "—"}` : null)}
                            {fila("Intentos del cron", o.intentos_acreditar ? `${o.intentos_acreditar} (último ${o.ultimo_intento_ec || "—"})` : 0)}
                        </TableBody></Table>

                        {o.metodo_pago === "TRANSFERENCIA" ? <LecturaComprobante lectura={o.respuesta_pago} montoOrden={o.monto} /> : null}

                        {o.estado === "EN_REVISION" ? <RevisarTransferencia key={o.orden_id + (o.respuesta_pago?.ocr?.numero || "")} orden={o} duplicado={datos.duplicado}
                            onAprobar={onAprobar} onRechazar={onRechazar} onGuardarNumero={onGuardarNumero} onAnular={onAnular} /> : null}

                        {o.estado !== "EN_REVISION" && datos.duplicado ? (
                            <Alert severity="error" sx={{ mb: 2 }}>El N° de comprobante <b>{o.respuesta_pago?.ocr?.numero}</b> ya se usó en <b>{datos.duplicado.texto}</b>.</Alert>
                        ) : null}

                        {o.estado !== "EN_REVISION" && ANULABLES.includes(o.estado) ? (
                            <Box mb={2}><Button variant="outlined" color="error" onClick={() => onAnular(o.orden_id)}>Anular orden</Button></Box>
                        ) : null}

                        {datos.links?.length || ["DEUNA", "PAGOPLUX", "RECAUDACION"].includes(o.metodo_pago) ? (
                            <Box mb={2}>
                                <Button variant="outlined" color="info" disabled={analizando} onClick={analizar}>
                                    {analizando ? "Consultando..." : "Analizar pago en la pasarela (Deuna / banco)"}
                                </Button>
                                <Typography variant="caption" color="text.secondary" display="block" mt={0.5}>
                                    Solo consulta: muestra lo que se le pregunta a la pasarela y lo que responde. No cambia ni acredita nada.
                                </Typography>
                                {analisis?.error ? <Alert severity="error" sx={{ mt: 1 }}>{analisis.error}</Alert> : null}
                                {analisis?.resultados ? <Box mt={1}><AnalisisPago analisis={analisis} estadoOrden={o.estado} onReacreditar={onReacreditar} ordenId={o.orden_id} /></Box> : null}
                            </Box>
                        ) : null}

                        {REACREDITABLES.includes(o.estado) ? (
                            <Box mb={2}><Button variant="contained" color="warning" startIcon={<ReplayIcon />} onClick={() => onReacreditar(o.orden_id)}>
                                Reacreditar (comprobar pago y avisar a La Casa 593)
                            </Button></Box>
                        ) : null}

                        <Typography variant="subtitle2" mb={0.5}>
                            {o.metodo_pago === "TRANSFERENCIA" && datos.links.length ? `Links de pago de intentos anteriores (${datos.links.length})` : `Links de pago generados (${datos.links.length})`}
                        </Typography>
                        {o.metodo_pago === "TRANSFERENCIA" && datos.links.length ? (
                            <Typography variant="caption" color="text.secondary" display="block" mb={0.5}>
                                El cliente eligió antes tarjeta o Banco Pichincha en esta misma compra y luego pagó por transferencia. Si alguna vez paga uno
                                de estos links, la compra igual se acredita una sola vez.
                            </Typography>
                        ) : null}
                        <Table size="small" sx={{ mb: 2 }}>
                            <TableHead><TableRow><TableCell>Creado</TableCell><TableCell>Link</TableCell><TableCell>Pasarela</TableCell><TableCell align="right">Pedido</TableCell><TableCell align="right">Pagado</TableCell></TableRow></TableHead>
                            <TableBody>
                                {datos.links.map((l) => (
                                    <TableRow key={l.token_pago}>
                                        <TableCell>{l.creado_ec || formatearFecha(l.fecha_creacion)}</TableCell>
                                        <TableCell><Link href={l.link_pago} target="_blank" rel="noreferrer">{String(l.link_pago || "").slice(0, 40)}…</Link></TableCell>
                                        <TableCell>{textoMetodo(l.metodo, true)}: {l.estado_pasarela || (o.metodo_pago === "TRANSFERENCIA" ? "intento anterior, sin pago" : "sin aviso")}</TableCell>
                                        <TableCell align="right">{l.monto_pedido ? dinero(l.monto_pedido) : "—"}</TableCell>
                                        <TableCell align="right">{l.monto_pasarela ? dinero(l.monto_pasarela) : "—"}</TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>

                        <Typography variant="subtitle2" mb={0.5}>Respuesta de La Casa 593</Typography>
                        <Box component="pre" sx={{ bgcolor: "#1e1e1e", color: "#d4d4d4", p: 1.5, borderRadius: 1, overflowX: "auto", fontSize: "0.8em", maxHeight: 220 }}>
                            {JSON.stringify(o.respuesta_casa593, null, 2) || "—"}
                        </Box>
                    </>
                )}
            </DialogContent>
            <Dialog open={ampliada} onClose={() => setAmpliada(false)} maxWidth="lg" fullWidth>
                <DialogTitle sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    Comprobante de la orden {ordenId}
                    <IconButton aria-label="Cerrar comprobante" onClick={() => setAmpliada(false)}><CloseIcon /></IconButton>
                </DialogTitle>
                <DialogContent dividers sx={{ textAlign: "center" }}>
                    {o?.comprobante_url ? <Box component="img" src={o.comprobante_url} alt="Comprobante ampliado" sx={{ maxWidth: "100%", maxHeight: "85vh" }} /> : null}
                </DialogContent>
            </Dialog>
        </Dialog>
    );
}

export default function Ordenes({ rango, notificar }) {
    const [filtros, setFiltros] = useState({ estado: "", paquete: "", metodo: "", origen: "", buscar: "" });
    const [buscarTexto, setBuscarTexto] = useState("");
    const [pagination, setPagination] = useState({ pageIndex: 0, pageSize: 25 });
    const [resp, setResp] = useState({ data: [], total: 0, paquetes: [], porMetodo: null, metodosActivos: true });
    const [cargando, setCargando] = useState(false);
    const [detalle, setDetalle] = useState(null);
    const [versionDetalle, setVersionDetalle] = useState(0);
    const [trabajando, setTrabajando] = useState("");

    const params = { ...rango, ...filtros };
    const cargar = async () => {
        setCargando(true);
        try {
            const r = await OrdenesCasa593({ ...params, page: pagination.pageIndex + 1, limit: pagination.pageSize });
            setResp({ data: r?.data || [], total: r?.total || 0, paquetes: r?.paquetes || [], porMetodo: r?.porMetodo || null,
                metodosActivos: r?.metodosActivos !== false, totalesActivos: r?.totalesActivos !== false });
        } catch (err) {
            notificar(err?.response?.status === 403 ? "No tienes permiso para ver estos datos" : "No se pudieron cargar las órdenes", "error");
        } finally {
            setCargando(false);
        }
    };
    useEffect(() => { cargar(); }, [rango.desde, rango.hasta, filtros, pagination.pageIndex, pagination.pageSize]);
    // El texto se busca al dejar de escribir
    useEffect(() => {
        const t = setTimeout(() => { setPagination((p) => ({ ...p, pageIndex: 0 })); setFiltros((f) => ({ ...f, buscar: buscarTexto })); }, 400);
        return () => clearTimeout(t);
    }, [buscarTexto]);
    const cambiarFiltro = (campo, valor) => { setPagination((p) => ({ ...p, pageIndex: 0 })); setFiltros((f) => ({ ...f, [campo]: valor })); };
    // "Por revisar" = estado EN_REVISION (transferencias); las demas pestanas filtran por metodo
    const pestana = filtros.estado === "EN_REVISION" && !filtros.metodo ? "REVISAR" : filtros.metodo;
    const cambiarPestana = (valor) => {
        setPagination((p) => ({ ...p, pageIndex: 0 }));
        setFiltros((f) => (valor === "REVISAR" ? { ...f, metodo: "", estado: "EN_REVISION" }
            : { ...f, metodo: valor, estado: pestana === "REVISAR" ? "" : f.estado }));
    };
    const conteoDe = (p) => {
        if (!resp.porMetodo) return null;
        if (!p.valor) return Object.entries(resp.porMetodo).filter(([k]) => k !== "EN_REVISION").reduce((s, [, n]) => s + n, 0);
        return resp.porMetodo[p.conteo || p.valor] ?? 0;
    };

    const reacreditar = async (ordenId) => {
        if (!window.confirm(`¿Volver a comprobar el pago de la orden ${ordenId} y acreditar los votos?\nNo se acredita dos veces.`)) return;
        try {
            const r = await ReacreditarOrdenCasa593(ordenId);
            notificar(r?.success ? `Orden ${ordenId}: ${r.message}` : `Orden ${ordenId}: ${r?.message || "no se pudo acreditar"}`, r?.success ? "success" : "warning");
            setDetalle(null);
            cargar();
        } catch (_e) {
            notificar("No se pudo reacreditar la orden", "error");
        }
    };

    // Al aprobar se ofrece avisarle al cliente por WhatsApp (el bot no puede escribirle solo)
    const [avisoAprobada, setAvisoAprobada] = useState(null);
    const aprobar = async (ordenId, referencia, orden = null) => {
        if (!window.confirm(`¿Confirmas que la transferencia llegó (comprobante ${referencia})?\nSe acreditan los votos al cliente.`)) return;
        try {
            const r = await AprobarTransferenciaConAviso(ordenId, referencia);
            if (r?.cancelado) return notificar(`Orden ${ordenId}: no se aprobó (comprobante ya usado)`, "info");
            const avisado = r?.success && r?.aviso?.ok;
            notificar(`Orden ${ordenId}: ${r?.message || (r?.success ? "aprobada" : "no se pudo aprobar")}` + (avisado ? " · Se le avisó al cliente por WhatsApp ✅" : ""),
                r?.success ? "success" : "warning");
            // Si el aviso automatico no salio (no configurado, o el cliente no escribio en 24 h) queda el boton manual
            if (r?.success && !avisado && orden?.telefono) {
                setAvisoAprobada({ ordenId, telefono: orden.telefono, votos: r.votosAcreditados || orden.votos, motivo: r?.aviso?.mensaje || "" });
            }
            setDetalle(null);
            cargar();
        } catch (_e) {
            notificar("No se pudo aprobar la transferencia", "error");
        }
    };
    const rechazar = async (ordenId) => {
        const motivo = window.prompt("Motivo del rechazo (lo ves tú en el panel):", "No llegó la transferencia");
        if (motivo === null) return;
        try {
            const r = await RechazarTransferenciaCasa593(ordenId, motivo);
            notificar(`Orden ${ordenId}: ${r?.message || "no se pudo rechazar"}` + (r?.aviso?.ok ? " · Se le avisó al cliente por WhatsApp" : ""), r?.success ? "success" : "warning");
            setDetalle(null);
            cargar();
        } catch (_e) {
            notificar("No se pudo rechazar la transferencia", "error");
        }
    };

    const anular = async (ordenId) => {
        const motivo = window.prompt(`Anular la orden ${ordenId}. Motivo (lo ves tú en el panel):`, "Comprobante no válido");
        if (motivo === null) return;
        try {
            const r = await AnularOrdenCasa593(ordenId, motivo);
            notificar(`Orden ${ordenId}: ${r?.message || (r?.success ? "anulada" : "no se pudo anular")}`, r?.success ? "success" : "warning");
            setDetalle(null);
            cargar();
        } catch (_e) {
            notificar("No se pudo anular la orden", "error");
        }
    };

    // Guarda el N° de comprobante sin aprobar; si ya se uso en otra orden o compra lo avisa (queda marcado en rojo)
    const guardarNumero = async (ordenId, numero) => {
        try {
            const r = await GuardarComprobanteCasa593(ordenId, numero);
            notificar(`Orden ${ordenId}: ${r?.message || (r?.success ? "número guardado" : "no se pudo guardar")}`, r?.success ? (r.duplicado ? "warning" : "success") : "warning");
            setVersionDetalle((v) => v + 1);
            cargar();
        } catch (_e) {
            notificar("No se pudo guardar el número de comprobante", "error");
        }
    };

    // Lee con el OCR los comprobantes sin numero. NUNCA aprueba: solo escribe el numero para que un admin apruebe a mano
    const leerComprobantes = async () => {
        if (!window.confirm("Se leerán con el OCR (de a 20) los comprobantes de transferencia que aún no tienen número.\nNo se aprueba nada: queda para que lo apruebes tú, con el número escrito y marcado en rojo si está repetido.\n¿Continuar?")) return;
        setTrabajando("ocr");
        try {
            const r = await LeerComprobantesOcrCasa593(20);
            if (!r?.success) return notificar(r?.message || "No se pudieron leer los comprobantes", "warning");
            const repetidos = (r.repetidos || []).length;
            notificar(`OCR: ${r.leidos} leídos, ${r.conNumero} con número${repetidos ? `, ${repetidos} REPETIDOS (en rojo)` : ""}, ${r.noLeidos} no se pudieron leer`
                + (r.quedan ? ` · Quedan ${r.quedan}: vuelve a pulsar` : ""), repetidos || r.noLeidos ? "warning" : "success");
            cargar();
        } catch (_e) {
            notificar("No se pudieron leer los comprobantes", "error");
        } finally {
            setTrabajando("");
        }
    };

    // Vuelve a preguntar a Deuna por las ordenes anuladas / pendientes. Solo acredita las que Deuna confirma como pagadas
    const revisarDeuna = async () => {
        if (!window.confirm("Se le volverá a preguntar a Deuna por las órdenes ANULADAS o PENDIENTES de los últimos 3 días.\nSolo se acreditan las que Deuna confirme como pagadas. ¿Continuar?")) return;
        setTrabajando("deuna");
        try {
            const r = await RevisarPagosDeunaCasa593(3);
            if (!r?.success) return notificar(r?.message || "No se pudo revisar Deuna", "warning");
            const n = (r.acreditadas || []).length;
            notificar(n ? `Deuna: ${r.revisadas} revisadas, ${n} estaban pagadas y se acreditaron (${r.acreditadas.join(", ")})` : `Deuna: ${r.revisadas} revisadas, ninguna tiene pago`,
                n ? "success" : "info");
            cargar();
        } catch (_e) {
            notificar("No se pudo revisar Deuna", "error");
        } finally {
            setTrabajando("");
        }
    };

    const exportar = async () => {
        try {
            const filas = await TodasLasPaginas(OrdenesCasa593, params);
            exportarExcel(filas.map((o) => ({
                Orden: o.orden_id, Creada: o.creada_ec || formatearFecha(o.fecha_creacion), Estado: ESTADOS_ORDEN[o.estado]?.texto || o.estado,
                Metodo: !o.metodo_pago && !o.link_pago ? "" : textoMetodo(o.metodo_pago, true), Comprobante: o.comprobante_url || "",
                Numero_comprobante: o.numero_comprobante || "", Comprobante_repetido: o.comprobante_repetido || "",
                Aprobacion: aprobadaPorOcr(o) ? "Automática (OCR)" : o.revisado_por ? "Manual" : "", Lectura_OCR: o.ocr_motivo || "",
                Telefono: o.telefono, Cliente: o.nombre, Correo: o.correo, Cedula: o.cedula, Paquete: o.paquete_nombre, Votos: o.votos,
                Precio: o.monto, Cargos: o.cargos, Total_a_cobrar: o.total_a_cobrar, Cobrado: o.cobrado, Pagada: o.pagado_ec, Referencia: o.referencia_pago, Votos_acreditados: o.votos_acreditados,
            })), "casa593_ordenes");
        } catch (_e) {
            notificar("No se pudo exportar", "error");
        }
    };

    return (
        <Box>
            {resp.totalesActivos === false ? (
                <Alert severity="info" sx={{ mb: 2 }}>
                    Para ver el <b>total a cobrar</b> de cada orden falta aplicar en la base de datos la actualización
                    <b> 2026-10-21-casa593-totales</b>. Mientras tanto se ve el precio y lo cobrado por la pasarela.
                </Alert>
            ) : null}
            {!resp.metodosActivos ? (
                <Alert severity="warning" sx={{ mb: 2 }}>
                    Banco Pichincha, Banco Guayaquil y transferencia no están activos en el servidor (falta aplicar la actualización de la base de datos
                    <b> 2026-10-11-casa593-metodos-pago</b>). Mientras tanto todas las órdenes se ven como pagadas con tarjeta.
                </Alert>
            ) : null}
            {avisoAprobada ? (
                <Alert severity="success" sx={{ mb: 2 }} onClose={() => setAvisoAprobada(null)}
                    action={<Button color="success" variant="outlined" size="small" startIcon={<WhatsAppIcon />} target="_blank" rel="noreferrer"
                        href={linkAvisoAprobada(avisoAprobada.telefono, avisoAprobada.votos)}>Avisar por WhatsApp</Button>}>
                    Orden {avisoAprobada.ordenId} aprobada: <b>+{avisoAprobada.votos} votos</b> para {avisoAprobada.telefono}. Avísale al cliente para
                    que vuelva al chat del bot y los dé.
                    {avisoAprobada.motivo ? <> (No se le pudo avisar solo: {avisoAprobada.motivo}.)</> : null}
                </Alert>
            ) : null}
            <Tabs value={pestana} onChange={(_e, v) => cambiarPestana(v)} variant="scrollable" scrollButtons="auto" sx={{ mb: 2 }}>
                {PESTANAS_METODO.filter((p) => resp.metodosActivos || !p.valor).map((p) => {
                    const n = conteoDe(p);
                    return <Tab key={p.valor || "todas"} value={p.valor} label={n === null ? p.texto : `${p.texto} (${n})`}
                        sx={p.valor === "REVISAR" && n ? { color: "info.main", fontWeight: 600 } : undefined} />;
                })}
            </Tabs>
            <Box display="flex" gap={1.5} mb={2} flexWrap="wrap" alignItems="center">
                <FormControl size="small" sx={{ minWidth: 190 }}>
                    <InputLabel>Estado</InputLabel>
                    <Select label="Estado" value={filtros.estado} onChange={(e) => cambiarFiltro("estado", e.target.value)}>
                        <MenuItem value="">Todos</MenuItem>
                        {Object.entries(ESTADOS_ORDEN).map(([k, v]) => <MenuItem key={k} value={k}>{v.texto}</MenuItem>)}
                    </Select>
                </FormControl>
                <FormControl size="small" sx={{ minWidth: 150 }}>
                    <InputLabel>Origen</InputLabel>
                    <Select label="Origen" value={filtros.origen} onChange={(e) => cambiarFiltro("origen", e.target.value)}>
                        <MenuItem value="">Todos</MenuItem>
                        <MenuItem value="BOT">WhatsApp (bot)</MenuItem>
                        <MenuItem value="WEB">Página La Casa 593</MenuItem>
                        <MenuItem value="PRUEBA">Pruebas de la API</MenuItem>
                    </Select>
                </FormControl>
                <FormControl size="small" sx={{ minWidth: 160 }}>
                    <InputLabel>Paquete</InputLabel>
                    <Select label="Paquete" value={filtros.paquete} onChange={(e) => cambiarFiltro("paquete", e.target.value)}>
                        <MenuItem value="">Todos</MenuItem>
                        {resp.paquetes.map((p) => <MenuItem key={p} value={p}>{p}</MenuItem>)}
                    </Select>
                </FormControl>
                <TextField size="small" label="Buscar (orden, teléfono, nombre, correo, cédula, referencia)" sx={{ minWidth: 380 }}
                    value={buscarTexto} onChange={(e) => setBuscarTexto(e.target.value)} />
                <Button variant="outlined" startIcon={<FileDownloadIcon />} onClick={exportar}>Excel</Button>
                {resp.metodosActivos ? (
                    <>
                        <Button variant="outlined" color="info" disabled={!!trabajando} onClick={leerComprobantes}>{trabajando === "ocr" ? "Leyendo..." : "Leer comprobantes con OCR"}</Button>
                        <Button variant="outlined" color="warning" disabled={!!trabajando} onClick={revisarDeuna}>{trabajando === "deuna" ? "Revisando..." : "Revisar pagos Deuna"}</Button>
                    </>
                ) : null}
            </Box>
            <MaterialReactTable
                columns={COLUMNAS}
                data={resp.data}
                localization={MRT_Localization_ES}
                manualPagination
                rowCount={resp.total}
                onPaginationChange={setPagination}
                state={{ pagination, isLoading: cargando }}
                enableGlobalFilter={false}
                enableColumnFilters={false}
                enableSorting={false}
                enableRowActions
                positionActionsColumn="last"
                renderRowActions={({ row }) => (
                    <Box display="flex">
                        <Tooltip title="Ver detalle"><IconButton size="small" onClick={() => setDetalle(row.original.orden_id)}><VisibilityIcon fontSize="small" /></IconButton></Tooltip>
                        {row.original.estado === "EN_REVISION" ? (
                            <Tooltip title="Revisar transferencia"><IconButton size="small" color="info" onClick={() => setDetalle(row.original.orden_id)}><FactCheckIcon fontSize="small" /></IconButton></Tooltip>
                        ) : null}
                        {row.original.metodo_pago === "TRANSFERENCIA" && row.original.estado === "ACREDITADO" ? (
                            <Tooltip title="Avisar al cliente por WhatsApp"><IconButton size="small" color="success" target="_blank" rel="noreferrer"
                                href={linkAvisoAprobada(row.original.telefono, row.original.votos_acreditados || row.original.votos)}><WhatsAppIcon fontSize="small" /></IconButton></Tooltip>
                        ) : null}
                        {REACREDITABLES.includes(row.original.estado) && row.original.estado !== "PENDIENTE" ? (
                            <Tooltip title="Reacreditar"><IconButton size="small" color="warning" onClick={() => reacreditar(row.original.orden_id)}><ReplayIcon fontSize="small" /></IconButton></Tooltip>
                        ) : null}
                    </Box>
                )}
                muiTableProps={{ sx: { tableLayout: "fixed" } }}
            />
            <DetalleOrden ordenId={detalle} version={versionDetalle} onClose={() => setDetalle(null)} onReacreditar={reacreditar} onAprobar={aprobar}
                onRechazar={rechazar} onGuardarNumero={guardarNumero} onAnular={anular} />
        </Box>
    );
}
