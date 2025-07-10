import { describe, expect, test } from 'bun:test';
import { InvalidCredentialsError, MissingCredentialsError } from '@sqlite-engine/sdk';
import { StaticAuth } from '@sqlite-engine/static-auth';
import { serve, sleep } from 'bun';
import getPort from 'get-port';
import {
  WebSocketClient,
  type WebSocketClientConnectionMetadata,
  WebSocketServer,
} from '@/index';
import { ARTIFICIAL_DELAY } from './lib/utils.ts';

interface ClientSampleMessage {
  id: string;
}

interface ServerSampleMessage {
  id: string;
}

describe('connection', () => {
  test('connect to server', async () => {
    const port = await getPort();

    const wsServer = new WebSocketServer<ServerSampleMessage, ClientSampleMessage>();

    const server = serve<WebSocketClientConnectionMetadata, Record<string, never>>({
      port,
      fetch: (req, server) => {
        server.upgrade(req, {
          data: {
            id: crypto.randomUUID(),
          },
        });
      },
      websocket: {
        sendPings: true,
        open: wsServer.onOpen,
        message: wsServer.onMessage,
        close: wsServer.onClose,
      },
    });

    const wsClient = new WebSocketClient({
      url: `ws://localhost:${port}`,
    });

    const events: Array<unknown> = [];
    wsClient.on('internal:handshake', (event) => events.push(event));

    // Test ------------------------------------------------------------------

    // 1. Connect to the Server.
    await wsClient.connect();

    // Assert that a handshake has taken place.
    expect(events.shift()).toEqual({
      id: expect.any(String),
      pingInterval: 5000,
      pongThreshold: 1000,
      serverName: expect.any(String),
      ts: expect.any(Number),
      error: null,
    });

    // 2. Close the connection.
    await wsClient.close();

    // Assert that no other events have been emitted.
    expect(events.length).toBe(0);

    // 3. Connect to the Server again.
    await wsClient.connect();

    // Assert that a handshake has taken place.
    expect(events.shift()).toEqual({
      id: expect.any(String),
      pingInterval: 5000,
      pongThreshold: 1000,
      serverName: expect.any(String),
      ts: expect.any(Number),
      error: null,
    });

    // 4. Connect to the Server while already connected.
    await wsClient.connect();

    // Assert that no other events have been emitted.
    expect(events.length).toBe(0);

    server.stop(true);
  });

  test('automatic reconnection', async () => {
    const port = await getPort();

    const wsServer = new WebSocketServer<ServerSampleMessage, ClientSampleMessage>();

    let server = serve<WebSocketClientConnectionMetadata, Record<string, never>>({
      port,
      fetch: (req, server) => {
        server.upgrade(req, {
          data: {
            id: crypto.randomUUID(),
          },
        });
      },
      websocket: {
        sendPings: true,
        open: wsServer.onOpen,
        message: wsServer.onMessage,
        close: wsServer.onClose,
      },
    });

    const wsClient = new WebSocketClient({
      url: `ws://localhost:${port}`,
    });

    const connectionEvents: Array<'open' | 'close'> = [];
    wsClient.on('internal:open', () => connectionEvents.push('open'));
    wsClient.on('internal:close', () => connectionEvents.push('close'));

    const handshakeEvents: Array<unknown> = [];
    wsClient.on('internal:handshake', (event) => handshakeEvents.push(event));

    // Test ------------------------------------------------------------------

    // 1. Connect to the Server.
    await wsClient.connect();

    // Assert that the connection has been opened.
    expect(connectionEvents.shift()).toBe('open');

    // Assert that a handshake has taken place.
    expect(handshakeEvents.shift()).toEqual({
      id: expect.any(String),
      pingInterval: 5000,
      pongThreshold: 1000,
      serverName: expect.any(String),
      ts: expect.any(Number),
      error: null,
    });

    // 2. Stop the Server.
    server.stop(true);

    await sleep(ARTIFICIAL_DELAY);

    // Assert that the connection has been closed.
    expect(connectionEvents.shift()).toBe('close');

    // 3. Start the Server again.
    server = serve<WebSocketClientConnectionMetadata, Record<string, never>>({
      port,
      fetch: (req, server) => {
        server.upgrade(req, {
          data: {
            id: crypto.randomUUID(),
          },
        });
      },
      websocket: {
        sendPings: true,
        open: wsServer.onOpen,
        message: wsServer.onMessage,
        close: wsServer.onClose,
      },
    });

    // Wait for the exponential backoff to take effect.
    await sleep(100);

    // Assert that the connection has been opened.
    expect(connectionEvents.shift()).toBe('open');

    // Assert that a handshake has taken place.
    expect(handshakeEvents.shift()).toEqual({
      id: expect.any(String),
      pingInterval: 5000,
      pongThreshold: 1000,
      serverName: expect.any(String),
      ts: expect.any(Number),
      error: null,
    });

    server.stop(true);
  });

  test('rejected handshake (invalid credentials)', async () => {
    const port = await getPort();

    const wsServer = new WebSocketServer<ServerSampleMessage, ClientSampleMessage>({
      auth: new StaticAuth(['super-secret']),
    });

    const server = serve<WebSocketClientConnectionMetadata, Record<string, never>>({
      port,
      fetch: (req, server) => {
        server.upgrade(req, {
          data: {
            id: crypto.randomUUID(),
          },
        });
      },
      websocket: {
        sendPings: true,
        open: wsServer.onOpen,
        message: wsServer.onMessage,
        close: wsServer.onClose,
      },
    });

    const wsClient = new WebSocketClient({
      url: `ws://localhost:${port}`,
      token: 'invalid',
    });

    // Test ------------------------------------------------------------------

    // Assert that `connect` rejects with a `InvalidCredentialsError`.
    expect(wsClient.connect()).rejects.toThrow(InvalidCredentialsError);

    // Assert that the connection has been closed.
    expect(wsClient.state).toBe('disconnected');

    // Assert that no reference is kept for the connection.
    expect(wsServer.clients.size).toEqual(0);

    server.stop();
  });

  test('rejected handshake (missing credentials)', async () => {
    const port = await getPort();

    const wsServer = new WebSocketServer<ServerSampleMessage, ClientSampleMessage>({
      auth: new StaticAuth(['super-secret']),
    });

    const server = serve<WebSocketClientConnectionMetadata, Record<string, never>>({
      port,
      fetch: (req, server) => {
        server.upgrade(req, {
          data: {
            id: crypto.randomUUID(),
          },
        });
      },
      websocket: {
        sendPings: true,
        open: wsServer.onOpen,
        message: wsServer.onMessage,
        close: wsServer.onClose,
      },
    });

    const wsClient = new WebSocketClient({
      url: `ws://localhost:${port}`,
      token: null,
    });

    // Test ------------------------------------------------------------------

    // Assert that `connect` rejects with a `MissingCredentialsError`.
    expect(wsClient.connect()).rejects.toThrow(MissingCredentialsError);

    // Assert that the connection has been closed.
    expect(wsClient.state).toBe('disconnected');

    // Assert that no reference is kept for the connection.
    expect(wsServer.clients.size).toEqual(0);

    server.stop();
  });
});
