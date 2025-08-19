import type { AppLoadContext } from 'react-router';

let context: AppLoadContext | null = null;

const initDevContext = async (): Promise<AppLoadContext> => {
  if (context) return context;

  const { hive, server } = await import('../../dev-instance');

  context = {
    storage: hive.storage,
    logger: hive.logger,
    auth: null,
    onError: hive.onError,
    server,
  } satisfies AppLoadContext;

  return context;
};

export const getContext = async (context?: AppLoadContext | null | undefined) => {
  return context && Object.keys(context).length > 0 ? context : initDevContext();
};
