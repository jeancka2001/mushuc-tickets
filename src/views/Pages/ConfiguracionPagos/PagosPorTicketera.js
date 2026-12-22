import { useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import { setToastes } from "StoreRedux/Slice/ToastSlice";
import { ListarPagosPlataforma, GuardarPagoPlataforma } from "utils/ConfiguracionPagosQuery";
import { logWithCallback } from "utilsstile.js/style";
import { Alert, Box, Button, Card, CardContent, Chip, Switch, TextField, Typography } from "@mui/material";

/* % y encendido de cada metodo para una ticketera que no es Tickets Ecuador (hoy: Mushuc Ticket). Cambiar algo aca
   no toca a Tickets, y cambiar algo en las tarjetas de Tickets no toca a esta. Las credenciales son las mismas. */

// fraccion (0.04) <-> texto en % ("4")
export const aPorcentaje = (fraccion) => {
    const n = Number(fraccion);
    return Number.isFinite(n) ? String(Math.round(n * 100000) / 1000) : "";
};
export const aFraccion = (texto) => {
    const limpio = String(texto ?? "").trim().replace(",", ".");
    if (limpio === "") return null;
    const n = Number(limpio);
    return Number.isFinite(n) && n >= 0 && n <= 100 ? Math.round(n * 1000) / 100000 : null;
};

function FilaMetodo({ fila, plataforma, nombre, onGuardado }) {
    const dispatch = useDispatch();
    const [porcentaje, setPorcentaje] = useState(aPorcentaje(fila.comision_porcentaje));
    const [ocupado, setOcupado] = useState(false);

    const avisar = (ok, message) => dispatch(setToastes({
        show: true, message, color: ok ? "bg-success" : "bg-danger", estado: ok ? "Listo" : "Error",
    }));

    const guardar = async (parms) => {
        setOcupado(true);
        try {
            const resp = await GuardarPagoPlataforma(fila.metodo, { plataforma, ...parms });
            avisar(!!resp?.success, resp?.message || (resp?.success ? "Guardado" : "No se pudo guardar"));
            if (resp?.success) await onGuardado();
        } catch (err) {
            logWithCallback(err);
            avisar(false, err?.response?.status === 401 || err?.response?.status === 403
                ? "Solo el administrador de Tickets Ecuador puede cambiar esto (o tu sesión expiró)."
                : "No se pudo guardar (error de conexión).");
        } finally {
            setOcupado(false);
        }
    };

    const guardarPorcentaje = () => {
        const fraccion = aFraccion(porcentaje);
        if (fraccion === null) {
            avisar(false, "Escribe un porcentaje entre 0 y 100");
            return;
        }
        guardar({ comision_porcentaje: fraccion });
    };

    const cambio = aFraccion(porcentaje) !== Number(fila.comision_porcentaje);

    return (
        <Box display="flex" flexWrap="wrap" alignItems="center" gap={1.5} py={1.25}
            sx={{ borderBottom: "1px solid", borderColor: "divider" }}>
            <Box sx={{ minWidth: 150, flex: "1 1 150px" }}>
                <Typography fontWeight={600}>{fila.metodo}</Typography>
                <Typography variant="caption" color="text.secondary">
                    Tickets Ecuador: {aPorcentaje(fila.comision_tickets)} % · {fila.activo_tickets ? "activo" : "apagado"}
                </Typography>
            </Box>
            <Box display="flex" alignItems="center" gap={0.5}>
                <Switch checked={!!fila.activo} disabled={ocupado} onChange={(e) => guardar({ activo: e.target.checked })}
                    inputProps={{ "aria-label": `${fila.metodo} activo en ${nombre}` }} />
                <Typography variant="body2" sx={{ minWidth: 72 }}>{fila.activo ? "Activo" : "Apagado"}</Typography>
            </Box>
            <TextField size="small" label="Comisión %" value={porcentaje} disabled={ocupado}
                onChange={(e) => setPorcentaje(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") guardarPorcentaje(); }}
                inputProps={{ inputMode: "decimal" }} sx={{ width: 120 }} />
            <Button size="small" variant="contained" disabled={ocupado || !cambio} onClick={guardarPorcentaje}>Guardar</Button>
            {fila.propio ? (
                <Button size="small" disabled={ocupado} onClick={() => guardar({ igual_que_tickets: true })}>
                    Usar lo de Tickets
                </Button>
            ) : (
                <Chip size="small" label="Igual que Tickets Ecuador" />
            )}
        </Box>
    );
}

export default function PagosPorTicketera({ plataforma }) {
    const [datos, setDatos] = useState(null);
    const [error, setError] = useState("");

    const cargar = async () => {
        try {
            const resp = await ListarPagosPlataforma(plataforma);
            if (resp?.success) {
                setDatos(resp);
                setError("");
            } else {
                setError(resp?.message || "No se pudo cargar");
            }
        } catch (err) {
            logWithCallback(err);
            setError(err?.response?.status === 401 || err?.response?.status === 403
                ? "Solo el administrador de Tickets Ecuador puede ver esto (o tu sesión expiró)."
                : "No se pudo cargar (error de conexión).");
        }
    };

    useEffect(() => { setDatos(null); cargar(); }, [plataforma]);

    if (error) return <Alert severity="warning">{error}</Alert>;
    if (!datos) return <Typography color="text.secondary">Cargando...</Typography>;

    const nombre = datos.nombre || plataforma;
    return (
        <Card sx={{ mb: 3 }}>
            <CardContent>
                <Typography variant="h6">Comisión y encendido en {nombre}</Typography>
                <Typography variant="body2" color="text.secondary" mb={1}>
                    Estos valores son solo de {nombre}: cambiarlos no toca a Tickets Ecuador. La comisión se suma al total
                    que paga el cliente según el método que elija. Las credenciales de cada pasarela son las de Tickets
                    Ecuador. Un evento puede tener su propio % (sección "Comisión por evento" de cada tarjeta).
                </Typography>
                {datos.tabla_lista === false && (
                    <Alert severity="warning" sx={{ mb: 1 }}>
                        {datos.message || "Falta correr la migración 2026-12-22-pagos-por-plataforma.sql"}. Mientras tanto {nombre} usa los valores de Tickets Ecuador.
                    </Alert>
                )}
                {datos.data.map((fila) => (
                    // la clave lleva el % guardado: al guardar, la fila arranca de nuevo con el valor del servidor
                    <FilaMetodo key={`${fila.metodo}-${fila.comision_porcentaje}`} fila={fila} plataforma={datos.plataforma} nombre={nombre} onGuardado={cargar} />
                ))}
            </CardContent>
        </Card>
    );
}
