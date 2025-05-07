import type {
  SerializedServerEnvelopeMessage,
  ServerEnvelopeMessage,
} from '@/lib/server/lib/messages/lib/envelope';
import type {
  HandshakeResponseMessage,
  SerializedHandshakeResponseMessage,
} from '@/lib/server/lib/messages/lib/handshake';
import type {
  JoinResponseMessage,
  SerializedJoinResponseMessage,
} from '@/lib/server/lib/messages/lib/join';
import type {
  PingMessage,
  SerializedPingMessage,
} from '@/lib/server/lib/messages/lib/ping';

export * from '@/lib/server/lib/messages/lib/envelope';
export * from '@/lib/server/lib/messages/lib/handshake';
export * from '@/lib/server/lib/messages/lib/join';
export * from '@/lib/server/lib/messages/lib/ping';

export type ServerMessage<T> =
  | ServerEnvelopeMessage<T>
  | HandshakeResponseMessage
  | JoinResponseMessage
  | PingMessage;

export type SerializedServerMessage<T> =
  | SerializedServerEnvelopeMessage<T>
  | SerializedHandshakeResponseMessage
  | SerializedJoinResponseMessage
  | SerializedPingMessage;
