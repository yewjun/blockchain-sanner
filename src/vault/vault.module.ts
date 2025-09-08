import { Module } from '@nestjs/common';
import { vaultClientProvider } from './vault-client.provider';

@Module({
  providers: [vaultClientProvider],
  exports: [vaultClientProvider],
})
export class VaultModule {}
