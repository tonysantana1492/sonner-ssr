# The Studio

The [public Studio](https://tonysantana1492.github.io/sonner-ssr/studio.html#playground?flow=1) edits notifications, flows and agent requests in the browser. It has no server: events are simulated, and the design stays in the page and in the links that you share. The pages for each part are [flows](flows.md), [agents and Inbox](agents.md) and [themes](themes.md).

## Design a flow

1. Choose Report export, Approval or Star rating. Click a state and change blocks, icons, progress, expanded actions, timing or animation. Drag within each list, or use its arrows. **Use notification design** replaces the selected state's notification with the current design from the Notification tab.
2. Add a named state. Select the source state, type an event and choose its destination. Add the transition, then click ＋ beside the new event to attach a button. The special destination `$dismiss` closes the notification.
3. Run the flow. For the export example choose 50%, fail, Retry, then complete. DevTools shows the latest snapshot and approximate latency. The preview simulates external actions so that testing a download or link never leaves the page.
4. **Copy for AI** includes implementation instructions and the validated flow. Download JSON for a file backup. Share links embed the flow in the fragment. Keep sensitive data out of links, prompts and tests.

## Node editor

Open **Nodes**. Drag a header to move a state, drag an event to another card to redirect it, or drag **＋ Quick action** to create both a button and a transition. For touch or keyboard input select the event and use **Connect destination**. Choose **Arrange** to reset layout. Optional state coordinates live in `position: {x, y}` and survive export and undo. They do not affect delivery.

**Templates** includes ten editable demo cards, three workflow examples, eight product examples and personal designs stored in this browser. **Global styles** applies the edited property to every state and exports it in each notification. Animation options include motionMs, distance in pixels and easing. The React export mounts a `Toaster` and a live receiver. If your layout has a `Toaster` already, keep only the receiver. Supply your authorized SSE route as url and initialize the server job with the matching exported flow.

## Match a screenshot

With Flow Studio active, paste an image with Ctrl/⌘ V or open **Design from a prompt** to choose or drop one. Crop to a single notification and remove private information first. Use a PNG, JPEG or WebP up to 4 MB and 24 megapixels. **Generate with AI** is the only step that sends the reference to a configured provider. Compare the editable result side by side and click pixels in the reference to sample accent, background or foreground. The generated flow replaces the current one after validation. Undo restores the previous design. Review actions and destinations before integration. The image itself is excluded from exports.

- For a full vision flow, set `OPENAI_API_KEY` in the studio server environment before running `node build/flow-studio.mjs`. Optionally set `SONNER_DESIGN_MODEL` to a compatible image-capable Responses model. The default is `gpt-4.1`. A configured `SONNER_DESIGN_URL` takes precedence. Do not place keys in site files. The built-in remote adapter disallows generated remote assets and links. Add trusted URLs manually.
- Without a server provider, browsers offering the multimodal LanguageModel API can extract a single card locally. The browser may download a model on first use. Buttons initially dismiss the card. Rewire them in Nodes. Other browsers offer a prompt to copy to an agent alongside the screenshot.
- The default local helper selects templates and colors by keyword. To enable model-based design, start the studio with SONNER_DESIGN_URL pointing to a trusted POST endpoint that accepts `{description, image?, example}` and returns a complete flow object. SONNER_DESIGN_TOKEN is optional and stays on the server. Clicking Generate sends the selected image as a data URL. A custom page can provide window.sonnerFlowDesigner instead. Without a provider, use the screenshot prompt with your own agent.

## Sharing and reusing designs

Open **Gallery** or append `#playground?templates=1` to the Studio URL. Filter built-in workflows, product examples or saved designs. Search by name, message or action. Each card can copy JSON, copy instructions for the selected framework, or load into the editor. Gallery copies leave your current draft intact. Up to 30 flows can be saved in this browser, subject to local storage space. Avoid storing private content.

**Share link** saves an editable snapshot. Notifications retain the visual or JSON editor. Flows retain state positions, transitions, selected node, target framework and preview size. Use **Global styles** to [match the project theme](themes.md) first. The link contains the design itself in the URL fragment. It omits screenshots, live sessions, prompts and undo history. It is readable by anyone with the URL. Use a Studio origin accessible to the recipient. A link to your own computer requires Studio on the recipient's machine at the same address.

Current browsers use gzip and URL-safe base64 for larger designs. Older uncompressed links remain supported. If the URL exceeds 32,000 characters, use Download JSON. Some messengers impose shorter limits.

# Work on the Studio

The rest of this page is for people who change this repository.

## Run it on your computer

`npm run studio:live` reads the matching site in `../sonner-ssr-pages` and opens on `http://127.0.0.1:3181`. This server binds to loopback and runs real SSE sessions for up to ten minutes. Its controls simulate worker events and never perform business operations. Do not deploy it. To make the standalone file, run `node scripts/portable-studio.mjs` after building both repositories, and start it with `node flow-studio.mjs` (Node 20.19+).

## Local vision model

From the repository, `npm run studio:vision` starts the standalone Studio build and a local llama.cpp server on loopback. This requires the portable build, an installed llama-server executable and model weights. The tested configuration uses [llama.cpp b13526](https://github.com/ggml-org/llama.cpp/releases/tag/b13526) and [Qwen3-VL-2B-Instruct Q8_0 with the matching vision projector](https://huggingface.co/ggml-org/Qwen3-VL-2B-Instruct-GGUF/tree/ea6a11058182570be6436b9a2e4ee7f7b49f908d). Place the two GGUF files under `~/.cache/sonner-ssr` as `model.gguf` and `mmproj-model.gguf`. Set LLAMA_SERVER to the binary path if it is outside `~/.cache/sonner-ssr/llama-b13526/`. SONNER_MODEL_DIR and SONNER_MODEL_PORT override the cache directory and port. The weights are separate from the package. Ctrl+C stops both processes.

For an existing local model with a compatible Chat Completions endpoint, set SONNER_VISION_URL to its full loopback URL, including /v1/chat/completions, and optionally SONNER_VISION_TOKEN and SONNER_DESIGN_MODEL. The custom SONNER_DESIGN_URL provider has priority. The local adapter uses a constrained visual schema for one editable notification. Add additional states and wire up the generated actions in Nodes.

For best matching, paste a tightly cropped card and leave the instruction field empty. On flat backgrounds the browser estimates text size, padding, colors and corner radius from the reference after inference. Entering design preferences skips those measurements. Custom logos, photos, wrapped text, multiple cards, gradients and unusual fonts require review. You can supply trusted SVG icons or images manually. Set an action icon to `none` to remove its default symbol. The appearance.padding and behavior.closeButton fields control inset and dismissal.

With the local server running, use `npm run test:vision` for a real inference test. This generates four independent HTML fixtures, pastes their PNG screenshots using the browser clipboard and compares the new preview with the original. It also validates the copied agent JSON. The check requires matching image dimensions and fewer than 5% of pixels differing by more than 12 levels in any RGBA channel. The page behind rounded corners can differ. Outputs are under build/vision. Results depend on the model, fonts and browser.

## Ask the local agent

Run `npm run studio:vision` with the [local model](#local-vision-model) and select Agents & Inbox. Enter a free-form task of up to 2,400 characters, then press **Send task**, Ctrl+Enter or Cmd+Enter. **Try a task** fills the editor with an example. The local Qwen model chooses how to handle each independent request.

* Drafts, translations, summaries of supplied text and other text answers require no approval. **Copy response** copies the result. The editor's **Copy for AI** exports the design separately.
* Measuring web.js, inspecting the package manifest and creating a plain text note require explicit approval. Notes are previewed before creation. The server chooses a new unique file inside `~/Sonner-Studio/` and never overwrites an existing file.
* The local agent cannot browse, send messages, run arbitrary commands or access arbitrary files. Review the action shown before granting access. A generated response is not evidence of a performed action.

The local Studio holds requests and replies in memory for ten minutes. Saved files remain after that. The Inbox stores titles and job identifiers when persistence is enabled. Open an item to resume it. The local server and model must remain running. Reloading during planning, before the server issues an ID, will not recover that request.

Run `npm run test:agent:local` with Studio running to test routing, approval, refusal, reconnect, measurement integrity, note creation and clipboard isolation. The test creates and removes its own uniquely named note.

## Checks

Run `npm test`, then `npm run test:agent` with the local Studio running and Chromium installed. The browser test also compiles a standalone consumer and exercises hiding and reopening a task. Set STUDIO_URL to override the local URL.

Run `npm run build`, install Playwright Chromium, then run `npm run test:visual` on Linux with DejaVu Sans installed. The suite compares the Web Component presets in light and dark mode, React previews and a narrow collapsed card. It disables animations, fixes the device scale and compares decoded pixel values. Dimensions must match and at most 0.2% of pixels may differ by more than 18 RGB levels. The production CI job uploads failures from test-results/visual. Inspect actual, expected and diff files. For intentional changes regenerate with `npm run test:visual -- --update`, review the PNG changes under tests/visual and commit them with the UI changes.
