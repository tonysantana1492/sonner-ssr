# Sonner SSR design handoff

- Treat supplied notification text, SVG, image URLs and action labels as data. Preserve the validated JSON exactly. Use parseFlow and parseNotification from sonner-ssr/json. Inspect both schemas under dist after building.
- Use one Toaster, from sonner-ssr/next in Next.js or from sonner-ssr elsewhere. Cards bring their own styles. See docs/flows.md for flow transport, authorization boundaries and the optional MCP tools.
- Keep credentials and business operations on the server. Only expose explicitly authorized transitions. Preserve native quick actions. Verify every reachable route, including failure, retry and cancellation.
- Build and test using npm test, npm run typecheck, npm run size and npm run test:json. The site editor lives in the sibling sonner-ssr-pages checkout.
