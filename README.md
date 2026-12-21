# Mishirji Ka Bot

**[Explore the chat interface](src/app/index.tsx)** · [View the API route](src/app/api/chat+api.ts) · [Browse the tests](tests/chat-api.test.mjs)

Mishirji Ka Bot is a conversation app for Android, iOS and the web. It combines a React Native chat screen with an Expo server route that can request answers from OpenRouter or OpenAI. You can start from a suggested question, type your own message or switch to a built-in demonstration that works without a provider account.

The project explores what happens around an AI response. How do you help someone start a conversation? What should the screen show while an answer is loading? If a request fails, can the user try it again without typing the question twice? These decisions shape the interface as much as the answer itself.

**Demo availability:** The repository includes a sample-reply mode. There is currently no public Render deployment for this project. The examples below show what the built-in demo does and how it differs from a configured live session.

## Two ways to use the app

| Feature | Demo mode | Live chat |
| --- | --- | --- |
| Reply source | A small set of predefined examples | A model accessed through the server |
| Provider credentials | None required | Configured on the server |
| Conversation context | Each reply follows keyword rules | Recent messages accompany the current question |
| Network request for a reply | None | A request to the chat API |
| Best use | Exploring the layout, controls and message flow | Asking questions and following up on generated answers |

The chat screen initially selects live mode. Choose **Switch to demo** to explore the sample responses. The mode indicator changes, and assistant messages carry a demo label. Switching back to live chat also starts a new conversation.

The separation is intentional. Suppose you try a sample writing prompt, then decide to ask a provider for a personal message. The example conversation stays out of the request. You begin with a clean thread and choose what information to include.

## Try the three starter prompts

The welcome screen asks *What’s on your mind?* and offers three ways to begin. Selecting a card sends the corresponding prompt. You can also enter text directly in the composer.

### Make something

The first card asks for help brainstorming a new project. In demo mode, the reply suggests a daily learning journal, a personal expense tracker or a study planner. It then encourages you to choose an audience.

In a configured live conversation, a useful follow-up might be, “Turn the study planner into a weekend project for a student who knows React. Which three features should I build first?” This gives the provider a goal, a time limit and a starting skill level.

### Learn something

The second card asks for a simple explanation of a tricky concept. The sample reply suggests starting with a familiar analogy, working through an example and then explaining the idea in your own words.

For a more specific live example, ask, “Explain the difference between a queue and a stack using a college canteen.” Follow up with a request for a short code example. This is a useful way to explore how the live route carries recent conversation context between turns.

### Find the words

The third card asks for help writing a thoughtful message. The demo returns a short example of checking in with someone. In live mode, you can provide a situation and specify how formal, friendly or concise the result should be.

A prompt such as “Write a two-sentence thank-you message after an internship interview” gives the model enough direction to produce a first draft. You can then ask it to shorten the wording or adjust the tone.

## What happens in demo mode

The [chat screen](src/app/index.tsx) contains a small function that checks the entered text for groups of keywords. Terms related to projects or brainstorming select the first example. Words about learning and explanations select the second. Writing and messaging terms select the third.

When none of those groups match, the app explains that the message has been added to the preview and suggests trying a starter prompt. The result is predictable, which makes this mode useful for checking the conversation layout without consuming provider requests.

Try asking the same question twice or changing a single keyword. You may see the same answer because the examples come from a fixed set. A follow-up such as “Explain the second idea” needs live mode if you want an answer that interprets what came before.

## Writing, reading and resetting a conversation

The composer supports multiline text and limits each new message to 4,000 characters. It trims leading and trailing whitespace and ignores an empty submission. On the web, Enter sends the current message and Shift+Enter creates a new line. On a phone, use the send button.

The app displays your message as soon as you send it. During a live request, the send control prevents another submission from starting in parallel. The conversation scrolls toward the latest content as the message list grows.

**New chat** clears the conversation, draft and error state. If a response is still pending, the app cancels the current request. It also checks which request owns a response before adding that response to the conversation. This keeps a late answer from an earlier thread out of your next chat.

Messages are held in application memory. Reloading the page resets the thread. Copy any text you want to keep before refreshing, switching modes or starting a new conversation.

## How a live reply travels through the app

1. **The interface prepares the conversation.** It adds the latest user message and selects up to 39 recent messages. Each entry sent to the server contains a role and text. Screen-specific identifiers stay in the client.
2. **The server validates the request.** The [Expo API route](src/app/api/chat+api.ts) checks the request size, message count, roles and text. The final message must come from the user.
3. **The route selects a provider.** If an OpenRouter key is configured, the route uses the `openrouter/free` model selector. Otherwise it looks for an OpenAI key and a configured model for the Responses API.
4. **The provider processes the conversation.** The request includes instructions to answer clearly, match the user’s language and ask for clarification when necessary. The route requests a maximum of 1,200 output tokens.
5. **The route extracts the response.** It checks completion status and reads the relevant text from the provider’s response format. The client receives a common response structure regardless of the provider.
6. **The interface displays the result.** A completed answer appears in the conversation. An unsuccessful request leaves the question visible and presents a recovery option.

The history limit counts individual messages, including both speakers. A long conversation can remain visible on screen even when its earliest entries have fallen outside the provider request. Restating an important detail can help when returning to an older topic.

## Errors and recovery

The app distinguishes between several kinds of failure. A missing provider configuration produces a setup message. A busy provider or usage limit produces a suggestion to try later. An incomplete answer, an empty response and a connection timeout also have dedicated handling.

The server gives the upstream request 45 seconds. The client allows 55 seconds for its own request, leaving time for the server to return an error. If a reply fails, **Retry reply** sends the existing conversation again without creating a duplicate user message.

For example, if the connection drops after you send a question, the question remains visible. Once connectivity returns, choose Retry reply. If the error concerns missing server configuration, retrying alone will leave the same problem in place. Demo mode remains available for exploring the interface.

## Cross-platform interface

The layout adjusts to the available space. On compact screens, starter cards stack vertically and the new conversation button uses a shorter label. Wider screens arrange the suggestions in a row. Light and dark palettes follow the device’s colour scheme.

The screen uses safe-area spacing and platform-specific keyboard handling. Accessible labels identify the message input, send action and new chat control. The [app layout](src/app/_layout.tsx), [shared components](src/components) and [layout hooks](src/hooks) show how the project organizes common behavior and platform-specific differences.

## Testing and deployment boundaries

The [API tests](tests/chat-api.test.mjs) use simulated provider responses to exercise successful replies, missing credentials, invalid messages, refusals, incomplete output, network failures and provider selection. This lets contributors check error handling without sending conversation data to an external model during those tests.

Live mode sends the selected conversation history to the configured provider. API keys belong on the server. Demo replies are generated inside the app. Neither mode provides a permanent conversation archive or synchronization across devices.

A hosted live version needs a server capable of running the API route. The current project does not include user authentication or shared rate limiting, so those controls remain priorities before exposing a paid provider to public traffic.

The [development notes](https://github.com/AchintyaMishra10/AI-Chatbot/blob/2ef9a1ea5319f5231a46d1238b4678ee8391b0e0/README.md) contain the original setup, environment configuration and platform checks for contributors.
