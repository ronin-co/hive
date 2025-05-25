import { api } from '@sqlite-engine/api';
import {
  ErrorEvent,
  type EventEmitter,
  type EventMap,
  type Logger,
  NetworkError,
  ResourceQueryEvent,
  ResourceSetContentsEvent,
  ResourceSetMetadataEvent,
  type SerializedResourceQueryEvent,
  type SerializedResourceSetContentsEvent,
  type SerializedResourceSetMetadataEvent,
  type SerializedStorageDeleteEvent,
  type Storage,
  StorageDeleteEvent,
  type Validator,
  isWrite,
  serializeError,
} from '@sqlite-engine/sdk';
import {
  type WebSocketClientConnectionMetadata,
  WebSocketServer,
} from '@sqlite-engine/sockets';
import { ui } from '@sqlite-engine/ui';
import { type WebSocketHandler, serve } from 'bun';
import { Hono } from 'hono';

export type AuthConfig = {
  /**
   * Array of `Validator` instances to use for authentication.
   */
  validators: Array<Validator>;
};

export type SocketsConfig = {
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
};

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
   * Authentication configuration.
   *
   * @default null (disabled)
   */
  auth?: AuthConfig | null | undefined;

  /**
   * WebSocket configuration.
   *
   * @default null (disabled)
   */
  sockets?: SocketsConfig | null | undefined;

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
   * Error handler to invoke with unexpected errors when they occur.
   */
  onError?: ((event: ErrorEvent) => void) | null | undefined;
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
   * Authentication configuration.
   */
  public readonly auth: AuthConfig | null;

  /**
   * WebSocket configuration.
   */
  public readonly sockets: SocketsConfig | null;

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
  public readonly onError: ((event: ErrorEvent) => void) | null;

  /**
   * Internal `Server` instance.
   */
  private server: ReturnType<
    typeof serve<WebSocketClientConnectionMetadata, Record<string, never>>
  > | null = null;

  /**
   * Internal `Hono` instance.
   */
  private hono: Hono;

  /**
   * Internal `WebSocketServer` instance.
   */
  private wsServer: WebSocketServer<
    | SerializedStorageDeleteEvent
    | SerializedResourceQueryEvent
    | SerializedResourceSetContentsEvent
    | SerializedResourceSetMetadataEvent,
    never
  > | null = null;

  constructor(config: ServerConfig) {
    this.logger = config.logger ?? null;
    this.storage = config.storage;
    this.auth = config.auth ?? null;
    this.sockets = config.sockets ?? null;
    this.port = config.port ?? 3000;
    this.name = config.name ?? `srv-${crypto.randomUUID().split('-')[0]}`;
    this.onError = config.onError ?? null;

    this.hono = new Hono();

    this.hono.get('/health', (c) => c.json({ data: null, error: null }));

    this.hono.route('/api', api);
    this.hono.route('/', ui);
  }

  private readonly forwardEvent = (
    event:
      | StorageDeleteEvent
      | ResourceQueryEvent
      | ResourceSetContentsEvent
      | ResourceSetMetadataEvent,
  ) => {
    if (!this.wsServer) return;

    // For `resource:query` events, only forward modifications.
    if (event.type === 'resource:query' && !isWrite(event.query.statements)) return;

    this.wsServer.channels.get(event.resource.key)?.send(event.serialize());
  };

  /**
   * Start the `Server` instance.
   *
   * @returns `Server` instance.
   */
  public readonly start = (): Server => {
    if (this.sockets) {
      this.wsServer = new WebSocketServer<
        | SerializedStorageDeleteEvent
        | SerializedResourceQueryEvent
        | SerializedResourceSetContentsEvent
        | SerializedResourceSetMetadataEvent,
        never
      >({
        logger: this.logger,
        name: this.name,
        pingInterval: 5_000,
        pongThreshold: 1_000,
        validators: this.auth?.validators ?? [],
      });

      this.sockets.events.on(StorageDeleteEvent.type, this.forwardEvent);
      this.sockets.events.on(ResourceQueryEvent.type, this.forwardEvent);
      this.sockets.events.on(ResourceSetContentsEvent.type, this.forwardEvent);
      this.sockets.events.on(ResourceSetMetadataEvent.type, this.forwardEvent);
    }

    this.server = serve<WebSocketClientConnectionMetadata, Record<string, never>>({
      port: this.port,
      fetch: (req, server) => {
        // Upgrade WebSocket connections.
        if (new URL(req.url).pathname === '/ws') {
          const success = server.upgrade(req, {
            data: {
              id: crypto.randomUUID(),
            },
          });

          if (!success) {
            const error = new NetworkError('Error upgrading WebSocket connection.');

            this.onError?.(
              new ErrorEvent({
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

        return this.hono.fetch(req, {
          logger: this.logger,
          storage: this.storage,
          validators: this.auth?.validators ?? [],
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

    this.logger?.info(
      `[${Server.name}] started listening on \`http://localhost:${this.port}\`, websocket connections ${this.sockets ? 'enabled' : 'disabled'}`,
      {
        labels: {
          component_name: 'server',
        },
        metadata: {
          server_address: `http://localhost:${this.port}`,
          server_port: `${this.port}`,
        },
      },
    );

    return this;
  };

  /**
   * Stop the `Server` instance.
   *
   * @returns `Server` instance.
   */
  public readonly stop = (): Server => {
    this.server?.stop();

    if (this.sockets) {
      this.wsServer = null;

      this.sockets.events.off(StorageDeleteEvent.type, this.forwardEvent);
      this.sockets.events.off(ResourceQueryEvent.type, this.forwardEvent);
      this.sockets.events.off(ResourceSetContentsEvent.type, this.forwardEvent);
      this.sockets.events.off(ResourceSetMetadataEvent.type, this.forwardEvent);
    }

    this.logger?.info(`[${Server.name}] stopped server`, {
      labels: {
        component_name: 'server',
      },
      metadata: {
        server_address: `http://localhost:${this.port}`,
        server_port: `${this.port}`,
      },
    });

    return this;
  };
}
