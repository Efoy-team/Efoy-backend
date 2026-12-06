import {
  ArgumentsHost,
  BadRequestException,
  ForbiddenException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AllExceptionsFilter } from './all-exceptions.filter';

describe('AllExceptionsFilter', () => {
  const reply = jest.fn();
  const response = {};
  const host = {
    switchToHttp: () => ({ getResponse: () => response }),
  } as unknown as ArgumentsHost;
  const filter = new AllExceptionsFilter({ httpAdapter: { reply } } as never);

  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  });

  const lastBody = () => reply.mock.calls[0][1];
  const lastStatus = () => reply.mock.calls[0][2];

  it('keeps the standard shape for HTTP exceptions', () => {
    filter.catch(new ForbiddenException('You do not have access'), host);
    expect(lastStatus()).toBe(403);
    expect(lastBody()).toEqual({
      statusCode: 403,
      message: 'You do not have access',
      error: 'Forbidden',
    });
  });

  it('passes validation message lists through unchanged', () => {
    filter.catch(new BadRequestException(['email must be an email', 'password is too short']), host);
    expect(lastStatus()).toBe(400);
    expect(lastBody().message).toEqual(['email must be an email', 'password is too short']);
  });

  it('handles an HTTP exception thrown with a plain string', () => {
    filter.catch(new NotFoundException('Therapist not found'), host);
    expect(lastBody()).toMatchObject({ statusCode: 404, message: 'Therapist not found' });
  });

  const prismaError = (code: string) =>
    new Prisma.PrismaClientKnownRequestError('db failure', { code, clientVersion: 'test' });

  it.each([
    ['P2002', 409],
    ['P2025', 404],
    ['P2003', 400],
  ])('maps Prisma %s to %i', (code, status) => {
    filter.catch(prismaError(code), host);
    expect(lastStatus()).toBe(status);
  });

  it('does not leak database details', () => {
    filter.catch(prismaError('P2002'), host);
    expect(JSON.stringify(lastBody())).not.toContain('db failure');
  });

  it('turns unknown Prisma errors into a generic 500', () => {
    filter.catch(prismaError('P9999'), host);
    expect(lastStatus()).toBe(500);
    expect(lastBody().message).toBe('Internal server error');
  });

  it('turns unexpected errors into a generic 500 and logs them', () => {
    filter.catch(new Error('secret connection string leaked'), host);
    expect(lastStatus()).toBe(500);
    expect(JSON.stringify(lastBody())).not.toContain('secret');
    expect(Logger.prototype.error).toHaveBeenCalled();
  });

  it('writes the response through the HTTP adapter', () => {
    filter.catch(new Error('boom'), host);
    expect(reply.mock.calls[0][0]).toBe(response);
  });
});
