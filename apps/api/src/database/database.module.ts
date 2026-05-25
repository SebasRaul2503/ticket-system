import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { join } from 'node:path';
import { AppConfigModule } from '../config/app-config.module';
import { AppConfigService } from '../config/app-config.service';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      imports: [AppConfigModule],
      inject: [AppConfigService],
      useFactory: (config: AppConfigService) => ({
        type: 'postgres',
        ...config.postgres,
        autoLoadEntities: true,
        synchronize: false,
        migrationsRun: false,
        logging: config.postgres.logging,
        migrations: [join(__dirname, 'migrations', '*.{ts,js}')],
        namingStrategy: undefined,
      }),
    }),
  ],
})
export class DatabaseModule {}
