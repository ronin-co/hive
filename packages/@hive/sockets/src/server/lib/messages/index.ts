import type {
  SerializedServerEnvelopeMessage,
  ServerEnvelopeMessage,
} from '@/server/lib/messages/lib/envelope';
import type {
  HandshakeResponseMessage,
  SerializedHandshakeResponseMessage,
} from '@/server/lib/messages/lib/handshake';
import type {
  JoinResponseMessage,
  SerializedJoinResponseMessage,
} from '@/server/lib/messages/lib/join';
import type {
  LeaveResponseMessage,
  SerializedLeaveResponseMessage,
} from '@/server/lib/messages/lib/leave';
import type { PingMessage, SerializedPingMessage } from '@/server/lib/messages/lib/ping';

export * from '@/server/lib/messages/lib/envelope';
export * from '@/server/lib/messages/lib/handshake';
export * from '@/server/lib/messages/lib/join';
export * from '@/server/lib/messages/lib/leave';
export * from '@/server/lib/messages/lib/ping';

export type ServerMessage<T> =
  | ServerEnvelopeMessage<T>
  | HandshakeResponseMessage
  | JoinResponseMessage
  | LeaveResponseMessage
  | PingMessage;

export type SerializedServerMessage<T> =
  | SerializedServerEnvelopeMessage<T>
  | SerializedHandshakeResponseMessage
  | SerializedJoinResponseMessage
  | SerializedLeaveResponseMessage
  | SerializedPingMessage;
