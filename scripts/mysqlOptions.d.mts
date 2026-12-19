export function isPrivateDatabaseHost(hostname: string): boolean;
export function mysqlOptions(
  url: string,
  env?: Record<string, string | undefined>,
): { uri: string; allowPublicKeyRetrieval?: boolean };
