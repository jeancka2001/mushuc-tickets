import { useEffect, useState } from "react";
import MaterialReactTable from "material-react-table";
import { MRT_Localization_ES } from "material-react-table/locales/es";
import { Box, Button, Chip, FormControl, InputLabel, MenuItem, Select, TextField, Typography } from "@mui/material";
import FileDownloadIcon from "@mui/icons-material/FileDownload";
import { AltasCasa593, ClientesCasa593, TodasLasPaginasInfo } from "utils/Casa593AdminQuery";
import { chipAlta, dinero, ESTADOS_ALTA, estiloTabla, exportarExcel, formatearFecha } from "./comunes";

// Tabla paginada desde el servidor, reutilizada por Clientes y Altas
function TablaServidor({ columnas, consulta, params, notificar, nombreExcel, aFila }) {
    const [pagination, setPagination] = useState({ pageIndex: 0, pageSize: 25 });
    const [resp, setResp] = useState({ data: [], total: 0 });
    const [cargando, setCargando] = useState(false);
    const clave = JSON.stringify(params);
    useEffect(() => { setPagination((p) => ({ ...p, pageIndex: 0 })); }, [clave]);
    useEffect(() => {
        let vivo = true;
        setCargando(true);
        consulta({ ...params, page: pagination.pageIndex + 1, limit: pagination.pageSize })
            .then((r) => { if (vivo) setResp({ data: r?.data || [], total: r?.total || 0 }); })
            .catch((err) => notificar(err?.response?.status === 403 ? "No tienes permiso para ver estos datos" : "No se pudieron cargar los datos", "error"))
            .finally(() => { if (vivo) setCargando(false); });
        return () => { vivo = false; };
    }, [clave, pagination.pageIndex, pagination.pageSize]);
    const exportar = async () => {
        try {
            const { filas, total, completo } = await TodasLasPaginasInfo(consulta, params);
            exportarExcel(filas.map(aFila), nombreExcel);
            if (!completo) notificar(`Excel con ${filas.length} de ${total} filas: usa los filtros para bajar el resto`, "warning");
        }
        catch (_e) { notificar("No se pudo exportar", "error"); }
    };
    return (
        <>
            <Box display="flex" justifyContent="space-between" alignItems="center" mb={1}>
                <Typography variant="body2" color="text.secondary">{resp.total} registros</Typography>
                <Button variant="outlined" size="small" startIcon={<FileDownloadIcon />} onClick={exportar}>Excel</Button>
            </Box>
            <MaterialReactTable
                columns={columnas} data={resp.data} localization={MRT_Localization_ES}
                manualPagination rowCount={resp.total} onPaginationChange={setPagination}
                state={{ pagination, isLoading: cargando }}
                enableGlobalFilter={false} enableColumnFilters={false} enableSorting={false}
                muiTableProps={{ sx: { tableLayout: "fixed" } }}
                {...estiloTabla}
            />
        </>
    );
}

const useBusqueda = () => {
    const [texto, setTexto] = useState("");
    const [buscar, setBuscar] = useState("");
    useEffect(() => { const t = setTimeout(() => setBuscar(texto), 400); return () => clearTimeout(t); }, [texto]);
    return [texto, setTexto, buscar];
};

const COLUMNAS_CLIENTES = [
    { accessorKey: "fecha_creacion", header: "Vinculado", size: 130, Cell: ({ cell }) => formatearFecha(cell.getValue()) },
    { accessorKey: "nombre", header: "Nombre", size: 170, Cell: ({ cell }) => cell.getValue() || "—" },
    { accessorKey: "telefono", header: "Teléfono", size: 130 },
    { accessorKey: "correo", header: "Correo", size: 200, Cell: ({ cell }) => cell.getValue() || "—" },
    { accessorKey: "cedula", header: "Cédula", size: 110, Cell: ({ cell }) => cell.getValue() || "—" },
    { accessorKey: "compras", header: "Compras", size: 80, Cell: ({ row }) => `${row.original.compras} / ${row.original.ordenes}` },
    { accessorKey: "votos", header: "Votos", size: 70 },
    { accessorKey: "monto", header: "Total", size: 90, Cell: ({ cell }) => dinero(cell.getValue()) },
    { accessorKey: "ultima_compra", header: "Última compra", size: 130, Cell: ({ cell }) => formatearFecha(cell.getValue()) },
    { accessorKey: "alta_chat", header: "Origen", size: 110, Cell: ({ cell }) => cell.getValue() ? <Chip size="small" color="info" label="Alta por chat" /> : "Ya tenía cuenta" },
];

export function Clientes({ rango, notificar }) {
    const [texto, setTexto, buscar] = useBusqueda();
    const [conCompras, setConCompras] = useState("");
    const [altaChat, setAltaChat] = useState("");
    return (
        <Box>
            <Box display="flex" gap={1.5} mb={1} flexWrap="wrap">
                <TextField size="small" label="Buscar (teléfono, nombre, correo, cédula)" sx={{ minWidth: 320 }} value={texto} onChange={(e) => setTexto(e.target.value)} />
                <FormControl size="small" sx={{ minWidth: 170 }}>
                    <InputLabel>Compras</InputLabel>
                    <Select label="Compras" value={conCompras} onChange={(e) => setConCompras(e.target.value)}>
                        <MenuItem value="">Todos</MenuItem><MenuItem value="si">Con compras pagadas</MenuItem><MenuItem value="no">Sin compras</MenuItem>
                    </Select>
                </FormControl>
                <FormControl size="small" sx={{ minWidth: 170 }}>
                    <InputLabel>Origen</InputLabel>
                    <Select label="Origen" value={altaChat} onChange={(e) => setAltaChat(e.target.value)}>
                        <MenuItem value="">Todos</MenuItem><MenuItem value="si">Cuenta creada por chat</MenuItem>
                    </Select>
                </FormControl>
            </Box>
            <Typography variant="caption" color="text.secondary" display="block" mb={1}>
                El rango de fechas filtra por la fecha en que se vinculó el número. Quien se desvinculó ya no aparece aquí, pero sus órdenes sí.
            </Typography>
            <TablaServidor
                columnas={COLUMNAS_CLIENTES} consulta={ClientesCasa593} notificar={notificar} nombreExcel="casa593_clientes"
                params={{ ...rango, buscar, con_compras: conCompras, alta_chat: altaChat }}
                aFila={(c) => ({ Telefono: c.telefono, Nombre: c.nombre, Correo: c.correo, Cedula: c.cedula, Vinculado: formatearFecha(c.fecha_creacion),
                    Compras_pagadas: c.compras, Ordenes: c.ordenes, Votos: c.votos, Total: c.monto, Ultima_compra: formatearFecha(c.ultima_compra),
                    Origen: c.alta_chat ? "Alta por chat" : "Ya tenia cuenta" })}
            />
        </Box>
    );
}

const COLUMNAS_ALTAS = [
    { accessorKey: "fecha_creacion", header: "Fecha", size: 130, Cell: ({ cell }) => formatearFecha(cell.getValue()) },
    { accessorKey: "estado", header: "Estado", size: 190, Cell: ({ cell }) => chipAlta(cell.getValue()) },
    { accessorKey: "telefono", header: "Teléfono", size: 130 },
    { accessorKey: "correo", header: "Correo", size: 210 },
    { accessorKey: "nombres", header: "Nombre", size: 170, Cell: ({ row }) => [row.original.nombres, row.original.apellidos].filter(Boolean).join(" ") || "—" },
    { accessorKey: "ciudad", header: "Ciudad", size: 110, Cell: ({ cell }) => cell.getValue() || "—" },
    { accessorKey: "acepta_terminos_en", header: "Aceptó términos", size: 130, Cell: ({ cell }) => formatearFecha(cell.getValue()) },
];

export function Altas({ rango, notificar }) {
    const [texto, setTexto, buscar] = useBusqueda();
    const [estado, setEstado] = useState("");
    return (
        <Box>
            <Box display="flex" gap={1.5} mb={1} flexWrap="wrap">
                <TextField size="small" label="Buscar (teléfono, correo, nombre, ciudad)" sx={{ minWidth: 320 }} value={texto} onChange={(e) => setTexto(e.target.value)} />
                <FormControl size="small" sx={{ minWidth: 240 }}>
                    <InputLabel>Estado</InputLabel>
                    <Select label="Estado" value={estado} onChange={(e) => setEstado(e.target.value)}>
                        <MenuItem value="">Todos</MenuItem>
                        {Object.entries(ESTADOS_ALTA).map(([k, v]) => <MenuItem key={k} value={k}>{v.texto}</MenuItem>)}
                    </Select>
                </FormControl>
            </Box>
            <Typography variant="caption" color="text.secondary" display="block" mb={1}>
                "Falta crear" = confirmó el código pero no terminó de dar sus datos o no aceptó los términos.
            </Typography>
            <TablaServidor
                columnas={COLUMNAS_ALTAS} consulta={AltasCasa593} notificar={notificar} nombreExcel="casa593_altas"
                params={{ ...rango, buscar, estado }}
                aFila={(a) => ({ Fecha: formatearFecha(a.fecha_creacion), Estado: ESTADOS_ALTA[a.estado]?.texto || a.estado, Telefono: a.telefono,
                    Correo: a.correo, Nombres: a.nombres, Apellidos: a.apellidos, Ciudad: a.ciudad, Acepto_terminos: formatearFecha(a.acepta_terminos_en) })}
            />
        </Box>
    );
}
