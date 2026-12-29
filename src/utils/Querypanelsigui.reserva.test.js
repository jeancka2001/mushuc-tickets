let mockPersonal = null
let mockToken = null
jest.mock("./DatosUsuarioLocalStorag", () => ({
  clienteInfo: () => mockPersonal,
  getDatosUsuariosLocalStorag: () => ({ id: 5 }),
  getUsuario: () => mockToken,
}))

const { cabecerasReserva } = require("./Querypanelsigui")

beforeEach(() => { mockPersonal = null; mockToken = null })

test("personal con sesion: la reserva lleva su token (el backend no lo trata como cliente)", () => {
  mockPersonal = { id: 1, perfil: "admin" }
  mockToken = "jwt.del.vendedor"
  const h = cabecerasReserva()
  expect(h.Authorization).toBe("Bearer jwt.del.vendedor")
  expect(h["authorization-ticket"]).toMatch(/^Basic /)
})

test("cliente: solo la clave basica, como siempre", () => {
  mockToken = "token-de-cliente"
  expect(cabecerasReserva().Authorization).toBeUndefined()
})

test("personal sin token guardado: no manda un Bearer vacio", () => {
  mockPersonal = { id: 1 }
  mockToken = "null"
  expect(cabecerasReserva().Authorization).toBeUndefined()
})
