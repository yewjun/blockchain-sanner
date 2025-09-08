import { VaultService } from 'src/vault/vault.service';
import { RedisService } from './redis.service';

export const redisClientProvider = {
  provide: 'redisService',
  useFactory: async (vaultService: VaultService) => {
    return new RedisService(vaultService);
  },
  inject: ['vaultService'],
};
