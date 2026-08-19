import { useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import { setToastes } from "StoreRedux/Slice/ToastSlice";
import { CrearApiToken, ListarApiTokens, RevocarApiToken } from "utils/ApiTokenQuery";
import { logWithCallback } from "utilsstile.js/style";
import MaterialReactTable from "material-react-table";
import { MRT_Localization_ES } from "material-react-table/locales/es";
import { Box, Button, Chip, TextField, Typography, Alert, IconButton, Tooltip } from "@mui/material";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import DeleteIcon from "@mui/icons-material/Delete";

const COLUMNAS = [
    { accessorKey: "nombre", header: "Nombre", size: 160 },
    { accessorKey: "descripcion", header: "Descripción", size: 220, Cell: ({ cell }) => cell.getValue() || "—" },
    { accessorKey: "prefijo", header: "Token (prefijo)", size: 130, Cell: ({ cell }) => cell.getValue() + "…" },
    { accessorKey: "perfil", header: "Perfil", size: 100 },
    {
        accessorKey: "activo",
        header: "Estado",
        size: 100,
        Cell: ({ cell }) => cell.getValue()
            ? <Chip label="Activo" size="small" color="success" />
            : <Chip label="Revocado" size="small" color="default" />,
    },
    { accessorKey: "fecha_creacion", header: "Creado", size: 160 },
    { accessorKey: "ultimo_uso", header: "Último uso", size: 160, Cell: ({ cell }) => cell.getValue() || "Nunca" },
];

export default function ApiTokensView() {
    const dispatch = useDispatch();
    const [tokens, setTokens] = useState([]);
    const [cargando, setCargando] = useState(true);
    const [nombre, setNombre] = useState("");
    const [descripcion, setDescripcion] = useState("");
    const [creando, setCreando] = useState(false);
    const [tokenNuevo, setTokenNuevo] = useState(null);

    const cargarTokens = async () => {
        try {
            const resp = await ListarApiTokens();
            setTokens(Array.isArray(resp?.data) ? resp.data : []);
        } catch (err) {
            logWithCallback(err);
        } finally {
            setCargando(false);
        }
    };

    useEffect(() => {
        cargarTokens();
    }, []);

    const handleCrear = async () => {
        if (!nombre.trim()) {
            dispatch(setToastes({ show: true, message: "Ingresá un nombre para el token", color: "bg-danger", estado: "Falta el nombre" }));
            return;
        }
        setCreando(true);
        try {
            const resp = await CrearApiToken({ nombre: nombre.trim(), descripcion: descripcion.trim() });
            if (resp?.success) {
                setTokenNuevo(resp.data.token);
                setNombre("");
                setDescripcion("");
                await cargarTokens();
            } else {
                dispatch(setToastes({ show: true, message: resp?.message || "No se pudo crear el token", color: "bg-danger", estado: "Error" }));
            }
        } catch (err) {
            logWithCallback(err);
            dispatch(setToastes({ show: true, message: "No se pudo crear el token", color: "bg-danger", estado: "Error" }));
        } finally {
            setCreando(false);
        }
    };

    const handleRevocar = async (id) => {
        try {
            const resp = await RevocarApiToken(id);
            if (resp?.success) {
                dispatch(setToastes({ show: true, message: "Token revocado", color: "bg-success", estado: "Listo" }));
                await cargarTokens();
            }
        } catch (err) {
            logWithCallback(err);
        }
    };

    const copiarToken = () => {
        navigator.clipboard?.writeText(tokenNuevo);
        dispatch(setToastes({ show: true, message: "Token copiado al portapapeles", color: "bg-success", estado: "Copiado" }));
    };

    return (
        <Box p={2}>
            <Typography variant="h5" mb={2}>Tokens de API</Typography>
            <Typography variant="body2" color="text.secondary" mb={3}>
                Para que integraciones externas (bots, scripts) consulten el API sin tener que loguearse.
                El token se muestra una sola vez al crearlo.
            </Typography>

            {tokenNuevo ? (
                <Alert severity="success" sx={{ mb: 3 }} onClose={() => setTokenNuevo(null)}>
                    <strong>Copiá este token ahora, no se va a poder volver a ver:</strong>
                    <Box display="flex" alignItems="center" gap={1} mt={1}>
                        <code style={{ wordBreak: "break-all" }}>{tokenNuevo}</code>
                        <Tooltip title="Copiar">
                            <IconButton size="small" onClick={copiarToken}>
                                <ContentCopyIcon fontSize="small" />
                            </IconButton>
                        </Tooltip>
                    </Box>
                </Alert>
            ) : null}

            <Box display="flex" gap={2} mb={3} flexWrap="wrap" alignItems="flex-start">
                <TextField
                    label="Nombre"
                    placeholder="ej. bot-whatsapp"
                    size="small"
                    value={nombre}
                    onChange={(e) => setNombre(e.target.value)}
                />
                <TextField
                    label="Descripción"
                    placeholder="ej. Consulta eventos y tickets para el bot"
                    size="small"
                    sx={{ minWidth: 320 }}
                    value={descripcion}
                    onChange={(e) => setDescripcion(e.target.value)}
                />
                <Button variant="contained" onClick={handleCrear} disabled={creando}>
                    {creando ? "Generando..." : "Generar token"}
                </Button>
            </Box>

            {cargando ? (
                <Typography color="text.secondary">Cargando tokens...</Typography>
            ) : (
                <MaterialReactTable
                    columns={COLUMNAS}
                    data={tokens}
                    localization={MRT_Localization_ES}
                    enableGlobalFilter
                    enableColumnFilters
                    initialState={{ showColumnFilters: false }}
                    enableRowActions
                    positionActionsColumn="last"
                    renderRowActions={({ row }) => (
                        row.original.activo ? (
                            <Tooltip title="Revocar">
                                <IconButton color="error" size="small" onClick={() => handleRevocar(row.original.id)}>
                                    <DeleteIcon fontSize="small" />
                                </IconButton>
                            </Tooltip>
                        ) : null
                    )}
                    muiTableProps={{ sx: { tableLayout: "fixed" } }}
                />
            )}
        </Box>
    );
}
