import { puedoVer } from "utils/permisosPaginas";
import { ResumenDevoluciones } from "utils/DevolucionQuery";
import ListaEventos from "./ListaEventos";
import BuscarDevolucion from "./BuscarDevolucion";

// Admin > Devoluciones: eventos (tambien los cancelados). Desde aqui se habilita la pagina de devolucion de cada uno.
const ESTADOS = ["ACTIVO", "PROCESO", "PROXIMO", "CANCELADO", "FINALIZADO"]
// Los cancelados primero: son los que normalmente piden devolucion
const ordenar = (a, b) => (b.estado === "CANCELADO") - (a.estado === "CANCELADO") || String(b.fechaConcierto).localeCompare(String(a.fechaConcierto))
const habilitada = (r) => !!(r && r.activo && !r.vencida)
const FILTROS = [
    { valor: "", titulo: "Devolución", texto: "Todas", coincide: () => true },
    { valor: "habilitada", texto: "Habilitadas", coincide: (_ev, r) => habilitada(r) },
    { valor: "apagada", texto: "Apagadas", coincide: (_ev, r) => !r || !r.activo },
    { valor: "vencida", texto: "Con plazo vencido", coincide: (_ev, r) => !!(r && r.activo && r.vencida) },
    { valor: "con_solicitudes", texto: "Con solicitudes", coincide: (_ev, r) => !!(r && r.total > 0) },
    { valor: "por_revisar", texto: "Con solicitudes por revisar", coincide: (_ev, r) => !!(r && r.por_revisar > 0) },
]
const describir = (_ev, r) => {
    const chips = []
    if (r && r.activo && r.vencida) chips.push({ texto: "Plazo vencido", color: "warning" })
    else if (r && r.activo) chips.push({ texto: "Devolución habilitada", color: "success" })
    else chips.push({ texto: "Devolución apagada", variante: "outlined" })
    if (r && r.total) chips.push({ texto: `${r.total} solicitud${r.total === 1 ? "" : "es"}`, color: "primary", variante: "outlined" })
    if (r && r.por_revisar) chips.push({ texto: `${r.por_revisar} por revisar`, color: "secondary" })
    return { chips }
}

export default function DevolucionesLista() {
    return (
        <ListaEventos titulo="Devoluciones" permitido={puedoVer("devoluciones")} arriba={<BuscarDevolucion />}
            sinAcceso="No tienes acceso a Devoluciones. Pídele a un administrador que te dé la página en Ajustes → Permisos de páginas."
            descripcion="Si un evento se cancela, habilita su página de devolución: los clientes ponen su cédula, se verifica que compraron y dejan los datos de su cuenta. Mientras esté apagada, esa página no se ve en la web. Aquí ves y gestionas las solicitudes."
            estadosCarga={ESTADOS} ordenar={ordenar} cargarResumen={ResumenDevoluciones} describir={describir} filtros={FILTROS}
            boton={{ texto: "Gestionar", ruta: (ev) => `/admin/Devoluciones/${ev.codigoEvento}` }} vacio="No hay eventos" />
    )
}
