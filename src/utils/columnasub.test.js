const { listaRegistrototal } = require("./columnasub")

// Bug encontrado en el historial de ventas: la columna "Tipo" (donde se
// identifica quien realizo la venta) mostraba "Id operador:42" -- un id
// crudo -- cuando info_registro venia vacio, en vez del nombre resuelto que
// el backend ya manda por separado (operador_registro_pago_nombre). Ademas
// tenia un bug de precedencia de operadores (+ / == / ?:) que hacia que,
// aun con info_registro presente, solo se mostrara el nombre sin el
// prefijo "Operador"/"Suscriptor".
function renderTipo(original) {
    const columna = listaRegistrototal.find((c) => c.accessorKey === "info_registro")
    return columna.Cell({ cell: { row: { original } } })
}

test("info_registro vacio pero con operador_registro_pago_nombre resuelto: muestra el nombre, no el id crudo", () => {
    const texto = renderTipo({ info_registro: [], id_usuario_registro_pago: 42, operador_registro_pago_nombre: "Maria Perez" })

    expect(texto).toBe("Maria Perez")
    expect(texto).not.toEqual(expect.stringContaining("42"))
})

test("info_registro vacio y sin nombre resuelto: cae a un mensaje explicito con el id, no un texto ambiguo", () => {
    const texto = renderTipo({ info_registro: [], id_usuario_registro_pago: 999, operador_registro_pago_nombre: null })

    expect(texto).toBe("Operador desconocido (id 999)")
})

test("BUG CORREGIDO: con info_registro presente, muestra el titulo (Operador/Suscriptor) junto con el nombre, no solo el nombre", () => {
    const texto = renderTipo({ info_registro: [{ title: "Operador", name: "Carlos Cajero" }] })

    expect(texto).toBe("Operador Carlos Cajero")
})

test("con info_registro de tipo Suscriptor, tambien antepone el titulo", () => {
    const texto = renderTipo({ info_registro: [{ title: "Suscriptor", name: "Juan Cliente" }] })

    expect(texto).toBe("Suscriptor Juan Cliente")
})
