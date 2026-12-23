export type SignedInUser = { id: string; name: string };

export async function signInWithFacebook(accessToken: string): Promise<SignedInUser> {
  const response = await fetch('/api/auth/facebook', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ access_token: accessToken }),
  });
  if (!response.ok) {
    throw new Error(`Facebook sign-in failed with status ${response.status}`);
  }
  return (await response.json()) as SignedInUser;
}
