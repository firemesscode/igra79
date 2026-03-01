/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable prefer-const */
/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable @typescript-eslint/prefer-for-of */
/* eslint-disable @typescript-eslint/no-inferrable-types */
import { Component, OnInit, OnDestroy, ViewEncapsulation } from '@angular/core';

@Component({
  selector: 'app-game',
  templateUrl: './game.html',
  styleUrls: ['./game.css'],
  encapsulation: ViewEncapsulation.None, // To allow global styles and dynamic HTML styling
  standalone: true
})
export class GameComponent implements OnInit, OnDestroy {
  // --- БАЗА ДАННЫХ КАРТ ---
  readonly QUEENS_DATA = [
    { id: 'q1', name: 'Королева Роз', points: 5, special: 'rose', icon: '🌹' },
    { id: 'q2', name: 'Королева Собак', points: 15, special: 'dog', icon: '🐶' },
    { id: 'q3', name: 'Королева Кошек', points: 15, special: 'cat', icon: '🐱' },
    { id: 'q4', name: 'Королева Сердец', points: 20, icon: '💖' },
    { id: 'q5', name: 'Королева Блинчиков', points: 15, icon: '🥞' },
    { id: 'q6', name: 'Королева Божьих Коровок', points: 10, icon: '🐞' },
    { id: 'q7', name: 'Королева Звездочек', points: 15, icon: '⭐' },
    { id: 'q8', name: 'Королева Павлин', points: 10, icon: '🦚' },
    { id: 'q9', name: 'Королева Радуги', points: 5, icon: '🌈' },
    { id: 'q10', name: 'Королева Шляп', points: 10, icon: '🎩' },
    { id: 'q11', name: 'Королева Луны', points: 5, icon: '🌙' },
    { id: 'q12', name: 'Королева Тортов', points: 5, icon: '🍰' }
  ];

  readonly DECK_COMPOSITION = [
    { type: 'king', name: 'Король', icon: '🤴', count: 8 },
    { type: 'knight', name: 'Рыцарь', icon: '🗡️', count: 4 },
    { type: 'dragon', name: 'Дракон', icon: '🐉', count: 4 },
    { type: 'potion', name: 'Сонное зелье', icon: '🧪', count: 4 },
    { type: 'wand', name: 'Волшебная палочка', icon: '🪄', count: 4 },
    { type: 'jester', name: 'Шут', icon: '🤡', count: 5 }
  ];

  // --- СОСТОЯНИЕ ИГРЫ ---
  sleepingQueens: any[] = [];
  deck: any[] = [];
  discardPile: any[] = [];

  player: any = { hand: [], queens: [], score: 0 };
  bot: any = { hand: [], queens: [], score: 0 };

  turn = 'player'; // 'player' или 'bot'
  state = 'IDLE'; // IDLE, WAKE_QUEEN, STEAL_QUEEN, SLEEP_QUEEN, DEFEND_KNIGHT, DEFEND_POTION

  pendingAction: any = null; // Для сохранения контекста атаки
  selectedCardIds: any[] = [];

  ngOnInit() {
    // Expose methods to window for dynamic HTML onclick handlers
    (window as any).playerDefend = this.playerDefend.bind(this);
    (window as any).locationReload = () => this.initGame(); // Override reload
    
    // Initialize game after a short delay to ensure DOM is ready
    setTimeout(() => this.initGame(), 0);
  }

  ngOnDestroy() {
    // Cleanup window methods
    delete (window as any).playerDefend;
    delete (window as any).locationReload;
  }

  // --- ИНИЦИАЛИЗАЦИЯ ---
  initGame() {
    // Reset state
    this.sleepingQueens = [];
    this.deck = [];
    this.discardPile = [];
    this.player = { hand: [], queens: [], score: 0 };
    this.bot = { hand: [], queens: [], score: 0 };
    this.turn = 'player';
    this.state = 'IDLE';
    this.selectedCardIds = [];
    this.closeModal();

    // 1. Создаем королев
    this.sleepingQueens = JSON.parse(JSON.stringify(this.QUEENS_DATA)); // Deep copy
    this.shuffle(this.sleepingQueens);

    // 2. Создаем колоду
    this.deck = [];
    let idCounter = 0;
    
    // Добавляем спецкарты
    this.DECK_COMPOSITION.forEach(c => {
        for(let i=0; i<c.count; i++) {
            this.deck.push({ id: `c${idCounter++}`, type: c.type, name: c.name, icon: c.icon });
        }
    });
    // Добавляем цифры (1-10 по 4 шт)
    for(let num = 1; num <= 10; num++) {
        for(let i=0; i<4; i++) {
            this.deck.push({ id: `c${idCounter++}`, type: 'number', name: `Цифра ${num}`, value: num });
        }
    }
    this.shuffle(this.deck);

    // 3. Раздача
    for(let i=0; i<5; i++) {
        this.player.hand.push(this.deck.pop());
        this.bot.hand.push(this.deck.pop());
    }

    this.updateUI();
    this.log("Игра началась! Ваш ход.");
  }

  // --- УТИЛИТЫ ---
  shuffle(array: any[]) {
    for (let i = array.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [array[i], array[j]] = [array[j], array[i]];
    }
  }

  drawCard() {
    if (this.deck.length === 0) {
        if (this.discardPile.length === 0) return null;
        this.log("Колода пуста. Замешиваем сброс.");
        this.deck = [...this.discardPile];
        this.discardPile = [];
        this.shuffle(this.deck);
    }
    return this.deck.pop();
  }

  log(msg: string) {
    const box = document.getElementById('game-log');
    if (box) {
        box.innerHTML = `<div>${msg}</div>` + box.innerHTML;
    }
  }

  showModal(title: string, text: string, buttonsHtml: string) {
    const titleEl = document.getElementById('modal-title');
    const textEl = document.getElementById('modal-text');
    const buttonsEl = document.getElementById('modal-buttons');
    const modalEl = document.getElementById('modal');

    if (titleEl) titleEl.innerText = title;
    if (textEl) textEl.innerText = text;
    if (buttonsEl) buttonsEl.innerHTML = buttonsHtml;
    if (modalEl) modalEl.style.display = 'flex';
  }

  closeModal() {
    const modalEl = document.getElementById('modal');
    if (modalEl) modalEl.style.display = 'none';
  }

  // --- ОТРИСОВКА UI ---
  updateUI() {
    // Королевы на столе
    const grid = document.getElementById('sleeping-queens-grid');
    if (grid) {
        grid.innerHTML = '';
        this.sleepingQueens.forEach((q, index) => {
            const div = document.createElement('div');
            div.className = 'card back-green';
            if(this.state === 'WAKE_QUEEN' && this.turn === 'player') {
                div.classList.remove('back-green');
                div.innerHTML = `<span style="color:white; font-size: 30px">❓</span>`;
                div.onclick = () => this.wakeQueenSelect(index);
            }
            grid.appendChild(div);
        });
    }

    // Рука игрока
    const pHand = document.getElementById('player-hand');
    if (pHand) {
        pHand.innerHTML = '';
        this.player.hand.forEach((c: any) => {
            const div = document.createElement('div');
            div.className = 'card';
            if (this.selectedCardIds.includes(c.id)) div.classList.add('selected');
            
            if (c.type === 'number') {
                div.innerHTML = `<div class="card-number">${c.value}</div>`;
            } else {
                div.innerHTML = `<div class="card-title">${c.name}</div><div class="card-icon">${c.icon}</div>`;
            }

            div.onclick = () => this.toggleCardSelection(c.id);
            
            // Отключаем карты, если сейчас нужно выбрать только цель
            if(this.turn !== 'player' || this.state !== 'IDLE') {
                div.classList.add('disabled');
            }
            
            pHand.appendChild(div);
        });
    }

    // Отрисовка разбуженных королев
    this.renderQueens('player', this.player.queens);
    this.renderQueens('bot', this.bot.queens);

    // Статистика
    this.player.score = this.player.queens.reduce((sum: number, q: any) => sum + q.points, 0);
    this.bot.score = this.bot.queens.reduce((sum: number, q: any) => sum + q.points, 0);
    
    const pQueensCount = document.getElementById('player-queens-count');
    const pScore = document.getElementById('player-score');
    const bQueensCount = document.getElementById('bot-queens-count');
    const bScore = document.getElementById('bot-score');
    const bHandCount = document.getElementById('bot-hand-count');

    if (pQueensCount) pQueensCount.innerText = this.player.queens.length;
    if (pScore) pScore.innerText = this.player.score;
    if (bQueensCount) bQueensCount.innerText = this.bot.queens.length;
    if (bScore) bScore.innerText = this.bot.score;
    if (bHandCount) bHandCount.innerText = this.bot.hand.length;

    this.updateButtons();
    this.checkWin();
  }

  renderQueens(owner: string, queensList: any[]) {
    const container = document.getElementById(`${owner}-queens`);
    if (!container) return;
    
    container.innerHTML = '';
    queensList.forEach((q, index) => {
        const div = document.createElement('div');
        div.className = 'card';
        div.innerHTML = `
            <div class="card-points-tl">${q.points}</div>
            <div class="card-points">${q.points}</div>
            <div class="card-icon">${q.icon}</div>
            <div class="card-title" style="font-size: 9px">${q.name}</div>
        `;
        
        // Интерактив для атаки
        if (this.turn === 'player' && owner === 'bot') {
            if (this.state === 'STEAL_QUEEN') {
                div.classList.add('selected');
                div.onclick = () => this.executeStealQueen(index);
            } else if (this.state === 'SLEEP_QUEEN') {
                div.classList.add('selected');
                div.onclick = () => this.executeSleepQueen(index);
            }
        }
        container.appendChild(div);
    });
  }

  updateButtons() {
    const btnPlay = document.getElementById('btn-play') as HTMLButtonElement;
    const btnDiscard = document.getElementById('btn-discard') as HTMLButtonElement;
    
    if (!btnPlay || !btnDiscard) return;

    if (this.turn !== 'player' || this.state !== 'IDLE') {
        btnPlay.disabled = true;
        btnDiscard.disabled = true;
        return;
    }

    const selected = this.player.hand.filter((c: any) => this.selectedCardIds.includes(c.id));
    
    // Кнопка Сыграть (только 1 спецкарта)
    if (selected.length === 1 && selected[0].type !== 'number' && selected[0].type !== 'dragon' && selected[0].type !== 'wand') {
        btnPlay.disabled = false;
    } else {
        btnPlay.disabled = true;
    }

    // Кнопка Сбросить (числа)
    if (selected.length > 0 && selected.every((c: any) => c.type === 'number')) {
        if (selected.length === 1) btnDiscard.disabled = false; // 1 карта
        else if (selected.length === 2 && selected[0].value === selected[1].value) btnDiscard.disabled = false; // Пара
        else if (selected.length >= 3) {
            // Уравнение: сумма всех кроме самой большой = самой большой
            let vals = selected.map((c: any) => c.value).sort((a: number,b: number)=>a-b);
            let max = vals.pop();
            let sum = vals.reduce((a: number,b: number)=>a+b, 0);
            btnDiscard.disabled = (sum !== max);
        } else {
            btnDiscard.disabled = true;
        }
    } else {
        btnDiscard.disabled = true;
    }
  }

  // --- ЛОГИКА ИГРОКА ---
  toggleCardSelection(id: string) {
    if (this.turn !== 'player' || this.state !== 'IDLE') return;
    const idx = this.selectedCardIds.indexOf(id);
    if (idx > -1) this.selectedCardIds.splice(idx, 1);
    else this.selectedCardIds.push(id);
    this.updateUI();
  }

  discardSelected() {
    const selected = this.player.hand.filter((c: any) => this.selectedCardIds.includes(c.id));
    this.player.hand = this.player.hand.filter((c: any) => !this.selectedCardIds.includes(c.id));
    this.discardPile.push(...selected);
    
    // Добор
    for(let i=0; i<selected.length; i++) this.player.hand.push(this.drawCard());
    
    this.selectedCardIds = [];
    this.log(`Вы сбросили ${selected.length} карт(у) и взяли новые.`);
    this.endPlayerTurn();
  }

  playSelected() {
    const card = this.player.hand.find((c: any) => c.id === this.selectedCardIds[0]);
    this.player.hand = this.player.hand.filter((c: any) => c.id !== card.id);
    this.discardPile.push(card);
    this.selectedCardIds = [];

    this.log(`Вы сыграли: ${card.name}`);

    if (card.type === 'king') {
        if (this.sleepingQueens.length === 0) { this.log("Все королевы проснулись!"); this.endPlayerTurn(card); return; }
        this.state = 'WAKE_QUEEN';
        this.log("Выберите спящую королеву в центре стола.");
        this.updateUI();
    } else if (card.type === 'knight') {
        if (this.bot.queens.length === 0) { this.log("У бота нет королев для кражи."); this.endPlayerTurn(card); return; }
        this.state = 'STEAL_QUEEN';
        this.log("Выберите королеву бота, чтобы украсть.");
        this.updateUI();
    } else if (card.type === 'potion') {
        if (this.bot.queens.length === 0) { this.log("У бота нет королев для усыпления."); this.endPlayerTurn(card); return; }
        this.state = 'SLEEP_QUEEN';
        this.log("Выберите королеву бота, чтобы усыпить.");
        this.updateUI();
    } else if (card.type === 'jester') {
        this.resolveJester('player');
    }
  }

  // --- ДЕЙСТВИЯ (БУДИТЬ, КРАСТЬ, УСЫПЛЯТЬ) ---
  wakeQueenSelect(index: number) {
    const activeObj = this.turn === 'player' ? this.player : this.bot;
    const queen = this.sleepingQueens.splice(index, 1)[0];
    
    this.log(`${this.turn === 'player' ? 'Вы разбудили' : 'Бот разбудил'}: ${queen.name}!`);
    
    // Проверка Кошка/Собака
    const hasDog = activeObj.queens.some((q: any) => q.special === 'dog');
    const hasCat = activeObj.queens.some((q: any) => q.special === 'cat');
    
    if ((queen.special === 'cat' && hasDog) || (queen.special === 'dog' && hasCat)) {
        this.log(`Кошки с собаками не дружат! ${queen.name} возвращается спать.`);
        this.sleepingQueens.push(queen);
        this.shuffle(this.sleepingQueens);
        if(this.turn === 'player') this.endPlayerTurn(null, true); else this.endBotTurn();
        return;
    }

    activeObj.queens.push(queen);

    // Проверка Розы
    if (queen.special === 'rose' && this.sleepingQueens.length > 0) {
        this.log(`Королева Роз позволяет разбудить еще одну!`);
        if (this.turn === 'player') {
            this.state = 'WAKE_QUEEN';
            this.updateUI();
            return; // Ждем второго клика
        } else {
            // Бот будит еще одну
            this.wakeQueenSelect(Math.floor(Math.random() * this.sleepingQueens.length));
            return;
        }
    }

    if(this.turn === 'player') this.endPlayerTurn(null, true); else this.endBotTurn();
  }

  executeStealQueen(index: number) {
    const q = this.bot.queens[index];
    this.state = 'IDLE'; // Временно сбрасываем, ждем бота
    
    // Проверка Дракона у бота
    const dragonIdx = this.bot.hand.findIndex((c: any) => c.type === 'dragon');
    if (dragonIdx > -1) {
        this.log(`Вы пытались украсть ${q.name}, но Бот выложил Дракона! 🐉`);
        const dragon = this.bot.hand.splice(dragonIdx, 1)[0];
        this.discardPile.push(dragon);
        this.bot.hand.push(this.drawCard()); // Бот добирает
    } else {
        this.log(`Вы успешно украли: ${q.name}! 🗡️`);
        this.bot.queens.splice(index, 1);
        this.player.queens.push(q);
        
        // Проверка Кошка/Собака у игрока после кражи (по правилам если украл, а нельзя - сбрасываешь в сон)
        this.checkCatDogConflict(this.player);
    }
    this.endPlayerTurn(null, true);
  }

  executeSleepQueen(index: number) {
    const q = this.bot.queens[index];
    this.state = 'IDLE';
    
    // Проверка Палочки у бота
    const wandIdx = this.bot.hand.findIndex((c: any) => c.type === 'wand');
    if (wandIdx > -1) {
        this.log(`Вы хотели усыпить ${q.name}, но Бот применил Волшебную палочку! 🪄`);
        const wand = this.bot.hand.splice(wandIdx, 1)[0];
        this.discardPile.push(wand);
        this.bot.hand.push(this.drawCard());
    } else {
        this.log(`Вы усыпили: ${q.name}! 🧪`);
        this.bot.queens.splice(index, 1);
        this.sleepingQueens.push(q);
        this.shuffle(this.sleepingQueens);
    }
    this.endPlayerTurn(null, true);
  }

  resolveJester(who: string) {
    const drawn = this.drawCard();
    if(!drawn) { this.endPlayerTurn(); return; }
    
    this.log(`${who === 'player'? 'Вы вытянули' : 'Бот вытянул'} карту: ${drawn.name}`);
    
    if (drawn.type !== 'number') {
        this.log(`Это спецкарта! ${who === 'player'? 'Вы забираете' : 'Бот забирает'} её и ходит еще раз.`);
        if (who === 'player') this.player.hand.push(drawn); else this.bot.hand.push(drawn);
        // Не добираем, так как Шут сброшен, а эта карта пошла в руку - баланс сохранен (5 карт)
        // Игрок ходит еще раз
        this.state = 'IDLE';
        this.updateUI();
        if(who==='bot') setTimeout(() => this.botTurn(), 1500);
        return;
    } else {
        this.discardPile.push(drawn);
        // Считаем. В игре 2 игрока. 
        // Если цифра нечетная - королеву получает тот, кто сыграл шута.
        // Если четная - соперник.
        const getsQueen = (drawn.value % 2 !== 0) ? who : (who === 'player' ? 'bot' : 'player');
        this.log(`Считалка остановилась на: ${getsQueen === 'player' ? 'ВАС' : 'БОТЕ'}!`);
        
        if (this.sleepingQueens.length > 0) {
            // Чтобы не усложнять UI, даем случайную королеву тому, на кого выпал жребий
            const rIdx = Math.floor(Math.random() * this.sleepingQueens.length);
            const q = this.sleepingQueens.splice(rIdx, 1)[0];
            this.log(`${getsQueen === 'player' ? 'Вы получаете' : 'Бот получает'} бесплатную королеву: ${q.name}`);
            if(getsQueen === 'player') { this.player.queens.push(q); this.checkCatDogConflict(this.player); }
            else { this.bot.queens.push(q); this.checkCatDogConflict(this.bot); }
        }
    }
    
    if(who === 'player') this.endPlayerTurn(null, true); else this.endBotTurn();
  }

  checkCatDogConflict(ownerObj: any) {
    const hasDog = ownerObj.queens.some((q: any) => q.special === 'dog');
    const hasCat = ownerObj.queens.some((q: any) => q.special === 'cat');
    if (hasDog && hasCat) {
        this.log("Ой! Собака и Кошка встретились. Последняя уходит спать.");
        const last = ownerObj.queens.pop();
        this.sleepingQueens.push(last);
        this.shuffle(this.sleepingQueens);
    }
  }

  // --- КОНЕЦ ХОДА ---
  endPlayerTurn(playedCardPlayed: any = null, skipDraw: boolean = false) {
    this.state = 'IDLE';
    this.selectedCardIds = [];
    if (!skipDraw) this.player.hand.push(this.drawCard()); // Добор 1 карты по умолчанию, если не был обработан ранее
    else {
        // Добираем до 5 в любом случае
        while(this.player.hand.length < 5) this.player.hand.push(this.drawCard());
    }
    
    this.updateUI();
    if(this.checkWin()) return;
    
    this.turn = 'bot';
    this.log("--- Ход Бота ---");
    setTimeout(() => this.botTurn(), 1000);
  }

  endBotTurn() {
    this.state = 'IDLE';
    while(this.bot.hand.length < 5) this.bot.hand.push(this.drawCard());
    this.updateUI();
    if(this.checkWin()) return;
    
    this.turn = 'player';
    this.log("--- Ваш ход ---");
    this.updateUI();
  }

  // --- ЛОГИКА БОТА ---
  botTurn() {
    if (this.checkWin()) return;
    
    // 1. Сыграть Короля
    let idx = this.bot.hand.findIndex((c: any) => c.type === 'king');
    if (idx > -1 && this.sleepingQueens.length > 0) {
        const c = this.bot.hand.splice(idx, 1)[0];
        this.discardPile.push(c);
        this.log(`Бот играет: ${c.name}`);
        this.wakeQueenSelect(Math.floor(Math.random() * this.sleepingQueens.length));
        return;
    }

    // 2. Сыграть Рыцаря
    idx = this.bot.hand.findIndex((c: any) => c.type === 'knight');
    if (idx > -1 && this.player.queens.length > 0) {
        const c = this.bot.hand.splice(idx, 1)[0];
        this.discardPile.push(c);
        this.log(`Бот играет Рыцаря 🗡️ и пытается украсть вашу королеву!`);
        
        const targetIdx = 0; // Бот всегда берет первую для простоты (можно улучшить)
        const q = this.player.queens[targetIdx];
        
        // Проверка защиты игрока
        if (this.player.hand.some((c: any) => c.type === 'dragon')) {
            this.showModal("Защита!", `Бот атакует вашу ${q.name}. Использовать Дракона?`, 
                `<button onclick="playerDefend('dragon', true, ${targetIdx})">Да, защитить!</button>
                 <button onclick="playerDefend('dragon', false, ${targetIdx})">Нет, отдать</button>`);
        } else {
            this.botResolveSteal(targetIdx, false);
        }
        return;
    }

    // 3. Сыграть Зелье
    idx = this.bot.hand.findIndex((c: any) => c.type === 'potion');
    if (idx > -1 && this.player.queens.length > 0) {
        const c = this.bot.hand.splice(idx, 1)[0];
        this.discardPile.push(c);
        this.log(`Бот играет Зелье 🧪 и пытается усыпить вашу королеву!`);
        
        // Бот выбирает самую дорогую
        let targetIdx = 0;
        let maxP = -1;
        this.player.queens.forEach((q: any, i: number) => { if(q.points > maxP) {maxP = q.points; targetIdx = i;} });
        const q = this.player.queens[targetIdx];

        if (this.player.hand.some((c: any) => c.type === 'wand')) {
            this.showModal("Защита!", `Бот хочет усыпить ${q.name}. Использовать Волшебную палочку?`, 
                `<button onclick="playerDefend('wand', true, ${targetIdx})">Да, защитить!</button>
                 <button onclick="playerDefend('wand', false, ${targetIdx})">Нет, пусть спит</button>`);
        } else {
            this.botResolveSleep(targetIdx, false);
        }
        return;
    }

    // 4. Сыграть Шута
    idx = this.bot.hand.findIndex((c: any) => c.type === 'jester');
    if (idx > -1) {
        const c = this.bot.hand.splice(idx, 1)[0];
        this.discardPile.push(c);
        this.log(`Бот играет Шута 🤡`);
        this.resolveJester('bot');
        return;
    }

    // 5. Сброс чисел
    let numbers = this.bot.hand.filter((c: any) => c.type === 'number');
    if (numbers.length > 0) {
        // Ищем пару
        let toDiscard = [numbers[0]];
        for(let i=0; i<numbers.length; i++) {
            for(let j=i+1; j<numbers.length; j++) {
                if(numbers[i].value === numbers[j].value) {
                    toDiscard = [numbers[i], numbers[j]];
                    break;
                }
            }
            if(toDiscard.length > 1) break;
        }
        
        this.bot.hand = this.bot.hand.filter((c: any) => !toDiscard.includes(c));
        this.discardPile.push(...toDiscard);
        this.log(`Бот скидывает ${toDiscard.length} числовых карт(у).`);
        this.endBotTurn();
        return;
    }
    
    // 6. Если ничего не подошло (одни драконы/палочки, а бить некого) - скидываем 1 карту
    const c = this.bot.hand.pop();
    this.discardPile.push(c);
    this.log(`Бот сбрасывает одну карту защиты.`);
    this.endBotTurn();
}

  playerDefend(defType: string, useDef: boolean, targetIdx: number) {
    this.closeModal();
    if (useDef) {
        const idx = this.player.hand.findIndex((c: any) => c.type === defType);
        const c = this.player.hand.splice(idx, 1)[0];
        this.discardPile.push(c);
        this.log(`Вы успешно защитились, сыграв ${c.name}!`);
        this.player.hand.push(this.drawCard()); // Игрок добирает карту
        if (defType === 'dragon') this.botResolveSteal(targetIdx, true);
        else this.botResolveSleep(targetIdx, true);
    } else {
        if (defType === 'dragon') this.botResolveSteal(targetIdx, false);
        else this.botResolveSleep(targetIdx, false);
    }
  }

  botResolveSteal(targetIdx: number, defended: boolean) {
    if (!defended) {
        const q = this.player.queens.splice(targetIdx, 1)[0];
        this.log(`Бот украл вашу королеву: ${q.name}!`);
        this.bot.queens.push(q);
        this.checkCatDogConflict(this.bot);
    }
    this.endBotTurn();
  }

  botResolveSleep(targetIdx: number, defended: boolean) {
    if (!defended) {
        const q = this.player.queens.splice(targetIdx, 1)[0];
        this.log(`Бот усыпил вашу королеву: ${q.name}!`);
        this.sleepingQueens.push(q);
        this.shuffle(this.sleepingQueens);
    }
    this.endBotTurn();
  }

  // --- ПРОВЕРКА ПОБЕДЫ ---
  checkWin() {
    const pWins = this.player.queens.length >= 5 || this.player.score >= 50;
    const bWins = this.bot.queens.length >= 5 || this.bot.score >= 50;
    
    if (pWins || bWins) {
        let msg = pWins ? "🎉 ВЫ ПОБЕДИЛИ! 🎉" : "🤖 БОТ ПОБЕДИЛ! 🤖";
        msg += `<br>Счет: Вы (${this.player.score}), Бот (${this.bot.score})`;
        this.showModal("Конец игры", "", `<div style="font-size:20px; font-weight:bold">${msg}</div><button onclick="locationReload()">Играть снова</button>`);
        this.state = 'GAME_OVER';
        return true;
    }
    return false;
  }
}
