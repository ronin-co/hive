import type {
  ClientEnvelopeMessage,
  SerializedClientEnvelopeMessage,
} from '@/lib/client/lib/messages/lib/envelope';
import type {
  HandshakeRequestMessage,
  SerializedHandshakeRequestMessage,
} from '@/lib/client/lib/messages/lib/handshake';
import type {
  JoinRequestMessage,
  SerializedJoinRequestMessage,
} from '@/lib/client/lib/messages/lib/join';
import type {
  LeaveMessage,
  SerializedLeaveMessage,
} from '@/lib/client/lib/messages/lib/leave';
import type {
  PongMessage,
  SerializedPongMessage,
} from '@/lib/client/lib/messages/lib/pong';

export * from '@/lib/client/lib/messages/lib/envelope';
export * from '@/lib/client/lib/messages/lib/handshake';
export * from '@/lib/client/lib/messages/lib/join';
export * from '@/lib/client/lib/messages/lib/leave';
export * from '@/lib/client/lib/messages/lib/pong';

export type ClientMessage<T> =
  | ClientEnvelopeMessage<T>
  | HandshakeRequestMessage
  | JoinRequestMessage
  | LeaveMessage
  | PongMessage;

export type SerializedClientMessage<T> =
  | SerializedClientEnvelopeMessage<T>
  | SerializedHandshakeRequestMessage
  | SerializedJoinRequestMessage
  | SerializedLeaveMessage
  | SerializedPongMessage;
