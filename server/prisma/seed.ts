import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaClient, Role } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const adminUsername = process.env.ADMIN_USERNAME || 'admin';
  const adminPassword = process.env.ADMIN_PASSWORD || 'admin123';
  const adminDisplayName = process.env.ADMIN_DISPLAY_NAME || 'Викладач';

  const existingAdmin = await prisma.user.findUnique({
    where: { username: adminUsername },
  });

  if (!existingAdmin) {
    const passwordHash = await bcrypt.hash(adminPassword, 10);
    await prisma.user.create({
      data: {
        username: adminUsername,
        passwordHash,
        displayName: adminDisplayName,
        role: Role.ADMIN,
      },
    });
    console.log(`Створено адміністратора: ${adminUsername}`);
  }

  const groupsCount = await prisma.group.count();
  if (groupsCount === 0) {
    const defaultGroups = ['JavaScript(12:00)', 'JavaScript(14:30)', 'C#(10:00)'];
    for (const name of defaultGroups) {
      await prisma.group.create({
        data: { name },
      });
    }
    console.log(`Створено початкові групи: ${defaultGroups.join(', ')}`);
  }
}

main()
  .catch((error) => {
    console.error('Помилка під час ініціалізації бази даних:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
