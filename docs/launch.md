# Launch checklist and article draft

Keep the beta in review until browser checks pass, a clean consumer installs the tarball, and session binding and expiration have been reviewed. Test one hosted deployment over HTTPS with separate browser contexts and a real redirect. Verify compatibility with current Sonner, then decide whether to publish a prerelease under the npm beta tag. Publication and public posts require maintainer approval.

- GitHub and npm: make the redirect example and limitations visible before installation. Link the playground and a stable release comparison.
- DEV Community: publish the draft below after testing on a host. Include the exact versions, benchmark method and known limitations.
- r/nextjs and r/reactjs: follow community rules, disclose authorship and ask for failures with form state, streaming and redirects. Avoid cross-posting identical promotions.
- Hacker News: share a working Show HN demo when independent users can try it without setup. LinkedIn: show a short recording of the redirect and refresh flow.
- Share a minimal reproduction on relevant threads only if it addresses the question. Offer upstream documentation or a scoped patch for renderer concerns. Track external reproductions, repeat usage and unresolved issues over four weeks before adding framework adapters.

## Draft — Where did the toast go after redirect()?

A user saves a record, lands on the list and expects confirmation. For a form that stays mounted, React can return a typed result to useActionState. A redirect changes the destination and interrupts the action. That leaves a practical question. Where does the message live between requests?

My first version of sonner-ssr stored notifications in a module and embedded a script in the rendered page. That made delivery depend on render order and a shared server process. In the beta, each action writes a small, expiring cookie. A server component verifies its signature against the expected session scope. A client receiver checks that the cookie is still present, expires it and passes the text to Sonner.

I chose a readable cookie so the receiver can clear it without another POST. This limits the feature to non-sensitive display text. Tabs share cookies and two simultaneous receivers can race. If losing a message matters, persist it in a server-side inbox with acknowledgements.

The beta keeps an action result distinct from its wording. Two clicks can legitimately produce the same message. A delivery ID filters repeats of the same event. Optional content grouping handles bursts. The renderer remains replaceable, and no React code is required for the core.

The initial local checks included 100 isolated concurrent request jars. The core measured 706 bytes minified and gzipped, excluding peers. The [benchmark notes](benchmarks.md) explain how to reproduce the measurements. I would especially welcome small examples where navigation, account switching or parallel tabs produce surprising behavior.
