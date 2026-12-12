import { PrismaService } from './prisma.service';

describe('PrismaService', () => {
  it('reports healthy when SELECT 1 succeeds', async () => {
    const service = new PrismaService();
    jest.spyOn(service, '$queryRaw').mockResolvedValue([{ '?column?': 1 }] as never);
    await expect(service.isHealthy()).resolves.toBe(true);
  });

  it('reports unhealthy when the database is unreachable', async () => {
    const service = new PrismaService();
    jest.spyOn(service, '$queryRaw').mockRejectedValue(new Error('connection refused'));
    await expect(service.isHealthy()).resolves.toBe(false);
  });

  it('connects on module init and disconnects on module destroy', async () => {
    const service = new PrismaService();
    const connect = jest.spyOn(service, '$connect').mockResolvedValue();
    const disconnect = jest.spyOn(service, '$disconnect').mockResolvedValue();
    await service.onModuleInit();
    await service.onModuleDestroy();
    expect(connect).toHaveBeenCalledTimes(1);
    expect(disconnect).toHaveBeenCalledTimes(1);
  });
});
