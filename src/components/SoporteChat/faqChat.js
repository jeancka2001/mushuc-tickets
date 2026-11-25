/* Preguntas frecuentes del asistente del chat. Para agregar o cambiar una, edita esta lista:
   - titulo: la pregunta tal como la ve el cliente.
   - respuesta: párrafos (un texto por cada uno).
   - acciones: botones al final. tipo "compras" (abre Mis compras), "eventos" (lista de eventos), "whatsapp" o "asesor" (abre un chat con asesor con ese tema y mensaje). */

export const FAQ = [
    {
        id: "no-llegaron",
        icono: "🎟️",
        titulo: "No me llegaron mis entradas",
        respuesta: [
            "Cuando tu pago queda aprobado, tus entradas aparecen en «Mis compras» y te avisamos por este chat.",
            "Si el estado de tu compra es «Comprobante en revisión» o «Esperando tu pago», todavía no se generan: primero hay que confirmar el pago. Revisa también la carpeta de spam de tu correo.",
        ],
        acciones: [
            { tipo: "compras", texto: "Ver mis compras" },
            { tipo: "asesor", texto: "Hablar con un asesor", categoria: "boletos", mensaje: "Hola, no me han llegado mis entradas." },
        ],
    },
    {
        id: "transferencia",
        icono: "🏦",
        titulo: "Pagué por transferencia, ¿cuándo se aprueba?",
        respuesta: [
            "El equipo revisa cada comprobante y te avisa por este chat en cuanto queda aprobado. Mientras tanto puedes ver el estado en «Mis compras».",
            "Para que no se demore, confirma que subiste la foto del comprobante y que el número de comprobante está bien escrito.",
        ],
        acciones: [
            { tipo: "compras", texto: "Ver el estado de mi compra" },
            { tipo: "asesor", texto: "Preguntar a un asesor", categoria: "pago", mensaje: "Hola, pagué por transferencia y quisiera saber el estado de mi compra." },
        ],
    },
    {
        id: "usar-entrada",
        icono: "📲",
        titulo: "¿Cómo uso mi entrada el día del evento?",
        respuesta: [
            "Entra a «Mis compras», abre tu compra y toca «Ver» en tu entrada. Presenta el código QR en el acceso, desde tu celular o impreso.",
            "Si tu compra fue con boleto físico, presenta ese boleto. Cada entrada se puede usar una sola vez.",
        ],
        acciones: [{ tipo: "compras", texto: "Ir a mis entradas" }],
    },
    {
        id: "asientos",
        icono: "🪑",
        titulo: "¿Cómo elijo mis asientos?",
        respuesta: [
            "Si tu localidad es de asientos numerados, apenas se aprueba tu pago te enviamos por este chat (y por correo) un enlace para elegir tus asientos.",
            "Ese enlace es personal y vence en 72 horas. Si venció o no te llegó, escríbenos y te generamos otro.",
        ],
        acciones: [{ tipo: "asesor", texto: "No me llegó el enlace", categoria: "boletos", mensaje: "Hola, mi compra es de asientos numerados y no me llegó el enlace para elegirlos." }],
    },
    {
        id: "pendiente",
        icono: "⏳",
        titulo: "Mi compra quedó pendiente",
        respuesta: [
            "Una orden pendiente espera tu pago y vence si no se completa a tiempo. En «Mis compras» puedes ver si todavía tiene el botón «Completar pago».",
            "Si ya venció, puedes volver a comprar tus entradas.",
        ],
        acciones: [
            { tipo: "compras", texto: "Ver mis compras" },
            { tipo: "eventos", texto: "Ver eventos" },
        ],
    },
    {
        id: "metodos",
        icono: "💳",
        titulo: "¿Qué métodos de pago puedo usar?",
        respuesta: ["Los métodos disponibles se muestran al momento de pagar y pueden variar según el evento (por ejemplo tarjeta, Deuna, Payphone, PayPal o transferencia)."],
        acciones: [{ tipo: "eventos", texto: "Ver eventos" }],
    },
    {
        id: "devolucion",
        icono: "↩️",
        titulo: "Quiero anular mi compra o pedir una devolución",
        respuesta: [
            "Las devoluciones las revisa el equipo caso por caso. Cuéntanos el motivo y el número de tu compra (lo ves en «Mis compras») y te ayudamos.",
        ],
        acciones: [{ tipo: "asesor", texto: "Hablar con un asesor", categoria: "pago", mensaje: "Hola, quiero consultar por la devolución o anulación de mi compra." }],
    },
    {
        id: "sesion",
        icono: "🔑",
        titulo: "No puedo iniciar sesión",
        respuesta: [
            "Revisa que tu cédula y tu contraseña estén bien escritas. Si no la recuerdas, usa la opción para recuperar tu contraseña en la ventana de inicio de sesión.",
            "Si sigues sin poder entrar, escríbenos por WhatsApp y te ayudamos.",
        ],
        acciones: [{ tipo: "whatsapp", texto: "Escribir por WhatsApp" }],
    },
]
