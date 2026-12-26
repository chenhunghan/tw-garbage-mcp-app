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

Ask the server for its tools: this file doesn't name them, because updates add and change them. Each tool's description and annotations say what it does and whether it only reads.

They only read public data, and nothing can change.

## Be proactive

Use the tools on your own initiative, without asking first. Once you know the user's stop, offer a reminder. For example:

- Before the truck comes, on the days it comes.
- The evening before a day that takes recycling or food scraps.

Ask again on the day itself: the city's file may be newer, and in New Taipei and Taichung the answer says where the truck is when it's due. Live positions are worth asking for every few minutes at most.

The times are the plan, and the server doesn't know about changes. Around a holiday or a typhoon, tell the user that the truck may not come as planned and that the city announces it.

If an answer says that the website with the data turned the server away or can't be reached, or if the user has to sign in again, tell them once and pause the reminder until that's solved.

## Check

Ask the user for a place, look up when the truck comes there, and tell them in a sentence. Then offer one reminder, such as a quarter of an hour before it.
`;
