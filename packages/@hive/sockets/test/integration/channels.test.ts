import { describe, expect, test } from 'bun:test';
import { serve, sleep } from 'bun';
import getPort from 'get-port';
import {
  WebSocketClient,
  type WebSocketClientConnectionMetadata,
  WebSocketServer,
} from '@/index';
import { Client } from '@/server/lib/client';
import { ARTIFICIAL_DELAY } from './lib/utils.ts';

interface ClientSampleMessage {
  id: string;
}

interface ServerSampleMessage {
  id: string;
}

describe('channels', () => {
  test('join and leave channel', async () => {
    const port = await getPort();

    const wsServer = new WebSocketServer<ServerSampleMessage, ClientSampleMessage>();

    const server = serve<WebSocketClientConnectionMetadata>({
      port,
      fetch: (req, server) => {
        server.upgrade(req, {
          data: {
            id: crypto.randomUUID(),
            name: null,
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
    wsClient.on('join', (event) => events.push(event));
    wsClient.on('leave', (event) => events.push(event));

    await wsClient.connect();

    // Test ------------------------------------------------------------------

    // 1. Join a channel.
    await wsClient.join('test');

    // Assert that the client has joined the channel.
    expect(events.shift()).toEqual('test');

    // 2. Join the same channel again.
    await wsClient.join('test');

    // Assert that no other events have been emitted.
    expect(events.length).toBe(0);

    // 3. Leave the channel.
    await wsClient.leave('test');

    // Assert that the client has left the channel.
    expect(events.shift()).toEqual('test');

    // 4. Leave the channel again.
    await wsClient.leave('test');

    // Assert that no other events have been emitted.
    expect(events.length).toBe(0);

    server.stop(true);
  });

  test('send and receive messages', async () => {
    const port = await getPort();

    const wsServer = new WebSocketServer<ServerSampleMessage, ClientSampleMessage>();

    const server = serve<WebSocketClientConnectionMetadata>({
      port,
      fetch: (req, server) => {
        server.upgrade(req, {
          data: {
            id: crypto.randomUUID(),
            name: null,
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

    const wsClient = new WebSocketClient<ClientSampleMessage, ServerSampleMessage>({
      url: `ws://localhost:${port}`,
    });

    await wsClient.connect();

    const clientEvents: Array<{
      channel: string | null;
      payload: ServerSampleMessage;
    }> = [];

    wsClient.on('message', (event) => clientEvents.push(event));

    const serverEvents: Array<{
      client: Client<ServerSampleMessage, ClientSampleMessage>;
      channel: string | null;
      payload: ClientSampleMessage;
    }> = [];

    wsServer.on('message', (event) => serverEvents.push(event));

    const clientChannel = await wsClient.join('test');

    const clientChannelEvents: Array<ClientSampleMessage> = [];

    clientChannel.on('message', (msg) => clientChannelEvents.push(msg));

    const serverChannel = wsServer.channels.get('test')!;

    const serverChannelEvents: Array<{
      client: Client<ServerSampleMessage, ClientSampleMessage>;
      payload: ClientSampleMessage;
    }> = [];

    serverChannel.on('message', (event) => serverChannelEvents.push(event));

    // Test ------------------------------------------------------------------

    const payload = { id: crypto.randomUUID() };

    // 1. Send a Message from Client to Server.
    clientChannel.send(payload);

    await sleep(ARTIFICIAL_DELAY);

    // Assert that the Message was by the Server.
    expect(serverEvents.shift()).toEqual({
      client: expect.any(Client),
      channel: 'test',
      payload,
    });

    // Assert that the Message was received through the Channel.
    expect(serverChannelEvents.shift()).toEqual({
      client: expect.any(Client),
      payload,
    });

    // 2. Send a Message from Server to Client.
    serverChannel.send(payload);

    await sleep(ARTIFICIAL_DELAY);

    // Assert that the Message was received by the Client.
    expect(clientEvents.shift()).toEqual({
      channel: 'test',
      payload,
    });

    // Assert that the Message was received through the Channel.
    expect(clientChannelEvents.shift()).toEqual(payload);

    server.stop(true);
  });
});
