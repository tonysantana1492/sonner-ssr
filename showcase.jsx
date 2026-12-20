import { parseFlow } from "sonner-ssr/flow";
export { demoRenderer } from "./demo-card.jsx";
const messages = [
  {
    kind: "slack",
    source: "Slack · #design",
    title: "Maya Chen",
    text: "@you Can we ship the new icons?",
    people: ["MC"],
    actions: [
      ["reply", "Reply"],
      ["save", "Save"],
    ],
  },
  {
    kind: "group",
    source: "Weekend crew",
    title: "Leo, Nina & Sam",
    text: "Nina: Rooftop at 7? I got us a table.",
    people: ["LN", "NP", "SR"],
    actions: [
      ["reply", "Reply"],
      ["accept", "I'm in"],
    ],
  },
  {
    kind: "mail",
    source: "Mail · Inbox",
    title: "Elena Ruiz",
    text: "Final proposal attached · PDF, 2 MB",
    people: ["ER"],
    actions: [
      ["download", "Download"],
      ["reply", "Reply"],
    ],
  },
  {
    kind: "call",
    source: "Phone · Mobile",
    title: "Missed call",
    text: "Daniel Park · 2 minutes ago",
    people: ["DP"],
    type: "error",
    actions: [
      ["phone", "Call back"],
      ["reply", "Message"],
    ],
  },
  {
    kind: "message",
    source: "Messages",
    title: "Sofia Rivera",
    text: "I'm downstairs with your coffee ☕",
    people: ["SR"],
    actions: [
      ["reply", "Reply"],
      ["accept", "On my way"],
    ],
  },
  {
    kind: "invite",
    source: "Calendar · Today",
    title: "Design review",
    text: "Maya invited you · 3:30 – 4 PM",
    people: ["MC", "DP", "ER"],
    actions: [
      ["accept", "Accept"],
      ["decline", "Decline"],
    ],
  },
  {
    kind: "file",
    source: "Files · Shared with you",
    title: "Leo Navarro",
    text: "Shared “Summer campaign” with you.",
    people: ["LN"],
    type: "success",
    actions: [
      ["link", "Open"],
      ["copy", "Copy link"],
    ],
  },
  {
    kind: "reminder",
    source: "Reminders · Today",
    title: "Check in for Miami",
    text: "Flight 218 departs tomorrow at 9 AM.",
    type: "warning",
    actions: [
      ["link", "Check in"],
      ["dismiss", "Later"],
    ],
  },
];
const jobs = [
  [
    "AI meeting notes",
    "Transcribing the recording",
    "Finding key decisions",
    "Assigning action items",
    "Meeting notes ready",
    "6 decisions · 4 action items",
  ],
  [
    "AI weekly report",
    "Reading project updates",
    "Comparing weekly trends",
    "Writing the summary",
    "Weekly report ready",
    "12 projects · 3 highlights",
  ],
].map(([title, ...parts]) => {
  const steps = ["read", "analyze", "write", "done"];
  const flow = parseFlow({
    version: 1,
    initial: steps[0],
    states: Object.fromEntries(
      steps.map((state, i) => {
        const last = i === 3;
        return [
          state,
          {
            notification: {
              version: 1,
              type: last ? "success" : "info",
              content: [
                { kind: "title", text: last ? parts[3] : title },
                { kind: "description", text: last ? parts[4] : parts[i] },
              ],
              ...(last && {
                expanded: [
                  {
                    kind: "actions",
                    items: [
                      {
                        type: "link",
                        label: "Open",
                        url: "https://example.com/report",
                      },
                      {
                        type: "share",
                        label: "Share",
                        url: "https://example.com/",
                      },
                    ],
                  },
                ],
              }),
            },
            on: last ? {} : { next: steps[i + 1] },
          },
        ];
      }),
    ),
  });
  return {
    kind: "job",
    title,
    flow,
    steps,
    source: "AI assistant",
    cancel: "Cancel",
    complete: "Complete",
    delays: [1500, 1500, 1500],
  };
});

export const templateNames = {
  slack: "Slack mention",
  group: "Group chat",
  mail: "Email with attachment",
  call: "Missed call",
  message: "Direct message",
  invite: "Calendar invitation",
  file: "Shared file",
  reminder: "Travel reminder",
};
export const stylesAvailable = [
  "glass",
  "solid",
  "compact",
  "minimal",
  "monochrome",
];
export const actionOf = (icon, label) => {
  if (icon === "phone") return { type: "custom", value: "call", label };
  if (["link", "share", "download"].includes(icon))
    return { type: icon, label, url: "https://example.com/" };
  if (icon === "copy")
    return { type: icon, label, value: "https://example.com/" };
  return { type: icon, label };
};
const templates = new Map();
function designOf(sample, variant) {
  const { kind, flow, layout } = sample;
  const design = {
    name: templateNames[kind] || sample.title,
    variant,
    type: sample.type ?? "info",
    title: sample.title,
    description: sample.text,
    duration: flow ? 6500 : 10000,
    sample: flow
      ? sample
      : {
          ...sample,
          actions: sample.actions.map(([icon, label]) => actionOf(icon, label)),
          startExpanded: layout === "expandable",
        },
  };
  templates.set(design.name, design);
  return design;
}
// Remember the last style and action layout shown for each example.
export function demoTemplates() {
  if (templates.size < 10) {
    [...jobs, ...messages].forEach((sample, i) => {
      if (!templates.has(templateNames[sample.kind] || sample.title))
        designOf(
          sample.flow
            ? sample
            : {
                ...sample,
                layout: ["expandable", "bottom", "icons", "countdown"][
                  (i - 2) % 4
                ],
              },
          stylesAvailable[i % stylesAvailable.length],
        );
    });
  }
  return [...templates.values()];
}
function shuffle(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
// A job appears in every five clicks. Each round has its own messages and layout order.
let queue = [];
let styles = [];
const jobSlot = 1 + Math.floor(Math.random() * 3);
export function demoDesign() {
  if (!queue.length) {
    const tasks = shuffle(jobs);

    const groups = [shuffle(messages.slice(0, 4)), shuffle(messages.slice(4))];
    queue = groups.flatMap((group, i) => {
      const layouts = shuffle(["expandable", "bottom", "countdown", "icons"]);
      const batch = group.map((message, index) => ({
        ...message,
        layout: layouts[index],
      }));
      batch.splice(jobSlot, 0, tasks[i]);
      return batch;
    });
  }
  if (!styles.length) styles = shuffle(stylesAvailable);
  return designOf(queue.shift(), styles.pop());
}
