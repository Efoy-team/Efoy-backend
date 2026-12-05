import { Reflector } from '@nestjs/core';
import { IS_PUBLIC_KEY } from '../../common/decorators/public.decorator';
import { AuthController } from './auth.controller';

describe('AuthController', () => {
  const authService = { register: jest.fn(), login: jest.fn() };
  let controller: AuthController;

  beforeEach(() => {
    jest.clearAllMocks();
    controller = new AuthController(authService as never);
  });

  it('passes the register body to the service and returns its result', async () => {
    const dto = {
      email: 'a@test.com',
      password: 'Secret123',
      fullName: 'Abel T',
      role: 'PATIENT',
    };
    authService.register.mockResolvedValue({ accessToken: 't' });

    await expect(controller.register(dto as never)).resolves.toEqual({
      accessToken: 't',
    });
    expect(authService.register).toHaveBeenCalledWith(dto);
  });

  it('passes the login body to the service and returns its result', async () => {
    const dto = { email: 'a@test.com', password: 'Secret123' };
    authService.login.mockResolvedValue({ accessToken: 't' });

    await expect(controller.login(dto)).resolves.toEqual({ accessToken: 't' });
    expect(authService.login).toHaveBeenCalledWith(dto);
  });

  it.each(['register', 'login'] as const)(
    '%s is marked @Public so the global guard lets it through',
    (method) => {
      const isPublic = new Reflector().get<boolean>(
        IS_PUBLIC_KEY,
        AuthController.prototype[method],
      );
      expect(isPublic).toBe(true);
    },
  );
});
