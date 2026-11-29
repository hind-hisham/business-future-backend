import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ALL_ENTITIES } from '../entities';

/**
 * الاتصال بـ MySQL. عام (Global): أي خدمة تستطيع حقن Repository لأي كيان
 * عبر @InjectRepository(Entity) دون استيراد TypeOrmModule.forFeature في وحدتها.
 */
@Global()
@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'mysql' as const,
        host: config.get<string>('DB_HOST', 'localhost'),
        port: Number(config.get('DB_PORT', 3306)),
        username: config.get<string>('DB_USER', 'root'),
        password: config.get<string>('DB_PASSWORD', ''),
        database: config.get<string>('DB_NAME', 'business_future'),
        charset: 'utf8mb4', // لدعم العربية والإيموجي
        timezone: 'Z',
        entities: ALL_ENTITIES,
        synchronize: config.get('DB_SYNCHRONIZE', 'true') === 'true',
        logging: config.get('DB_LOGGING', 'false') === 'true',
      }),
    }),
    TypeOrmModule.forFeature(ALL_ENTITIES),
  ],
  exports: [TypeOrmModule],
})
export class DatabaseModule {}
