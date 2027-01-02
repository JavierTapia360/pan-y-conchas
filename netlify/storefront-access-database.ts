import { adminDatabase, adminTransaction } from './admin-database';
import {
  attemptKey,
  type AccessState,
  type AccessStore,
} from './storefront-access';

export const databaseAccessStore: AccessStore = {
  async read() {
    const result = await adminDatabase().query<AccessState>(`
      select version, code_hash as "codeHash", session_key as "sessionKey", updated_at::text as "updatedAt"
      from cuates_commerce.storefront_access where slot=1`);
    return result.rows[0] ?? null;
  },
  async takeAttempt(version, ip) {
    return adminTransaction(async (client) => {
      async function take(scope: string, limit: number, seconds: number) {
        const result = await client.query<{ attempts: number }>(
          `
          insert into cuates_commerce.storefront_access_limits as buckets (bucket_key, attempts, expires_at)
            values ($1,1,now()+make_interval(secs=>$2))
          on conflict (bucket_key) do update set
            attempts=case when buckets.expires_at <= now() then 1 else least(buckets.attempts+1,$3::integer+1) end,
            expires_at=case when buckets.expires_at <= now() then excluded.expires_at else buckets.expires_at end
          returning attempts`,
          [attemptKey(version, scope), seconds, limit],
        );
        return result.rows[0].attempts <= limit;
      }
      if (!(await take(`ip:${ip}`, 8, 900))) return false;
      return take('global', 60, 900);
    });
  },
  async replace(next, previous, actor) {
    return adminTransaction(async (client) => {
      const params = [next.version, next.codeHash, next.sessionKey, actor];
      const write =
        previous === null
          ? await client.query(
              `insert into cuates_commerce.storefront_access
            (slot,version,code_hash,session_key,updated_by) values (1,$1,$2,$3,$4)
            on conflict (slot) do nothing`,
              params,
            )
          : await client.query(
              `update cuates_commerce.storefront_access set
            version=$1,code_hash=$2,session_key=$3,updated_by=$4,updated_at=now()
            where slot=1 and version=$5`,
              [...params, previous],
            );
      return write.rowCount === 1;
    });
  },
};
