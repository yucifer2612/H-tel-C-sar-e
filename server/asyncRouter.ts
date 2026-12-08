import express, { type RequestHandler, type Router } from 'express';

function wrapHandler(fn: RequestHandler): RequestHandler {
  if (fn.length === 4) return fn;
  return function asyncWrapped(req, res, next) {
    try {
      const ret = (fn as any)(req, res, next);
      if (ret && typeof ret.then === 'function') {
        ret.catch(next);
      }
    } catch (err) {
      next(err);
    }
  };
}

export function createAsyncRouter(): Router {
  const router = express.Router();
  const methods = ['get', 'post', 'put', 'patch', 'delete', 'all', 'use'] as const;

  for (const method of methods) {
    const original = (router as any)[method].bind(router);
    (router as any)[method] = (...args: any[]) => {
      const wrapped = args.map((arg) =>
        typeof arg === 'function' ? wrapHandler(arg) : arg
      );
      return original(...wrapped);
    };
  }

  return router;
}
