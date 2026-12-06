import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import { Prisma } from '@prisma/client';
import { STATUS_CODES } from 'node:http';

export interface ErrorBody {
  statusCode: number;
  message: string | string[];
  error: string;
}

/**
 * Every error leaves the API in one shape: { statusCode, message, error }.
 * Known database errors become proper 4xx responses, and anything unexpected
 * becomes a generic 500 so internals never reach the client.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  constructor(private readonly httpAdapterHost: HttpAdapterHost) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const { httpAdapter } = this.httpAdapterHost;
    const response = host.switchToHttp().getResponse<unknown>();

    const body = this.toBody(exception);
    if (body.statusCode >= 500) {
      this.logger.error(
        exception instanceof Error ? (exception.stack ?? exception.message) : String(exception),
      );
    }
    httpAdapter.reply(response, body, body.statusCode);
  }

  private toBody(exception: unknown): ErrorBody {
    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const res = exception.getResponse();
      const fields = typeof res === 'object' ? (res as Partial<ErrorBody>) : {};
      return {
        statusCode: status,
        message:
          typeof res === 'string' ? res : (fields.message ?? exception.message),
        error: fields.error ?? STATUS_CODES[status] ?? 'Error',
      };
    }

    if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      switch (exception.code) {
        case 'P2002':
          return this.build(HttpStatus.CONFLICT, 'A record with these values already exists');
        case 'P2025':
          return this.build(HttpStatus.NOT_FOUND, 'Record not found');
        case 'P2003':
          return this.build(HttpStatus.BAD_REQUEST, 'Invalid reference to a related record');
      }
    }

    return this.build(HttpStatus.INTERNAL_SERVER_ERROR, 'Internal server error');
  }

  private build(statusCode: number, message: string): ErrorBody {
    return { statusCode, message, error: STATUS_CODES[statusCode] ?? 'Error' };
  }
}
