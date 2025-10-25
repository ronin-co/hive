import type { Auth } from '@hive/sdk/auth';
import { NetworkError, serializeError } from '@hive/sdk/errors';
import {
  type EventEmitter,
  type EventMap,
  type Listener,
  ResourceSetContentsEvent,
  ResourceTransactionEvent,
  StorageDeleteEvent,
  UnexpectedErrorEvent,
} from '@hive/sdk/events';
import type { Logger } from '@hive/sdk/logger';
import type { Protocol } from '@hive/sdk/protocol';
import { Selector } from '@hive/sdk/selector';
import type { Storage } from '@hive/sdk/storage';
import { isWrite } from '@hive/sdk/transaction';
import { WebSocketServer } from '@juriadams/sockets';
import { serve } from 'bun';
import { timing } from 'hono/timing';
import { factory } from '@/factory';
import { logging, tracing } from '@/middleware';

export type ServerConfig = {
  /**
   * `Storage` instance that backs the `Server` instance.
   */
  storage: Storage;

  /**
   * `Logger` instance to use for logging.
   *
   * @default null
   */
  logger?: Logger | null | undefined;

  /**
   * Auth instance to use for authentication.
   *
   * @default null (disabled)
   */
  auth?: Auth | null | undefined;

  /**
   * Port the `Server` instance runs on.
   *
   * @default 3000
   */
  port?: number | null | undefined;

  /**
   * Name the `Server` instance identifies itself with.
   *
   * @default `srv-${crypto.randomUUID().split('-')[0]}`
   */
  name?: string | null | undefined;

  /**
   * `EventEmitter` instance to use for forwarding emitted events.
   */
  events: EventEmitter<EventMap>;

  /**
   * Interval in milliseconds at which the `WebSocketServer` will send `ping`
   * messages to the `Connection`.
   *
   * @default 5_000
   */
  pingInterval?: number | null | undefined;

  /**
   * Threshold in milliseconds at which the `WebSocketServer` will consider a
   * `pong` message from a `WebSocketClient` to be late and terminate the
   * connection.
   *
   * @default 1_000
   */
  pongThreshold?: number | null | undefined;

  /**
   * Extend the internal Router instance.
   *
   * @default null
   */
  route?: ((router: ReturnType<typeof factory.createApp>) => void) | null | undefined;

  /**
   * Error handler to invoke with unexpected errors when they occur.
   */
  onError?: ((event: UnexpectedErrorEvent) => void) | null | undefined;
};

export class Server {
  public static readonly name = 'server';

  /**
   * `Storage` instance that backs the `Server` instance.
   */
  public readonly storage: Storage;

  /**
   * `Logger` instance to use for logging.
   */
  public readonly logger: Logger | null;

  /**
   * Auth instance to use for authentication.
   */
  public readonly auth: Auth | null;

  /**
   * Configuration the `Server` instance was created with.
   */
  public readonly config: ServerConfig;

  /**
   * Port the `Server` instance runs on.
   */
  public readonly port: number;

  /**
   * Name the `Server` instance identifies itself with.
   */
  public readonly name: string;

  /**
   * Error handler to invoke with unexpected errors when they occur.
   */
  public readonly onError: ((event: UnexpectedErrorEvent) => void) | null;

  /**
   * Hono instance used to handle incoming HTTP requests.
   */
  public readonly router: ReturnType<typeof factory.createApp>;

  /**
   * Internal `Server` instance.
   */
  private server: ReturnType<typeof serve> | null = null;

  /**
   * Internal `WebSocketServer` instance.
   */
  private wss: WebSocketServer<Protocol> | null = null;

  constructor(config: ServerConfig) {
    this.config = config;

    this.logger = config.logger ?? null;
    this.storage = config.storage;
    this.auth = config.auth ?? null;
    this.port = config.port ?? 3000;
    this.name = config.name ?? `srv-${crypto.randomUUID().split('-')[0]}`;
    this.onError = config.onError ?? null;

    this.router = factory
      .createApp()
      .use(timing({ totalDescription: '' }))
      .use(tracing())
      .use(logging());

    config.route?.(this.router);
  }

  private readonly forwardEvent: Listener<
    Pick<EventMap, 'resource:transaction' | 'resource:set-contents' | 'storage:delete'>
  > = (
    payload: StorageDeleteEvent | ResourceTransactionEvent | ResourceSetContentsEvent,
  ) => {
    if (!this.wss) return;

    const channel = this.wss.channels.get(payload.resource.key);
    if (!channel) return;

    // For `resource:transaction` events, only forward modifications.
    if (
      payload.type === 'resource:transaction' &&
      !payload.transaction.statements.some(isWrite)
    )
      return;

    this.logger?.info(`forwarded modification to ${channel.sessions.size} client(s)`, {
      module: Server.name,
      trace: payload.trace,
      event: payload.type,
    });

    switch (payload.type) {
      case 'storage:delete':
        channel.send({ key: payload.type, data: payload.serialize() });
        break;

      case 'resource:transaction':
        channel.send({ key: payload.type, data: payload.serialize() });
        break;

      default:
        channel.send({ key: payload.type, data: payload.serialize() });
    }
  };

  /**
   * Start the `Server` instance.
   *
   * @returns `Server` instance.
   */
  public readonly start = async (): Promise<Server> => {
    this.wss = new WebSocketServer<Protocol>({
      onError: this.config.onError ?? console.error,

      handleHandshake: async ({ msg }) => {
        // If auth is configured, check if the provided token is valid.
        await this.auth?.isValid(msg.data.token);
      },

      handleJoin: async ({ msg }) => {
        // If auth is configured, check if the token has access to the resource.
        await this.auth?.hasAccess(msg.data.token, new Selector(msg.data.resource));
      },

      handleRequest: async ({ key, data }) => {
        if (key === ResourceTransactionEvent.type) {
          const res = await this.storage.query(
            new Selector(data.resource),
            data.transaction,
            { trace: data.trace },
          );

          return {
            resource: data.resource,
            results: res,
          };
        }

        throw new Error(`No handler found for \`${key}\` requests.`);
      },
    });

    this.config.events.on(StorageDeleteEvent.type, this.forwardEvent);
    this.config.events.on(ResourceTransactionEvent.type, this.forwardEvent);
    this.config.events.on(ResourceSetContentsEvent.type, this.forwardEvent);

    this.server = serve({
      port: this.port,
      websocket: this.wss.handlers,
      fetch: (req, server) => {
        // Upgrade WebSocket connections.
        if (new URL(req.url).pathname === '/api/v1/stream') {
          const success = server.upgrade(req);

          if (!success) {
            const error = new NetworkError('Error upgrading WebSocket connection.');

            this.onError?.(
              new UnexpectedErrorEvent({
                trace: req.headers.get('X-Trace-Id'),
                error,
              }),
            );
          }

          return success
            ? undefined
            : Response.json(
                {
                  data: null,
                  error: serializeError(
                    new NetworkError('Error upgrading WebSocket connection.'),
                  ),
                },
                {
                  status: 400,
                  statusText: 'Bad Request',
                },
              );
        }

        return this.router.fetch(req, {
          logger: this.logger,
          storage: this.storage,
          auth: this.auth,
          server: this,
          onError: this.onError,
        });
      },
    });

    this.logger?.info(`started listening on http://localhost:${this.port}`, {
      module: Server.name,
      port: `${this.port}`,
    });

    return this;
  };

  /**
   * Stop the `Server` instance.
   *
   * @returns `Server` instance.
   */
  public readonly stop = async (): Promise<Server> => {
    await this.server?.stop();

    this.wss = null;

    this.config.events.off(StorageDeleteEvent.type, this.forwardEvent);
    this.config.events.off(ResourceTransactionEvent.type, this.forwardEvent);
    this.config.events.off(ResourceSetContentsEvent.type, this.forwardEvent);

    this.logger?.info('stopped listening', {
      module: Server.name,
      port: `${this.port}`,
    });

    return this;
  };
}
