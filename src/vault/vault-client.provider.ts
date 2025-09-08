import { VaultService } from './vault.service';

export const vaultClientProvider = {
  provide: 'vaultService',
  useFactory: async () => {
    const vaultClient = new VaultService();
    await vaultClient.init();
    return vaultClient;
  },
};
