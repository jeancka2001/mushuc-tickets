import { useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import { setToastes } from "StoreRedux/Slice/ToastSlice";
import { CrearApiToken, ListarApiTokens, RevocarApiToken } from "utils/ApiTokenQuery";
import { logWithCallback } from "utilsstile.js/style";
import MaterialReactTable from "material-react-table";
import { MRT_Localization_ES } from "material-react-table/locales/es";
import {
    Box, Button, Chip, TextField, Typography, Alert, IconButton, Tooltip,
    Accordion, AccordionSummary, AccordionDetails, MenuItem,
} from "@mui/material";

// Perfil del token. socio_casa593: solo sirve para la API de pagos de La Casa 593 (/api/v1/casa593_web),
// no abre ninguna otra ruta: es el que se le entrega a un tercero.
// Mushuc Ticket: el perfil de La Casa 593 queda comentado (es de Tickets Ecuador).
const PERFILES_TOKEN = [
    { value: "admin", label: "Admin (integraciones internas)" },
    // { value: "socio_casa593", label: "API pagos La Casa 593 (para entregar)" },
];
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import DeleteIcon from "@mui/icons-material/Delete";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";

const TICKET_AUTH = "Basic Ym9sZXRlcmlhOmJvbGV0ZXJpYQ==";

const EJEMPLO_CURL = `curl -X GET "https://api.t-ickets.com/ms_login/api/v1/listar_publicidad" \\
  -H "authorization-ticket: ${TICKET_AUTH}" \\
  -H "Authorization: Bearer TU_TOKEN_AQUI"`;

const EJEMPLO_FETCH = `const respuesta = await fetch("https://api.t-ickets.com/ms_login/api/v1/listar_publicidad", {
  headers: {
    "authorization-ticket": "${TICKET_AUTH}",
    "Authorization": "Bearer TU_TOKEN_AQUI",
  },
});
const data = await respuesta.json();`;

function BloqueCodigo({ codigo, onCopiar }) {
    return (
        <Box position="relative" mt={1} mb={2}>
            <Box
                component="pre"
                sx={{
                    bgcolor: "#1e1e1e",
                    color: "#d4d4d4",
                    p: 2,
                    pr: 5,
                    borderRadius: 1,
                    overflowX: "auto",
                    fontSize: "0.8em",
                    fontFamily: "monospace",
                    m: 0,
                }}
            >
                {codigo}
            </Box>
            <Tooltip title="Copiar">
                <IconButton
                    size="small"
                    onClick={() => onCopiar(codigo)}
                    sx={{ position: "absolute", top: 4, right: 4, color: "#d4d4d4" }}
                >
                    <ContentCopyIcon fontSize="small" />
                </IconButton>
            </Tooltip>
        </Box>
    );
}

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
    const [perfil, setPerfil] = useState("admin");
    const [creando, setCreando] = useState(false);
    const [tokenNuevo, setTokenNuevo] = useState(null);
    const [sesionExpirada, setSesionExpirada] = useState(false);

    const cargarTokens = async () => {
        try {
            const resp = await ListarApiTokens();
            setTokens(Array.isArray(resp?.data) ? resp.data : []);
            setSesionExpirada(false);
        } catch (err) {
            logWithCallback(err);
            setSesionExpirada(err?.response?.status === 401 || err?.response?.status === 403);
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
            const resp = await CrearApiToken({ nombre: nombre.trim(), descripcion: descripcion.trim(), perfil });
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

    const copiarTexto = (texto) => {
        navigator.clipboard?.writeText(texto);
        dispatch(setToastes({ show: true, message: "Copiado al portapapeles", color: "bg-success", estado: "Copiado" }));
    };

    return (
        <Box p={2}>
            <Typography variant="h5" mb={2}>Tokens de API</Typography>
            <Typography variant="body2" color="text.secondary" mb={3}>
                Para que integraciones externas (bots, scripts) consulten el API sin tener que loguearse.
                El token se muestra una sola vez al crearlo.
            </Typography>

            <Accordion sx={{ mb: 3 }}>
                <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                    <Typography fontWeight="bold">Cómo consultar la API con un token</Typography>
                </AccordionSummary>
                <AccordionDetails>
                    <Typography variant="body2" mb={2}>
                        Cada llamada necesita <strong>dos</strong> headers: el <code>authorization-ticket</code> fijo de abajo
                        (siempre el mismo, identifica a la app) y el <code>Authorization: Bearer</code> con el token que generaste
                        arriba (identifica quién hace la llamada). Con perfil <code>admin</code>, el token puede usarse en
                        cualquier endpoint del API, no solo en el del ejemplo.
                    </Typography>

                    <Typography variant="subtitle2" mb={0}>curl</Typography>
                    <BloqueCodigo codigo={EJEMPLO_CURL} onCopiar={copiarTexto} />

                    <Typography variant="subtitle2" mb={0}>JavaScript (fetch)</Typography>
                    <BloqueCodigo codigo={EJEMPLO_FETCH} onCopiar={copiarTexto} />

                    <Typography variant="body2" color="text.secondary">
                        Reemplazá <code>TU_TOKEN_AQUI</code> por el token completo que copiaste al crearlo (solo se muestra una
                        vez). Si lo perdiste, revocá ese token y generá uno nuevo.
                    </Typography>
                </AccordionDetails>
            </Accordion>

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
                <TextField select label="Perfil" size="small" sx={{ minWidth: 280 }} value={perfil} onChange={(e) => setPerfil(e.target.value)}>
                    {PERFILES_TOKEN.map((p) => <MenuItem key={p.value} value={p.value}>{p.label}</MenuItem>)}
                </TextField>
                <Button variant="contained" onClick={handleCrear} disabled={creando}>
                    {creando ? "Generando..." : "Generar token"}
                </Button>
            </Box>

            {sesionExpirada ? (
                <Alert severity="warning">Tu sesión expiró. Cerrá sesión y volvé a iniciar sesión para ver esta página.</Alert>
            ) : cargando ? (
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
