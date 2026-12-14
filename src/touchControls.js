const generalActions = [
  ['inventory', 'Inventory'], ['quests', 'Quests'], ['journal', 'Journal'],
  ['world', 'World'], ['view', 'View'], ['lamp', 'Lamp'],
];
const menuActions = [['settings', 'Settings'], ...(import.meta.env.DEV ? [['town', 'Town']] : []), ['world', 'World']];
const gatewayAction = ['gateway', 'Gateway'];

export function mountTouchControls(input, canvas, getContext) {
  const root = document.createElement('div');
  root.id = 'touch-controls';
  root.hidden = true;
  root.innerHTML = `
    <div class="touch-stick"><span></span></div>
    <div class="touch-stick touch-look-stick" aria-label="Turn and tap to jump"><span>J</span></div>
    <div class="touch-arc touch-arc-left"></div>
    <div class="touch-arc touch-arc-right"></div>
    <div class="touch-actions"></div>
    <div class="touch-panel" id="touch-action-panel" hidden></div>`;
  document.body.append(root);
  const [stick, lookStick, leftArc, rightArc, actions, panel] = root.children;
  let mode, openPanel, jumpPending = false;
  let side = 0, forward = 0, turn = 0, lookForward = 0;
  const held = new Map();
  const runSource = {};
  const jumpSource = {};
  let running = false;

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
    function reset(event) {
      const id = pointer;
      pointer = undefined;
      if (id !== undefined && element.hasPointerCapture(id)) element.releasePointerCapture(id);
      end(event);
    }
    for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      element.addEventListener(name, event => { if (pointer === event.pointerId) reset(event); });
    }
    return reset;
  }

  function updateGroundAxes() {
    input.move(turn, forward, side);
    const bothUp = forward > 0.55 && lookForward > 0.55;
    if (bothUp === running) return;
    running = bothUp;
    if (running) input.press('run', runSource);
    else input.release(runSource);
  }

  function mountStick(element, apply, canJump = false) {
    const knob = element.firstElementChild;
    let originX, originY, radius, startTime, centreTap;

    function steer(event) {
      const x = event.clientX - originX;
      const y = event.clientY - originY;
      const distance = Math.hypot(x, y);
      const scale = distance > 8 ? Math.min(1, radius / distance) : 0;
      if (scale) centreTap = false;
      knob.style.transform = `translate(${x * scale}px, ${y * scale}px)`;
      apply(x * scale / radius, -y * scale / radius);
    }

    return drag(element, event => {
      const box = element.getBoundingClientRect();
      radius = box.width * 0.35;
      originX = box.left + box.width / 2;
      originY = box.top + box.height / 2;
      centreTap = canJump && Math.hypot(event.clientX - originX, event.clientY - originY) <= 24;
      if (centreTap) {
        originX = event.clientX;
        originY = event.clientY;
      }
      startTime = event.timeStamp;
      steer(event);
      return true;
    }, steer, event => {
      if (event?.type === 'pointerup' && centreTap && event.timeStamp - startTime <= 300
          && Math.hypot(event.clientX - originX, event.clientY - originY) <= 8) jumpPending = true;
      knob.style.transform = '';
      apply(0, 0);
    });
  }

  const resetStick = mountStick(stick, (x, y) => {
    if (mode === 'ground' || mode === 'hunt') {
      side = x;
      forward = y;
      updateGroundAxes();
    } else input.move(-x, y);
  });
  const resetLookStick = mountStick(lookStick, (x, y) => {
    turn = -x;
    lookForward = y;
    if (mode === 'ground') updateGroundAxes();
  }, true);
  let lastX, lastY, looking;
  // A touch beginning on a control hits that element instead of the canvas.
  // The canvas and sticks each capture their own pointer.
  const resetLook = drag(canvas, event => {
    if (root.hidden || (mode !== 'ground' && event.clientX < innerWidth / 2)) return false;
    lastX = event.clientX;
    lastY = event.clientY;
    looking = mode !== 'ground';
    return true;
  }, event => {
    const dx = event.clientX - lastX;
    const dy = event.clientY - lastY;
    if (!looking && Math.hypot(dx, dy) < 8) return;
    looking = true;
    input.look(dx, dy);
    lastX = event.clientX;
    lastY = event.clientY;
  }, () => {});

  const throttle = [['throttleDown', 'Throttle down', true], ['throttleUp', 'Throttle up', true]];
  const flight = [...throttle, ['land', 'Land'], ['slot1', 'Route 1'], ['slot2', 'Route 2'],
    ['slot3', 'Route 3'], ['cancel', 'Cancel']];
  const vertical = ['vertical', 'Harrier mode'];
  const layouts = {
    boarding: [['pounce', 'Take off'], ['cancel', 'Unboard']],
    boardingHarrier: [['pounce', 'Take off'], ['cancel', 'Unboard'], vertical],
    flight, harrier: [...flight, vertical],
    combat: [...throttle, ['fire', 'Fire'], ['roll', 'Barrel roll'], ['cancel', 'Retry']],
    retry: [['rod', 'Retry']],
    safe: [['slot1', 'Deposit'], ['slot2', 'Withdraw'], ['interact', 'Close safe']],
  };

  function makeButton(label, name = label) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.setAttribute('aria-label', name);
    return button;
  }

  function onTap(button, activate) {
    drag(button, () => true, () => {}, event => {
      if (event?.type !== 'pointerup') return;
      const box = button.getBoundingClientRect();
      if (event.clientX >= box.left && event.clientX <= box.right
          && event.clientY >= box.top && event.clientY <= box.bottom) activate();
    });
    button.addEventListener('click', event => {
      if (event.detail === 0 || event.pointerType === 'mouse' || event.pointerType === 'pen') activate();
    });
  }

  function actionButton(action, label, name, fromPanel = false) {
    const button = makeButton(label, name);
    onTap(button, () => {
      if (fromPanel) showPanel();
      input.press(action, button, { touchShortcut: fromPanel });
      input.release(button);
    });
    return button;
  }

  const menuButton = makeButton('Menu');
  const moreButton = makeButton('!', 'More actions');
  moreButton.classList.add('touch-more');
  let panelSignature = '';
  for (const [key, button] of [['menu', menuButton], ['more', moreButton]]) {
    button.setAttribute('aria-controls', panel.id);
    onTap(button, () => showPanel(openPanel === key ? undefined : key));
  }

  function showPanel(key) {
    openPanel = key;
    panel.hidden = !key;
    menuButton.setAttribute('aria-expanded', String(key === 'menu'));
    moreButton.setAttribute('aria-expanded', String(key === 'more'));
    updatePanel();
    if (key) panel.scrollTop = 0;
  }

  function updatePanel() {
    const { nearby, gateway } = mode === 'ground' ? getContext() : { nearby: [], gateway: false };
    moreButton.classList.toggle('has-context', nearby.length > 0);
    const entries = openPanel === 'more' ? [...generalActions, ...nearby]
      : openPanel === 'menu' ? [...menuActions] : [];
    if (openPanel && gateway) entries.push(gatewayAction);
    if (openPanel) entries.push(['cancel', 'Cancel']);
    const signature = entries.map(([action]) => action).join(',');
    if (signature === panelSignature) return;
    panelSignature = signature;
    panel.replaceChildren(...entries.map(([action, label]) => actionButton(action, label, label, true)));
  }

  leftArc.append(actionButton('view', 'V', 'View'), actionButton('world', 'C', 'World map'), menuButton);
  rightArc.append(actionButton('interact', 'I', 'Interact'), actionButton('pounce', 'P', 'Paw'),
    actionButton('swipe', 'S', 'Swipe'), moreButton);

  function contextualButton([action, label, hold]) {
    if (!hold) return actionButton(action, label);
    const button = makeButton(label);
    button.addEventListener('pointerdown', event => {
      if (root.hidden || held.has(button)) return;
      event.preventDefault();
      button.setPointerCapture(event.pointerId);
      held.set(button, event.pointerId);
      input.press(action, button);
    });
    for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      button.addEventListener(name, event => {
        if (held.get(button) !== event.pointerId) return;
        held.delete(button);
        input.release(button);
      });
    }
    return button;
  }

  function reset() {
    resetStick();
    resetLookStick();
    resetLook();
    for (const [button, pointer] of held) {
      if (button.hasPointerCapture(pointer)) button.releasePointerCapture(pointer);
      input.release(button);
    }
    held.clear();
    jumpPending = false;
    input.release(jumpSource);
    showPanel();
  }

  window.addEventListener('blur', reset);

  return next => {
    if (mode !== next) {
      reset();
      mode = next;
      root.hidden = !mode;
      const ground = mode === 'ground';
      root.classList.toggle('touch-ground', ground);
      stick.hidden = !['ground', 'hunt', 'flight', 'harrier', 'combat'].includes(mode);
      stick.setAttribute('aria-label', ground || mode === 'hunt' ? 'Move' : 'Pitch and roll');
      lookStick.hidden = leftArc.hidden = rightArc.hidden = !ground;
      actions.replaceChildren(...(mode === 'hunt'
        ? [actionButton('pounce', 'P', 'Paw')]
        : (layouts[mode] ?? []).map(contextualButton)));
      root.classList.toggle('touch-hunt', mode === 'hunt');
    }
    if (mode === 'ground') updatePanel();
    input.release(jumpSource);
    if (jumpPending) {
      // Keep the tap pressed for one simulation frame.
      input.press('jump', jumpSource);
      jumpPending = false;
    }
  };
}
