import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { pageParams, toPaginated } from './paginated-response';
import { PaginationQueryDto } from './pagination-query.dto';

async function check(query: object) {
  const dto = plainToInstance(PaginationQueryDto, query);
  const errors = await validate(dto);
  return { dto, failedFields: errors.map((e) => e.property) };
}

describe('PaginationQueryDto', () => {
  it('accepts an empty query', async () => {
    expect((await check({})).failedFields).toEqual([]);
  });

  it('turns query-string numbers into numbers', async () => {
    const { dto, failedFields } = await check({ page: '2', limit: '50' });
    expect(failedFields).toEqual([]);
    expect(dto).toMatchObject({ page: 2, limit: 50 });
  });

  it.each([
    [{ page: '0' }, 'page'],
    [{ page: 'abc' }, 'page'],
    [{ limit: '0' }, 'limit'],
    [{ limit: '101' }, 'limit'],
    [{ limit: '1.5' }, 'limit'],
  ])('rejects %j', async (query, field) => {
    expect((await check(query)).failedFields).toContain(field);
  });
});

describe('pageParams', () => {
  it('applies the defaults', () => {
    expect(pageParams({})).toEqual({ page: 1, limit: 20, skip: 0, take: 20 });
  });

  it('computes skip from page and limit', () => {
    expect(pageParams({ page: 3, limit: 10 })).toEqual({
      page: 3,
      limit: 10,
      skip: 20,
      take: 10,
    });
  });
});

describe('toPaginated', () => {
  it('returns the standard list shape', () => {
    expect(toPaginated(['a', 'b'], 7, 2, 2)).toEqual({
      items: ['a', 'b'],
      page: 2,
      limit: 2,
      total: 7,
    });
  });
});
