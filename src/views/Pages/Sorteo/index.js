import { puedoVer } from "utils/permisosPaginas";
import { ResumenSorteos } from "utils/SorteoQuery";
import ListaEventos from "views/Pages/Devoluciones/ListaEventos";

// Admin > Rifa / Sorteo: eventos activos o en proceso. Desde aqui se configura el sorteo de cada uno.
const ESTADOS = ["ACTIVO", "PROCESO"]
const ordenar = (a, b) => String(a.fechaConcierto).localeCompare(String(b.fechaConcierto))
const FILTROS = [
    { valor: "", titulo: "Sorteo", texto: "Todos", coincide: () => true },
    { valor: "activo", texto: "Con sorteo activo", coincide: (_ev, r) => !!(r && r.activo) },
    { valor: "apagado", texto: "Sin activar", coincide: (_ev, r) => !r || !r.activo },
    { valor: "con_numeros", texto: "Ya con números sorteados", coincide: (_ev, r) => !!(r && r.sorteados > 0) },
]
const describir = (_ev, r) => {
    const chips = [r && r.activo ? { texto: "Sorteo activo", color: "success" } : { texto: "Sorteo sin activar", variante: "outlined" }]
    if (r && r.sorteados) chips.push({ texto: `${r.sorteados} número${r.sorteados === 1 ? "" : "s"} sorteado${r.sorteados === 1 ? "" : "s"}`, color: "primary", variante: "outlined" })
    return { chips }
}

export default function SorteoLista() {
    return (
        <ListaEventos titulo="Rifa / Sorteo" permitido={puedoVer("sorteo")}
            sinAcceso="No tienes acceso a Rifa / Sorteo. Pídele a un administrador que te dé la página en Ajustes → Permisos de páginas."
            descripcion="Elige un evento para configurar su sorteo (qué boletos participan y por qué número se sortea), abrir la página del sorteo en vivo y ver los números que van saliendo."
            estadosCarga={ESTADOS} ordenar={ordenar} cargarResumen={ResumenSorteos} describir={describir} filtros={FILTROS}
            boton={{ texto: "Configurar", ruta: (ev) => `/admin/Rifa-Sorteo/${ev.codigoEvento}` }} vacio="No hay eventos activos o en proceso" />
    )
}
