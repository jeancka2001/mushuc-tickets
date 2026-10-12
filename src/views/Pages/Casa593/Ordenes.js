import { useEffect, useState } from "react";
import MaterialReactTable from "material-react-table";
import { MRT_Localization_ES } from "material-react-table/locales/es";
import {
    Alert, Box, Button, Dialog, DialogContent, DialogTitle, FormControl, IconButton, InputLabel, Link, MenuItem,
    Select, Table, TableBody, TableCell, TableHead, TableRow, TextField, Tooltip, Typography,
} from "@mui/material";
import VisibilityIcon from "@mui/icons-material/Visibility";
import CloseIcon from "@mui/icons-material/Close";
import FileDownloadIcon from "@mui/icons-material/FileDownload";
import ReplayIcon from "@mui/icons-material/Replay";
import FactCheckIcon from "@mui/icons-material/FactCheck";
import {
    AprobarTransferenciaCasa593, OrdenCasa593, OrdenesCasa593, ReacreditarOrdenCasa593, RechazarTransferenciaCasa593, TodasLasPaginas,
} from "utils/Casa593AdminQuery";
import { chipEstado, dinero, ESTADOS_ORDEN, exportarExcel, formatearFecha, METODOS_PAGO, textoMetodo } from "./comunes";

// Estados en los que tiene sentido volver a comprobar el pago
const REACREDITABLES = ["PAGADO", "ERROR_ACREDITAR", "MONTO_NO_COINCIDE", "PENDIENTE"];

const COLUMNAS = [
    { accessorKey: "fecha_creacion", header: "Creada", size: 130, Cell: ({ cell }) => formatearFecha(cell.getValue()) },
    { accessorKey: "estado", header: "Estado", size: 150, Cell: ({ cell }) => chipEstado(cell.getValue()) },
    {
        accessorKey: "nombre", header: "Cliente", size: 190,
        Cell: ({ row }) => (<><div>{row.original.nombre || "—"}</div>
            <Typography variant="caption" color="text.secondary">{row.original.telefono}</Typography></>),
    },
    { accessorKey: "metodo_pago", header: "Pago", size: 100, Cell: ({ row }) => (row.original.estado === "PENDIENTE" && !row.original.metodo_pago ? "—" : textoMetodo(row.original.metodo_pago, true)) },
    { accessorKey: "paquete_nombre", header: "Paquete", size: 120 },
    { accessorKey: "votos", header: "Votos", size: 70 },
    { accessorKey: "monto", header: "Precio", size: 80, Cell: ({ cell }) => dinero(cell.getValue()) },
    { accessorKey: "cobrado", header: "Cobrado", size: 80, Cell: ({ cell }) => dinero(cell.getValue()) },
    { accessorKey: "pagado_ec", header: "Pagada", size: 130, Cell: ({ cell }) => cell.getValue() || "—" },
    { accessorKey: "orden_id", header: "Orden", size: 140 },
];

function RevisarTransferencia({ orden, onAprobar, onRechazar }) {
    const [referencia, setReferencia] = useState("");
    const ref = referencia.trim();
    return (
        <Alert severity="info" sx={{ mb: 2 }} icon={false}>
            <Typography variant="subtitle2" mb={1}>Transferencia por revisar</Typography>
            <Typography variant="body2" mb={1}>
                Busca en el banco una transferencia de <b>{dinero(orden.monto)}</b> (sin cargo por servicio). Si llegó, escribe el número de
                comprobante y aprueba: los votos se acreditan al cliente. Si no llegó o la foto no sirve, recházala: la compra vuelve a
                pendiente y el cliente puede pagar de nuevo.
                {orden.expira_ec ? <><br /><b>Revísala antes de que venza la compra ({orden.expira_ec})</b>: vencida, La Casa 593 puede no aceptar el pago.</> : null}
            </Typography>
            <Box display="flex" gap={1} flexWrap="wrap" alignItems="center">
                <TextField size="small" label="N° de comprobante del banco" value={referencia} inputProps={{ maxLength: 60 }}
                    onChange={(e) => setReferencia(e.target.value)} />
                <Button variant="contained" color="success" disabled={ref.length < 3} onClick={() => onAprobar(orden.orden_id, ref)}>Aprobar y acreditar</Button>
                <Button variant="outlined" color="error" onClick={() => onRechazar(orden.orden_id)}>Rechazar</Button>
            </Box>
        </Alert>
    );
}

function DetalleOrden({ ordenId, onClose, onReacreditar, onAprobar, onRechazar }) {
    const [datos, setDatos] = useState(null);
    useEffect(() => {
        setDatos(null);
        if (ordenId) OrdenCasa593(ordenId).then(setDatos).catch(() => setDatos({ success: false }));
    }, [ordenId]);
    const o = datos?.orden;
    const fila = (titulo, valor) => (<TableRow><TableCell sx={{ width: 190, color: "text.secondary" }}>{titulo}</TableCell><TableCell>{valor ?? "—"}</TableCell></TableRow>);
    return (
        <Dialog open={!!ordenId} onClose={onClose} maxWidth="md" fullWidth>
            <DialogTitle sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                Orden {ordenId}
                <IconButton onClick={onClose}><CloseIcon /></IconButton>
            </DialogTitle>
            <DialogContent dividers>
                {!datos ? <Typography color="text.secondary">Cargando...</Typography> : !o ? <Alert severity="error">No se pudo cargar la orden</Alert> : (
                    <>
                        <Table size="small" sx={{ mb: 2 }}><TableBody>
                            {fila("Estado", chipEstado(o.estado))}
                            {fila("Método de pago", o.metodo_pago || o.link_pago ? textoMetodo(o.metodo_pago) : "—")}
                            {fila("Cliente", `${datos.cliente?.nombre || "—"} · ${o.telefono}`)}
                            {fila("Correo / cédula", `${datos.cliente?.correo || "—"} · ${datos.cliente?.cedula || "—"}`)}
                            {fila("Paquete", `${o.paquete_nombre || "—"} (${o.votos} votos)`)}
                            {fila("Precio (La Casa 593)", dinero(o.monto))}
                            {fila("Creada / vence", `${formatearFecha(o.fecha_creacion)} · ${o.expira_ec || "—"}`)}
                            {fila("Pagada", o.pagado_ec)}
                            {fila("Referencia de pago", o.referencia_pago)}
                            {o.comprobante_url ? fila("Comprobante", (
                                <Box>
                                    <Link href={o.comprobante_url} target="_blank" rel="noreferrer">Abrir comprobante</Link>
                                    {/* Foto que el cliente envio por WhatsApp; si el link no es una imagen se oculta */}
                                    <Box component="img" src={o.comprobante_url} alt="Comprobante" onError={(e) => { e.currentTarget.style.display = "none"; }}
                                        sx={{ display: "block", mt: 1, maxWidth: "100%", maxHeight: 380, borderRadius: 1, border: "1px solid #ddd" }} />
                                </Box>
                            )) : null}
                            {o.motivo_rechazo ? fila("Último rechazo", o.motivo_rechazo) : null}
                            {o.revisado_por ? fila("Revisado por (id)", `${o.revisado_por} · ${formatearFecha(o.revisado_en)}`) : null}
                            {fila("Votos acreditados / saldo", o.votos_acreditados != null ? `${o.votos_acreditados} · saldo ${o.saldo_votos ?? "—"}` : null)}
                            {fila("Intentos del cron", o.intentos_acreditar ? `${o.intentos_acreditar} (último ${o.ultimo_intento_ec || "—"})` : 0)}
                        </TableBody></Table>

                        {o.estado === "EN_REVISION" ? <RevisarTransferencia orden={o} onAprobar={onAprobar} onRechazar={onRechazar} /> : null}

                        {REACREDITABLES.includes(o.estado) ? (
                            <Box mb={2}><Button variant="contained" color="warning" startIcon={<ReplayIcon />} onClick={() => onReacreditar(o.orden_id)}>
                                Reacreditar (comprobar pago y avisar a La Casa 593)
                            </Button></Box>
                        ) : null}

                        <Typography variant="subtitle2" mb={0.5}>Links de pago generados ({datos.links.length})</Typography>
                        <Table size="small" sx={{ mb: 2 }}>
                            <TableHead><TableRow><TableCell>Creado</TableCell><TableCell>Link</TableCell><TableCell>Pasarela</TableCell><TableCell align="right">Monto</TableCell></TableRow></TableHead>
                            <TableBody>
                                {datos.links.map((l) => (
                                    <TableRow key={l.token_pago}>
                                        <TableCell>{formatearFecha(l.fecha_creacion)}</TableCell>
                                        <TableCell><Link href={l.link_pago} target="_blank" rel="noreferrer">{String(l.link_pago || "").slice(0, 40)}…</Link></TableCell>
                                        <TableCell>{textoMetodo(l.metodo, true)}: {l.estado_pasarela || "sin aviso"}</TableCell>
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
        </Dialog>
    );
}

export default function Ordenes({ rango, notificar }) {
    const [filtros, setFiltros] = useState({ estado: "", paquete: "", metodo: "", buscar: "" });
    const [buscarTexto, setBuscarTexto] = useState("");
    const [pagination, setPagination] = useState({ pageIndex: 0, pageSize: 25 });
    const [resp, setResp] = useState({ data: [], total: 0, paquetes: [] });
    const [cargando, setCargando] = useState(false);
    const [detalle, setDetalle] = useState(null);

    const params = { ...rango, ...filtros };
    const cargar = async () => {
        setCargando(true);
        try {
            const r = await OrdenesCasa593({ ...params, page: pagination.pageIndex + 1, limit: pagination.pageSize });
            setResp({ data: r?.data || [], total: r?.total || 0, paquetes: r?.paquetes || [] });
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

    const aprobar = async (ordenId, referencia) => {
        if (!window.confirm(`¿Confirmas que la transferencia llegó (comprobante ${referencia})?\nSe acreditan los votos al cliente.`)) return;
        try {
            const r = await AprobarTransferenciaCasa593(ordenId, referencia);
            notificar(`Orden ${ordenId}: ${r?.message || (r?.success ? "aprobada" : "no se pudo aprobar")}`, r?.success ? "success" : "warning");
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
            notificar(`Orden ${ordenId}: ${r?.message || "no se pudo rechazar"}`, r?.success ? "success" : "warning");
            setDetalle(null);
            cargar();
        } catch (_e) {
            notificar("No se pudo rechazar la transferencia", "error");
        }
    };

    const exportar = async () => {
        try {
            const filas = await TodasLasPaginas(OrdenesCasa593, params);
            exportarExcel(filas.map((o) => ({
                Orden: o.orden_id, Creada: formatearFecha(o.fecha_creacion), Estado: ESTADOS_ORDEN[o.estado]?.texto || o.estado,
                Metodo: o.estado === "PENDIENTE" && !o.metodo_pago ? "" : textoMetodo(o.metodo_pago, true), Comprobante: o.comprobante_url || "",
                Telefono: o.telefono, Cliente: o.nombre, Correo: o.correo, Cedula: o.cedula, Paquete: o.paquete_nombre, Votos: o.votos,
                Precio: o.monto, Cobrado: o.cobrado, Pagada: o.pagado_ec, Referencia: o.referencia_pago, Votos_acreditados: o.votos_acreditados,
            })), "casa593_ordenes");
        } catch (_e) {
            notificar("No se pudo exportar", "error");
        }
    };

    return (
        <Box>
            <Box display="flex" gap={1.5} mb={2} flexWrap="wrap" alignItems="center">
                <FormControl size="small" sx={{ minWidth: 190 }}>
                    <InputLabel>Estado</InputLabel>
                    <Select label="Estado" value={filtros.estado} onChange={(e) => cambiarFiltro("estado", e.target.value)}>
                        <MenuItem value="">Todos</MenuItem>
                        {Object.entries(ESTADOS_ORDEN).map(([k, v]) => <MenuItem key={k} value={k}>{v.texto}</MenuItem>)}
                    </Select>
                </FormControl>
                <FormControl size="small" sx={{ minWidth: 160 }}>
                    <InputLabel>Método</InputLabel>
                    <Select label="Método" value={filtros.metodo} onChange={(e) => cambiarFiltro("metodo", e.target.value)}>
                        <MenuItem value="">Todos</MenuItem>
                        {Object.entries(METODOS_PAGO).map(([k, v]) => <MenuItem key={k} value={k}>{v.texto}</MenuItem>)}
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
                        {REACREDITABLES.includes(row.original.estado) && row.original.estado !== "PENDIENTE" ? (
                            <Tooltip title="Reacreditar"><IconButton size="small" color="warning" onClick={() => reacreditar(row.original.orden_id)}><ReplayIcon fontSize="small" /></IconButton></Tooltip>
                        ) : null}
                    </Box>
                )}
                muiTableProps={{ sx: { tableLayout: "fixed" } }}
            />
            <DetalleOrden ordenId={detalle} onClose={() => setDetalle(null)} onReacreditar={reacreditar} onAprobar={aprobar} onRechazar={rechazar} />
        </Box>
    );
}
