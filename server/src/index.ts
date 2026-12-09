import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import cors from 'cors';
import express, { NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import multer from 'multer';
import { Prisma } from '@prisma/client';
import { ZodError } from 'zod';
import { ensureAdminUser } from './lib/bootstrap';
import attachmentsRouter from './routes/attachments.routes';
import authRouter from './routes/auth.routes';
import groupsRouter from './routes/groups.routes';
import lessonsRouter from './routes/lessons.routes';
import messagesRouter from './routes/messages.routes';
import tasksRouter from './routes/tasks.routes';
import usersRouter from './routes/users.routes';
import { maxUploadMb } from './services/storage.service';

const app = express();
const port = Number(process.env.PORT) || 4000;

app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors());
app.use(express.json({ limit: '5mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, timestamp: new Date().toISOString() });
});

app.use('/api/auth', authRouter);
app.use('/api/groups', groupsRouter);
app.use('/api/users', usersRouter);
app.use('/api', lessonsRouter);
app.use('/api', tasksRouter);
app.use('/api/attachments', attachmentsRouter);
app.use('/api/messages', messagesRouter);

const clientDistPath = path.resolve(__dirname, '../../client/dist');
if (fs.existsSync(clientDistPath)) {
  app.use(express.static(clientDistPath));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) {
      next();
      return;
    }
    res.sendFile(path.join(clientDistPath, 'index.html'));
  });
}

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof ZodError) {
    res.status(400).json({
      error: 'VALIDATION_ERROR',
      message: err.errors[0]?.message || 'Некоректні дані запиту.',
      details: err.errors,
    });
    return;
  }

  if (err instanceof multer.MulterError) {
    res.status(400).json({
      error: 'UPLOAD_ERROR',
      message:
        err.code === 'LIMIT_FILE_SIZE'
          ? `Файл завеликий. Максимальний розмір — ${maxUploadMb} МБ.`
          : err.message,
    });
    return;
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      res.status(409).json({
        error: 'CONFLICT',
        message: 'Запис з таким унікальним значенням вже існує.',
      });
      return;
    }
    if (err.code === 'P2025') {
      res.status(404).json({
        error: 'NOT_FOUND',
        message: 'Запитаний запис не знайдено.',
      });
      return;
    }
  }

  console.error('Unhandled server error:', err);
  res.status(500).json({
    error: 'INTERNAL_ERROR',
    message: 'Внутрішня помилка сервера.',
  });
});

async function start() {
  await ensureAdminUser();
  app.listen(port, () => {
    console.log(`Education Space server listening on port ${port}`);
  });
}

if (require.main === module) {
  start().catch((error) => {
    console.error('Failed to start server:', error);
    process.exit(1);
  });
}

export default app;
