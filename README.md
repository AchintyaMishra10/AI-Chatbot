# Mishirji Ka Bot

**[Open Mishirji on Render](https://mishirji-chat.onrender.com/)** · [Chat screen](src/app/index.tsx) · [Built-in tools](src/lib/actions.ts) · [Model integration](src/lib/assistant.ts)

Mishirji is a personal assistant for writing, studying and getting small tasks done. Ask for a draft, give it a paragraph to explain, or turn a plan into a checklist you can revisit. The same message box handles all three. A label above each answer tells you whether a built-in tool or a language model produced it.

## Try a two-minute walkthrough

Start with **Create a checklist: Review notes, Walk, Prepare slides**. Open **Tasks** in the top bar. Check the first item, then return to chat and type **Show my tasks**. The first item should be marked complete. Try **Reopen task 1** and check the counter again. This exercise works immediately without signing in or downloading an AI model.

Next, ask **Calculate 18% of 2250**. You should see 405. Change the amount or try a different expression. The calculator evaluates the numbers you give it. You can use parentheses to make the order of operations clear.

Finally, try **Write a thank-you email after a web development interview. Mention our conversation about mobile accessibility. Keep it under 80 words.** Read the result and ask **Make the opening warmer and drop the last sentence.** Keeping the follow-up in the same chat gives the model the original draft to work with.

## Choosing how to get an answer

| Option | Good for | What you need |
| --- | --- | --- |
| Direct chat (default) | Everyday questions and follow-ups | Just type and send |
| Built-in tools | Arithmetic, unit conversions, checklists, word counts, local date and time | The loaded app |
| Offline AI | Short drafts, questions and experiments with a small model | A compatible browser, memory and an initial download |
| Cloud AI | More demanding writing, programming and reasoning requests | Internet access and a Puter account with available usage |

### Direct chat

Open the link, type a message and press Enter or tap the arrow. You can also tap a suggested prompt to send it. No account, key or model download is required. Direct chat uses [LFM2.5-350M](https://huggingface.co/LiquidAI/LFM2.5-350M-GGUF) on a [Render service](direct/server.mjs). The first answer after inactivity can take a minute. This small model handles short requests best and can make mistakes.

For AI replies, recent messages and attached text go to the chat server. Avoid sharing secrets. The service processes one generation at a time, clears its model context between requests and relies on your browser to supply recent conversation history. Open **Chat options** for other modes. Switching starts a new chat.

### Offline AI

Choose **Enable offline AI · 240 MB** on the start screen while connected to Wi-Fi. Keep the tab open until the app confirms that offline AI is ready. Reopen the same URL in the same browser, including when you are offline. The site remembers this choice. Use the mode menu to switch back to Direct chat.

The first setup saves the app, [Wllama](https://github.com/ngxson/wllama) and the same small LiquidAI model that runs on the server. The browser verifies the downloaded model and runtime before caching them. Questions and replies in this mode stay on the device. No Render instance hours are needed to generate replies. The page must be open while generating an answer.

Install on each device you use. Private browsing, clearing site data or browser storage eviction can remove the saved files. If that happens, reconnect and download them again. A compatible browser with service workers, WebAssembly and sufficient free memory is required.

This is a compact model. It can lose track of details or give an incorrect answer with confidence. Short prompts with a concrete outcome usually work best. For example, give it a sentence and ask for a shorter version. If the response misses something, quote the relevant line and ask about that line directly. Check facts, dates and generated code before using them.

### Cloud AI

Select **Cloud AI** before beginning a new conversation. The website loads Puter’s browser integration. If required, choose **Connect Puter** and complete the sign-in window. The app requests GPT-5 mini through your account. Provider availability, account limits and possible charges apply. Review your allowance before sending requests.

Cloud AI sends recent conversation text and any included attachments to the provider. Only share material you have permission to submit. You never need to paste an API key into the message box. Switching modes starts a fresh conversation, so save any work you want to keep first.

## Using the tools

The app checks each message for a supported command before asking a model. Here are a few examples to adapt.

| Message | Result |
| --- | --- |
| Calculate (120 + 80) / 4 | Evaluates the expression and returns 50 |
| Convert 2.5 kg to g | Converts the weight to 2,500 grams |
| Convert 90 minutes to hours | Returns 1.5 hours |
| Word count: One small step | Counts three words and reports the character count |
| Add task: Submit report | Appends an unchecked item |
| Complete task 1 | Marks the first item done |
| Show my tasks | Displays the current numbered list |

The calculator uses a small expression parser. Conversions use a table of supported units for length, weight, time and volume. The date and time come from your device clock. A question outside those patterns may go to the selected AI model, so check the label above the reply when a precise result matters.

For a more open-ended plan, ask **Make a numbered list of five things to review before a React interview.** When the reply contains short numbered or bulleted entries, choose **Add to tasks** to import them. The app skips labels already on your list. You decide whether to import suggestions. A generated sentence cannot trigger a task command by itself.

The checklist holds up to 100 items of 200 characters each. Browser storage keeps it between visits when available. Clearing site data clears that copy. Use **Download checklist** for a text file with completed and pending items marked. On native builds, the list lasts for the current session.

## Working with text and files

On the website, use the plus button beside the message box to attach a short text file. Supported choices include plain text, Markdown, CSV, JSON and small JavaScript, TypeScript or Python snippets. Keep the file within 20 KB and 3,000 characters. For a long document, select the relevant section first. Images and scanned PDFs need text extraction elsewhere.

For a direct lookup, try **What is the deadline?** with a file containing “The deadline is Tuesday.” If a single matching definition is present, the app quotes the answer directly. **Count words** also works on an attachment. More complex requests go to the selected model.

Try attaching a paragraph of meeting notes and asking **List the deadlines mentioned in these notes. Include the exact phrase for each deadline.** Compare the answer with the original. Attached text becomes part of the conversation and may appear in saved transcripts. Remove private details before sharing an export.

Use **Copy** for a single response, **Download** for a text copy or **Save chat** for the whole thread. Chat history stays in memory for the current page. Refreshing, switching modes or selecting **New chat** clears it. The separate task list can survive all three actions in the same browser.

## Recovering from an interruption

Choose **Stop** to interrupt a long response. **Retry reply** reuses the question after a failure. **Regenerate** requests another answer to the most recent AI prompt. For a different result, try adding a specific example to your instructions.

If the device download stalls, check the connection and available memory. Closing unused tabs can help on a phone. If the cloud sign-in window fails to open, check the browser’s popup settings. A provider usage limit may require waiting or switching modes. Stopping the display of a cloud answer cannot reverse usage already incurred.

## Interface and platforms

The web interface pairs a warm paper background with dark green controls, serif headings and a subtle grain. Starter cards stack on narrow screens and sit side by side on wider screens. The page follows the system’s light or dark appearance. The [layout](src/app/_layout.tsx) and [responsive hooks](src/hooks) handle screen changes and safe areas.

The public site pairs a static Expo export with a separate streaming chat service. The browser handles device inference and the optional Puter connection. Native builds retain the separate server route for model replies and offer a link to the web version. The assistant can prepare a message, suggest code or organize tasks inside the app. It has no access to your inbox, calendar, computer or external accounts to carry out those actions.

## Optional server integration

1. **The interface prepares the conversation.** It adds the latest user message and selects up to 39 recent messages. Each entry sent to the server contains a role and text. Screen-specific identifiers stay in the client.
2. **The server validates the request.** The [Expo API route](src/app/api/chat+api.ts) checks the request size, message count, roles and text. The final message must come from the user.
3. **The route selects a provider.** If an OpenRouter key is configured, the route uses the `openrouter/free` model selector. Otherwise it looks for an OpenAI key and a configured model for the Responses API.
4. **The provider processes the conversation.** The request includes instructions to answer clearly, match the user’s language and ask for clarification when necessary. The route requests a maximum of 1,200 output tokens.
5. **The route extracts the response.** It checks completion status and reads the relevant text from the provider’s response format. The client receives a common response structure regardless of the provider.
6. **The interface displays the result.** A completed answer appears in the conversation. An unsuccessful request leaves the question visible and presents a recovery option.

The history limit counts individual messages, including both speakers. A long conversation can remain visible on screen even when its earliest entries have fallen outside the provider request. Restating an important detail can help when returning to an older topic.

## Verification

The [tool tests](tests/actions.test.mjs) cover expression handling, conversions, checklist changes and importing generated lists. The [API tests](tests/chat-api.test.mjs) use simulated provider responses to exercise message validation, refusals, incomplete answers, provider selection and network failures. These checks can run without sending private prompts to a provider. The [browser checks](tests/web-hydration.cjs) cover responsive controls, colour schemes and resizing.
