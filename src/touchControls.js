export function mountTouchControls(input, canvas) {
  const root = document.createElement('div');
  root.id = 'touch-controls';
  root.hidden = true;
  root.innerHTML = '<div class="touch-stick" aria-label="Move and turn"><span></span></div><div class="touch-actions"></div>';
  document.body.append(root);
  const [stick, actions] = root.children;
  const knob = stick.firstElementChild;
  let mode, expanded = false;
  const held = new Set();

  function drag(element, start, move, end) {
    let pointer;
    element.addEventListener('pointerdown', event => {
      if (event.pointerType !== 'touch' || pointer !== undefined || !start(event)) return;
      pointer = event.pointerId;
      element.setPointerCapture(pointer);
    });
    element.addEventListener('pointermove', event => {
      if (pointer === event.pointerId) move(event);
    });
    function reset() {
      const id = pointer;
      pointer = undefined;
      if (id !== undefined && element.hasPointerCapture(id)) element.releasePointerCapture(id);
      end();
    }
    for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      element.addEventListener(name, event => { if (pointer === event.pointerId) reset(); });
    }
    return reset;
  }
  function steer(event) {
    const box = stick.getBoundingClientRect();
    const radius = box.width * 0.35;
    const x = event.clientX - box.left - box.width / 2;
    const y = event.clientY - box.top - box.height / 2;
    const distance = Math.hypot(x, y);
    const scale = distance > 5 ? Math.min(1, radius / distance) : 0;
    knob.style.transform = `translate(${x * scale}px, ${y * scale}px)`;
    input.move(-x * scale / radius, -y * scale / radius);
    return true;
  }
  const resetStick = drag(stick, steer, steer, () => {
    knob.style.transform = '';
    input.move(0, 0);
  });
  let x, y;
  const resetLook = drag(canvas, event => {
    x = event.clientX;
    y = event.clientY;
    return !root.hidden && x >= innerWidth / 2;
  }, event => {
    input.look(event.clientX - x, event.clientY - y);
    x = event.clientX;
    y = event.clientY;
  }, () => {});
  window.addEventListener('blur', resetStick);
  window.addEventListener('blur', resetLook);

  const ground = [['interact','Interact'], ['jump','Jump',true], ['pounce','Pounce'], ['swipe','Swipe']];
  const extra = [['journal','Journal'], ['view','View'], ['craft','Craft'], ['run','Run',true],
    ['lamp','Lamp'], ['rod','Buy rod'], ['world','World']];
  if (import.meta.env.DEV) extra.push(['gateway','Gateway test'], ['town','Town test']);
  const throttle = [['throttleDown','Throttle down',true], ['throttleUp','Throttle up',true]];
  const flight = [...throttle, ['land','Land'], ['slot1','Route 1'], ['slot2','Route 2'],
    ['slot3','Route 3'], ['cancel','Cancel']];
  const vertical = ['vertical','Harrier mode'];
  const layouts = {
    boarding: [['pounce','Take off'], ['cancel','Unboard']],
    boardingHarrier: [['pounce','Take off'], ['cancel','Unboard'], vertical],
    flight, harrier: [...flight, vertical],
    combat: [...throttle, ['fire','Fire'], ['roll','Barrel roll'], ['cancel','Retry']],
    retry: [['rod','Retry']],
    safe: [['slot1','Deposit'], ['slot2','Withdraw'], ['interact','Close safe']],
  };
  function render() {
    for (const button of held) input.release(button);
    held.clear();
    actions.replaceChildren();
    stick.hidden = !['ground', 'flight', 'harrier', 'combat'].includes(mode);
    stick.setAttribute('aria-label', mode === 'ground' ? 'Move and turn' : 'Pitch and roll');
    const buttons = mode === 'ground' ? [...ground, ...(expanded ? extra : [])] : layouts[mode] ?? [];
    for (const [action, label, hold] of buttons) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = label;
      if (hold) {
        button.addEventListener('pointerdown', event => {
          if (root.hidden) return;
          event.preventDefault();
          button.setPointerCapture(event.pointerId);
          held.add(button);
          input.press(action, button);
        });
        for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
          button.addEventListener(name, () => { held.delete(button); input.release(button); });
        }
      } else button.addEventListener('click', () => {
        input.press(action, button);
        input.release(button);
      });
      actions.append(button);
    }
    if (mode === 'ground') {
      const more = document.createElement('button');
      more.type = 'button';
      more.textContent = expanded ? 'Fewer actions' : 'More actions';
      more.setAttribute('aria-expanded', String(expanded));
      more.addEventListener('click', () => { expanded = !expanded; render(); });
      actions.append(more);
    }
  }
  return next => {
    if (mode === next) return;
    resetStick();
    resetLook();
    mode = next;
    expanded = false;
    root.hidden = !mode;
    render();
  };
}
