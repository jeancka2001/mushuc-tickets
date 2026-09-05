import { useEffect, useState } from "react";
import { ListarWebhookLogs } from "utils/WebhookLogsQuery";
import { logWithCallback } from "utilsstile.js/style";
import MaterialReactTable from "material-react-table";
import { MRT_Localization_ES } from "material-react-table/locales/es";
import {
    Box, Typography, Chip, MenuItem, Select, FormControl, InputLabel,
    Dialog, DialogTitle, DialogContent, IconButton, Button, Alert,
} from "@mui/material";
import VisibilityIcon from "@mui/icons-material/Visibility";
import CloseIcon from "@mui/icons-material/Close";
import RefreshIcon from "@mui/icons-material/Refresh";

const PROVEEDORES = ["PagoPlux", "Payphone", "Duna", "Abitmedia"];

const chipResultado = (resultado) => {
    if (resultado === "ok") return <Chip label="OK" size="small" color="success" />;
    if (resultado === "error") return <Chip label="Error" size="small" color="error" />;
    return <Chip label="Sin clasificar" size="small" color="default" />;
};

const formatearFecha = (valor) => {
    if (!valor) return "—";
    const fecha = new Date(valor);
    if (isNaN(fecha.getTime())) return valor;
    return fecha.toLocaleString("es-EC", {
        timeZone: "America/Guayaquil",
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
    });
};

const COLUMNAS = [
    { accessorKey: "fecha_creacion", header: "Fecha", size: 170, Cell: ({ cell }) => formatearFecha(cell.getValue()) },
    { accessorKey: "proveedor", header: "Proveedor", size: 120 },
    { accessorKey: "metodo_http", header: "Método", size: 90 },
    { accessorKey: "endpoint", header: "Endpoint", size: 220 },
    {
        accessorKey: "resultado",
        header: "Resultado",
        size: 120,
        Cell: ({ cell }) => chipResultado(cell.getValue()),
    },
    { accessorKey: "ip_origen", header: "IP", size: 130, Cell: ({ cell }) => cell.getValue() || "—" },
];

function DetalleLog({ log, onClose }) {
    return (
        <Dialog open={!!log} onClose={onClose} maxWidth="md" fullWidth>
            <DialogTitle sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                {log ? `${log.proveedor} — ${formatearFecha(log.fecha_creacion)}` : ""}
                <IconButton onClick={onClose}><CloseIcon /></IconButton>
            </DialogTitle>
            <DialogContent dividers>
                {log ? (
                    <>
                        <Typography variant="subtitle2" mb={0.5}>Query params</Typography>
                        <Box component="pre" sx={{ bgcolor: "#1e1e1e", color: "#d4d4d4", p: 1.5, borderRadius: 1, overflowX: "auto", fontSize: "0.8em", mb: 2 }}>
                            {JSON.stringify(log.query_params, null, 2)}
                        </Box>

                        <Typography variant="subtitle2" mb={0.5}>Body recibido</Typography>
                        <Box component="pre" sx={{ bgcolor: "#1e1e1e", color: "#d4d4d4", p: 1.5, borderRadius: 1, overflowX: "auto", fontSize: "0.8em", mb: 2 }}>
                            {JSON.stringify(log.body, null, 2)}
                        </Box>

                        <Typography variant="subtitle2" mb={0.5}>Respuesta enviada</Typography>
                        <Box component="pre" sx={{ bgcolor: "#1e1e1e", color: "#d4d4d4", p: 1.5, borderRadius: 1, overflowX: "auto", fontSize: "0.8em", maxHeight: 300 }}>
                            {log.respuesta || "—"}
                        </Box>
                    </>
                ) : null}
            </DialogContent>
        </Dialog>
    );
}

export default function WebhookLogsView() {
    const [logs, setLogs] = useState([]);
    const [cargando, setCargando] = useState(true);
    const [proveedor, setProveedor] = useState("");
    const [detalle, setDetalle] = useState(null);
    const [sesionExpirada, setSesionExpirada] = useState(false);

    const cargar = async () => {
        setCargando(true);
        try {
            const resp = await ListarWebhookLogs({ proveedor: proveedor || undefined, limit: 200 });
            setLogs(Array.isArray(resp?.data) ? resp.data : []);
            setSesionExpirada(false);
        } catch (err) {
            logWithCallback(err);
            setSesionExpirada(err?.response?.status === 401 || err?.response?.status === 403);
        } finally {
            setCargando(false);
        }
    };

    useEffect(() => {
        cargar();
    }, [proveedor]);

    return (
        <Box p={2}>
            <Typography variant="h5" mb={1}>Log de Webhooks</Typography>
            <Typography variant="body2" color="text.secondary" mb={3}>
                Cada llamada que llega a los webhooks de pago (PagoPlux, Payphone, Duna, Abitmedia) queda registrada acá,
                con lo que mandó el proveedor y lo que le respondimos. Útil para investigar un pago que quedó pendiente.
            </Typography>

            <Box display="flex" gap={2} mb={2} alignItems="center">
                <FormControl size="small" sx={{ minWidth: 180 }}>
                    <InputLabel>Proveedor</InputLabel>
                    <Select label="Proveedor" value={proveedor} onChange={(e) => setProveedor(e.target.value)}>
                        <MenuItem value="">Todos</MenuItem>
                        {PROVEEDORES.map((p) => <MenuItem key={p} value={p}>{p}</MenuItem>)}
                    </Select>
                </FormControl>
                <Button variant="outlined" startIcon={<RefreshIcon />} onClick={cargar}>Actualizar</Button>
            </Box>

            {sesionExpirada ? (
                <Alert severity="warning">Tu sesión expiró. Cerrá sesión y volvé a iniciar sesión para ver esta página.</Alert>
            ) : cargando ? (
                <Typography color="text.secondary">Cargando...</Typography>
            ) : (
                <MaterialReactTable
                    columns={COLUMNAS}
                    data={logs}
                    localization={MRT_Localization_ES}
                    enableGlobalFilter
                    enableColumnFilters
                    initialState={{ showColumnFilters: false, sorting: [{ id: "fecha_creacion", desc: true }] }}
                    enableRowActions
                    positionActionsColumn="last"
                    renderRowActions={({ row }) => (
                        <IconButton size="small" onClick={() => setDetalle(row.original)}>
                            <VisibilityIcon fontSize="small" />
                        </IconButton>
                    )}
                    muiTableProps={{ sx: { tableLayout: "fixed" } }}
                />
            )}

            <DetalleLog log={detalle} onClose={() => setDetalle(null)} />
        </Box>
    );
}
