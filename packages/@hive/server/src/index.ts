import type { Auth } from '@hive/sdk/auth';
import { NetworkError, serializeError } from '@hive/sdk/errors';
import {
  type EventEmitter,
  type EventMap,
  type Listener,
  ResourceSetContentsEvent,
  ResourceSetMetadataEvent,
  ResourceTransactionEvent,
  type SerializedResourceSetContentsEvent,
  type SerializedResourceSetMetadataEvent,
  type SerializedResourceTransactionEvent,
  type SerializedStorageDeleteEvent,
  StorageDeleteEvent,
  UnexpectedErrorEvent,
} from '@hive/sdk/events';
import type { Logger } from '@hive/sdk/logger';
import type { Storage } from '@hive/sdk/storage';
import { isWrite } from '@hive/sdk/transaction';
import { type WebSocketClientConnectionMetadata, WebSocketServer } from '@hive/sockets';
import { serve, type WebSocketHandler } from 'bun';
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
  private server: ReturnType<
    typeof serve<WebSocketClientConnectionMetadata, Record<string, never>>
  > | null = null;

  /**
   * Internal `WebSocketServer` instance.
   */
  private wsServer: WebSocketServer<
    | SerializedStorageDeleteEvent
    | SerializedResourceTransactionEvent
    | SerializedResourceSetContentsEvent
    | SerializedResourceSetMetadataEvent,
    never
  > | null = null;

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
    Pick<
      EventMap,
      | 'resource:transaction'
      | 'resource:set-contents'
      | 'resource:set-metadata'
      | 'storage:delete'
    >
  > = (
    payload:
      | StorageDeleteEvent
      | ResourceTransactionEvent
      | ResourceSetContentsEvent
      | ResourceSetMetadataEvent,
  ) => {
    if (!this.wsServer) return;

    const channel = this.wsServer.channels.get(payload.resource.key);
    if (!channel) return;

    // For `resource:query` events, only forward modifications.
    if (
      payload.type === 'resource:transaction' &&
      !payload.transaction.statements.some(isWrite)
    )
      return;

    this.logger?.info(`forwarded modification to ${channel.clients.size} client(s)`, {
      labels: {
        module: Server.name,
      },
      metadata: {
        trace: payload.trace,
        event: payload.type,
      },
    });

    channel.send(payload.serialize());
  };

  /**
   * Start the `Server` instance.
   *
   * @returns `Server` instance.
   */
  public readonly start = async (): Promise<Server> => {
    this.wsServer = new WebSocketServer<
      | SerializedStorageDeleteEvent
      | SerializedResourceTransactionEvent
      | SerializedResourceSetContentsEvent
      | SerializedResourceSetMetadataEvent,
      never
    >({
      logger: this.logger,
      name: this.name,
      pingInterval: 5_000,
      pongThreshold: 1_000,
      auth: this.auth,
    });

    this.config.events.on(StorageDeleteEvent.type, this.forwardEvent);
    this.config.events.on(ResourceTransactionEvent.type, this.forwardEvent);
    this.config.events.on(ResourceSetContentsEvent.type, this.forwardEvent);
    this.config.events.on(ResourceSetMetadataEvent.type, this.forwardEvent);

    this.server = serve<WebSocketClientConnectionMetadata, Record<string, never>>({
      port: this.port,
      fetch: (req, server) => {
        // Upgrade WebSocket connections.
        if (new URL(req.url).pathname === '/api/v1/stream') {
          const success = server.upgrade(req, {
            data: {
              id: crypto.randomUUID(),
            },
          });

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
      websocket: this.wsServer
        ? {
            sendPings: true,
            open: this.wsServer.onOpen,
            message: this.wsServer.onMessage,
            close: this.wsServer.onClose,
          }
        : // Required to satisfy type checker. Should be better typed by bun.
          (undefined as unknown as WebSocketHandler<WebSocketClientConnectionMetadata>),
    });

    this.logger?.info(`started listening on http://localhost:${this.port}`, {
      labels: {
        module: Server.name,
      },
      metadata: {
        port: `${this.port}`,
      },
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

    this.wsServer = null;

    this.config.events.off(StorageDeleteEvent.type, this.forwardEvent);
    this.config.events.off(ResourceTransactionEvent.type, this.forwardEvent);
    this.config.events.off(ResourceSetContentsEvent.type, this.forwardEvent);
    this.config.events.off(ResourceSetMetadataEvent.type, this.forwardEvent);

    this.logger?.info('stopped listening', {
      labels: {
        module: Server.name,
      },
      metadata: {
        port: `${this.port}`,
      },
    });

    return this;
  };
}
