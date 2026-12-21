import {
  DEMO_ACCOUNT,
  loadSession,
  loginWithPassword,
  registerAccount,
} from '../src/services/auth';

describe('auth', () => {
  test('logs in the hardcoded demo user', async () => {
    await expect(loginWithPassword(DEMO_ACCOUNT.email, DEMO_ACCOUNT.password)).resolves.toEqual({
      nombre: 'ANA',
      apellido: 'PEREZ',
      telefono: '11111111',
      email: 'demo@gyd.com',
      empresa: 'GYD',
    });
    await expect(loadSession()).resolves.toMatchObject({ email: 'demo@gyd.com' });
  });

  test('rejects a wrong password', async () => {
    await expect(loginWithPassword(DEMO_ACCOUNT.email, 'nope')).resolves.toBeNull();
  });

  test('registers a local account and logs that user in', async () => {
    const result = await registerAccount({
      nombre: 'Juan',
      apellido: 'Gomez',
      telefono: '123',
      email: 'Juan@Mail.com',
      empresa: '',
      password: 'secret1',
    });

    expect(result).toEqual({
      ok: true,
      user: {
        nombre: 'JUAN',
        apellido: 'GOMEZ',
        telefono: '123',
        email: 'juan@mail.com',
        empresa: '',
      },
    });
    await expect(loginWithPassword('juan@mail.com', 'secret1')).resolves.toMatchObject({
      email: 'juan@mail.com',
    });
  });

  test('does not allow registering the demo email twice', async () => {
    await expect(
      registerAccount({
        ...DEMO_ACCOUNT,
        password: 'other',
      }),
    ).resolves.toEqual({ ok: false, reason: 'exists' });
  });
});
