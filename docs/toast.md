# Toasts in the browser

Everything that `toast` and `Toaster` of `sonner-ssr` accept. Code that comes from Sonner works as it is, except for [these differences](../README.md#coming-from-sonner). For messages of the server, see the [README](../README.md#quick-start).

```tsx
import { toast, Toaster } from 'sonner-ssr';
```

In Next.js, mount the `Toaster` of `sonner-ssr/next` in the layout. It takes the same props and also shows the messages of the server.

## Methods

| Call | What it does |
| --- | --- |
| `toast(title, options)`, `toast.message` | A plain toast |
| `toast.success`, `error`, `warning`, `info` | With the icon and the color of its kind |
| `toast.loading(title, options)` | Stays until you update or dismiss it |
| `toast.promise(operation, messages)` | Loading, then success or error |
| `toast.custom((id) => <Card id={id} />, options)` | Your own JSX, without our frame |
| `toast.send(card, { onClose })` | A [card](../README.md#cards) with buttons, pictures or progress |
| `toast.dismiss(id)` | Closes one, or all of them without an `id` |
| `toast.getToasts()` | The open ones, from the oldest to the newest |
| `toast.getHistory()` | The last 100, with their `id`, `type`, `title` and `description` when those are text |
| `toast.subscribe((type, id) => {})` | Tells you when one arrives, changes or closes. Returns the function that stops it |

Each call returns the `id`, and `toast.send` a promise of it. `title` and `description` can be text, JSX or a function that returns it.

### Update a toast

Call again with the same `id`. What you leave out stays as it was.

```tsx
const toastId = toast.loading('Uploading photo');
await uploadPhoto();
toast.success('Photo uploaded', { id: toastId });
```

`replace: true` starts clean instead, without anything of the one before.

### Undo

```tsx
toast('Message deleted', {
  action: { label: 'Undo', onClick: () => restoreMessage(messageId) },
  cancel: { label: 'Close' },
});
```

Both buttons close the toast. Call `event.preventDefault()` in `onClick` to leave it open.

A call to `toast.send` validates its own message even when another call replaces or dismisses the same ID while the card module loads. A malformed message rejects its promise. A valid superseded message resolves without overwriting the newer toast. This also applies to the plain text fallback for short messages.

### Follow a promise

```tsx
toast.promise(saveOrder(), {
  loading: 'Saving',
  success: (order) => `Order ${order.number} saved`,
  error: 'Could not save the order',
});
```

`success`, `error` and `description` can be a value or a function. They can also return an object with `message` and any option of a toast. The call returns the result of the operation and rejects when it fails, so catch it where you wait for it. `signal` takes an `AbortSignal` that closes the loading toast, and `finally` runs at the end.

## Options of a toast

| Option | What it does |
| --- | --- |
| `id` | Names the toast, to update or dismiss it |
| `description` | The second line |
| `duration` | Milliseconds. `Infinity` stays |
| `icon` | Yours instead of the one of its kind. `null` shows none |
| `action`, `cancel` | `{ label, onClick }`, or your own JSX |
| `position` | Its place, when it is not the one of the `Toaster` |
| `toasterId` | The `Toaster` with this `id` shows it |
| `closeButton`, `closeButtonAriaLabel` | Shows the close button, and names it for screen readers |
| `dismissible` | `false` leaves out the swipe, the Escape key and the close button |
| `richColors`, `invert` | The colors of its kind, or the opposite theme |
| `className`, `classNames`, `descriptionClassName` | Your classes. `classNames` has one for each part, such as `title` or `actionButton` |
| `style`, `actionButtonStyle`, `cancelButtonStyle` | Your styles |
| `unstyled` | Only your classes. The font is the one of your page |
| `onDismiss`, `onAutoClose` | Runs when a person or your code closes it, or when its time ends |
| `haptics` | Vibrates the phone, or not, whatever the `Toaster` says |
| `hapticKey` | For JSX: the phone vibrates again when this text changes |
| `replace` | Starts clean on an update |
| `testId` | Its `data-testid` |

## Props of the Toaster

| Prop | Default | What it does |
| --- | --- | --- |
| `position` | `bottom-right` | `top` or `bottom`, with `left`, `center` or `right` |
| `theme` | `light` | `light`, `dark` or `system` |
| `richColors` | `false` | Colors the background and the icon of each kind |
| `closeButton` | `false` | Shows a close button on every toast |
| `closeButtonPosition` | `right` | `left` or `right`, inside the toast |
| `closeOnHover` | `true` | With a mouse, the close button shows on hover or focus. `false` keeps it in sight |
| `visibleToasts` | `3` | How many show at once. The others wait |
| `expand` | `false` | Shows them one below the other instead of stacked |
| `duration` | `4000` | Milliseconds of each toast |
| `durations` | | The time of each kind: `{ error: 8000 }` |
| `gap` | `6` | Pixels between toasts |
| `offset`, `mobileOffset` | `24`, `16` | Distance to the edges, as a number, a CSS length or one for each side |
| `mobile` | | Other values of `position`, `visibleToasts`, `expand`, `richColors`, `closeButton` and `duration` on a small screen |
| `mobileBreakpoint` | `600` | Pixels where a small screen ends |
| `swipeDirections` | The nearest edge, left and right | The sides where a swipe closes a toast. Cards use left and right |
| `direction` | From its edge | Where a new toast comes from, `top` or `bottom` |
| `hotkey` | `['altKey', 'KeyT']` | Moves the focus to the toasts |
| `icons` | | Yours for each kind, and for `close` |
| `toastOptions` | | What each toast has unless it says something else |
| `appearance` | | The design of the cards that bring none. See [Look](../README.md#look) |
| `labels` | | The texts of the library in your language. See below |
| `id` | | Shows only the toasts with this `toasterId` |
| `realtime` | `false` | Shows [realtime messages](realtime.md) |
| `popover` | `false` | Shows the toasts in the top layer of the browser, above everything in the page |
| `haptics` | `false` | Vibrates an Android phone when something arrives |
| `invert`, `dir`, `className`, `style` | | As in Sonner |
| `containerAriaLabel`, `customAriaLabel` | “Notifications” | The name of the region for screen readers. The second one leaves out the shortcut |

Mount one `Toaster` for each `id`. With two, each toast shows twice, and the console says so in development.

## Your language

`labels` translates what the library writes by itself. The key is the English text, your editor completes the list, and what you leave out stays in English.

```tsx
import { Toaster, type Labels } from 'sonner-ssr';

const spanish: Labels = {
  Notifications: 'Notificaciones',
  'Close toast': 'Cerrar aviso',
  'Expand notification': 'Abrir aviso',
  'Collapse notification': 'Contraer aviso',
  'Action unavailable': 'No se pudo completar',
};

export function SpanishToaster() {
  return <Toaster labels={spanish} />;
}
```

`NotificationCenter`, `NotificationInbox`, `mountInbox`, `mountAgent` and `mountWorkspace` take the same object, and the Web Component has a `labels` property.

## Differences on the screen

To look more like Sonner: `closeOnHover={false}` keeps the close button in sight, and `gap={14}` separates the toasts. The [README](../README.md#coming-from-sonner) has the rest.
