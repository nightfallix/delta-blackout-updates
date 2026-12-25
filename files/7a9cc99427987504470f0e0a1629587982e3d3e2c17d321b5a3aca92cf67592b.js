/*
 * The campaign: chapters, what the captain says, and names people read.
 * T(english, russian) keeps both languages side by side and teaches lang.js the Russian one.
 * who: 'cap' is Captain Hale, 'ops' is Mira, who watches the drone feed.
 */
const T = (en, ru) => { Lang.words[en] = ru; return en; };
const CREW = { cap: T('Captain Hale', 'Капитан Хейл'), ops: T('Mira, operations', 'Мира, операторская') };
const CHAPTERS = [T('Chapter 1: The call', 'Глава 1: Вызов'), T('Chapter 2: The supply line', 'Глава 2: Линия снабжения'), T('Chapter 3: Varga', 'Глава 3: Варга')];
const KINDS = { hostage: T('Hostage rescue', 'Спасение заложников'), capture: T('Capture', 'Захват'), intel: T('Intelligence', 'Разведка'), sabotage: T('Sabotage', 'Диверсия'), hold: T('Rescue and hold', 'Спасение и оборона') };
// brief: said at the table. go, loud, mid, all: over the radio at the start, when shooting starts, after the first success, when everything is done.
const STORY = {
  shop: { ch: 0, name: T('Corner Store', 'Магазин на углу'), at: T('Eastgate district', 'Район Истгейт'), time: '23:40',
    brief: [
      ['cap', T('Listen up. We have a hostage situation in a corner store on the east side.', 'Так, внимание. У нас заложники в магазине на востоке города.')],
      ['cap', T('Two clerks, Nadia and Owen. At least five gunmen, and they are not ordinary robbers: they have rifles and radios.', 'Двое продавцов, Надя и Оуэн. Минимум пятеро вооружённых, и это не простые грабители: у них автоматы и рации.')],
      ['ops', T('Both hostages are in the back rooms. There are side doors on the left and on the right.', 'Оба заложника в задних комнатах. Слева и справа есть боковые двери.')],
      ['cap', T('Get in, free them, walk them out. Watch where you shoot.', 'Зайти, освободить, вывести. И смотри, куда стреляешь.')]
    ],
    go: ['cap', T('You are on the ground. Move up slowly and keep out of their torchlight.', 'Ты на месте. Двигайся медленно и не попадай в свет их фонарей.')],
    loud: ['cap', T('They know you are here. Finish it before they call for help.', 'Они знают, что ты здесь. Заканчивай, пока они не вызвали подмогу.')],
    mid: ['ops', T('One is with you. The other is still inside.', 'Один с тобой. Второй ещё внутри.')], all: ['cap', T('That is everyone. Bring them home.', 'Это все. Веди их домой.')],
    end: T('One of the gunmen had a phone. The last call went to an arms dealer named Kessel.', 'У одного из стрелков был телефон. Последний звонок был торговцу оружием по имени Кессель.') },
  desert: { ch: 0, name: T('The Dealer', 'Торговец'), at: T('Village of Tel Asim', 'Посёлок Тель-Асим'), time: '02:15',
    brief: [
      ['cap', T('This is Kessel. He sold the rifles used in the store.', 'Это Кессель. Он продал автоматы тем, кто захватил магазин.')],
      ['ops', T('He is in the main house, back room on the right. His men walk around the yard.', 'Он в главном доме, в дальней комнате справа. Его люди обходят двор.')],
      ['cap', T('I need him alive. No Kessel, no answers. Put cuffs on him and bring him out.', 'Он нужен мне живым. Нет Кесселя, нет ответов. Надень наручники и выведи его.')]
    ],
    go: ['ops', T('Heavy gunner in the house with him. Do not meet that one face to face.', 'С ним в доме пулемётчик в броне. Не выходи на него в лоб.')],
    loud: ['cap', T('So much for quiet. Do not let Kessel get hit.', 'Тихо не вышло. Смотри, чтобы Кесселя не зацепило.')],
    mid: ['cap', T('Good. He will want to talk to us now. Get him out.', 'Отлично. Теперь он захочет поговорить. Уводи его.')], all: ['cap', T('Good. He will want to talk to us now. Get him out.', 'Отлично. Теперь он захочет поговорить. Уводи его.')],
    end: T('Kessel talked. His buyer is called Varga, and Varga is holding four aid workers.', 'Кессель заговорил. Его покупателя зовут Варга, и Варга держит четырёх волонтёров.') },
  villa: { ch: 0, name: T('Walled Villa', 'Вилла за стеной'), at: T('Outside Tel Asim', 'Окраина Тель-Асима'), time: '03:50',
    brief: [
      ['cap', T('Hostage rescue again, and a bigger one. Four aid workers in a walled villa.', 'Снова заложники, и дело серьёзнее. Четыре волонтёра на вилле за стеной.')],
      ['ops', T('Each of them is in a different room. There is a rifleman in the small building on the right.', 'Каждый в отдельной комнате. В маленьком здании справа сидит стрелок с винтовкой.')],
      ['cap', T('Take people with you. This one is hard alone.', 'Возьми людей с собой. В одиночку тут тяжело.')]
    ],
    go: ['cap', T('Front gate or the left wall, your choice. Count to four, then get out.', 'Главные ворота или левая стена, выбор за тобой. Собери четверых и уходи.')],
    loud: ['ops', T('Movement all over the villa. They are looking for you.', 'На вилле всё пришло в движение. Они ищут тебя.')],
    mid: ['cap', T('First one is free. Keep them behind you.', 'Первый на свободе. Держи их за спиной.')], all: ['cap', T('That is everyone. Bring them home.', 'Это все. Веди их домой.')],
    end: T('All of them say the same thing: trucks leave every night for a checkpoint in the mountains.', 'Все говорят одно и то же: каждую ночь грузовики уходят к посту в горах.') },
  snow: { ch: 1, name: T('Mountain Checkpoint', 'Пост в горах'), at: T('Koral Pass', 'Перевал Корал'), time: '04:30',
    brief: [
      ['cap', T('Varga moves his weapons through this pass. I want to know where they go.', 'Варга возит оружие через этот перевал. Я хочу знать, куда.')],
      ['ops', T('Three sets of papers: the guardhouse, the office and the garage. I marked them for you.', 'Три папки с бумагами: в караулке, в офисе и в гараже. Я их отметила.')],
      ['cap', T('We need the papers, not a war. If nobody sees you, even better.', 'Нам нужны бумаги, а не война. Если тебя никто не увидит, ещё лучше.')]
    ],
    go: ['ops', T('The storm covers your steps. Stay off the lit road.', 'Метель скрывает шаги. Держись подальше от освещённой дороги.')],
    loud: ['cap', T('They saw you. Grab the papers before they burn them.', 'Тебя заметили. Забирай бумаги, пока они их не сожгли.')],
    mid: ['ops', T('Got the first one. Keep going.', 'Первая папка есть. Продолжай.')], all: ['cap', T('That is all of it. Get back to the way out.', 'Это всё. Возвращайся к выходу.')],
    end: T('The convoys are guided by a radar station on the hill. Without it, his trucks are blind.', 'Конвои ведёт радарная станция на холме. Без неё его грузовики слепы.') },
  radar: { ch: 1, name: T('Radar Hill', 'Радарная высота'), at: T('Koral ridge', 'Хребет Корал'), time: '01:20',
    brief: [
      ['cap', T('Tonight we take away his eyes.', 'Сегодня мы лишим его глаз.')],
      ['ops', T('Three charges: generator, radar dish, command post. You have sixty seconds after the last one.', 'Три заряда: генератор, антенна, командный пункт. После последнего у тебя шестьдесят секунд.')],
      ['cap', T('Do not be there when it goes off.', 'Не оставайся там, когда рванёт.')]
    ],
    go: ['cap', T('Way in is dark until someone starts shooting. Use that.', 'Вход в темноте, пока никто не стреляет. Пользуйся этим.')],
    loud: ['ops', T('Alarm on the base. Expect more of them from the road.', 'На базе тревога. Жди подкрепление со стороны дороги.')],
    mid: ['ops', T('First charge is live.', 'Первый заряд готов.')], all: ['cap', T('Sixty seconds. Run.', 'Шестьдесят секунд. Беги.')],
    end: T('The convoys stopped. But one of our helicopters went down on the way back.', 'Конвои встали. Но один из наших вертолётов упал на обратном пути.') },
  crash: { ch: 1, name: T('Bird Down', 'Вертолёт сбит'), at: T('Dry riverbed', 'Сухое русло'), time: '05:45',
    brief: [
      ['cap', T('This one is ours. The helicopter came down in the desert with two people on board.', 'Это наши. Вертолёт упал в пустыне, на борту двое.')],
      ['ops', T('Pilot Brandt and medic Sato are alive. Varga has men around the wreck already.', 'Пилот Брандт и медик Сато живы. У обломков уже люди Варги.')],
      ['cap', T('Reach them, dig in, and hold until the second helicopter lands. We leave nobody behind.', 'Доберись до них, займи оборону и держись, пока не сядет второй вертолёт. Мы своих не бросаем.')]
    ],
    go: ['cap', T('Come in from the left. Our people are next to the wreck.', 'Заходи слева. Наши рядом с обломками.')],
    loud: ['cap', T('Push through to the crew. Do not stop in the open.', 'Прорывайся к экипажу. Не стой на открытом месте.')],
    mid: ['cap', T('One found. Get to the other.', 'Один найден. Теперь ко второму.')], all: ['ops', T('Helicopter is on its way. They are coming from every side, hold on.', 'Вертолёт вылетел. Они идут со всех сторон, держись.')],
    end: T('Brandt saw it from the air: weapons are loaded onto ships in Cold Harbour.', 'Брандт видел с воздуха: оружие грузят на корабли в Холодной гавани.') },
  docks: { ch: 2, name: T('Cold Harbour', 'Холодная гавань'), at: T('Container port', 'Контейнерный порт'), time: '00:55',
    brief: [
      ['cap', T('The ship sails at two. What is in those crates must not leave the port.', 'Корабль уходит в два. То, что в этих ящиках, не должно покинуть порт.')],
      ['ops', T('Rockets in the warehouse, fuel by the water, crane controls in the corner building.', 'Ракеты на складе, топливо у воды, управление краном в угловом здании.')],
      ['cap', T('Containers make a maze. Use it, they will.', 'Контейнеры там как лабиринт. Пользуйся этим, они точно будут.')]
    ],
    go: ['ops', T('Rain is loud tonight. That helps you.', 'Дождь сегодня шумный. Это тебе на руку.')],
    loud: ['cap', T('Contact at the port. Stay between the containers.', 'В порту стрельба. Держись между контейнерами.')],
    mid: ['cap', T('One down, two to go.', 'Один готов, осталось два.')], all: ['cap', T('Sixty seconds. Run.', 'Шестьдесят секунд. Беги.')],
    end: T('Varga is angry. His men have just walked into an embassy.', 'Варга в ярости. Его люди только что ворвались в посольство.') },
  embassy: { ch: 2, name: T('The Embassy', 'Посольство'), at: T('Government quarter', 'Правительственный квартал'), time: '22:10',
    brief: [
      ['cap', T('Six hostages. The whole world is watching this building.', 'Шесть заложников. На это здание смотрит весь мир.')],
      ['ops', T('Ambassador Lind is in the room at the top left. The rest are split between the four corner rooms.', 'Посол Линд в комнате слева сверху. Остальные в четырёх угловых комнатах.')],
      ['cap', T('Varga sent his own bodyguards. They shoot better than the rest. Go room by room.', 'Варга прислал свою личную охрану. Они стреляют лучше остальных. Иди комната за комнатой.')]
    ],
    go: ['cap', T('Main door or the sides. Keep the lobby clear for the way back.', 'Главный вход или боковые. Держи холл чистым для отхода.')],
    loud: ['ops', T('They are moving between the rooms. Check your corners.', 'Они перемещаются между комнатами. Проверяй углы.')],
    mid: ['ops', T('First hostage is free. Five more.', 'Первый заложник свободен. Ещё пятеро.')], all: ['cap', T('That is everyone. Bring them home.', 'Это все. Веди их домой.')],
    end: T('It was a distraction. While we were busy, Varga went to ground. We know where.', 'Это был отвлекающий манёвр. Пока мы были заняты, Варга залёг на дно. И мы знаем где.') },
  bunker: { ch: 2, name: T('Last Door', 'Последняя дверь'), at: T('Bunker 17', 'Бункер 17'), time: '03:00',
    brief: [
      ['cap', T('This is it. Varga is in an old bunker in the north.', 'Вот и всё. Варга в старом бункере на севере.')],
      ['ops', T('One entrance on the left. His office is in the top right corner, and his guards sleep next to him.', 'Вход один, слева. Его кабинет в правом верхнем углу, охрана рядом с ним.')],
      ['cap', T('Alive. He will stand in front of a judge. It has been an honour, operator.', 'Живым. Он предстанет перед судом. Для меня честь работать с тобой.')]
    ],
    go: ['cap', T('Everything we did leads here. Take your time.', 'Всё, что мы сделали, вело сюда. Не торопись.')],
    loud: ['ops', T('The whole bunker is awake. Use the doorways.', 'Весь бункер проснулся. Используй дверные проёмы.')],
    mid: ['cap', T('You got him. Now walk him out of there.', 'Он у нас. Теперь выведи его оттуда.')], all: ['cap', T('You got him. Now walk him out of there.', 'Он у нас. Теперь выведи его оттуда.')],
    end: T('Varga is in custody. Every hostage we went for had a chance because of you.', 'Варга под стражей. Благодаря тебе у каждого заложника был шанс.') }
};
const TIPS = { hostage: T('Free the hostages and bring them back here.', 'Освободи заложников и приведи их сюда.'), capture: T('Take him alive and bring him back here.', 'Возьми его живым и приведи сюда.'), intel: T('Collect the papers, then come back here.', 'Собери бумаги и вернись сюда.'), sabotage: T('Set the charges, then come back here.', 'Установи заряды и вернись сюда.'), hold: T('Find the crew and hold until the helicopter lands.', 'Найди экипаж и держись до прилёта вертолёта.') };
const RADIO = {
  call: ['ops', T('They got a call out. More men are coming.', 'Они успели вызвать подмогу. Едут ещё люди.')], land: ['ops', T('Helicopter is down at the landing zone. Everybody on board!', 'Вертолёт сел на площадку. Все на борт!')],
  wave: ['ops', T('Another group is coming at you.', 'На тебя идёт ещё одна группа.')], hurt: ['cap', T('You are losing blood. Get behind cover and use your dressing.', 'Ты теряешь кровь. Уйди в укрытие и перевяжись.')], cover: ['cap', T('You are losing blood. Get behind cover.', 'Ты теряешь кровь. Уйди в укрытие.')], civ: ['cap', T('Watch your fire! We need them alive.', 'Осторожнее с огнём! Они нужны живыми.')]
};
for (const m of RAIDS) Object.assign(m, STORY[m.id]);
// What people around the base say when you walk up
const HELLO = [
  ['captain', T('Operator. Come to the table, I have work for you.', 'Боец. Подойди к столу, есть работа.')], ['bare', T('You are going out dressed like that? Visit your locker.', 'Ты так и пойдёшь? Загляни в свой шкафчик.')], ['done', T('Quiet night. You earned it.', 'Тихая ночь. Отдых заслужен.')]
];
for (const [en, ru] of [
  ['Satellite is up. I can see everything.', 'Спутник на связи. Вижу всё.'], ['Drone feed is a bit grainy tonight.', 'Картинка с дрона сегодня мутная.'], ['Listening to their radio right now.', 'Как раз слушаю их рацию.'], ['The captain wants you at the table.', 'Капитан ждёт тебя у стола.'],
  ['Check your straps twice.', 'Проверь ремни дважды.'], ['A helmet saved my life once.', 'Однажды каска спасла мне жизнь.'], ['Ten more, then I rest.', 'Ещё десять раз, и отдых.'], ['She drives fine. Mostly.', 'Машина на ходу. Почти.'], ['Try to come back in one piece.', 'Возвращайся без ранений.'],
  ['Yard is quiet.', 'Во дворе тихо.'], ['Rotor is fixed. She is ready to fly.', 'Винт починили. Можно лететь.'], ['Say the word and we lift off.', 'Скажи слово, и взлетаем.'], ['On patrol.', 'Обхожу территорию.'], ['Evening.', 'Добрый вечер.'], ['Heard about your last run. Good work.', 'Слышал про твой последний выезд. Молодец.'],
  ['Kessel', 'Кессель'], ['Varga', 'Варга'], ['Convoy list', 'Список конвоев'], ['Shift log', 'Журнал смен'], ['Radio codes', 'Радиокоды'], ['Pilot Brandt', 'Пилот Брандт'], ['Medic Sato', 'Медик Сато'], ['Rocket crates', 'Ящики с ракетами'], ['Fuel store', 'Топливо'], ['Crane controls', 'Управление краном'],
  ['Ambassador Lind', 'Посол Линд'], ['Farid', 'Фарид'], ['Celeste', 'Селеста'], ['Hugo', 'Уго'], ['Yara', 'Яра'], ['Benno', 'Бенно'], ['Nadia', 'Надя'], ['Owen', 'Оуэн'], ['Elena', 'Елена'], ['Marcus', 'Маркус'], ['Priya', 'Прия'], ['Tomas', 'Томас']
]) T(en, ru);
