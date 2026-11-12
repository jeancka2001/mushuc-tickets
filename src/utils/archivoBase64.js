/* Lee un archivo del navegador como base64 (sin el prefijo data:). Las fotos grandes se reducen (maximo 1800 px, JPEG) para que
   suban rapido desde el celular; los PDF se envian tal cual. */
const leer = (blob) => new Promise((ok, mal) => { const r = new FileReader(); r.onload = () => ok(String(r.result).replace(/^data:[^,]*,/, "")); r.onerror = mal; r.readAsDataURL(blob) })

export async function archivoABase64(archivo, { reducirImagenes = false } = {}) {
    if (reducirImagenes && /^image\/(jpeg|png|webp)$/.test(archivo.type) && archivo.size > 1.2 * 1024 * 1024) {
        try {
            const url = URL.createObjectURL(archivo)
            const img = await new Promise((ok, mal) => { const i = new Image(); i.onload = () => ok(i); i.onerror = mal; i.src = url })
            const escala = Math.min(1, 1800 / Math.max(img.width, img.height))
            const lienzo = document.createElement("canvas")
            lienzo.width = Math.round(img.width * escala); lienzo.height = Math.round(img.height * escala)
            lienzo.getContext("2d").drawImage(img, 0, 0, lienzo.width, lienzo.height)
            URL.revokeObjectURL(url)
            const blob = await new Promise((ok) => lienzo.toBlob(ok, "image/jpeg", 0.85))
            if (blob) return { datos: await leer(blob), nombre: archivo.name.replace(/\.\w+$/, "") + ".jpg" }
        } catch (_e) { /* se manda tal cual */ }
    }
    return { datos: await leer(archivo), nombre: archivo.name }
}

export const tamanoLegible = (n) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`)
