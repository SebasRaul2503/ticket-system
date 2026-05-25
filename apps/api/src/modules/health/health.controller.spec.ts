import { Test, TestingModule } from '@nestjs/testing';
import { getDataSourceToken } from '@nestjs/typeorm';
import { HealthController } from './health.controller';

describe('HealthController', () => {
  let controller: HealthController;
  const dataSource = { query: jest.fn() };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [{ provide: getDataSourceToken(), useValue: dataSource }],
    }).compile();
    controller = module.get(HealthController);
    dataSource.query.mockReset();
  });

  it('liveness returns alive', () => {
    expect(controller.live()).toEqual({ status: 'alive' });
  });

  it('check returns ok with uptime', () => {
    const result = controller.check();
    expect(result.status).toBe('ok');
    expect(typeof result.uptime).toBe('number');
    expect(typeof result.timestamp).toBe('string');
  });

  it('readiness returns ready when db query succeeds', async () => {
    dataSource.query.mockResolvedValueOnce([{ '?column?': 1 }]);
    const result = await controller.ready();
    expect(result.status).toBe('ready');
    expect(result.checks.database).toBe('ok');
  });

  it('readiness returns not-ready when db query fails', async () => {
    dataSource.query.mockRejectedValueOnce(new Error('boom'));
    const result = await controller.ready();
    expect(result.status).toBe('not-ready');
    expect(result.checks.database).toContain('error');
  });
});
