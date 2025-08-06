import { Hono } from 'hono';
import { ui } from '@hive/ui';

type Bindings = {};

const app = new Hono<{ Bindings: Bindings }>();

app.route('/', ui);

export default app;
