import { changePassword, getProfile, updateProfile } from './client';
import { jsonResponse, profileFixture } from '../testUtils';

afterEach(() => vi.unstubAllGlobals());

const values = { phone: '+44 7700 900412', address: '', emergency_contact: '' };

describe('api client', () => {
  it('returns the profile', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(200, profileFixture)));
    expect(await getProfile()).toEqual(profileFixture);
  });

  it('throws when the profile cannot be loaded', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(500, {})));
    await expect(getProfile()).rejects.toThrow();
  });

  it('returns field errors for a 422 on update', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(422, { errors: { phone: 'Bad' } })));
    expect(await updateProfile(values)).toEqual({ ok: false, errors: { phone: 'Bad' } });
  });

  it('returns the saved profile on update', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(200, profileFixture)));
    expect(await updateProfile(values)).toEqual({ ok: true, data: profileFixture });
  });

  it('throws on a server error while saving', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(503, {})));
    await expect(updateProfile(values)).rejects.toThrow();
  });

  it('changes the password', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(204));
    vi.stubGlobal('fetch', fetchMock);
    expect(await changePassword('a', 'b')).toEqual({ ok: true, data: undefined });
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
      current_password: 'a',
      new_password: 'b',
    });
  });

  it('returns field errors for a wrong password', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(jsonResponse(422, { errors: { current_password: 'Wrong' } })),
    );
    expect(await changePassword('a', 'b')).toEqual({
      ok: false,
      errors: { current_password: 'Wrong' },
    });
  });
});
