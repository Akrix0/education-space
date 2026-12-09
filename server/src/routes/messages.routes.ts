import { Router } from 'express';
import { Role } from '@prisma/client';
import multer from 'multer';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { contentDispositionHeader, decodeUploadFilename } from '../lib/filename';
import { requireAdmin, requireAuth, requireStudentMessages } from '../middleware/auth';
import { maxUploadFileSizeBytes, storageService } from '../services/storage.service';

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: maxUploadFileSizeBytes },
});

const readSchema = z.object({
  isRead: z.boolean().optional(),
});

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const user = req.user!;
    const groupIdFilter =
      typeof req.query.groupId === 'string' && req.query.groupId ? req.query.groupId : undefined;

    if (user.role === Role.ADMIN) {
      const messages = await prisma.studentMessage.findMany({
        where: groupIdFilter ? { groupId: groupIdFilter } : undefined,
        orderBy: { createdAt: 'desc' },
        include: {
          student: {
            select: {
              id: true,
              username: true,
              displayName: true,
            },
          },
          group: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      });
      res.json(messages);
      return;
    }

    const messages = await prisma.studentMessage.findMany({
      where: { studentId: user.id },
      orderBy: { createdAt: 'desc' },
      include: {
        student: {
          select: {
            id: true,
            username: true,
            displayName: true,
          },
        },
        group: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });
    res.json(messages);
  } catch (error) {
    next(error);
  }
});

router.post('/', requireAuth, upload.single('file'), async (req, res, next) => {
  try {
    const user = req.user!;
    const textContent =
      typeof req.body.textContent === 'string' && req.body.textContent.trim().length > 0
        ? req.body.textContent.trim()
        : null;

    if (!textContent && !req.file) {
      res.status(400).json({
        error: 'EMPTY_MESSAGE',
        message: 'Додайте текст/код або прикріпіть файл для надсилання.',
      });
      return;
    }

    let groupId: string | null = null;
    if (user.role === Role.STUDENT) {
      groupId = user.groupId;
    } else if (typeof req.body.groupId === 'string' && req.body.groupId) {
      groupId = req.body.groupId;
    }

    if (!groupId) {
      res.status(400).json({
        error: 'GROUP_REQUIRED',
        message: 'Користувач не прив\'язаний до жодної групи.',
      });
      return;
    }

    const allowed = await requireStudentMessages(user, groupId, res);
    if (!allowed) {
      return;
    }

    let fileName: string | null = null;
    let fileSize: number | null = null;
    let mimeType: string | null = null;
    let storageKey: string | null = null;

    if (req.file) {
      fileName = decodeUploadFilename(req.file.originalname);
      fileSize = req.file.size;
      mimeType = req.file.mimetype || 'application/octet-stream';
      storageKey = await storageService.save(req.file.buffer, fileName, mimeType);
    }

    const message = await prisma.studentMessage.create({
      data: {
        groupId,
        studentId: user.id,
        textContent,
        fileName,
        fileSize,
        mimeType,
        storageKey,
      },
      include: {
        student: {
          select: {
            id: true,
            username: true,
            displayName: true,
          },
        },
        group: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    res.status(201).json(message);
  } catch (error) {
    next(error);
  }
});

router.get('/:id/download', requireAuth, async (req, res, next) => {
  try {
    const id = String(req.params.id);
    const message = await prisma.studentMessage.findUnique({ where: { id } });

    if (!message || !message.storageKey || !message.fileName) {
      res.status(404).json({ error: 'NOT_FOUND', message: 'Файл повідомлення не знайдено.' });
      return;
    }

    if (req.user!.role !== Role.ADMIN && message.studentId !== req.user!.id) {
      res.status(403).json({ error: 'FORBIDDEN', message: 'Немає доступу до цього файлу.' });
      return;
    }

    const fileBuffer = await storageService.get(message.storageKey);
    res.setHeader('Content-Type', message.mimeType || 'application/octet-stream');
    res.setHeader('Content-Disposition', contentDispositionHeader(message.fileName));
    res.send(fileBuffer);
  } catch (error) {
    next(error);
  }
});

router.patch('/:id/read', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const id = String(req.params.id);
    const parsed = readSchema.parse(req.body ?? {});

    const existing = await prisma.studentMessage.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ error: 'NOT_FOUND', message: 'Повідомлення не знайдено.' });
      return;
    }

    const updated = await prisma.studentMessage.update({
      where: { id },
      data: {
        isRead: parsed.isRead !== undefined ? parsed.isRead : !existing.isRead,
      },
      include: {
        student: {
          select: {
            id: true,
            username: true,
            displayName: true,
          },
        },
        group: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    res.json(updated);
  } catch (error) {
    next(error);
  }
});

router.delete('/:id', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const id = String(req.params.id);
    const message = await prisma.studentMessage.findUnique({ where: { id } });

    if (!message) {
      res.status(404).json({ error: 'NOT_FOUND', message: 'Повідомлення не знайдено.' });
      return;
    }

    await prisma.studentMessage.delete({ where: { id } });
    if (message.storageKey) {
      await storageService.delete(message.storageKey);
    }

    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

export default router;
