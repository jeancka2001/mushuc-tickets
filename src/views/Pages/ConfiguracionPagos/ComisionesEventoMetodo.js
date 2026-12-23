import { useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import { setToastes } from "StoreRedux/Slice/ToastSlice";
import { ListarComisionesEvento, GuardarComisionEvento, EliminarComisionEvento } from "utils/ConfiguracionPagosQuery";
import { logWithCallback } from "utilsstile.js/style";
import { Box, Button, Chip, IconButton, TextField, Tooltip, Typography } from "@mui/material";
import DeleteIcon from "@mui/icons-material/Delete";
import { aFraccion, aPorcentaje } from "./porcentaje";

/* % de un metodo de pago para eventos puntuales de UNA ticketera (plataforma: "tickets" | "mushuc").
   Solo lista y acepta eventos de esa ticketera (el backend lo revisa). Un evento sin fila aca usa el % del metodo. */
export default function ComisionesEventoMetodo({ metodo, plataforma }) {
    const dispatch = useDispatch();
    const [items, setItems] = useState([]);
    const [cargando, setCargando] = useState(true);
    const [nuevoEvento, setNuevoEvento] = useState("");
    const [nuevoPorcentaje, setNuevoPorcentaje] = useState("");
    const [guardando, setGuardando] = useState(false);

    const avisar = (ok, message) => dispatch(setToastes({
        show: true, message, color: ok ? "bg-success" : "bg-danger", estado: ok ? "Listo" : "Error",
    }));

    const cargar = async () => {
        setCargando(true);
        try {
            const resp = await ListarComisionesEvento(metodo, plataforma);
            setItems(Array.isArray(resp?.data) ? resp.data : []);
        } catch (err) {
            logWithCallback(err);
        } finally {
            setCargando(false);
        }
    };

    useEffect(() => { cargar(); }, [metodo, plataforma]);

    const agregar = async () => {
        const codigoEvento = nuevoEvento.trim();
        const fraccion = aFraccion(nuevoPorcentaje);
        if (!codigoEvento || fraccion === null) {
            avisar(false, "Completa el código del evento y un % entre 0 y 100");
            return;
        }
        setGuardando(true);
        try {
            const resp = await GuardarComisionEvento({ metodo, codigoEvento, comision_porcentaje: fraccion, plataforma });
            avisar(!!resp?.success, resp?.success ? "Comisión del evento guardada" : (resp?.message || "No se pudo guardar"));
            if (resp?.success) {
                setNuevoEvento("");
                setNuevoPorcentaje("");
                await cargar();
            }
        } catch (err) {
            logWithCallback(err);
            avisar(false, "No se pudo guardar (o tu sesión expiró)");
        } finally {
            setGuardando(false);
        }
    };

    const eliminar = async (codigoEvento) => {
        try {
            const resp = await EliminarComisionEvento({ metodo, codigoEvento, plataforma });
            avisar(!!resp?.success, resp?.success ? "Listo: ese evento vuelve a usar el % del método" : (resp?.message || "No se pudo eliminar"));
            if (resp?.success) await cargar();
        } catch (err) {
            logWithCallback(err);
        }
    };

    return (
        <Box mt={2}>
            <Typography variant="subtitle2" color="text.secondary" mb={0.5}>
                Comisión por evento (un evento que no está acá usa el % del método)
            </Typography>
            {cargando ? (
                <Typography variant="body2" color="text.secondary">Cargando...</Typography>
            ) : items.length === 0 ? (
                <Typography variant="body2" color="text.secondary" mb={1}>Sin comisiones por evento.</Typography>
            ) : (
                <Box display="flex" flexDirection="column" gap={0.5} mb={1}>
                    {items.map((it) => (
                        <Box key={it.codigoEvento} display="flex" alignItems="center" gap={1}>
                            <Chip size="small" label={it.codigoEvento} />
                            <Typography variant="body2">{aPorcentaje(it.comision_porcentaje)} %</Typography>
                            <Tooltip title="Quitar (vuelve al % del método)">
                                <IconButton size="small" onClick={() => eliminar(it.codigoEvento)} aria-label={`Quitar la comisión del evento ${it.codigoEvento}`}>
                                    <DeleteIcon fontSize="small" />
                                </IconButton>
                            </Tooltip>
                        </Box>
                    ))}
                </Box>
            )}
            <Box display="flex" flexWrap="wrap" alignItems="center" gap={1}>
                <TextField size="small" label="Código del evento" value={nuevoEvento} onChange={(e) => setNuevoEvento(e.target.value)} />
                <TextField size="small" label="Comisión %" value={nuevoPorcentaje} onChange={(e) => setNuevoPorcentaje(e.target.value)}
                    inputProps={{ inputMode: "decimal" }} sx={{ width: 130 }} />
                <Button size="small" variant="outlined" onClick={agregar} disabled={guardando}>
                    {guardando ? "..." : "Agregar"}
                </Button>
            </Box>
        </Box>
    );
}
