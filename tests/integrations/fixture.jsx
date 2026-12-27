import { useState } from 'react';
import { createPortal } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { Dialog, DialogPanel, DialogTitle } from '@headlessui/react';
import MuiDialog from '@mui/material/Dialog';
import Popover from '@mui/material/Popover';
import { Dialog as Modal, DialogTitle as Title, DialogDescription, DialogContent } from 'fixture:dialog';
import { Toaster } from 'fixture:sonner';
import { toast } from 'sonner-ssr';

function Menu() {
  const [anchor, set] = useState(null);
  return (
    <>
      <button type="button" onClick={(e) => set(e.currentTarget)}>
        Menu
      </button>
      <Popover open={Boolean(anchor)} anchorEl={anchor} onClose={() => set(null)}>
        <button
          type="button"
          onClick={() => {
            document.body.dataset.selected = 'yes';
            set(null);
          }}
        >
          Choose
        </button>
      </Popover>
    </>
  );
}
function Invitation() {
  const [open, setOpen] = useState(false);
  const send = () => toast.success('Invitation sent', { duration: Infinity });
  return (
    <>
      {createPortal(<Toaster />, document.body)}
      <button onClick={send} type="button">
        Toast on page
      </button>
      <button onClick={() => setOpen(true)} type="button">
        Open dialog
      </button>
      <Dialog open={open} onClose={setOpen}>
        <DialogPanel id="invitation">
          <DialogTitle>Invite a teammate</DialogTitle>
          <button onClick={send} type="button">
            Send invitation
          </button>
          <button onClick={() => setOpen(false)} type="button">
            Close dialog
          </button>
        </DialogPanel>
      </Dialog>
    </>
  );
}
// The plain wrapper of shadcn/ui, as a project that moved from Sonner has it.
function Themed() {
  const [props, set] = useState({ position: 'bottom-right' });
  window.themed = { toast, set };
  // The original package adds its stylesheet to the page when something imports it.
  window.original = () => import('sonner');
  return <Toaster {...props} />;
}
function App() {
  const mode = location.hash.slice(1);
  const [position, set] = useState('top-center');
  if (mode === 'invitation') return <Invitation />;
  if (mode === 'themed') return <Themed />;
  const panel = (
    <>
      <button
        type="button"
        onClick={() => toast.success('Saved', { id: 'one', toasterId: 'test', duration: Infinity })}
      >
        Save
      </button>
      <button type="button" onClick={() => set('bottom-center')}>
        Move
      </button>
      <button type="button" onClick={() => set('top-center')}>
        Reset
      </button>
      <Toaster richColors closeButton position={position} id="test" containerAriaLabel="Updates" />
    </>
  );
  if (mode === 'headless')
    return (
      <Dialog open onClose={() => {}}>
        <DialogPanel style={{ paddingTop: 160 }}>
          <DialogTitle>Edit</DialogTitle>
          {panel}
        </DialogPanel>
      </Dialog>
    );
  // The Toaster of the layout with a dialog of another library over it.
  if (mode === 'headless-page' || mode === 'mui-page') {
    const save = (
      <button
        type="button"
        onClick={() =>
          toast('Saved', {
            id: 'one',
            duration: Infinity,
            action: { label: 'Undo', onClick: () => (document.body.dataset.undone = 'yes') },
          })
        }
      >
        Save
      </button>
    );
    const close = () => (document.body.dataset.closed = 'yes');
    return (
      <>
        <Toaster />
        {mode === 'mui-page' ? (
          <MuiDialog open onClose={close}>
            {save}
          </MuiDialog>
        ) : (
          <Dialog open onClose={close}>
            <DialogPanel id="invitation">{save}</DialogPanel>
          </Dialog>
        )}
      </>
    );
  }
  // The Toaster of the layout, and the handler that the README gives.
  if (mode === 'radix-page')
    return (
      <>
        <Toaster />
        <Modal defaultOpen>
          <DialogContent
            onPointerDownOutside={(event) => {
              if (event.target.closest('[data-sonner-toaster]')) event.preventDefault();
            }}
          >
            <Title>Edit</Title>
            <DialogDescription>Change profile</DialogDescription>
            <button
              type="button"
              onClick={() =>
                toast('Saved', {
                  id: 'one',
                  duration: Infinity,
                  action: { label: 'Undo', onClick: () => (document.body.dataset.undone = 'yes') },
                })
              }
            >
              Save
            </button>
          </DialogContent>
        </Modal>
      </>
    );
  if (mode === 'radix')
    return (
      <Modal open>
        <DialogContent>
          <Title>Edit</Title>
          <DialogDescription>Change profile</DialogDescription>
          {panel}
        </DialogContent>
      </Modal>
    );
  return (
    <>
      {panel}
      <button type="button" onClick={() => toast.info(<Menu />, { toasterId: 'test', duration: Infinity })}>
        Show menu
      </button>
      <button type="button" onClick={() => toast.error('Failed', { id: 'one', toasterId: 'test', duration: Infinity })}>
        Fail
      </button>
    </>
  );
}
createRoot(document.querySelector('main')).render(<App />);
