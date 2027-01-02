import{a as A,b as W}from"./YZ57XNBH.js";import{a as k,b as F,c as y,d as x,n as T,o as j,p as I,q as R,r as P}from"./F4VRK7YM.js";var b=v=>v==="Quick start"?"index.html":v.toLowerCase().replace(/[^a-z0-9]+/g,"-")+".html",O=v=>v+" | Sonner SSR";var m=k(F());var M=[["Start",[["Quick start","Four steps to a message that your server sends and the next page shows.",[{demo:!0},{h:"1. Install it"},{p:"Run this in your project. You need Next.js 16 and React 19. On something else? Go to [Any backend]."},{code:[["Terminal","npm install sonner-ssr"]],at:"term"},{h:"2. Create a secret"},{p:"Your server signs every message with it, so nobody can change one on the way. Save the result as `SONNER_SSR_SECRET` on your server. Never give it a `NEXT_PUBLIC_` name."},{code:[["Terminal","openssl rand -hex 32"]],at:"term"},{h:"3. Add it to your layout"},{p:"Once is enough. Every page inside this layout can now receive messages."},{code:[["app/layout.tsx",`import 'sonner-ssr/presets.css';
import { Toaster } from 'sonner-ssr/json/next';

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <Toaster />
      </body>
    </html>
  );
}`]],at:"page"},{h:"4. Send your first message"},{p:"Save first, then send. The message waits for the next page and shows there."},{code:[["app/profile/actions.ts",`'use server';
import { toast } from 'sonner-ssr/json/server';

export async function save(form: FormData) {
  await updateProfile(form);
  await toast.success('Profile saved', { redirect: '/profile' });
}`,{code:"await toast.success('Profile saved', { redirect: '/profile' })",doc:{version:1,type:"success",content:[{kind:"row",gap:12,children:[{kind:"icon",name:"success",size:32},{kind:"column",gap:2,children:[{kind:"title",text:"Profile saved"},{kind:"description",text:"Sent before the page changed"}]}]}]}}]],at:"server"},{note:"In a hurry? `npx sonner-ssr init` does the first three steps with a simpler toaster. Swap it for the one in step 3 when you want [Your own design]."}]],["How it works","Your server sends a message, changes it and can take it back. Press the lines to see it.",[{play:{file:"invoice.ts",start:0,next:{"0":[1,2,3],"1":[2,3],"2":[0],"3":[0]},lines:[["const job = toast.live('Preparing your invoice')","Send",{version:1,type:"info",content:[{kind:"row",gap:12,children:[{kind:"icon",url:"/icons/spinner.svg",size:32},{kind:"column",gap:2,children:[{kind:"title",text:"Preparing your invoice"},{kind:"description",text:"It takes a few seconds"}]}]}],behavior:{sticky:!0}}],["job.progress(60)","Change",{version:1,type:"info",content:[{kind:"row",gap:12,children:[{kind:"icon",url:"/icons/spinner.svg",size:32},{kind:"column",gap:2,children:[{kind:"title",text:"Preparing your invoice"},{kind:"progress",value:60,label:"60%"}]}]}],behavior:{sticky:!0}}],["job.finish(ready)","Finish",{version:1,type:"success",content:[{kind:"row",gap:12,children:[{kind:"icon",name:"success",size:32},{kind:"column",gap:2,children:[{kind:"title",text:"Your invoice is ready"},{kind:"description",text:"Order 1042, $49.00"}]}]}],behavior:{sticky:!0}}],["job.dismiss()","Take back",null]]}},{h:"Your server sends"},{p:"One line, next to the work it talks about. No event names to agree on, and nothing to import in the page you came from."},{h:"Your server changes it"},{p:"The message is still yours after it lands. Move its progress, turn it into an error or take it back. People see one card change, never a pile of new ones. Read [Live jobs]."},{h:"Your server hears the answer"},{p:"When someone presses a button, your server gets it, checks it and decides what the card says next. Read [Buttons and answers]."},{h:"How a message travels"},{p:"You choose by where the person will be when it arrives."},{table:[["They will be","Use","It travels in"],[["On the next page","`toast.success()` with a redirect","A signed cookie that lasts 30 seconds"],["On the same page","`createFlash()` returned from your action","The answer to the form"],["Watching something run","`toast.live()` or `createJob()`","An open connection, SSE or WebSocket"],["On a site without Next.js","JSON from any backend","A normal request or SSE"],["Somewhere else","`createNotifier()`","Push, email, Slack or Discord"]]]}]]]],["Send",[["Status messages","Tell people how it went, in one line.",[{p:"Four functions, one for each kind of news. Run each one."},{code:[["Success",`import { toast } from 'sonner-ssr/json/server';

await toast.success('Order shipped');`,{code:"await toast.success('Order shipped')",doc:{version:1,type:"success",content:[{kind:"row",gap:12,children:[{kind:"icon",name:"success",size:32},{kind:"column",gap:2,children:[{kind:"title",text:"Order shipped"}]}]}]}}],["Error",`import { toast } from 'sonner-ssr/json/server';

await toast.error('Payment declined', {
  description: 'The bank refused the card ending 4242',
});`,{code:"await toast.error('Payment declined', { description })",doc:{version:1,type:"error",content:[{kind:"row",gap:12,children:[{kind:"icon",name:"error",size:32},{kind:"column",gap:2,children:[{kind:"title",text:"Payment declined"},{kind:"description",text:"The bank refused the card ending 4242"}]}]}]}}],["Warning",`import { toast } from 'sonner-ssr/json/server';

await toast.warning('Storage is almost full', {
  description: '3 GB left of 50 GB',
});`,{code:"await toast.warning('Storage is almost full', { description })",doc:{version:1,type:"warning",content:[{kind:"row",gap:12,children:[{kind:"icon",name:"warning",size:32},{kind:"column",gap:2,children:[{kind:"title",text:"Storage is almost full"},{kind:"description",text:"3 GB left of 50 GB"}]}]}]}}],["Information",`import { toast } from 'sonner-ssr/json/server';

await toast.info('Maintenance tonight', {
  description: '23:00 to 23:15, Lisbon time',
});`,{code:"await toast.info('Maintenance tonight', { description })",doc:{version:1,type:"info",content:[{kind:"row",gap:12,children:[{kind:"icon",name:"info",size:32},{kind:"column",gap:2,children:[{kind:"title",text:"Maintenance tonight"},{kind:"description",text:"23:00 to 23:15, Lisbon time"}]}]}]}}]],at:"server"},{h:"Options"},{table:[["Option","What it does","Limit"],[["`description`","A second line","480 characters"],["`duration`","How long it stays, in milliseconds","1 to 120,000"],["`redirect`","Sends, then moves to a page of your site","A path that starts with `/`"],["`id`","Your own name for this message","64 letters, digits, `_` or `-`"],["`metadata`","Small values your page can read","12 entries"]]]},{p:"Titles can have 240 characters. People read about ten words, so keep them short."},{h:"Say how the work ended"},{p:"Give it the work and both endings. If it fails, the error message is queued and the error is thrown again, so catch it if the page should still answer."},{code:[["app/profile/actions.ts",`import { toast } from 'sonner-ssr/json/server';

await toast.promise(saveProfile(form), {
  success: 'Profile saved',
  error: 'We could not save your profile',
  redirect: '/profile',
});`,{code:"await toast.promise(saveProfile(form), { success, error })",doc:{version:1,type:"success",content:[{kind:"row",gap:12,children:[{kind:"icon",name:"success",size:32},{kind:"column",gap:2,children:[{kind:"title",text:"Profile saved"}]}]}]}}]],at:"server"}]],["Redirects","The page changes. The message stays.",[{demo:!0},{p:"A message made in the browser disappears with the page. One from your server travels with the redirect and shows when the new page opens."},{h:"From a Server Action"},{p:"Send and move in one line. Always wait for it."},{code:[["app/orders/actions.ts",`'use server';
import { toast } from 'sonner-ssr/json/server';

export async function ship(id: string) {
  await courier.book(id);
  await toast.success('Order shipped', { redirect: '/orders' });
}`,{code:"await toast.success('Order shipped', { redirect: '/orders' })",doc:{version:1,type:"success",content:[{kind:"row",gap:12,children:[{kind:"icon",name:"success",size:32},{kind:"column",gap:2,children:[{kind:"title",text:"Order shipped"},{kind:"description",text:"It arrives on Thursday"}]}]}]}}]],at:"server"},{h:"From a Route Handler"},{p:"Send first, then answer with a 303."},{code:[["app/orders/route.ts",`import { toast } from 'sonner-ssr/json/server';

export async function POST(request: Request) {
  await createOrder(await request.formData());
  await toast.success('Order placed');
  return new Response(null, {
    status: 303,
    headers: { Location: '/orders' },
  });
}`,{code:"await toast.success('Order placed')",doc:{version:1,type:"success",content:[{kind:"row",gap:12,children:[{kind:"icon",name:"success",size:32},{kind:"column",gap:2,children:[{kind:"title",text:"Order placed"}]}]}]}}]],at:"server"},{h:"For one session only"},{p:"By default any tab of this browser can show the message. Give both sides the same scope to tie it to a session. Work it out on your server, never from a form field."},{code:[["The action",`import { createJsonServer } from 'sonner-ssr/json/server';

const scope = JSON.stringify([tenant.id, session.id]);
const { toast } = createJsonServer({ scope });
await toast.info('Changes saved');`],["The layout",`import { Toaster } from 'sonner-ssr/json/next';

const scope = JSON.stringify([tenant.id, session.id]);
return <Toaster scope={scope} />;`,null,"page"]],at:"server"},{note:"Send only from Server Actions and Route Handlers. Next.js does not let a page set cookies while it renders."}]],["Forms on the same page","Answer a form without leaving it.",[{p:"When the form stays where it is, return the message from your action. It needs no cookie and no secret."},{code:[["app/validate.ts",`'use server';
import { createFlash, type Flash } from 'sonner-ssr';

export async function validate(_: Flash | null, form: FormData) {
  return String(form.get('email')).includes('@')
    ? createFlash('success', 'We’ll write to you soon')
    : createFlash('error', 'That email is missing an @');
}`,{code:"return createFlash('error', 'That email is missing an @')",doc:{version:1,type:"error",content:[{kind:"row",gap:12,children:[{kind:"icon",name:"error",size:32},{kind:"column",gap:2,children:[{kind:"title",text:"That email is missing an @"}]}]}]}}]],at:"server"},{h:"Show it in the form"},{p:"The hook shows each answer once, even if React renders again."},{code:[["app/form.tsx",`'use client';
import { useActionState } from 'react';
import { useFlash } from 'sonner-ssr/client';
import { sonnerAdapter } from 'sonner-ssr/sonner';
import { validate } from './validate';

export function Subscribe() {
  const [answer, action] = useActionState(validate, null);
  useFlash(answer, sonnerAdapter());
  return (
    <form action={action}>
      <input name="email" aria-label="Email" />
      <button type="submit">Subscribe</button>
    </form>
  );
}`]],at:"page"},{h:"Return a whole design"},{p:"To answer with [Your own design], return the checked document and show it in the page."},{code:[["Your server",`import { parseNotification } from 'sonner-ssr/json';

return parseNotification(design);`],["Your page",`import { showNotification } from 'sonner-ssr/json/client';

showNotification(answer);`,null,"page"]],at:"server"}]],["Your own design","Pictures, buttons, colours. All written on your server.",[{p:"A message is a small document: what it says, how it looks and how it behaves. Your server builds it, checks it and sends it."},{code:[["Short form",`import { toast } from 'sonner-ssr/json/server';

await toast.send({
  type: 'success',
  title: 'Order shipped',
  description: 'It arrives on Thursday',
  icon: '/icons/vase.webp',
  appearance: { theme: 'dark', radius: 20 },
});`,{code:"await toast.send({ type: 'success', title: 'Order shipped' })",doc:{version:1,type:"success",content:[{kind:"row",gap:12,children:[{kind:"image",url:"/photos/vase.webp",size:48},{kind:"column",gap:2,children:[{kind:"title",text:"Order shipped"},{kind:"description",text:"It arrives on Thursday"}]}]}],appearance:{theme:"dark",radius:20}}}],["Full form",`import { toast } from 'sonner-ssr/json/server';

await toast.send({
  version: 1,
  type: 'info',
  content: [
    { kind: 'image', url: '/photos/map.webp', size: 320 },
    { kind: 'title', text: 'Your courier is 4 minutes away' },
    { kind: 'description', text: 'Tomás, on a blue bicycle' },
  ],
});`,{code:"await toast.send(courier)",doc:{version:1,type:"info",content:[{kind:"image",url:"/photos/map.webp",alt:"The route to your door",size:320},{kind:"title",text:"Your courier is 4 minutes away"},{kind:"description",text:"Tomás, on a blue bicycle"}]}}]],at:"server"},{h:"What it can contain"},{p:"Put these in `content`, in order. Whatever you put in `expanded` opens when people ask for more."},{table:[["Block","For"],[["`title`, `description`, `text`, `badge`","Words. Each takes `size`, `weight` and `color`"],["`icon`, `avatar`, `image`","Pictures, from a `url`. An `icon` also takes an `svg`"],["`progress`","A bar from 0 to 100"],["`row`, `column`","Placing blocks side by side or stacked"],["`divider`, `spacer`","A line, or some air"],["`expandable`","Details people can open"],["`actions`","Buttons. `divider: true` draws a line above them. See [Buttons and answers]"]]]},{h:"How it looks and behaves"},{table:[["Field","Values"],[["`appearance.theme`","`light`, `dark` or `system`"],["`appearance.position`","`top` or `bottom`, then `left`, `center` or `right`"],["`appearance.accent`, `background`, `foreground`","Colours, as hex"],["`appearance.radius`, `padding`, `font`","Shape and typeface"],["`appearance.glow`","`true` runs a light around the card as it arrives"],["`behavior.duration`, `sticky`","How long it stays, or until it’s closed"],["`behavior.progress`","The countdown around the edge"],["`behavior.closeButton`, `gestures`","Ways to close it"]]]},{h:"Keep big designs on your server"},{p:"A message in a cookie has room for 2,300 bytes. Save larger designs as templates and send only their name and values."},{code:[["notifications.ts",`import { createJsonServer } from 'sonner-ssr/json/server';
import courier from './courier.json';

export const templates = { courier };
export const { toast } = createJsonServer({ templates });

// Later, in a Server Action
await toast.template('courier', { minutes: 4 });`,{code:"await toast.template('courier', { minutes: 4 })",doc:{version:1,type:"info",content:[{kind:"image",url:"/photos/map.webp",alt:"The route to your door",size:320},{kind:"title",text:"Your courier is 4 minutes away"},{kind:"description",text:"Tomás, on a blue bicycle"}]}}],["app/layout.tsx",`import { Toaster } from 'sonner-ssr/json/next';
import { templates } from './notifications';

<Toaster templates={templates} />`,null,"page"]],at:"server"},{note:"Write `{{minutes}}` in the JSON where the value goes. To draw a design by eye, use the Playground and copy its code."}]],["Any backend","Python, PHP, Go or anything that can answer with JSON.",[{p:"Your backend answers with JSON. The page needs one element. This works with Vue, Svelte, Angular or plain HTML."},{h:"1. Answer with a message"},{code:[["Python",`def do_GET(self):
    doc = {
        "version": 1,
        "type": "success",
        "content": [{"kind": "title", "text": "Profile saved"}],
    }
    self.send_response(200)
    self.send_header("Content-Type", "application/json")
    self.end_headers()
    self.wfile.write(json.dumps(doc).encode())`,{code:"self.wfile.write(json.dumps(doc).encode())",doc:{version:1,type:"success",content:[{kind:"row",gap:12,children:[{kind:"icon",name:"success",size:32},{kind:"column",gap:2,children:[{kind:"title",text:"Profile saved"}]}]}]}}],["PHP",`<?php
header('Content-Type: application/json');

echo json_encode([
  'version' => 1,
  'type' => 'success',
  'content' => [
    ['kind' => 'title', 'text' => 'Profile saved'],
  ],
]);`,{code:"echo json_encode($notification)",doc:{version:1,type:"success",content:[{kind:"row",gap:12,children:[{kind:"icon",name:"success",size:32},{kind:"column",gap:2,children:[{kind:"title",text:"Profile saved"}]}]}]}}],["Go",`func notify(w http.ResponseWriter, r *http.Request) {
  w.Header().Set("Content-Type", "application/json")
  json.NewEncoder(w).Encode(map[string]any{
    "version": 1,
    "type":    "success",
    "content": []any{
      map[string]string{"kind": "title", "text": "Profile saved"},
    },
  })
}`,{code:"json.NewEncoder(w).Encode(notification)",doc:{version:1,type:"success",content:[{kind:"row",gap:12,children:[{kind:"icon",name:"success",size:32},{kind:"column",gap:2,children:[{kind:"title",text:"Profile saved"}]}]}]}}],["Laravel",`Route::get('/notification', fn () => response()->json([
  'version' => 1,
  'type' => 'success',
  'content' => [
    ['kind' => 'title', 'text' => 'Profile saved'],
  ],
]));`,{code:"response()->json($notification)",doc:{version:1,type:"success",content:[{kind:"row",gap:12,children:[{kind:"icon",name:"success",size:32},{kind:"column",gap:2,children:[{kind:"title",text:"Profile saved"}]}]}]}}]],at:"server"},{h:"2. Add the element"},{p:"For plain HTML, copy `node_modules/sonner-ssr/dist/web.js` to your public files. It brings its own styles."},{code:[["HTML",`<sonner-notifications></sonner-notifications>

<script type="module">
  import '/web.js';
  const host = document.querySelector('sonner-notifications');
  const answer = await fetch('/notification');
  if (answer.ok) host.show(await answer.json());
<\/script>`],["Vue",`<script setup>
import 'sonner-ssr/web';
defineProps(['doc']);
<\/script>

<template>
  <sonner-notifications :notification.prop="doc" />
</template>`],["Svelte",`<script>
  import 'sonner-ssr/web';
  let { doc } = $props();
<\/script>

<sonner-notifications notification={doc}></sonner-notifications>`],["Angular",`import 'sonner-ssr/web';
import { Component, CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';

@Component({
  selector: 'app-alerts',
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  template: '<sonner-notifications [notification]="doc" />',
})
export class Alerts {
  doc: unknown = null;
}`]],at:"page"},{note:"Vue needs to know the tag is not one of its own. Add it to `isCustomElement` in your Vue compiler options."},{h:"3. Keep it live"},{p:"Point the element at a stream and your backend can change the card whenever it likes. Each update is one `data:` line followed by an empty line."},{code:[["In your page",'<sonner-notifications src="/events"></sonner-notifications>'],["What your server streams",'data: {"id":"report","seq":2,"state":"working","sentAt":1797753600000,"done":false,"notification":{…}}',null,"server"]],at:"page"},{table:[["Field","What it is"],[["`id`","The same for every update of one card"],["`seq`","One more each time. Older ones are ignored"],["`state`","A name for where the work is"],["`sentAt`","The time, in milliseconds"],["`done`","`true` on the last one, which closes the stream"],["`notification`","The whole card, or `null` to take it back"]]]}]]]],["Change",[["Live jobs","One card that follows the work until it’s done.",[{play:{file:"upload.ts",start:0,next:{"0":[1,2,3,4],"1":[1,2,3,4],"2":[1,2,3,4],"3":[0],"4":[0]},lines:[["const job = toast.live('Uploading 8 photos')","Send",{version:1,type:"info",content:[{kind:"row",gap:12,children:[{kind:"icon",url:"/icons/file.webp",size:40},{kind:"column",gap:2,children:[{kind:"title",text:"Uploading 8 photos"},{kind:"description",text:"Starting"}]}]}],behavior:{sticky:!0}}],["job.progress(38)","38%",{version:1,type:"info",content:[{kind:"row",gap:12,children:[{kind:"icon",url:"/icons/file.webp",size:40},{kind:"column",gap:2,children:[{kind:"title",text:"Uploading 8 photos"},{kind:"progress",value:38,label:"3 of 8"}]}]}],behavior:{sticky:!0}}],["job.progress(74)","74%",{version:1,type:"info",content:[{kind:"row",gap:12,children:[{kind:"icon",url:"/icons/file.webp",size:40},{kind:"column",gap:2,children:[{kind:"title",text:"Uploading 8 photos"},{kind:"progress",value:74,label:"6 of 8"}]}]}],behavior:{sticky:!0}}],["job.finish(uploaded)","Done",{version:1,type:"success",content:[{kind:"row",gap:12,children:[{kind:"icon",name:"success",size:32},{kind:"column",gap:2,children:[{kind:"title",text:"8 photos uploaded"},{kind:"description",text:"Saved to Weekend in Lisbon"}]}]}],behavior:{sticky:!0}}],["job.dismiss()","Take back",null]]}},{p:"Start a job when the work starts. Every line you call changes the card already on the screen."},{h:"1. Start the job"},{p:"Keep it where your route can find it again, under the person who owns it."},{code:[["lib/jobs.ts",`import { toast, type LiveJob } from 'sonner-ssr/live/server';

export const jobs = new Map<string, LiveJob>();

export async function uploadPhotos(owner: string, photos: File[]) {
  const job = toast.live('Uploading ' + photos.length + ' photos');
  jobs.set(owner, job);
  for (const [i, photo] of photos.entries()) {
    await store(photo);
    job.progress(Math.round(((i + 1) / photos.length) * 100));
  }
  job.success(photos.length + ' photos uploaded');
}`,{code:"const job = toast.live('Uploading 8 photos')",doc:{version:1,type:"info",content:[{kind:"row",gap:12,children:[{kind:"icon",url:"/icons/file.webp",size:40},{kind:"column",gap:2,children:[{kind:"title",text:"Uploading 8 photos"},{kind:"progress",value:38,label:"3 of 8"}]}]}],behavior:{sticky:!0}},next:{version:1,type:"success",content:[{kind:"row",gap:12,children:[{kind:"icon",name:"success",size:32},{kind:"column",gap:2,children:[{kind:"title",text:"8 photos uploaded"},{kind:"description",text:"Saved to Weekend in Lisbon"}]}]}],behavior:{sticky:!0}},nextCode:"job.success('8 photos uploaded')"}]],at:"server"},{h:"2. Add the route"},{p:"One route sends updates and receives answers. You decide who may see which job."},{code:[["app/events/route.ts",`import { liveRoutes } from 'sonner-ssr/live/server';
import { jobs } from '@/lib/jobs';

export const { GET, POST } = liveRoutes({
  origin: process.env.APP_ORIGIN!,
  async resolve(request) {
    const user = await signedInUser(request);
    return user ? (jobs.get(user.id) ?? null) : null;
  },
  async handle(request, event, frame) {
    await mayDo(request, event, frame.id);
  },
});`]],at:"server"},{h:"3. Listen in the page"},{p:"If your layout already has the Toaster from [Quick start], add only this."},{code:[["app/upload/live.tsx",`'use client';
import { LiveNotifications } from 'sonner-ssr/live/client';

export function Uploads() {
  return <LiveNotifications url="/events" />;
}`]],at:"page"},{h:"When the connection drops"},{p:"The work goes on. When the page connects again it gets the latest card, not the ones it missed."},{note:"Jobs live in the memory of one process. With several, save each state yourself and share updates with `redisPublisher` and `redisSubscriber`."}]],["Fail and retry","Say what went wrong and let people fix it from the card.",[{play:{file:"upload.ts",start:1,on:{retry:2,cancel:4},next:{"0":[1,3],"1":[2,4],"2":[1,3],"3":[0],"4":[0]},lines:[["const job = createJob(upload)","Working",{version:1,type:"info",content:[{kind:"row",gap:12,children:[{kind:"icon",url:"/icons/file.webp",size:40},{kind:"column",gap:2,children:[{kind:"title",text:"Uploading 8 photos"},{kind:"description",text:"You can leave, it keeps going"}]}]}],behavior:{sticky:!0}}],["job.send('fail')","Stopped",{version:1,type:"error",content:[{kind:"row",gap:12,children:[{kind:"icon",url:"/icons/file.webp",size:40},{kind:"column",gap:2,children:[{kind:"title",text:"Upload stopped"},{kind:"progress",value:62,label:"5 of 8"}]}]},{kind:"actions",layout:"bottom",items:[{type:"custom",label:"Retry",value:"retry",close:!1},{type:"custom",label:"Cancel",value:"cancel",close:!1}]}],behavior:{sticky:!0}}],["job.send('retry')","Working",{version:1,type:"info",content:[{kind:"row",gap:12,children:[{kind:"icon",url:"/icons/file.webp",size:40},{kind:"column",gap:2,children:[{kind:"title",text:"Uploading 8 photos"},{kind:"description",text:"You can leave, it keeps going"}]}]}],behavior:{sticky:!0}}],["job.send('complete')","Ready",{version:1,type:"success",content:[{kind:"row",gap:12,children:[{kind:"icon",name:"success",size:32},{kind:"column",gap:2,children:[{kind:"title",text:"8 photos uploaded"},{kind:"description",text:"Saved to Weekend in Lisbon"}]}]}],behavior:{sticky:!0}}],["job.send('cancel')","Taken back",null]]}},{p:"Things break halfway. Draw every state once and say what leads where. After that, your server only names what happened."},{h:"1. Draw the states"},{p:"Each state has its card and the events that leave it. A button uses the name of its event as `value`. `$dismiss` takes the card back."},{code:[["upload.json",`{
  "version": 1,
  "initial": "working",
  "states": {
    "working": {
      "notification": { … },
      "on": { "fail": "stopped", "complete": "ready" }
    },
    "stopped": {
      "notification": {
        "version": 1,
        "type": "error",
        "content": [
          { "kind": "title", "text": "Upload stopped" },
          { "kind": "actions", "items": [
            { "type": "custom", "label": "Retry",
              "value": "retry", "close": false }
          ] }
        ]
      },
      "on": { "retry": "working", "cancel": "$dismiss" }
    },
    "ready": { "notification": { … }, "on": {} }
  }
}`]],at:"server"},{h:"2. Name what happens"},{code:[["upload.ts",`import { createJob } from 'sonner-ssr/live/server';
import upload from './upload.json';

const job = createJob(upload);

storage.on('progress', (percent) => job.progress(percent));
storage.on('error', () => job.send('fail'));
storage.on('end', () => job.send('complete'));`,{code:"job.send('fail')",doc:{version:1,type:"error",content:[{kind:"row",gap:12,children:[{kind:"icon",url:"/icons/file.webp",size:40},{kind:"column",gap:2,children:[{kind:"title",text:"Upload stopped"},{kind:"progress",value:62,label:"5 of 8"}]}]},{kind:"actions",layout:"bottom",items:[{type:"custom",label:"Retry",value:"retry",close:!1},{type:"custom",label:"Cancel",value:"cancel",close:!1}]}],behavior:{sticky:!0}}}]],at:"server"},{h:"3. Do the work again"},{p:"`handle` runs before the card changes. If it throws, the card stays as it was."},{code:[["app/events/route.ts",`import { liveRoutes } from 'sonner-ssr/live/server';

export const { GET, POST } = liveRoutes({
  origin: process.env.APP_ORIGIN!,
  resolve: (request) => findOwnedJob(request),
  async handle(request, event, frame) {
    await mayDo(request, event, frame.id);
    if (event === 'retry') await queue.add('upload', frame.id);
  },
});`]],at:"server"},{note:"`parseFlow` from `sonner-ssr/flow` checks the whole file. It finds events that lead nowhere before your users do."}]]]],["Listen",[["Buttons and answers","A press on the card is a message back to your server.",[{p:"Press a button on the card you send and watch the bar at the bottom. That line is what your server receives."},{code:[["release.ts",`import { createJob } from 'sonner-ssr/live/server';

const card = {
  version: 1,
  type: 'info',
  content: [
    { kind: 'title', text: 'Maya Chen' },
    { kind: 'description', text: 'Can we ship the new icons today?' },
    { kind: 'actions', items: [
      { type: 'custom', label: 'Yes, ship it', value: 'ship', close: false },
      { type: 'custom', label: 'Not yet', value: 'wait', close: false },
    ] },
  ],
};

const job = createJob({
  version: 1,
  initial: 'asking',
  states: {
    asking: { notification: card, on: { ship: '$dismiss', wait: '$dismiss' } },
  },
});`,{code:"const job = createJob(question)",doc:{version:1,type:"info",content:[{kind:"row",gap:12,children:[{kind:"avatar",url:"/people/maya.webp",size:40},{kind:"column",gap:2,children:[{kind:"title",text:"Maya Chen"},{kind:"description",text:"Can we ship the new icons today?"}]}]},{kind:"actions",layout:"bottom",items:[{type:"custom",label:"Yes, ship it",value:"ship",close:!1},{type:"custom",label:"Not yet",value:"wait",close:!1}]}]}}]],at:"server"},{h:"What your server receives"},{p:"A small POST to the same route, with the name of the button and nothing else to trust."},{code:[["POST /events",'{ "id": "job_7f3a", "seq": 1, "event": "ship" }']],at:"server"},{p:"`liveRoutes` turns away answers from another site, answers to a card that has already changed, and events that card does not offer. Who may press it is up to you, in `handle`."},{h:"Buttons that need no server"},{p:"Some things finish in the page. Only `custom` buttons are sent to your server."},{table:[["Type","What it does"],[["`link`","Opens a page"],["`copy`","Copies `value`"],["`share`","Opens the share menu, or copies the link"],["`download`","Saves a file"],["`dismiss`","Closes the card"],["`custom`","Sends `value` to your server"]]]},{p:"Add `confirm: true` to ask twice, and `color` for something risky."},{h:"Your own connection"},{p:"Using WebSocket, or no React? The element tells you when a button is pressed."},{code:[["socket.js",`socket.addEventListener('message', (e) => host.receive(e.data));

host.addEventListener('sonner-action', (e) => {
  if (!e.detail.command) return;
  e.preventDefault();
  socket.send(JSON.stringify(e.detail.command));
});`]],at:"page"}]],["Approvals and forms","Stop, ask, and go on with the answer.",[{play:{file:"agent.ts",start:0,on:{approve:1,reject:3},next:{"0":[3],"1":[2,3],"2":[0],"3":[0]},hint:"Your server can’t go on until you press Approve on the card.",lines:[["createAgentJob(release, id, store)","Asks",{version:1,type:"info",content:[{kind:"row",gap:12,children:[{kind:"icon",url:"/icons/deploy.webp",size:40},{kind:"column",gap:2,children:[{kind:"title",text:"Release agent"},{kind:"description",text:"May I deploy version 2.4?"}]}]},{kind:"actions",layout:"bottom",items:[{type:"custom",label:"Approve",value:"approve",close:!1},{type:"custom",label:"Reject",value:"reject",close:!1}]}],behavior:{sticky:!0}}],["job.progress(40)","Working",{version:1,type:"info",content:[{kind:"row",gap:12,children:[{kind:"icon",url:"/icons/deploy.webp",size:40},{kind:"column",gap:2,children:[{kind:"title",text:"Deploying version 2.4"},{kind:"progress",value:40,label:"40%"}]}]}],behavior:{sticky:!0}}],["job.complete()","Done",{version:1,type:"success",content:[{kind:"row",gap:12,children:[{kind:"icon",name:"success",size:32},{kind:"column",gap:2,children:[{kind:"title",text:"Version 2.4 is live"},{kind:"description",text:"Approved by you"}]}]}],behavior:{sticky:!0}}],["job.cancel()","Declined",{version:1,type:"info",content:[{kind:"row",gap:12,children:[{kind:"icon",name:"info",size:32},{kind:"column",gap:2,children:[{kind:"title",text:"Deploy stopped"},{kind:"description",text:"Nothing changed"}]}]}],behavior:{sticky:!0}}]]}},{p:"An agent or a long task can stop and ask. The question waits on the screen, and nothing runs until someone answers."},{h:"1. Ask"},{p:"Start from a ready question and change the words and the fields."},{code:[["agent.ts",`import { agentTemplate } from 'sonner-ssr/agent';
import { createAgentJob } from 'sonner-ssr/agent/server';

export const release = {
  ...agentTemplate('approval'),
  title: 'May I deploy version 2.4?',
  message: 'All 214 tests passed.',
  accept: 'Approve',
  decline: 'Reject',
  running: 'Deploying version 2.4',
  success: 'Version 2.4 is live',
  cancelled: 'Deploy stopped',
  fields: [],
};

export const ask = (taskId: string) =>
  createAgentJob(release, taskId, store);`,{code:"createAgentJob(release, id, store)",doc:{version:1,type:"info",content:[{kind:"row",gap:12,children:[{kind:"icon",url:"/icons/deploy.webp",size:40},{kind:"column",gap:2,children:[{kind:"title",text:"Release agent"},{kind:"description",text:"May I deploy version 2.4?"}]}]},{kind:"actions",layout:"bottom",items:[{type:"custom",label:"Approve",value:"approve",close:!1},{type:"custom",label:"Reject",value:"reject",close:!1}]}],behavior:{sticky:!0}}}]],at:"server"},{h:"2. Act on the answer"},{p:"Answers arrive already checked against your fields. Check who is asking, then queue the work."},{code:[["app/tasks/[id]/route.ts",`import { agentRoutes } from 'sonner-ssr/agent/server';

export const { GET, POST } = agentRoutes({
  origin: process.env.APP_ORIGIN!,
  resolve: (request) => findOwnedTask(request),
  async handle(request, event, answers, frame) {
    await mayDecide(request, frame.id, event);
    if (event === 'approve') await enqueueOnce(frame.id, answers);
  },
});`]],at:"server"},{p:"Your worker then calls `job.progress(40)`, `job.complete()` or `job.fail()`."},{h:"Ask for more than yes or no"},{table:[["Field","People see"],[["`text`, `textarea`","A line or a box to write in"],["`choice`, `select`","A short or a long list"],["`checkbox`","One thing to agree to"],["`rating`","Stars"]]]},{h:"3. Show it in the page"},{p:"Give it an element and the tasks this person still has open. It adds an [Inbox] below."},{code:[["tasks.ts",`import { mountWorkspace } from 'sonner-ssr/agent/client';

const { scope, design, jobs } = await (await fetch('/api/my-tasks')).json();
const stop = mountWorkspace(document.querySelector<HTMLElement>('#tasks')!, {
  scope,
  design,
  jobs,
});`]],at:"page"},{note:"`store` keeps the question if your server restarts. There is a working SQLite example in `examples/agents`."}]]]],["Deliver",[["The right moment","Nobody likes to be interrupted.",[{p:"For messages your page sends itself, with `notify()`. A small queue decides when to show them. Mount this one for them, and keep the usual Toaster for what your server sends."},{code:[["app/notifications.tsx",`'use client';
import 'sonner-ssr/presets.css';
import { Toaster } from 'sonner-ssr/smart';

export function Notifications({ session }: { session: string }) {
  return <Toaster smart scope={session} />;
}`],["When your page has something to say",`import { notify } from 'sonner-ssr/smart';

notify(message, { scope: session });`]],at:"page"},{h:"It waits while people type"},{p:"The message holds until they leave the field. It also waits while the tab is hidden."},{scene:"typing"},{h:"It turns five into one"},{p:"Give related messages the same `group`. People see the last one and how many there were."},{scene:"repeats"},{code:[["chat.ts","notify(message, { scope: session, group: 'lisbon' });"]],at:"page"},{h:"It holds on with no connection"},{p:"Add `persist` to keep waiting messages through a reload, for up to a day."},{scene:"offline"},{code:[["app/notifications.tsx","<Toaster smart persist scope={session} />"]],at:"page"},{h:"It speaks once across tabs"},{p:"However many tabs are open, only one of them shows the message."},{scene:"tabs"},{h:"When it can’t wait"},{p:"A `critical` message shows at once, even while someone is typing."},{code:[["alarm.ts","notify(alarm, { scope: session, critical: true });"]],at:"page"},{note:"The queue is for ordinary messages. [Live jobs] skip it and keep their own order."}]],["Inbox","Nothing is lost when a card closes.",[{scene:"inbox"},{p:"A place for everything people missed. [Live jobs] and questions add themselves. Add anything else with one line."},{code:[["React",`'use client';
import { NotificationInbox } from 'sonner-ssr/inbox/react';

export function Inbox({ session }: { session: string }) {
  return <NotificationInbox scope={session} />;
}`],["Any page",`import { mountInbox } from 'sonner-ssr/inbox';

const stop = mountInbox(
  document.querySelector<HTMLElement>('#inbox')!,
  { title: 'Inbox', limit: 40, groupBy: 'category', persist: true },
  { scope: session },
);`]],at:"page"},{h:"What people can do"},{p:"Search, look only at unread or active messages, mark everything as read, and open one again."},{h:"Add something yourself"},{code:[["inbox.ts",`import { notifyInbox } from 'sonner-ssr/inbox';

notifyInbox({ id: 'invoice_1042', title: 'Your invoice is ready' }, session);`]],at:"page"},{h:"When they sign out"},{p:"The Inbox lives in this browser: titles, times and what was read. Clear it when the session ends."},{code:[["sign-out.ts",`import { clearInbox } from 'sonner-ssr/inbox';

clearInbox(session);`]],at:"page"},{note:"It keeps up to 200 messages. It does not travel between devices, so keep anything that matters in your own database too."}]],["Push, email and chat","The same message, beyond the page.",[{scene:"channels"},{p:"Not everyone has your page open. Send the same message to the places where they are."},{code:[["notify.ts",`import { createNotifier, email, push, webhook } from 'sonner-ssr/channels';

export const notify = createNotifier({
  email: email(({ subject, text }) => mailer.send({ to, subject, text })),
  push: push((message) => sendPush(subscription, message)),
  slack: webhook('slack', process.env.SLACK_URL!),
  discord: webhook('discord', process.env.DISCORD_URL!),
});`]],at:"server"},{h:"Send it"},{p:"Choose the channels each time. One that fails does not stop the others."},{code:[["orders.ts",`const results = await notify(orderReady, ['push', 'email', 'slack']);

for (const { channel, ok, error } of results.filter((r) => !r.ok))
  console.error(channel, error);`,{code:"await notify(orderReady, ['push', 'email', 'slack'])",doc:{version:1,type:"success",content:[{kind:"row",gap:12,children:[{kind:"icon",name:"success",size:32},{kind:"column",gap:2,children:[{kind:"title",text:"Your order is ready"},{kind:"description",text:"Pick it up until 19:00"}]}]}]}}]],at:"server"},{h:"What each one gets"},{table:[["Channel","Receives"],[["Email","The title as subject, then the text and its links"],["Push","Title, text and the first link"],["Slack and Discord","Title, text and links, as plain text"]]]},{note:"Resend and Web Push have ready adapters, `resend` and `webPush`. Keep every key and address on your server."}]],["Theme and language","It should look and sound like your site.",[{scene:"theme"},{h:"It reads your colours"},{p:"If your site has CSS variables such as `--primary`, `--card` or `--radius`, the card can wear them. Call this when you show it, so it follows a change of theme."},{code:[["In the page",`import { themeNotification } from 'sonner-ssr/theme';
import { showNotification } from 'sonner-ssr/json/client';

showNotification(themeNotification(message));`]],at:"page"},{p:"Or choose the look on your server."},{code:[["theme.ts",`import { themeNotification } from 'sonner-ssr/theme';

const card = themeNotification(message, {
  accent: '#b7492b',
  background: '#fbf3ea',
  foreground: '#3a2418',
  radius: 8,
});
await toast.send(card);`,{code:"await toast.send(card)",doc:{version:1,type:"success",content:[{kind:"row",gap:12,children:[{kind:"icon",name:"success",size:32},{kind:"column",gap:2,children:[{kind:"title",text:"Added to your basket"},{kind:"description",text:"Tall terracotta vase, $49.00"}]}]}],appearance:{accent:"#b7492b",background:"#fbf3ea",foreground:"#3a2418",radius:8}}}]],at:"server"},{h:"It speaks their language"},{p:"Send a key and let the page find the words."},{scene:"language"},{code:[["Your server","await toast.success('settings.saved');",{code:"await toast.success('settings.saved')",doc:{version:1,type:"success",content:[{kind:"row",gap:12,children:[{kind:"icon",name:"success",size:32},{kind:"column",gap:2,children:[{kind:"title",text:"Ajustes guardados"}]}]}]}}],["Your page",`'use client';
import { FlashReceiver } from 'sonner-ssr/client';
import { sonnerAdapter } from 'sonner-ssr/sonner';
import type { Delivery } from 'sonner-ssr/transport';

const words: Record<string, string> = {
  'settings.saved': 'Ajustes guardados',
};

export function Receiver({ deliveries }: { deliveries: Delivery[] }) {
  const translate = (key: string) => words[key] ?? key;
  return (
    <FlashReceiver
      deliveries={deliveries}
      adapter={sonnerAdapter({ translate })}
    />
  );
}`,null,"page"]],at:"server"},{note:"Get `deliveries` with `readFlashes()` from `sonner-ssr/server` in a Server Component, and mount a `<Toaster />` from `sonner-ssr/sonner` next to it."}]]]],["Guides",[["Toast after redirect in Next.js","The page changes and the toast is gone. Send it from your server and it arrives with the next page.",[{demo:!0},{h:"Why it disappears"},{p:"`redirect()` ends the Server Action, so nothing after it runs. And your server can’t call a toast that lives in the browser. There is no moment left to show it."},{h:"Send it, then move"},{p:"Give the message and the address together. The message goes in a signed cookie, the next page reads it and shows it once."},{code:[["app/orders/actions.ts",`'use server';
import { toast } from 'sonner-ssr/json/server';

export async function ship(id: string) {
  await courier.book(id);
  await toast.success('Order shipped', { redirect: '/orders' });
}`,{code:"await toast.success('Order shipped', { redirect: '/orders' })",doc:{version:1,type:"success",content:[{kind:"row",gap:12,children:[{kind:"icon",name:"success",size:32},{kind:"column",gap:2,children:[{kind:"title",text:"Order shipped"}]}]}]}}],["app/layout.tsx",`import 'sonner-ssr/presets.css';
import { Toaster } from 'sonner-ssr/json/next';

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <Toaster />
      </body>
    </html>
  );
}`,null,"page"]],at:"server"},{note:"First time here? [Quick start] has the install line and the secret that signs the cookie."},{h:"From a Route Handler"},{p:"The same message works with a plain HTML form. Send first, then answer with a 303."},{code:[["app/orders/route.ts",`import { toast } from 'sonner-ssr/json/server';

export async function POST(request: Request) {
  await createOrder(await request.formData());
  await toast.success('Order placed');
  return new Response(null, {
    status: 303,
    headers: { Location: '/orders' },
  });
}`,{code:"await toast.success('Order placed')",doc:{version:1,type:"success",content:[{kind:"row",gap:12,children:[{kind:"icon",name:"success",size:32},{kind:"column",gap:2,children:[{kind:"title",text:"Order placed"}]}]}]}}]],at:"server"},{h:"Other ways to do it"},{table:[["Way","What to watch"],[["A value in the address, like `?saved=1`","It shows again on reload, and to anyone who gets the link"],["A cookie you write yourself","You sign it, read it once and delete it"],["`useActionState`","For pages that stay. See [Forms on the same page]"]]]},{h:"If it doesn’t show"},{list:["`await` the message. Without it, the page can move first.","`redirect()` works by throwing. If you `catch` around it, throw it again.","Open the next page within 30 seconds. After that the message expires.","Still nothing? Go through [Troubleshooting]."]}]],["Toast from a Server Action","Say how it went from the same function that did the work.",[{p:"Call it where the work ends. It runs on your server, so it can only say what really happened."},{code:[["app/projects/actions.ts",`'use server';
import { toast } from 'sonner-ssr/json/server';

export async function rename(id: string, form: FormData) {
  await projects.rename(id, String(form.get('name')));
  await toast.success('Project renamed');
}`,{code:"await toast.success('Project renamed')",doc:{version:1,type:"success",content:[{kind:"row",gap:12,children:[{kind:"icon",name:"success",size:32},{kind:"column",gap:2,children:[{kind:"title",text:"Project renamed"}]}]}]}}],["app/projects/page.tsx",`import { rename } from './actions';

<form action={rename.bind(null, project.id)}>
  <input name="name" defaultValue={project.name} aria-label="Name" />
  <button type="submit">Rename</button>
</form>`,null,"page"]],at:"server"},{p:"The page can stay where it is. The action sets a cookie, so Next.js draws the page again and the Toaster in your layout finds the message."},{h:"When it fails"},{p:"Catch the error, keep the details in your log and tell people what they can do."},{code:[["app/billing/actions.ts",`'use server';
import { toast } from 'sonner-ssr/json/server';

export async function pay(id: string) {
  try {
    await billing.charge(id);
  } catch (error) {
    console.error(error);
    await toast.error('Payment declined', {
      description: 'Try another card',
    });
    return;
  }
  await toast.success('Payment received', { redirect: '/receipts' });
}`,{code:"await toast.error('Payment declined', { description })",doc:{version:1,type:"error",content:[{kind:"row",gap:12,children:[{kind:"icon",name:"error",size:32},{kind:"column",gap:2,children:[{kind:"title",text:"Payment declined"},{kind:"description",text:"Try another card"}]}]}]}}]],at:"server"},{note:"Keep the call with `redirect` outside the `try`. `redirect()` works by throwing, so a `catch` around it would stop the move."},{h:"Which one to use"},{table:[["After the action, the page…","Use"],[["moves somewhere else","`toast.success(title, { redirect })`. See [Toast after redirect in Next.js]"],["stays and shows the new data","`toast.success(title)`"],["answers a field in the form","`createFlash`. See [Forms on the same page]"],["waits for something slow","`toast.live`. See [Progress toast for a long task]"]]]}]],["Progress toast for a long task","One card from the first second to the last, moved by your server.",[{play:{file:"report.ts",start:1,next:{"0":[1,2,3,4],"1":[2,3,4],"2":[1,3,4],"3":[0],"4":[0]},lines:[["const job = toast.live('Preparing your report')","Start",{version:1,type:"info",content:[{kind:"row",gap:12,children:[{kind:"icon",url:"/icons/file.webp",size:40},{kind:"column",gap:2,children:[{kind:"title",text:"Preparing your report"},{kind:"description",text:"Starting"}]}]}],behavior:{sticky:!0}}],["job.progress(30)","30%",{version:1,type:"info",content:[{kind:"row",gap:12,children:[{kind:"icon",url:"/icons/file.webp",size:40},{kind:"column",gap:2,children:[{kind:"title",text:"Preparing your report"},{kind:"progress",value:30,label:"30%"}]}]}],behavior:{sticky:!0}}],["job.progress(80)","80%",{version:1,type:"info",content:[{kind:"row",gap:12,children:[{kind:"icon",url:"/icons/file.webp",size:40},{kind:"column",gap:2,children:[{kind:"title",text:"Preparing your report"},{kind:"progress",value:80,label:"80%"}]}]}],behavior:{sticky:!0}}],["job.success('Report ready')","Done",{version:1,type:"success",content:[{kind:"row",gap:12,children:[{kind:"icon",name:"success",size:32},{kind:"column",gap:2,children:[{kind:"title",text:"Report ready"}]}]}],behavior:{sticky:!0}}],["job.dismiss()","Take back",null]]}},{p:"The work runs on your server, so your server knows how far it is. There is nothing to guess and nothing to ask every few seconds."},{h:"1. Report from the work"},{code:[["lib/reports.ts",`import { toast, type LiveJob } from 'sonner-ssr/live/server';

export const jobs = new Map<string, LiveJob>();

export async function prepare(owner: string, months: string[]) {
  const job = toast.live('Preparing your report');
  jobs.set(owner, job);
  for (const [i, month] of months.entries()) {
    await addPage(month);
    job.progress(Math.round(((i + 1) / months.length) * 100));
  }
  job.success('Report ready');
}`,{code:"const job = toast.live('Preparing your report')",doc:{version:1,type:"info",content:[{kind:"row",gap:12,children:[{kind:"icon",url:"/icons/file.webp",size:40},{kind:"column",gap:2,children:[{kind:"title",text:"Preparing your report"},{kind:"description",text:"Starting"}]}]}],behavior:{sticky:!0}}}]],at:"server"},{h:"2. Open a stream"},{p:"Give each person only their own work. `signedInUser` is yours."},{code:[["app/events/route.ts",`import { liveRoutes } from 'sonner-ssr/live/server';
import { jobs } from '@/lib/reports';

export const { GET, POST } = liveRoutes({
  origin: process.env.APP_ORIGIN!,
  async resolve(request) {
    const user = await signedInUser(request);
    return user ? (jobs.get(user.id) ?? null) : null;
  },
  async handle() {
    throw Error('This card has no buttons');
  },
});`]],at:"server"},{h:"3. Listen"},{code:[["app/reports/live.tsx",`'use client';
import { LiveNotifications } from 'sonner-ssr/live/client';

export function Reports() {
  return <LiveNotifications url="/events" />;
}`]],at:"page"},{h:"If people reload"},{p:"The work goes on. When the page connects again it gets the latest card, with the bar where it is now."},{note:"This keeps jobs in the memory of one process. [Live jobs] says what to do with several."}]],["Undo button in a toast","Hide it now, delete it later, and give people a few seconds to change their mind.",[{play:{file:"trash.ts",start:0,on:{undo:1},next:{"0":[1,2],"1":[0],"2":[0]},lines:[["const job = createJob(trash)","Delete",{version:1,type:"success",content:[{kind:"row",gap:12,children:[{kind:"icon",name:"success",size:32},{kind:"column",gap:2,children:[{kind:"title",text:"Project deleted"},{kind:"description",text:"Summer collection"}]}]},{kind:"actions",layout:"bottom",items:[{type:"custom",label:"Undo",value:"undo",close:!1}]}],behavior:{sticky:!0}}],["job.send('undo')","Undo",{version:1,type:"success",content:[{kind:"row",gap:12,children:[{kind:"icon",name:"success",size:32},{kind:"column",gap:2,children:[{kind:"title",text:"Project restored"},{kind:"description",text:"Summer collection"}]}]}],behavior:{sticky:!0}}],["job.send('expire')","Time is up",null]]}},{p:"The button lives in the page. The decision lives on your server. Draw both endings and say what leads to each."},{h:"1. Hide it and send the card"},{p:"Hide the project first and delete it for good when the time is up."},{code:[["lib/trash.ts",`import { createJob, type LiveJob } from 'sonner-ssr/live/server';
import trash from './trash.json';

export const jobs = new Map<string, LiveJob>();
export const hidden = new Map<string, string>();

export async function remove(owner: string, project: string) {
  await projects.hide(project);
  const job = createJob(trash);
  jobs.set(owner, job);
  hidden.set(job.snapshot().id, project);

  setTimeout(async () => {
    if (job.snapshot().done) return;
    // An answer that is on its way wins
    try { job.send('expire'); } catch { return; }
    await projects.delete(project);
  }, 8000);
}`,{code:"const job = createJob(trash)",doc:{version:1,type:"success",content:[{kind:"row",gap:12,children:[{kind:"icon",name:"success",size:32},{kind:"column",gap:2,children:[{kind:"title",text:"Project deleted"},{kind:"description",text:"Summer collection"}]}]},{kind:"actions",layout:"bottom",items:[{type:"custom",label:"Undo",value:"undo",close:!1}]}]}}],["lib/trash.json",`{
  "version": 1,
  "initial": "deleted",
  "states": {
    "deleted": {
      "notification": {
        "version": 1,
        "type": "success",
        "behavior": {
          "sticky": true
        },
        "content": [
          {
            "kind": "title",
            "text": "Project deleted"
          },
          {
            "kind": "actions",
            "items": [
              {
                "type": "custom",
                "label": "Undo",
                "value": "undo",
                "close": false
              }
            ]
          }
        ]
      },
      "on": {
        "undo": "restored",
        "expire": "$dismiss"
      }
    },
    "restored": {
      "notification": {
        "version": 1,
        "type": "success",
        "content": [
          {
            "kind": "title",
            "text": "Project restored"
          }
        ]
      },
      "on": {}
    }
  }
}`,null,"server"]],at:"server"},{h:"2. Bring it back"},{p:"`handle` runs before the card changes. If it throws, the card stays as it was."},{code:[["app/events/route.ts",`import { liveRoutes } from 'sonner-ssr/live/server';
import { hidden, jobs } from '@/lib/trash';

export const { GET, POST } = liveRoutes({
  origin: process.env.APP_ORIGIN!,
  async resolve(request) {
    const user = await signedInUser(request);
    return user ? (jobs.get(user.id) ?? null) : null;
  },
  async handle(request, event, frame) {
    if (event === 'undo') await projects.restore(hidden.get(frame.id)!);
  },
});`]],at:"server"},{h:"3. Listen in the page"},{code:[["app/projects/live.tsx",`'use client';
import { LiveNotifications } from 'sonner-ssr/live/client';

export function Projects() {
  return <LiveNotifications url="/events" />;
}`]],at:"page"},{note:"A server that restarts forgets its timers. For things that matter, let a scheduled task delete what has been hidden for a while. More in [Buttons and answers]."}]]]],["Look up",[["Server functions","Everything your server can call.",[{h:"Send"},{p:"From `sonner-ssr/json/server`, in Server Actions and Route Handlers."},{table:[["Function","What it does"],[["`toast.success(title, options)`","Good news. Also `error`, `warning` and `info`"],["`toast.send(design, { redirect })`","Your own design"],["`toast.template(name, values)`","A design kept on your server"],["`toast.promise(work, { success, error })`","One message for each ending"],["`toast.redirect(path, { success })`","Moves and says so"],["`createJsonServer({ scope, ttl, templates })`","The same functions, with your settings"]]]},{h:"Change"},{p:"From `sonner-ssr/live/server`, anywhere on your server."},{table:[["Function","What it does"],[["`toast.live(title)`","Starts a job with a simple card"],["`createJob(flow)`","Starts a job with your own states"],["`job.progress(value)`","Moves the bar, 0 to 100"],["`job.send(event)`","Goes to the next state"],["`job.update(design)`","Replaces the card and goes on"],["`job.finish(design)`","Replaces the card and ends"],["`job.success(text)`, `job.error(text)`","Ends a `toast.live` job"],["`job.dismiss()`","Takes the card back and ends"],["`job.subscribe(fn)`","Calls you with every change"]]]},{h:"Listen"},{table:[["Function","What it does"],[["`liveRoutes({ origin, resolve, handle })`","The route for live jobs"],["`createAgentJob(design, id, store)`","Asks a question and waits"],["`agentRoutes({ origin, resolve, handle })`","The route for questions"]]]},{h:"Deliver"},{table:[["Function","From"],[["`notify(design, { scope, group, critical })`","`sonner-ssr/smart`"],["`mountInbox(element, settings, { scope })`","`sonner-ssr/inbox`"],["`createNotifier({ email, push, slack })`","`sonner-ssr/channels`"],["`themeNotification(design, source)`","`sonner-ssr/theme`"],["`parseNotification(design)`","`sonner-ssr/json`"]]]}]],["Limits and security","What is protected, how much fits, and what to keep out.",[{h:"What is protected"},{p:"Messages in cookies are signed, so nobody can change one without your secret. They are not hidden. Send only text you would show to anyone using that browser."},{list:["Use a random secret of at least 32 bytes, and the same one on every copy of your server.","Use HTTPS in production. The cookies are only sent over it.","Check who is asking in every `resolve` and `handle`. A button press is a request like any other.","Never put keys, passwords or private data in a design."]},{h:"Limits"},{table:[["What","Limit"],[["Messages waiting in cookies","6, or 3,200 bytes in all"],["One message in a cookie","2,300 bytes"],["How long it waits for a page","30 seconds. You can set 1 to 300"],["One JSON design","64 KB"],["One flow","32 states and 256 KB"],["Buttons that ask your server","Only the ones in the current state"]]]},{h:"What it does not promise"},{p:"A message can get lost: a tab closes, or a cookie expires. Do the important work first and use the message to tell people about it. Never the other way round."},{p:"If the cookies are full, sending returns `null` instead of failing, so your redirect still happens."}]],["Troubleshooting","The usual reasons, most common first.",[{h:"Nothing shows up"},{list:["Is there exactly one Toaster in the layout of the page you land on?","Did you `await` the message before the redirect?","Is `SONNER_SSR_SECRET` set, with the same value everywhere?","Did more than 30 seconds pass before the page opened?","In production, is the page served over HTTPS?"]},{p:"This command checks most of that for you."},{code:[["Terminal","npx sonner-ssr doctor"]],at:"term"},{h:"It shows only after a reload"},{p:"Messages are read when your server renders the page. After a background `fetch`, call `router.refresh()`."},{h:"It shows twice"},{p:"Look for a second Toaster, or for one inside a layout that mounts again on every page."},{h:"The live card doesn’t move"},{list:["Something between you and the page may be holding the stream back. Turn off buffering for that route in your proxy.","Check that `APP_ORIGIN` is your public address, with the port and no slash at the end.","A finished job is closed. Start a new one."]},{h:"A button does nothing"},{p:"A 409 means the card changed before the press, or your `handle` threw an error. A 403 means `APP_ORIGIN` does not match the page."},{h:"See every message"},{p:"In development, this panel shows each update, its state and how long it took."},{code:[["app/layout.tsx",`import { NotificationDevTools } from 'sonner-ssr/devtools';

{process.env.NODE_ENV === 'development' && <NotificationDevTools />}`]],at:"page"}]],["Set up with AI","Let your assistant do the first steps.",[{p:"Paste this into your coding assistant, in your project."},{code:[["Prompt",`Add sonner-ssr to this project so the server sends the notifications.

1. Install sonner-ssr and read node_modules/sonner-ssr/README.md first.
2. Mount one Toaster from sonner-ssr/json/next in the shared layout and
   import sonner-ssr/presets.css once.
3. Create SONNER_SSR_SECRET on the server. Never expose it to the page.
4. Find the Server Actions that redirect. Add await toast.success(...)
   after the work succeeds, and toast.error(...) when it fails.
5. Check every design with parseNotification from sonner-ssr/json.
6. Run the app and confirm each message shows after the redirect.`]],at:"ai"},{h:"Or install the skill"},{p:"The skill teaches your assistant which message fits each moment, how to send it from your server and what to avoid. It lives in the same repository as the code, so it matches the latest version."},{code:[["Claude Code",`/plugin marketplace add tonysantana1492/sonner-ssr
/plugin install sonner-ssr@sonner-ssr`],["Cursor, Codex and others","npx skills add tonysantana1492/sonner-ssr"]],at:"ai"},{p:"Then ask for what you want: “show a message after an order is saved”."},{h:"Give it tools"},{p:"The package includes an MCP server. Your assistant can design, check and preview messages with it. It never edits your project on its own."},{code:[["Terminal","npx sonner-ssr mcp"]],at:"term"},{table:[["Tool","What it does"],[["`design_flow`","Draws a message from a description"],["`validate_notification`, `validate_flow`","Checks a design"],["`preview_flow`","Opens it in the local Studio"],["`implement_flow`","Explains how to add it to your project"]]]},{h:"Coming from Sonner?"},{p:"See what would change, then let it update your imports."},{code:[["Terminal",`npx sonner-ssr migrate --dry-run
npx sonner-ssr migrate`]],at:"term"}]],["Size","How much JavaScript does a toast need?",[{p:"We measured the first download, the time to update one visible toast and the JavaScript heap. Sonner SSR 2.5.1 is the npm build used on this site. The 2.6.0 preview comes from commit 535c948."},{h:"First download"},{p:"For Sonner SSR we imported `toast` and `Toaster` from `sonner-ssr/sonner` in 2.5.1 and from `sonner-ssr` in the preview. The preview adds 3,702 gzip bytes over 2.5.1. Both measurements include the styles that ship with the renderer."},{p:"We bundled toast and its viewport with esbuild 0.28.2 in production mode. Each size sums the gzipped entry and static imports. React, React DOM and chunks loaded later are excluded. One KB is 1,000 bytes."},{table:[["Package","Gzip","Page heap"],[["Sonner SSR 2.5.1 npm","6,842 bytes gzip","2.12 MB heap"],["Sonner SSR 2.6.0 preview","10,544 bytes gzip","2.24 MB heap"],["Sonner 2.0.8","9,754 bytes gzip","2.20 MB heap"],["React Hot Toast 2.6.1","4,724 bytes gzip","2.13 MB heap"],["React Toastify 11.0.5","9,547 bytes gzip","2.21 MB heap"]]]},{p:"Heap is the median of 15 fresh pages after garbage collection with one toast visible. It includes React 19.2.9 and the test page. Small differences can vary between runs. One MB is 1,000,000 bytes."},{h:"Updating one toast"},{table:[["Package","Median","95th percentile"],[["Sonner SSR 2.5.1 npm","0.7 ms median","2.0 ms p95"],["Sonner SSR 2.6.0 preview","0.7 ms median","3.0 ms p95"],["Sonner 2.0.8","1.0 ms median","2.4 ms p95"],["React Hot Toast 2.6.1","0.7 ms median","1.6 ms p95"],["React Toastify 11.0.5","0.6 ms median","1.4 ms p95"]]]},{p:"In headless Chromium 158.0.8127.0 on Linux with reduced motion, we rotated the order over 15 rounds, restarting the browser after the first five. Each page created one toast and warmed up with five changes. We timed the next 30 changes from the API call until a MutationObserver saw the new text. We sorted all 450 samples for each build and report the median and 95th percentile. This excludes paint and network delivery. Timings depend on the machine and browser."},{h:"Optional imports in 2.5.1"},{p:"These modules share code, so their individual sizes do not add up to the combined size."},{table:[["Part","Gzip"],[["Questions and approvals","7.8 KB"],["Inbox","5.3 KB"],["Both together","9.7 KB"]]]},{h:"Measure it yourself"},{p:"Start in an empty directory with Node 24 and pnpm 12.23.0. The script writes all samples to benchmark.json."},{code:[["Terminal",`git clone https://github.com/tonysantana1492/sonner-ssr.git source
cd source
git checkout 535c948a36dd0a832cc7e23b83f5b40f850208cf
pnpm install --frozen-lockfile --ignore-scripts
npm run build
npm pack --ignore-scripts --pack-destination ..
cd ..
npm init -y
npm install --ignore-scripts sonner-ssr@2.5.1 preview@file:sonner-ssr-2.6.0.tgz react@19.2.9 react-dom@19.2.9 esbuild@0.28.2 playwright@1.66.1 sonner@2.0.8 react-hot-toast@2.6.1 react-toastify@11.0.5
npx playwright install chromium
curl -fsSLO https://tonysantana1492.github.io/sonner-ssr/benchmarks/benchmark.mjs
node benchmark.mjs`]],at:"term"}]]]]];var e=k(x()),S=class extends m.Component{pages=M;list=this.pages.flatMap(([t,n])=>n.map(([s,o,r])=>({group:t,title:s,lead:o,blocks:r,words:(s+" "+o+" "+t+" "+JSON.stringify(r.map(l=>[l.h,l.p,l.note,l.table,l.list,l.code?.map(h=>[h[0],h[1]])]))).toLowerCase()})));state={page:this.props.page??0,tabs:{},at:null,seen:null,view:"done",shown:!0,first:!0,copied:"",query:"",open:!1,width:1300,shot:null,answer:""};shots=0;root=t=>{if(this.watch?.disconnect(),!t)return;let n=()=>{let s=t.clientWidth;s&&s!==this.state.width&&this.setState({width:s})};this.watch=new ResizeObserver(n),this.watch.observe(t),n()};article=t=>{this.art=t};stage=t=>{this.stageEl=t};link(t){return{href:y("/docs/"+b(this.list[t].title)),go:n=>{if(!(n.metaKey||n.ctrlKey||n.shiftKey||n.altKey)){if(n.preventDefault(),t===this.state.page)return this.setState({open:!1,query:""});history.pushState({page:t},"",b(this.list[t].title)),this.turn(t)}}}}back=()=>{let t=location.pathname.split("/").pop()||"index.html",n=this.list.findIndex(s=>b(s.title)===t);n>=0&&n!==this.state.page&&this.turn(n)};componentDidMount(){addEventListener("popstate",this.back),this.was=this.state.page}componentWillUnmount(){removeEventListener("popstate",this.back),[this.t1,this.t2,this.timer].forEach(clearTimeout),this.watch?.disconnect()}componentDidUpdate(){this.was!==this.state.page&&(this.was=this.state.page,document.title=O(this.list[this.was].title),scrollTo(0,0),this.art?.querySelector("h1")?.focus({preventScroll:!0}),matchMedia("(prefers-reduced-motion: reduce)").matches||this.art?.animate([{opacity:0,transform:"translateY(10px)"},{opacity:1,transform:"none"}],{duration:420,easing:"cubic-bezier(0.22, 1, 0.36, 1)"}))}turn(t){[this.t1,this.t2].forEach(clearTimeout),this.due=!1,this.go=(this.go??0)+1,this.setState({page:t,tabs:{},at:null,seen:null,view:"done",shown:!0,first:!0,query:"",open:!1,answer:"",...this.state.shot&&{shot:{id:++this.shots,say:this.hello(t),state:"Ready"}}})}hello(t){return this.list[t].blocks.some(n=>n.play||n.demo||n.code?.some(s=>s[2]))?"Run any example on this page":"Waiting for the next message"}fire(t){this.setState({shot:{id:++this.shots,...t}})}paint(t,n={}){let s={note:"#98a1b0",text:"#a5e3b0",word:"#c9a6ff",call:"#8fbcff",tag:"#ff938a",attr:"#ffd08a",num:"#ffb27a",key:"#7fd6f5",type:"#6fe0cb",mark:"#98a1b0",rest:"#e9ecf1"},o=[],r=(i,p)=>{let u=o[o.length-1];u&&u.color===p?u.text+=i:i&&o.push({text:i,color:p})},l=/^(import|from|export|async|await|function|const|let|default|return|new|if|else|for|in|of|class|extends|def|self|None|True|False|with|as|try|except|fn|func|map|any|true|false|null|echo|use|use:|var|package)$/,h=0,c=!1,a=[],d=i=>{i.lastIndex=h;let p=i.exec(t);return p&&(h=i.lastIndex),p};for(;h<t.length;){let i,p=t[h-1]??`
`;if(i=d(/\s+/y)){r(i[0],o[o.length-1]?.color??s.rest);continue}if(!c&&(i=d(/<!--[\s\S]*?-->|\/\/[^\n]*|\/\*[\s\S]*?\*\//y))){r(i[0],s.note);continue}if(!c&&p===`
`&&(i=d(/#[^\n]*/y))){r(i[0],s.note);continue}if(i=d(/<\?php|\?>/y)){r(i[0],s.word);continue}if(!c&&!/[\w)\]]/.test(p)&&(i=d(/<\/?[A-Za-z][\w.-]*|<\/?>/y))){r(i[0],s.tag),i[0].endsWith(">")||(c=!0);continue}if(c){if(i=d(/\/?>/y)){r(i[0],s.tag),c=!1;continue}if(i=d(/'[^']*'|"[^"]*"/y)){r(i[0],s.text);continue}if(i=d(/[@:#*]?[\w.:-]+/y)){r(i[0],s.attr);continue}if(t[h]==="{"){r("{",s.mark),h++,a.push(1),c=!1;continue}r(t[h++],s.mark);continue}if(i=d(/'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`[^`]*`/y)){r(i[0],/^\s*(:|=>)/.test(t.slice(h))?s.key:s.text);continue}if(i=d(/\d[\d_.]*/y)){r(i[0],s.num);continue}if(i=d(/[$A-Za-z_][\w$]*/y)){let g=i[0],f=t.slice(h),w=p===".";r(g,/^\??\s*:(?!:)/.test(f)&&!/^(default|else|try)$/.test(g)?s.key:!w&&l.test(g)&&!(g==="map"&&f[0]==="(")?s.word:/^\s?\(/.test(f)?s.call:/^[A-Z]/.test(g)?s.type:s.rest);continue}let u=t[h++];a.length&&(u==="{"&&a[a.length-1]++,u==="}"&&!--a[a.length-1]&&(a.pop(),c=!0)),r(u,s.mark)}return o}inline(t){return t.split(/(`[^`]+`|\[[A-Z][^\]]+\])/).filter(Boolean).map(n=>{if(n[0]==="`")return{text:n.slice(1,-1),code:!0,wrap:n.length<30?"nowrap":"normal"};let s=n[0]==="["?this.list.findIndex(o=>o.title===n.slice(1,-1)):-1;return s>=0?{text:n.slice(1,-1),link:!0,...this.link(s)}:{text:n,plain:!0}})}play(t){let n=this.state,s=n.at??t.start,o=n.seen??t.start,r=t.next[s],l=t.lines[o][2],h=a=>{let[d,,i]=t.lines[a],p=t.lines[this.state.seen??t.start][2];i?this.kept=i:this.kept??=p,this.setState({at:a,answer:""});let u=this.go,g=()=>{this.go===u&&(this.due=!1,this.setState({seen:a}))},f=this.stageEl?.querySelector("[data-card]")?.getBoundingClientRect();if(!i||!f?.width)return g(),this.fire({say:d});this.fire({say:d,to:{x:f.left,y:f.top,w:f.width,h:f.height},type:i.type,reveal:g})},c=(a,d)=>{let i=a.value??a.label.toLowerCase(),p=t.on?.[i];if(this.fire({back:{x:d.left,y:d.top,w:d.width,h:d.height},code:'POST /events  { event: "'+i+'" }'}),p===void 0)return;this.due=!0;let u=this.go;clearTimeout(this.t2),this.t2=setTimeout(()=>{this.go===u&&h(p)},1500)};return{file:t.file,doc:l??this.kept??t.lines[t.start][2],act:c,deaf:()=>this.due,seen:l?1:0,vis:l?"visible":"hidden",lift:l?"none":"translateY(-16px) scale(0.97)",hint:s===t.start&&t.hint?t.hint:r.length===1&&r[0]===0&&s?"This job is over. Start it again with the first line.":"Press a line to send it.",lines:t.lines.map(([a,d],i)=>{let p=i===s,u=!r.includes(i);return{code:a,note:d,on:p,off:u,go:()=>h(i),bg:p?"#2b3a50":"transparent",fg:p?"#ffffff":u?"#7d8492":"#dfe3ea",cursor:u?"default":"pointer"}})}}block(t,n){let s=this.state,o=s.width<880,r={i:n};if(t.demo)return{...r,isDemo:!0};if(t.h)return{...r,isH:!0,text:t.h,gap:n?"48px":"4px"};if(t.p)return{...r,isP:!0,segs:this.inline(t.p),top:this.list[s.page].blocks[n-1]?.h?"6px":n?"20px":"0"};if(t.note)return{...r,isNote:!0,segs:this.inline(t.note)};if(t.list)return{...r,isList:!0,items:t.list.map(g=>({segs:this.inline(g)}))};if(t.scene)return{...r,isScene:!0,scene:t.scene};if(t.play)return{...r,isPlay:!0,...this.play(t.play)};if(t.table){let[g,f]=t.table,w=g.length;return{...r,isTable:!0,head:g,headShow:o?"none":"grid",cols:o?"minmax(0, 1fr)":w===3?"minmax(0, 0.9fr) minmax(0, 1.15fr) minmax(0, 1.05fr)":"minmax(0, 1.1fr) minmax(0, 1fr)",rows:f.map(C=>C.map((L,B)=>({segs:this.inline(L),color:B?"#4b515c":"#14171c"})))}}let l=Math.min(s.tabs[n]??0,t.code.length-1),[h,c,a,d]=t.code[l],i=d??t.at,p=n+":"+l,u=t.code.length>1;return{...r,isCode:!0,told:i==="server"||i==="page",where:{server:"On your server",page:"In your page",term:"In your terminal",ai:"In your coding assistant"}[i],lamp:{server:"#1fa855",page:"#1f7cf0"}[i]??"#8a919d",code:i==="ai"?[{text:c,color:"#dfe3ea"}]:this.paint(c),files:t.code.map(([g],f)=>({label:g,on:f===l,pad:u?"12px":"0",cursor:u?"pointer":"default",fg:f===l?"#ffffff":"#aeb5c1",line:u&&f===l?"inset 0 -2px #7ab8ff":"none",pick:()=>this.setState(w=>({tabs:{...w.tabs,[n]:f}}))})),run:a?()=>this.fire({items:[{...a,doc:{...a.doc,behavior:{...a.doc.behavior,closeButton:!0,...a.doc.behavior?.sticky?{}:{duration:7e3,progress:!0}}}}]}):null,copyLabel:{[p]:"Copied",[p+"!"]:"Blocked"}[s.copied]??"Copy",copy:()=>{let g=this.go;j(c).then(()=>p,()=>p+"!").then(f=>{this.go===g&&(clearTimeout(this.timer),this.setState({copied:f}),this.timer=setTimeout(()=>this.setState({copied:""}),1500))})}}}renderVals(){let t=this.state,n=this.list[t.page],s=t.width<880,o=t.query.trim().toLowerCase(),r=t.view==="done",l=this.pages.map(([a])=>({label:a,pages:this.list.map((d,i)=>({p:d,i})).filter(({p:d})=>d.group===a&&(!o||d.words.includes(o))).map(({p:d,i})=>({label:d.title,...this.link(i),on:i===t.page?"page":"false",color:i===t.page?"#0a5fdc":"#4b515c",weight:i===t.page?600:400}))})).filter(a=>a.pages.length),h=()=>{let a=this.go;this.fire({say:"await toast.success('Profile saved', { redirect: '/profile' })"}),this.setState({view:"blank",first:!1}),this.t1=setTimeout(()=>this.go===a&&this.setState({view:"done"}),650),this.t2=setTimeout(()=>this.go===a&&this.setState({shown:!0}),900)},c=()=>{clearTimeout(this.t1),clearTimeout(this.t2),this.setState({view:"start",shown:!1,first:!1})};return{root:this.root,article:this.article,stage:this.stage,title:n.title,lead:n.lead,blocks:n.blocks.map((a,d)=>this.block(a,d)),groups:l,empty:!l.length,query:t.query,search:a=>this.setState({query:a.target.value}),narrow:s,open:t.open,toggle:()=>this.setState({open:!t.open}),menuLabel:t.open?"Hide pages":"All pages",listed:!s||t.open||!!o,rowH:s?"44px":"33px",sideAt:s?"static":"sticky",sideH:s?"none":"calc(100vh - 78px)",sideB:s?"0":"96px",rail:t.width>1150&&n.blocks.filter(a=>a.h).length>1,marks:n.blocks.flatMap((a,d)=>a.h?[{text:a.h.replace(/^\d\. /,""),go:()=>this.art?.querySelector('[data-block="'+d+'"]')?.scrollIntoView({behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"})}]:[]),around:[[t.page-1,"Before","left","0"],[t.page+1,"Next","right","auto"]].filter(([a])=>this.list[a]).map(([a,d,i,p])=>({label:this.list[a].title,word:d,side:i,push:p,...this.link(a)})),shot:t.shot,bar:!s||!!t.shot,lights:s?"none":"flex",demoH:s?"400px":"300px",sceneH:s?"510px":"470px",hello:this.hello(t.page),pageTitle:r?"Maya Chen":"Edit profile",pageUrl:r?"pottersrow.example/profile":"pottersrow.example/profile/edit",heading:r?"Maya Chen":"Edit your profile",line:r?"This is the next page.":"Saving runs on your server, then the page changes.",act:r?c:h,actLabel:r?"Edit profile":"Save profile",busy:t.view==="blank",calm:t.view!=="blank",fade:t.view==="blank"?0:1,shown:t.shown,land:t.first?"none":"landA",toast:{face:"ok",title:"Profile saved",text:"Sent before the page changed",actions:[]}}}render(){let t=this.renderVals();return(0,e.jsxs)("div",{style:{width:"100%",background:"#f5f5f7",color:"#14171c",fontFamily:"-apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif",fontSize:"17px",lineHeight:"1.55",letterSpacing:"-0.008em",overflowX:"clip"},children:[(0,e.jsxs)("div",{style:{position:"sticky",top:"0",zIndex:"55"},children:[(0,e.jsx)("div",{"aria-hidden":"true",style:{position:"absolute",inset:"0",pointerEvents:"none",background:"rgba(245,245,247,0.8)",backdropFilter:"blur(22px) saturate(1.7)",WebkitBackdropFilter:"blur(22px) saturate(1.7)"}}),(0,e.jsxs)("header",{style:{position:"relative",display:"flex",alignItems:"center",justifyContent:"space-between",gap:"12px",maxWidth:"1312px",margin:"0 auto",padding:"10px 24px",boxSizing:"border-box",fontSize:"16px",fontWeight:"500"},children:[(0,e.jsxs)("a",{href:y("/index.html"),style:{display:"flex",alignItems:"center",gap:"9px",minHeight:"44px",color:"#14171c",fontWeight:"600",whiteSpace:"nowrap",textDecoration:"none"},children:[(0,e.jsxs)("svg",{"aria-hidden":"true",width:"27",height:"27",viewBox:"0 0 27 27",children:[(0,e.jsx)("rect",{x:"6.500",y:"2.500",width:"14",height:"8",rx:"3",fill:"#14171c",opacity:"0.25"}),(0,e.jsx)("rect",{x:"4",y:"6.500",width:"19",height:"10",rx:"3.500",fill:"#14171c",opacity:"0.5"}),(0,e.jsx)("rect",{x:"1",y:"11.500",width:"25",height:"13",rx:"4.500",fill:"#14171c"}),(0,e.jsx)("path",{d:"M6 18h6.500",stroke:"#ffffff",strokeWidth:"1.800",strokeLinecap:"round"}),(0,e.jsx)("path",{d:"M16 16v4",stroke:"#ffffff",strokeWidth:"1.200",opacity:"0.6"}),(0,e.jsx)("path",{d:"M19 18h2.500",stroke:"#ffffff",strokeWidth:"1.800",strokeLinecap:"round"})]}),"Sonner SSR"]}),(0,e.jsxs)("nav",{"aria-label":"Main",style:{display:"flex",gap:"clamp(13px, 2.4vw, 32px)"},children:[(0,e.jsx)("a",{href:y("/docs/index.html"),"aria-current":"page",style:{display:"inline-flex",alignItems:"center",minHeight:"44px",color:"#14171c",textDecoration:"none"},children:"Docs"}),(0,e.jsx)("a",{href:y("/playground.html"),style:{display:"inline-flex",alignItems:"center",minHeight:"44px",color:"#5a606b",textDecoration:"none"},children:"Playground"}),(0,e.jsx)("a",{href:"https://github.com/tonysantana1492/sonner-ssr",className:"wide-only",style:{display:"inline-flex",alignItems:"center",minHeight:"44px",color:"#5a606b",textDecoration:"none"},children:"GitHub"})]})]})]}),(0,e.jsxs)("div",{ref:t.root,style:{maxWidth:"1312px",margin:"0 auto",paddingLeft:"24px",paddingRight:"24px",boxSizing:"border-box",display:"flex",flexWrap:"wrap",alignItems:"flex-start",gap:"20px clamp(32px, 4.500vw, 64px)",paddingTop:"22px",paddingBottom:"150px"},children:[(0,e.jsxs)("div",{style:{flex:"1 1 200px",minWidth:"0",position:`${t.sideAt}`,top:"78px",maxHeight:`${t.sideH}`,overflowY:"auto",scrollbarWidth:"none",boxSizing:"border-box",padding:`4px 4px ${t.sideB}`,margin:"-4px",fontSize:"16px"},children:[(0,e.jsxs)("label",{style:{display:"flex",alignItems:"center",gap:"9px",height:"44px",marginBottom:"22px",padding:"0 13px",border:"1px solid #cfd4dc",borderRadius:"11px",background:"#ffffff",color:"#5a606b"},children:[(0,e.jsx)("svg",{"aria-hidden":"true",width:"18",height:"18",viewBox:"0 0 20 20",fill:"none",stroke:"currentColor",strokeWidth:"1.6",strokeLinecap:"round",strokeLinejoin:"round",children:(0,e.jsx)("path",{d:"M14 8.500a5.500 5.500 0 1 1-11 0 5.500 5.500 0 0 1 11 0ZM12.600 12.600 17 17"})}),(0,e.jsx)("input",{type:"search",value:t.query,onChange:t.search,"aria-label":"Search the docs",placeholder:"Search",style:{flex:"1",minWidth:"0",border:"0",background:"transparent",color:"#14171c",font:"400 16px -apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif"}})]}),t.narrow?(0,e.jsx)(e.Fragment,{children:(0,e.jsxs)("button",{type:"button",onClick:t.toggle,"aria-expanded":t.open,style:{display:"flex",alignItems:"center",justifyContent:"space-between",width:"100%",minHeight:"46px",marginTop:"-14px",padding:"0 2px",border:"0",background:"transparent",color:"#14171c",font:"500 16px -apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif",cursor:"pointer"},children:[(0,e.jsx)("span",{children:t.menuLabel}),(0,e.jsx)("svg",{"aria-hidden":"true",width:"18",height:"18",viewBox:"0 0 20 20",fill:"none",stroke:"currentColor",strokeWidth:"1.6",strokeLinecap:"round",strokeLinejoin:"round",children:(0,e.jsx)("path",{d:"M5 8l5 5 5-5"})})]})}):null,t.listed?(0,e.jsx)(e.Fragment,{children:(0,e.jsxs)("nav",{"aria-label":"Documentation",style:{display:"flex",flexDirection:"column",gap:"18px"},children:[t.groups.map((n,s)=>(0,e.jsx)(m.Fragment,{children:(0,e.jsxs)("div",{children:[(0,e.jsx)("div",{style:{paddingBottom:"2px",fontWeight:"600"},children:n.label}),n.pages.map((o,r)=>(0,e.jsx)(m.Fragment,{children:(0,e.jsx)("a",{href:o.href,onClick:o.go,"aria-current":o.on,style:{textDecoration:"none",display:"flex",alignItems:"center",width:"100%",minHeight:`${t.rowH}`,padding:"0",border:"0",background:"transparent",color:`${o.color}`,font:`${o.weight} 16px -apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif`,textAlign:"left",cursor:"pointer"},children:o.label})},r))]})},s)),t.empty?(0,e.jsx)(e.Fragment,{children:(0,e.jsx)("p",{style:{margin:"0",color:"#4b515c"},children:"Nothing about that yet. Try “redirect”, “retry” or “email”."})}):null]})}):null]}),(0,e.jsxs)("main",{id:"main",style:{flex:"999 1 540px",minWidth:"0",maxWidth:"800px"},children:[(0,e.jsxs)("article",{ref:t.article,children:[(0,e.jsx)("h1",{tabIndex:"-1",style:{margin:"0",outline:"0",fontFamily:"'Host Grotesk', 'Inter', system-ui, sans-serif",fontSize:"clamp(40px, 4.600vw, 62px)",lineHeight:"1.02",fontWeight:"500",letterSpacing:"-0.045em"},children:t.title}),(0,e.jsx)("p",{style:{maxWidth:"620px",margin:"16px 0 30px",fontSize:"20px",lineHeight:"1.45",color:"#4b515c"},children:t.lead}),t.blocks.map((n,s)=>(0,e.jsx)(m.Fragment,{children:(0,e.jsxs)("div",{"data-block":n.i,style:{scrollMarginTop:"92px"},children:[n.isDemo?(0,e.jsx)(e.Fragment,{children:(0,e.jsxs)("div",{style:{width:"100%",height:`${t.demoH}`,display:"flex",flexDirection:"column",borderRadius:"12px",background:"#ffffff",overflow:"hidden",boxShadow:"0 0 0 0.5px rgba(16,24,40,0.22), 0 36px 80px -26px rgba(16,24,40,0.36), 0 10px 24px -10px rgba(16,24,40,0.16)",fontFamily:"-apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif",fontSize:"14px",lineHeight:"1.4",color:"#14171c"},children:[(0,e.jsxs)("div",{style:{flex:"none",display:"flex",alignItems:"flex-end",height:"42px",paddingLeft:"15px",background:"#dfe3e9"},children:[(0,e.jsx)("div",{style:{alignSelf:"center"},children:(0,e.jsxs)("span",{"aria-hidden":"true",style:{display:"flex",gap:"8px"},children:[(0,e.jsx)("span",{style:{width:"12px",height:"12px",borderRadius:"50%",background:"#ff5f57"}}),(0,e.jsx)("span",{style:{width:"12px",height:"12px",borderRadius:"50%",background:"#febc2e"}}),(0,e.jsx)("span",{style:{width:"12px",height:"12px",borderRadius:"50%",background:"#28c840"}})]})}),(0,e.jsxs)("div",{style:{position:"relative",display:"flex",alignItems:"center",gap:"9px",width:"216px",height:"34px",marginLeft:"22px",padding:"0 11px",boxSizing:"border-box",borderRadius:"10px 10px 0 0",background:"#ffffff",fontSize:"12.5px"},children:[(0,e.jsx)("svg",{"aria-hidden":"true",width:"10",height:"10",viewBox:"0 0 10 10",style:{position:"absolute",left:"-10px",bottom:"0"},children:(0,e.jsx)("path",{d:"M10 0v10H0C5.500 10 10 5.500 10 0Z",fill:"#ffffff"})}),(0,e.jsx)("svg",{"aria-hidden":"true",width:"10",height:"10",viewBox:"0 0 10 10",style:{position:"absolute",right:"-10px",bottom:"0"},children:(0,e.jsx)("path",{d:"M0 0v10h10C4.500 10 0 5.500 0 0Z",fill:"#ffffff"})}),t.busy?(0,e.jsx)(e.Fragment,{children:(0,e.jsxs)("svg",{"aria-hidden":"true",width:"16",height:"16",viewBox:"0 0 16 16",fill:"none",strokeWidth:"2",style:{animation:"turn 800ms linear infinite"},children:[(0,e.jsx)("circle",{cx:"8",cy:"8",r:"6",stroke:"#cfd6df"}),(0,e.jsx)("path",{d:"M8 2a6 6 0 0 1 6 6",stroke:"#1a6fe8",strokeLinecap:"round"})]})}):null,t.calm?(0,e.jsx)(e.Fragment,{children:(0,e.jsxs)("svg",{"aria-hidden":"true",width:"16",height:"16",viewBox:"0 0 16 16",children:[(0,e.jsx)("rect",{width:"16",height:"16",rx:"4",fill:"#b7492b"}),(0,e.jsx)("path",{d:"M5.500 3.500h5l-.700 1.800c1.500 1 2.200 2.300 2.200 3.900 0 1.700-.9 3-2 3.800H6c-1.100-.8-2-2.100-2-3.800 0-1.600.7-2.900 2.200-3.900Z",fill:"#ffe9d2"})]})}):null,(0,e.jsx)("span",{style:{flex:"1",minWidth:"0",overflow:"hidden",whiteSpace:"nowrap",textOverflow:"ellipsis"},children:t.pageTitle}),(0,e.jsx)("span",{"aria-hidden":"true",style:{display:"flex",color:"#5b626d"},children:(0,e.jsx)("svg",{"aria-hidden":"true",width:"13",height:"13",viewBox:"0 0 20 20",fill:"none",stroke:"currentColor",strokeWidth:"1.7",strokeLinecap:"round",strokeLinejoin:"round",children:(0,e.jsx)("path",{d:"M6 6l8 8M14 6l-8 8"})})})]}),(0,e.jsx)("span",{"aria-hidden":"true",style:{display:"flex",margin:"0 0 9px 19px",color:"#5b626d"},children:(0,e.jsx)("svg",{"aria-hidden":"true",width:"16",height:"16",viewBox:"0 0 20 20",fill:"none",stroke:"currentColor",strokeWidth:"1.6",strokeLinecap:"round",strokeLinejoin:"round",children:(0,e.jsx)("path",{d:"M10 4.500v11M4.500 10h11"})})})]}),(0,e.jsxs)("div",{style:{flex:"none",display:"flex",alignItems:"center",gap:"13px",height:"44px",padding:"0 13px",borderBottom:"1px solid #e4e7ec",color:"#5b626d"},children:[(0,e.jsx)("svg",{"aria-hidden":"true",width:"18",height:"18",viewBox:"0 0 20 20",fill:"none",stroke:"currentColor",strokeWidth:"1.6",strokeLinecap:"round",strokeLinejoin:"round",children:(0,e.jsx)("path",{d:"M16 10H4.500M9 5l-5 5 5 5"})}),(0,e.jsx)("span",{style:{display:"flex",opacity:"0.45"},children:(0,e.jsx)("svg",{"aria-hidden":"true",width:"18",height:"18",viewBox:"0 0 20 20",fill:"none",stroke:"currentColor",strokeWidth:"1.6",strokeLinecap:"round",strokeLinejoin:"round",children:(0,e.jsx)("path",{d:"M4 10h11.500M11 5l5 5-5 5"})})}),(0,e.jsx)("svg",{"aria-hidden":"true",width:"18",height:"18",viewBox:"0 0 20 20",fill:"none",stroke:"currentColor",strokeWidth:"1.6",strokeLinecap:"round",strokeLinejoin:"round",children:(0,e.jsx)("path",{d:"M15.800 9.200A6 6 0 1 0 14.300 14M16 4.800v4.500h-4.500"})}),(0,e.jsxs)("div",{style:{flex:"1",minWidth:"0",display:"flex",alignItems:"center",gap:"9px",height:"31px",padding:"0 12px",borderRadius:"16px",background:"#eef1f5",fontSize:"13.500px",color:"#14171c"},children:[(0,e.jsx)("span",{style:{display:"flex",color:"#5b626d"},children:(0,e.jsx)("svg",{"aria-hidden":"true",width:"15",height:"15",viewBox:"0 0 20 20",fill:"none",stroke:"currentColor",strokeWidth:"1.5",strokeLinecap:"round",strokeLinejoin:"round",children:(0,e.jsx)("path",{d:"M3.500 6.500h5M13 6.500h3.500M3.500 13.500H7M11.500 13.500h5M12.800 6.500a2 2 0 1 1-4 0 2 2 0 0 1 4 0ZM11.300 13.500a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z"})})}),(0,e.jsx)("span",{style:{flex:"1",minWidth:"0",overflow:"hidden",whiteSpace:"nowrap",textOverflow:"ellipsis"},children:t.pageUrl}),(0,e.jsx)("span",{style:{display:"flex",color:"#5b626d"},children:(0,e.jsx)("svg",{"aria-hidden":"true",width:"16",height:"16",viewBox:"0 0 20 20",fill:"none",stroke:"currentColor",strokeWidth:"1.4",strokeLinecap:"round",strokeLinejoin:"round",children:(0,e.jsx)("path",{d:"M10 3.200l2.100 4.300 4.700.700-3.400 3.300.800 4.700L10 14l-4.200 2.200.800-4.700L3.200 8.200l4.700-.700Z"})})})]}),(0,e.jsx)("div",{style:{width:"25px",height:"25px"},children:(0,e.jsx)(I,{kind:"daniel",flat:!0})}),(0,e.jsxs)("svg",{"aria-hidden":"true",width:"16",height:"16",viewBox:"0 0 16 16",fill:"currentColor",children:[(0,e.jsx)("circle",{cx:"8",cy:"3",r:"1.500"}),(0,e.jsx)("circle",{cx:"8",cy:"8",r:"1.500"}),(0,e.jsx)("circle",{cx:"8",cy:"13",r:"1.500"})]})]}),(0,e.jsxs)("div",{style:{position:"relative",flex:"1",minHeight:"0",overflow:"hidden"},children:[(0,e.jsxs)("div",{style:{padding:"30px 28px",opacity:`${t.fade}`,transition:"opacity 180ms"},children:[(0,e.jsx)("div",{style:{fontSize:"25px",fontWeight:"600",letterSpacing:"-0.02em"},children:t.heading}),(0,e.jsx)("div",{style:{marginTop:"4px",color:"#5b626d",fontSize:"15px"},children:t.line}),(0,e.jsx)("button",{type:"button",onClick:t.act,style:{minHeight:"44px",marginTop:"20px",padding:"0 18px",border:"0",borderRadius:"9px",background:"#14171c",color:"#ffffff",font:"500 15px -apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif",cursor:"pointer"},children:t.actLabel})]}),(0,e.jsx)("div",{style:{position:"absolute",right:"14px",bottom:"14px",width:"min(340px, calc(100% - 28px))"},children:t.shown?(0,e.jsx)(e.Fragment,{children:(0,e.jsx)("div",{"aria-live":"polite",style:{animation:`${t.land} 540ms cubic-bezier(0.25, 0.9, 0.3, 1)`},children:(0,e.jsx)(W,{item:t.toast,look:"light"})})}):null})]})]})}):null,n.isH?(0,e.jsx)(e.Fragment,{children:(0,e.jsx)("h2",{style:{margin:"0",paddingTop:`${n.gap}`,fontSize:"25px",lineHeight:"1.3",fontWeight:"600",letterSpacing:"-0.02em"},children:n.text})}):null,n.isP?(0,e.jsx)(e.Fragment,{children:(0,e.jsx)("p",{style:{maxWidth:"640px",margin:`${n.top} 0 0`,color:"#3f444d"},children:n.segs.map((o,r)=>(0,e.jsxs)(m.Fragment,{children:[o.link?(0,e.jsx)(e.Fragment,{children:(0,e.jsx)("a",{href:o.href,onClick:o.go,style:{color:"#0a5fdc",textUnderlineOffset:"3px"},children:o.text})}):null,o.code?(0,e.jsx)(e.Fragment,{children:(0,e.jsx)("code",{style:{padding:"2px 5px",borderRadius:"5px",background:"#e6e8ed",color:"#14171c",font:"400 0.86em 'JetBrains Mono', ui-monospace, monospace",whiteSpace:`${o.wrap}`,overflowWrap:"anywhere",boxDecorationBreak:"clone",WebkitBoxDecorationBreak:"clone"},children:o.text})}):null,o.plain?(0,e.jsx)(e.Fragment,{children:(0,e.jsx)("span",{children:o.text})}):null]},r))})}):null,n.isCode?(0,e.jsx)(e.Fragment,{children:(0,e.jsxs)("div",{style:{marginTop:"14px"},children:[n.told?(0,e.jsx)(e.Fragment,{children:(0,e.jsxs)("div",{style:{display:"flex",alignItems:"center",justifyContent:"space-between",gap:"12px",minHeight:"44px",fontSize:"15px"},children:[(0,e.jsxs)("span",{style:{display:"flex",alignItems:"center",gap:"9px",fontWeight:"500"},children:[(0,e.jsx)("span",{"aria-hidden":"true",style:{width:"9px",height:"9px",borderRadius:"50%",background:`${n.lamp}`}}),n.where]}),n.run?(0,e.jsx)(e.Fragment,{children:(0,e.jsxs)("button",{type:"button",onClick:n.run,style:{display:"flex",alignItems:"center",gap:"7px",minHeight:"44px",padding:"0 2px",border:"0",background:"transparent",color:"#0a5fdc",font:"600 15px -apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif",cursor:"pointer"},children:[(0,e.jsx)("svg",{"aria-hidden":"true",width:"17",height:"17",viewBox:"0 0 20 20",fill:"currentColor",children:(0,e.jsx)("path",{d:"M6 4.200v11.600c0 .8.900 1.300 1.600.8l8.300-5.800c.6-.4.6-1.200 0-1.600L7.600 3.400C6.900 2.900 6 3.400 6 4.200Z"})}),"Run it"]})}):null]})}):null,(0,e.jsxs)("div",{style:{width:"100%",display:"flex",flexDirection:"column",borderRadius:"12px",background:"#171a20",color:"#dfe3ea",overflow:"hidden",boxShadow:"0 0 0 0.5px rgba(0,0,0,0.6), inset 0 0 0 0.5px rgba(255,255,255,0.18), 0 18px 40px -24px rgba(16,24,40,0.5)",fontFamily:"'JetBrains Mono', ui-monospace, monospace"},children:[(0,e.jsxs)("div",{style:{flex:"none",display:"flex",alignItems:"center",minHeight:"42px",padding:"0 15px",gap:"18px",borderBottom:"1px solid #262a32",font:"500 13px -apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif",color:"#aeb5c1"},children:[(0,e.jsxs)("span",{"aria-hidden":"true",style:{display:`${t.lights}`,gap:"8px"},children:[(0,e.jsx)("span",{style:{width:"12px",height:"12px",borderRadius:"50%",background:"#ff5f57"}}),(0,e.jsx)("span",{style:{width:"12px",height:"12px",borderRadius:"50%",background:"#febc2e"}}),(0,e.jsx)("span",{style:{width:"12px",height:"12px",borderRadius:"50%",background:"#28c840"}})]}),(0,e.jsx)("div",{role:"group","aria-label":"File",style:{display:"flex",flex:"1",minWidth:"0",overflowX:"auto"},children:n.files.map((o,r)=>(0,e.jsx)(m.Fragment,{children:(0,e.jsx)("button",{type:"button",onClick:o.pick,"aria-pressed":o.on,style:{flex:"none",minHeight:"44px",padding:`0 ${o.pad}`,border:"0",background:"transparent",color:`${o.fg}`,boxShadow:`${o.line}`,font:"500 14px -apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif",cursor:`${o.cursor}`},children:o.label})},r))}),(0,e.jsx)("button",{type:"button",onClick:n.copy,style:{flex:"none",minHeight:"44px",padding:"0 4px",border:"0",background:"transparent",color:"#8fbcff",font:"500 14px -apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif",cursor:"pointer"},children:n.copyLabel})]}),(0,e.jsx)("pre",{tabIndex:"0",style:{margin:"0",padding:"18px 20px 20px",overflowX:"auto",font:"400 14px/1.75 'JetBrains Mono', ui-monospace, monospace"},children:n.code.map((o,r)=>(0,e.jsx)(m.Fragment,{children:(0,e.jsx)("span",{style:{color:`${o.color}`},children:o.text})},r))})]})]})}):null,n.isTable?(0,e.jsx)(e.Fragment,{children:(0,e.jsxs)("div",{role:"table",style:{marginTop:"18px",fontSize:"16px"},children:[(0,e.jsx)("div",{role:"row",style:{display:`${n.headShow}`,gridTemplateColumns:`${n.cols}`,gap:"4px 24px",paddingBottom:"9px",borderBottom:"1px solid #b9bfca",fontWeight:"600"},children:n.head.map((o,r)=>(0,e.jsx)(m.Fragment,{children:(0,e.jsx)("div",{role:"columnheader",children:o})},r))}),n.rows.map((o,r)=>(0,e.jsx)(m.Fragment,{children:(0,e.jsx)("div",{role:"row",style:{display:"grid",gridTemplateColumns:`${n.cols}`,gap:"3px 24px",padding:"11px 0",borderBottom:"1px solid #dadde3"},children:o.map((l,h)=>(0,e.jsx)(m.Fragment,{children:(0,e.jsx)("div",{role:"cell",style:{minWidth:"0",color:`${l.color}`},children:l.segs.map((c,a)=>(0,e.jsxs)(m.Fragment,{children:[c.link?(0,e.jsx)(e.Fragment,{children:(0,e.jsx)("a",{href:c.href,onClick:c.go,style:{color:"#0a5fdc",textUnderlineOffset:"3px"},children:c.text})}):null,c.code?(0,e.jsx)(e.Fragment,{children:(0,e.jsx)("code",{style:{padding:"2px 5px",borderRadius:"5px",background:"#e6e8ed",color:"#14171c",font:"400 0.86em 'JetBrains Mono', ui-monospace, monospace",whiteSpace:`${c.wrap}`,overflowWrap:"anywhere",boxDecorationBreak:"clone",WebkitBoxDecorationBreak:"clone"},children:c.text})}):null,c.plain?(0,e.jsx)(e.Fragment,{children:(0,e.jsx)("span",{children:c.text})}):null]},a))})},h))})},r))]})}):null,n.isList?(0,e.jsx)(e.Fragment,{children:(0,e.jsx)("ul",{style:{maxWidth:"640px",margin:"12px 0 0",paddingLeft:"22px",color:"#3f444d"},children:n.items.map((o,r)=>(0,e.jsx)(m.Fragment,{children:(0,e.jsx)("li",{style:{marginTop:"7px"},children:o.segs.map((l,h)=>(0,e.jsxs)(m.Fragment,{children:[l.link?(0,e.jsx)(e.Fragment,{children:(0,e.jsx)("a",{href:l.href,onClick:l.go,style:{color:"#0a5fdc",textUnderlineOffset:"3px"},children:l.text})}):null,l.code?(0,e.jsx)(e.Fragment,{children:(0,e.jsx)("code",{style:{padding:"2px 5px",borderRadius:"5px",background:"#e6e8ed",color:"#14171c",font:"400 0.86em 'JetBrains Mono', ui-monospace, monospace",whiteSpace:`${l.wrap}`,overflowWrap:"anywhere",boxDecorationBreak:"clone",WebkitBoxDecorationBreak:"clone"},children:l.text})}):null,l.plain?(0,e.jsx)(e.Fragment,{children:(0,e.jsx)("span",{children:l.text})}):null]},h))})},r))})}):null,n.isNote?(0,e.jsx)(e.Fragment,{children:(0,e.jsx)("p",{style:{maxWidth:"640px",boxSizing:"border-box",margin:"26px 0 0",padding:"15px 18px",borderRadius:"13px",background:"#e6edf8",color:"#23303f",fontSize:"16px"},children:n.segs.map((o,r)=>(0,e.jsxs)(m.Fragment,{children:[o.link?(0,e.jsx)(e.Fragment,{children:(0,e.jsx)("a",{href:o.href,onClick:o.go,style:{color:"#0a5fdc",textUnderlineOffset:"3px"},children:o.text})}):null,o.code?(0,e.jsx)(e.Fragment,{children:(0,e.jsx)("code",{style:{padding:"2px 5px",borderRadius:"5px",background:"#e6e8ed",color:"#14171c",font:"400 0.86em 'JetBrains Mono', ui-monospace, monospace",whiteSpace:`${o.wrap}`,overflowWrap:"anywhere",boxDecorationBreak:"clone",WebkitBoxDecorationBreak:"clone"},children:o.text})}):null,o.plain?(0,e.jsx)(e.Fragment,{children:(0,e.jsx)("span",{children:o.text})}):null]},r))})}):null,n.isScene?(0,e.jsx)(e.Fragment,{children:(0,e.jsx)("div",{style:{height:`${t.sceneH}`,marginTop:"18px",padding:"clamp(14px, 2.200vw, 26px)",boxSizing:"border-box",borderRadius:"18px",background:"#dde6f0"},children:(0,e.jsx)(A,{scene:n.scene,style:"display: block; width: 100%; height: 100%"})})}):null,n.isPlay?(0,e.jsxs)(e.Fragment,{children:[(0,e.jsxs)("div",{style:{display:"flex",flexWrap:"wrap",marginTop:"8px",borderRadius:"16px",overflow:"hidden",background:"#171a20",boxShadow:"0 0 0 0.5px rgba(0,0,0,0.6), 0 26px 60px -30px rgba(16,24,40,0.6)"},children:[(0,e.jsxs)("div",{style:{flex:"1 1 340px",minWidth:"0",color:"#dfe3ea"},children:[(0,e.jsxs)("div",{style:{display:"flex",alignItems:"center",gap:"18px",minHeight:"44px",padding:"0 16px",borderBottom:"1px solid #262a32",font:"500 14px -apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif",color:"#aeb5c1"},children:[(0,e.jsxs)("span",{"aria-hidden":"true",style:{display:"flex",gap:"8px"},children:[(0,e.jsx)("span",{style:{width:"12px",height:"12px",borderRadius:"50%",background:"#ff5f57"}}),(0,e.jsx)("span",{style:{width:"12px",height:"12px",borderRadius:"50%",background:"#febc2e"}}),(0,e.jsx)("span",{style:{width:"12px",height:"12px",borderRadius:"50%",background:"#28c840"}})]}),(0,e.jsxs)("span",{children:[n.file,", on your server"]})]}),(0,e.jsx)("div",{style:{padding:"12px 10px 14px",font:"400 13.500px/1.5 'JetBrains Mono', ui-monospace, monospace"},children:n.lines.map((o,r)=>(0,e.jsx)(m.Fragment,{children:(0,e.jsxs)("button",{type:"button",onClick:o.go,disabled:o.off,"aria-pressed":o.on,style:{display:"flex",alignItems:"center",gap:"12px",width:"100%",minHeight:"46px",padding:"6px 12px",border:"0",borderRadius:"10px",background:`${o.bg}`,color:`${o.fg}`,font:"inherit",textAlign:"left",cursor:`${o.cursor}`,transition:"background-color 260ms, color 260ms"},children:[(0,e.jsx)("span",{style:{flex:"1",minWidth:"0",overflowWrap:"anywhere"},children:o.code}),(0,e.jsx)("span",{style:{flex:"none",font:"400 14px -apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif"},children:o.note})]})},r))})]}),(0,e.jsx)("div",{className:"wall-w3",style:{flex:"1 1 340px",minWidth:"0",minHeight:"270px",display:"flex"},children:(0,e.jsx)("div",{ref:t.stage,style:{flex:"1",minWidth:"0",display:"flex",opacity:`${n.seen}`,transform:`${n.lift}`,visibility:`${n.vis}`,transition:"opacity 340ms, transform 460ms cubic-bezier(0.22, 1, 0.36, 1), visibility 340ms"},children:(0,e.jsx)(R,{doc:n.doc,deaf:n.deaf,onAct:n.act,style:"display: block; width: 100%"})})})]}),(0,e.jsx)("p",{role:"status",style:{margin:"12px 0 0",minHeight:"26px",color:"#4b515c",fontSize:"16px"},children:n.hint})]}):null]})},s))]}),(0,e.jsx)("nav",{"aria-label":"More pages",style:{display:"flex",flexWrap:"wrap",justifyContent:"space-between",gap:"6px 24px",marginTop:"64px",paddingTop:"16px",borderTop:"1px solid #dadde3"},children:t.around.map((n,s)=>(0,e.jsx)(m.Fragment,{children:(0,e.jsxs)("a",{href:n.href,onClick:n.go,style:{textDecoration:"none",display:"flex",flexDirection:"column",justifyContent:"center",boxSizing:"border-box",minHeight:"60px",padding:"0",border:"0",background:"transparent",color:"#14171c",font:"600 18px/1.4 -apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif",textAlign:`${n.side}`,marginLeft:`${n.push}`,cursor:"pointer"},children:[(0,e.jsx)("span",{style:{display:"block",fontSize:"15px",fontWeight:"400",color:"#5a606b"},children:n.word}),n.label]})},s))})]}),t.rail?(0,e.jsx)(e.Fragment,{children:(0,e.jsxs)("nav",{"aria-label":"On this page",style:{flex:"0 0 176px",position:"sticky",top:"84px",fontSize:"15px"},children:[(0,e.jsx)("div",{style:{padding:"10px 0 4px",fontWeight:"600"},children:"On this page"}),t.marks.map((n,s)=>(0,e.jsx)(m.Fragment,{children:(0,e.jsx)("button",{type:"button",onClick:n.go,style:{display:"block",width:"100%",padding:"6px 0",border:"0",background:"transparent",color:"#4b515c",font:"400 15px/1.35 -apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif",textAlign:"left",cursor:"pointer"},children:n.text})},s))]})}):null]}),(0,e.jsx)("footer",{style:{maxWidth:"1312px",margin:"0 auto",padding:"0 24px 96px",boxSizing:"border-box"},children:(0,e.jsxs)("div",{style:{display:"flex",flexWrap:"wrap",alignItems:"center",justifyContent:"space-between",gap:"0 28px",marginTop:"56px",paddingTop:"14px",borderTop:"1px solid #dadde3",fontSize:"16px",color:"#4b515c"},children:[(0,e.jsxs)("span",{style:{display:"inline-flex",flexWrap:"wrap",alignItems:"center",gap:"0 5px"},children:["A project by ",(0,e.jsx)("a",{href:"https://tonysantana.dev",style:{display:"inline-flex",alignItems:"center",minHeight:"44px",color:"#14171c",textUnderlineOffset:"4px",fontWeight:"600"},children:"Tony Santana"})]}),(0,e.jsxs)("span",{style:{display:"inline-flex",flexWrap:"wrap",alignItems:"center",gap:"0 20px"},children:[(0,e.jsx)("a",{href:y("/licenses.txt"),style:{display:"inline-flex",alignItems:"center",minHeight:"44px",color:"inherit",textDecoration:"none"},children:"MIT licensed"}),(0,e.jsx)("a",{href:"https://github.com/tonysantana1492/sonner-ssr",style:{display:"inline-flex",alignItems:"center",minHeight:"44px",color:"#14171c",textUnderlineOffset:"4px"},children:"Source code"})]})]})}),(0,e.jsx)(T,{shot:t.shot,bar:t.bar,hello:t.hello})]})}};var z=k(x());P((0,z.jsx)(S,{page:Number(document.documentElement.dataset.page)}));
