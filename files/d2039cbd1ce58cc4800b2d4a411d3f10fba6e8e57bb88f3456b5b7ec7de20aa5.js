/*
 * Russian text. The game writes English everywhere; this file swaps it on the way to the screen.
 * Lang watches the page and translates each text node as it appears. Text drawn on a canvas goes through tr().
 * A phrase is looked up whole in WORDS, then tried against RULES (phrases with a name or number in them).
 * Anything without a translation stays in English. When you add a phrase to the game, add it here too, or use T() in story.js.
 */
const Lang = (() => {
  const WORDS = {
    'You start with a pistol and a plain shirt. The captain has nine missions, one after another. Earn your gear, build your team and bring people home.': 'В начале у тебя пистолет и простая форма. У капитана девять миссий, одна за другой. Заработай снаряжение, собери отряд и возвращай людей домой.',
    'Play with friends: open this page together. One of you hosts a mission, the others join. Everyone brings the gun, gear and look from their own headquarters, and everyone gets paid.': 'Игра с друзьями: откройте эту страницу вместе. Один создаёт отряд для миссии, остальные входят. Каждый приходит со своим оружием, снаряжением и видом из своего штаба, и каждый получает оплату.',
    'WASD to move, mouse to aim and shoot, Space to dash, R to reload, G for your gadget, N for night vision, E to use things, 1 to 4 or the wheel to swap guns, F for full screen, P to pause.': 'WASD: движение, мышь: прицел и огонь, пробел: рывок, R: перезарядка, G: гаджет, N: ночное видение, E: действие, 1–4 или колесо: смена оружия, F: весь экран, P: пауза.',
    'Left thumb moves. Right thumb aims and shoots. Buttons on the right dash, reload, swap guns and use your gadget.': 'Левый палец: движение. Правый: прицел и огонь. Кнопки справа: рывок, перезарядка, смена оружия и гаджет.',
    // Campaign, briefing and radio (the story itself is in story.js)
    'Campaign': 'Кампания', 'Captain: mission briefing': 'Капитан: брифинг', 'Your locker': 'Твой шкафчик', 'Next': 'Дальше', 'Understood': 'Всё ясно', 'Skip the briefing': 'Пропустить', 'Hear the briefing': 'Послушать брифинг', 'Next mission': 'Следующая миссия', 'Locked': 'Закрыто', 'Not known yet': 'Пока неизвестно', 'Finish the mission before it': 'Сначала пройди предыдущую миссию',
    'Generator': 'Генератор', 'Radar dish': 'Антенна', 'Command post': 'Командный пункт', 'FLOWERS': 'ЦВЕТЫ', 'PARCELS': 'ПОСЫЛКИ', 'BAKERY': 'ПЕКАРНЯ', 'LOCKER ROOM': 'РАЗДЕВАЛКА', 'COMMAND CENTRE': 'ОПЕРАТОРСКАЯ',
    'Find him': 'Найди его', 'Bring him out': 'Выведи его', 'Go back to the way out': 'Вернись к выходу', 'Get on board': 'Иди к вертолёту', 'Take him to the way out.': 'Веди его к выходу.', 'Papers collected': 'Бумаги у тебя', 'You have everything': 'Всё собрано', 'Go back to the way out.': 'Возвращайся к выходу.',
    'Target captured': 'Цель захвачена', 'Target lost': 'Цель потеряна', 'Papers secured': 'Бумаги добыты', 'Mission failed': 'Миссия провалена', 'Everyone on board': 'Все на борту', 'Crew lost': 'Экипаж погиб', 'The captain wants another try.': 'Капитан ждёт ещё одну попытку.',
    'Night vision on (N)': 'Ночное видение включено (N)', 'Night vision off (N)': 'Ночное видение выключено (N)', 'Goggles': 'ПНВ',
    // Locker
    'Try anything on for free. What you buy stays yours, and everyone can see it on you.': 'Примерять можно бесплатно. Купленное остаётся у тебя, и все видят это на тебе.', 'Needs a helmet': 'Нужна каска', 'Trying on': 'Примерка', 'Wearing': 'Надето', 'Yours': 'Куплено',
    'Head': 'Голова', 'Night vision': 'Ночное видение', 'Face': 'Лицо', 'Body armour': 'Бронежилет', 'Pouches and pack': 'Подсумки и рюкзак', 'Camouflage': 'Камуфляж',
    'Bare head': 'Без головного убора', 'Nothing on': 'Ничего нет', 'Field cap': 'Полевая кепка', 'Keeps the rain off': 'Спасает от дождя', 'Combat helmet': 'Боевая каска', '15 more health. Holds night vision.': '+15 здоровья. Держит ночное видение.', 'Assault helmet': 'Штурмовая каска', '30 more health, 3% slower. Holds night vision.': '+30 здоровья, на 3% медленнее. Держит ночное видение.',
    'No night vision': 'Без ночного видения', 'You only have your torch': 'Только фонарь', 'Two-tube goggles': 'Двойной прибор', 'See in the dark. Guards no longer see your torch.': 'Видишь в темноте. Охрана не видит твой фонарь.', 'Four-tube goggles': 'Прибор с четырьмя трубками', 'The same, brighter and wider': 'То же, но ярче и шире',
    'Open face': 'Открытое лицо', 'Ballistic glasses': 'Защитные очки', 'Shots spread 5% less': 'Разброс меньше на 5%', 'Balaclava': 'Балаклава', 'Guards need 20% longer to notice you': 'Охрана замечает тебя на 20% дольше',
    'No plates': 'Без брони', 'Fastest on your feet': 'Самый быстрый вариант', 'Plate carrier': 'Плитоносец', '25 more health, 4% slower': '+25 здоровья, на 4% медленнее', 'Full armour': 'Полная броня', '60 more health, 12% slower': '+60 здоровья, на 12% медленнее',
    'Empty belt': 'Пустой ремень', 'Nothing extra': 'Ничего лишнего', 'Ammo pouches': 'Подсумки', '15% more ammo. No use with a pistol.': 'Патронов больше на 15%. Для пистолета не нужны.', 'Buy the helmet first': 'Сначала купи каску', 'Assault pack': 'Штурмовой рюкзак', '25% more ammo and one more use of your gadget': 'Патронов больше на 25% и ещё одно применение гаджета',
    'Sand': 'Песок', 'For the desert': 'Для пустыни', 'Forest': 'Лес', 'Green and brown': 'Зелёный и коричневый', 'Night': 'Ночь', 'Black and grey': 'Чёрный и серый', 'Snow': 'Снег', 'White and grey': 'Белый и серый', 'City': 'Город', 'Concrete grey': 'Серый, как бетон',
    'Heals you by 60. Two per mission.': 'Лечит на 60. Две на миссию.', 'Tool kit': 'Инструменты', 'Free people, collect papers and set charges twice as fast': 'Освобождаешь людей, собираешь бумаги и ставишь заряды вдвое быстрее', 'Four per mission. Keep your distance.': 'Четыре на миссию. Держи дистанцию.',
    // Title and buttons
    'Enter headquarters': 'Войти в штаб', 
    'Callsign': 'Позывной', 'Host a squad': 'Создать отряд', 'Nobody is hosting right now.': 'Сейчас никто не создал отряд.', 'Could not connect. Try again in a moment.': 'Не удалось подключиться. Попробуй чуть позже.', 'The host left the game.': 'Хост вышел из игры.', 'Mission to host': 'Миссия для отряда',
    'Title': 'В меню', 'Full screen': 'Во весь экран', 'Leave full screen': 'Выйти из полного экрана', 'Sound': 'Звук', 'Muted': 'Без звука', 'Pause': 'Пауза', 'Swap': 'Оружие', 'Reload': 'Перезар.', 'Dash': 'Рывок', 'Gadget': 'Гаджет', 'Paused': 'Пауза', 'Resume': 'Продолжить', 'Quit to title': 'Выйти в меню', 'Quit to headquarters': 'Выйти в штаб', 'Back to title': 'В меню',
    'Play again': 'Сыграть ещё', 'Back to headquarters': 'В штаб', 'Try again': 'Попробовать снова', 'health': 'здоровья',
    // Messages
    'Out of ammo': 'Нет патронов', 'You are down': 'Тебя ранили', 'You are out for this mission': 'Ты вне боя до конца миссии', ' is down': ': ранение', 'Your squad is coming.': 'Отряд идёт к тебе.', 'Your squad can help you up.': 'Отряд может тебя поднять.', 'Stand next to them to help.': 'Встань рядом, чтобы помочь.',
    'WAY OUT': 'ВЫХОД', 'OUT': 'ВЫХ',
    'Watch your fire': 'Осторожнее с огнём', 'Lead them to the way out.': 'Веди к выходу.', 'They called for help': 'Они вызвали подмогу', 'More men are on the way.': 'Сюда едут ещё люди.', 'Charge set': 'Заряд установлен', 'All charges set': 'Все заряды установлены', 'Get out before they go off.': 'Уходи до взрыва.',
    'Connection lost': 'Связь потеряна', 'Carrying on alone.': 'Продолжаем в одиночку.', 'Joining the squad': 'Входим в отряд', 'The host paused': 'Хост поставил паузу',
    // Endings
    'Squad down': 'Отряд погиб', 'Everyone out': 'Все на свободе', 'Hostages lost': 'Заложники погибли', 'Mission done': 'Миссия выполнена', 'Base destroyed': 'База уничтожена', 'Too late': 'Слишком поздно',
    'They never got a call out. That is worth a bonus.': 'Подмогу вызвать не успели. За это положена премия.', 'You fought your way out.': 'Пришлось прорываться с боем.', 'Nobody was clear when the charges went off.': 'К моменту взрыва никто не успел уйти.', 
    'nobody': 'никого',
    // Headquarters
    'Armoury': 'Оружейная', 'Training': 'Тренировка', 'Barracks': 'Казарма', 'ARMOURY': 'ОРУЖЕЙНАЯ', 'OPERATIONS': 'ОПЕРАЦИИ', 'TRAINING': 'СПОРТЗАЛ', 'BARRACKS': 'КАЗАРМА', 'MEDICAL': 'МЕДПУНКТ', 'RADIO': 'СВЯЗЬ', 'WORKSHOP': 'МАСТЕРСКАЯ', 'SUPPLIES': 'СКЛАД',
    'Deploy': 'На миссию', 'Host online': 'Играть онлайн', 'Back to base': 'Назад в штаб', 'You are going alone.': 'С тобой никого нет.',
    'Pick what you take on a mission. Gear you buy here is yours to keep.': 'Выбери, что взять на миссию. Купленное здесь остаётся у тебя навсегда.', 'Weapon': 'Оружие', 'Equipped': 'Выбрано', 'Owned': 'Куплено', 'Never runs out of ammo': 'Патроны не кончаются',
    'Pistol': 'Пистолет', 'Shotgun': 'Дробовик', 'SMG': 'ПП', 'Rifle': 'Винтовка', 'Clears a room up close': 'Зачищает комнату вблизи', 'Hold to spray': 'Удерживай для очереди', 'Goes through a whole line': 'Пробивает целый ряд',
    'Field dressing': 'Перевязка', 'Grenades': 'Гранаты', 'Suppressor': 'Глушитель', 'Guards barely hear your shots. One close shot drops any guard who has not seen you.': 'Охрана почти не слышит твои выстрелы. Один выстрел вблизи убирает любого, кто тебя не заметил.',
    'Build and upgrade': 'Стройка и улучшения', 'Every room has three levels and helps on every mission.': 'У каждой комнаты три уровня, и она помогает на каждой миссии.', 'Finished': 'Готово',
    'Medical room': 'Медпункт', 'Radio room': 'Узел связи', 'Workshop': 'Мастерская', 'Supply room': 'Склад', 'Build medical room': 'Построить медпункт', 'Build radio room': 'Построить узел связи', 'Build workshop': 'Построить мастерскую', 'Build supply room': 'Построить склад',
    'Each level: helping someone up is 20% faster, and they last 5 seconds longer': 'За уровень: раненых поднимаешь на 20% быстрее, и они держатся на 5 секунд дольше', 'Each level: missions pay 10% more, and guards take 1.5 seconds longer to call for help': 'За уровень: миссии платят на 10% больше, охрана зовёт подмогу на 1,5 секунды позже',
    'Each level: 6% more damage, and one more use of your gadget': 'За уровень: урон выше на 6% и ещё одно применение гаджета', 'Each level: 15% more ammo at the start, and one more gas canister on site': 'За уровень: на 15% больше патронов на старте и ещё один газовый баллон на месте',
    'Endurance': 'Выносливость', '10 more health': '+10 здоровья', 'Speed': 'Скорость', '3% faster on foot': 'Бег быстрее на 3%', 'Reloading': 'Перезарядка', 'Reload 7% faster': 'Перезарядка быстрее на 7%', 'Accuracy': 'Меткость', 'Shots spread 12% less': 'Разброс меньше на 12%', 'Maxed': 'Максимум', '1 point': '1 очко',
    'Your people': 'Твои люди', 'Hire': 'Нанять', 'On the team': 'В отряде', 'Resting': 'Отдыхает', 'Top rank': 'Высший ранг', 'Barracks full': 'Казарма полна',
    'Rookie': 'Новичок', 'Breacher': 'Штурмовик', 'Marksman': 'Снайпер', 'Sprays anything that moves': 'Поливает огнём всё, что движется', 'Tough, holds the front': 'Крепкий, держит передовую', 'Long shots through a line': 'Стреляет далеко, пробивает ряд',
  };
  // Staff. Kept apart, so that only these names are translated inside a phrase
  const PEOPLE = {
    Finch: 'Финч', Brick: 'Брик', Moss: 'Мосс', Wren: 'Рен', Flint: 'Флинт', Otter: 'Оттер', Sable: 'Сейбл', Rook: 'Рук', Tansy: 'Тэнси', Pike: 'Пайк', Juno: 'Джуно', Cobb: 'Кобб'
  };
  const person = (n) => (Object.hasOwn(PEOPLE, n) ? PEOPLE[n] : n === 'Friend' ? 'Друг' : n);
  const list = (s) => s.split(', ').map(word).join(', '), low = (s) => { if (s === 'SMG') return word(s); const t = word(s[0].toUpperCase() + s.slice(1)); return t === s[0].toUpperCase() + s.slice(1) ? word(s) : t[0].toLowerCase() + t.slice(1); };
  const many = (n, one, few, lots) => (n % 10 === 1 && n % 100 !== 11 ? one : n % 10 > 1 && n % 10 < 5 && (n % 100 < 12 || n % 100 > 14) ? few : lots);
  // $1 and so on are the captured parts; a function gets them as arguments
  const RULES = [
    [/^(.+) left the squad$/, (n) => `${person(n)} больше не в отряде`], [/^(.+) joined$/, (n) => `${person(n)} теперь в отряде`],
    [/^(\d+) kills?$/, 'Убито: $1'], [/^(\d+) to go\.$/, 'Осталось: $1.'],
    [/^(\d+) inside, (\d+) with you$/, 'Внутри: $1, с тобой: $2'], [/^(\d+) to set$/, 'Осталось зарядов: $1'], [/^Get out: (\d+) s$/, 'Уходи: $1 с'], [/^(\d+) of (\d+) out$/, 'Спасено: $1 из $2'], [/^(\d+) of (\d+) set$/, 'Заряды: $1 из $2'],
    [/^E: (.+)$/, (t) => `E: ${word(t)}`],
    [/^You lost (.+)$/, (n) => `Потеря в отряде: ${person(n)}`], [/^(.+) is out for this mission$/, (n) => `${person(n)}: вне боя до конца миссии`], [/^(\d+) training points?$/, 'Очки: $1'],
    [/^(.+) is down$/, (n) => `${person(n)}: ранение`],
    [/^(.+) is free$/, (n) => `${word(n)}: на свободе`], [/^(.+) is in custody$/, (n) => `${word(n)}: под стражей`], [/^You need (\$\d+) more$/, 'Не хватает $1'], [/^(.+) is out$/, (n) => `${word(n)}: в безопасности`], [/^(.+) was killed$/, (n) => `${word(n)}: гибель`], [/^(.+) is hurt\.$/, (n) => `${word(n)}: ранение.`],
    [/^Join (.+)'s squad at (.+)$/, (n, m) => `Войти в отряд ${person(n)}: ${word(m)}`], [/^(.+)'s squad is full$/, (n) => `Отряд ${person(n)} полон`],
    [/^Level (\d+)$/, 'Уровень $1'], [/^(\d+) points?$/, (n) => `${n} ${many(n, 'очко', 'очка', 'очков')}`], [/^Build for (\$\d+)$/, 'Построить за $1'], [/^Upgrade for (\$\d+)$/, 'Улучшить за $1'], [/^Promote (\$\d+)$/, 'Повысить $1'],
    [/^(.+), rank (\d+) of (\d+)$/, (r, a, b) => `${word(r)}, ранг ${a} из ${b}`], [/^(.+) \((\d+\/\d+)\)$/, (n, k) => `${word(n)} (${k})`], [/^([A-Z][a-z ]+): (\d+)( \(G\))?$/, (n, k, g) => (WORDS[n] ? `${WORDS[n]}: ${k}${g || ''}` : null)],
    [/^You carry: ([^,]+), ([^.]+)\. (.+)$/, (a, b, rest) => `С тобой: ${low(a)}, ${low(b)}. ${word(rest)}`], [/^Going with you: (.+)\.$/, (n) => `Идут с тобой: ${list(n)}.`],
    [/^You are level (\d+)\. Each new level gives one training point\. Next level in (\d+) XP\.$/, 'Твой уровень: $1. Каждый новый уровень даёт одно очко тренировки. До следующего: $2 опыта.'],
    [/^Up to (\d+) people go on a mission with you, and you can employ (\d+)\. Anyone who bleeds out misses the rest of that mission, then comes back to base\.$/, 'На миссию идёт до $1 человек, нанять можно $2. Кто истечёт кровью, пропустит остаток миссии и вернётся на базу.'],
    [/^(\d+) of (\d+) captured$/, 'Захвачено: $1 из $2'], [/^(\d+) to find$/, 'Осталось найти: $1'], [/^Helicopter in (\d+) s$/, 'Вертолёт через $1 с'], [/^(\d+) of (\d+) found$/, 'Найдено: $1 из $2'], [/^(.+) is in cuffs$/, (n) => `${word(n)}: в наручниках`], [/^(.+) is with you$/, (n) => `${word(n)}: идёт с тобой`],
    [/^(\d\d:\d\d), (.+)$/, (t, p) => `${t}, ${word(p)}`], [/^(Hostage rescue|Capture|Intelligence|Sabotage|Rescue and hold)\. (\d\d:\d\d), (.+)$/, (k, t, p) => `${word(k)}. ${t}, ${word(p)}`], [/^Done(?:: (\d+) of (\d+))?(, quiet)?$/, (a, b, q) => `Пройдено${a ? `: ${a} из ${b}` : ''}${q ? ', тихо' : ''}`],
    [/^Campaign: (\d+) of (\d+)$/, 'Кампания: $1 из $2'], [/^Buy for (\$\d+)$/, 'Купить за $1'], [/^Health (\d+), speed (\d+)%$/, 'Здоровье $1, скорость $2%'],
    [/^(Freed|Lost|In custody|Not captured|Collected|Charges set|Not reached|On board): (.+)$/, (k, n) => `${{ Freed: 'На свободе', Lost: 'Потеряны', 'In custody': 'Под стражей', 'Not captured': 'Не удалось захватить', Collected: 'Собрано', 'Charges set': 'Заряды', 'Not reached': 'Не сделано', 'On board': 'На борту' }[k]}: ${list(n)}`],
    [/^Earned for headquarters: (\$\d+) and (\d+) XP\.(?: You have (\d+) training points? to spend\.)?$/, (c, x, p) => `Штаб получил: ${c} и ${x} опыта.${p ? ` Свободных очков тренировки: ${p}.` : ''}`]
  ];
  const seen = new Map();
  function word(s) {
    if (Object.hasOwn(WORDS, s)) return WORDS[s];
    if (Object.hasOwn(PEOPLE, s)) return PEOPLE[s];
    if (seen.has(s)) return seen.get(s);
    let out = s;
    for (const [re, to] of RULES) { const m = re.exec(s); if (!m) continue; const t = typeof to === 'string' ? to.replace(/\$(\d)(?!\d)/g, (_, i) => m[i]) : to(...m.slice(1)); if (t !== null) { out = t; break; } }
    if (seen.size > 600) seen.clear(); seen.set(s, out); return out;
  }
  const L = { ru: false, words: WORDS, word };
  const real = new WeakMap(), shown = new WeakMap(); // the English behind each text node, and what was put in its place
  function node(n) {
    if (n.parentNode && n.parentNode.translate === false) return;
    if (n.data !== shown.get(n)) real.set(n, n.data); // the game wrote something new
    const en = real.get(n), core = en.trim(); if (!core) return;
    const out = L.ru ? en.replace(core, () => word(core)) : en; shown.set(n, out); if (n.data !== out) n.data = out;
  }
  function walk(root) { if (root.nodeType === 3) return node(root); if (root.nodeType !== 1 || /^(SCRIPT|STYLE)$/.test(root.nodeName)) return; const w = document.createTreeWalker(root, 4); while (w.nextNode()) if (!/^(SCRIPT|STYLE)$/.test(w.currentNode.parentNode.nodeName)) node(w.currentNode); }
  function apply() {
    document.documentElement.lang = L.ru ? 'ru' : 'en'; walk(document.body); const m = document.getElementById('maps'); if (m) m.setAttribute('aria-label', L.ru ? word('Mission to host') : 'Mission to host');
    const b = document.getElementById('lang'); if (b) b.textContent = L.ru ? 'English' : 'По-русски';
  }
  L.pick = (l) => { L.ru = l === 'ru'; try { localStorage.setItem('closing-time-lang', l); } catch { /* private window */ } apply(); };
  let l = ''; try { l = localStorage.getItem('closing-time-lang'); } catch { /* private window */ }
  L.ru = l ? l === 'ru' : /^ru\b/i.test(navigator.language || ''); apply();
  new MutationObserver((list) => { for (const m of list) if (m.type === 'characterData') node(m.target); else for (const n of m.addedNodes) walk(n); }).observe(document.body, { childList: true, subtree: true, characterData: true });
  return L;
})();
const tr = (s) => (Lang.ru ? Lang.word(s) : s);
