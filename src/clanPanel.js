import { canHunt, mood, NEEDS, relationship, roster } from './clan.js';
import { patrolCats } from './clanHunt.js';
import { askCinderpelt } from './clanMedicine.js';

export function createClanPanel(clan, root, send, join, care) {
  const rows = [];
  let status;

  function refresh() {
    const count = Object.values(clan.food).reduce((sum, n) => sum + n, 0);
    const pile = `Fresh-kill pile: ${count}${clan.patrol ? ' · A patrol is hunting' : ''}`;
    if (status.textContent !== pile) status.textContent = pile;
    for (const { cat, hunger, thirst, patrol, feeling, likes, hearts } of rows) {
      hunger.value = cat.hunger;
      thirst.value = cat.thirst;
      if (patrol) patrol.hidden = cat.hunger > NEEDS.low || !!clan.patrol || !!clan.forestTrip;
      const currentMood = mood(cat);
      if (feeling.textContent !== currentMood) feeling.textContent = currentMood;
      if (Number(hearts.getAttribute('aria-valuenow')) !== cat.likes || !hearts.textContent) {
        const description = relationship(cat);
        const filled = Math.ceil(cat.likes / 20);
        likes.textContent = description;
        hearts.textContent = '♥'.repeat(filled) + '♡'.repeat(5 - filled);
        hearts.setAttribute('aria-valuenow', cat.likes);
        hearts.setAttribute('aria-valuetext', description);
      }
    }
  }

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
    rows.length = 0;
    status = document.createElement('p');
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
        <label>Hunger <meter min="0" max="100" low="${NEEDS.low}" optimum="100"></meter></label>
        <label>Thirst <meter min="0" max="100" low="${NEEDS.low}" optimum="100"></meter></label>
        <p class="clan-personality">${personality}</p>
        <p>Likes you: <strong class="clan-likes"></strong>
          <span class="clan-hearts" role="meter" aria-label="Friendship" aria-valuemin="0" aria-valuemax="100"></span></p>
        <p>Feels right now: <strong class="clan-feeling"></strong></p>`;
      const [hunger, thirst] = card.querySelectorAll('meter');
      const patrol = canHunt({ rank }) ? button('Send Hunting Patrol', () => select(name)) : null;
      if (patrol) card.append(patrol);
      rows.push({ cat, hunger, thirst, patrol, feeling: card.querySelector('.clan-feeling'),
        likes: card.querySelector('.clan-likes'), hearts: card.querySelector('.clan-hearts') });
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
    refresh();
  }
  return { render, refresh };
}
