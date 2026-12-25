// The page itself is written in English. Strings without a translation stay as they are.
// The typeface has no "ә", so the Kazakh texts avoid it.
export const TEXTS = {
  en: {},
  ru: {
    "Kanat Zholayev": "Канат Жолаев",
    "Full-stack developer, Astana": "Full-stack разработчик, Астана",
    "About": "Обо мне",
    "Skills": "Навыки",
    "Projects": "Проекты",
    "Contact": "Контакты",
    "Back": "Назад",
    "Open CV": "Открыть резюме",
    "I build web products from the interface to the database: React and Vue in the browser, Node.js behind them.":
      "Делаю веб-продукты целиком, от интерфейса до базы данных: React и Vue в браузере, Node.js на сервере.",
    "State Philharmonic": "Госфилармония",
    "More on GitHub": "Ещё на GitHub",
  },
  kk: {
    "Kanat Zholayev": "Қанат Жолаев",
    "Full-stack developer, Astana": "Full-stack бағдарламашы, Астана",
    "About": "Мен туралы",
    "Skills": "Дағдылар",
    "Projects": "Жобалар",
    "Contact": "Байланыс",
    "Back": "Артқа",
    "Open CV": "Түйіндемені ашу",
    "I build web products from the interface to the database: React and Vue in the browser, Node.js behind them.":
      "Интерфейстен дерекқорға дейін веб-өнімдер жасаймын: браузерде React пен Vue, серверде Node.js.",
    "State Philharmonic": "Мемлекеттік филармония",
    "More on GitHub": "GitHub-та тағы",
  },
};

const STORAGE = "language";

function remembered() {
  try {
    return localStorage.getItem(STORAGE);
  } catch {
    return null;
  }
}

function remember(language) {
  try {
    localStorage.setItem(STORAGE, language);
  } catch {
    // Private windows may refuse storage. The choice then lasts until the page closes.
  }
}

// Shows the saved language, or the first one the browser asks for, and wires up the switch.
export function setupLanguages(changed) {
  const buttons = [...document.querySelectorAll(".languages button")];
  const originals = [...document.querySelectorAll("h1, header p, .screen > *")].map(element => [element, element.textContent]);

  function show(language) {
    document.documentElement.lang = language;
    for (const [element, text] of originals) element.textContent = TEXTS[language][text] ?? text;
    document.title = TEXTS[language]["Kanat Zholayev"] ?? "Kanat Zholayev";
    for (const button of buttons) button.setAttribute("aria-pressed", button.lang === language);
    changed();
  }

  for (const button of buttons) {
    button.addEventListener("click", () => {
      remember(button.lang);
      show(button.lang);
    });
  }
  const wanted = [remembered(), ...navigator.languages.map(tag => tag.slice(0, 2))];
  show(wanted.find(language => Object.hasOwn(TEXTS, language)) ?? "en");
}
