import { Router } from 'express';
import { Role } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { hasGroupAccess, requireAdmin, requireAuth } from '../middleware/auth';
import { storageService } from '../services/storage.service';

const router = Router();

const createGroupSchema = z.object({
  name: z.string().trim().min(1, 'Назва групи не може бути порожньою').max(120),
  allowMaterialsView: z.boolean().optional(),
  allowStudentMessages: z.boolean().optional(),
});

const updateGroupSchema = z.object({
  name: z.string().trim().min(1, 'Назва групи не може бути порожньою').max(120).optional(),
  allowMaterialsView: z.boolean().optional(),
  allowStudentMessages: z.boolean().optional(),
});

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const user = req.user!;

    if (user.role === Role.ADMIN) {
      const groups = await prisma.group.findMany({
        orderBy: { createdAt: 'asc' },
        include: {
          _count: {
            select: {
              users: true,
              lessons: true,
              messages: true,
            },
          },
        },
      });
      res.json(groups);
      return;
    }

    if (!user.groupId) {
      res.json([]);
      return;
    }

    const group = await prisma.group.findUnique({
      where: { id: user.groupId },
      include: {
        _count: {
          select: {
            users: true,
            lessons: true,
            messages: true,
          },
        },
      },
    });

    res.json(group ? [group] : []);
  } catch (error) {
    next(error);
  }
});

router.post('/', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const data = createGroupSchema.parse(req.body);
    const group = await prisma.group.create({
      data,
      include: {
        _count: {
          select: {
            users: true,
            lessons: true,
            messages: true,
          },
        },
      },
    });
    res.status(201).json(group);
  } catch (error) {
    next(error);
  }
});

router.get('/:groupId', requireAuth, async (req, res, next) => {
  try {
    const groupId = String(req.params.groupId);
    if (!hasGroupAccess(req.user!, groupId)) {
      res.status(403).json({ error: 'FORBIDDEN', message: 'Немає доступу до цієї групи.' });
      return;
    }

    const group = await prisma.group.findUnique({
      where: { id: groupId },
      include: {
        _count: {
          select: {
            users: true,
            lessons: true,
            messages: true,
          },
        },
      },
    });

    if (!group) {
      res.status(404).json({ error: 'NOT_FOUND', message: 'Групу не знайдено.' });
      return;
    }

    res.json(group);
  } catch (error) {
    next(error);
  }
});

router.patch('/:groupId', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const groupId = String(req.params.groupId);
    const data = updateGroupSchema.parse(req.body);

    const group = await prisma.group.update({
      where: { id: groupId },
      data,
      include: {
        _count: {
          select: {
            users: true,
            lessons: true,
            messages: true,
          },
        },
      },
    });

    res.json(group);
  } catch (error) {
    next(error);
  }
});

router.delete('/:groupId', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const groupId = String(req.params.groupId);

    const group = await prisma.group.findUnique({
      where: { id: groupId },
      include: {
        lessons: {
          include: {
            attachments: { select: { storageKey: true } },
            tasks: {
              include: {
                attachments: { select: { storageKey: true } },
              },
            },
          },
        },
        messages: {
          select: { storageKey: true },
        },
      },
    });

    if (!group) {
      res.status(404).json({ error: 'NOT_FOUND', message: 'Групу не знайдено.' });
      return;
    }

    const keys: string[] = [];
    for (const lesson of group.lessons) {
      for (const att of lesson.attachments) {
        keys.push(att.storageKey);
      }
      for (const task of lesson.tasks) {
        for (const att of task.attachments) {
          keys.push(att.storageKey);
        }
      }
    }
    for (const msg of group.messages) {
      if (msg.storageKey) {
        keys.push(msg.storageKey);
      }
    }

    await prisma.group.delete({ where: { id: groupId } });
    await Promise.allSettled(keys.map((key) => storageService.delete(key)));

    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

export default router;
