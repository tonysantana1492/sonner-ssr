import { test } from './browser.mjs';
for (const surface of ['react', 'web'])
  for (const gesture of ['none', 'click', 'drag', 'hold', 'drag-button', 'drag-click']) {
    const before = ['click', 'hold'].includes(gesture);
    test(`gesture-${surface}-${gesture}`, [before, !before], async (p) => {
      await p.evaluate(async (kind) => {
        const doc = {
          ...rich('g', 'Receipt'),
          appearance: { preset: 'glass' },
          expanded: [{ kind: 'text', text: 'More' }],
        };
        if (kind === 'react') await toast.send(doc);
        else {
          await loadWeb();
          const el = document.createElement('sonner-notifications');
          document.body.append(el);
          el.show(doc);
        }
      }, surface);
      const label = p.locator('.json-block-title');
      const toggle = p.locator('.qa-toggle');
      const state = async () => (await toggle.getAttribute('aria-expanded')) === 'true';
      await label.hover();
      const rect = await label.boundingBox();
      if (gesture !== 'none') {
        await p.mouse.down();
        if (gesture.startsWith('drag'))
          await p.mouse.move(rect.x + rect.width / 2 + 32, rect.y + rect.height / 2, { steps: 4 });
        if (gesture === 'hold')
          await p.waitForFunction(
            () =>
              document.querySelector('.qa-toggle')?.ariaExpanded === 'true' ||
              document.querySelector('sonner-notifications')?.shadowRoot.querySelector('.qa-toggle')?.ariaExpanded ===
                'true',
          );
        await p.mouse.up();
      }
      await p.mouse.move(1, 1);
      await p.waitForTimeout(400);
      const a = await state();
      if (gesture === 'drag-button') {
        await toggle.focus();
        await p.keyboard.press('Enter');
      } else if (gesture === 'drag-click') await label.click();
      else await p.locator('.json-body').evaluate((el) => el.click());
      await p.waitForTimeout(350);
      return [a, await state()];
    });
  }
