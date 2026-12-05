import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { LoginDto } from './login.dto';
import { RegisterDto } from './register.dto';

// Same options as the global ValidationPipe in main.ts.
async function check<T extends object>(cls: new () => T, payload: object) {
  const dto = plainToInstance(cls, payload);
  const errors = await validate(dto, {
    whitelist: true,
    forbidNonWhitelisted: true,
  });
  return { dto, failedFields: errors.map((e) => e.property) };
}

describe('RegisterDto', () => {
  const valid = {
    email: 'abel@example.com',
    password: 'Secret123',
    fullName: 'Abel T',
    role: 'PATIENT',
  };

  it('accepts a valid patient registration', async () => {
    expect((await check(RegisterDto, valid)).failedFields).toEqual([]);
  });

  it('accepts a therapist registration', async () => {
    const result = await check(RegisterDto, { ...valid, role: 'THERAPIST' });
    expect(result.failedFields).toEqual([]);
  });

  it('trims and lower-cases the email', async () => {
    const { dto, failedFields } = await check(RegisterDto, {
      ...valid,
      email: '  Abel@Example.COM ',
    });
    expect(failedFields).toEqual([]);
    expect(dto.email).toBe('abel@example.com');
  });

  it('rejects self-registration as ADMIN', async () => {
    const { failedFields } = await check(RegisterDto, {
      ...valid,
      role: 'ADMIN',
    });
    expect(failedFields).toContain('role');
  });

  it('rejects an unknown role', async () => {
    const { failedFields } = await check(RegisterDto, {
      ...valid,
      role: 'DOCTOR',
    });
    expect(failedFields).toContain('role');
  });

  it.each([
    ['too short', 'Ab1'],
    ['no number', 'OnlyLetters'],
    ['no letter', '12345678'],
    ['over 128 characters', 'a1'.repeat(65)],
  ])('rejects a password that is %s', async (_label, password) => {
    const { failedFields } = await check(RegisterDto, { ...valid, password });
    expect(failedFields).toContain('password');
  });

  it('rejects an invalid email', async () => {
    const { failedFields } = await check(RegisterDto, {
      ...valid,
      email: 'not-an-email',
    });
    expect(failedFields).toContain('email');
  });

  it('rejects an empty full name', async () => {
    const { failedFields } = await check(RegisterDto, {
      ...valid,
      fullName: '',
    });
    expect(failedFields).toContain('fullName');
  });

  it('rejects properties that are not part of the DTO', async () => {
    const { failedFields } = await check(RegisterDto, {
      ...valid,
      status: 'ACTIVE',
    });
    expect(failedFields).toContain('status');
  });

  it('rejects a request with required fields missing', async () => {
    const { failedFields } = await check(RegisterDto, {});
    expect(failedFields).toEqual(
      expect.arrayContaining(['email', 'password', 'fullName', 'role']),
    );
  });
});

describe('LoginDto', () => {
  it('accepts valid credentials and normalizes the email', async () => {
    const { dto, failedFields } = await check(LoginDto, {
      email: ' Abel@Example.com ',
      password: 'anything',
    });
    expect(failedFields).toEqual([]);
    expect(dto.email).toBe('abel@example.com');
  });

  it('rejects an empty password', async () => {
    const { failedFields } = await check(LoginDto, {
      email: 'abel@example.com',
      password: '',
    });
    expect(failedFields).toContain('password');
  });

  it('rejects an invalid email', async () => {
    const { failedFields } = await check(LoginDto, {
      email: 'nope',
      password: 'x',
    });
    expect(failedFields).toContain('email');
  });
});
