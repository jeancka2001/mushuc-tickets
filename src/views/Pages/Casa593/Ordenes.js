import { useEffect, useRef, useState } from "react";
import MaterialReactTable from "material-react-table";
import { MRT_Localization_ES } from "material-react-table/locales/es";
import {
    Accordion, AccordionDetails, AccordionSummary, Alert, Box, Button, Chip, Dialog, DialogContent, DialogTitle, FormControl, IconButton, InputLabel, Link,
    MenuItem, Select, Tab, Table, TableBody, TableCell, TableHead, TableRow, Tabs, TextField, Tooltip, Typography,
} from "@mui/material";
import VisibilityIcon from "@mui/icons-material/Visibility";
import CloseIcon from "@mui/icons-material/Close";
import FileDownloadIcon from "@mui/icons-material/FileDownload";
import ReplayIcon from "@mui/icons-material/Replay";
import FactCheckIcon from "@mui/icons-material/FactCheck";
import PersonSearchIcon from "@mui/icons-material/PersonSearch";
import ArchiveOutlinedIcon from "@mui/icons-material/ArchiveOutlined";
import UnarchiveOutlinedIcon from "@mui/icons-material/UnarchiveOutlined";
import WhatsAppIcon from "@mui/icons-material/WhatsApp";
import EmailOutlinedIcon from "@mui/icons-material/EmailOutlined";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import {
    AnalizarPagoCasa593, AnularOrdenCasa593, AprobarTransferenciaConAviso, ComentarOrdenCasa593, GuardarComprobanteCasa593, GuardarOrdenesCasa593, LeerComprobantesOcrCasa593, OrdenCasa593,
    OrdenesCasa593, ReacreditarOrdenCasa593, RechazarTransferenciaCasa593, ResolucionPagoCasa593, RevisarPagosDeunaCasa593, TodasLasPaginasInfo, UnirOrdenesCasa593,
} from "utils/Casa593AdminQuery";
import CorreoCliente from "./CorreoCliente";
import { AvisoComprobante, RepetidosDialog } from "./AnalisisComprobante";
import {
    bloque, chipEstado, claveCliente, dinero, ESTADOS_ORDEN, ESTADOS_PAGO, estiloTabla, exportarExcel, formatearFecha, linkAvisoAprobada, linkPedirDiferenciaWhatsApp,
    linkWhatsApp, RESOLUCIONES_PAGO, RESOLUCIONES_POR_PAGO, textoEstadoPago, textoMetodo, tieneTelefono, tituloBloque,
} from "./comunes";

// Estados en los que tiene sentido volver a comprobar el pago. ANULADA incluida: un pago hecho por el link despues de que
// la orden se anulo igual se acredita (el servidor siempre le pregunta a la pasarela antes de acreditar)
const REACREDITABLES = ["PAGADO", "ERROR_ACREDITAR", "MONTO_NO_COINCIDE", "PENDIENTE", "ANULADA"];
// Estados en los que un admin puede anular la orden
const ANULABLES = ["PENDIENTE", "EN_REVISION", "MONTO_NO_COINCIDE"];
// Respuestas del servidor al aprobar que piden corregir algo (la ventana de la orden se queda abierta)
const AVISOS_APROBAR = ["MONTO_MENOR", "NO_AUTORIZADO_DIFERENCIA", "COMENTARIO_REQUERIDO", "MONTO_INVALIDO"];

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

// Transferencia cuyo comprobante muestra menos de lo que se pidio (p. ej. $1.00 de $1.60): { recibidoCentavos, esperadoCentavos, faltaCentavos } o null
export const pagoIncompleto = (o) => {
    if (o.metodo_pago !== "TRANSFERENCIA" || ["ACREDITADO", "PAGADO"].includes(o.estado)) return null;
    if (o.total_a_cobrar === null || o.total_a_cobrar === undefined || o.ocr_monto_centavos === null || o.ocr_monto_centavos === undefined) return null;
    const esperado = Math.round(Number(o.total_a_cobrar) * 100);
    const recibido = Number(o.ocr_monto_centavos);
    return recibido > 0 && recibido < esperado ? { recibidoCentavos: recibido, esperadoCentavos: esperado, faltaCentavos: esperado - recibido } : null;
};

// Estado que se ve en pantalla: una transferencia por revisar cuyo comprobante muestra menos de lo pedido es "Por revisar: pago incompleto"
// (aparte de "Transferencia por revisar"); en la base sigue EN_REVISION. Mismo criterio que el filtro del servidor.
export const estadoVisible = (o) => (o && o.estado === "EN_REVISION" && pagoIncompleto(o) ? "REVISAR_INCOMPLETO" : o && o.estado);

// Pestanas: metodo de pago (y "por revisar" = transferencias con comprobante esperando a un admin)
export const PESTANAS_METODO = [
    { valor: "", texto: "Todas" },
    { valor: "PAGOPLUX", texto: "Tarjeta (link)" },
    { valor: "DEUNA", texto: "Banco Pichincha" },
    { valor: "RECAUDACION", texto: "Banco Guayaquil" },
    { valor: "TRANSFERENCIA", texto: "Transferencia" },
    { valor: "REVISAR", texto: "Por revisar", conteo: "NORMAL" },
    { valor: "REVISAR_INCOMPLETO", texto: "Por revisar: incompletas", conteo: "INCOMPLETA" },
    { valor: "SIN_METODO", texto: "Sin pagar aún" },
];

// Comentarios: tipo -> texto y color de la etiqueta
const TIPOS_COMENTARIO = {
    COMENTARIO: { texto: "Comentario", color: "primary" },
    RECHAZO: { texto: "Rechazo", color: "warning" },
    ANULACION: { texto: "Anulación", color: "default" },
    DIFERENCIA: { texto: "Pago incompleto", color: "info" },
    CONTACTO: { texto: "Correo al cliente", color: "secondary" },
};
const etiquetaComentario = (tipo, pequena = true) => {
    const t = TIPOS_COMENTARIO[tipo] || TIPOS_COMENTARIO.COMENTARIO;
    return <Chip size={pequena ? "small" : "medium"} variant="outlined" color={t.color} label={t.texto} sx={{ height: 20, fontSize: "0.7rem" }} />;
};
const quienYCuando = (c) => [c.usuario, c.creado_ec].filter(Boolean).join(" · ");

function CeldaPago({ o }) {
    if (!o.metodo_pago && !o.link_pago) return "—";
    const falta = pagoIncompleto(o);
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
            {falta ? (
                <Tooltip title={`El comprobante muestra ${centavosADinero(falta.recibidoCentavos)} y se pidieron ${centavosADinero(falta.esperadoCentavos)}`}>
                    <Chip size="small" color="warning" label={`Faltan ${centavosADinero(falta.faltaCentavos)}`} sx={{ mt: 0.5, height: 20, fontWeight: 600 }} />
                </Tooltip>
            ) : null}
        </Box>
    );
}

// Etiqueta del estado del pago en la lista: solo cuando hay diferencia (incompleto / excedido) y, si ya se resolvio, como quedo
function EtiquetaPago({ o }) {
    if (o.pago_estado !== "INCOMPLETO" && o.pago_estado !== "EXCEDIDO") return null;
    const incompleto = o.pago_estado === "INCOMPLETO";
    const dif = Math.abs(Number(o.pago_diferencia || 0));
    const resuelto = o.pago_resolucion ? (o.pago_resolucion.texto || "") : "";
    return (
        <Tooltip title={<Box><b>{ESTADOS_PAGO[o.pago_estado].texto}</b>{incompleto ? ` · faltan ${dinero(dif)}` : ` · sobran ${dinero(dif)}`}
            {incompleto && o.pago_cubre_precio === false ? <div>No cubre el precio del paquete: la diferencia sale de nuestro lado</div> : null}
            {incompleto && o.pago_cubre_precio ? <div>Cubre el precio; no llegaron {dinero(o.pago_comision_no_cobrada)} de nuestros cargos</div> : null}
            <div>{resuelto ? `Estado: ${resuelto}` : "Sin resolver: ábrela para dejar su estado"}</div></Box>}>
            <Chip size="small" color={resuelto ? "default" : ESTADOS_PAGO[o.pago_estado].color} variant={resuelto ? "outlined" : "filled"}
                label={`${incompleto ? "Incompleto" : "Excedido"} ${incompleto ? "−" : "+"}${dinero(dif).replace("$ ", "$")}${resuelto ? " · " + resuelto.split(" (")[0] : ""}`}
                sx={{ display: "flex", mt: 0.5, height: 20, fontWeight: 600, maxWidth: "100%" }} />
        </Tooltip>
    );
}

// Ultimo comentario de la orden (rechazos y anulaciones incluidos); el resto se ve al pasar el mouse y en el detalle
function CeldaComentario({ o }) {
    const c = o.comentario_ultimo;
    if (!c) return "—";
    const mas = Math.max(0, Number(o.comentarios_total || 0) - 1);
    return (
        <Tooltip title={<Box><b>{(TIPOS_COMENTARIO[c.tipo] || TIPOS_COMENTARIO.COMENTARIO).texto}</b>{quienYCuando(c) ? ` · ${quienYCuando(c)}` : ""}<div>{c.texto}</div>{mas ? <i>y {mas} más en el detalle</i> : null}</Box>}>
            <Box>
                <Typography variant="caption" sx={{ display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden", lineHeight: 1.35 }}>{c.texto}</Typography>
                {mas ? <Typography variant="caption" color="text.secondary">+{mas} más</Typography> : null}
            </Box>
        </Tooltip>
    );
}

const COLUMNAS = [
    { accessorKey: "fecha_creacion", header: "Creada", size: 130, Cell: ({ row }) => row.original.creada_ec || formatearFecha(row.original.fecha_creacion) },
    { accessorKey: "estado", header: "Estado", size: 150, Cell: ({ row }) => chipEstado(estadoVisible(row.original)) },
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
        Cell: ({ row }) => (
            <Box>
                <Typography component="span" variant="body2" color={cobradoMenor(row.original) ? "error" : "inherit"}>{dinero(row.original.cobrado)}</Typography>
                <EtiquetaPago o={row.original} />
            </Box>
        ),
    },
    { accessorKey: "comentario_ultimo", header: "Comentario", size: 210, Cell: ({ row }) => <CeldaComentario o={row.original} /> },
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
        <Box sx={bloque}>
            <Typography sx={tituloBloque}>Lectura del comprobante (OCR del bot)</Typography>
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

// Botones para escribirle al cliente: WhatsApp (si hay telefono) y correo (si hay correo). Con `diferencia` el mensaje ya pide lo que falta
function ContactoCliente({ telefono, correo, nombre, ordenId, diferencia = null, tamano = "small", onEnviado = null }) {
    const [correoAbierto, setCorreoAbierto] = useState(false);
    const datos = diferencia ? { nombre, ordenId, recibidoCentavos: diferencia.recibidoCentavos, esperadoCentavos: diferencia.esperadoCentavos } : null;
    const hayTel = tieneTelefono(telefono);
    const hayCorreo = /\S+@\S+/.test(String(correo || ""));
    if (!hayTel && !hayCorreo) return <Typography variant="body2" color="text.secondary">Esta orden no tiene teléfono ni correo del cliente.</Typography>;
    return (
        <Box display="flex" gap={1} flexWrap="wrap">
            {hayTel ? (
                <Button size={tamano} variant="outlined" color="success" startIcon={<WhatsAppIcon />} target="_blank" rel="noreferrer"
                    href={datos ? linkPedirDiferenciaWhatsApp(datos, telefono) : linkWhatsApp(telefono)}>
                    {datos ? `Pedir los ${centavosADinero(diferencia.faltaCentavos)} por WhatsApp` : "Escribir por WhatsApp"}
                </Button>
            ) : null}
            {hayCorreo ? (
                // El correo sale desde el sistema (no abre tu programa de correo): el panel dice si salio o no y deja un comentario
                <Button size={tamano} variant="outlined" startIcon={<EmailOutlinedIcon />} onClick={() => setCorreoAbierto(true)}>
                    {datos ? "Pedir lo que falta por correo" : "Escribir por correo"}
                </Button>
            ) : null}
            {hayCorreo ? <CorreoCliente abierto={correoAbierto} onClose={() => setCorreoAbierto(false)} ordenId={ordenId} correo={String(correo).trim()} nombre={nombre}
                diferencia={datos ? { recibidoCentavos: diferencia.recibidoCentavos, esperadoCentavos: diferencia.esperadoCentavos } : null} onEnviado={onEnviado} /> : null}
        </Box>
    );
}

function RevisarTransferencia({ orden, duplicado, esperadoCentavos, ocrMontoCentavos, contacto, onAprobar, onRechazar, onGuardarNumero, onAnular }) {
    // Se sugiere el numero que leyo el OCR; el admin lo confirma con el banco
    const [referencia, setReferencia] = useState(orden.respuesta_pago?.ocr?.numero || "");
    // Monto que de verdad llego: lo que leyo el OCR; si no hay lectura, lo pedido. El revisor lo corrige con el estado de cuenta
    const [monto, setMonto] = useState(ocrMontoCentavos ? (ocrMontoCentavos / 100).toFixed(2) : esperadoCentavos ? (esperadoCentavos / 100).toFixed(2) : "");
    const [comentario, setComentario] = useState("");
    const [confirmando, setConfirmando] = useState(false);
    const ref = referencia.trim();
    const recibido = monto.trim() === "" ? null : Math.round(parseFloat(monto.replace(",", ".")) * 100);
    const montoValido = recibido === null || (Number.isFinite(recibido) && recibido > 0);
    const falta = esperadoCentavos && recibido !== null && montoValido && recibido < esperadoCentavos ? esperadoCentavos - recibido : 0;
    const precioCentavos = Math.round(Number(orden.monto || 0) * 100);
    const cubrePrecio = recibido !== null && recibido >= precioCentavos;
    const diferencia = falta ? { recibidoCentavos: recibido, esperadoCentavos, faltaCentavos: falta } : null;

    const aprobar = () => {
        if (falta) { setConfirmando(true); return; }
        // Solo se manda el monto cuando es distinto del pedido (si no, es la aprobacion de siempre)
        onAprobar(orden.orden_id, ref, orden, esperadoCentavos && recibido !== null && montoValido && recibido !== esperadoCentavos ? { montoRecibidoCentavos: recibido } : undefined);
    };
    const aceptarDiferencia = () => onAprobar(orden.orden_id, ref, orden, { montoRecibidoCentavos: recibido, aceptarDiferencia: true, comentario: comentario.trim() });

    return (
        <Alert severity="info" sx={{ mb: 3, borderRadius: 2 }} icon={false}>
            <Typography variant="subtitle2" mb={1}>Transferencia por revisar</Typography>
            {duplicado ? (
                <Alert severity="error" sx={{ mb: 1 }}>
                    El N° de comprobante que leyó el OCR (<b>{orden.respuesta_pago?.ocr?.numero}</b>) ya se usó en <b>{duplicado.texto}</b>.
                </Alert>
            ) : null}
            <Typography variant="body2" mb={1.5}>
                Busca en el banco una transferencia de <b>{esperadoCentavos ? centavosADinero(esperadoCentavos) : dinero(orden.monto)}</b>
                {esperadoCentavos && esperadoCentavos !== precioCentavos ? ` (paquete ${dinero(orden.monto)} + cargos)` : ""}.
                {orden.expira_ec ? <> Vence: <b>{orden.expira_ec}</b>.</> : null}
            </Typography>
            <Box display="flex" gap={1} flexWrap="wrap" alignItems="center">
                <TextField size="small" label="N° de comprobante del banco" value={referencia} inputProps={{ maxLength: 60 }}
                    onChange={(e) => setReferencia(e.target.value)} />
                {esperadoCentavos ? (
                    <TextField size="small" label="Monto que llegó (USD)" value={monto} sx={{ width: 170 }} error={!montoValido}
                        inputProps={{ inputMode: "decimal", maxLength: 10 }} onChange={(e) => { setMonto(e.target.value); setConfirmando(false); }} />
                ) : null}
                <Button variant="outlined" disabled={ref.length < 3} onClick={() => onGuardarNumero(orden.orden_id, ref)}>Guardar número</Button>
                <Button variant="contained" color="success" disabled={ref.length < 3 || !montoValido} onClick={aprobar}>Aprobar y acreditar</Button>
                <Button variant="outlined" color="error" onClick={() => onRechazar(orden.orden_id)}>Rechazar</Button>
                <Button variant="outlined" color="error" onClick={() => onAnular(orden.orden_id)}>Anular orden</Button>
            </Box>

            {diferencia ? (
                <Alert severity="warning" sx={{ mt: 2 }} icon={false}>
                    <Typography variant="subtitle2" gutterBottom>Pago incompleto: llegaron {centavosADinero(recibido)} de {centavosADinero(esperadoCentavos)} (faltan {centavosADinero(falta)})</Typography>
                    <Typography variant="body2" mb={1.5}>
                        {cubrePrecio
                            ? <>Lo recibido <b>cubre el precio del paquete</b> ({dinero(orden.monto)}); solo faltan cargos.</>
                            : <>Lo recibido <b>no cubre ni el precio del paquete</b> ({dinero(orden.monto)}); solo un administrador puede aceptarlo así.</>}
                    </Typography>
                    <ContactoCliente {...contacto} ordenId={orden.orden_id} diferencia={diferencia} />
                    {confirmando ? (
                        <Box mt={2}>
                            <TextField fullWidth multiline minRows={2} size="small" label="Comentario obligatorio (queda guardado en la orden)" value={comentario} inputProps={{ maxLength: 500 }}
                                placeholder="Ej: El cliente avisó que faltó el cargo; se acepta por ser cliente frecuente"
                                onChange={(e) => setComentario(e.target.value)} />
                            <Box display="flex" gap={1} mt={1}>
                                <Button variant="contained" color="warning" disabled={comentario.trim().length < 3} onClick={aceptarDiferencia}>Aceptar pago incompleto y acreditar</Button>
                                <Button onClick={() => setConfirmando(false)}>Cancelar</Button>
                            </Box>
                        </Box>
                    ) : null}
                </Alert>
            ) : null}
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
                <Box key={r.token} sx={{ border: "1px solid", borderColor: "divider", borderRadius: 2, p: 1.5, mb: 1 }}>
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

// Los cuatro montos de la orden en una franja: lo que recibe La Casa 593, los cargos, lo que se le pidio al cliente y lo que de verdad se cobro
function FranjaMontos({ o }) {
    const celda = (titulo, valor, extra = null, color = "inherit") => (
        <Box sx={{ p: 1.5, minWidth: 0 }}>
            <Typography variant="caption" color="text.secondary" display="block">{titulo}</Typography>
            <Typography component="div" variant="h6" sx={{ fontVariantNumeric: "tabular-nums", lineHeight: 1.3, color }}>{valor}</Typography>
            {extra}
        </Box>
    );
    const sinTotal = o.total_a_cobrar === null || o.total_a_cobrar === undefined;
    return (
        <Box sx={{ ...bloque, display: "grid", gridTemplateColumns: { xs: "repeat(2, 1fr)", sm: "repeat(4, 1fr)" }, border: "1px solid", borderColor: "divider", borderRadius: 2,
            "& > div:not(:first-of-type)": { borderLeft: { sm: "1px solid" }, borderColor: "divider" } }}>
            {celda("Precio (La Casa 593)", dinero(o.monto))}
            {celda("Cargos", o.cargos === null || o.cargos === undefined ? "—" : dinero(o.cargos),
                o.cargos !== null && o.cargos !== undefined && o.desglose_cobro ? <Typography variant="caption" color="text.secondary" display="block">({textoDesglose(o.desglose_cobro)})</Typography> : null)}
            {celda("Total a cobrar", sinTotal ? "—" : dinero(o.total_a_cobrar),
                sinTotal ? <Typography variant="caption" color="text.secondary" display="block">Sin registrar</Typography> : null)}
            {celda("Cobrado", o.cobrado === null || o.cobrado === undefined ? "—" : <>{dinero(o.cobrado)}{cobradoMenor(o) ? " (menos de lo que se pidió)" : ""}</>, null, cobradoMenor(o) ? "error.main" : "inherit")}
        </Box>
    );
}

// Todo lo escrito de la orden (rechazos y anulaciones incluidos) + caja para agregar. Los comentarios no se editan ni se borran.
function ComentariosOrden({ comentarios, ordenId, onComentar }) {
    const [texto, setTexto] = useState("");
    const [guardando, setGuardando] = useState(false);
    const enviar = async () => {
        setGuardando(true);
        try { if (await onComentar(ordenId, texto.trim())) setTexto(""); } finally { setGuardando(false); }
    };
    return (
        <Box sx={bloque}>
            <Typography sx={tituloBloque}>Comentarios{comentarios.length ? ` (${comentarios.length})` : ""}</Typography>
            <Box display="flex" gap={1} alignItems="flex-start" mb={1.5}>
                <TextField fullWidth size="small" multiline minRows={2} label="Agregar un comentario" value={texto} inputProps={{ maxLength: 1000 }}
                    onChange={(e) => setTexto(e.target.value)} />
                <Button variant="contained" disabled={guardando || texto.trim().length < 2} onClick={enviar} sx={{ whiteSpace: "nowrap" }}>Guardar comentario</Button>
            </Box>
            {comentarios.length ? comentarios.map((c, i) => (
                <Box key={c.id || i} sx={{ py: 1, borderTop: i ? "1px solid" : 0, borderColor: "divider" }}>
                    <Box display="flex" alignItems="center" gap={1} flexWrap="wrap">
                        {etiquetaComentario(c.tipo)}
                        <Typography variant="caption" color="text.secondary">{quienYCuando(c) || "Registro anterior de la orden"}</Typography>
                    </Box>
                    <Typography variant="body2" sx={{ mt: 0.5, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{c.texto}</Typography>
                </Box>
            )) : <Typography variant="body2" color="text.secondary">Aún no hay comentarios.</Typography>}
        </Box>
    );
}

// Estado del pago en el detalle: cuanto se pidio, cuanto llego, que significa para las cuentas y, para admin, dejar anotado como quedo
function EstadoPago({ o, onResolver }) {
    const [resolucion, setResolucion] = useState("");
    const [nota, setNota] = useState("");
    const [adicional, setAdicional] = useState("");
    const [guardando, setGuardando] = useState(false);
    useEffect(() => { setResolucion(""); setNota(""); setAdicional(""); }, [o.orden_id, o.pago_estado, o.pago_resolucion && o.pago_resolucion.estado]);
    if (o.pago_estado !== "INCOMPLETO" && o.pago_estado !== "EXCEDIDO") return null;
    const incompleto = o.pago_estado === "INCOMPLETO";
    const dif = Math.abs(Number(o.pago_diferencia || 0));
    const opciones = RESOLUCIONES_POR_PAGO[o.pago_estado] || [];
    const guardar = async () => {
        setGuardando(true);
        try {
            const cuerpo = { resolucion, nota: nota.trim() };
            if (resolucion === "DIFERENCIA_COBRADA") cuerpo.montoAdicionalCentavos = Math.round(Number(String(adicional).replace(",", ".")) * 100);
            await onResolver(o.orden_id, cuerpo);
        } finally { setGuardando(false); }
    };
    const adicionalValido = resolucion !== "DIFERENCIA_COBRADA" || Number(String(adicional).replace(",", ".")) > 0;
    return (
        <Box sx={bloque}>
            <Typography sx={tituloBloque}>Estado del pago</Typography>
            <Alert severity={incompleto ? "warning" : "info"} sx={{ mb: 1.5 }}>
                <b>{ESTADOS_PAGO[o.pago_estado].texto}:</b> se pidieron {dinero(o.total_a_cobrar)} y llegaron {dinero(o.cobrado)} ({incompleto ? "faltan" : "sobran"} <b>{dinero(dif)}</b>).
                {incompleto && o.pago_cubre_precio ? <> Cubre el precio del paquete ({dinero(o.monto)}): a La Casa 593 se le paga completo y no llegaron {dinero(o.pago_comision_no_cobrada)} de nuestros cargos.</> : null}
                {incompleto && o.pago_cubre_precio === false ? <> <b>No cubre el precio del paquete</b> ({dinero(o.monto)}): a La Casa 593 se le paga completo y {dinero(o.pago_perdida)} salen de nuestro lado.</> : null}
                {!incompleto ? <> El sobrante queda a favor de la empresa salvo que se devuelva al cliente.</> : null}
            </Alert>
            <Box display="flex" alignItems="center" gap={1} flexWrap="wrap" mb={1.5}>
                <Typography variant="body2" color="text.secondary">Estado actual:</Typography>
                {o.pago_resolucion
                    ? <Chip size="small" color="primary" variant="outlined" label={`${o.pago_resolucion.texto}${o.pago_resolucion.automatica ? " (al aprobar)" : ""}`} />
                    : <Chip size="small" color="warning" label="Sin resolver" />}
                {o.pago_resolucion && o.pago_resolucion.nota ? <Typography variant="caption" color="text.secondary">{o.pago_resolucion.nota}</Typography> : null}
            </Box>
            <Box display="flex" gap={1.5} flexWrap="wrap" alignItems="flex-start">
                <FormControl size="small" sx={{ minWidth: 260 }}>
                    <InputLabel id="resolucion-pago-label">Cambiar estado a</InputLabel>
                    <Select labelId="resolucion-pago-label" label="Cambiar estado a" value={resolucion} onChange={(e) => setResolucion(e.target.value)}>
                        {opciones.map((k) => <MenuItem key={k} value={k}>{RESOLUCIONES_PAGO[k]}</MenuItem>)}
                    </Select>
                </FormControl>
                {resolucion === "DIFERENCIA_COBRADA" ? (
                    <TextField size="small" label="Cuánto pagó ($)" sx={{ width: 140 }} value={adicional} onChange={(e) => setAdicional(e.target.value)} inputProps={{ inputMode: "decimal" }} />
                ) : null}
                <TextField size="small" label="Nota (por qué)" sx={{ minWidth: 260, flex: 1 }} value={nota} onChange={(e) => setNota(e.target.value)} inputProps={{ maxLength: 250 }} />
                <Button variant="contained" disabled={guardando || !resolucion || nota.trim().length < 3 || !adicionalValido} onClick={guardar}>
                    {guardando ? "Guardando..." : "Guardar estado"}
                </Button>
            </Box>
        </Box>
    );
}

// Unir dos ordenes del mismo cliente que pago en dos transferencias (p. ej. $1.00 + $0.60 de un total de $1.60): el pago de la otra cuenta en esta
function UnirOrdenes({ o, candidatas, onUnir }) {
    const [otra, setOtra] = useState("");
    const [vista, setVista] = useState(null);
    const [trabajando, setTrabajando] = useState("");
    useEffect(() => { setOtra(""); setVista(null); }, [o.orden_id]);
    const elegida = otra.trim();
    const revisar = async () => {
        setTrabajando("revisando"); setVista(null);
        try { setVista(await onUnir(o.orden_id, { otraOrden: elegida, aplicar: false })); } finally { setTrabajando(""); }
    };
    const unir = async () => {
        if (!window.confirm(`¿Unir la orden ${elegida} a la orden ${o.orden_id}?\nLa orden ${elegida} se anula (sin acreditar votos) y su pago cuenta en esta.`)) return;
        setTrabajando("uniendo");
        try {
            const r = await onUnir(o.orden_id, { otraOrden: elegida, aplicar: true, nota: "" });
            if (!r?.success) setVista(r);
        } finally { setTrabajando(""); }
    };
    const plan = vista && vista.success ? vista.resumen : null;
    const textoResultado = plan ? (plan.resultado === "COMPLETO" ? "Queda como pago completo"
        : plan.resultado === "INCOMPLETO" ? `Sigue incompleto: faltan ${centavosADinero(plan.faltaCentavos)}` : `Queda excedido: sobran ${centavosADinero(plan.sobraCentavos)}`) : "";
    return (
        <Box sx={bloque}>
            <Typography sx={tituloBloque}>Unir con otra orden del cliente</Typography>
            <Typography variant="body2" color="text.secondary" mb={1}>
                Si el cliente pagó en dos transferencias, une la otra orden: su pago cuenta en esta y la otra se anula sin acreditar votos. Deben ser del mismo cliente (mismo WhatsApp, correo, cédula o nombre).
            </Typography>
            <Box display="flex" gap={1.5} flexWrap="wrap" alignItems="flex-start">
                {candidatas.length ? (
                    <FormControl size="small" sx={{ minWidth: 300 }}>
                        <InputLabel id="unir-candidata-label">Otra orden del cliente</InputLabel>
                        <Select labelId="unir-candidata-label" label="Otra orden del cliente" value={candidatas.some((c) => c.orden_id === otra) ? otra : ""}
                            onChange={(e) => { setOtra(e.target.value); setVista(null); }}>
                            {candidatas.map((c) => (
                                <MenuItem key={c.orden_id} value={c.orden_id}>
                                    {c.orden_id} · {c.paquete_nombre || "paquete"} · {c.monto_centavos ? centavosADinero(c.monto_centavos) : "sin monto"}{c.numero ? ` · comp. ${c.numero}` : ""}
                                </MenuItem>
                            ))}
                        </Select>
                    </FormControl>
                ) : null}
                <TextField size="small" label="o escribe el N° de la otra orden" sx={{ minWidth: 240 }} value={otra} onChange={(e) => { setOtra(e.target.value); setVista(null); }} />
                <Button variant="outlined" disabled={!elegida || !!trabajando} onClick={revisar}>{trabajando === "revisando" ? "Revisando..." : "Revisar unión"}</Button>
                <Button variant="contained" disabled={!plan || !!trabajando} onClick={unir}>{trabajando === "uniendo" ? "Uniendo..." : "Unir órdenes"}</Button>
            </Box>
            {vista && !vista.success ? <Alert severity="error" sx={{ mt: 1.5 }}>{vista.message || "No se pudo revisar la unión"}</Alert> : null}
            {plan ? (
                <Alert severity={plan.resultado === "COMPLETO" ? "success" : "warning"} sx={{ mt: 1.5 }}>
                    Se pidieron <b>{centavosADinero(plan.esperadoCentavos)}</b>: llegaron {centavosADinero(plan.actualCentavos)} + {centavosADinero(plan.aportaCentavos)} de la orden {plan.ordenUnida} = <b>{centavosADinero(plan.nuevoCentavos)}</b>. {textoResultado}.
                    {plan.coincidencia && plan.coincidencia.length ? <> Mismo cliente por: {plan.coincidencia.map((c) => ({ telefono: "WhatsApp", correo: "correo", cedula: "cédula", nombre: "nombre" }[c] || c)).join(", ")}.</> : null}
                </Alert>
            ) : null}
        </Box>
    );
}

function DetalleOrden({ ordenId, onClose, onReacreditar, onAprobar, onRechazar, onGuardarNumero, onAnular, onComentar, onResolverPago = async () => {}, onUnirOrdenes = async () => ({ success: false }), onGuardarParaDespues = async () => {}, onRefrescar = () => {}, onAbrirOrden = () => {}, version = 0 }) {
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
    const nombre = o ? (o.cliente_nombre || datos.cliente?.nombre || "") : "";
    const correo = o ? (o.cliente_correo || datos.cliente?.correo || "") : "";
    const contacto = o ? { telefono: o.telefono, correo, nombre, onEnviado: onRefrescar } : null;
    const numeroComprobante = o ? (String(o.referencia_pago || "").startsWith("TRF-") ? String(o.referencia_pago).slice(4) : o.respuesta_pago?.ocr?.numero || "") : "";
    const incompleto = o ? pagoIncompleto({ ...o, ocr_monto_centavos: datos.ocr_monto_centavos }) : null;
    return (
        <Dialog open={!!ordenId} onClose={onClose} maxWidth="md" fullWidth PaperProps={{ sx: { borderRadius: 3 } }}>
            <DialogTitle sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 1 }}>
                <Box display="flex" alignItems="center" gap={1.5} flexWrap="wrap">
                    <span>Orden {ordenId}{nombre ? ` · ${nombre}` : ""}</span>
                    {o ? chipEstado(estadoVisible({ ...o, ocr_monto_centavos: datos.ocr_monto_centavos })) : null}
                </Box>
                <IconButton onClick={onClose} aria-label="Cerrar"><CloseIcon /></IconButton>
            </DialogTitle>
            <DialogContent dividers>
                {!datos ? <Typography color="text.secondary">Cargando...</Typography> : !o ? <Alert severity="error">No se pudo cargar la orden</Alert> : (
                    <>
                        <FranjaMontos o={o} />
                        <EstadoPago o={o} onResolver={onResolverPago} />
                        {datos.unida_a ? (
                            <Alert severity="info" sx={{ mb: 3 }}>Esta orden se unió a la orden <b>{datos.unida_a.orden}</b>: su pago de <b>{centavosADinero(datos.unida_a.montoCentavos)}</b> cuenta allí (aquí no se acreditan votos).
                                {" "}<Link component="button" type="button" onClick={() => onAbrirOrden(datos.unida_a.orden)}>Ver la orden {datos.unida_a.orden}</Link></Alert>
                        ) : null}
                        {datos.pagos_unidos?.length ? (
                            <Alert severity="success" sx={{ mb: 3 }}>
                                Pagos unidos a esta orden: {datos.pagos_unidos.map((p) => `${p.orden} (${centavosADinero(p.montoCentavos)}${p.numero ? `, comprobante ${p.numero}` : ""})`).join(" · ")}.
                            </Alert>
                        ) : null}
                        {!datos.unida_a && (incompleto || (o.pago_estado === "INCOMPLETO")) && o.estado !== "ANULADA"
                            ? <UnirOrdenes o={o} candidatas={datos.candidatas_union || []} onUnir={onUnirOrdenes} /> : null}

                        {datos.cuenta_externa ? (
                            <Alert severity="warning" sx={{ mb: 3, borderRadius: 2 }}>
                                <b>Cuenta de COMPUTECNICSNET S.A. (Speed, otra empresa).</b> Estos pagos no se aprueban
                                solos: verifica en su banco que el dinero llegó.
                            </Alert>
                        ) : null}

                        {incompleto ? (
                            <Alert severity="warning" sx={{ mb: 3, borderRadius: 2 }}>
                                El comprobante muestra <b>{centavosADinero(incompleto.recibidoCentavos)}</b> y se pidieron <b>{centavosADinero(incompleto.esperadoCentavos)}</b>: faltan <b>{centavosADinero(incompleto.faltaCentavos)}</b>.
                                {o.estado === "EN_REVISION" ? " Pídele la diferencia al cliente o acepta el pago incompleto más abajo." : ""}
                                {o.estado !== "EN_REVISION" ? <Box mt={1}><ContactoCliente {...contacto} ordenId={o.orden_id} diferencia={incompleto} /></Box> : null}
                            </Alert>
                        ) : null}

                        <Box sx={bloque}>
                            <Typography sx={tituloBloque}>Cliente y contacto</Typography>
                            <Table size="small" sx={{ mb: 1.5 }}><TableBody>
                                {fila("Cliente", <><b>{nombre || "—"}</b>{o.telefono ? ` · ${o.telefono}` : ""}{["WEB", "PRUEBA"].includes(o.origen) ? " · desde la página de La Casa 593" : ""}</>)}
                                {fila("Correo / cédula", `${correo || "—"} · ${o.cliente_cedula || datos.cliente?.cedula || "—"}`)}
                            </TableBody></Table>
                            <ContactoCliente {...contacto} ordenId={o.orden_id} />
                        </Box>

                        <Box sx={bloque}>
                            <Typography sx={tituloBloque}>Orden y pago</Typography>
                            <Table size="small"><TableBody>
                                {fila("Método de pago", o.metodo_pago || o.link_pago ? textoMetodo(o.metodo_pago) : "—")}
                                {fila("Paquete", `${o.paquete_nombre || "—"} (${o.votos} votos)`)}
                                {fila("Creada / vence", `${o.creada_ec || formatearFecha(o.fecha_creacion)} · ${o.expira_ec || "—"}`)}
                                {fila("Pagada", o.pagado_ec)}
                                {fila("Referencia de pago", o.referencia_pago)}
                                {o.revisado_por ? fila("Revisado por (id)", `${o.revisado_por} · ${o.revisado_ec || formatearFecha(o.revisado_en)}`)
                                    : aprobadaPorOcr(o) ? fila("Revisado por", "Automático (validación del comprobante)") : null}
                                {fila("Votos acreditados / saldo", o.votos_acreditados != null ? `${o.votos_acreditados} · saldo ${o.saldo_votos ?? "—"}` : null)}
                                {fila("Intentos del cron", o.intentos_acreditar ? `${o.intentos_acreditar} (último ${o.ultimo_intento_ec || "—"})` : 0)}
                            </TableBody></Table>
                        </Box>

                        {o.comprobante_url ? (
                            <Box sx={bloque}>
                                <Typography sx={tituloBloque}>Comprobante</Typography>
                                <Link href={o.comprobante_url} target="_blank" rel="noreferrer">Abrir comprobante</Link>
                                {/* Foto que el cliente envio por WhatsApp; si el link no es una imagen se oculta */}
                                <Box component="img" src={o.comprobante_url} alt="Comprobante" onError={(e) => { e.currentTarget.style.display = "none"; }}
                                    onClick={() => setAmpliada(true)} title="Clic para ampliar"
                                    sx={{ display: "block", mt: 1, maxWidth: "100%", maxHeight: 380, borderRadius: 2, border: "1px solid", borderColor: "divider", cursor: "zoom-in" }} />
                            </Box>
                        ) : null}

                        {o.metodo_pago === "TRANSFERENCIA" ? <LecturaComprobante lectura={o.respuesta_pago} montoOrden={o.monto} /> : null}

                        {datos.duplicados?.length ? (
                            <AvisoComprobante ordenId={o.orden_id} numero={numeroComprobante} duplicados={datos.duplicados} contacto={contacto}
                                paquete={o.paquete_nombre} monto={o.monto} onEnviado={onRefrescar} onAbrirOrden={onAbrirOrden} />
                        ) : null}

                        {datos.guardada ? (
                            <Alert severity="info" sx={{ mb: 3 }} action={<Button color="inherit" size="small" onClick={() => onGuardarParaDespues("recuperar", [o.orden_id])}>Recuperar</Button>}>
                                Esta orden está <b>guardada para después</b>: no cuenta en el resumen, los contadores, el Excel ni los clientes. Al recuperarla vuelve tal cual estaba.
                            </Alert>
                        ) : null}

                        {o.estado === "EN_REVISION" ? <RevisarTransferencia key={o.orden_id + (o.respuesta_pago?.ocr?.numero || "") + (datos.unidos_centavos || 0)} orden={o} duplicado={datos.duplicados?.length ? null : datos.duplicado}
                            esperadoCentavos={datos.esperado_centavos} ocrMontoCentavos={datos.ocr_monto_centavos} contacto={contacto}
                            onAprobar={onAprobar} onRechazar={onRechazar} onGuardarNumero={onGuardarNumero} onAnular={onAnular} /> : null}

                        {o.estado === "EN_REVISION" && !datos.guardada && datos.puede_guardar ? (
                            <Box sx={bloque}>
                                <Typography variant="body2" color="text.secondary" mb={1}>
                                    Si todavía no se puede resolver, guárdala para después: se aparta del resumen y de las listas (sin cambiar su estado) y la recuperas cuando quieras desde la pestaña "Guardadas".
                                </Typography>
                                <Button variant="outlined" startIcon={<ArchiveOutlinedIcon />} onClick={() => onGuardarParaDespues("guardar", [o.orden_id])}>Guardar para después</Button>
                            </Box>
                        ) : null}

                        {o.estado !== "EN_REVISION" && datos.duplicado && !datos.duplicados?.length ? (
                            <Alert severity="error" sx={{ mb: 3 }}>El N° de comprobante <b>{o.respuesta_pago?.ocr?.numero}</b> ya se usó en <b>{datos.duplicado.texto}</b>.</Alert>
                        ) : null}

                        {o.estado !== "EN_REVISION" && ANULABLES.includes(o.estado) ? (
                            <Box sx={bloque}><Button variant="outlined" color="error" onClick={() => onAnular(o.orden_id)}>Anular orden</Button></Box>
                        ) : null}

                        <ComentariosOrden comentarios={datos.comentarios || []} ordenId={o.orden_id} onComentar={onComentar} />

                        {datos.links?.length || ["DEUNA", "PAGOPLUX", "RECAUDACION"].includes(o.metodo_pago) ? (
                            <Box sx={bloque}>
                                <Button variant="outlined" color="info" disabled={analizando} onClick={analizar}>
                                    {analizando ? "Consultando..." : "Analizar pago en la pasarela (Deuna / banco)"}
                                </Button>
                                {analisis?.error ? <Alert severity="error" sx={{ mt: 1 }}>{analisis.error}</Alert> : null}
                                {analisis?.resultados ? <Box mt={1}><AnalisisPago analisis={analisis} estadoOrden={o.estado} onReacreditar={onReacreditar} ordenId={o.orden_id} /></Box> : null}
                            </Box>
                        ) : null}

                        {REACREDITABLES.includes(o.estado) ? (
                            <Box sx={bloque}><Button variant="contained" color="warning" startIcon={<ReplayIcon />} onClick={() => onReacreditar(o.orden_id)}>
                                Reacreditar
                            </Button></Box>
                        ) : null}

                        <Box sx={bloque}>
                            <Typography sx={tituloBloque}>
                                {o.metodo_pago === "TRANSFERENCIA" && datos.links.length ? `Links de pago de intentos anteriores (${datos.links.length})` : `Links de pago generados (${datos.links.length})`}
                            </Typography>
                            <Table size="small">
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
                        </Box>

                        <Accordion disableGutters elevation={0} sx={{ border: "1px solid", borderColor: "divider", borderRadius: 2, "&:before": { display: "none" } }}>
                            <AccordionSummary expandIcon={<ExpandMoreIcon />}><Typography variant="subtitle2">Respuesta de La Casa 593</Typography></AccordionSummary>
                            <AccordionDetails>
                                <Box component="pre" sx={{ bgcolor: "#1e1e1e", color: "#d4d4d4", p: 1.5, borderRadius: 1, overflowX: "auto", fontSize: "0.8em", maxHeight: 220, m: 0 }}>
                                    {JSON.stringify(o.respuesta_casa593, null, 2) || "—"}
                                </Box>
                            </AccordionDetails>
                        </Accordion>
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
    const [filtros, setFiltros] = useState({ estado: "", paquete: "", metodo: "", origen: "", pago: "", guardadas: "", buscar: "" });
    // Ordenes marcadas en la tabla (por N° de orden) para guardarlas / recuperarlas juntas
    const [seleccion, setSeleccion] = useState({});
    const [buscarTexto, setBuscarTexto] = useState("");
    const [pagination, setPagination] = useState({ pageIndex: 0, pageSize: 25 });
    const [resp, setResp] = useState({ data: [], total: 0, paquetes: [], porMetodo: null, porPago: null, porRevision: null, metodosActivos: true });
    const [cargando, setCargando] = useState(false);
    // Desde Comprobantes de pago -> Casa 593 se abre directo la orden elegida (la pagina deja su id en sessionStorage)
    const [detalle, setDetalle] = useState(() => {
        try {
            const id = sessionStorage.getItem("casa593_abrir_orden");
            if (id) sessionStorage.removeItem("casa593_abrir_orden");
            return id || null;
        } catch (_e) { return null; }
    });
    const [repetidosAbierto, setRepetidosAbierto] = useState(false);
    const [versionDetalle, setVersionDetalle] = useState(0);
    const [trabajando, setTrabajando] = useState("");

    const params = { ...rango, ...filtros };
    const cargar = async () => {
        setCargando(true);
        try {
            const r = await OrdenesCasa593({ ...params, page: pagination.pageIndex + 1, limit: pagination.pageSize });
            setSeleccion({});
            setResp({ data: r?.data || [], total: r?.total || 0, paquetes: r?.paquetes || [], porMetodo: r?.porMetodo || null, porPago: r?.porPago || null, porRevision: r?.porRevision || null,
                guardadas: r?.guardadas ?? null, metodosActivos: r?.metodosActivos !== false, totalesActivos: r?.totalesActivos !== false });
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
    // "Por revisar" = transferencias EN_REVISION con el pago completo; "Por revisar: incompletas" = las de pago incompleto (estado aparte);
    // las demas pestanas filtran por metodo
    const esPestanaRevision = (v) => v === "REVISAR" || v === "REVISAR_INCOMPLETO";
    // "Guardadas" = transferencias por revisar apartadas para despues (solo admin): no cuentan en ningun otro lado
    const enGuardadas = filtros.guardadas === "1";
    const pestana = enGuardadas ? "GUARDADAS" : !filtros.metodo && filtros.estado === "EN_REVISION" ? "REVISAR"
        : !filtros.metodo && filtros.estado === "REVISAR_INCOMPLETO" ? "REVISAR_INCOMPLETO" : filtros.metodo;
    const cambiarPestana = (valor) => {
        setPagination((p) => ({ ...p, pageIndex: 0 }));
        setFiltros((f) => (valor === "GUARDADAS" ? { ...f, metodo: "", estado: "", pago: "", guardadas: "1" }
            : valor === "REVISAR" ? { ...f, metodo: "", estado: "EN_REVISION", guardadas: "" }
                : valor === "REVISAR_INCOMPLETO" ? { ...f, metodo: "", estado: "REVISAR_INCOMPLETO", guardadas: "" }
                    : { ...f, metodo: valor, guardadas: "", estado: esPestanaRevision(pestana) || enGuardadas ? "" : f.estado }));
    };
    // Las que se pueden marcar: las transferencias por revisar y las guardadas
    const seleccionables = enGuardadas || ["EN_REVISION", "REVISAR_INCOMPLETO"].includes(filtros.estado);
    const marcadas = Object.keys(seleccion).filter((id) => seleccion[id]);
    const conteoDe = (p) => {
        if (esPestanaRevision(p.valor)) return resp.porRevision ? resp.porRevision[p.conteo] ?? 0 : (p.valor === "REVISAR" && resp.porMetodo ? resp.porMetodo.EN_REVISION ?? 0 : null);
        if (!resp.porMetodo) return null;
        if (!p.valor) return Object.entries(resp.porMetodo).filter(([k]) => k !== "EN_REVISION").reduce((s, [, n]) => s + n, 0);
        return resp.porMetodo[p.conteo || p.valor] ?? 0;
    };

    // Guardar para despues / recuperar (solo admin: el servidor lo valida). No cambia el estado de la orden
    const guardarParaDespues = async (accion, ordenIds) => {
        const guardar = accion === "guardar";
        const cuantas = ordenIds.length === 1 ? `la orden ${ordenIds[0]}` : `${ordenIds.length} órdenes`;
        const nota = window.prompt(guardar
            ? `Se guardará ${cuantas} para después: dejará de contar en el resumen, las listas y el Excel hasta que la recuperes.\nNota (opcional, queda como comentario):`
            : `Se recuperará ${cuantas}: volverá a verse en las listas y el resumen.\nNota (opcional, queda como comentario):`, "");
        if (nota === null) return;
        try {
            const r = await GuardarOrdenesCasa593(accion, ordenIds, nota);
            notificar(r?.message || (r?.success ? "Listo" : "No se pudo completar"), r?.success && r.aplicadas ? "success" : "warning");
            setDetalle(null);
            setVersionDetalle((v) => v + 1);
            cargar();
        } catch (_e) {
            notificar(guardar ? "No se pudo guardar para después" : "No se pudo recuperar", "error");
        }
    };

    // La columna de acciones de la tabla se arma una sola vez: lo que cambia (estado de la lista, pestana) lo lee de aqui
    const acciones = useRef({});
    acciones.current = { guardarParaDespues, enGuardadas, hayGuardadas: resp.guardadas !== null && resp.guardadas !== undefined };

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
    // extra (pago incompleto): { montoRecibidoCentavos, aceptarDiferencia, comentario }. Aceptar la diferencia ya se confirmo en el formulario
    const aprobar = async (ordenId, referencia, orden = null, extra = null) => {
        if (!extra?.aceptarDiferencia && !window.confirm(`¿Confirmas que la transferencia llegó (comprobante ${referencia})?\nSe acreditan los votos al cliente.`)) return;
        try {
            const r = extra ? await AprobarTransferenciaConAviso(ordenId, referencia, extra) : await AprobarTransferenciaConAviso(ordenId, referencia);
            if (r?.cancelado) return notificar(`Orden ${ordenId}: no se aprobó (comprobante ya usado)`, "info");
            // El servidor pide corregir algo (monto, comentario o permiso): la orden sigue abierta para corregirlo
            if (AVISOS_APROBAR.includes(r?.codigo)) return notificar(`Orden ${ordenId}: ${r.message || r.mensaje}`, "warning");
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
        const motivo = window.prompt("Motivo del rechazo (queda guardado como comentario de la orden):", "No llegó la transferencia");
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
        const motivo = window.prompt(`Anular la orden ${ordenId}. Motivo (queda guardado como comentario de la orden):`, "Comprobante no válido");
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

    // Todos los registros de un cliente: se limpian los filtros y se busca por su WhatsApp (o correo / cedula / nombre si no tiene)
    const verRegistrosDelCliente = (o) => {
        const clave = claveCliente(o);
        if (!clave) return notificar("Este cliente no tiene teléfono, correo, cédula ni nombre para buscarlo", "warning");
        setPagination((p) => ({ ...p, pageIndex: 0 }));
        setFiltros((f) => ({ ...f, estado: "", paquete: "", metodo: "", origen: "", pago: "", guardadas: "" }));
        setBuscarTexto(clave);
    };

    // Unir dos ordenes del mismo cliente (pago en dos transferencias). Con aplicar=false solo revisa; devuelve la respuesta del servidor
    const unirOrdenes = async (ordenId, cuerpo) => {
        try {
            const r = await UnirOrdenesCasa593(ordenId, cuerpo);
            if (cuerpo.aplicar) {
                notificar(r?.success ? `Orden ${ordenId}: ${r.message}` : `Orden ${ordenId}: ${r?.message || "no se pudo unir"}`, r?.success ? "success" : "warning");
                if (r?.success) { setVersionDetalle((v) => v + 1); cargar(); }
            }
            return r;
        } catch (_e) {
            if (cuerpo.aplicar) notificar("No se pudo unir las órdenes", "error");
            return { success: false, message: "No se pudo conectar. Intenta de nuevo." };
        }
    };

    // Estado de un pago incompleto / excedido (solo admin: el servidor lo valida)
    const resolverPago = async (ordenId, cuerpo) => {
        try {
            const r = await ResolucionPagoCasa593(ordenId, cuerpo);
            notificar(r?.success ? `Orden ${ordenId}: estado del pago guardado` : `Orden ${ordenId}: ${r?.message || "no se pudo guardar"}`, r?.success ? "success" : "warning");
            if (r?.success) { setVersionDetalle((v) => v + 1); cargar(); }
        } catch (_e) {
            notificar("No se pudo guardar el estado del pago", "error");
        }
    };

    // Comentario del equipo en la orden. Solo se agregan: no se editan ni se borran
    const comentar = async (ordenId, texto) => {
        try {
            const r = await ComentarOrdenCasa593(ordenId, texto);
            notificar(r?.success ? `Orden ${ordenId}: comentario guardado` : `Orden ${ordenId}: ${r?.message || "no se pudo guardar el comentario"}`, r?.success ? "success" : "warning");
            if (r?.success) { setVersionDetalle((v) => v + 1); cargar(); }
            return !!r?.success;
        } catch (_e) {
            notificar("No se pudo guardar el comentario", "error");
            return false;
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
        setTrabajando("excel");
        try {
            const { filas, total, completo } = await TodasLasPaginasInfo(OrdenesCasa593, params);
            exportarExcel(filas.map((o) => ({
                Orden: o.orden_id, Creada: o.creada_ec || formatearFecha(o.fecha_creacion), Estado: ESTADOS_ORDEN[estadoVisible(o)]?.texto || o.estado,
                Metodo: !o.metodo_pago && !o.link_pago ? "" : textoMetodo(o.metodo_pago, true), Comprobante: o.comprobante_url || "",
                Numero_comprobante: o.numero_comprobante || "", Comprobante_repetido: o.comprobante_repetido || "",
                Aprobacion: aprobadaPorOcr(o) ? "Automática (OCR)" : o.revisado_por ? "Manual" : "", Lectura_OCR: o.ocr_motivo || "",
                Telefono: o.telefono, Cliente: o.nombre, Correo: o.correo, Cedula: o.cedula, Paquete: o.paquete_nombre, Votos: o.votos,
                Precio: o.monto, Cargos: o.cargos, Total_a_cobrar: o.total_a_cobrar, Cobrado: o.cobrado,
                Unida_a: o.unida_a || "", Ordenes_unidas: (o.pagos_unidos || []).join(", "), Estado_pago: textoEstadoPago(o), Diferencia: o.pago_estado === "INCOMPLETO" || o.pago_estado === "EXCEDIDO" ? o.pago_diferencia : "",
                Resolucion_pago: o.pago_resolucion ? o.pago_resolucion.texto : "", Cargos_no_cobrados: o.pago_estado === "INCOMPLETO" ? o.pago_comision_no_cobrada : "",
                Perdida_por_no_cubrir_precio: o.pago_estado === "INCOMPLETO" ? o.pago_perdida : "", Pagada: o.pagado_ec, Referencia: o.referencia_pago, Votos_acreditados: o.votos_acreditados,
                Comentario: o.comentario_ultimo ? o.comentario_ultimo.texto : "",
            })), "casa593_ordenes");
            notificar(completo ? `Excel listo: ${filas.length} órdenes` : `Excel con ${filas.length} de ${total} órdenes: usa los filtros (fechas, estado) para bajar el resto`, completo ? "success" : "warning");
        } catch (_e) {
            notificar("No se pudo exportar", "error");
        } finally {
            setTrabajando("");
        }
    };

    return (
        <Box>
            {resp.totalesActivos === false ? (
                <Alert severity="info" sx={{ mb: 2 }}>
                    Falta aplicar la actualización <b>2026-10-21-casa593-totales</b> para ver el total a cobrar.
                </Alert>
            ) : null}
            {!resp.metodosActivos ? (
                <Alert severity="warning" sx={{ mb: 2 }}>
                    Banco Pichincha, Banco Guayaquil y transferencia no están activos en el servidor (falta la actualización <b>2026-10-11-casa593-metodos-pago</b>).
                </Alert>
            ) : null}
            {avisoAprobada ? (
                <Alert severity="success" sx={{ mb: 2 }} onClose={() => setAvisoAprobada(null)}
                    action={<Button color="success" variant="outlined" size="small" startIcon={<WhatsAppIcon />} target="_blank" rel="noreferrer"
                        href={linkAvisoAprobada(avisoAprobada.telefono, avisoAprobada.votos)}>Avisar por WhatsApp</Button>}>
                    Orden {avisoAprobada.ordenId} aprobada: <b>+{avisoAprobada.votos} votos</b> para {avisoAprobada.telefono}.
                    {avisoAprobada.motivo ? <> (No se le pudo avisar solo: {avisoAprobada.motivo}.)</> : null}
                </Alert>
            ) : null}
            <Tabs value={pestana} onChange={(_e, v) => cambiarPestana(v)} variant="scrollable" scrollButtons="auto" sx={{ mb: 2, minHeight: 40,
                "& .MuiTab-root": { textTransform: "none", fontWeight: 600, minHeight: 40, py: 0.5 }, "& .MuiTabs-indicator": { height: 3, borderRadius: "3px 3px 0 0" } }}>
                {PESTANAS_METODO.filter((p) => (resp.metodosActivos || !p.valor) && (p.valor !== "REVISAR_INCOMPLETO" || resp.porRevision)).map((p) => {
                    const n = conteoDe(p);
                    return <Tab key={p.valor || "todas"} value={p.valor} label={n === null ? p.texto : `${p.texto} (${n})`}
                        sx={esPestanaRevision(p.valor) && n ? { color: p.valor === "REVISAR" ? "info.main" : "warning.main", fontWeight: 700 } : undefined} />;
                })}
                {(resp.guardadas !== null && resp.guardadas !== undefined) || enGuardadas ? (
                    <Tab value="GUARDADAS" icon={<ArchiveOutlinedIcon fontSize="small" />} iconPosition="start" label={`Guardadas${resp.guardadas ? ` (${resp.guardadas})` : ""}`}
                        sx={{ ml: "auto" }} />
                ) : null}
            </Tabs>
            <Box display="flex" gap={1.5} mb={2} flexWrap="wrap" alignItems="center" sx={{ p: 1.5, borderRadius: 2, bgcolor: "action.hover" }}>
                <FormControl size="small" sx={{ minWidth: 190, bgcolor: "background.paper" }}>
                    <InputLabel>Estado</InputLabel>
                    <Select label="Estado" value={filtros.estado} onChange={(e) => cambiarFiltro("estado", e.target.value)}>
                        <MenuItem value="">Todos</MenuItem>
                        {Object.entries(ESTADOS_ORDEN).map(([k, v]) => <MenuItem key={k} value={k}>{v.texto}</MenuItem>)}
                    </Select>
                </FormControl>
                {resp.porPago ? (
                    <FormControl size="small" sx={{ minWidth: 210, bgcolor: "background.paper" }}>
                        <InputLabel id="filtro-pago-label">Estado del pago</InputLabel>
                        <Select labelId="filtro-pago-label" label="Estado del pago" value={filtros.pago} onChange={(e) => cambiarFiltro("pago", e.target.value)}>
                            <MenuItem value="">Todos</MenuItem>
                            <MenuItem value="INCOMPLETO">Pago incompleto ({resp.porPago.INCOMPLETO})</MenuItem>
                            <MenuItem value="EXCEDIDO">Pago excedido ({resp.porPago.EXCEDIDO})</MenuItem>
                            <MenuItem value="DIFERENCIA">Incompleto o excedido ({resp.porPago.INCOMPLETO + resp.porPago.EXCEDIDO})</MenuItem>
                            <MenuItem value="SIN_RESOLVER">Por resolver ({resp.porPago.SIN_RESOLVER})</MenuItem>
                        </Select>
                    </FormControl>
                ) : null}
                <FormControl size="small" sx={{ minWidth: 150, bgcolor: "background.paper" }}>
                    <InputLabel>Origen</InputLabel>
                    <Select label="Origen" value={filtros.origen} onChange={(e) => cambiarFiltro("origen", e.target.value)}>
                        <MenuItem value="">Todos</MenuItem>
                        <MenuItem value="BOT">WhatsApp (bot)</MenuItem>
                        <MenuItem value="WEB">Página La Casa 593</MenuItem>
                        <MenuItem value="PRUEBA">Pruebas de la API</MenuItem>
                    </Select>
                </FormControl>
                <FormControl size="small" sx={{ minWidth: 160, bgcolor: "background.paper" }}>
                    <InputLabel>Paquete</InputLabel>
                    <Select label="Paquete" value={filtros.paquete} onChange={(e) => cambiarFiltro("paquete", e.target.value)}>
                        <MenuItem value="">Todos</MenuItem>
                        {resp.paquetes.map((p) => <MenuItem key={p} value={p}>{p}</MenuItem>)}
                    </Select>
                </FormControl>
                <TextField size="small" label="Buscar (orden, teléfono, nombre, correo, cédula, referencia)" sx={{ minWidth: 380, flex: 1, bgcolor: "background.paper" }}
                    value={buscarTexto} onChange={(e) => setBuscarTexto(e.target.value)} />
                {seleccionables && marcadas.length ? (
                    <Button variant="contained" color={enGuardadas ? "primary" : "info"} startIcon={enGuardadas ? <UnarchiveOutlinedIcon /> : <ArchiveOutlinedIcon />}
                        onClick={() => guardarParaDespues(enGuardadas ? "recuperar" : "guardar", marcadas)}>
                        {enGuardadas ? `Recuperar ${marcadas.length} marcadas` : `Guardar ${marcadas.length} para después`}
                    </Button>
                ) : null}
                <Button variant="outlined" startIcon={<FileDownloadIcon />} disabled={trabajando === "excel"} onClick={exportar}>{trabajando === "excel" ? "Preparando Excel..." : "Excel"}</Button>
                {resp.metodosActivos ? (
                    <>
                        <Button variant="outlined" color="info" disabled={!!trabajando} onClick={leerComprobantes}>{trabajando === "ocr" ? "Leyendo..." : "Leer comprobantes con OCR"}</Button>
                        <Button variant="outlined" color="error" startIcon={<FactCheckIcon />} disabled={!!trabajando} onClick={() => setRepetidosAbierto(true)}>Comprobantes repetidos</Button>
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
                state={{ pagination, isLoading: cargando, rowSelection: seleccion, columnVisibility: { "mrt-row-select": seleccionables } }}
                enableRowSelection={(row) => row.original.estado === "EN_REVISION"}
                getRowId={(o) => o.orden_id}
                onRowSelectionChange={setSeleccion}
                enableGlobalFilter={false}
                enableColumnFilters={false}
                enableSorting={false}
                enableRowActions
                positionActionsColumn="last"
                renderRowActions={({ row }) => {
                    const o = row.original;
                    const falta = pagoIncompleto(o);
                    const avisoTransferencia = o.metodo_pago === "TRANSFERENCIA" && o.estado === "ACREDITADO";
                    return (
                        <Box display="flex">
                            <Tooltip title="Ver detalle"><IconButton size="small" onClick={() => setDetalle(o.orden_id)}><VisibilityIcon fontSize="small" /></IconButton></Tooltip>
                            <Tooltip title="Ver todos los registros de este cliente"><span><IconButton size="small" disabled={!claveCliente(o)} aria-label="Ver registros del cliente"
                                onClick={() => verRegistrosDelCliente(o)}><PersonSearchIcon fontSize="small" /></IconButton></span></Tooltip>
                            {o.estado === "EN_REVISION" ? (
                                <Tooltip title="Revisar transferencia"><IconButton size="small" color="info" onClick={() => setDetalle(o.orden_id)}><FactCheckIcon fontSize="small" /></IconButton></Tooltip>
                            ) : null}
                            {o.estado === "EN_REVISION" && acciones.current.hayGuardadas ? (
                                acciones.current.enGuardadas
                                    ? <Tooltip title="Recuperar orden"><IconButton size="small" onClick={() => acciones.current.guardarParaDespues("recuperar", [o.orden_id])}><UnarchiveOutlinedIcon fontSize="small" /></IconButton></Tooltip>
                                    : <Tooltip title="Guardar para después"><IconButton size="small" onClick={() => acciones.current.guardarParaDespues("guardar", [o.orden_id])}><ArchiveOutlinedIcon fontSize="small" /></IconButton></Tooltip>
                            ) : null}
                            {avisoTransferencia ? (
                                <Tooltip title="Avisar al cliente por WhatsApp"><IconButton size="small" color="success" target="_blank" rel="noreferrer"
                                    href={linkAvisoAprobada(o.telefono, o.votos_acreditados || o.votos)}><WhatsAppIcon fontSize="small" /></IconButton></Tooltip>
                            ) : tieneTelefono(o.telefono) ? (
                                <Tooltip title={falta ? `Pedir los ${centavosADinero(falta.faltaCentavos)} que faltan por WhatsApp` : "Escribir por WhatsApp"}>
                                    <IconButton size="small" color={falta ? "warning" : "default"} target="_blank" rel="noreferrer"
                                        href={falta ? linkPedirDiferenciaWhatsApp({ nombre: o.nombre, ordenId: o.orden_id, ...falta }, o.telefono) : linkWhatsApp(o.telefono)}>
                                        <WhatsAppIcon fontSize="small" />
                                    </IconButton>
                                </Tooltip>
                            ) : null}
                            {REACREDITABLES.includes(o.estado) && o.estado !== "PENDIENTE" ? (
                                <Tooltip title="Reacreditar"><IconButton size="small" color="warning" onClick={() => reacreditar(o.orden_id)}><ReplayIcon fontSize="small" /></IconButton></Tooltip>
                            ) : null}
                        </Box>
                    );
                }}
                muiTableProps={{ sx: { tableLayout: "fixed" } }}
                {...estiloTabla}
            />
            <DetalleOrden ordenId={detalle} version={versionDetalle} onClose={() => setDetalle(null)} onReacreditar={reacreditar} onAprobar={aprobar}
                onRechazar={rechazar} onGuardarNumero={guardarNumero} onAnular={anular} onComentar={comentar} onResolverPago={resolverPago} onUnirOrdenes={unirOrdenes} onGuardarParaDespues={guardarParaDespues}
                onRefrescar={() => { setVersionDetalle((v) => v + 1); cargar(); }} onAbrirOrden={(id) => { setRepetidosAbierto(false); setDetalle(id); }} />
            <RepetidosDialog abierto={repetidosAbierto} onClose={() => setRepetidosAbierto(false)} onAbrirOrden={(id) => { setRepetidosAbierto(false); setDetalle(id); }} />
        </Box>
    );
}
