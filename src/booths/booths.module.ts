import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { TicketsModule } from '../tickets/tickets.module';
import { BoothsController } from './booths.controller';
import { BoothsService } from './booths.service';

@Module({ imports: [AuthModule, TicketsModule], controllers: [BoothsController], providers: [BoothsService] })
export class BoothsModule {}
