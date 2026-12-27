import { app } from './app.js'
import { prisma } from './database.js'

const port = Number(process.env.PORT || 3001)
if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL no está configurada.')
if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  throw new Error('JWT_SECRET debe tener al menos 32 caracteres.')
}

const server = app.listen(port, () => console.log(`FinanzApp API disponible en http://localhost:${port}`))

async function shutdown() {
  server.close(async () => {
    await prisma.$disconnect()
    process.exit(0)
  })
}

process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
