import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { Role } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { requireAdmin, requireAuth } from '../middleware/auth';

const router = Router();

const createUserSchema = z.object({
  username: z.string().trim().min(2, 'Логін має містити щонайменше 2 символи').max(64),
  password: z.string().min(4, 'Пароль має містити щонайменше 4 символи').max(128),
  displayName: z.string().trim().min(1, 'Вкажіть ім\'я учня').max(120),
  role: z.nativeEnum(Role).optional().default(Role.STUDENT),
  groupId: z.string().uuid().nullable().optional(),
});

const updateUserSchema = z.object({
  username: z.string().trim().min(2).max(64).optional(),
  password: z.string().min(4).max(128).optional(),
  displayName: z.string().trim().min(1).max(120).optional(),
  role: z.nativeEnum(Role).optional(),
  groupId: z.string().uuid().nullable().optional(),
});

const userSelect = {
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
    },
  },
} as const;

router.get('/', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const groupId = typeof req.query.groupId === 'string' && req.query.groupId ? req.query.groupId : undefined;

    const users = await prisma.user.findMany({
      where: groupId ? { groupId } : undefined,
      orderBy: [{ role: 'asc' }, { displayName: 'asc' }],
      select: userSelect,
    });

    res.json(users);
  } catch (error) {
    next(error);
  }
});

router.post('/', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const data = createUserSchema.parse(req.body);
    const passwordHash = await bcrypt.hash(data.password, 10);

    const user = await prisma.user.create({
      data: {
        username: data.username,
        passwordHash,
        displayName: data.displayName,
        role: data.role,
        groupId: data.role === Role.ADMIN ? null : (data.groupId ?? null),
      },
      select: userSelect,
    });

    res.status(201).json(user);
  } catch (error) {
    next(error);
  }
});

router.patch('/:id', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const id = String(req.params.id);
    const data = updateUserSchema.parse(req.body);

    const updateData: {
      username?: string;
      passwordHash?: string;
      displayName?: string;
      role?: Role;
      groupId?: string | null;
    } = {};

    if (data.username !== undefined) updateData.username = data.username;
    if (data.displayName !== undefined) updateData.displayName = data.displayName;
    if (data.role !== undefined) updateData.role = data.role;
    if (data.groupId !== undefined) updateData.groupId = data.groupId;
    if (data.password !== undefined) {
      updateData.passwordHash = await bcrypt.hash(data.password, 10);
    }

    const user = await prisma.user.update({
      where: { id },
      data: updateData,
      select: userSelect,
    });

    res.json(user);
  } catch (error) {
    next(error);
  }
});

router.delete('/:id', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const id = String(req.params.id);

    if (id === req.user!.id) {
      res.status(400).json({ error: 'CANNOT_DELETE_SELF', message: 'Неможливо видалити власний акаунт.' });
      return;
    }

    await prisma.user.delete({ where: { id } });
    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

export default router;
