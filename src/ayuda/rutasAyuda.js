import { lazy } from "react"
import Loadable from "views/Components/Loadable/index"

/* Rutas de la ayuda. Las agrega layouts/Admin.js despues de filtrar por permisos: la ayuda la ve todo usuario del panel
   (cada uno solo ve las guias de sus paginas). Va al final del menu. */
const AyudaView = Loadable(lazy(() => import("./AyudaView")))

export const RUTAS_AYUDA = [
    { path: "/Ayuda", layout: "/admin", name: "Ayuda", icon: "nc-icon nc-bulb-63", component: AyudaView },
    { path: "/Ayuda/:tema", layout: "/admin", component: AyudaView },
]
