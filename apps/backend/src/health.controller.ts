import { MikroORM } from '@mikro-orm/core';
import {
  Controller,
  Get,
  ServiceUnavailableException,
  Version,
  VERSION_NEUTRAL,
} from '@nestjs/common';
import {
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
} from '@nestjs/swagger';

@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(private readonly orm: MikroORM) {}

  @Get()
  @Version(VERSION_NEUTRAL)
  @ApiOperation({ summary: 'Health check' })
  @ApiOkResponse({ description: 'The API and database are available.' })
  @ApiServiceUnavailableResponse({ description: 'The database is unavailable.' })
  async getHealth(): Promise<{ status: 'ok' }> {
    const connection = await this.orm.checkConnection();
    if (!connection.ok) {
      throw new ServiceUnavailableException();
    }

    return { status: 'ok' };
  }
}
