/** How Muse, which people set up by message, connects this server. */
export const musePrompt = (origin: string): string => `Connect my own server for garbage trucks in Taiwan. It's at ${origin}. Follow ${origin}/muse.md for the setup.`;

export const museGuide = (origin: string): string => `# Connect this server in Muse

This file is for Muse. The user gave you only their server's address. Read this and do the rest.

## Connect it

Use the custom-connector setup. Save it as \`custom.garbage_trucks\`. Copy each address exactly:

- MCP endpoint and resource: \`${origin}/mcp\` (Streamable HTTP)
- \`authorization_url\`: \`${origin}/authorize\`
- \`registration_url\`: \`${origin}/register\`, never \`/token\`
- Token: \`${origin}/token\`, for exchanging the code after sign-in and for refreshing access later, never for registering
- \`redirect_uri\`: Muse's own callback
- \`issuer_domain\`, \`domains\` and API host: \`${new URL(origin).host}\`
- Auth: OAuth 2.0 authorization code + PKCE, dynamic client registration
- Token endpoint auth method: \`none\` (no client secret)
- Scopes: none

Then give the user the sign-in link. They enter the PIN of their server on its own page. Never ask for it in the chat.

## Use it

Allow all the tools. They only read public data, and nothing can change.

For a reminder, ask \`garbage_when\` on the day: holidays change the plan, and the answer says what it can't know. Don't ask for live positions more often than every few minutes.

## Check

Run \`garbage_when\` with a place that the user gives, and tell them in a sentence when the truck comes.
`;
