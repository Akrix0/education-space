import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { requireAdmin, requireAuth } from '../middleware/auth';
import { storageService } from '../services/storage.service';

const router = Router();

const createTaskSchema = z.object({
  numberLabel: z.string().trim().min(1, 'Вкажіть номер завдання').max(32),
  title: z.string().trim().max(200).nullable().optional(),
  description: z.string().nullable().optional(),
  codeSnippet: z.string().nullable().optional(),
  isCompleted: z.boolean().optional().default(false),
  teacherNotes: z.string().nullable().optional(),
  orderIndex: z.number().int().optional(),
});

const updateTaskSchema = z.object({
  numberLabel: z.string().trim().min(1).max(32).optional(),
  title: z.string().trim().max(200).nullable().optional(),
  description: z.string().nullable().optional(),
  codeSnippet: z.string().nullable().optional(),
  isCompleted: z.boolean().optional(),
  teacherNotes: z.string().nullable().optional(),
  orderIndex: z.number().int().optional(),
});

router.post('/lessons/:lessonId/tasks', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const lessonId = String(req.params.lessonId);
    const data = createTaskSchema.parse(req.body);

    const lesson = await prisma.lesson.findUnique({ where: { id: lessonId } });
    if (!lesson) {
      res.status(404).json({ error: 'NOT_FOUND', message: 'Урок не знайдено.' });
      return;
    }

    let orderIndex = data.orderIndex;
    if (orderIndex === undefined) {
      const lastTask = await prisma.task.findFirst({
        where: { lessonId },
        orderBy: { orderIndex: 'desc' },
        select: { orderIndex: true },
      });
      orderIndex = (lastTask?.orderIndex ?? 0) + 1;
    }

    const task = await prisma.task.create({
      data: {
        lessonId,
        numberLabel: data.numberLabel,
        title: data.title ?? null,
        description: data.description ?? null,
        codeSnippet: data.codeSnippet ?? null,
        isCompleted: data.isCompleted,
        teacherNotes: data.teacherNotes ?? null,
        orderIndex,
      },
      include: {
        attachments: true,
      },
    });

    res.status(201).json(task);
  } catch (error) {
    next(error);
  }
});

router.patch('/tasks/:taskId', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const taskId = String(req.params.taskId);
    const data = updateTaskSchema.parse(req.body);

    const task = await prisma.task.update({
      where: { id: taskId },
      data,
      include: {
        attachments: { orderBy: { createdAt: 'asc' } },
      },
    });

    res.json(task);
  } catch (error) {
    next(error);
  }
});

router.delete('/tasks/:taskId', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const taskId = String(req.params.taskId);

    const task = await prisma.task.findUnique({
      where: { id: taskId },
      include: {
        attachments: { select: { storageKey: true } },
      },
    });

    if (!task) {
      res.status(404).json({ error: 'NOT_FOUND', message: 'Завдання не знайдено.' });
      return;
    }

    const keys = task.attachments.map((att) => att.storageKey);
    await prisma.task.delete({ where: { id: taskId } });
    await Promise.allSettled(keys.map((key) => storageService.delete(key)));

    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

export default router;
