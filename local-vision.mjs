import { cardSchema, cardPrompt, cardFlow } from "./vision-card.mjs";
// On-device extraction uses a small schema. The model cannot introduce remote assets.
const options = {
  expectedInputs: [{ type: "text", languages: ["en"] }, { type: "image" }],
  expectedOutputs: [{ type: "text", languages: ["en"] }],
};
export async function localStatus() {
  try {
    const status = await window.LanguageModel?.availability(options);
    return ["available", "downloadable", "downloading"].includes(status)
      ? status
      : null;
  } catch {
    return null;
  }
}
export async function localDesign({ description, image }) {
  const session = await window.LanguageModel.create(options);
  try {
    const content = [
      {
        type: "text",
        value: cardPrompt(description),
      },
    ];
    if (image)
      content.push({ type: "image", value: await (await fetch(image)).blob() });
    const answer = await session.prompt([{ role: "user", content }], {
      responseConstraint: cardSchema,
    });
    return cardFlow(JSON.parse(answer));
  } finally {
    session.destroy();
  }
}
