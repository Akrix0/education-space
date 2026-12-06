import bcrypt from 'bcryptjs';
import { Role } from '@prisma/client';
import { prisma } from './prisma';

/**
 * Ensures at least one ADMIN user exists on startup using environment defaults.
 */
export async function ensureAdminUser(): Promise<void> {
  try {
    const adminCount = await prisma.user.count({
      where: { role: Role.ADMIN },
    });

    if (adminCount > 0) {
      return;
    }

    const username = process.env.ADMIN_USERNAME?.trim() || 'admin';
    const password = process.env.ADMIN_PASSWORD || 'admin123';
    const displayName = process.env.ADMIN_DISPLAY_NAME?.trim() || 'Викладач';

    const existingByUsername = await prisma.user.findUnique({
      where: { username },
    });

    if (existingByUsername) {
      await prisma.user.update({
        where: { id: existingByUsername.id },
        data: { role: Role.ADMIN },
      });
      console.log(`Користувача "${username}" оновлено до ролі ADMIN.`);
      return;
    }

    const passwordHash = await bcrypt.hash(password, 10);
    await prisma.user.create({
      data: {
        username,
        passwordHash,
        displayName,
        role: Role.ADMIN,
      },
    });
    console.log(`Автоматично створено акаунт викладача: ${username}`);
  } catch (error) {
    console.error('Помилка перевірки/створення адміністратора при старті:', error);
  }
}
