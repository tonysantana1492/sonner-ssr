// The picture people see when a page is shared: headline, kind, title, icon, text and two buttons.
const cards = {
  "index.html": ["Your notifications,\nserver-driven", "success", "Order shipped", "ok", "Arrives Thursday", "Track", "Dismiss"],
  "playground.html": ["Make a\nnotification", "error", "Payment declined", "stop", "Try another card", "Retry", "Cancel"],
  "Quick start": ["Set it up in\nfour steps", "info", "Maya Chen", "maya", "I booked the terrace", "Reply", "Like"],
  "How it works": [, "info", "Release ready", "deploy", "3 checks passed", "Ship it", "Wait"],
  "Status messages": [, "warning", "Almost full", "warn", "3 GB left of 50 GB", "Free space", "Later"],
  Redirects: [, "success", "Profile saved", "ok", "Sent before the move", "View", "Dismiss"],
  "Forms on the same page": [, "error", "Missing an @", "stop", "Check your email", "Fix it", "Dismiss"],
  "Your own design": [, "info", "Order shipped", "file", "Drawn on your server", "Track", "Dismiss"],
  "Any backend": [, "success", "Sent from Go", "html", "Or PHP, or Python", "Open", "Dismiss"],
  "Live jobs": [, "info", "Uploading", "load", "6 of 8 photos", "Hide", "Cancel"],
  "Fail and retry": [, "error", "Upload stopped", "stop", "5 of 8 photos", "Retry", "Cancel"],
  "Buttons and answers": [, "info", "Maya Chen", "maya", "Can we ship today?", "Yes", "Not yet"],
  "Approvals and forms": [, "warning", "Deploy to live?", "deploy", "Asked by the agent", "Approve", "Reject"],
  "The right moment": [, "info", "Design review", "calendar", "In 10 minutes", "Join", "Snooze"],
  Inbox: [, "info", "Dinner at 8?", "message", "Leo, 2 minutes ago", "Reply", "Later"],
  "Push, email and chat": [, "info", "Leo Martin", "leo", "Sent you a photo", "Open", "Mute"],
  "Theme and language": [, "success", "Guardado", "moon", "Todo está al día", "Ver", "Cerrar"],
  "Toast after redirect in Next.js": ["Toast after redirect\nin Next.js", "success", "Order shipped", "ok", "Kept on the way", "Track", "Dismiss"],
  "Toast from a Server Action": [, "success", "Renamed", "ok", "Said by your server", "Open", "Undo"],
  "Progress toast for a long task": [, "info", "Your report", "load", "80% ready", "Hide", "Cancel"],
  "Undo button in a toast": [, "success", "Deleted", "ok", "Summer collection", "Undo", "Dismiss"],
  "Server functions": [, "success", "Order shipped", "ok", "Arrives Thursday", "Track", "Dismiss"],
  "Limits and security": [, "warning", "New sign-in", "warn", "Porto, just now", "It’s me", "Block"],
  Troubleshooting: [, "info", "All good", "info", "5 checks passed", "Details", "Close"],
  "Set up with AI": [, "info", "Agent is ready", "group", "It read your project", "Start", "Later"],
  Size: ["Small enough\nto forget", "success", "5.9 KB", "ok", "Minified and gzipped", "Compare", "Close"],
};
export const shareOf = (file, name) => {
  const card = cards[file] ?? cards[name];
  if (!card) throw Error("No share picture for " + file);
  return [card[0] ?? name, ...card.slice(1)];
};
export const pictureOf = (file) => "img/share/" + file.replace(/^docs\//, "docs-").replace(/\.html$/, "") + ".jpg";
