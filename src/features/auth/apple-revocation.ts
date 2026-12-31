/** Gets the one-use Apple code the server needs to revoke Sign in with Apple when the account is deleted. */
type AppleCodeResult = { status: 'code'; code: string } | { status: 'skip' } | { status: 'cancelled' };

export async function appleCodeForDeletion(input: {
  providers: unknown;
  signIn: () => Promise<{ authorizationCode: string | null }>;
}): Promise<AppleCodeResult> {
  if (!Array.isArray(input.providers) || !input.providers.includes('apple')) return { status: 'skip' };
  try {
    const { authorizationCode } = await input.signIn();
    return authorizationCode ? { status: 'code', code: authorizationCode } : { status: 'skip' };
  } catch (error) {
    // Closing the sheet may mean "I changed my mind": the screen asks. Any other failure must not block the deletion.
    return (error as { code?: string })?.code === 'ERR_REQUEST_CANCELED' ? { status: 'cancelled' } : { status: 'skip' };
  }
}
