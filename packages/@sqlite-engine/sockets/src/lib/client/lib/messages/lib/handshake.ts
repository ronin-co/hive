import type { Selector } from '@sqlite-engine/sdk';
import { Message, type MessageInput, type SerializedMessage } from '@/lib/message';

export interface HandshakeRequestMessageInput extends MessageInput {
  /**
   * Name the `WebSocketClient` identifies itself with.
   */
  name: string;

  /**
   * Scope that access is being requested for.
   */
  scope?: Array<Selector['key']> | null | undefined;

  /**
   * Token to use for authentication.
   */
  token?: string | null | undefined;
}

export interface SerializedHandshakeRequestMessage extends SerializedMessage {
  /**
   * Type of the Message.
   */
  type: typeof HandshakeRequestMessage.type;

  /**
   * Name the `WebSocketClient` identifies itself with.
   */
  name: string;

  /**
   * Scope that access is being requested for.
   */
  scope: Array<Selector['key']> | null;

  /**
   * Token to use for authentication.
   */
  token: string | null;
}

export class HandshakeRequestMessage extends Message {
  /**
   * Type of the Message.
   */
  public static readonly type = 'handshake:req';

  /**
   * Name the `WebSocketClient` identifies itself with.
   */
  public readonly name: string;

  /**
   * Scope that access is being requested for.
   */
  public readonly scope: Array<Selector['key']> | null;

  /**
   * Token to use for authentication.
   */
  public readonly token: string | null;

  constructor(config: HandshakeRequestMessageInput) {
    super(config);

    this.name = config.name;
    this.scope = config.scope ?? null;
    this.token = config.token ?? null;
  }

  public toJSON(): SerializedHandshakeRequestMessage {
    return {
      id: this.id,
      ts: this.ts,
      type: HandshakeRequestMessage.type,
      name: this.name,
      scope: this.scope,
      token: this.token,
    };
  }
}
