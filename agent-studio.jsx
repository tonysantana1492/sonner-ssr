import { useState, useEffect, useRef, useMemo } from "react";
import {
  agentTemplate,
  parseAgent,
  agentHandoff,
  agentFlow,
} from "sonner-ssr/agent";
import { mountAgent } from "sonner-ssr/agent/client";
import { createAgentJob } from "sonner-ssr/agent/server";
import { mountInbox, notifyInbox } from "sonner-ssr/inbox";
import { copyShare, frameworks } from "./share.mjs";
const localAgent = document.documentElement.hasAttribute("data-local-agent");
const live = document.documentElement.hasAttribute("data-flow-server");
const scope = "playground-v23",
  key = "sonner-agents-demo";
const kinds = ["text", "textarea", "choice", "select", "checkbox", "rating"];
function field(kind, name) {
  return {
    name,
    label: "New field",
    kind,
    required: false,
    ...(["choice", "select"].includes(kind) && { options: ["Yes", "No"] }),
  };
}
function saved() {
  try {
    return JSON.parse(sessionStorage.getItem(key) || localStorage.getItem(key));
  } catch {
    return null;
  }
}
function Picker({ label, value, values, set }) {
  return (
    <label>
      {label}
      <select
        aria-label={label}
        value={value}
        onChange={(e) => set(e.target.value)}
      >
        {values.map((v) => (
          <option key={v}>{v}</option>
        ))}
      </select>
    </label>
  );
}
export function AgentStudio({ incoming }) {
  const [hidden, hide] = useState(false);
  const [design, set] = useState(() => agentTemplate()),
    [target, setTarget] = useState("React"),
    [tab, choose] = useState("Content"),
    [status, say] = useState(""),
    [raw, edit] = useState(null),
    [id, connect] = useState(""),
    [state, step] = useState("review"),
    [rev, reset] = useState(0);
  const [prompt, writePrompt] = useState(""),
    [request, showRequest] = useState(null),
    [taskError, report] = useState("");
  const [result, setResult] = useState("");
  const [copied, showCopied] = useState(false);
  const [planning, plan] = useState(false);
  const isAI = id.startsWith("task_ai_");
  const stage = useRef(),
    inbox = useRef(),
    demo = useRef(),
    opening = useRef(0);
  const verified = useMemo(() => {
    try {
      agentFlow(design);
      return parseAgent(design);
    } catch {
      return null;
    }
  }, [design]);
  function update(changes) {
    opening.current++;
    hide(false);
    connect("");
    say("");
    if (isAI)
      say(
        "Editing a preview. Reopen the original request in the Inbox to authorize the tool.",
      );
    set({ ...design, ...changes });
  }
  function change(i, changes) {
    update({
      fields: design.fields.map((f, k) => (k === i ? { ...f, ...changes } : f)),
    });
  }
  function apply(data) {
    const value = parseAgent(data);
    agentFlow(value);
    update(value);
    edit(null);
  }
  function restart() {
    opening.current++;
    hide(false);
    connect("");
    report("");
    reset((v) => v + 1);
    say("");
  }
  async function open(task) {
    const turn = ++opening.current;
    try {
      const real = task.startsWith("task_ai_");
      const res = await fetch(
        "/_agent/" + encodeURIComponent(task) + (real ? "/request" : "/design"),
      );
      if (!res.ok) throw Error();
      const data = await res.json();
      const d = parseAgent(real ? data.design : data);
      if (turn !== opening.current) return;
      if (real) {
        showRequest({ design: d, task: data.task });
        writePrompt("");
        report("");
      } else set(d);
      hide(false);
      connect(task);
      say(
        task.startsWith("task_ai_")
          ? "Local model · Qwen3 VL 2B"
          : "Connected to the local worker",
      );
    } catch {
      if (turn === opening.current) {
        say("This demo expired. Run a new task.");
        try {
          if (saved()?.id === task) sessionStorage.removeItem(key);
          if (JSON.parse(localStorage.getItem(key))?.id === task)
            localStorage.removeItem(key);
        } catch {}
      }
    }
  }
  useEffect(() => {
    if (incoming) {
      try {
        apply(incoming.design);
        if (frameworks.includes(incoming.target)) setTarget(incoming.target);
      } catch {
        say("Invalid agent link");
      }
    } else if (live && saved()?.id) open(saved().id);
  }, [incoming]);
  useEffect(() => {
    if (!verified) return;
    return mountInbox(inbox.current, verified.inbox, {
      scope,
      accent: verified.accent,
      theme: verified.theme,
      radius: verified.radius,
      onOpen: (item) => {
        hide(false);
        if (item.id.startsWith("task_") && live) open(item.id);
        else say(item.title);
      },
    });
  }, [verified]);
  const activeDesign = isAI ? request?.design : verified;
  useEffect(() => {
    if (!activeDesign) return;
    let timer;
    const opts = {
      scope,
      onFrame: (f) => {
        step(f.state);
        showCopied(false);
        setResult(
          f.state === "success"
            ? f.notification?.content
                .map((b) => (b.kind === "description" ? b.text : ""))
                .join("")
            : "",
        );
        if (id) {
          try {
            if (f.done) {
              if (saved()?.id === id) sessionStorage.removeItem(key);
              if (JSON.parse(localStorage.getItem(key))?.id === id)
                localStorage.removeItem(key);
            } else {
              sessionStorage.setItem(key, JSON.stringify({ id }));
              if (activeDesign.inbox.persist)
                localStorage.setItem(key, JSON.stringify({ id }));
            }
          } catch {}
        }
      },
      onError: () => say("Check the response or restart the task."),
    };
    if (id)
      return mountAgent(stage.current, activeDesign, {
        ...opts,
        id,
        url: "/_agent/" + id,
      });
    const job = createAgentJob(activeDesign, "preview");
    demo.current = job;
    const stop = mountAgent(stage.current, activeDesign, {
      ...opts,
      preview: true,
      subscribe: job.subscribe,
      respond: async (cmd) => {
        await job.respond(cmd, async () => {});
        if (job.snapshot().state !== "running") return;
        let percent = 0;
        timer = setInterval(() => {
          if (job.snapshot().state !== "running") {
            clearInterval(timer);
            return;
          }
          percent += 20;
          if (percent >= 100) {
            job.complete();
            clearInterval(timer);
          } else job.progress(percent);
        }, 1250);
      },
    });
    return () => {
      stop();
      clearInterval(timer);
    };
  }, [activeDesign, id, rev]);
  async function submitTask(e) {
    e.preventDefault();
    if (!prompt.trim() || planning || state === "running") return;
    const turn = ++opening.current;
    plan(true);
    report("");
    say("");
    try {
      const res = await fetch("/_agent/task", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ task: prompt.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw Error(data.error);
      if (turn === opening.current) await open(data.id);
    } catch (error) {
      if (turn === opening.current)
        report(
          error.message ||
            "The local model could not prepare the request. Try again.",
        );
    } finally {
      plan(false);
    }
  }
  async function run() {
    if (!live) {
      restart();
      return;
    }
    const turn = ++opening.current;
    try {
      const res = await fetch("/_agent/new", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(verified),
      });
      if (!res.ok) throw Error();
      const { id } = await res.json();
      if (turn === opening.current) {
        hide(false);
        connect(id);
        say("Local demo · refresh to reconnect");
      }
    } catch {
      say("Unable to start the local demo.");
    }
  }
  function input(name, label, object = design, change = update, type = "text") {
    const props = {
      value: object[name] ?? "",
      onChange: (e) =>
        change({
          [name]: type === "range" ? Number(e.target.value) : e.target.value,
        }),
    };
    return (
      <label key={name}>
        {label}
        {type === "range" ? " · " + object[name] : ""}
        {name === "message" ? (
          <textarea {...props} />
        ) : (
          <input type={type} {...props} min="0" max="32" />
        )}
      </label>
    );
  }
  async function copy() {
    const text = agentHandoff(design, target);
    try {
      await navigator.clipboard.writeText(text);
      say("Copied for " + target);
    } catch {
      edit(text);
      say("Select and copy the instructions below.");
    }
  }
  const inboxPatch = (patch) =>
    update({ inbox: { ...design.inbox, ...patch } });
  return (
    <div className="ag">
      <div className="ag-top">
        <div>
          <h3>Agents & Inbox</h3>
          <small>Ask, collect a response and follow the task.</small>
        </div>
        <Picker
          label="For"
          value={target}
          values={frameworks}
          set={setTarget}
        />
        <button disabled={!verified} className="ag-copy" onClick={copy}>
          Copy for AI ↗
        </button>
      </div>
      <div className="ag-grid">
        <div className="ag-editor">
          <div className="ag-row">
            {Object.entries({
              approval: "AI approval",
              reply: "Reply",
              feedback: "Rating",
              form: "Team form",
            }).map(([key, label]) => (
              <button
                key={key}
                onClick={() => {
                  apply(agentTemplate(key));
                  choose("Content");
                }}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="ag-tabs">
            {["Content", "Fields", "Style", "Inbox"].map((t) => (
              <button
                key={t}
                aria-pressed={t === tab}
                onClick={() => choose(t)}
              >
                {t}
              </button>
            ))}
          </div>
          {tab === "Content" && (
            <>
              <Picker
                label="Request"
                value={design.mode}
                values={["approval", "form"]}
                set={(mode) => update({ mode })}
              />
              <div className="ag-pair">
                {input("sender", "Sender")}
                {input("app", "Application")}
              </div>
              {input("title", "Title")}
              {input("message", "Message")}
              <div className="ag-pair">
                {input("accept", "Confirm button")}
                {input("decline", "Dismiss button")}
              </div>
              <details>
                <summary>Task states</summary>
                {["running", "success", "failure", "retry", "cancelled"].map(
                  (k) => input(k, k),
                )}
              </details>
            </>
          )}
          {tab === "Fields" && (
            <>
              {design.fields.map((f, i) => (
                <div className="ag-field" key={i}>
                  <div className="ag-pair">
                    <Picker
                      label="Type"
                      value={f.kind}
                      values={kinds}
                      set={(kind) =>
                        update({
                          fields: design.fields.map((x, k) =>
                            i === k
                              ? {
                                  ...field(kind, x.name),
                                  label: x.label,
                                  required: x.required,
                                }
                              : x,
                          ),
                        })
                      }
                    />
                    {input("name", "Field ID", f, (p) => change(i, p))}
                  </div>
                  {input("label", "Label", f, (p) => change(i, p))}
                  {f.options ? (
                    <label>
                      Choices · separated by commas
                      <input
                        value={f.options.join(",")}
                        onChange={(e) =>
                          change(i, {
                            options: e.target.value
                              .split(",")
                              .map((v) => v.trimStart()),
                          })
                        }
                      />
                    </label>
                  ) : (
                    ["text", "textarea"].includes(f.kind) &&
                    input("placeholder", "Placeholder", f, (p) => change(i, p))
                  )}
                  <div className="ag-row">
                    <label>
                      <input
                        type="checkbox"
                        checked={f.required}
                        onChange={(e) =>
                          change(i, { required: e.target.checked })
                        }
                      />{" "}
                      Required
                    </label>
                    <button
                      disabled={!i}
                      onClick={() => {
                        const fields = [...design.fields];
                        fields.splice(i - 1, 0, ...fields.splice(i, 1));
                        update({ fields });
                      }}
                    >
                      Move up
                    </button>
                    <button
                      onClick={() =>
                        update({
                          fields: design.fields.filter((_, k) => i !== k),
                        })
                      }
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}
              <button
                disabled={design.fields.length >= 10}
                onClick={() => {
                  let n = 1;
                  while (design.fields.some((f) => f.name === "field" + n)) n++;
                  update({
                    fields: [...design.fields, field("text", "field" + n)],
                  });
                }}
              >
                ＋ Add field
              </button>
            </>
          )}
          {tab === "Style" && (
            <>
              <Picker
                label="Theme"
                value={design.theme}
                values={["auto", "light", "dark"]}
                set={(theme) => update({ theme })}
              />
              {input("accent", "Accent", design, update, "color")}
              {input("radius", "Corner radius", design, update, "range")}
            </>
          )}
          {tab === "Inbox" && (
            <>
              {input("title", "Inbox title", design.inbox, inboxPatch)}
              {input("category", "Category")}
              <Picker
                label="Group by"
                value={design.inbox.groupBy}
                values={["category", "app", "sender", "none"]}
                set={(groupBy) => inboxPatch({ groupBy })}
              />
              <label>
                History limit
                <input
                  type="number"
                  min="1"
                  max="200"
                  value={design.inbox.limit}
                  onChange={(e) => inboxPatch({ limit: +e.target.value })}
                />
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={design.inbox.persist}
                  onChange={(e) => inboxPatch({ persist: e.target.checked })}
                />{" "}
                Remember on this device
              </label>
              <button
                onClick={() =>
                  notifyInbox(
                    {
                      id: crypto.randomUUID(),
                      title: "New comment on your draft",
                      category: "Messages",
                      sender: "Nora",
                      app: "Studio",
                    },
                    scope,
                  )
                }
              >
                Add sample message
              </button>
            </>
          )}
          <div className="ag-row">
            <button onClick={() => edit(JSON.stringify(design, null, 2))}>
              Edit JSON
            </button>
            <button
              disabled={!verified}
              onClick={() => {
                const a = document.createElement("a");
                a.href = URL.createObjectURL(
                  new Blob([JSON.stringify(design, null, 2)], {
                    type: "application/json",
                  }),
                );
                a.download = "agent.json";
                a.click();
                setTimeout(() => URL.revokeObjectURL(a.href), 1000);
              }}
            >
              Export
            </button>
            <button
              disabled={!verified}
              onClick={async () => {
                try {
                  const link = await copyShare("agent", { design, target });
                  if (link) edit(link);
                  say(link ? "Copy the link below" : "Link copied");
                } catch {
                  say("Design too large. Use Export.");
                }
              }}
            >
              Share link
            </button>
          </div>
          {raw !== null && (
            <>
              <textarea
                aria-label="Agent JSON"
                rows="10"
                value={raw}
                onChange={(e) => edit(e.target.value)}
              />
              <button
                onClick={() => {
                  try {
                    apply(JSON.parse(raw));
                    say("Design imported");
                  } catch (e) {
                    say(e.message);
                  }
                }}
              >
                Import JSON
              </button>
              <button onClick={() => edit(null)}>Close</button>
            </>
          )}
          <p role="status">{status}</p>
        </div>
        <div className="ag-preview">
          {!localAgent && (
            <div className="ag-row">
              <small>
                Preview forms here. To give Qwen a task and approve real
                actions,{" "}
                <a href="https://github.com/tonysantana1492/sonner-ssr/blob/v2.4.0/docs/agents.md#ask-the-local-agent">
                  set up the local agent ↗
                </a>
                .
              </small>
            </div>
          )}
          {localAgent && (
            <form className="ag-task" onSubmit={submitTask}>
              <label htmlFor="ag-task-text">Ask the local agent</label>
              <textarea
                id="ag-task-text"
                value={prompt}
                onChange={(e) => writePrompt(e.target.value)}
                rows={3}
                maxLength={2400}
                disabled={planning}
                placeholder="Write a task in your own words…"
                onKeyDown={(e) => {
                  if (e.key === "Enter" && (e.ctrlKey || e.metaKey))
                    e.currentTarget.form.requestSubmit();
                }}
              />
              <div className="ag-row">
                <small>Qwen · runs on this device</small>
                <button
                  className="ag-copy"
                  type="submit"
                  disabled={planning || !prompt.trim() || state === "running"}
                >
                  {planning ? "Thinking…" : "Send task ↗"}
                </button>
              </div>
              <details>
                <summary>Try a task</summary>
                {Object.entries({
                  "Draft a reply":
                    "Redacta una respuesta breve para confirmar una reunión mañana.",
                  "Save a note":
                    "Guarda una nota local con tres ideas para mi próxima reunión.",
                  "Inspect package":
                    "¿Qué versión de Sonner SSR tengo instalada y qué dependencias tiene?",
                  "Measure size": "Mide el tamaño de web.js con gzip y Brotli.",
                }).map(([label, value]) => (
                  <button
                    type="button"
                    key={label}
                    disabled={planning}
                    onClick={() => writePrompt(value)}
                  >
                    {label}
                  </button>
                ))}
                <p>
                  Text answers need no approval. Reading package data, measuring
                  web.js or saving a new note requires approval. No shell or
                  external services.
                </p>
              </details>
              {!planning && isAI && result && (
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(result);
                      showCopied(true);
                    } catch {
                      report("Select the response text to copy it.");
                    }
                  }}
                >
                  {copied ? "Copied" : "Copy response"}
                </button>
              )}
              {taskError && <p role="alert">{taskError}</p>}
              {planning && <p role="status">Qwen is reviewing your task…</p>}
              {!planning && isAI && (
                <p className="ag-request">{request.task}</p>
              )}
            </form>
          )}
          <div className="ag-row">
            <strong>
              {isAI ? "Qwen · SSE" : id ? "Live · SSE" : "Preview"} · {state}
            </strong>
            {live && !isAI && (
              <button disabled={!verified || planning} onClick={run}>
                Run live task
              </button>
            )}
            {!isAI && state === "running" && (
              <button
                onClick={() =>
                  id
                    ? fetch("/_agent/" + id + "/fail", { method: "POST" })
                    : demo.current.fail()
                }
              >
                Simulate failure
              </button>
            )}
            <button onClick={() => hide(!hidden)}>
              {hidden ? "Show" : "Hide"}
            </button>
            <button onClick={restart}>Reset</button>
          </div>
          {!verified && (
            <p role="alert">
              Check field IDs, choices, labels and limits.{" "}
              {(() => {
                try {
                  agentFlow(design);
                } catch (e) {
                  return e.message;
                }
              })()}
            </p>
          )}
          <div ref={stage} hidden={!activeDesign || hidden || planning} />
          <div ref={inbox} hidden={!verified} />
        </div>
      </div>
    </div>
  );
}
