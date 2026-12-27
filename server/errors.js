export class HttpError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

export function notFound(_req, res) {
  res.status(404).json({ error: 'Recurso no encontrado.' })
}

export function errorHandler(error, _req, res, _next) {
  if (error?.code === 'P2025') {
    return res.status(404).json({ error: 'No se encontró el registro solicitado.' })
  }
  if (error?.code === 'P2002') {
    return res.status(409).json({ error: 'Ya existe un registro con esos datos.' })
  }
  if (error?.code === 'P2003') {
    return res.status(400).json({ error: 'La categoría seleccionada no es válida.' })
  }
  if (error?.name === 'ZodError') {
    const details = error.issues.map(({ path, message, code }) => ({ path, message, code }))
    return res.status(400).json({ error: 'Revisa los datos ingresados.', details })
  }
  if (error?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'El cuerpo de la solicitud no contiene JSON válido.' })
  }
  if (error?.type === 'entity.too.large') {
    return res.status(413).json({ error: 'La solicitud excede el tamaño permitido.' })
  }
  if (error instanceof HttpError) {
    return res.status(error.status).json({ error: error.message })
  }

  console.error(error)
  return res.status(500).json({ error: 'Ocurrió un error inesperado. Inténtalo nuevamente.' })
}
