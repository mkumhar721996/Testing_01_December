import { createRun } from './runs';

const input = { instructions: 'Check checkout', username: 'arc', password: 's3cret' };
const run = { id: 7, key: 'RUN-7', status: 'starting', instructions: 'Check checkout', created_at: '2026-01-01T00:00:00Z' };

function stubFetch(response: Response | Error) {
  const fetchMock = vi.fn().mockImplementation(() =>
    response instanceof Error ? Promise.reject(response) : Promise.resolve(response),
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

afterEach(() => vi.unstubAllGlobals());

describe('createRun', () => {
  it('maps 201 to started and posts JSON without a query string', async () => {
    const fetchMock = stubFetch(new Response(JSON.stringify(run), { status: 201 }));
    const result = await createRun(input);
    expect(result).toEqual({
      kind: 'started',
      run: { id: 7, key: 'RUN-7', status: 'starting', instructions: 'Check checkout', createdAt: run.created_at },
    });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/runs');
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body)).toEqual(input);
  });

  it('maps 503 test_system_unreachable to unreachable', async () => {
    stubFetch(new Response(JSON.stringify({ detail: { code: 'test_system_unreachable' } }), { status: 503 }));
    expect(await createRun(input)).toEqual({ kind: 'unreachable' });
  });

  it('maps other statuses and network errors to failed', async () => {
    stubFetch(new Response('{}', { status: 500 }));
    expect(await createRun(input)).toEqual({ kind: 'failed' });
    stubFetch(new TypeError('network'));
    expect(await createRun(input)).toEqual({ kind: 'failed' });
  });
});
