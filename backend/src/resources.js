import { Router } from 'express';

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function validateRecord(collection, body, { patch = false } = {}) {
  if (!isObject(body)) return 'Body must be a JSON object.';
  if (Object.hasOwn(body, 'id') && typeof body.id !== 'string' && typeof body.id !== 'number') {
    return 'id must be a string or number.';
  }
  if (collection === 'templates') {
    if (patch && Object.keys(body).length === 0) return 'Empty PATCH body.';
    if (!patch && (typeof body.name !== 'string' || !body.name.trim() || !Array.isArray(body.questions))) {
      return 'Template requires a non-empty name and questions array.';
    }
    if (Object.hasOwn(body, 'name') && (typeof body.name !== 'string' || !body.name.trim())) return 'Invalid template name.';
    if (Object.hasOwn(body, 'questions') && !Array.isArray(body.questions)) return 'questions must be an array.';
    if (Object.hasOwn(body, 'status') && !['draft','active','archived'].includes(body.status)) return 'Invalid template status.';
  } else {
    if (!patch && (typeof body.templateId !== 'string' || !body.templateId.trim() || !Array.isArray(body.answers))) {
      return 'Response requires templateId and answers array.';
    }
    if (Object.hasOwn(body, 'templateId') && (typeof body.templateId !== 'string' || !body.templateId.trim())) return 'Invalid templateId.';
    if (Object.hasOwn(body, 'answers') && !Array.isArray(body.answers)) return 'answers must be an array.';
  }
  return null;
}

export function resourceRouter(store, collection) {
  const router = Router();
  const handler = (callback) => async (req, res, next) => {
    try { await callback(req, res); } catch (error) { next(error); }
  };

  router.get('/', handler(async (req, res) => {
    const filters = {};
    // A minimal subset of JSON Server's equality-filtering convention.
    for (const [key, value] of Object.entries(req.query)) {
      if (typeof value === 'string' && /^[a-zA-Z][\w-]*$/.test(key) && key !== '_sort' && key !== '_order') {
        filters[key] = value;
      }
    }
    res.json(await store.list(collection, filters));
  }));

  router.get('/:id', handler(async (req, res) => {
    const record = await store.get(collection, req.params.id);
    if (!record) return res.status(404).json({ error: 'Not found.' });
    return res.json(record);
  }));

  router.post('/', handler(async (req, res) => {
    const error = validateRecord(collection, req.body);
    if (error) return res.status(400).json({ error });
    const created = await store.create(collection, req.body);
    if (created.conflict) return res.status(409).json({ error: 'ID already exists.' });
    return res.status(201).location(`${req.baseUrl}/${encodeURIComponent(created.entity.id)}`).json(created.entity);
  }));

  for (const [method, replace] of [['patch', false], ['put', true]]) {
    router[method]('/:id', handler(async (req, res) => {
      const error = validateRecord(collection, req.body, { patch: !replace });
      if (error) return res.status(400).json({ error });
      const updated = await store.update(collection, req.params.id, req.body, { replace });
      if (updated.missing) return res.status(404).json({ error: 'Not found.' });
      return res.json(updated.entity);
    }));
  }

  router.delete('/:id', handler(async (req, res) => {
    const deleted = await store.delete(collection, req.params.id);
    if (deleted.missing) return res.status(404).json({ error: 'Not found.' });
    return res.json({});
  }));

  return router;
}
