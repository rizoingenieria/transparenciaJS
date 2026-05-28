const bcrypt = require('bcrypt');
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function main() {
  const email = process.env.ADMIN_EMAIL || 'admin@correo.gob.mx';
  const password = process.env.ADMIN_PASSWORD || 'PasswordSecreto';
  const fullName = process.env.ADMIN_NAME || 'Administrador del Portal';

  const hash = await bcrypt.hash(password, 10);

  await prisma.user.upsert({
    where: { email },
    update: { password: hash, fullName, role: 'ADMIN', updatedAt: new Date() },
    create: {
      email,
      password: hash,
      fullName,
      role: 'ADMIN',
      isActive: true,
    },
  });

  console.log(`✅ Usuario admin listo: ${email}`);
}

main()
  .catch((e) => { console.error('❌ Seed error:', e); process.exit(1); })
  .finally(() => prisma.$disconnect());