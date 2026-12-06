import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { requireAuth, signAuthToken } from '../middleware/auth';

const router = Router();

const loginSchema = z.object({
  username: z.string().trim().min(1, 'Введіть логін'),
  password: z.string().min(1, 'Введіть пароль'),
});

router.post('/login', async (req, res, next) => {
  try {
    const { username, password } = loginSchema.parse(req.body);

    const user = await prisma.user.findUnique({
      where: { username },
      include: {
        group: {
          select: {
            id: true,
            name: true,
            allowMaterialsView: true,
            allowStudentMessages: true,
          },
        },
      },
    });

    if (!user) {
      res.status(401).json({ error: 'INVALID_CREDENTIALS', message: 'Невірний логін або пароль.' });
      return;
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      res.status(401).json({ error: 'INVALID_CREDENTIALS', message: 'Невірний логін або пароль.' });
      return;
    }

    const token = signAuthToken(user.id);
    const { passwordHash: _passwordHash, ...safeUser } = user;

    res.json({ token, user: safeUser });
  } catch (error) {
    next(error);
  }
});

router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      select: {
        id: true,
        username: true,
        displayName: true,
        role: true,
        groupId: true,
        createdAt: true,
        group: {
          select: {
            id: true,
            name: true,
            allowMaterialsView: true,
            allowStudentMessages: true,
          },
        },
      },
    });

    if (!user) {
      res.status(404).json({ error: 'NOT_FOUND', message: 'Користувача не знайдено.' });
      return;
    }

    res.json({ user });
  } catch (error) {
    next(error);
  }
});

export default router;
