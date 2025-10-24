import type { Selector } from '@/selector';
import type {
  ResourceSetContentsEvent,
  ResourceTransactionEvent,
  SerializedResourceSetContentsEvent,
  SerializedResourceTransactionEvent,
  SerializedStorageDeleteEvent,
  StorageDeleteEvent,
} from './events';
import type { Transaction, TransactionResult } from './transaction';

export type Protocol = {
  Handshake: {
    request: {
      token?: string | null | undefined;
    };
  };
  Join: {
    request: {
      token?: string | null | undefined;
      resource: Selector['key'];
    };
  };
  Messages: {
    [StorageDeleteEvent.type]: SerializedStorageDeleteEvent;
    [ResourceTransactionEvent.type]: SerializedResourceTransactionEvent;
    [ResourceSetContentsEvent.type]: SerializedResourceSetContentsEvent;
  };
  Requests: {
    [ResourceTransactionEvent.type]: {
      request: {
        resource: Selector['key'];
        transaction: Transaction;
        trace: string;
      };
      response: {
        resource: Selector['key'];
        results: TransactionResult<[]>;
      };
    };
  };
};
