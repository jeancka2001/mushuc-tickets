import { claveDeRuta, filtrarRutas, puedeVerRuta } from "./permisosPaginas";

const R = (path, permiso, extra = {}) => ({ path, name: path, layout: "/admin", permiso, ...extra })
const RUTAS = [
    R("/Inicio", ["admin", "super_admin", "vendedores"]),
    R("/Tickets-Impresion", ["admin"]),
    R("/Tickets-Impresion/:codigoEvento", ["admin"], { name: undefined }),
    R("/Reporte/:id", ["admin", "vendedores"], { name: undefined }),
    { collapse: true, path: "/Ventas", name: "Ventas", permiso: ["admin", "super_admin", "vendedores"], views: [
        R("/Vender-Tickets", ["admin", "vendedores"]),
        R("/Comprobantes-Pago", ["admin"]),
    ] },
    { collapse: true, path: "/Ajustes", name: "Ajustes", permiso: ["admin", "super_admin"], views: [
        R("/Gestion-Personal", ["admin", "super_admin"]),
        R("/Permisos-Paginas", ["admin"]),
    ] },
    { collapse: true, path: "/finanza", name: "Finanzas", permiso: [""], views: [R("/Tickets", ["admin"])] },
]
const caminos = (rutas) => rutas.flatMap((r) => (r.collapse ? [r.path, ...caminos(r.views)] : [r.path]))

describe("permisos de páginas", () => {
    it("sin configuración, cada rol ve lo de siempre", () => {
        expect(caminos(filtrarRutas(RUTAS, "vendedores", null))).toEqual(["/Inicio", "/Reporte/:id", "/Ventas", "/Vender-Tickets"])
        // una seccion sin paginas visibles ya no sale vacia en el menu
        expect(caminos(filtrarRutas(RUTAS, "super_admin", null))).toEqual(["/Inicio", "/Ajustes", "/Gestion-Personal"])
    })

    it("con configuración: un vendedor puede ver Tickets y Comprobantes (admin) y deja de ver lo que no se le dio", () => {
        const r = caminos(filtrarRutas(RUTAS, "vendedores", ["tickets", "comprobantes"]))
        expect(r).toEqual(["/Tickets-Impresion", "/Tickets-Impresion/:codigoEvento", "/Reporte/:id", "/Ventas", "/Comprobantes-Pago"])
    })

    it("las secciones desactivadas siguen ocultas y el admin nunca pierde Permisos de páginas", () => {
        expect(caminos(filtrarRutas(RUTAS, "admin", ["inicio"]))).toEqual(["/Inicio", "/Reporte/:id", "/Ajustes", "/Permisos-Paginas"])
        expect(puedeVerRuta(R("/Permisos-Paginas", ["admin"]), "vendedores", ["permisos"])).toBe(true)
        expect(claveDeRuta("/Tickets-Impresion/:codigoEvento/imprimir")).toBe("tickets")
    })
})
