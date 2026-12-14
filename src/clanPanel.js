import { canHunt, mood, NEEDS, relationship, roster } from './clan.js';
import { patrolCats } from './clanHunt.js';
import { askCinderpelt } from './clanMedicine.js';

export function createClanPanel(clan, root, send, join, care) {
  const button = (label, click) => {
    const element = document.createElement('button');
    element.type = 'button';
    element.textContent = label;
    element.addEventListener('click', click);
    return element;
  };
  function render() {
    const actions = document.createElement('div');
    actions.className = 'clan-actions';
    const count = Object.values(clan.food).reduce((sum, n) => sum + n, 0);
    const status = document.createElement('p');
    status.textContent = `Fresh-kill pile: ${count}${clan.patrol ? ' · A patrol is hunting' : ''}`;
    actions.append(status);
    function select(preferred) {
      const cats = patrolCats(clan, preferred);
      const prompt = document.createElement('p');
      prompt.textContent = join ? 'Join the patrol?' : 'Send these clanmates hunting?';
      const names = document.createElement('p');
      names.textContent = cats.map(cat => cat.name).join(', ');
      actions.replaceChildren(status, prompt, names, button(join ? 'Send them ahead' : 'Send patrol', () => send(cats)));
      if (join) actions.append(button('Join the patrol', () => join(cats)));
      actions.append(button('Back', render));
      actions.scrollIntoView({ block: 'nearest' });
      actions.querySelector('button').focus();
    }
    if (!clan.patrol && !clan.forestTrip) actions.append(button('Send Hunting Patrol', () => select()));
    const cards = document.createElement('div');
    cards.className = 'clan-cards';
    for (const { name, rank, personality, fur, eye } of roster) {
      const cat = clan.cats[name];
      const card = document.createElement('article');
      const colour = value => '#' + value.toString(16).padStart(6, '0');
      card.innerHTML = `<h3><span class="clan-portrait" aria-hidden="true" style="--fur:${colour(fur)};--eye:${colour(eye)}"></span>
        <span>${name}<small>${rank}</small></span></h3>
        <label>Hunger <meter min="0" max="100" low="40" optimum="100" value="${cat.hunger}"></meter></label>
        <label>Thirst <meter min="0" max="100" low="40" optimum="100" value="${cat.thirst}"></meter></label>
        <p class="clan-personality">${personality}</p>
        <p>Feels about you: <strong>${relationship(cat)}</strong></p>
        <p>Feels right now: <strong>${mood(cat)}</strong></p>`;
      if (cat.hunger <= NEEDS.low && !clan.patrol && !clan.forestTrip && canHunt({ rank })) card.append(button('Send Hunting Patrol', () => select(name)));
      if (rank === 'Medicine Cat') card.append(button('Ask Cinderpelt to help', () => {
        const reply = askCinderpelt(clan);
        render();
        const note = document.createElement('p');
        note.setAttribute('role', 'status');
        note.textContent = reply;
        root.firstElementChild.append(note);
        care();
        root.querySelector('.clan-cards article:nth-child(2) button').focus();
      }));
      cards.append(card);
    }
    root.replaceChildren(actions, cards);
  }
  return { render };
}
