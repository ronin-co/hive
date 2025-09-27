import type {
  ClientEnvelopeMessage,
  SerializedClientEnvelopeMessage,
} from '@/client/lib/messages/lib/envelope';
import type {
  HandshakeRequestMessage,
  SerializedHandshakeRequestMessage,
} from '@/client/lib/messages/lib/handshake';
import type {
  JoinRequestMessage,
  SerializedJoinRequestMessage,
} from '@/client/lib/messages/lib/join';
import type {
  LeaveRequestMessage,
  SerializedLeaveRequestMessage,
} from '@/client/lib/messages/lib/leave';
import type { PongMessage, SerializedPongMessage } from '@/client/lib/messages/lib/pong';

export * from '@/client/lib/messages/lib/envelope';
export * from '@/client/lib/messages/lib/handshake';
export * from '@/client/lib/messages/lib/join';
export * from '@/client/lib/messages/lib/leave';
export * from '@/client/lib/messages/lib/pong';

export type ClientMessage<T> =
  | ClientEnvelopeMessage<T>
  | HandshakeRequestMessage
  | JoinRequestMessage
  | LeaveRequestMessage
  | PongMessage;

export type SerializedClientMessage<T> =
  | SerializedClientEnvelopeMessage<T>
  | SerializedHandshakeRequestMessage
  | SerializedJoinRequestMessage
  | SerializedLeaveRequestMessage
  | SerializedPongMessage;
