import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '../src/generated/prisma/client.ts'

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL })
const prisma = new PrismaClient({ adapter })

const categories = [
  ['Alimentación', 'EXPENSE', 1],
  ['Transporte', 'EXPENSE', 2],
  ['Vivienda', 'EXPENSE', 3],
  ['Salud', 'EXPENSE', 4],
  ['Educación', 'EXPENSE', 5],
  ['Entretenimiento', 'EXPENSE', 6],
  ['Compras', 'EXPENSE', 7],
  ['Servicios', 'EXPENSE', 8],
  ['Otros', 'EXPENSE', 9],
  ['Salario', 'INCOME', 1],
  ['Freelance', 'INCOME', 2],
  ['Inversiones', 'INCOME', 3],
  ['Negocios', 'INCOME', 4],
  ['Otros', 'INCOME', 5],
]

try {
  for (const [name, type, sortOrder] of categories) {
    await prisma.category.upsert({
      where: { name_type: { name, type } },
      update: { sortOrder },
      create: { name, type, sortOrder },
    })
  }
  console.log(`Se sincronizaron ${categories.length} categorías.`)
} finally {
  await prisma.$disconnect()
}
