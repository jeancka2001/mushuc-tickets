import React, { createContext, useContext, useMemo } from "react"
import { temasDelUsuario, rutasDelUsuario } from "./ayuda"

/* Las rutas que el usuario ve en el menu (layouts/Admin.js) -> los temas de ayuda que le corresponden.
   Sin proveedor (ej. en una prueba) se ven todos los temas de la ticketera. */
const Contexto = createContext(null)

export function AyudaProvider({ rutas, children }) {
    const valor = useMemo(() => ({
        temas: temasDelUsuario(rutas || null),
        rutas: rutas ? rutasDelUsuario(rutas) : null,
    }), [rutas])
    return <Contexto.Provider value={valor}>{children}</Contexto.Provider>
}

export function useAyuda() {
    const valor = useContext(Contexto)
    return useMemo(() => valor || { temas: temasDelUsuario(null), rutas: null }, [valor])
}
