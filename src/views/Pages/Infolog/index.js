import { useEffect, useState } from "react";
import { logs } from "utils/userQuery";
import { infoOrdenesBulk } from "utils/index";
import { logWithCallback } from "utilsstile.js/style";
import MaterialReactTable from 'material-react-table';
import { MRT_Localization_ES } from 'material-react-table/locales/es';
import { Box, Chip, Typography } from '@mui/material';
import { FileDownload } from '@mui/icons-material';
import Button from '@mui/material/Button';
import * as XLSX from "xlsx";
import FileSaver from "file-saver";

function exportarExcel(datos, nombreArchivo) {
    const fileType = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;charset=UTF-8";
    const ws = XLSX.utils.json_to_sheet(datos);
    const wb = { Sheets: { data: ws }, SheetNames: ["data"] };
    const buffer = XLSX.write(wb, { bookType: "xlsx", type: "array" });
    FileSaver.saveAs(new Blob([buffer], { type: fileType }), nombreArchivo + ".xlsx");
}

function parsearIdOrden(accion) {
    if (!accion) return null;
    const m = accion.match(/Canjea\s+Boleto\s+(\d+)/i)
           || accion.match(/Registrar\s+Compra\s+\S+\s+#(\d+)/i);
    return m ? parseInt(m[1], 10) : null;
}

function extraerLocalidades(infoConcierto) {
    if (!Array.isArray(infoConcierto) || infoConcierto.length === 0) return "";
    return [...new Set(infoConcierto.map(c => c.localidad_nombre).filter(Boolean))].join(", ");
}

function extraerEvento(infoConcierto) {
    if (!Array.isArray(infoConcierto) || infoConcierto.length === 0) return "";
    return infoConcierto[0]?.nombreConcierto ?? "";
}

const COLUMNAS = [
    { accessorKey: "ip",       header: "IP",       size: 130 },
    { accessorKey: "usuario",  header: "Usuario",  size: 160 },
    { accessorKey: "operador", header: "Operador", size: 120 },
    { accessorKey: "accion",   header: "Acción",   size: 220 },
    {
        accessorKey: "id_orden",
        header: "Orden",
        size: 90,
        Cell: ({ cell }) =>
            cell.getValue()
                ? <Chip label={cell.getValue()} size="small" variant="outlined" color="primary" />
                : "—",
    },
    {
        accessorKey: "cliente",
        header: "Cliente",
        size: 190,
        Cell: ({ cell }) => cell.getValue() || "—",
    },
    {
        accessorKey: "evento",
        header: "Evento",
        size: 160,
        Cell: ({ cell }) => cell.getValue() || "—",
    },
    {
        accessorKey: "localidad",
        header: "Localidad",
        size: 130,
        Cell: ({ cell }) => cell.getValue() || "—",
    },
    {
        accessorKey: "canjeados",
        header: "Canjeados",
        size: 95,
        Cell: ({ cell }) =>
            cell.getValue() != null
                ? <Chip label={cell.getValue()} size="small" color="success" />
                : "—",
    },
    { accessorKey: "fecha", header: "Fecha", size: 155 },
];

export default function ListarLogs() {
    const [logsData, setLogsData] = useState([]);
    const [cargando, setCargando]  = useState(true);

    useEffect(() => {
        const cargar = async () => {
            try {
                const logsResp = await logs();
                const rawLogs  = Array.isArray(logsResp?.data) ? logsResp.data : [];

                // IDs únicos de órdenes presentes en el log
                const idsUnicos = [...new Set(
                    rawLogs
                        .map(l => parsearIdOrden(l.accion))
                        .filter(id => id != null)
                )];

                // 1 sola consulta para todos los ids (antes: 1 request por
                // id en paralelo -- lento con historiales grandes, y cada id
                // de una orden ya eliminada tiraba un 404 individual).
                const ordenesPorId = await infoOrdenesBulk(idsUnicos);

                // Mapa id → info de la orden
                const ordenMap = {};
                idsUnicos.forEach((id) => {
                    const info = ordenesPorId?.[id];
                    if (info) {
                        const { orden, total_boletos, canjeados, no_canjeados } = info;
                        ordenMap[id] = {
                            cliente:       orden?.nombreCompleto             ?? "",
                            evento:        extraerEvento(orden?.info_concierto),
                            localidad:     extraerLocalidades(orden?.info_concierto),
                            total_boletos: total_boletos ?? 0,
                            canjeados:     canjeados     ?? 0,
                            no_canjeados:  no_canjeados  ?? 0,
                        };
                    }
                });

                // Todos los logs — enriquecer solo los de canje
                const filas = rawLogs.map(log => {
                    const idOrden = parsearIdOrden(log.accion);
                    const info    = idOrden != null ? ordenMap[idOrden] : null;
                    return {
                        ip:            log.ip       ?? "",
                        usuario:       log.usuario  ?? "",
                        operador:      log.operador ?? "",
                        accion:        log.accion   ?? "",
                        fecha:         log.fecha    ?? "",
                        id_orden:      idOrden            ?? null,
                        cliente:       info?.cliente      ?? null,
                        evento:        info?.evento       ?? null,
                        localidad:     info?.localidad    ?? null,
                        canjeados:     info?.canjeados    ?? null,
                    };
                });

                setLogsData(filas);
            } catch (err) {
                logWithCallback(err);
            } finally {
                setCargando(false);
            }
        };

        cargar();
    }, []);

    const handleExport = (rows) => {
        const filas = rows.map(row => {
            const r = row.original;
            return {
                IP:        r.ip,
                Usuario:   r.usuario,
                Operador:  r.operador,
                Accion:    r.accion,
                ID_Orden:  r.id_orden  || "",
                Cliente:   r.cliente   || "",
                Evento:    r.evento    || "",
                Localidad: r.localidad || "",
                Canjeados: r.canjeados ?? "",
                Fecha:     r.fecha,
            };
        });
        exportarExcel(filas, "historial");
    };

    if (cargando) {
        return <Typography color="text.secondary" p={3}>Cargando historial...</Typography>;
    }

    return (
        <Box p={1}>
            <MaterialReactTable
                columns={COLUMNAS}
                data={logsData}
                localization={MRT_Localization_ES}
                enableGlobalFilter
                enableColumnFilters
                initialState={{ showColumnFilters: false }}
                renderTopToolbarCustomActions={({ table }) => (
                    <Button
                        variant="contained"
                        color="success"
                        size="small"
                        startIcon={<FileDownload />}
                        onClick={() => handleExport(table.getFilteredRowModel().rows)}
                        disabled={table.getFilteredRowModel().rows.length === 0}
                    >
                        Exportar Excel ({table.getFilteredRowModel().rows.length})
                    </Button>
                )}
                muiTableProps={{ sx: { tableLayout: "fixed" } }}
            />
        </Box>
    );
}
