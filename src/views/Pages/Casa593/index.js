import { useEffect, useState } from "react";
import { Alert, Box, Button, Snackbar, Tab, Tabs, Typography } from "@mui/material";
import RefreshIcon from "@mui/icons-material/Refresh";
import { puedoVer } from "utils/permisosPaginas";
import { ResumenCasa593 } from "utils/Casa593AdminQuery";
import { FiltroFechas, RANGOS } from "./comunes";
import Resumen from "./Resumen";
import Ordenes from "./Ordenes";
import { Altas, Clientes } from "./Clientes";
import Cuadre from "./Cuadre";
import VenderVotos from "./VenderVotos";
import Comisiones from "./Comisiones";
import AprobacionAutomatica from "./AprobacionAutomatica";
import Integracion from "./Integracion";

// Panel de La Casa 593: datos del bot de WhatsApp (clientes, compras de votos, altas por chat).
// Quien la ve se configura en Ajustes > Permisos de paginas (clave "casa593"), por rol o por usuario.
// Sin configuracion: admin y super_admin, como antes. El backend revisa lo mismo (403 si no).

export default function Casa593View() {
    const permitido = puedoVer("casa593");
    // Si vienen de Comprobantes de pago -> Casa 593 con una orden elegida, se abre directo en Órdenes
    const [pestana, setPestana] = useState(() => { try { return sessionStorage.getItem("casa593_abrir_orden") ? 2 : 0; } catch (_e) { return 0; } });
    const [rango, setRango] = useState({ desde: RANGOS[2].desde(), hasta: RANGOS[2].hasta() });
    const [resumen, setResumen] = useState(null);
    const [error, setError] = useState(null);
    const [aviso, setAviso] = useState(null);
    const [recarga, setRecarga] = useState(0);
    const notificar = (texto, tipo = "info") => setAviso({ texto, tipo });

    useEffect(() => {
        if (!permitido || pestana !== 0) return;
        ResumenCasa593(rango)
            .then((r) => { setResumen(r?.success ? r : null); setError(r?.success ? null : (r?.message || "No se pudo cargar el resumen")); })
            .catch((err) => setError(err?.response?.status === 403 || err?.response?.status === 401
                ? "Tu sesión no tiene permiso o expiró. Vuelve a iniciar sesión." : "No se pudo cargar el resumen"));
    }, [rango.desde, rango.hasta, pestana, recarga, permitido]);

    if (!permitido) return <Box p={2}><Alert severity="error">No tienes acceso a La Casa 593. Pídele a un administrador que te la active en Ajustes &gt; Permisos de páginas.</Alert></Box>;

    return (
        <Box p={{ xs: 2, md: 3 }}>
            <Typography variant="h5" sx={{ fontWeight: 700, letterSpacing: "-0.01em" }}>La Casa 593</Typography>
            <Typography variant="body2" color="text.secondary" mb={2.5} sx={{ maxWidth: "70ch" }}>
                Compras de votos, clientes y altas del bot de WhatsApp. En "Vender votos" puedes comprar y dar votos para un cliente.
            </Typography>

            <Box display="flex" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1.5} mb={2.5}
                sx={{ p: 1.5, borderRadius: 2, border: "1px solid", borderColor: "divider" }}>
                <FiltroFechas rango={rango} setRango={setRango} />
                <Button variant="outlined" startIcon={<RefreshIcon />} onClick={() => setRecarga((n) => n + 1)}>Actualizar</Button>
            </Box>

            <Tabs value={pestana} onChange={(_e, v) => setPestana(v)} variant="scrollable" scrollButtons="auto"
                sx={{ mb: 3, borderBottom: 1, borderColor: "divider", minHeight: 44,
                    "& .MuiTab-root": { textTransform: "none", fontWeight: 600, fontSize: "0.9rem", minHeight: 44 },
                    "& .MuiTabs-indicator": { height: 3, borderRadius: "3px 3px 0 0" } }}>
                <Tab label="Resumen" />
                <Tab label="Vender votos" />
                <Tab label="Órdenes" />
                <Tab label="Clientes" />
                <Tab label="Altas por chat" />
                <Tab label="Cuadre con La Casa 593" />
                <Tab label="Comisiones" />
                <Tab label="Integración API" />
            </Tabs>

            <Box key={recarga}>
                {pestana === 0 ? (error ? <Alert severity="warning">{error}</Alert> : <Resumen datos={resumen} />) : null}
                {pestana === 1 ? <VenderVotos notificar={notificar} /> : null}
                {pestana === 2 ? <Ordenes rango={rango} notificar={notificar} /> : null}
                {pestana === 3 ? <Clientes rango={rango} notificar={notificar} /> : null}
                {pestana === 4 ? <Altas rango={rango} notificar={notificar} /> : null}
                {pestana === 5 ? <Cuadre rango={rango} notificar={notificar} /> : null}
                {pestana === 6 ? <><AprobacionAutomatica notificar={notificar} /><Comisiones notificar={notificar} /></> : null}
                {pestana === 7 ? <Integracion notificar={notificar} /> : null}
            </Box>

            <Snackbar open={!!aviso} autoHideDuration={5000} onClose={() => setAviso(null)} anchorOrigin={{ vertical: "bottom", horizontal: "right" }}>
                {aviso ? <Alert severity={aviso.tipo} onClose={() => setAviso(null)} variant="filled">{aviso.texto}</Alert> : <span />}
            </Snackbar>
        </Box>
    );
}
