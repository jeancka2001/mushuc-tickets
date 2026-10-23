import { useEffect, useState } from "react";
import {
    Alert, Box, Button, Card, CardContent, Checkbox, Chip, FormControl, FormControlLabel, IconButton, InputLabel, MenuItem,
    Select, Switch, Table, TableBody, TableCell, TableHead, TableRow, TextField, Tooltip, Typography,
} from "@mui/material";
import DeleteIcon from "@mui/icons-material/Delete";
import EditIcon from "@mui/icons-material/Edit";
import {
    BorrarPixelEvento, CrearPixelEvento, EditarPixelEvento, ListarConciertosParaPixel, ListarPixelesEvento, ProbarPixelEvento,
} from "utils/MetaPixelQuery";

/* Ajustes > Pixeles > "Pixeles por concierto": el pixel de Meta o de TikTok de un organizador / promotor recibe
   SOLO lo de su concierto. El pixel general (arriba) sigue recibiendo todo. Los tokens nunca se vuelven a mostrar. */

const VACIO = { id: null, codigoEvento: "", plataforma: "META", nombre: "", pixelId: "", capiToken: "", borrarToken: false, testEventCode: "", activo: true };
const PLATAFORMA = { META: "Meta (Facebook / Instagram)", TIKTOK: "TikTok" };

export default function PixelesPorConcierto({ notificar }) {
    const [lista, setLista] = useState(null);
    const [migracion, setMigracion] = useState(true);
    const [conciertos, setConciertos] = useState([]);
    const [form, setForm] = useState(VACIO);
    const [guardando, setGuardando] = useState(false);
    const [prueba, setPrueba] = useState(null);

    const cargar = async () => {
        try {
            const r = await ListarPixelesEvento();
            if (!r?.success) { notificar(r?.message || "No se pudieron cargar los pixeles por concierto", "bg-danger", "Error"); return; }
            setMigracion(r.migracion !== false);
            setLista(r.data || []);
        } catch (_e) {
            notificar("No se pudieron cargar los pixeles por concierto", "bg-danger", "Error");
        }
    };
    useEffect(() => {
        cargar();
        ListarConciertosParaPixel().then(setConciertos).catch(() => setConciertos([]));
    }, []);

    const cambiar = (campo, valor) => setForm((f) => ({ ...f, [campo]: valor }));
    const esMeta = form.plataforma === "META";
    const editando = !!form.id;
    const nombreConcierto = (codigo) => conciertos.find((c) => c.codigoEvento === String(codigo).toUpperCase())?.nombre || codigo;

    const guardar = async () => {
        setGuardando(true);
        try {
            const datos = {
                codigoEvento: form.codigoEvento, plataforma: form.plataforma, nombre: form.nombre.trim(), pixelId: form.pixelId.trim(),
                capiToken: form.capiToken.trim(), borrarToken: form.borrarToken,
                testEventCode: form.testEventCode.trim(), activo: form.activo,
            };
            const r = editando ? await EditarPixelEvento(form.id, datos) : await CrearPixelEvento(datos);
            if (r?.success) {
                notificar(r.message);
                setForm(VACIO);
                await cargar();
            } else {
                notificar(r?.message || "No se pudo guardar", "bg-warning", "Revisa los datos");
            }
        } catch (_e) {
            notificar("No se pudo guardar", "bg-danger", "Error");
        } finally {
            setGuardando(false);
        }
    };

    const editar = (p) => {
        setPrueba(null);
        setForm({ ...VACIO, id: p.id, codigoEvento: p.codigoEvento, plataforma: p.plataforma, nombre: p.nombre || "", pixelId: p.pixelId,
            testEventCode: p.testEventCode || "", activo: p.activo, tieneToken: p.tieneToken, tokenFinal: p.tokenFinal });
    };

    const cambiarActivo = async (p) => {
        try {
            const r = await EditarPixelEvento(p.id, { pixelId: p.pixelId, nombre: p.nombre, testEventCode: p.testEventCode, activo: !p.activo, capiToken: "" });
            if (r?.success) await cargar();
            else notificar(r?.message || "No se pudo cambiar", "bg-warning", "Pixel");
        } catch (_e) {
            notificar("No se pudo cambiar", "bg-danger", "Error");
        }
    };

    const quitar = async (p) => {
        if (!window.confirm(`¿Quitar el pixel ${PLATAFORMA[p.plataforma] || p.plataforma} ${p.pixelId} del concierto ${nombreConcierto(p.codigoEvento)}?`)) return;
        try {
            const r = await BorrarPixelEvento(p.id);
            if (r?.success) { notificar(r.message); if (form.id === p.id) setForm(VACIO); await cargar(); }
            else notificar(r?.message || "No se pudo quitar", "bg-warning", "Pixel");
        } catch (_e) {
            notificar("No se pudo quitar", "bg-danger", "Error");
        }
    };

    const probar = async (p) => {
        setPrueba(null);
        try {
            const r = await ProbarPixelEvento(p.id);
            setPrueba({ ok: !!r?.success, mensaje: r?.message || "Sin respuesta" });
        } catch (_e) {
            setPrueba({ ok: false, mensaje: "No se pudo probar" });
        }
    };

    return (
        <Card variant="outlined" sx={{ mb: 2 }}>
            <CardContent>
                <Typography variant="subtitle1">Pixeles por concierto</Typography>
                <Typography variant="body2" color="text.secondary" mb={1.5}>
                    El pixel de un organizador o promotor recibe <b>solo</b> lo de su concierto: la visita a su página (links con
                    ?evento=CÓDIGO o #CÓDIGO), ver el evento, pasar a pagar, el método de pago, la orden registrada y la compra pagada (desde la página
                    si el cliente sigue ahí; con el token del pixel, también desde el servidor aunque haya cerrado la página).
                    Se le comparten datos de tus clientes a ese organizador: menciónalo en tu política de privacidad.
                </Typography>

                {!migracion ? (
                    <Alert severity="warning" sx={{ mb: 2 }}>
                        Falta crear la tabla en la base de datos (actualización <b>2026-10-22-pixeles-evento</b>).
                    </Alert>
                ) : null}

                {lista && lista.length ? (
                    <Box sx={{ overflowX: "auto", mb: 2 }}>
                        <Table size="small">
                            <TableHead>
                                <TableRow>
                                    <TableCell>Concierto</TableCell><TableCell>Plataforma</TableCell><TableCell>Pixel</TableCell>
                                    <TableCell>Compras (token)</TableCell><TableCell>Activo</TableCell><TableCell align="right">Acciones</TableCell>
                                </TableRow>
                            </TableHead>
                            <TableBody>
                                {lista.map((p) => (
                                    <TableRow key={p.id}>
                                        <TableCell>{nombreConcierto(p.codigoEvento)}<Typography variant="caption" color="text.secondary" display="block">{p.codigoEvento}</Typography></TableCell>
                                        <TableCell>{PLATAFORMA[p.plataforma] || p.plataforma}{p.testEventCode ? <Chip size="small" color="warning" label="Modo prueba" sx={{ ml: 0.5 }} /> : null}</TableCell>
                                        <TableCell>{p.pixelId}{p.nombre ? <Typography variant="caption" color="text.secondary" display="block">{p.nombre}</Typography> : null}</TableCell>
                                        <TableCell>{p.tieneToken ? `Sí (…${p.tokenFinal})` : "Sin token"}</TableCell>
                                        <TableCell><Switch size="small" checked={p.activo} onChange={() => cambiarActivo(p)} inputProps={{ "aria-label": `Activo ${p.pixelId}` }} /></TableCell>
                                        <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                                            <Button size="small" onClick={() => probar(p)} aria-label={`Probar ${p.pixelId}`}>Probar</Button>
                                            <Tooltip title="Editar"><IconButton size="small" onClick={() => editar(p)} aria-label={`Editar ${p.pixelId}`}><EditIcon fontSize="small" /></IconButton></Tooltip>
                                            <Tooltip title="Quitar"><IconButton size="small" onClick={() => quitar(p)} aria-label={`Quitar ${p.pixelId}`}><DeleteIcon fontSize="small" /></IconButton></Tooltip>
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </Box>
                ) : lista ? <Typography variant="body2" color="text.secondary" mb={2}>Todavía no hay pixeles por concierto.</Typography> : null}
                {prueba ? <Alert severity={prueba.ok ? "success" : "error"} sx={{ mb: 2 }}>{prueba.mensaje}</Alert> : null}

                <Typography variant="subtitle2" mb={1}>{editando ? "Editar pixel" : "Agregar pixel a un concierto"}</Typography>
                <Box display="flex" gap={1} flexWrap="wrap">
                    <FormControl size="small" sx={{ minWidth: 240, flex: 1 }} disabled={editando}>
                        <InputLabel id="pixel-concierto">Concierto</InputLabel>
                        <Select labelId="pixel-concierto" label="Concierto" value={form.codigoEvento} onChange={(ev) => cambiar("codigoEvento", ev.target.value)}>
                            {editando && !conciertos.some((c) => c.codigoEvento === form.codigoEvento)
                                ? <MenuItem value={form.codigoEvento}>{form.codigoEvento}</MenuItem> : null}
                            {conciertos.map((c) => <MenuItem key={c.codigoEvento} value={c.codigoEvento}>{c.nombre} ({c.codigoEvento})</MenuItem>)}
                        </Select>
                    </FormControl>
                    <FormControl size="small" sx={{ minWidth: 200 }} disabled={editando}>
                        <InputLabel id="pixel-plataforma">Plataforma</InputLabel>
                        <Select labelId="pixel-plataforma" label="Plataforma" value={form.plataforma}
                            onChange={(ev) => setForm((f) => ({ ...f, plataforma: ev.target.value, pixelId: "", capiToken: "", testEventCode: "" }))}>
                            <MenuItem value="META">{PLATAFORMA.META}</MenuItem>
                            <MenuItem value="TIKTOK">{PLATAFORMA.TIKTOK}</MenuItem>
                        </Select>
                    </FormControl>
                </Box>
                <Box display="flex" gap={1} flexWrap="wrap">
                    <TextField label="ID del pixel del concierto" size="small" margin="normal" sx={{ flex: 1, minWidth: 220 }}
                        value={form.pixelId}
                        onChange={(ev) => cambiar("pixelId", esMeta ? ev.target.value.replace(/\D/g, "") : ev.target.value.replace(/[^A-Za-z0-9]/g, "").toUpperCase())}
                        helperText={esMeta ? "Solo números (ej. 999188486531738)" : "Letras y números (ej. DBCJ7GRC77U0O9VIJ5N0)"} />
                    <TextField label="Nombre (opcional)" size="small" margin="normal" sx={{ flex: 1, minWidth: 220 }}
                        value={form.nombre} onChange={(ev) => cambiar("nombre", ev.target.value)} helperText="Para reconocerlo, ej. Pixel promotor Anuel" />
                </Box>
                {/* Token: Meta = API de Conversiones; TikTok = Events API. Los dos sirven para avisar la compra pagada desde el servidor */}
                <>
                        <TextField label="Token del pixel del concierto (opcional)" size="small" margin="normal" fullWidth type="password" autoComplete="off"
                            value={form.capiToken} onChange={(ev) => cambiar("capiToken", ev.target.value.trim())} disabled={form.borrarToken}
                            placeholder={editando && form.tieneToken ? `Hay un token guardado (termina en …${form.tokenFinal})` : "Pega aquí el token"}
                            helperText={editando && form.tieneToken ? "Déjalo vacío para mantener el que ya está."
                                : esMeta ? "Meta: el pixel → Configuración → API de conversiones → Generar token. Sin token, la compra pagada solo llega si el cliente sigue en la página."
                                    : "TikTok: el pixel → Settings → Events API → Generate access token. Sin token, la compra pagada solo llega si el cliente sigue en la página."} />
                        {editando && form.tieneToken ? (
                            <FormControlLabel control={<Checkbox checked={form.borrarToken} onChange={(ev) => setForm((f) => ({ ...f, borrarToken: ev.target.checked, capiToken: "" }))} />}
                                label="Borrar el token guardado" />
                        ) : null}
                        <TextField label="Código de prueba del pixel del concierto (opcional)" size="small" margin="normal" fullWidth
                            value={form.testEventCode} onChange={(ev) => cambiar("testEventCode", ev.target.value.trim())}
                            helperText={esMeta ? "De la pestaña \"Probar eventos\" de ese pixel. Mientras esté puesto, sus compras cuentan como prueba."
                                : "De la pestaña \"Test events\" de ese pixel en TikTok. Mientras esté puesto, sus compras cuentan como prueba."} />
                </>
                <FormControlLabel control={<Switch checked={form.activo} onChange={(ev) => cambiar("activo", ev.target.checked)} />} label={form.activo ? "Activo" : "Inactivo"} />
                <Box display="flex" gap={1} mt={1}>
                    <Button variant="contained" onClick={guardar} disabled={guardando || !migracion}>
                        {guardando ? "Guardando..." : editando ? "Guardar cambios" : "Agregar pixel"}
                    </Button>
                    {editando ? <Button onClick={() => setForm(VACIO)}>Cancelar</Button> : null}
                </Box>
            </CardContent>
        </Card>
    );
}
