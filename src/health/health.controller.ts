import { Controller, Get } from '@nestjs/common';

@Controller('health')
export class HealthController {
  @Get()
  check() {
    return {
      status: 'ok',
      service: 'freddie-briefing-agent',
      timestamp: new Date().toISOString(),
    };
  }
}
