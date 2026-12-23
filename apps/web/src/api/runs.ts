export type CreatedRun = {
  id: number;
  key: string;
  status: string;
  instructions: string;
  createdAt: string;
};

export type CreateRunResult =
  | { kind: 'started'; run: CreatedRun }
  | { kind: 'unreachable' }
  | { kind: 'failed' };

export async function createRun(input: {
  instructions: string;
  username: string;
  password: string;
}): Promise<CreateRunResult> {
  try {
    const response = await fetch('/api/runs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    if (response.status === 201) {
      const body = await response.json();
      return {
        kind: 'started',
        run: {
          id: body.id,
          key: body.key,
          status: body.status,
          instructions: body.instructions,
          createdAt: body.created_at,
        },
      };
    }
    if (response.status === 503) {
      const body = await response.json().catch(() => null);
      if (body?.detail?.code === 'test_system_unreachable') return { kind: 'unreachable' };
    }
    return { kind: 'failed' };
  } catch {
    return { kind: 'failed' };
  }
}
